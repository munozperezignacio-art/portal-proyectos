import { matchesWorkReport } from './workReportCalculations.js';

const day = r => String(r.fecha || r.fecha_avance || r.created_at || '').slice(0,10);
const add = (date,n) => new Date(Date.parse(`${date}T12:00:00Z`)+n*86400000).toISOString().slice(0,10);

// Parámetros del modelo. Se exportan para documentarlos y testearlos.
export const FORECAST_SETTINGS = {
  halfLifeDays: 10,      // peso de la producción: la de hace 10 jornadas pesa la mitad que la de hoy
  planPriorDays: 5,      // el rendimiento planificado equivale a 5 jornadas de evidencia
  maxSpreadDays: 10,     // un reporte acumulado se reparte como máximo en 10 jornadas previas
  staleAfterDays: 5,     // partida en curso sin reporte por más de 5 jornadas hábiles
  maxHorizonDays: 5200,
  z: 0.84,               // rango optimista/pesimista ≈ percentiles 20 y 80
};

export const BASIS_LABEL = {
  historial: 'Historial propio',
  'historial-corto': 'Historial corto',
  mixto: 'Historial + plan',
  plan: 'Rendimiento planificado',
  supuesto: 'Supuesto: termina en el plazo de la obra',
  terminada: 'Terminada',
  manual: 'Rendimiento ingresado por ti',
  'solo-historial': 'Solo historial (sin plan)',
  reciente: 'Últimas 5 jornadas',
  'solo-plan': 'Rendimiento planificado',
};

// Supuestos disponibles para el rendimiento futuro. 'proyectado' es el del modelo.
export const RATE_MODES = {
  proyectado: 'Proyectado (historial ponderado + plan)',
  historial: 'Solo historial',
  reciente: 'Últimas 5 jornadas',
  plan: 'Rendimiento planificado',
};

function idleLookup(idleDays=[]) {
  const all=new Set(), byPart=new Map();
  for(const item of idleDays||[]) {
    const date=String(item?.fecha||'').slice(0,10); if(!date)continue;
    const key=item.partida_id!=null&&item.partida_id!==''?`id:${item.partida_id}`:item.partida?`name:${String(item.partida).trim().toLowerCase()}`:null;
    if(!key){all.add(date);continue;}
    if(!byPart.has(key))byPart.set(key,new Set());
    byPart.get(key).add(date);
  }
  return (date,part)=>all.has(date)||Boolean(part&&(byPart.get(`id:${part.id}`)?.has(date)||byPart.get(`name:${String(part.partida||'').trim().toLowerCase()}`)?.has(date)));
}

/**
 * Proyección de término por partida y global.
 *
 * Ritmo = promedio ponderado (más peso a lo reciente) de la producción diaria
 * de TODO el historial de la partida, mezclado con el rendimiento planificado
 * según cuánta evidencia exista. Un reporte que acumula varios días se reparte
 * entre las jornadas desde el reporte anterior. Los días marcados "sin trabajo"
 * no cuentan. Si una partida no tiene datos se usa el plan, y si tampoco hay
 * plan se supone que termina en el plazo de la obra. Una partida con problema
 * (sin cantidad, horizonte excesivo) queda fuera del término global y se avisa,
 * pero nunca anula la fecha de toda la obra.
 */
