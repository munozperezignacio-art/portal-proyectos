// Reglas puras de la tarjeta de pila en la jornada de ejecución (probadas en pileRow.test.cjs).
// BST/CST y comentario viajan dentro de la fila de la pila, con los mismos nombres que usa Calidad en la web.
const present=value=>value!==undefined&&value!==null&&String(value).trim()!=='';
export const hasPileControl=row=>['tipo_control','deformacion','profundidad_control'].some(key=>present(row?.[key]));
export const hasPileComment=row=>present(row?.observaciones);
// Un control a medias no bloquea la jornada, pero se avisa en la tarjeta.
export function pileControlIssue(row){
 if(!hasPileControl(row))return '';
 if(!['BST','CST'].includes(row.tipo_control))return 'Elige BST o CST.';
 if(!present(row.deformacion)||!present(row.profundidad_control))return 'Falta deformación o profundidad del control.';
 return '';
}
// Resumen de una línea para la pila plegada.
export function pileSummary(row,volume=''){
 const bits=[];
 if(present(row?.paladas))bits.push(`${row.paladas} paladas`);
 if(present(row?.longitud))bits.push(`${row.longitud} m`);
 if(volume)bits.push(volume);
 if(['BST','CST'].includes(row?.tipo_control))bits.push(row.tipo_control);
 return bits.join(' · ')||'Sin datos todavía';
}
// Al terminar una pila se pliega; al reabrirla o crearla queda desplegada.
export const pileExpanded=(row,override)=>override===undefined?!row?.terminada:override;
