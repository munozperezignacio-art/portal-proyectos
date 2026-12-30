import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Archive, Award, Building2, ChevronRight, ClipboardCheck, FileCheck2, Layers, RefreshCw } from 'lucide-react';
import { supabase } from '../supabaseClient';
import ModuleHeader from './ModuleHeader';
import CalidadObras from './CalidadObras';
import QualitySpecialties from './QualitySpecialties';
import QualitySpecialtyDefaults from './QualitySpecialtyDefaults';
import useUserPermissions from '../utils/useUserPermissions';
import { can } from '../utils/permissionsCatalog';

// Calidad global: el centro de calidad de la empresa. Reúne el estado de todas las obras, la operación
// de cada una y, en Especialidades, todo lo de las especialidades: protocolos, configuración y criterios.
// Dentro de una obra, Calidad solo opera; no configura.
const SECTIONS = {
  obras: { title: 'Calidad por obra', Icon: Building2, tag: 'PAC · RDI · NC', text: 'PAC, solicitudes RDI, entrega y recepción de partidas y no conformidades de la obra que elijas.' },
  especialidades: { title: 'Especialidades', Icon: Layers, tag: 'Protocolos y configuración', text: 'Todo lo de las especialidades en un lugar: protocolos de cada obra, su configuración y los criterios de aceptación, generales o por obra.' },
};
// Una obra terminada o archivada sale de la vista principal; queda a un clic en "Obras terminadas".
export const isClosedWork = obra => ['terminada', 'archivada'].includes(String(obra?.estado || '').trim().toLowerCase());
const today = () => new Date().toISOString().slice(0, 10);
const open = estado => !['Cerrada', 'Verificada'].includes(estado);

export function qualityByWork(obras, pacs, rdis, ncs, day = today()) {
  const rows = new Map(obras.map(o => [o.nombre, { obra: o, pac: 0, rdi: 0, nc: 0, vencidas: 0 }]));
  const at = name => rows.get(name);
  pacs.forEach(p => { if (at(p.obra_nombre) && p.estado === 'Activo') at(p.obra_nombre).pac += 1; });
  rdis.forEach(r => { if (at(r.obra_nombre) && ['Borrador', 'Enviada', 'Observada'].includes(r.estado)) at(r.obra_nombre).rdi += 1; });
  ncs.forEach(n => { const row = at(n.obra_nombre); if (!row || !open(n.estado)) return; row.nc += 1; if (n.fecha_compromiso && n.fecha_compromiso < day) row.vencidas += 1; });
  return [...rows.values()].sort((a, b) => b.vencidas - a.vencidas || b.nc - a.nc || b.rdi - a.rdi || a.obra.nombre.localeCompare(b.obra.nombre));
}

