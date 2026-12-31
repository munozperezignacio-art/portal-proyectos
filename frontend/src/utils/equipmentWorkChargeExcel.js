// Mirrors the supplied tarifario: project header, teal headings, green total,
// horometer pairs and daily detail. No original project records are bundled.
const font = {name:'Times New Roman',sz:12,color:{rgb:'000000'}};
const line = {style:'thin',color:{rgb:'D9D9D9'}};
const base = {font,fill:{patternType:'solid',fgColor:{rgb:'FFFFFF'}},alignment:{vertical:'center',wrapText:true},border:{bottom:line}};
const header = {...base,font:{...font,color:{rgb:'FFFFFF'}},fill:{fgColor:{rgb:'5D929F'}},alignment:{vertical:'center',horizontal:'center',wrapText:true}};
const money = '"$"#,##0;[Red]-"$"#,##0;"$"0';
const labelDate = d => d.split('-').reverse().join('/');
const numeric = n => n !== null && n !== undefined && n !== '' && Number.isFinite(Number(n)) ? Number(n) : null;
const excelDate = d => (Date.parse(`${d}T00:00:00Z`) - Date.UTC(1899,11,30)) / 86400000;
export function workChargeWorkbook(XLSX, report) {
  const wb=XLSX.utils.book_new();
  const sheet=(name,data,widths)=>{
    const ws=XLSX.utils.aoa_to_sheet(data);
    for(let r=0;r<data.length;r++)for(let c=0;c<widths.length;c++){
      const key=XLSX.utils.encode_cell({r,c});ws[key]||={t:'s',v:''};ws[key].s=structuredClone(base);
    }
    ws['!cols']=widths.map(wch=>({wch})); ws['!rows']=data.map(()=>({hpt:24}));
    ws['!margins']={left:.25,right:.25,top:.3,bottom:.3,header:.1,footer:.1};
    XLSX.utils.book_append_sheet(wb,ws,name);return ws;
  };
  const band=(ws,row,count)=>{for(let c=0;c<count;c++){const a=XLSX.utils.encode_cell({r:row-1,c});ws[a] ||= {t:'s',v:''};ws[a].s=structuredClone(header);}};
  const putFormula=(ws,address,formula,value,format)=>{ws[address]={t:'n',f:formula,v:value,s:structuredClone(base),...(format?{z:format}:{})};};
  const meta=[['PERÍODO',`${labelDate(report.from)} al ${labelDate(report.through)}`],['EMPRESA',report.company],['CENTRO COSTO',report.work.centro_costo||report.work.codigo_centro_costo||'No informado'],['OBRA',report.work.nombre],['TIPO DE OBRA',report.work.tipo_obra||'No informado'],['Detalles del cobro'],['Código interno','Descripción','Valor diario','Días equivalentes','Monto a cobrar']];
  meta[6][3]='Días con uso';
  const summary=sheet('CARGO A OBRA',[...meta,...report.rows.map(r=>[r.code,r.description,r.rate,r.days,r.amount===null?'Falta tarifa':r.amount]),['Total','','','',report.total===null?'Incompleto':report.total],[],['Regla','0 horas: sin cobro. Más de 0 horas: un día. Equipos sin reporte propio y arrendados con mínimo: según DETALLES. Descuentos por falla en DETALLES.'],['Cálculo','Monto neto después de descuentos revisados. No modifica reportes ni costos históricos.'],...report.rows.filter(r=>r.warnings.length).map(r=>[r.code,r.warnings.join('; ')])],[20,54,18,20,22]);
  summary['!merges']=[{s:{r:0,c:2},e:{r:4,c:4}},{s:{r:5,c:0},e:{r:5,c:4}}];
  summary['!rows'][0]={hpt:32};summary['!rows'][6]={hpt:32};
  for(let r=report.rows.length+10;r<=XLSX.utils.decode_range(summary['!ref']).e.r+1;r++){
    if(summary[`B${r}`]){summary['!merges'].push({s:{r:r-1,c:1},e:{r:r-1,c:4}});summary['!rows'][r-1]={hpt:36};}
  }
  band(summary,7,5);
  for(let row=1;row<=5;row++)summary[`A${row}`].s={...base,font:{...font,bold:true},fill:{fgColor:{rgb:'F2F2F2'}}};
  summary.A6.s={...base,font:{...font,bold:true,color:{rgb:'5D929F'}},alignment:{horizontal:'center'}};
  const detailData=[['Fecha','Código interno','Descripción','Horas reales','Días con uso','Tarifa diaria CLP','Cargo neto CLP','Comentarios','Reportes','Origen de tarifa','Descuento %','Descuento CLP','Motivo de ajuste']];
  report.daily.forEach(d=>detailData.push([d.date,d.code,d.description,d.hours,d.fraction,d.rate,d.amount===null?'Falta tarifa':d.amount,d.comments,d.reports.map(r=>r.id).join(', '),d.warning||d.rateSource,(d.discount||0)/100,d.discountAmount||0,d.adjustmentReason||'']));
  // Include failures with no usage as evidence, without manufacturing hours or a charge.
  report.failures.filter(f=>!report.daily.some(d=>String(f.equipo_id)===d.equipmentId&&String(f.fecha).slice(0,10)===d.date)).forEach(f=>detailData.push([String(f.fecha).slice(0,10),f.equipo_patente||String(f.equipo_id),f.equipo_tipo||'',null,null,null,null,f.descripcion||'', '', 'Falla sin reporte de uso en esta fecha']));
  const details=sheet('DETALLES',detailData,[14,20,35,14,16,20,20,64,22,48,16,20,48]);band(details,1,13);
  details['!rows'][0]={hpt:36};
  for(let r=2;r<=detailData.length;r++){details[`A${r}`]={t:'n',v:excelDate(detailData[r-1][0]),z:'dd/mm/yyyy',s:structuredClone(base)};}
  details['!autofilter']={ref:`A1:M${detailData.length}`};
  report.daily.forEach((d,i)=>{
    const row=i+2;
    // Días cobrados sin horas propias (dependencia, día hábil o arrendado con mínimo) van como valor, no como fórmula de horas.
    if(d.fraction===(d.hours>0?1:0))putFormula(details,`E${row}`,`IF(D${row}>0,1,0)`,d.fraction,'0');
    putFormula(details,`L${row}`,d.fraction===0?'0':`ROUND(ROUND(E${row}*F${row},0)*K${row},0)`,d.discountAmount||0,money);
    details[`K${row}`].z='0.00%';
    if(d.amount!==null)putFormula(details,`G${row}`,d.fraction===0?'0':`ROUND(E${row}*F${row},0)-L${row}`,d.amount,money);
    if(details[`F${row}`])details[`F${row}`].z=money;
    details['!rows'][row-1]={hpt:Math.max(24,Math.min(120,24*Math.ceil(Math.max(d.comments.length/65,(d.warning||'').length/48))))};
  });
  report.rows.forEach((r,i)=>{
    const row=i+8,indices=report.daily.flatMap((d,j)=>d.equipmentId===r.equipmentId&&d.rate===r.rate?[j+2]:[]);
    putFormula(summary,`D${row}`,`SUM(${indices.map(n=>`DETALLES!E${n}`).join(',')})`,r.days,'0');
    if(r.amount!==null)putFormula(summary,`E${row}`,`SUM(${indices.map(n=>`DETALLES!G${n}`).join(',')})`,r.amount,money);
    if(summary[`C${row}`])summary[`C${row}`].z=money;
  });
  const totalRow=8+report.rows.length;
  for(let c=0;c<5;c++){const a=XLSX.utils.encode_cell({r:totalRow-1,c});summary[a]||={t:'s',v:''};summary[a].s={...base,font:{...font,bold:true},fill:{fgColor:{rgb:'92D050'}}};}
  if(report.total!==null){putFormula(summary,`E${totalRow}`,report.rows.length?`SUM(E8:E${totalRow-1})`:'0',report.total,money);summary[`E${totalRow}`].s={...base,font:{...font,bold:true},fill:{fgColor:{rgb:'92D050'}}};}
  const equipment=[...new Map(report.daily.map(d=>[d.equipmentId,{id:d.equipmentId,code:d.code,name:d.description}])).values()];
  const dates=[...new Set(report.daily.map(d=>d.date))];
  for(let offset=0;offset<equipment.length;offset+=3){
    const group=equipment.slice(offset,offset+3),data=[['','Horómetro','','','','','','','Horas por día'],[],[],['',...group.flatMap(e=>[e.code,''])],['FECHA','Entrada','Salida','Entrada','Salida','Entrada','Salida',null,'Horas reales','Horas reales','Horas reales','Comentarios por fallas']];
    dates.forEach(date=>{
      const found=group.map(e=>report.daily.find(d=>d.equipmentId===e.id&&d.date===date));
      const meters=found.flatMap(d=>{const rs=d?.reports||[];const starts=rs.map(r=>numeric(r.horometro_inicial)).filter(n=>n!==null),ends=rs.map(r=>numeric(r.horometro_final)).filter(n=>n!==null);return [starts.length?Math.min(...starts):null,ends.length?Math.max(...ends):null];});
      // Pad horometer columns to three pairs, matching the supplied layout.
      while(meters.length<6)meters.push(null);
      data.push([date,...meters,null,...[0,1,2].map(i=>found[i]?.hours??null),found.filter(d=>d?.comments).map(d=>`${d.code}: ${d.comments}`).join('\n')]);
    });
    const hours=sheet(offset?`HORAS ${offset/3+1}`:'HORAS',data,[14,13,13,13,13,13,13,3,16,16,16,65]);band(hours,5,12);
    hours['!rows'][4]={hpt:36};
    dates.forEach((date,i)=>{hours[`A${i+6}`]={t:'n',v:excelDate(date),z:'dd/mm/yyyy',s:structuredClone(base)};hours['!rows'][i+5]={hpt:Math.max(24,24*Math.ceil(String(data[i+5][11]||'').length/65))};});
    // Stable positions even when the last group contains only one or two machines.
    for(let i=0;i<3;i++){
      const e=group[i];for(const c of [1+2*i,2+2*i,8+i])hours[XLSX.utils.encode_cell({r:2,c})]={t:'s',v:'',s:structuredClone(base)};
      if(e){hours[XLSX.utils.encode_cell({r:2,c:1+2*i})]={t:'s',v:e.name,s:base};hours[XLSX.utils.encode_cell({r:2,c:8+i})]={t:'s',v:e.code,s:base};}
    }
    hours['!merges']=group.map((_,i)=>({s:{r:2,c:1+2*i},e:{r:2,c:2+2*i}}));hours['!rows'][2]={hpt:40};
  }
  sheet('LISTA',[['Código interno','Descripción'],...equipment.map(e=>[e.code,e.name])],[22,55]);
  band(wb.Sheets.LISTA,1,2);
  return wb;
}
export async function workChargeExcelBytes(report, logoBytes=null) {
  if(!report.reviewed)throw Error('Revisa y confirma el cargo a obra antes de emitirlo.');
  const module=await import('xlsx-js-style'),XLSX=module.default||module;
  const bytes=XLSX.write(workChargeWorkbook(XLSX,report),{bookType:'xlsx',type:'array',cellStyles:true});
  if(!logoBytes)return bytes;
  const {default:JSZip}=await import('jszip'),zip=await JSZip.loadAsync(bytes);
  zip.file('xl/media/emin.jpeg',logoBytes);
  zip.file('xl/drawings/drawing1.xml','<?xml version="1.0" encoding="UTF-8"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:oneCellAnchor><xdr:from><xdr:col>3</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="1428750" cy="889000"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="1" name="EMIN"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>');
  zip.file('xl/drawings/_rels/drawing1.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/emin.jpeg"/></Relationships>');
  zip.file('xl/worksheets/_rels/sheet1.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdCargoLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>');
  zip.file('xl/worksheets/sheet1.xml',(await zip.file('xl/worksheets/sheet1.xml').async('string')).replace('</worksheet>','<drawing r:id="rIdCargoLogo"/></worksheet>'));
  const contentTypes=await zip.file('[Content_Types].xml').async('string');
  zip.file('[Content_Types].xml',contentTypes.replace('</Types>',`${contentTypes.includes('Extension="jpeg"')?'':'<Default Extension="jpeg" ContentType="image/jpeg"/>'}<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>`));
  return zip.generateAsync({type:'uint8array'});
}