export function recentProductionForecast({parts=[],reports=[],cutoff,holidays=[],idleDays=[],baselineFinish='',rateMode='proyectado',rateOverrides={}}) {
  const S=FORECAST_SETTINGS;
  const holidaySet=new Set(holidays);
  const isIdle=idleLookup(idleDays);
  const calendarWorking=date=>![0,6].includes(new Date(`${date}T12:00:00Z`).getUTCDay())&&!holidaySet.has(date);
  const working=(date,part)=>calendarWorking(date)&&!isIdle(date,part);
  const shift=(date,count,part)=>{let result=date;for(let i=0;i<Math.abs(count);){result=add(result,Math.sign(count));if(working(result,part))i++;}return result;};
  const countWorking=(from,to,part)=>{let n=0;for(let d=from;d<=to;d=add(d,1))if(working(d,part))n++;return n;};
  const rows=parts.filter(p=>!p.es_titulo&&!['TITULO','GRUPO'].includes(p.unidad)).map(p=>{
    const own=reports.filter(r=>day(r)&&day(r)<=cutoff&&matchesWorkReport(r,p));
    const quantity=Math.max(0,Number(p.quantity??p.cantidad??p.cantidad_presupuestada)||0);
    const completed=Math.min(quantity,Math.max(0,own.reduce((s,r)=>s+(Number(r.cantidad)||0),0)));
    const byDay=new Map();for(const r of own)byDay.set(day(r),(byDay.get(day(r))||0)+(Number(r.cantidad)||0));
    const reportDays=[...byDay.keys()].sort();
    const firstReport=reportDays[0],lastReport=reportDays.at(-1);
    const start=[p.start,firstReport].filter(Boolean).sort()[0];

    // Ritmo de las últimas cinco jornadas (solo informativo).
    const recentDates=[];
    for(let date=cutoff,checked=0;recentDates.length<5&&checked<370;date=add(date,-1),checked++) {
      if(start&&date<start)break;
      if(working(date,p)||byDay.has(date))recentDates.unshift(date);
    }
    const recentQuantity=recentDates.reduce((s,d)=>s+(byDay.get(d)||0),0);
    const pace=recentDates.length?Math.max(0,recentQuantity)/recentDates.length:null;

    // Serie diaria: cada reporte se reparte en las jornadas que cubre.
    const series=[];
    let previous=null;
    for(const reportDay of reportDays) {
      const covered=[reportDay];
      let date=add(reportDay,-1);
      const floor=previous||(p.start&&p.start<reportDay?add(p.start,-1):reportDay);
      while(date>floor&&covered.length<S.maxSpreadDays){if(working(date,p))covered.unshift(date);date=add(date,-1);}
      const share=Math.max(0,byDay.get(reportDay))/covered.length;
      covered.forEach(d=>series.push({date:d,quantity:share}));
      previous=reportDay;
    }
    const n=series.length;
    let weighted=0,weights=0;
    series.forEach((item,index)=>{const w=Math.pow(0.5,(n-1-index)/S.halfLifeDays);weighted+=w*item.quantity;weights+=w;});
    const historyRate=n?weighted/weights:null;
    const mean=n?series.reduce((s,i)=>s+i.quantity,0)/n:0;
    const cv=n>=3&&mean>0?Math.sqrt(series.reduce((s,i)=>s+(i.quantity-mean)**2,0)/(n-1))/mean:null;

    const plannedDaily=!p.unidad_tiempo||['día','dia'].includes(String(p.unidad_tiempo).toLowerCase());
    const explicitPlan=plannedDaily?Number(p.rendimiento_meta??p.rendimiento)||0:0;
    const scheduledDays=p.start&&p.finish&&p.finish>=p.start?countWorking(p.start,p.finish,p):0;
    const plannedRate=explicitPlan>0?explicitPlan:scheduledDays>0&&quantity>0?quantity/scheduledDays:null;

    const remaining=quantity-completed;
    const staleDays=lastReport&&remaining>0?countWorking(add(lastReport,1),cutoff,p):null;
    const stale=staleDays!=null&&staleDays>S.staleAfterDays;
    let rate=null,basis,uncertainty,issue=quantity>0?null:'Falta cantidad presupuestada válida';
    if(!remaining&&quantity>0){basis='terminada';rate=historyRate;uncertainty=0;}
    else if(n&&historyRate>0) {
      if(plannedRate>0){rate=(n*historyRate+S.planPriorDays*plannedRate)/(n+S.planPriorDays);basis=n>=10?'historial':'mixto';}
      else {rate=historyRate;basis=n>=10?'historial':'historial-corto';}
      uncertainty=Math.min(.5,Math.max(.1,(cv??.6)/Math.sqrt(Math.min(n,20))*2+(basis==='historial'?0:.1)));
    } else if(plannedRate>0){rate=plannedRate;basis='plan';uncertainty=.25;}
    else if(baselineFinish&&baselineFinish>cutoff&&remaining>0) {
      const from=[add(cutoff,1),p.start].filter(Boolean).sort().at(-1);
      const days=from<=baselineFinish?countWorking(from,baselineFinish,p):0;
      if(days>0){rate=remaining/days;basis='supuesto';uncertainty=.4;}
    }
    // Supuesto de rendimiento futuro elegido por el usuario: reemplaza el ritmo
    // del modelo solo si esa base existe para la partida.
    const modelRate=rate;
    const manual=Number(rateOverrides?.[p.id]);
    if(remaining>0){
      if(manual>0){rate=manual;basis='manual';uncertainty=.2;}
      else if(rateMode==='historial'&&historyRate>0){rate=historyRate;basis='solo-historial';}
      else if(rateMode==='reciente'&&pace>0){rate=pace;basis='reciente';uncertainty=Math.max(uncertainty??0,.35);}
      else if(rateMode==='plan'&&plannedRate>0){rate=plannedRate;basis='solo-plan';uncertainty=.25;}
    }
    const bestDay=n?Math.max(...series.map(i=>i.quantity)):null;
    if(!issue&&remaining>0&&!(rate>0))issue='Sin historial, rendimiento planificado ni plazo para estimar';
    if(stale&&uncertainty!=null)uncertainty=Math.min(.6,uncertainty+.15);
    const confidence=basis==='terminada'?'alta':issue||basis==='supuesto'?'baja':(basis==='historial'||(basis==='solo-historial'&&n>=10))&&!stale?'alta':['plan','solo-plan','historial-corto','reciente'].includes(basis)||(basis==='solo-historial'&&n<5)||stale?'baja':'media';
    return {id:p.id,name:p.partida,unit:p.unidad,quantity,completed,remaining,start,
      recentDates,recentQuantity,pace,historyDays:n,historyRate,meanRate:n?mean:null,bestDay,plannedRate,modelRate,rate,basis,basisLabel:BASIS_LABEL[basis]||'Sin base',
      uncertainty,confidence,cv,staleDays,stale,predecessor:p.predecesora,
      relation:p.tipo_relacion||'FS',lag:Number(p.desfase_dias)||0,finish:null,forecastStart:null,actualStart:firstReport,
      finishOptimistic:null,finishPessimistic:null,lastReport,issue,warnings:[]};
  });
  const rateFactor={likely:()=>1,optimistic:r=>1+S.z*(r.uncertainty||0),pessimistic:r=>Math.max(.3,1-S.z*(r.uncertainty||0))};
  const field={likely:'finish',optimistic:'finishOptimistic',pessimistic:'finishPessimistic'};
  const startField={likely:'forecastStart',optimistic:'startOptimistic',pessimistic:'startPessimistic'};
  const warn=(row,text)=>{if(!row.warnings.includes(text))row.warnings.push(text);};
  for(const scenario of Object.keys(field)) {
    const visiting=new Set(),done=new Set();
    const resolve=row=>{
      if(done.has(row))return;
      visiting.add(row);
      if(row.issue){/* fuera del término global */}
      else if(!row.remaining){row[field[scenario]]=row.lastReport||cutoff;row[startField[scenario]]=row.start||row[field[scenario]];}
      else {
        let earliest=[add(cutoff,1),row.start].filter(Boolean).sort().at(-1);
        if(row.predecessor){
          const pred=rows.find(p=>p.name===row.predecessor||String(p.id)===String(row.predecessor));
          if(!pred)warn(row,'Predecesora inexistente o fuera del filtro: se ignoró');
          else if(pred===row||visiting.has(pred))warn(row,'Dependencia circular: se ignoró la predecesora');
          else {
            resolve(pred);
            const predFinish=pred[field[scenario]],predStart=pred.actualStart||pred[startField[scenario]];
            if(pred.issue||!predFinish)warn(row,'Predecesora sin término estimable: se ignoró');
            else {
              let relation=row.relation;
              if(!['FS','SS'].includes(relation)){warn(row,`Relación ${relation} no soportada: se trató como FS`);relation='FS';}
              let lag=row.lag;
              if(!Number.isInteger(lag)||Math.abs(lag)>S.maxHorizonDays){warn(row,'Desfase inválido: se usó 0');lag=0;}
              if(relation==='SS'&&!predStart)warn(row,'Predecesora SS sin inicio: se ignoró');
              else {
                const boundary=shift(relation==='SS'?predStart:predFinish,lag+(relation==='FS'?1:0),row);
                if(boundary>earliest)earliest=boundary;
              }
            }
          }
        }
        const duration=Math.ceil(row.remaining/(row.rate*rateFactor[scenario](row)));
        if(duration>S.maxHorizonDays){if(scenario==='likely')row.issue=`Horizonte superior a ${S.maxHorizonDays} jornadas`;}
        else {let guard=0;while(!working(earliest,row)&&guard++<370)earliest=add(earliest,1);row[startField[scenario]]=earliest;row[field[scenario]]=shift(earliest,duration-1,row);}
      }
      visiting.delete(row);done.add(row);
    };
    rows.forEach(resolve);
  }
  rows.filter(r=>r.issue).forEach(r=>{r.finish=null;r.finishOptimistic=null;r.finishPessimistic=null;});
  const considered=rows.filter(r=>!r.issue);
  const latest=key=>considered.length?considered.map(r=>r[key]).filter(Boolean).sort().at(-1)||null:null;
  const finish=latest('finish');
  const pending=considered.filter(r=>r.remaining>0);
  const driver=pending.length?[...pending].sort((a,b)=>String(b.finish).localeCompare(String(a.finish)))[0]:null;
  const unresolved=rows.filter(r=>r.issue);
  const confidence=!finish?null:unresolved.some(r=>r.remaining>0)||pending.some(r=>r.basis==='supuesto')||driver?.confidence==='baja'?'baja':pending.filter(r=>r.confidence==='alta').length>=pending.length/2&&driver?.confidence==='alta'?'alta':'media';
  const workingCount=(from,to)=>{let count=0;for(let d=add(from,1);d<=to;d=add(d,1))if(calendarWorking(d))count++;return count;};
  return {rows,finish,finishRange:{optimistic:latest('finishOptimistic'),likely:finish,pessimistic:latest('finishPessimistic')},
    driver,confidence,unresolved,excluded:unresolved,stale:rows.filter(r=>r.stale),
    planned:rows.filter(r=>r.remaining>0&&r.basis==='plan'),assumed:rows.filter(r=>r.remaining>0&&r.basis==='supuesto'),
    warnings:rows.flatMap(r=>r.warnings.map(text=>`${r.name}: ${text}`)),
    duration:finish?workingCount(cutoff,finish):null};
}

