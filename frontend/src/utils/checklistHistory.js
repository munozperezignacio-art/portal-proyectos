import {signFileRefs} from './storedFiles.js';
// List metadata only: snapshots, signatures and attachments are loaded on demand.
export const FORM_SUMMARY = 'id,titulo,descripcion,categoria,empresa,codigo,revision,fecha_revision,publico_token,created_at,control:campos->control_documental';
export const RESPONSE_SUMMARY = 'id,formulario_id,proyecto_nombre,inspector,created_at,identidad:respuestas->_qr_identidad,tipo:respuestas->>tipo,descripcion:respuestas->>descripcion,seguimiento:respuestas->__seguimiento_accidente';

export async function allChecklistPages(factory) {
  const rows=[];
  for(let offset=0;;offset+=50){
    const {data,error}=await factory().order('id',{ascending:false}).range(offset,offset+49);
    if(error)throw new Error(`No se pudieron cargar los registros: ${error.message}`);
    rows.push(...(data||[]));
    if(!data||data.length<50)return rows;
  }
}
export const summaryForm = row => ({...row,campos:{control_documental:row.control||{}}});
export const summaryResponse = row => ({...row,_summary:true,respuestas:{_qr_identidad:row.identidad,tipo:row.tipo,descripcion:row.descripcion,__seguimiento_accidente:row.seguimiento}});
export function historicalPreventionForm(form) {
  const category=String(form?.categoria||'general').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  return ['prevencion','general','maquinaria'].includes(category);
}
// Checklist llenado para un equipo (QR de maquinaria): pertenece a los registros de Maquinaria.
export const isEquipmentChecklist = row => Boolean(row?.checklist_equipo_id || row?.identidad?.equipo_id || row?.respuestas?._qr_identidad?.equipo_id);
export async function loadChecklistDetail(db, row, company) {
  if(!row._summary)return row;
  const {data,error}=await db.from('prevencion_respuestas').select('*,prevencion_formularios!inner(*)')
    .eq('id',row.id).eq('prevencion_formularios.empresa',company).eq('proyecto_nombre',row.proyecto_nombre).single();
  if(error)throw new Error(`No se pudo abrir el registro: ${error.message}`);
  if(!data)throw new Error('Registro no disponible o sin acceso.');
  // Fotos y firmas en Storage se muestran con URL firmadas. No guardes de vuelta
  // estas respuestas: vuelve a leer la fila antes de actualizarla.
  const [respuestas,firma_url]=await Promise.all([signFileRefs(db,data.respuestas),signFileRefs(db,data.firma_url)]);
  return {...data,respuestas,firma_url,kind:row.kind,date:row.date,formulario:data.respuestas?._qr_formulario||data.prevencion_formularios};
}
