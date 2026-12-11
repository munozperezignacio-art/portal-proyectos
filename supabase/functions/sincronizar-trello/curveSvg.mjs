const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function curveSvg(snapshot){
  const points=snapshot.curve;
  if(!points?.length||points.some(p=>p.planned==null))throw new Error('No hay datos suficientes para la curva S.');
  const left=90,right=1130,top=185,bottom=525;
  const x=i=>left+(right-left)*i/Math.max(1,points.length-1), y=v=>bottom-(bottom-top)*Math.max(0,Math.min(100,v))/100;
  const line=key=>points.map((p,i)=>p[key]===null?'':`${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).filter(Boolean).join(' ');
  const latest=points.filter(p=>p.real!==null).at(-1);
  const percent=v=>`${Number(v).toFixed(1).replace('.',',')} %`;
  const text=(x,y,value,size=20,fill='#475569',extra='')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${escape(value)}</text>`;
  const labels=[...new Set(Array.from({length:6},(_,i)=>Math.round(i*(points.length-1)/5)))];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#ffffff"/><g font-family="Noto Sans">
  <rect width="1200" height="100" fill="#102b5c"/>
  ${text(40,43,'CURVA S · '+String(snapshot.workName||'Lonco').slice(0,50),28,'#ffffff')}
  ${text(40,78,`Obraxis · Avance acumulado · Corte ${snapshot.cutoff.split('-').reverse().join('/')}`,20,'#cbd5e1')}
  <line x1="90" y1="139" x2="135" y2="139" stroke="#1e40af" stroke-width="5"/>
  ${text(150,147,`Real ${percent(latest.real)}`,25,'#1e40af')}
  <line x1="460" y1="139" x2="505" y2="139" stroke="#16a34a" stroke-width="5" stroke-dasharray="10 6"/>
  ${text(520,147,`Programado ${percent(latest.planned)}`,25,'#15803d')}
  ${[0,25,50,75,100].map(v=>`<line x1="${left}" y1="${y(v)}" x2="${right}" y2="${y(v)}" stroke="#e2e8f0"/>${text(left-15,y(v)+7,`${v}%`,18,'#64748b','text-anchor="end"')}`).join('')}
  <polyline points="${line('planned')}" fill="none" stroke="#16a34a" stroke-width="4" stroke-dasharray="10 6" stroke-linejoin="round"/>
  <polyline points="${line('real')}" fill="none" stroke="#1e40af" stroke-width="5" stroke-linejoin="round"/>
  ${labels.map(i=>text(x(i),560,points[i].date.slice(5).split('-').reverse().join('/'),18,'#475569','text-anchor="middle"')).join('')}
  ${text(90,606,'Avance valorizado según presupuesto y programación vigentes · Fuente: Obraxis',17,'#64748b')}
  </g></svg>`;
}