// Ritmo de las cinco últimas jornadas contando ceros (método anterior). Solo
// se usa para comparar la precisión en el backtest.
function legacyRates({parts,reports,cutoff,holidays}) {
  const holidaySet=new Set(holidays);
  const working=date=>![0,6].includes(new Date(`${date}T12:00:00Z`).getUTCDay())&&!holidaySet.has(date);
  return new Map(parts.map(p=>{
    const own=reports.filter(r=>day(r)&&day(r)<=cutoff&&matchesWorkReport(r,p));
    const start=[p.start,own.map(day).sort()[0]].filter(Boolean).sort()[0];
    const dates=[];
    for(let date=cutoff,checked=0;dates.length<5&&checked<370;date=add(date,-1),checked++){if(start&&date<start)break;if(working(date)||own.some(r=>day(r)===date))dates.push(date);}
    const q=own.filter(r=>dates.includes(day(r))).reduce((s,r)=>s+(Number(r.cantidad)||0),0);
    return [p,dates.length?Math.max(0,q)/dates.length:0];
  }));
}

/**
 * Evolución del término proyectado: recalcula la proyección en cortes
 * semanales anteriores usando solo los reportes disponibles en cada corte.
 */
export function forecastEvolution({parts=[],reports=[],cutoff,holidays=[],idleDays=[],baselineFinish='',weeks=12}) {
  const first=reports.map(day).filter(Boolean).sort()[0];
  if(!first||!cutoff)return [];
  const points=[];
  for(let w=weeks;w>=0;w--) {
    const at=add(cutoff,-7*w);
    if(at<first)continue;
    const result=recentProductionForecast({parts,reports:reports.filter(r=>day(r)<=at),cutoff:at,holidays,idleDays:idleDays.filter(i=>String(i.fecha).slice(0,10)<=at),baselineFinish});
    points.push({cutoff:at,finish:result.finish,optimistic:result.finishRange.optimistic,pessimistic:result.finishRange.pessimistic,confidence:result.confidence});
  }
  return points;
}

