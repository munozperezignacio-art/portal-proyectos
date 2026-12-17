import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Plus, Settings, Pencil, FilePlus2, History, Trash2, FileText, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { sendSystemEmail } from '../utils/emailService';
import { removeUploaded, uploadFile, openStoredFile, parseFileRef, fileMime } from '../utils/storedFiles';
import { ALL_DEPARTMENTS, departmentTabs, filterByDepartment, alertRecipients, alertEmail, chunk, parseEmails } from '../utils/ptsDepartments';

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

function EmailField({ label, help, value, onChange }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const { valid } = parseEmails(draft);
    if (valid.length) onChange([...new Set([...value, ...valid])]);
    setDraft('');
  };
  const { invalid } = parseEmails(draft);
  return (
    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold uppercase text-slate-500">{label}</label>
      {help && <p className="text-xs text-slate-500">{help}</p>}
      <div className="flex flex-wrap gap-1.5">
        {value.map(email => (
          <span key={email} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
            {email}
            <button type="button" aria-label={`Quitar ${email}`} onClick={() => onChange(value.filter(item => item !== email))} className="text-slate-400 hover:text-red-600 cursor-pointer"><X className="h-3 w-3" /></button>
          </span>
        ))}
        {!value.length && <span className="text-xs italic text-slate-400">Sin correos</span>}
      </div>
      <div className="flex gap-2">
        <input type="text" value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          aria-label={`Agregar correo a ${label}`} placeholder="correo@empresa.cl"
          className="min-w-0 flex-1 rounded-lg border border-slate-200 p-2 text-xs" />
        <button type="button" onClick={add} disabled={!draft.trim() || invalid.length > 0} className="rounded-lg border border-slate-200 px-3 text-xs font-bold text-primary cursor-pointer disabled:cursor-not-allowed disabled:opacity-40">Agregar</button>
      </div>
      {invalid.length > 0 && <p className="text-xs text-red-600">Correo no válido: {invalid.join(', ')}</p>}
    </div>
  );
}

