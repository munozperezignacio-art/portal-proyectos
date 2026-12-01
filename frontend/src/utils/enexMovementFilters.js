export function filterFuelMovements(rows,{portal='',from='',to='',work='',center='',status='',search=''}={}) {
 const term=search.trim().toLocaleLowerCase('es');
 return rows.filter(r=>(!portal||r.portal===portal)
  &&(!from||r.occurred_local.slice(0,10)>=from)&&(!to||r.occurred_local.slice(0,10)<=to)
  &&(!work||String(r.assignment?.obra_id)===work)&&(!center||String(r.assignment?.centro_gestion_id)===center)
  &&(!status||(status==='pending'?!r.assignment:!!r.assignment))
  &&(!term||[r.vehicle,r.document,r.station,r.station_commune].some(v=>String(v||'').toLocaleLowerCase('es').includes(term))))
  .sort((a,b)=>b.occurred_local.replace(' ','T').localeCompare(a.occurred_local.replace(' ','T'))||String(a.id).localeCompare(String(b.id)));
}
