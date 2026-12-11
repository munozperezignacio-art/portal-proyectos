import {filterFuelMovements} from './enexMovementFilters.js';

export async function readAssignmentsExport(db,company,ids,filters={}) {
 if(!ids.length)throw Error('No hay movimientos para descargar.');
 if(ids.length>10000)throw Error('Máximo 10.000 movimientos por descarga. Reduzca el período.');
 const {data,error}=await db.rpc('enex_assignments_export',{p_company:company,p_ids:ids});
 if(error)throw Error(error.message||'No se pudo preparar la descarga. Intente nuevamente.');
 const expected=new Set(ids),seen=new Set();
 if(!data||!Array.isArray(data.rows)||data.rows.length!==expected.size)throw Error('La descarga está incompleta. Actualice los movimientos e intente nuevamente.');
 for(const row of data.rows){
  if(row.empresa!==company||!expected.has(row.id)||seen.has(row.id)||typeof row.assigned!=='boolean')throw Error('No se pudo verificar la descarga.');
  seen.add(row.id);
 }
 return {...data,rows:filterFuelMovements(data.rows,filters)};
}

const headerStyle={font:{name:'Calibri',bold:true,color:{rgb:'FFFFFF'}},fill:{fgColor:{rgb:'1E3A8A'}},alignment:{vertical:'center',wrapText:true}};
const moneyFormat='#,##0;[Red]-#,##0;0';
// Excel serial dates preserve the portal's local wall clock, independent of the PC timezone.
function excelDate(value){
 if(!value)return '';
 const match=String(value).match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
 if(!match)throw Error('Fecha de movimiento inválida; no se generó la planilla.');
 const [,y,m,d,h,min,s='0']=match;
 return (Date.UTC(+y,+m-1,+d,+h,+min,+s)-Date.UTC(1899,11,30))/86400000;
}
function safeInteger(value){
 const n=Number(value);
 if(value===null||value===undefined||!Number.isSafeInteger(n))throw Error('Importe o litros fuera de rango; no se generó la planilla.');
 return n;
}
export function buildAssignmentsWorkbook(X,{company,rows,generated_at,filterLabels=[]}){
 const workbook=X.utils.book_new();
 const totals={assigned:{count:0,liters:0,amount:0},pending:{count:0,liters:0,amount:0}};
 const details=rows.map(r=>{
  const liters=safeInteger(r.liters_milli),amount=safeInteger(r.amount_signed);
  const group=totals[r.assigned?'assigned':'pending'];
  group.count++;group.liters=safeInteger(group.liters+liters);group.amount=safeInteger(group.amount+amount);
  return [r.assigned?'Asignado':'Pendiente',excelDate(r.occurred_local),r.portal==='empresa'?'Empresa':'Transporte',String(r.vehicle??''),String(r.document??''),liters/1000,amount,r.station||'Sin información',r.station_commune||'',r.owner_name||(r.owner_id?'Usuario no disponible':'Sin responsable'),r.assigned?(r.assigned_by_name||'No informado'):'',r.work_name||'',String(r.center_code??''),r.center_name||'',excelDate(r.assigned_at),r.note||'',String(r.id)];
 });
 const all={count:rows.length,liters:safeInteger(totals.assigned.liters+totals.pending.liters),amount:safeInteger(totals.assigned.amount+totals.pending.amount)};
 const summary=[['OBRAXIS · ASIGNACIONES DE COMBUSTIBLE'],['Empresa',company],['Descargado (Chile)',generated_at],['Alcance','Movimientos seleccionados y estado actualizado al descargar'],['Montos','CLP: débito original con su signo; no son cargos contables'],['Responsable','Responsable actual de la patente. «Asignado por» identifica al autor de la asignación vigente.'],[],['Estado','Movimientos','Litros','Monto original (CLP)'],...[[ 'Asignados',totals.assigned],['Pendientes',totals.pending],['TOTAL',all]].map(([name,t])=>[name,t.count,t.liters/1000,t.amount]),[],['Filtros aplicados','Valor'],...filterLabels];
 const s=X.utils.aoa_to_sheet(summary),d=X.utils.aoa_to_sheet([['Estado','Fecha de carga (local)','Portal','Patente / vehículo','GD / Boleta','Litros','Monto original (CLP)','Estación de servicio','Comuna','Responsable actual','Asignado por','Obra','Código centro','Centro de gestión','Fecha asignación (Chile)','Nota','ID movimiento'],...details]);
 function styleSheet(sheet,headerRows,widths){
  sheet['!cols']=widths.map(wch=>({wch}));
  const range=X.utils.decode_range(sheet['!ref']);
  for(let r=0;r<=range.e.r;r++)for(let c=0;c<=range.e.c;c++){
   const cell=sheet[X.utils.encode_cell({r,c})];if(!cell)continue;
   cell.s=headerRows.includes(r)?headerStyle:{font:{name:'Calibri',sz:11,color:{rgb:'1F2937'}},alignment:{vertical:'top',wrapText:true},fill:{fgColor:{rgb:r%2?'F1F5F9':'FFFFFF'}}};
  }
 }
 styleSheet(s,[0,7,10,12],[32,75,18,25]);
 s['!merges']=[{s:{r:0,c:0},e:{r:0,c:3}}];
 s['!rows']=[{hpt:28},...Array.from({length:summary.length-1},(_,i)=>({hpt:i===4?44:30}))];
 for(const row of [9,10,11]){s[`C${row}`].z='#,##0.000';s[`D${row}`].z=moneyFormat;}
 styleSheet(d,[0],[16,22,15,20,20,15,23,30,23,32,32,35,18,35,24,40,38]);
 d['!autofilter']={ref:d['!ref']};d['!rows']=[{hpt:32}];
 for(let row=2;row<=rows.length+1;row++){
  d[`B${row}`].z='dd/mm/yyyy hh:mm';d[`F${row}`].z='#,##0.000';d[`G${row}`].z=moneyFormat;
  if(d[`O${row}`]?.t==='n')d[`O${row}`].z='dd/mm/yyyy hh:mm';
 }
 X.utils.book_append_sheet(workbook,s,'Resumen');X.utils.book_append_sheet(workbook,d,'Movimientos');
 workbook.Props={Title:'Asignaciones de combustible',Author:'Obraxis',Subject:company};
 return workbook;
}

export async function downloadAssignments({db,company,ids,filters,filterLabels}){
 const snapshot=await readAssignmentsExport(db,company,ids,filters);
 if(!snapshot.rows.length)throw Error('Los movimientos ya no coinciden con los filtros. Actualice la tabla.');
 const mod=await import('xlsx-js-style'),X=mod.default||mod;
 const workbook=buildAssignmentsWorkbook(X,{company,...snapshot,filterLabels});
 const safeCompany=company.replace(/[^\p{L}\p{N}_-]/gu,'_');
 X.writeFile(workbook,`Asignaciones_ENEX_${safeCompany}_${snapshot.generated_at.slice(0,10)}.xlsx`);
 return snapshot.rows.length;
}
