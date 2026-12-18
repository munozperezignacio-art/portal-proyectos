import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Plus, Settings, Pencil, FilePlus2, History, Trash2, Download } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { sendSystemEmail } from '../utils/emailService';
import { removeUploaded, uploadFile, openStoredFile, parseFileRef, fileMime } from '../utils/storedFiles';
import { ALL_DEPARTMENTS, workAreas, departmentTabs, filterByDepartment, alertRecipients, alertScopeLabel, alertEmail, chunk, parseEmails, procedureAreas, procedureAreasLabel } from '../utils/ptsDepartments';

// Botón de ícono con leyenda al pasar el mouse (o al enfocarlo con teclado).
function IconButton({ label, icon: Icon, onClick, disabled, tone = 'default' }) {
  const tones = {
    default: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
    primary: 'text-primary hover:bg-primary/10',
    danger: 'text-slate-500 hover:bg-red-50 hover:text-red-700',
  };
  return (
    <button type="button" aria-label={label} onClick={onClick} disabled={disabled}
      className={`group relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${tones[tone]}`}>
      <Icon className="h-4 w-4" aria-hidden="true" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white opacity-0 shadow transition group-hover:opacity-100 group-focus-visible:opacity-100">{label}</span>
    </button>
  );
}

// Alcance de un correo: todos los departamentos o solo los elegidos (varios).
function ScopePicker({ name, value, departments, onChange, disabled }) {
  const ids = (value.departamento_ids || []).map(Number);
  const toggle = id => onChange({ todos: false, departamento_ids: ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id] });
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
        <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="radio" name={name} checked={value.todos} disabled={disabled} onChange={() => onChange({ todos: true, departamento_ids: ids })} />Todos los departamentos</label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="radio" name={name} checked={!value.todos} disabled={disabled} onChange={() => onChange({ todos: false, departamento_ids: ids })} />Solo algunos</label>
      </div>
      {!value.todos && (
        departments.length ? (
          <div role="group" aria-label="Departamentos a notificar" className="flex flex-wrap gap-1.5">
            {departments.map(d => {
              const on = ids.includes(Number(d.id));
              return (
                <label key={d.id} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold cursor-pointer ${on ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 bg-white text-slate-600'}`}>
                  <input type="checkbox" className="sr-only" checked={on} disabled={disabled} onChange={() => toggle(Number(d.id))} />
                  {on ? '✓ ' : ''}{d.nombre}
                </label>
              );
            })}
          </div>
        ) : <p className="text-xs text-slate-500">Primero crea departamentos en la pestaña Departamentos.</p>
      )}
      {!value.todos && departments.length > 0 && !ids.length && <p className="text-xs text-amber-700">Elige al menos un departamento o este correo no recibirá avisos.</p>}
    </div>
  );
}

// Áreas de obra que cubre un departamento (las mismas de «Área / Especialidad» en la ficha de obra).
function AreaPicker({ departmentName, value, options, onChange, disabled }) {
  const [draft, setDraft] = useState('');
  const has = area => value.some(item => item.trim().toLowerCase() === area.trim().toLowerCase());
  const add = area => { const clean = area.trim(); if (clean && !has(clean)) onChange([...value, clean]); setDraft(''); };
  const available = options.filter(area => !has(area));
  const listId = `pts-areas-${departmentName.replace(/\W+/g, '-')}`;
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold uppercase text-slate-500">Áreas:</span>
        {value.map(area => (
          <span key={area} className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-900 border border-sky-200">
            {area}
            <button type="button" aria-label={`Quitar área ${area}`} disabled={disabled} onClick={() => onChange(value.filter(item => item !== area))} className="text-sky-500 hover:text-red-600 cursor-pointer">✕</button>
          </span>
        ))}
        {!value.length && <span className="text-xs italic text-slate-400">Sin áreas: sus PTS no aparecen en ninguna obra</span>}
      </div>
      <div className="flex gap-2">
        <input type="text" list={listId} value={draft} disabled={disabled} onChange={e => { const v = e.target.value; if (available.some(a => a === v)) add(v); else setDraft(v); }}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(draft); } }}
          aria-label={`Agregar área a ${departmentName}`} placeholder={available.length ? 'Elige o escribe un área de obra…' : 'Escribe un área de obra…'}
          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white p-1.5 text-xs" />
        <datalist id={listId}>{available.map(area => <option key={area} value={area} />)}</datalist>
        <button type="button" disabled={disabled || !draft.trim()} onClick={() => add(draft)} className="rounded-lg border border-slate-200 px-2.5 text-xs font-bold text-primary cursor-pointer disabled:opacity-40">Agregar área</button>
      </div>
    </div>
  );
}

