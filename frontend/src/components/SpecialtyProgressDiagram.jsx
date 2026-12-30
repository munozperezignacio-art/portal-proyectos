import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ChevronDown, ChevronUp, Maximize2, Minimize2} from 'lucide-react';
import {supabase} from '../supabaseClient';
import PilePlan from './PilePlan';
import PilePlan3D from './PilePlan3D';
import {SCALE_KINDS, VIEWER_KINDS, VIEWER_ORDER, depthColor, depthRange, gravelCriteria, workCriteria, isFlagged, pileStates, scaleColor, scaleInfo, scaleValue, viewerSettings, viewerSummary} from '../utils/pileViewer';
import {loadSpecialtyDefaults} from '../utils/specialtyDefaults';

// Progress viewer of the pile specialty (Obras → Avance → Visor de pilas): the plan by coordinates in 2D, or the same
// field in 3D with each pile hanging down to its executed length. Colours flag the piles whose gravel fell
// outside the range the company accepts (geometric volume × compaction factor ± tolerance) and the ones
// shorter than the project length.
const fmt = (value, digits = 2) => value == null ? '—' : Number(value).toLocaleString('es-CL', {maximumFractionDigits: digits});
const day2 = date => String(date || '').split('-').reverse().join('-');
const chip = active => `rounded-full border px-3 py-1 text-[11px] font-bold cursor-pointer ${active ? 'border-blue-900 bg-blue-900 text-white' : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'}`;
const caption = 'text-[10px] font-extrabold uppercase tracking-wider text-slate-500';
// Conforming and pending piles step back so the flagged ones can be found in a dense field.
const FADED = {fill: '#f1f5f9', stroke: '#cbd5e1', text: '#94a3b8', faded: true};
// Full screen: the drawing takes the whole screen and the options and the key float over it, see-through.
const floating = 'rounded-xl border border-slate-200 bg-white/85 shadow-sm backdrop-blur';
const iconButton = 'rounded-lg p-1.5 text-blue-900 hover:bg-slate-100 cursor-pointer';
const Dot = ({colour}) => <span aria-hidden="true" className="inline-block h-3 w-3 shrink-0 rounded-full border" style={{background: colour.fill, borderColor: colour.stroke}}/>;

