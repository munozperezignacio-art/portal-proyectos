// Quote the PostgREST value so punctuation cannot change the filter expression.
export function auditSearchFilter(search) {
 const value=String(search||'').trim();
 if(!value)return '';
 const escaped=value.replace(/[\\%_*]/g,char=>'\\'+char).replace(/"/g,'\\"');
 return ['accion','descripcion','actor_nombre','actor_usuario','empresa','obra_nombre','modulo','entidad_tipo']
  .map(field=>field+'.ilike."%'+escaped+'%"').join(',');
}