// Áreas en las que aplica un PTS: todas las de su departamento, o una o varias de ellas.
function PtsAreasField({ department, todas, areas, onChange }) {
  const options = (department?.areas || []).filter(item => String(item).trim());
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const has = area => areas.some(item => same(item, area));
  const toggle = area => onChange({ todas_areas: false, areas: has(area) ? areas.filter(item => !same(item, area)) : [...areas, area] });
  const legend = <legend className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Áreas / Especialidades</legend>;
  if (!department) return <fieldset>{legend}<p className="text-xs text-slate-500">Elige un departamento para indicar sus áreas. Sin departamento, el procedimiento se ve en la Prevención de todas las obras.</p></fieldset>;
  if (!options.length) return <fieldset>{legend}<p className="text-xs text-amber-700">«{department.nombre}» aún no tiene áreas, así que sus procedimientos no aparecen en ninguna obra. Agrégalas en Configuraciones › Departamentos.</p></fieldset>;
  return (
    <fieldset className="space-y-2">
      {legend}
      <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
        <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="radio" name="pts-areas-alcance" checked={todas} onChange={() => onChange({ todas_areas: true, areas })} />Todas las de {department.nombre}</label>
        <label className="inline-flex items-center gap-1.5 cursor-pointer"><input type="radio" name="pts-areas-alcance" checked={!todas} onChange={() => onChange({ todas_areas: false, areas })} />Elegir áreas</label>
      </div>
      <div role="group" aria-label="Áreas del procedimiento" className="flex flex-wrap gap-1.5">
        {options.map(area => {
          const on = todas || has(area);
          return (
            <label key={area} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/40 ${todas ? 'cursor-default opacity-70' : 'cursor-pointer'} ${on ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 bg-white text-slate-600'}`}>
              <input type="checkbox" className="sr-only" checked={on} disabled={todas} onChange={() => toggle(area)} />
              {on ? '✓ ' : ''}{area}
            </label>
          );
        })}
      </div>
      <p className={`text-[11px] ${!todas && !areas.length ? 'text-amber-700' : 'text-slate-500'}`}>
        {todas ? `Se verá en las obras de todas las áreas de ${department.nombre}, incluidas las que se agreguen después.`
          : areas.length ? `Se verá solo en las obras de ${areas.length === 1 ? 'esta área' : 'estas áreas'}.`
          : 'Elige al menos un área.'}
      </p>
    </fieldset>
  );
}

function SettingsModal({ company, departments, alerts, areaOptions, onClose, onSaved, notify }) {
  const [section, setSection] = useState('departamentos');
  const [rows, setRows] = useState(departments);
  const [newName, setNewName] = useState('');
  const [draft, setDraft] = useState({ correo: '', todos: true, departamento_ids: [] });
  const [busy, setBusy] = useState(false);
  const original = id => departments.find(item => item.id === id);

  const addDepartment = async () => {
    const nombre = newName.trim();
    if (!nombre) return;
    setBusy(true);
    const { data, error } = await supabase.from('prevencion_departamentos').insert({ empresa: company, nombre, areas: [] }).select().single();
    setBusy(false);
    if (error) return notify(error.code === '23505' ? 'Ya existe un departamento con ese nombre.' : 'No se pudo crear el departamento. Revisa tus permisos.');
    setRows(prev => [...prev, data]); setNewName('');
    onSaved({ departments: [...departments, data] });
    notify(`Departamento «${data.nombre}» creado con éxito.`);
  };
  const saveDepartment = async row => {
    const nombre = row.nombre.trim();
    if (!nombre) return notify('El departamento necesita un nombre.');
    setBusy(true);
    const { data, error } = await supabase.from('prevencion_departamentos')
      .update({ nombre, areas: row.areas || [], updated_at: new Date().toISOString() })
      .eq('id', row.id).eq('empresa', company).select().single();
    setBusy(false);
    if (error) return notify(error.code === '23505' ? 'Ya existe un departamento con ese nombre.' : 'No se pudo guardar el departamento. Revisa tus permisos.');
    setRows(prev => prev.map(item => item.id === data.id ? data : item));
    onSaved({ departments: departments.map(item => item.id === data.id ? data : item) });
    notify(`Departamento «${data.nombre}» guardado con éxito.`);
  };
  const deleteDepartment = async row => {
    if (!window.confirm(`¿Eliminar el departamento «${row.nombre}»? Sus procedimientos quedarán sin departamento.`)) return;
    setBusy(true);
    const { error } = await supabase.from('prevencion_departamentos').delete().eq('id', row.id).eq('empresa', company);
    setBusy(false);
    if (error) return notify('No se pudo eliminar el departamento. Revisa tus permisos.');
    setRows(prev => prev.filter(item => item.id !== row.id));
    onSaved({
      departments: departments.filter(item => item.id !== row.id),
      alerts: alerts.map(a => ({ ...a, departamento_ids: (a.departamento_ids || []).filter(id => Number(id) !== Number(row.id)) })),
      removedDepartment: row.id,
    });
  };

  const { valid, invalid } = parseEmails(draft.correo);
  const addAlert = async () => {
    if (valid.length !== 1 || invalid.length) return notify('Escribe un correo válido.');
    if (alerts.some(a => a.correo.toLowerCase() === valid[0])) return notify('Ese correo ya está en la lista.');
    setBusy(true);
    const { data, error } = await supabase.from('prevencion_pts_alertas')
      .insert({ empresa: company, correo: valid[0], todos: draft.todos, departamento_ids: draft.todos ? [] : draft.departamento_ids }).select().single();
    setBusy(false);
    if (error) return notify(error.code === '23505' ? 'Ese correo ya está en la lista.' : 'No se pudo agregar el correo. Revisa tus permisos.');
    onSaved({ alerts: [...alerts, data] });
    setDraft({ correo: '', todos: true, departamento_ids: [] });
  };
  const updateAlert = async (alert, patch) => {
    const next = { ...alert, ...patch };
    onSaved({ alerts: alerts.map(a => a.id === alert.id ? next : a) });
    const { error } = await supabase.from('prevencion_pts_alertas')
      .update({ todos: next.todos, departamento_ids: next.todos ? [] : next.departamento_ids, updated_at: new Date().toISOString() })
      .eq('id', alert.id).eq('empresa', company);
    if (error) { onSaved({ alerts }); notify('No se pudo guardar el cambio. Revisa tus permisos.'); }
  };
  const deleteAlert = async alert => {
    const { error } = await supabase.from('prevencion_pts_alertas').delete().eq('id', alert.id).eq('empresa', company);
    if (error) return notify('No se pudo quitar el correo. Revisa tus permisos.');
    onSaved({ alerts: alerts.filter(a => a.id !== alert.id) });
  };

  const tabClass = id => `-mb-px border-b-2 px-3 py-2 text-xs font-bold cursor-pointer ${section === id ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-800'}`;
  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-slate-900/60 p-2 backdrop-blur-sm sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="pts-config-title" className="my-auto w-full max-w-2xl rounded-2xl border border-slate-100 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 id="pts-config-title" className="text-sm font-extrabold text-slate-800">Configuraciones de procedimientos</h3>
          <button type="button" aria-label="Cerrar configuraciones" disabled={busy} onClick={onClose} className="text-sm font-bold text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
        </div>
        <div role="tablist" aria-label="Secciones de configuración" className="mt-3 mb-4 flex gap-1 border-b border-slate-200">
          <button type="button" role="tab" aria-selected={section === 'departamentos'} onClick={() => setSection('departamentos')} className={tabClass('departamentos')}>Departamentos <span className="ml-1 rounded-full bg-slate-100 px-1.5 text-[11px]">{departments.length}</span></button>
          <button type="button" role="tab" aria-selected={section === 'correos'} onClick={() => setSection('correos')} className={tabClass('correos')}>Correos de alerta <span className="ml-1 rounded-full bg-slate-100 px-1.5 text-[11px]">{alerts.length}</span></button>
        </div>

        {section === 'departamentos' ? (
          <section className="space-y-3">
            <p className="text-xs text-slate-500">Cada departamento tiene su pestaña en la biblioteca. Sus áreas son las de «Área / Especialidad» en la ficha de obra: cada obra muestra en su Prevención los procedimientos de los departamentos que incluyen su área. En cada procedimiento puedes dejar todas las áreas de su departamento o elegir solo algunas.</p>
            <div className="flex gap-2">
              <input type="text" value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addDepartment(); } }}
                aria-label="Nombre del nuevo departamento" placeholder="Ej. Mantención, Operaciones, Calidad…" maxLength={80}
                className="min-w-0 flex-1 rounded-lg border border-slate-200 p-2 text-xs" />
              <button type="button" disabled={busy || !newName.trim()} onClick={addDepartment} className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"><Plus className="h-3.5 w-3.5" />Crear departamento</button>
            </div>
            {!rows.length && <p className="rounded-lg bg-slate-50 p-3 text-center text-xs text-slate-500">Aún no hay departamentos.</p>}
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {rows.map(row => {
                const before = original(row.id);
                const changed = before?.nombre !== row.nombre || JSON.stringify(before?.areas || []) !== JSON.stringify(row.areas || []);
                return (
                  <li key={row.id} className="space-y-2 p-3">
                    <div className="flex items-center gap-2">
                      <input type="text" value={row.nombre} maxLength={80} onChange={e => setRows(prev => prev.map(item => item.id === row.id ? { ...item, nombre: e.target.value } : item))}
                        onKeyDown={e => { if (e.key === 'Enter' && changed) { e.preventDefault(); saveDepartment(row); } }}
                        aria-label={`Nombre del departamento ${before?.nombre || row.nombre}`}
                        className="min-w-0 flex-1 rounded-lg border border-transparent p-1.5 text-xs font-bold hover:border-slate-200 focus:border-slate-300" />
                      {changed && <button type="button" disabled={busy} onClick={() => saveDepartment(row)} className="rounded-lg bg-primary px-2.5 py-1 text-xs font-bold text-white cursor-pointer disabled:opacity-50">Guardar</button>}
                      <IconButton label="Eliminar departamento" icon={Trash2} tone="danger" disabled={busy} onClick={() => deleteDepartment(row)} />
                    </div>
                    <AreaPicker departmentName={before?.nombre || row.nombre} value={row.areas || []} options={areaOptions} disabled={busy}
                      onChange={areas => setRows(prev => prev.map(item => item.id === row.id ? { ...item, areas } : item))} />
                  </li>
                );
              })}
            </ul>
          </section>
        ) : (
          <section className="space-y-3">
            <p className="text-xs text-slate-500">Reciben un aviso cuando un procedimiento o documento se registra, se edita o tiene nueva versión. Elige si cada correo recibe los avisos de todos los departamentos o solo de algunos.</p>
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <input type="email" value={draft.correo} onChange={e => setDraft({ ...draft, correo: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addAlert(); } }}
                aria-label="Nuevo correo de alerta" placeholder="correo@empresa.cl" className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs" />
              {draft.correo.trim() && invalid.length > 0 && <p className="text-xs text-red-600">Correo no válido.</p>}
              <ScopePicker name="pts-alerta-nueva" value={draft} departments={departments} onChange={patch => setDraft({ ...draft, ...patch })} />
              <div className="flex justify-end"><button type="button" disabled={busy || valid.length !== 1 || invalid.length > 0} onClick={addAlert} className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"><Plus className="h-3.5 w-3.5" />Agregar correo</button></div>
            </div>
            {!alerts.length && <p className="rounded-lg bg-slate-50 p-3 text-center text-xs text-slate-500">Aún no hay correos de alerta.</p>}
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {alerts.map(alert => (
                <li key={alert.id} className="space-y-2 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-800">{alert.correo}</p>
                      <p className="text-[11px] text-slate-500">{alertScopeLabel(alert, departments)}</p>
                    </div>
                    <IconButton label={`Quitar ${alert.correo}`} icon={Trash2} tone="danger" onClick={() => deleteAlert(alert)} />
                  </div>
                  <ScopePicker name={`pts-alerta-${alert.id}`} value={alert} departments={departments} onChange={patch => updateAlert(alert, patch)} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

const emptyForm = (count) => ({
  codigo: 'PTS-OBR-' + String(count + 1).padStart(3, '0'),
  nombre: '', area: '', areas: [], todas_areas: true, version: 'v1.0', departamento_id: '',
  archivo_nombre: '', archivo_base64: '', archivo_tamano: '',
});

export default function ProcedimientosPts({ user, canView, canCreate, canEdit, canDelete, canConfigure, ready, notify }) {
  const company = user?.empresa || 'Obraxis';
  const [procedures, setProcedures] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [areaOptions, setAreaOptions] = useState([]);
  const [tab, setTab] = useState(ALL_DEPARTMENTS);
  const [modal, setModal] = useState(false);
  const [source, setSource] = useState(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState({});
  const [form, setForm] = useState(emptyForm(0));
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    if (!ready || !canView) return;
    let active = true;
    (async () => {
      const [list, deps, conf, works] = await Promise.all([
        supabase.from('prevencion_procedimientos').select('*').eq('empresa', company).order('codigo'),
        supabase.from('prevencion_departamentos').select('*').eq('empresa', company).order('nombre'),
        supabase.from('prevencion_pts_alertas').select('*').eq('empresa', company).order('correo'),
        supabase.from('obras').select('tipo').eq('empresa', company),
      ]);
      if (!active) return;
      if (list.error) console.error('No fue posible cargar los procedimientos:', list.error);
      setProcedures(list.data || []);
      setDepartments(deps.error ? [] : deps.data || []);
      setAlerts(conf.error ? [] : conf.data || []);
      setAreaOptions(works.error ? [] : workAreas(works.data));
    })();
    return () => { active = false; };
  }, [company, user?.id, ready, canView]);

  const tabs = useMemo(() => departmentTabs(procedures, departments), [procedures, departments]);
  const activeTab = tabs.some(item => item.id === tab) ? tab : ALL_DEPARTMENTS;
  const visible = filterByDepartment(procedures, activeTab);
  const departmentById = id => id == null || id === '' ? null : departments.find(item => String(item.id) === String(id)) || null;
  const departmentName = id => departmentById(id)?.nombre || '';

  function openPts(item = null, mode = 'create') {
    if (mode === 'create' ? !canCreate : !canEdit) return;
    setSource(item);
    const base = emptyForm(procedures.length);
    const presetDepartment = mode === 'create' && departments.some(d => String(d.id) === activeTab) ? activeTab : '';
    setForm({
      ...base,
      codigo: item?.codigo ?? base.codigo,
      nombre: item?.nombre ?? '', area: item?.area ?? base.area,

      departamento_id: item ? (item.departamento_id == null ? '' : String(item.departamento_id)) : presetDepartment,
      // Solo cuentan las áreas que su departamento todavía tiene; sin elegidas, aplica a todas.
      ...(() => {
        const department = departmentById(item?.departamento_id);
        const all = department ? procedureAreas({ todas_areas: true }, department) : [];
        const chosen = department && item ? procedureAreas(item, department) : [];
        const todas = !item || !department || item.todas_areas || !(item.areas || []).length || chosen.length === all.length;
        return { todas_areas: todas, areas: todas ? [] : chosen };
      })(),
      version: mode === 'revision' ? item.version.replace(/\d+$/, n => String(Number(n) + 1).padStart(n.length, '0')) : item?.version ?? base.version,
    });
    setModal(mode);
  }

  async function downloadVersion(version) {
    const { data, error } = await supabase.from('pts_versiones').select('archivo_base64').eq('id', version.id).single();
    if (error || !data?.archivo_base64) return notify('No se pudo descargar esa versión.');
    await openStoredFile(supabase, data.archivo_base64, version.archivo_nombre || `PTS-${version.version}`).catch(() => notify('No se pudo descargar esa versión.'));
  }

  async function toggleHistory(item) {
    if (history[item.id]) return setHistory({});
    const { data, error } = await supabase.from('pts_versiones').select('id,version,archivo_nombre').eq('empresa', item.empresa).eq('procedimiento_id', item.id).order('id', { ascending: false });
    if (error) return notify('No se pudo consultar el historial.');
    setHistory({ [item.id]: data });
  }

  async function removeProcedure(item) {
    if (!window.confirm(`¿Eliminar el procedimiento ${item.codigo}?`)) return;
    const { error } = await supabase.from('prevencion_procedimientos').delete().eq('id', item.id);
    if (error) return notify(`No fue posible eliminar el procedimiento: ${error.message}`);
    setProcedures(prev => prev.filter(row => row.id !== item.id));
  }

  // Aviso por correo a los generales y a los del departamento. No bloquea el guardado.
  async function sendAlert(mode, saved) {
    const recipients = alertRecipients(alerts, saved.departamento_id);
    if (!recipients.length) return true;
    const { subject, html } = alertEmail({ mode, procedure: saved, departmentName: departmentName(saved.departamento_id), actorName: user?.nombre || user?.usuario, company });
    const results = await Promise.all(chunk(recipients).map(to => sendSystemEmail({ to, subject, htmlContent: html, permissionKey: 'prevencion.registros.enviar', companyName: company })));
    return results.every(result => result.success);
  }

  async function submit(e) {
    e.preventDefault();
    if (busy || !form.nombre.trim() || !(source ? canEdit : canCreate)) return;
    const { codigo, nombre, version } = form;
    const departamento_id = form.departamento_id === '' ? null : Number(form.departamento_id);
    const department = departmentById(departamento_id);
    const todas_areas = !department || Boolean(form.todas_areas);
    const areas = todas_areas ? [] : procedureAreas({ areas: form.areas }, department);
    if (!todas_areas && !areas.length) return notify('Elige al menos un área del departamento, o marca todas.');
    // «area» (texto) se mantiene al día para los avisos por correo y las versiones guardadas.
    const metadata = { codigo: codigo.trim(), nombre: nombre.trim(), area: procedureAreasLabel({ todas_areas, areas }, department), areas, todas_areas, departamento_id };
    if (!metadata.codigo || !version.trim()) return notify('Indica código y versión.');
    if (modal === 'revision' && ((!form.archivo_file && !form.archivo_base64) || version.trim().toLowerCase() === source.version.trim().toLowerCase())) return notify('Indica una versión diferente y adjunta el documento actualizado.');
    setBusy(true);
    const uploaded = [];
    let saved;
    try {
      const table = supabase.from('prevencion_procedimientos');
      // El documento va a Storage; la fila guarda sólo la referencia.
      const { archivo_file, departamento_id: _ignored, ...values } = form;
      if (modal !== 'edit' && archivo_file) {
        values.archivo_base64 = await uploadFile(supabase, source?.empresa || company, 'procedimientos', archivo_file);
        uploaded.push(parseFileRef(values.archivo_base64).path);
      }
      const payload = modal === 'edit' ? metadata : { ...values, ...metadata, version: version.trim(), fecha: new Date().toISOString().slice(0, 10) };
      const query = source ? table.update(payload).eq('id', source.id).eq('empresa', source.empresa).eq('updated_at', source.updated_at) : table.insert({ ...payload, empresa: company });
      const { data, error } = await query.select().single();
      if (error) await removeUploaded(supabase, uploaded);
      if (error) return notify(error.code === '23505' ? 'Código o versión ya registrado.' : 'No se pudo guardar. Actualiza la biblioteca y revisa los permisos.');
      saved = data;
      setProcedures(prev => source ? prev.map(p => p.id === data.id ? data : p) : [...prev, data]);
      setHistory({});
    } catch {
      await removeUploaded(supabase, uploaded);
      return notify('No se pudo subir el documento. Revisa tu conexión e inténtalo de nuevo.');
    } finally { setBusy(false); }
    const mode = modal;
    setModal(false);
    const alerted = await sendAlert(mode, saved).catch(() => false);
    notify(alerted ? 'Procedimiento de Trabajo Seguro guardado con éxito.' : 'Procedimiento guardado con éxito, pero no se pudo enviar el aviso por correo.');
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
              <BookOpen className="h-5 w-5 text-primary" />
              <span>Procedimientos de Trabajo Seguro (PTS)</span>
            </h3>
            <p className="text-xs text-slate-500">Repositorio corporativo con códigos, versiones y departamentos</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canConfigure && (
              <button type="button" onClick={() => setShowSettings(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50 cursor-pointer">
                <Settings className="h-4 w-4" />
                <span>Configuraciones</span>
              </button>
            )}
            <button type="button" disabled={!canCreate} onClick={() => openPts()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-primary/90 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50">
              <Plus className="h-4 w-4" />
              <span>Registrar PTS</span>
            </button>
          </div>
        </div>
        <div role="tablist" aria-label="Departamentos" className="flex gap-1 overflow-x-auto border-t border-slate-100 px-3 pt-2">
          {tabs.map(item => (
            <button key={item.id} type="button" role="tab" aria-selected={activeTab === item.id} onClick={() => setTab(item.id)}
              className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-xs font-bold transition cursor-pointer ${activeTab === item.id ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
              {item.label} <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[11px] ${activeTab === item.id ? 'bg-primary/10' : 'bg-slate-100'}`}>{item.count}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        {procedures.length === 0 ? (
          <div className="space-y-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-slate-300" />
            <p className="text-xs font-semibold text-slate-600">No hay Procedimientos de Trabajo Seguro (PTS) registrados en la empresa aún.</p>
            <button type="button" disabled={!canCreate} onClick={() => openPts()} className="text-xs font-bold text-primary hover:underline cursor-pointer">+ Registrar el primer procedimiento (PTS)</button>
          </div>
        ) : visible.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">No hay procedimientos en este departamento.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b bg-slate-100 text-[11px] font-bold uppercase text-slate-700">
                  <th className="p-2.5">Código</th>
                  <th className="p-2.5">Nombre del procedimiento</th>
                  <th className="p-2.5">Área</th>
                  <th className="p-2.5">Departamento</th>
                  <th className="p-2.5">Versión</th>
                  <th className="p-2.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-150">
                {visible.map(item => (
                  <PtsRow key={item.id || item.codigo} item={item} departmentName={departmentName(item.departamento_id)} areasLabel={procedureAreasLabel(item, departmentById(item.departamento_id))}
                    canEdit={canEdit} canDelete={canDelete} versions={history[item.id]}
                    onEdit={() => openPts(item, 'edit')} onRevision={() => openPts(item, 'revision')}
                    onHistory={() => toggleHistory(item)} onDelete={() => removeProcedure(item)}
                    onOpen={() => openStoredFile(supabase, item.archivo_base64, item.archivo_nombre || `${item.codigo}.pdf`).catch(() => notify('No se pudo abrir el documento.'))}
                    onDownloadVersion={downloadVersion} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-2 backdrop-blur-sm sm:p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-6 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="mb-3 flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-extrabold text-slate-800">{modal === 'edit' ? 'Editar PTS' : modal === 'revision' ? 'Nueva versión de PTS' : 'Registrar PTS en Biblioteca Corporativa'}</h3>
              <button type="button" aria-label="Cerrar" disabled={busy} onClick={() => setModal(false)} className="text-sm font-bold text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>
            <form onSubmit={submit} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Nombre del Procedimiento <span className="text-red-500">*</span></label>
                <input type="text" required value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })}
                  placeholder="Ej. Procedimiento Seguro Trabajo en Altura"
                  className="w-full rounded-lg border border-slate-200 p-2.5 text-xs font-bold text-slate-800 focus:border-primary focus:outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Código PTS</label>
                  <input type="text" required readOnly={modal === 'revision'} value={form.codigo} onChange={e => setForm({ ...form, codigo: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 p-2 font-mono text-xs font-bold text-slate-800" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Versión</label>
                  <input type="text" required readOnly={modal === 'edit'} value={form.version} onChange={e => setForm({ ...form, version: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 p-2 text-xs font-bold text-primary" />
                </div>
              </div>
              <div>
                <label htmlFor="pts-departamento" className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Departamento</label>
                <select id="pts-departamento" value={form.departamento_id} onChange={e => setForm({ ...form, departamento_id: e.target.value, todas_areas: true, areas: [] })}
                  className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs font-semibold text-slate-800">
                  <option value="">Sin departamento</option>
                  {departments.map(item => <option key={item.id} value={String(item.id)}>{item.nombre}</option>)}
                </select>
                {!departments.length && <p className="mt-1 text-[11px] text-slate-500">Crea departamentos en Configuraciones.</p>}
              </div>
              <PtsAreasField department={departmentById(form.departamento_id)} todas={form.todas_areas} areas={form.areas}
                onChange={patch => setForm({ ...form, ...patch })} />

              {modal === 'edit' ? <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">El documento se conserva. Para reemplazarlo, usa «Nueva versión».</p> : (
                <div className="space-y-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
                  <label className="block text-[11px] font-bold uppercase text-slate-700">
                    📁 Adjuntar Documento Oficial PTS <span className="font-normal text-slate-400">(Máximo 25 MB)</span>
                  </label>
                  <input type="file" accept=".pdf,.doc,.docx,.xlsx,.png,.jpg" className="w-full cursor-pointer text-xs text-slate-700"
                    onChange={e => {
                      const file = e.target.files[0];
                      setForm(prev => ({ ...prev, archivo_nombre: '', archivo_base64: '', archivo_tamano: '', archivo_file: null }));
                      if (!file) return;
                      if (file.size > 25 * 1024 * 1024) {
                        notify(`⚠️ El documento "${file.name}" supera el tamaño máximo permitido de 25 MB (${(file.size / (1024 * 1024)).toFixed(1)} MB). Por favor selecciona un archivo más ligero.`);
                        e.target.value = null;
                        return;
                      }
                      if (!fileMime(file)) {
                        notify('El documento debe ser PDF, Word, Excel, PNG o JPG.');
                        e.target.value = null;
                        return;
                      }
                      // Se sube a Storage al guardar, no al elegirlo.
                      setForm(prev => ({ ...prev, archivo_nombre: file.name, archivo_base64: '', archivo_file: file, archivo_tamano: (file.size / (1024 * 1024)).toFixed(1) + ' MB' }));
                    }} />
                  {form.archivo_nombre && <p className="flex items-center gap-1 text-xs font-bold text-emerald-700">✓ Archivo listo: {form.archivo_nombre} ({form.archivo_tamano})</p>}
                </div>
              )}

              <button type="submit" disabled={busy} className="w-full rounded-xl bg-primary py-2.5 text-xs font-bold text-white shadow-xs hover:bg-primary/90 cursor-pointer disabled:cursor-wait disabled:opacity-60">
                {busy ? 'Procesando…' : modal === 'edit' ? 'Guardar cambios' : modal === 'revision' ? 'Guardar nueva versión' : 'Guardar en Biblioteca PTS'}
              </button>
            </form>
          </div>
        </div>
      )}

      {showSettings && (
        <SettingsModal company={company} departments={departments} alerts={alerts} areaOptions={areaOptions} notify={notify} onClose={() => setShowSettings(false)}
          onSaved={({ alerts: nextAlerts, departments: nextDepartments, removedDepartment }) => {
            if (nextAlerts) setAlerts(nextAlerts);
            if (nextDepartments) setDepartments([...nextDepartments].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
            if (removedDepartment != null) setProcedures(prev => prev.map(p => String(p.departamento_id) === String(removedDepartment) ? { ...p, departamento_id: null } : p));
          }} />
      )}
    </div>
  );
}

function PtsRow({ item, departmentName, areasLabel, canEdit, canDelete, versions, onEdit, onRevision, onHistory, onDelete, onOpen, onDownloadVersion }) {
  return (
    <>
      <tr className="align-middle hover:bg-slate-50">
        <td className="whitespace-nowrap p-2.5 font-mono font-bold text-rose-900">{item.codigo}</td>
        <td className="min-w-[220px] p-2.5 font-bold text-slate-800">{item.nombre}</td>
        <td className="p-2.5 font-semibold text-slate-600">{areasLabel}</td>
        <td className="p-2.5">
          {departmentName
            ? <span className="whitespace-nowrap rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 font-bold text-sky-900">{departmentName}</span>
            : <span className="whitespace-nowrap text-slate-400 italic">Sin departamento</span>}
        </td>
        <td className="whitespace-nowrap p-2.5 font-bold text-primary">{item.version || 'v1.0'}</td>
        <td className="whitespace-nowrap p-2.5">
          <div className="flex justify-end gap-0.5">
            <IconButton label="Descargar última versión" icon={Download} tone="primary" disabled={!item.archivo_base64} onClick={onOpen} />
            <IconButton label="Historial de versiones" icon={History} onClick={onHistory} />
            {canEdit && <>
              <IconButton label="Editar" icon={Pencil} onClick={onEdit} />
              <IconButton label="Nueva versión" icon={FilePlus2} onClick={onRevision} />
            </>}
            <IconButton label="Eliminar" icon={Trash2} tone="danger" disabled={!canDelete} onClick={onDelete} />
          </div>
        </td>
      </tr>
      {versions && (
        <tr className="bg-slate-50/70">
          <td colSpan={6} className="px-4 py-2">
            <span className="mr-2 text-[11px] font-bold uppercase text-slate-500">Versiones anteriores de {item.codigo}:</span>
            {versions.length === 0 ? <span className="text-xs text-slate-500">Sin versiones anteriores</span>
              : versions.map(v => <button key={v.id} type="button" disabled={!v.archivo_nombre} onClick={() => onDownloadVersion(v)} className="mr-3 text-xs font-semibold text-primary hover:underline disabled:text-slate-400 disabled:no-underline cursor-pointer">Versión {v.version} · {v.archivo_nombre || 'Sin adjunto'}</button>)}
          </td>
        </tr>
      )}
    </>
  );
}