function SettingsModal({ company, departments, config, onClose, onSaved, notify }) {
  const [general, setGeneral] = useState(config?.correos_alerta || []);
  const [rows, setRows] = useState(departments.map(item => ({ ...item, correos: item.correos || [] })));
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);

  const saveGeneral = async () => {
    setBusy(true);
    const { data, error } = await supabase.from('prevencion_pts_config')
      .upsert({ empresa: company, correos_alerta: general, updated_at: new Date().toISOString() }, { onConflict: 'empresa' })
      .select().single();
    setBusy(false);
    if (error) return notify('No se pudieron guardar los correos generales. Revisa tus permisos.');
    onSaved({ config: data });
    notify('Correos de alerta guardados con éxito.');
  };
  const addDepartment = async () => {
    const nombre = newName.trim();
    if (!nombre) return;
    setBusy(true);
    const { data, error } = await supabase.from('prevencion_departamentos').insert({ empresa: company, nombre, correos: [] }).select().single();
    setBusy(false);
    if (error) return notify(error.code === '23505' ? 'Ya existe un departamento con ese nombre.' : 'No se pudo crear el departamento. Revisa tus permisos.');
    const next = [...rows, { ...data, correos: data.correos || [] }];
    setRows(next); setNewName('');
    onSaved({ departments: next });
    notify(`Departamento «${data.nombre}» creado con éxito.`);
  };
  const saveDepartment = async row => {
    const nombre = row.nombre.trim();
    if (!nombre) return notify('El departamento necesita un nombre.');
    setBusy(true);
    const { data, error } = await supabase.from('prevencion_departamentos')
      .update({ nombre, correos: row.correos, updated_at: new Date().toISOString() })
      .eq('id', row.id).eq('empresa', company).select().single();
    setBusy(false);
    if (error) return notify(error.code === '23505' ? 'Ya existe un departamento con ese nombre.' : 'No se pudo guardar el departamento. Revisa tus permisos.');
    const next = rows.map(item => item.id === data.id ? { ...data, correos: data.correos || [] } : item);
    setRows(next);
    onSaved({ departments: next });
    notify(`Departamento «${data.nombre}» guardado con éxito.`);
  };
  const deleteDepartment = async row => {
    if (!window.confirm(`¿Eliminar el departamento «${row.nombre}»? Sus procedimientos quedarán sin departamento.`)) return;
    setBusy(true);
    const { error } = await supabase.from('prevencion_departamentos').delete().eq('id', row.id).eq('empresa', company);
    setBusy(false);
    if (error) return notify('No se pudo eliminar el departamento. Revisa tus permisos.');
    const next = rows.filter(item => item.id !== row.id);
    setRows(next);
    onSaved({ departments: next, removedDepartment: row.id });
  };
  const change = (id, patch) => setRows(prev => prev.map(item => item.id === id ? { ...item, ...patch } : item));

  return (
    <div className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-slate-900/60 p-2 backdrop-blur-sm sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="pts-config-title" className="my-auto w-full max-w-2xl rounded-2xl border border-slate-100 bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b pb-2">
          <h3 id="pts-config-title" className="text-sm font-extrabold text-slate-800">Configuraciones de procedimientos</h3>
          <button type="button" aria-label="Cerrar configuraciones" disabled={busy} onClick={onClose} className="text-sm font-bold text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
        </div>

        <section className="space-y-3 rounded-xl border border-slate-200 p-4">
          <h4 className="text-xs font-extrabold uppercase text-slate-700">Alertas de actualización</h4>
          <EmailField label="Correos generales" help="Reciben el aviso de cualquier procedimiento o documento nuevo, editado o con nueva versión." value={general} onChange={setGeneral} />
          <div className="flex justify-end"><button type="button" disabled={busy} onClick={saveGeneral} className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50">Guardar correos generales</button></div>
        </section>

        <section className="mt-4 space-y-3 rounded-xl border border-slate-200 p-4">
          <h4 className="text-xs font-extrabold uppercase text-slate-700">Departamentos</h4>
          <p className="text-xs text-slate-500">Cada departamento tiene su pestaña en la biblioteca. Sus correos reciben los avisos de los procedimientos de ese departamento.</p>
          <div className="flex gap-2">
            <input type="text" value={newName} onChange={e => setNewName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addDepartment(); } }}
              aria-label="Nombre del nuevo departamento" placeholder="Ej. Mantención, Operaciones, Calidad…" maxLength={80}
              className="min-w-0 flex-1 rounded-lg border border-slate-200 p-2 text-xs" />
            <button type="button" disabled={busy || !newName.trim()} onClick={addDepartment} className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"><Plus className="h-3.5 w-3.5" />Crear departamento</button>
          </div>
          {!rows.length && <p className="rounded-lg bg-slate-50 p-3 text-center text-xs text-slate-500">Aún no hay departamentos.</p>}
          {rows.map(row => (
            <div key={row.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <div className="flex items-center gap-2">
                <input type="text" value={row.nombre} maxLength={80} onChange={e => change(row.id, { nombre: e.target.value })} aria-label={`Nombre del departamento ${row.nombre}`}
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white p-2 text-xs font-bold" />
                <IconButton label="Eliminar departamento" icon={Trash2} tone="danger" disabled={busy} onClick={() => deleteDepartment(row)} />
              </div>
              <EmailField label={`Correos de ${row.nombre || 'este departamento'}`} value={row.correos} onChange={correos => change(row.id, { correos })} />
              <div className="flex justify-end"><button type="button" disabled={busy} onClick={() => saveDepartment(row)} className="rounded-xl border border-primary px-3 py-1.5 text-xs font-bold text-primary cursor-pointer disabled:opacity-50">Guardar departamento</button></div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}

const emptyForm = (count) => ({
  codigo: 'PTS-OBR-' + String(count + 1).padStart(3, '0'),
  nombre: '', area: 'Construcción', version: 'v1.0', departamento_id: '',
  archivo_nombre: '', archivo_base64: '', archivo_tamano: '',
});

export default function ProcedimientosPts({ user, canView, canCreate, canEdit, canDelete, canConfigure, ready, notify }) {
  const company = user?.empresa || 'Obraxis';
  const [procedures, setProcedures] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [config, setConfig] = useState(null);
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
      const [list, deps, conf] = await Promise.all([
        supabase.from('prevencion_procedimientos').select('*').eq('empresa', company).order('codigo'),
        supabase.from('prevencion_departamentos').select('*').eq('empresa', company).order('nombre'),
        supabase.from('prevencion_pts_config').select('*').eq('empresa', company).maybeSingle(),
      ]);
      if (!active) return;
      if (list.error) console.error('No fue posible cargar los procedimientos:', list.error);
      setProcedures(list.data || []);
      setDepartments(deps.error ? [] : deps.data || []);
      setConfig(conf.error ? null : conf.data || null);
    })();
    return () => { active = false; };
  }, [company, user?.id, ready, canView]);

  const tabs = useMemo(() => departmentTabs(procedures, departments), [procedures, departments]);
  const activeTab = tabs.some(item => item.id === tab) ? tab : ALL_DEPARTMENTS;
  const visible = filterByDepartment(procedures, activeTab);
  const departmentName = id => departments.find(item => String(item.id) === String(id))?.nombre || '';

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
    const recipients = alertRecipients(config, departments, saved.departamento_id);
    if (!recipients.length) return true;
    const { subject, html } = alertEmail({ mode, procedure: saved, departmentName: departmentName(saved.departamento_id), actorName: user?.nombre || user?.usuario, company });
    const results = await Promise.all(chunk(recipients).map(to => sendSystemEmail({ to, subject, htmlContent: html, permissionKey: 'prevencion.registros.enviar', companyName: company })));
    return results.every(result => result.success);
  }

  async function submit(e) {
    e.preventDefault();
    if (busy || !form.nombre.trim() || !(source ? canEdit : canCreate)) return;
    const { codigo, nombre, area, version } = form;
    const departamento_id = form.departamento_id === '' ? null : Number(form.departamento_id);
    const metadata = { codigo: codigo.trim(), nombre: nombre.trim(), area, departamento_id };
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
                  <th className="p-2.5">Documento</th>
                  <th className="p-2.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-150">
                {visible.map(item => (
                  <PtsRow key={item.id || item.codigo} item={item} departmentName={departmentName(item.departamento_id)}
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Área / Especialidad</label>
                  <input type="text" value={form.area} onChange={e => setForm({ ...form, area: e.target.value })} placeholder="Estructuras, Excavaciones..."
                    className="w-full rounded-lg border border-slate-200 p-2 text-xs text-slate-800" />
                </div>
                <div>
                  <label htmlFor="pts-departamento" className="mb-1 block text-[11px] font-bold uppercase text-slate-500">Departamento</label>
                  <select id="pts-departamento" value={form.departamento_id} onChange={e => setForm({ ...form, departamento_id: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs font-semibold text-slate-800">
                    <option value="">Sin departamento</option>
                    {departments.map(item => <option key={item.id} value={String(item.id)}>{item.nombre}</option>)}
                  </select>
                  {!departments.length && <p className="mt-1 text-[11px] text-slate-500">Crea departamentos en Configuraciones.</p>}
                </div>
              </div>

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
        <SettingsModal company={company} departments={departments} config={config} notify={notify} onClose={() => setShowSettings(false)}
          onSaved={({ config: nextConfig, departments: nextDepartments, removedDepartment }) => {
            if (nextConfig) setConfig(nextConfig);
            if (nextDepartments) setDepartments([...nextDepartments].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
            if (removedDepartment != null) setProcedures(prev => prev.map(p => String(p.departamento_id) === String(removedDepartment) ? { ...p, departamento_id: null } : p));
          }} />
      )}
    </div>
  );
}

function PtsRow({ item, departmentName, canEdit, canDelete, versions, onEdit, onRevision, onHistory, onDelete, onOpen, onDownloadVersion }) {
  return (
    <>
      <tr className="align-middle hover:bg-slate-50">
        <td className="whitespace-nowrap p-2.5 font-mono font-bold text-rose-900">{item.codigo}</td>
        <td className="min-w-[220px] p-2.5 font-bold text-slate-800">{item.nombre}</td>
        <td className="p-2.5 font-semibold text-slate-600">{item.area}</td>
        <td className="p-2.5">
          {departmentName
            ? <span className="whitespace-nowrap rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 font-bold text-sky-900">{departmentName}</span>
            : <span className="whitespace-nowrap text-slate-400 italic">Sin departamento</span>}
        </td>
        <td className="whitespace-nowrap p-2.5 font-bold text-primary">{item.version || 'v1.0'}</td>
        <td className="p-2.5">
          {item.archivo_base64 ? (
            <button type="button" onClick={onOpen} title={`${item.archivo_nombre || 'Ver PTS'}${item.archivo_tamano ? ` (${item.archivo_tamano})` : ''}`}
              className="inline-flex max-w-[240px] items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 font-semibold text-rose-900 hover:bg-rose-100 cursor-pointer">
              <FileText className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{item.archivo_nombre || 'Ver PTS'}</span>
            </button>
          ) : <span className="italic text-slate-400">Sin archivo</span>}
        </td>
        <td className="whitespace-nowrap p-2.5">
          <div className="flex justify-end gap-0.5">
            {canEdit && <>
              <IconButton label="Editar" icon={Pencil} tone="primary" onClick={onEdit} />
              <IconButton label="Nueva versión" icon={FilePlus2} tone="primary" onClick={onRevision} />
            </>}
            <IconButton label="Historial" icon={History} onClick={onHistory} />
            <IconButton label="Eliminar" icon={Trash2} tone="danger" disabled={!canDelete} onClick={onDelete} />
          </div>
        </td>
      </tr>
      {versions && (
        <tr className="bg-slate-50/70">
          <td colSpan={7} className="px-4 py-2">
            <span className="mr-2 text-[11px] font-bold uppercase text-slate-500">Versiones anteriores de {item.codigo}:</span>
            {versions.length === 0 ? <span className="text-xs text-slate-500">Sin versiones anteriores</span>
              : versions.map(v => <button key={v.id} type="button" disabled={!v.archivo_nombre} onClick={() => onDownloadVersion(v)} className="mr-3 text-xs font-semibold text-primary hover:underline disabled:text-slate-400 disabled:no-underline cursor-pointer">Versión {v.version} · {v.archivo_nombre || 'Sin adjunto'}</button>)}
          </td>
        </tr>
      )}
    </>
  );
}