const today = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
export default function SpecialtyProgressDiagram({workId, company, parts, cutoff = today()}) {
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [chosenDay, setDay] = useState('');
  const [mode, setMode] = useState('2d'), [paint, setPaint] = useState('status'), [front, setFront] = useState('');
  const [companyCriteria, setCriteria] = useState({}), [focus, setFocus] = useState(false), [chosenScale, setScale] = useState('');
  const day = chosenDay || cutoff;
  const root = useRef(null);
  const [full, setFull] = useState(false), [openOptions, setOpenOptions] = useState(true), [openKey, setOpenKey] = useState(true), [screen, setScreen] = useState(600);
  // The browser's own full screen where it exists (it also hides the rest of the app); elsewhere, as on
  // an iPhone, the viewer simply covers the page.
  const enterFull = () => {
    const wide = window.innerWidth >= 640;
    setOpenOptions(wide); setOpenKey(wide); setScreen(window.innerHeight); setFull(true);
    try {root.current?.requestFullscreen?.()?.catch?.(() => {});} catch {/* covers the page instead */}
  };
  const leaveFull = useCallback(() => {
    setFull(false);
    if (document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {});
  }, []);
  useEffect(() => {
    if (!full) return undefined;
    const resize = () => setScreen(window.innerHeight);
    let entered = !!document.fullscreenElement;
    const native = () => {resize(); if (document.fullscreenElement) entered = true; else if (entered) setFull(false);};
    const key = e => {if (e.key === 'Escape') leaveFull();};
    const scroll = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('resize', resize); document.addEventListener('fullscreenchange', native); window.addEventListener('keydown', key);
    return () => {document.body.style.overflow = scroll; window.removeEventListener('resize', resize); document.removeEventListener('fullscreenchange', native); window.removeEventListener('keydown', key);};
  }, [full, leaveFull]);
  useEffect(() => {
    let active = true;
    setState(null); setError(''); setSelectedId(null); setFront('');
    supabase.rpc('specialty_api', {p_work: workId, p_action: 'state', p_data: {}}).then(({data, error: failure}) => {
      if (!active) return;
      if (failure) setError('No se pudo consultar el visor de pilas.');
      else setState(data);
    }).catch(() => {if (active) setError('No se pudo consultar el visor de pilas.');});
    return () => {active = false;};
  }, [workId]);
  useEffect(() => {
    let active = true;
    setCriteria({});
    // Without the company settings the viewer still works: it compares against the bare geometric volume.
    loadSpecialtyDefaults(company, 'pilas_grava').then(({datos}) => {if (active) setCriteria(datos);}).catch(() => {});
    return () => {active = false;};
  }, [company]);
  const partKey = parts.map(p => p.id).join(',');
  const fixed = state?.settings?.[0]?.datos_fijos;
  // A work can set its own factor and tolerances; where it does not, the company's apply.
  const criteria = useMemo(() => workCriteria(companyCriteria, fixed), [companyCriteria, fixed]);
  const all = useMemo(() => {
    const allowed = new Set(partKey.split(','));
    return pileStates({elements: (state?.elements || []).filter(e => allowed.has(String(e.partida_id)) && e.norte != null && e.este != null), sessions: (state?.sessions || []).filter(s => allowed.has(String(s.partida_id))), fixed, criteria, cutoff: day});
  }, [state, partKey, fixed, criteria, day]);
  const fronts = useMemo(() => [...new Set(all.map(p => p.frente))].sort((a, b) => a.localeCompare(b, 'es', {numeric: true})), [all]);
  const current = fronts.includes(front) ? front : '';
  const piles = useMemo(() => current ? all.filter(p => p.frente === current) : all, [all, current]);
  const summary = useMemo(() => viewerSummary(piles), [piles]);
  const range = useMemo(() => depthRange(piles), [piles]);
  // A flag picked in the key takes over the colours: only its piles, graded by how far off they are.
  const scale = useMemo(() => paint === 'status' && SCALE_KINDS.includes(chosenScale) ? scaleInfo(piles, chosenScale) : null, [paint, chosenScale, piles]);
  // Any other state picked in the key (conforming, pending…) simply leaves only its piles in colour.
  const only = paint === 'status' && chosenScale && !scale ? chosenScale : '';
  const colourOf = useCallback(p => {
    if (paint === 'depth') return p.executed ? depthColor(p.longitud, range?.min, range?.max) : VIEWER_KINDS.pending;
    if (scale) {const value = scaleValue(p, scale.kind); return value == null ? FADED : scaleColor(scale.kind, value, scale.min, scale.max);}
    if (only) return p.kind === only ? VIEWER_KINDS[p.kind] : FADED;
    return focus && !isFlagged(p) ? FADED : VIEWER_KINDS[p.kind];
  }, [paint, range, focus, scale, only]);
  const selected = piles.find(p => p.id === selectedId);
  const daily = piles.filter(p => p.fecha === day);
  const cfg = viewerSettings(fixed), rule = gravelCriteria(criteria);
  const flagged = piles.filter(isFlagged).length;
  const pick = p => setSelectedId(p ? p.id : null);
  const ready = !error && !!state && all.length > 0;
  return <section ref={root} aria-label="Visor de avance de pilas" className={full ? 'fixed inset-0 z-[1000] overflow-hidden bg-slate-50' : 'rounded-2xl border border-slate-200 bg-white p-5 space-y-4'}>
   <div className={full ? `${floating} absolute left-3 top-3 z-20 max-h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)] space-y-3 overflow-y-auto p-3 sm:w-[26rem]` : 'space-y-4'}>
    <div className={`flex flex-wrap justify-between gap-3 ${full ? 'items-center' : 'items-start'}`}>
      <div className="min-w-0">{full ? <h3 className="text-sm font-bold text-slate-900">Pilas de grava</h3> : <><h3 className="font-bold text-slate-900">Visor de avance · Pilas de grava</h3><p className="mt-1 text-xs text-slate-500">Plano por coordenadas o vista 3D con la profundidad ejecutada de cada pila.</p></>}</div>
      <div className="flex items-center gap-2">
      <div role="group" aria-label="Tipo de vista" className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">{[['2d', 'Plano 2D'], ['3d', 'Vista 3D']].map(([id, text]) => <button type="button" key={id} aria-pressed={mode === id} onClick={() => setMode(id)} className={`rounded-lg px-3.5 py-1.5 text-xs font-bold cursor-pointer ${mode === id ? 'bg-white text-blue-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>{text}</button>)}</div>
      {full && <button type="button" aria-expanded={openOptions} aria-label={openOptions ? 'Ocultar opciones' : 'Mostrar opciones'} title={openOptions ? 'Ocultar opciones' : 'Mostrar opciones'} onClick={() => setOpenOptions(v => !v)} className={iconButton}>{openOptions ? <ChevronUp className="h-4 w-4"/> : <ChevronDown className="h-4 w-4"/>}</button>}
      {ready && <button type="button" aria-pressed={full} aria-label={full ? 'Salir de pantalla completa' : 'Ver en pantalla completa'} title={full ? 'Salir de pantalla completa (Esc)' : 'Ver en pantalla completa'} onClick={full ? leaveFull : enterFull} className={`flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-blue-900 hover:bg-slate-50 cursor-pointer`}>{full ? <Minimize2 className="h-4 w-4"/> : <><Maximize2 className="h-4 w-4"/><span className="hidden sm:inline">Pantalla completa</span></>}</button>}
      </div>
    </div>
    {(!full || openOptions) && <div className={`flex flex-wrap items-end gap-y-3 ${full ? 'gap-x-4' : 'gap-x-6'}`}>
      <label className={caption}>Fecha del visor<input type="date" value={day} onChange={e => {setDay(e.target.value); setSelectedId(null);}} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900"/></label>
      <div><span className={caption}>Colorear por</span><div role="group" aria-label="Colorear por" className="mt-1 flex flex-wrap gap-1.5">{[['status', 'Cumplimiento'], ['depth', 'Profundidad']].map(([id, text]) => <button type="button" key={id} aria-pressed={paint === id} className={chip(paint === id)} onClick={() => setPaint(id)}>{text}</button>)}</div></div>
      {paint === 'status' && !scale && !only && <div><span className={caption}>Mostrar</span><div role="group" aria-label="Mostrar" className="mt-1 flex flex-wrap gap-1.5">{[[false, 'Todas'], [true, 'Solo con observaciones']].map(([value, text]) => <button type="button" key={text} aria-pressed={focus === value} className={chip(focus === value)} onClick={() => setFocus(value)}>{text}{value && <span className="ml-1 font-normal opacity-80">{flagged}</span>}</button>)}</div></div>}
      {fronts.length > 1 && (fronts.length <= 6
        ? <div className="min-w-0"><span className={caption}>Estructura</span><div role="group" aria-label="Estructura" className="mt-1 flex flex-wrap gap-1.5">{[['', 'Todas'], ...fronts.map(f => [f, f])].map(([value, text]) => <button type="button" key={value} aria-pressed={current === value} className={chip(current === value)} onClick={() => {setFront(value); setSelectedId(null);}}>{text}<span className="ml-1 font-normal opacity-80">{value ? all.filter(p => p.frente === value).length : all.length}</span></button>)}</div></div>
        : <label className={caption}>Estructura<select aria-label="Estructura" value={current} onChange={e => {setFront(e.target.value); setSelectedId(null);}} className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900"><option value="">Todas las estructuras ({all.length})</option>{fronts.map(f => <option key={f} value={f}>{f} ({all.filter(p => p.frente === f).length})</option>)}</select></label>)}
    </div>}
    {error ? <p role="alert">{error}</p> : !state ? <p role="status">Cargando visor de pilas…</p> : !all.length ? <p>No hay pilas con coordenadas en las partidas seleccionadas.</p> : (!full || openOptions) && <>
      <p className={full ? 'text-xs text-slate-700' : 'text-sm text-slate-700'} role="status">Al {day2(day)}: <strong>{summary.executed}</strong> de {summary.total} pilas ejecutadas · {daily.length ? `${daily.length} ese día (${daily.map(p => p.numero).join(', ')})` : 'ninguna terminada ese día'}.</p>
      {summary.executed > 0 && (summary.sinDiametro > 0 || summary.sinLargoProyecto > 0) && <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        {summary.sinDiametro > 0 && <p>Falta el diámetro de las pilas, así que no se puede comparar la grava colocada con el volumen geométrico. Se ingresa en Calidad global → Especialidades → Pilas de grava → Configurar → Datos de los protocolos.</p>}
        {summary.sinLargoProyecto > 0 && <p>{summary.sinLargoProyecto === 1 ? '1 pila ejecutada no tiene' : `${summary.sinLargoProyecto} pilas ejecutadas no tienen`} largo de proyecto, así que no se puede saber si quedaron cortas. Se ingresa en Calidad global → Especialidades → Pilas de grava → Configurar: un largo para toda la obra en Datos de los protocolos, o pila a pila en Pilas y coordenadas.</p>}
      </div>}
    </>}
   </div>
    {ready && <>
      <div className={full ? '' : 'grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'}>
        <div className={full ? 'absolute inset-0' : 'min-w-0'}>{mode === '3d'
          ? <PilePlan3D piles={piles} colourOf={colourOf} selectedId={selectedId} onPick={pick} label="Vista 3D de pilas ejecutadas y pendientes" fill={full} height={full ? screen : undefined}/>
          : <PilePlan elements={piles} label="Plano de pilas ejecutadas y pendientes" tone={colourOf} legend={[]} frontFilter={false} className={full ? 'h-[100dvh]' : undefined} toolbarClass={full ? 'right-3 top-[5.75rem] sm:top-3' : undefined} pickedIds={selectedId ? [selectedId] : []} onPick={p => pick(p.id === selectedId ? null : p)}/>}</div>
        <div className={full ? `${floating} absolute inset-x-3 bottom-3 z-20 max-h-[50%] space-y-3 overflow-y-auto p-3 sm:inset-x-auto sm:bottom-auto sm:right-3 sm:top-16 sm:max-h-[calc(100%-5rem)] sm:w-80` : 'min-w-0 space-y-3'}>
          {full && <button type="button" aria-expanded={openKey} onClick={() => setOpenKey(v => !v)} className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"><span className={caption}>Leyenda y detalle{!openKey && selected ? ` · Pila ${selected.numero}` : ''}</span>{openKey ? <ChevronDown className="h-4 w-4 text-blue-900"/> : <ChevronUp className="h-4 w-4 text-blue-900"/>}</button>}
          {(!full || openKey) && <>
          {paint === 'status' ? <div>
            <ul aria-label="Leyenda de cumplimiento" className="space-y-0.5">{VIEWER_ORDER.filter(kind => summary.counts[kind] > 0 || ['ok', 'over', 'under', 'short', 'pending'].includes(kind)).map(kind => {
              const row = <><Dot colour={VIEWER_KINDS[kind]}/><span className="min-w-0 flex-1 font-bold">{VIEWER_KINDS[kind].label}</span><span className="tabular-nums font-black text-slate-900">{summary.counts[kind]}</span></>;
              return <li key={kind}>{summary.counts[kind] > 0 || chosenScale === kind
                ? <button type="button" aria-pressed={chosenScale === kind} title={SCALE_KINDS.includes(kind) ? 'Ver solo estas pilas, con escala de color' : 'Ver solo estas pilas'} onClick={() => {setScale(chosenScale === kind ? '' : kind); setSelectedId(null);}} className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1 text-left text-xs text-slate-700 cursor-pointer ${chosenScale === kind ? 'border-blue-900 bg-blue-50' : 'border-transparent hover:bg-slate-50'}`}>{row}</button>
                : <div className="flex items-center gap-2 border border-transparent px-2 py-1 text-xs text-slate-700">{row}</div>}</li>;
            })}</ul>
            {scale ? <div role="status" aria-label="Escala de color" className="mt-2 rounded-xl border border-slate-200 p-3">
              <p className={caption}>{scale.title}</p>
              {scale.count ? <><div aria-hidden="true" className="mt-1.5 h-3 rounded-full border border-slate-300" style={{background: `linear-gradient(to right, ${scaleColor(scale.kind, 0, 0, 1).fill}, ${scaleColor(scale.kind, 1, 0, 1).fill})`}}/>
                <p className="mt-1 flex justify-between text-xs font-bold tabular-nums text-slate-700"><span>{fmt(scale.min, scale.digits)} {scale.unit}</span><span>{fmt(scale.max, scale.digits)} {scale.unit}</span></p>
                <p className="mt-1 text-[11px] text-slate-500">{scale.count} {scale.count === 1 ? 'pila' : 'pilas'}, de la más leve (clara) a la más marcada (oscura){scale.kind === 'short' ? '' : ', en porcentaje respecto de la grava esperada'}. Incluye las que además tienen otra observación.</p></>
                : <p className="mt-1 text-xs text-slate-500">No hay pilas con esta observación en lo que se está mostrando.</p>}
              <button type="button" className="mt-2 text-xs font-bold text-blue-900 hover:underline cursor-pointer" onClick={() => setScale('')}>Volver a ver todas</button>
            </div> : only ? <div role="status" aria-label="Estado seleccionado" className="mt-2 rounded-xl border border-slate-200 p-3">
              <p className="text-xs text-slate-700">Se muestran en color solo las pilas en estado <strong>{VIEWER_KINDS[only].label}</strong>: {summary.counts[only] || 0}.</p>
              <button type="button" className="mt-2 text-xs font-bold text-blue-900 hover:underline cursor-pointer" onClick={() => setScale('')}>Volver a ver todas</button>
            </div> : !full && <p className="mt-1 px-2 text-[11px] text-slate-500">Toca un estado para ver solo esas pilas. "Más grava", "Menos grava" y "Largo inferior" se muestran además con una escala de color.</p>}
            {!full && <p className="mt-2 text-[11px] text-slate-500">Grava esperada = volumen geométrico{cfg.diametro ? ` (Ø ${fmt(cfg.diametro)} m × largo ejecutado)` : ''} × factor de compactación {fmt(rule.factor)}. Es conforme entre −{fmt(rule.inferior, 1)} % y +{fmt(rule.superior, 1)} % de lo esperado. El factor y la tolerancia se definen en Calidad global → Especialidades, para toda la empresa o para esta obra.</p>}
          </div> : <div>
            <p className={caption}>Largo ejecutado</p>
            {range ? <><div aria-hidden="true" className="mt-1.5 h-3 rounded-full border border-slate-300" style={{background: `linear-gradient(to right, ${depthColor(0, 0, 1).fill}, ${depthColor(1, 0, 1).fill})`}}/><p className="mt-1 flex justify-between text-xs font-bold tabular-nums text-slate-700"><span>{fmt(range.min)} m</span><span>{fmt(range.max)} m</span></p></> : <p className="mt-1 text-xs text-slate-500">Todavía no hay pilas ejecutadas con largo registrado.</p>}
            <p className="mt-2 flex items-center gap-2 text-xs font-bold text-slate-700"><Dot colour={VIEWER_KINDS.pending}/>Por ejecutar<span className="ml-auto tabular-nums font-black text-slate-900">{summary.counts.pending}</span></p>
          </div>}
          {mode === '3d' && !full && <p className="text-[11px] text-slate-500">En 3D, el tramo punteado en rojo es lo que le faltó a la pila para llegar al largo de proyecto; las pilas por ejecutar se ven en gris hasta su largo de proyecto.</p>}
          {selected ? <div role="status" aria-label="Detalle de la pila" className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-slate-800">
            <p className="flex flex-wrap items-center gap-2 font-bold text-slate-900"><Dot colour={VIEWER_KINDS[selected.kind]}/>Pila {selected.numero} · {selected.frente}</p>
            <p className="mt-0.5 text-xs font-bold" style={{color: VIEWER_KINDS[selected.kind].stroke}}>{VIEWER_KINDS[selected.kind].label}{selected.fecha ? ` · ejecutada el ${day2(selected.fecha)}` : ''}</p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
              <dt className="text-slate-500">Largo de proyecto</dt><dd className="tabular-nums">{selected.diseno == null ? 'Sin definir' : `${fmt(selected.diseno)} m`}</dd>
              {selected.executed && <><dt className="text-slate-500">Largo ejecutado</dt><dd className="tabular-nums">{selected.longitud == null ? 'Sin registrar' : `${fmt(selected.longitud)} m`}{selected.faltante > 0 ? ` · faltan ${fmt(selected.faltante)} m` : ''}</dd>
              <dt className="text-slate-500">Grava colocada</dt><dd className="tabular-nums">{selected.volumen == null ? 'Sin registrar' : `${fmt(selected.volumen)} m³`}</dd>
              <dt className="text-slate-500">Volumen geométrico</dt><dd className="tabular-nums">{selected.geometrico == null ? 'Sin datos' : `${fmt(selected.geometrico)} m³`}</dd>
              <dt className="text-slate-500">Grava esperada</dt><dd className="tabular-nums">{selected.esperado == null ? 'Sin datos' : `${fmt(selected.esperado)} m³ · conforme entre ${fmt(selected.minimo)} y ${fmt(selected.maximo)} m³`}</dd>
              {selected.desvio != null && <><dt className="text-slate-500">Desviación</dt><dd className="tabular-nums font-bold" style={{color: selected.gravel === 'ok' ? '#047857' : VIEWER_KINDS[selected.gravel].stroke}}>{selected.desvio >= 0 ? '+' : '−'}{fmt(Math.abs(selected.desvio) * 100, 1)} % respecto de lo esperado</dd></>}</>}
              <dt className="text-slate-500">Coordenadas</dt><dd className="tabular-nums">N {fmt(selected.norte, 3)} · E {fmt(selected.este, 3)}</dd>
            </dl>
          </div> : !full && <p className="rounded-xl border border-dashed border-slate-200 p-3 text-xs text-slate-500">Toca una pila para ver su largo, su grava y su fecha de ejecución.</p>}
          </>}
        </div>
      </div>
    </>}
  </section>;
}
