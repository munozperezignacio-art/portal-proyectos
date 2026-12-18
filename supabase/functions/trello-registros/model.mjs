export const BOARD='6b0499e96ab52a084310fac0';
export const COMPANY='EMINSG';
export const FIELD_NAMES=['Quién realiza','Obra','Fecha','Equipo','Marca','Modelo'];
export const WEB_PDF_VERSION='web-ec5a2f5';
export function webForm(form,response){
 const stored=form.campos,control=stored&&!Array.isArray(stored)?stored.control_documental||{}:{};
 const configured=Array.isArray(stored)?stored:stored?.items||[];
 const fallback=Object.entries(response.respuestas||{}).map(([id,value])=>({id,label:id.replace(/_/g,' ').replace(/\b\w/g,l=>l.toUpperCase()),type:typeof value==='string'&&value.startsWith('data:image')?'photo':'text'}));
 return {...form,campos:configured.length?configured:fallback,codigo:control.codigo||form.codigo,revision:control.revision||form.revision,fecha_revision:control.fecha_revision||form.fecha_revision};
}
const text=v=>typeof v==='string'||typeof v==='number'?String(v).trim():'';
const norm=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function splitBrandModel(value){
 const raw=text(value);
 // Only split explicit manufacturer prefixes present in EMINSG's combined field.
 const match=raw.match(/^(ATLAS COPCO|EASY LAWN|ICE\+Rocool|LINKBELT|LIEBHERR|KOMATSU|MANITOU|RODRILL|ESKRIDGE|PENGO|BRUCE|BOWIE|APE|CAT|ICE)(?:\s+(.+))?$/i);
 return match?{brand:match[1],model:match[2]||''}:{brand:raw,model:''};
}
export function formFor(record,current){
 const historic=record.respuestas?._qr_formulario;
 const f=historic&&Number(historic.id)===Number(record.formulario_id)&&historic.empresa===COMPANY?historic:current;
 if(f?.empresa!==COMPANY||Number(f.id)!==Number(record.formulario_id))throw new Error('Formulario fuera de EMINSG o no corresponde al registro.');
 const control=Array.isArray(f.campos)?{}:f.campos?.control_documental||{};
 return {...f,campos:Array.isArray(f.campos)?f.campos:f.campos?.items||[],codigo:control.codigo||f.codigo,revision:control.revision||f.revision,fecha_revision:control.fecha_revision||f.fecha_revision};
}
export function recordModel(record,current,equipment=[]){
 const form=formFor(record,current),answers=record.respuestas||{},qr=answers._qr_identidad||{};
 const lookup=form.campos.filter(f=>f.type==='data_lookup'&&f.source==='machinery').map(f=>answers[f.id]).find(v=>v&&typeof v==='object')||{};
 const answerFor=pattern=>{const field=form.campos.find(f=>pattern.test(norm(f.label))&&text(answers[f.id]));return field?text(answers[field.id]):'';};
 const equipmentId=qr.equipo_id||lookup._id;
 const patent=text(qr.patente||lookup.patente||answers.equipo_patente)||answerFor(/(?:^|·\s*)patente$/);
 const candidates=equipment.filter(e=>e.empresa===COMPANY&&(equipmentId?String(e.id)===String(equipmentId):patent&&norm(e.patente)===norm(patent)));
 const machine=candidates.length===1?candidates[0]:{};
 const machineName=text(answers.qr_equipo||lookup.equipo||lookup.nombre||lookup._display)||[machine.tipo,machine.patente].filter(Boolean).join(' · ')||answerFor(/^(equipo|nombre (del )?equipo|maquinaria)$/);
 const associated=Boolean(machineName||equipmentId||patent);
 const combined=splitBrandModel(machine.marca);
 const dateField=form.campos.find(f=>f.type==='date'&&/(^fecha$|·\s*fecha$|fecha (de |del )?(registro|inspeccion))/.test(norm(f.label)));
 const rawDate=text(answers.qr_fecha||qr.fecha||(dateField&&answers[dateField.id]));
 const date=/^\d{4}-\d{2}-\d{2}$/.test(rawDate)?rawDate:new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(record.created_at));
 const displayDate=date.split('-').reverse().join('-');
 const author=text(answers.qr_nombre||qr.nombre||record.inspector)||'No informado';
 const work=text(record.proyecto_nombre||qr.obra_nombre)||'No informado';
 const values={
  'Quién realiza':author,'Obra':work,'Fecha':displayDate,
  'Equipo':associated?(machineName||patent||'No informado'):'No aplica',
  'Marca':associated?(text(lookup.marca)||answerFor(/(?:^|·\s*)marca$/)||combined.brand||'No informado'):'No aplica',
  'Modelo':associated?(text(lookup.modelo)||answerFor(/(?:^|·\s*)modelo(?: (del? )?(equipo|vehiculo|maquinaria))?$/)||text(machine.modelo)||combined.model||'No informado'):'No aplica'
 };
 const marker=`Registro Obraxis #${record.id} · Formulario #${form.id}`;
 const title=[form.titulo,work,associated?(patent||machineName):null,displayDate,`#${String(record.id).padStart(6,'0')}`].filter(Boolean).join(' | ').slice(0,16384);
 const description=[`**${form.titulo}**`,'',...Object.entries(values).map(([name,value])=>`**${name}:** ${value}`),'',`Enviado: ${new Date(record.created_at).toLocaleString('es-CL',{timeZone:'America/Santiago'})}`,'',marker,'Origen: Obraxis · EMINSG'].join('\n');
 const pdfName=`${text(form.titulo).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_-]+/g,'_').slice(0,90)}_${date}_registro-${record.id}.pdf`;
 return {form,answers,values,date,displayDate,marker,title,description,pdfName};
}
export function machineryModel(report,equipment=[]){
 if(report.empresa!==COMPANY)throw new Error('Reporte fuera de EMINSG.');
 const record={id:report.id,formulario_id:-1,created_at:report.created_at,proyecto_nombre:report.obra_nombre,inspector:report.operador||report.registrado_por,
 respuestas:{qr_fecha:report.fecha,qr_equipo:[report.equipo_tipo,report.equipo_patente].filter(Boolean).join(' · '),_qr_identidad:{equipo_id:report.equipo_id,patente:report.equipo_patente}}};
 const model=recordModel(record,{id:-1,empresa:COMPANY,titulo:'Reporte de maquinaria',campos:[]},equipment);
 const marker=`Reporte de maquinaria Obraxis #${report.id}`;
 return {...model,marker,description:model.description.replace(model.marker,marker),pdfName:`Reporte_maquinaria_${report.fecha}_${report.id}.pdf`};
}
