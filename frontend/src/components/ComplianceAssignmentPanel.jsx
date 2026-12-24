import React, { useMemo, useState } from 'react';
import { Loader2, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import SearchSelect from './SearchSelect';
import { supabase } from '../supabaseClient';
import { complianceDay, complianceInForce, compliancePaused } from '../utils/myCompliance';
import { assignmentRoles, assignmentWorks, buildAssignments, editChange, filterAssignmentUsers, groupAssignments, pauseChange } from '../utils/complianceAssignments';

const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const field = 'w-full border border-slate-250 rounded-xl p-2.5 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-primary';
const label = 'text-[10px] font-bold uppercase text-slate-550 block';
const shortDate = value => value ? String(value).slice(0, 10).split('-').reverse().join('-') : '';

/**
 * Prevención, pestaña "Asignar": asigna un formulario a una o varias personas (por rol u obra),
 * con fechas de vigencia, y permite pausar o eliminar cada asignación.
 */
export default function ComplianceAssignmentPanel({ company, users, forms, assignments, canCreate, canEdit, canDelete, onChanged, notify }) {
  const [role, setRole] = useState('');
  const [work, setWork] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [formId, setFormId] = useState('');
  const [frequency, setFrequency] = useState('Diario');
  const [limit, setLimit] = useState('17:00');
  const [weekday, setWeekday] = useState('4');
  const [monthDay, setMonthDay] = useState('20');
  const [from, setFrom] = useState('');
  const [until, setUntil] = useState('');
  const [warn, setWarn] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pausing, setPausing] = useState(null);
  const [editing, setEditing] = useState(null);
  const groups = useMemo(() => groupAssignments(assignments), [assignments]);

  const today = complianceDay();
  const visible = useMemo(() => filterAssignmentUsers(users, { role, work, search }), [users, role, work, search]);
  const roles = useMemo(() => assignmentRoles(users), [users]);
  const works = useMemo(() => assignmentWorks(users), [users]);
  const chosen = (users || []).filter(person => selected.has(person.id));
  const allVisible = visible.length > 0 && visible.every(person => selected.has(person.id));
  const toggle = id => setSelected(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const toggleVisible = () => setSelected(current => { const next = new Set(current); visible.forEach(person => allVisible ? next.delete(person.id) : next.add(person.id)); return next; });

  const save = async () => {
    if (!canCreate) { notify('Tu perfil no está autorizado para crear asignaciones.'); return; }
    let plan;
    try { plan = buildAssignments({ company, users: chosen, form: (forms || []).find(item => String(item.id) === formId), frequency, limit, weekday, monthDay, notify: warn, from, until }, assignments); }
    catch (error) { notify(error.message); return; }
    const already = plan.skipped.length ? ` ${plan.skipped.length} ya ${plan.skipped.length === 1 ? 'la tenía' : 'la tenían'} y no se ${plan.skipped.length === 1 ? 'repitió' : 'repitieron'}.` : '';
    if (!plan.rows.length) { notify(`No se creó ninguna asignación.${already}`); return; }
    setSaving(true);
    try {
      const { error } = await supabase.from('prevencion_cumplimiento_asignaciones').insert(plan.rows);
      if (error) throw error;
      notify(`Se ${plan.rows.length === 1 ? 'creó 1 asignación' : `crearon ${plan.rows.length} asignaciones`} exitosamente.${already}`);
      setSelected(new Set());
      onChanged();
    } catch (error) {
      notify('Error al guardar la asignación: ' + (error?.message || 'Error desconocido'));
    } finally { setSaving(false); }
  };

  const remove = async assignment => {
    if (!canDelete) { notify('Tu perfil no está autorizado para eliminar asignaciones.'); return; }
    if (!window.confirm(`¿Eliminar "${assignment.registro_nombre}" de ${assignment.trabajador_nombre}? Se borrará también su historial.`)) return;
    const { error } = await supabase.from('prevencion_cumplimiento_asignaciones').delete().eq('id', assignment.id);
    if (error) { notify('Error al eliminar asignación: ' + error.message); return; }
    notify('Asignación eliminada exitosamente.');
    onChanged();
  };

  const savePause = async change => {
    if (!canEdit) { notify('Tu perfil no está autorizado para modificar asignaciones.'); return; }
    let values;
    try { values = pauseChange(change); } catch (error) { notify(error.message); return; }
    setSaving(true);
    const { error } = await supabase.from('prevencion_cumplimiento_asignaciones').update(values).eq('id', pausing.id);
    setSaving(false);
    if (error) { notify('Error al guardar la pausa: ' + error.message); return; }
    notify(values.pausa_desde ? 'Pausa guardada exitosamente.' : 'Asignación reanudada exitosamente.');
    setPausing(null);
    onChanged();
  };

  const saveEdit = async change => {
    if (!canEdit) { notify('Tu perfil no está autorizado para modificar asignaciones.'); return; }
    let values;
    try { values = editChange(editing, change, assignments); } catch (error) { notify(error.message); return; }
    setSaving(true);
    const { error } = await supabase.from('prevencion_cumplimiento_asignaciones').update(values).eq('id', editing.id);
    setSaving(false);
    if (error) { notify('Error al guardar los cambios: ' + error.message); return; }
    notify('Asignación actualizada exitosamente.');
    setEditing(null);
    onChanged();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
        <span className="text-[10px] font-black uppercase text-slate-450 tracking-wider block">Asignar Registro Operacional</span>

        <fieldset className="space-y-2">
          <legend className={label}>Personas responsables</legend>
          <div className="grid grid-cols-2 gap-2">
            <select aria-label="Filtrar por rol" value={role} onChange={event => setRole(event.target.value)} className={field}>
              <option value="">Todos los roles</option>
              {roles.map(name => <option key={name} value={name}>{name}</option>)}
            </select>
            <select aria-label="Filtrar por obra" value={work} onChange={event => setWork(event.target.value)} className={field}>
              <option value="">Todas las obras</option>
              {works.map(name => <option key={name} value={name}>{name}</option>)}
            </select>
          </div>
          <input type="search" aria-label="Buscar persona" placeholder="Buscar por nombre o cargo…" value={search} onChange={event => setSearch(event.target.value)} className={field} />
          <div className="rounded-xl border border-slate-250 bg-white">
            <label className="flex min-h-10 cursor-pointer items-center gap-2 border-b border-slate-200 px-3 text-xs font-bold text-slate-700">
              <input type="checkbox" checked={allVisible} disabled={!visible.length} onChange={toggleVisible} />
              <span>Seleccionar los {visible.length} de esta lista</span>
            </label>
            <div className="max-h-56 overflow-y-auto">
              {visible.length === 0 ? <p className="p-3 text-xs italic text-slate-400">Ningún usuario coincide con el filtro.</p> : visible.map(person => (
                <label key={person.id} className="flex min-h-10 cursor-pointer items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <input type="checkbox" checked={selected.has(person.id)} onChange={() => toggle(person.id)} />
                  <span className="min-w-0"><span className="block truncate">{person.nombre || person.usuario}</span><span className="block truncate text-[11px] font-normal text-slate-500">{[person.cargo, person.rol].filter(Boolean).join(' · ') || person.usuario}</span></span>
                </label>
              ))}
            </div>
          </div>
          <p role="status" className="text-xs font-bold text-primary">{chosen.length === 1 ? '1 persona seleccionada' : `${chosen.length} personas seleccionadas`}</p>
        </fieldset>

        <label className="space-y-1 block">
          <span className={label}>Formulario exigido</span>
          <SearchSelect ariaLabel="Formulario exigido" value={formId} onChange={setFormId} placeholder="Escribe el nombre o el código del formulario…"
            options={(forms || []).map(item => ({ value: String(item.id), label: `${item.codigo ? `${item.codigo} · ` : ''}${item.titulo}` }))} />
        </label>

        <label className="space-y-1 block">
          <span className={label}>Frecuencia de Cumplimiento</span>
          <select value={frequency} onChange={event => setFrequency(event.target.value)} className={field}>
            <option value="Diario">Diario</option><option value="Semanal">Semanal</option><option value="Mensual">Mensual</option>
          </select>
          {frequency === 'Diario' && <span className="block pt-1 text-xs leading-relaxed text-slate-500">Obligatorio de lunes a viernes. Sábados, domingos y feriados son opcionales y no reducen el indicador.</span>}
        </label>

        <div className={`grid gap-3 ${frequency === 'Diario' ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {frequency === 'Semanal' && <label className="space-y-1"><span className={label}>Día de aviso</span>
            <select value={weekday} onChange={event => setWeekday(event.target.value)} className={field}>{[1, 2, 3, 4, 5].map(day => <option key={day} value={day}>{WEEKDAYS[day]}</option>)}</select></label>}
          {frequency === 'Mensual' && <label className="space-y-1"><span className={label}>Día del mes</span>
            <input type="number" min="1" max="28" value={monthDay} onChange={event => setMonthDay(event.target.value)} className={field} /></label>}
          <label className="space-y-1"><span className={label}>Hora límite</span>
            <input type="time" value={limit} onChange={event => setLimit(event.target.value)} className={field} /></label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1"><span className={label}>Rige desde (opcional)</span>
            <input type="date" value={from} onChange={event => setFrom(event.target.value)} className={field} /></label>
          <label className="space-y-1"><span className={label}>Rige hasta (opcional)</span>
            <input type="date" value={until} min={from || undefined} onChange={event => setUntil(event.target.value)} className={field} /></label>
        </div>

        <label className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs font-semibold text-primary">
          <input type="checkbox" checked={warn} onChange={event => setWarn(event.target.checked)} className="mt-0.5" />
          <span>Avisar si el formulario continúa pendiente al llegar la fecha y hora configuradas.</span>
        </label>

        <button type="button" onClick={save} disabled={saving} className="w-full bg-primary hover:bg-primary-hover text-white text-xs font-bold py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          <span>{chosen.length > 1 ? `Asignar a ${chosen.length} personas` : 'Asignar Requisito'}</span>
        </button>
      </div>

      <div className="lg:col-span-7 space-y-3">
        <span className="text-[10px] font-black uppercase text-slate-450 tracking-wider block">Asignaciones Activas</span>
        {assignments.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 italic bg-slate-50 border border-dashed rounded-2xl">No hay asignaciones de registros operacionales cargadas en el sistema.</div>
        ) : (
          <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
            <div className="max-h-[560px] overflow-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-655 font-bold text-[10px] uppercase tracking-wider sticky top-0 z-10">
                    <th className="p-3">Trabajador</th><th className="p-3">Registro Operacional</th><th className="p-3">Frecuencia y vigencia</th><th className="p-3 w-32 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150 font-semibold text-slate-700">
                  {groups.flatMap(group => group.items.map((item, index) => {
                    const paused = compliancePaused(item, today), inForce = complianceInForce(item, today);
                    return (
                      <tr key={item.id} className="hover:bg-slate-55">
                        {index === 0 && <td className="p-3 align-top border-r border-slate-100" rowSpan={group.items.length}><span className="block font-bold text-slate-800 uppercase">{group.name}</span><span className="block text-xs text-slate-450 font-mono">{group.rut}</span><span className="mt-1 block text-[11px] font-normal text-slate-500">{group.items.length === 1 ? '1 formulario' : `${group.items.length} formularios`}</span></td>}
                        <td className="p-3 uppercase text-slate-800">{item.registro_nombre}</td>
                        <td className="p-3">
                          <span className="text-[10px] font-black uppercase bg-slate-100 text-slate-550 px-2 py-0.5 rounded-md">{item.frecuencia}</span>
                          <span className="mt-1 block text-xs text-slate-500">{item.frecuencia === 'Semanal' ? `${WEEKDAYS[Number(item.dia_semana ?? 4)]} · ` : item.frecuencia === 'Mensual' ? `Día ${item.dia_mes ?? 20} · ` : ''}{String(item.hora_limite || '17:00').slice(0, 5)}</span>
                          {(item.vigente_desde || item.vigente_hasta) && <span className={`mt-1 block text-xs ${inForce ? 'text-slate-500' : 'font-bold text-amber-700'}`}>{inForce ? 'Rige' : 'Fuera de vigencia:'}{item.vigente_desde ? ` desde ${shortDate(item.vigente_desde)}` : ''}{item.vigente_hasta ? ` hasta ${shortDate(item.vigente_hasta)}` : ''}</span>}
                          {item.pausa_desde && <span className={`mt-1 block text-xs ${paused ? 'font-bold text-sky-700' : 'text-slate-500'}`}>{paused ? 'En pausa' : 'Pausa'} {shortDate(item.pausa_desde)}{item.pausa_hasta ? ` al ${shortDate(item.pausa_hasta)}` : ' sin término'}{item.pausa_motivo ? ` · ${item.pausa_motivo}` : ''}</span>}
                        </td>
                        <td className="p-3 text-center whitespace-nowrap">
                          {canEdit && <button type="button" onClick={() => setEditing(item)} className="p-2 text-slate-700 hover:bg-slate-100 rounded-xl transition cursor-pointer" title="Editar frecuencia, plazo y vigencia" aria-label={`Editar ${item.registro_nombre} de ${item.trabajador_nombre}`}><Pencil className="w-4 h-4" /></button>}
                          {canEdit && <button type="button" onClick={() => setPausing(item)} className="p-2 text-sky-700 hover:bg-sky-50 rounded-xl transition cursor-pointer" title={item.pausa_desde ? 'Cambiar o quitar la pausa' : 'Pausar por vacaciones o licencia'} aria-label={`${item.pausa_desde ? 'Cambiar la pausa de' : 'Pausar'} ${item.registro_nombre} de ${item.trabajador_nombre}`}>{paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}</button>}
                          {canDelete && <button type="button" onClick={() => remove(item)} className="p-2 text-red-600 hover:bg-red-50 rounded-xl transition cursor-pointer" title="Eliminar asignación" aria-label={`Eliminar ${item.registro_nombre} de ${item.trabajador_nombre}`}><Trash2 className="w-4 h-4" /></button>}
                        </td>
                      </tr>
                    );
                  }))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {editing && <EditDialog key={`edit-${editing.id}`} assignment={editing} saving={saving} onCancel={() => setEditing(null)} onSave={saveEdit} />}
      {pausing && <PauseDialog key={pausing.id} assignment={pausing} today={today} saving={saving} onCancel={() => setPausing(null)} onSave={savePause} />}
    </div>
  );
}

function PauseDialog({ assignment, today, saving, onCancel, onSave }) {
  const [from, setFrom] = useState(assignment.pausa_desde || today);
  const [until, setUntil] = useState(assignment.pausa_hasta || '');
  const [reason, setReason] = useState(assignment.pausa_motivo || '');
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-label="Pausar asignación">
      <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl">
        <div>
          <h4 className="text-sm font-black text-slate-800">Pausar asignación</h4>
          <p className="mt-1 text-xs text-slate-500">{assignment.registro_nombre} · {assignment.trabajador_nombre}. Durante la pausa no se exige el formulario ni se envían avisos.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1"><span className={label}>Desde</span><input type="date" value={from} onChange={event => setFrom(event.target.value)} className={field} /></label>
          <label className="space-y-1"><span className={label}>Hasta (opcional)</span><input type="date" value={until} min={from || undefined} onChange={event => setUntil(event.target.value)} className={field} /></label>
        </div>
        <label className="space-y-1 block"><span className={label}>Motivo (opcional)</span><input type="text" maxLength={200} placeholder="Vacaciones, licencia médica…" value={reason} onChange={event => setReason(event.target.value)} className={field} /></label>
        <div className="flex flex-wrap justify-end gap-2">
          {assignment.pausa_desde && <button type="button" disabled={saving} onClick={() => onSave()} className="mr-auto min-h-10 rounded-xl border border-slate-300 px-3 text-xs font-bold text-slate-700 hover:border-primary hover:text-primary">Reanudar ahora</button>}
          <button type="button" onClick={onCancel} className="min-h-10 rounded-xl px-3 text-xs font-bold text-slate-600 hover:bg-slate-100">Cancelar</button>
          <button type="button" disabled={saving || !from} onClick={() => onSave({ from, until, reason })} className="min-h-10 rounded-xl bg-primary px-4 text-xs font-black text-white hover:bg-primary-hover disabled:opacity-60">Guardar pausa</button>
        </div>
      </div>
    </div>
  );
}

function EditDialog({ assignment, saving, onCancel, onSave }) {
  const [frequency, setFrequency] = useState(assignment.frecuencia || 'Diario');
  const [limit, setLimit] = useState(String(assignment.hora_limite || '17:00').slice(0, 5));
  const [weekday, setWeekday] = useState(String(assignment.dia_semana || 4));
  const [monthDay, setMonthDay] = useState(String(assignment.dia_mes || 20));
  const [from, setFrom] = useState(assignment.vigente_desde || '');
  const [until, setUntil] = useState(assignment.vigente_hasta || '');
  const [warn, setWarn] = useState(assignment.notificar_pendiente !== false);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-label="Editar asignación">
      <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl">
        <div>
          <h4 className="text-sm font-black text-slate-800">Editar asignación</h4>
          <p className="mt-1 text-xs text-slate-500">{assignment.registro_nombre} · {assignment.trabajador_nombre}. Se conserva el historial. Para cambiar la persona o el formulario, crea otra asignación.</p>
        </div>
        <label className="space-y-1 block"><span className={label}>Frecuencia</span>
          <select value={frequency} onChange={event => setFrequency(event.target.value)} className={field}><option value="Diario">Diario</option><option value="Semanal">Semanal</option><option value="Mensual">Mensual</option></select></label>
        <div className={`grid gap-3 ${frequency === 'Diario' ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {frequency === 'Semanal' && <label className="space-y-1"><span className={label}>Día de aviso</span>
            <select value={weekday} onChange={event => setWeekday(event.target.value)} className={field}>{[1, 2, 3, 4, 5].map(day => <option key={day} value={day}>{WEEKDAYS[day]}</option>)}</select></label>}
          {frequency === 'Mensual' && <label className="space-y-1"><span className={label}>Día del mes</span>
            <input type="number" min="1" max="28" value={monthDay} onChange={event => setMonthDay(event.target.value)} className={field} /></label>}
          <label className="space-y-1"><span className={label}>Hora límite</span><input type="time" value={limit} onChange={event => setLimit(event.target.value)} className={field} /></label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1"><span className={label}>Rige desde (opcional)</span><input type="date" value={from} onChange={event => setFrom(event.target.value)} className={field} /></label>
          <label className="space-y-1"><span className={label}>Rige hasta (opcional)</span><input type="date" value={until} min={from || undefined} onChange={event => setUntil(event.target.value)} className={field} /></label>
        </div>
        <label className="flex items-start gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" checked={warn} onChange={event => setWarn(event.target.checked)} className="mt-0.5" /><span>Avisar si continúa pendiente al llegar su plazo.</span></label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="min-h-10 rounded-xl px-3 text-xs font-bold text-slate-600 hover:bg-slate-100">Cancelar</button>
          <button type="button" disabled={saving} onClick={() => onSave({ frequency, limit, weekday, monthDay, notify: warn, from, until })} className="min-h-10 rounded-xl bg-primary px-4 text-xs font-black text-white hover:bg-primary-hover disabled:opacity-60">Guardar cambios</button>
        </div>
      </div>
    </div>
  );
}