/**
 * Backtest: desde cortes pasados, ¿cuánto avance predijo el modelo para hoy y
 * cuánto se logró realmente? Compara el método nuevo con el anterior.
 * El error se expresa en puntos porcentuales de avance de la obra.
 */
export function forecastBacktest({parts=[],reports=[],cutoff,holidays=[],idleDays=[],baselineFinish='',weeksBack=[2,4,8]}) {
  const holidaySet=new Set(holidays);
  const working=date=>![0,6].includes(new Date(`${date}T12:00:00Z`).getUTCDay())&&!holidaySet.has(date);
  const executable=parts.filter(p=>!p.es_titulo&&!['TITULO','GRUPO'].includes(p.unidad));
  const qty=p=>Math.max(0,Number(p.quantity??p.cantidad??p.cantidad_presupuestada)||0);
  const weightOf=p=>{const price=Number(p.unitPrice??p.pu);return Number.isFinite(price)&&price>0?qty(p)*price:1;};
  const done=(p,at)=>Math.min(qty(p),Math.max(0,reports.filter(r=>day(r)&&day(r)<=at&&matchesWorkReport(r,p)).reduce((s,r)=>s+(Number(r.cantidad)||0),0)));
  const first=reports.map(day).filter(Boolean).sort()[0];
  const results=[];
  for(const weeks of weeksBack) {
    const at=add(cutoff,-7*weeks);
    if(!first||at<first)continue;
    const pastReports=reports.filter(r=>day(r)<=at);
    const model=recentProductionForecast({parts:executable,reports:pastReports,cutoff:at,holidays,idleDays:idleDays.filter(i=>String(i.fecha).slice(0,10)<=at),baselineFinish});
    // Con menos de 5 jornadas de evidencia en ese corte, la comparación no es representativa.
    if(model.rows.reduce((sum,row)=>sum+row.historyDays,0)<5)continue;
    const legacy=legacyRates({parts:executable,reports:pastReports,cutoff:at,holidays});
    let total=0,actual=0,predicted=0,predictedLegacy=0;
    for(const p of executable) {
      const q=qty(p);if(!(q>0))continue;
      const w=weightOf(p);total+=w;
      const row=model.rows.find(r=>r.id===p.id&&r.name===p.partida);
      const base=done(p,at),real=done(p,cutoff);
      const from=[add(at,1),row?.forecastStart||p.start].filter(Boolean).sort().at(-1);
      let days=0;for(let d=from;d<=cutoff;d=add(d,1))if(working(d))days++;
      const legacyFrom=[add(at,1),p.start].filter(Boolean).sort().at(-1);
      let legacyDays=0;for(let d=legacyFrom;d<=cutoff;d=add(d,1))if(working(d))legacyDays++;
      actual+=w*real/q;
      predicted+=w*Math.min(q,base+(row?.rate||0)*days)/q;
      predictedLegacy+=w*Math.min(q,base+(legacy.get(p)||0)*legacyDays)/q;
    }
    if(!total)continue;
    results.push({weeks,from:at,actualPct:actual/total*100,predictedPct:predicted/total*100,legacyPct:predictedLegacy/total*100,
      errorPts:Math.abs(predicted-actual)/total*100,legacyErrorPts:Math.abs(predictedLegacy-actual)/total*100});
  }
  return results;
}
