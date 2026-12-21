import {hasPileControl,pileControlIssue} from './pileRow.mjs';
export const topographyFields = [
 ['cota_inicial','Cota inicial (m)'],['cota_final','Cota final (m)'],
 ['norte_real','Norte medido (m)'],['este_real','Este medido (m)'],['cota_real','Cota medida (NPT)'],
];
export const topographyControlKeys=['tipo_control','deformacion','profundidad_control','observaciones'];
export function topographyPayload(element, row, date) {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date)throw new Error('Indica una fecha válida: AAAA-MM-DD.');
 const values={};
 for(const [key] of topographyFields){
  const value=String(row[key]??'').trim().replace(',','.');
  if(value!==''&&!/^-?\d+(\.\d+)?$/.test(value))throw new Error(`Dato numérico inválido en pila ${element.numero}.`);
  values[key]=value;
 }
 if(values.cota_inicial===''||values.cota_final==='')throw new Error(`Completa las cotas inicial y final de la pila ${element.numero}.`);
 // BST/CST y comentario de la pila: mismas claves que edita Calidad en la web. Solo se envían si se tocaron en esta fila.
 const extra={};
 for(const key of topographyControlKeys){
  if(row[key]===undefined)continue;
  const text=String(row[key]??'').trim();
  const value=key==='observaciones'||key==='tipo_control'?text:text.replace(',','.');
  if(['deformacion','profundidad_control'].includes(key)&&value!==''&&!/^-?\d+(\.\d+)?$/.test(value))throw new Error(`Dato numérico inválido en pila ${element.numero}.`);
  extra[key]=value;
 }
 const merged={...(row.baseTopography??element.topografia??{}),...extra};
 // Un control heredado incompleto no bloquea guardar cotas; solo se exige si se editó aquí.
 if(['tipo_control','deformacion','profundidad_control'].some(key=>row[key]!==undefined)&&hasPileControl(merged)&&pileControlIssue(merged))throw new Error(`BST / CST de la pila ${element.numero}: ${pileControlIssue(merged)}`);
 return {element_id:element.id,partida_id:element.partida_id,revision:row.baseRevision??element.revision_topografia,
  datos:{...merged,...values,fecha_medicion:date}};
}
export function configuredPileParts(settings,parts){return settings.filter(s=>parts.some(p=>Number(p.id)===Number(s.partida_id)));}