export default function CalidadCentro({ user, onBack }) {
  const empresa = user?.empresa || null;
  const { permissions, loading: permissionsLoading } = useUserPermissions(user);
  const canView = can(user, permissions, 'obras.calidad.ver');
  const [section, setSection] = useState('');
  const [workName, setWorkName] = useState('');
  const [data, setData] = useState({ obras: [], pacs: [], rdis: [], ncs: [] });
  const [parts, setParts] = useState(null);
  const [showClosed, setShowClosed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setMessage('');
    try {
      const list = (table, columns) => supabase.from(table).select(columns).eq('empresa', empresa);
      const results = await Promise.all([
        list('obras', 'id, nombre, empresa, estado, cliente, cliente_email, cliente_telefono, admin_contrato').order('nombre'),
        list('calidad_pac', 'obra_nombre, estado'), list('calidad_rdi', 'obra_nombre, estado'),
        list('calidad_no_conformidades', 'obra_nombre, estado, fecha_compromiso'),
      ]);
      const failed = results.find(r => r.error);
      if (failed) throw failed.error;
      const [obras, pacs, rdis, ncs] = results.map(r => r.data || []);
      setData({ obras, pacs, rdis, ncs });
    } catch (error) { setMessage('No fue posible cargar Calidad: ' + error.message); }
    finally { setLoading(false); }
  }, [empresa]);
  useEffect(() => { if (canView) load(); }, [load, canView]);

  const all = useMemo(() => qualityByWork(data.obras, data.pacs, data.rdis, data.ncs), [data]);
  const closedCount = all.filter(r => isClosedWork(r.obra)).length;
  const rows = all.filter(r => isClosedWork(r.obra) === showClosed);
  const active = useMemo(() => all.filter(r => !isClosedWork(r.obra)), [all]);
  const totals = useMemo(() => active.reduce((t, r) => ({ pac: t.pac + r.pac, rdi: t.rdi + r.rdi, nc: t.nc + r.nc, vencidas: t.vencidas + r.vencidas }), { pac: 0, rdi: 0, nc: 0, vencidas: 0 }), [active]);
  const work = data.obras.find(o => o.nombre === workName) || null;

  // Especialidades necesita las partidas de la obra elegida: se vinculan a cada especialidad y filtran sus protocolos.
  useEffect(() => {
    if (section !== 'especialidades' || !work) return;
    let active = true; setParts(null);
    supabase.from('partidas_obra').select('id, partida, unidad, es_titulo').eq('empresa', empresa).eq('obra_id', work.id).order('id')
      .then(({ data: list, error }) => { if (!active) return; if (error) { setMessage('No fue posible cargar las partidas: ' + error.message); setParts([]); } else setParts((list || []).filter(p => !(p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo))); });
    return () => { active = false; };
  }, [section, work, empresa]);

  const go = (next, name = workName) => { setMessage(''); setWorkName(name); setSection(next); };
  const back = () => { if (section) { setSection(''); setMessage(''); load(); } else onBack(); };

  if (permissionsLoading) return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Cargando permisos…</div>;
  if (!canView) return <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center text-sm font-bold text-amber-900">Tu perfil no tiene permiso para ver Calidad.</div>;

  const current = SECTIONS[section];
  const picker = <WorkPicker obras={data.obras} value={workName} onChange={setWorkName} label="Obra" empty={section === 'especialidades' ? 'Toda la empresa · criterios generales' : 'Selecciona una obra'} />;
  return <div className="space-y-5">
    <ModuleHeader title={current ? current.title : 'Calidad Global'} subtitle={current ? 'Calidad Global' : 'Centro de calidad de la empresa: estado de todas las obras, especialidades y su configuración.'} Icon={Award} onBack={back}
      actions={!section && <button type="button" onClick={load} className="flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700"><RefreshCw className="h-3.5 w-3.5" />Actualizar</button>} />
    {message && <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">{message}</div>}

    {!section && <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi Icon={AlertTriangle} label="NC vencidas" value={totals.vencidas} detail="Sin cerrar tras su fecha de compromiso" tone={totals.vencidas ? 'rose' : 'slate'} />
        <Kpi Icon={AlertTriangle} label="NC abiertas" value={totals.nc} detail={`En ${active.filter(r => r.nc).length} obra(s)`} tone={totals.nc ? 'amber' : 'slate'} />
        <Kpi Icon={FileCheck2} label="RDI pendientes" value={totals.rdi} detail="Por inspeccionar o resolver" tone="blue" />
        <Kpi Icon={ClipboardCheck} label="PAC activos" value={totals.pac} detail={`${active.length} obra(s) activas`} tone="emerald" />
      </div>

      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Submódulos de calidad</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {Object.entries(SECTIONS).map(([id, { title, Icon, text, tag }]) => <button type="button" key={id} onClick={() => go(id)} aria-label={title}
          className="group flex min-h-[170px] cursor-pointer flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-primary hover:shadow-md">
          <div className="flex items-start justify-between">
            <div className="rounded-2xl bg-primary/10 p-3.5 text-primary transition-all duration-300 group-hover:bg-primary group-hover:text-white"><Icon className="h-5 w-5" /></div>
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[9px] font-extrabold uppercase text-primary">{tag}</span>
          </div>
          <div className="mt-3 space-y-1"><h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 transition group-hover:text-primary">{title}</h3><p className="text-[11px] leading-snug text-slate-500">{text}</p></div>
        </button>)}
      </div>

      <section aria-label="Estado de calidad por obra" className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-sm font-black text-slate-900">{showClosed ? 'Obras terminadas' : 'Estado de calidad por obra'}</h3><p className="text-xs text-slate-500">{showClosed ? 'Obras terminadas o archivadas. No cuentan en los totales de arriba.' : 'Obras activas, primero las que tienen no conformidades vencidas.'}</p></div>
          {(closedCount > 0 || showClosed) && <button type="button" onClick={() => setShowClosed(!showClosed)} className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Archive className="h-3.5 w-3.5" />{showClosed ? 'Volver a obras activas' : `Ver obras terminadas (${closedCount})`}</button>}</div>
        {loading ? <p role="status" className="p-6 text-center text-sm text-slate-500">Cargando obras…</p> : !rows.length ? <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">{showClosed ? 'No hay obras terminadas.' : 'No hay obras activas.'}</p> :
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] border-collapse text-left">
            <thead><tr>{['Obra', 'PAC activos', 'RDI pendientes', 'NC abiertas', 'NC vencidas', ''].map((h, i) => <th scope="col" key={i} className={`border-b border-slate-200 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 ${i ? 'text-center' : ''}`}>{h}</th>)}</tr></thead>
            <tbody>{rows.map(r => <tr key={r.obra.id} className="border-b border-slate-100 last:border-0">
              <td className="px-3 py-3"><p className="text-sm font-bold text-slate-900">{r.obra.nombre}</p>{r.obra.cliente && <p className="text-[11px] text-slate-500">{r.obra.cliente}</p>}</td>
              <Count n={r.pac} /><Count n={r.rdi} tone="blue" /><Count n={r.nc} tone="amber" /><Count n={r.vencidas} tone="rose" />
              <td className="px-3 py-3"><div className="flex items-center justify-end gap-2">
                <button type="button" aria-label={`Especialidades de ${r.obra.nombre}`} title="Protocolos y configuración de las especialidades de esta obra" onClick={() => go('especialidades', r.obra.nombre)} className="flex cursor-pointer items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Layers className="h-3.5 w-3.5" />Especialidades</button>
                <button type="button" aria-label={`Ver calidad de ${r.obra.nombre}`} onClick={() => go('obras', r.obra.nombre)} className="flex cursor-pointer items-center gap-1 rounded-xl bg-blue-900 px-3 py-2 text-xs font-bold text-white hover:bg-blue-800">Ver calidad<ChevronRight className="h-3.5 w-3.5" /></button>
              </div></td>
            </tr>)}</tbody>
          </table></div>}
      </section>
    </>}

    {section === 'obras' && <>{picker}{work ? <CalidadObras key={work.id} bare user={user} obraInicial={work.nombre} obraPerfil={work} /> : <Pick text="Elige una obra para ver su control de calidad." />}</>}
    {section === 'especialidades' && <>{picker}
      {!work ? <>
        <Pick text="Elige una obra para trabajar los protocolos de sus especialidades, agregar especialidades o configurarlas. Sin obra, aquí se definen los criterios generales de la empresa." />
        <QualitySpecialtyDefaults empresa={empresa} />
      </> : parts === null ? <p role="status" className="p-6 text-center text-sm text-slate-500">Cargando partidas…</p> :
        <QualitySpecialties key={work.id} configurable user={user} work={work} parts={parts} />}
    </>}
  </div>;
}

function WorkPicker({ obras, value, onChange, label, empty }) {
  const open = obras.filter(o => !isClosedWork(o)), closed = obras.filter(isClosedWork);
  return <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
    <label className="flex min-w-0 flex-1 flex-wrap items-center gap-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">{label}
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="min-w-0 max-w-md flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold normal-case tracking-normal text-slate-900">
        <option value="">{empty}</option>{open.map(o => <option key={o.id} value={o.nombre}>{o.nombre}</option>)}
        {closed.length > 0 && <optgroup label="Obras terminadas">{closed.map(o => <option key={o.id} value={o.nombre}>{o.nombre}</option>)}</optgroup>}
      </select></label>
  </div>;
}
function Pick({ text }) { return <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{text}</div>; }
const TONES = { rose: 'border-rose-200 text-rose-700', amber: 'border-amber-200 text-amber-700', blue: 'border-slate-200 text-blue-800', emerald: 'border-slate-200 text-emerald-700', slate: 'border-slate-200 text-slate-500' };
function Kpi({ Icon, label, value, detail, tone }) {
  const [border, color] = TONES[tone].split(' ');
  return <div className={`rounded-2xl border bg-white p-4 ${border}`}><div className="flex items-center gap-2 text-slate-500"><Icon className={`h-4 w-4 ${color}`} /><span className="text-[10px] font-black uppercase tracking-wide">{label}</span></div><p className="mt-2 text-2xl font-black text-slate-900">{value}</p><p className="text-[10px] font-semibold text-slate-500">{detail}</p></div>;
}
const COUNT = { rose: 'bg-rose-100 text-rose-800', amber: 'bg-amber-100 text-amber-800', blue: 'bg-blue-100 text-blue-800' };
function Count({ n, tone }) { return <td className="px-3 py-3 text-center">{n ? <span className={`inline-block min-w-8 rounded-full px-2 py-1 text-xs font-black tabular-nums ${COUNT[tone] || 'bg-slate-100 text-slate-700'}`}>{n}</span> : <span className="text-xs text-slate-300">—</span>}</td>; }
