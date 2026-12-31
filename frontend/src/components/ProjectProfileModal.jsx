import React from 'react';
import WorkCompletionStatus from './WorkCompletionStatus';
import ProjectTrelloLink from './ProjectTrelloLink';
import {ProjectResponsibleFields} from './ProjectSupervisorField';

export default function ProjectProfileModal({form,onChange,onSave,onClose,canEdit,busy,error,completion,chargePeriod,plannedEnd,obra}) {
  const field=(key,label,type='text')=><label className="block text-xs font-bold text-slate-700">{label}{key==='fecha_termino_real'&&completion?.fecha_termino?' · automático, registrado en Bitácora':''}<input type={type} readOnly={key==='fecha_termino_real'&&Boolean(completion?.fecha_termino)} value={(key==='fecha_termino_real'&&completion?.fecha_termino)||form[key]||''} onChange={e=>onChange({...form,[key]:e.target.value})} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label>;
  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-3" role="dialog" aria-modal="true" aria-labelledby="project-profile-title">
    <div className="max-h-[94dvh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-200 pb-3"><div><h3 id="project-profile-title" className="text-lg font-black text-slate-900">Ficha del proyecto</h3><p className="mt-1 text-xs text-slate-500">Nombre, mandante, responsables y estado del proyecto.</p></div><button type="button" disabled={busy} aria-label="Cerrar ficha" onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">✕</button></div>
      {!canEdit&&<p className="mb-3 rounded-lg bg-slate-100 p-3 text-sm">Tienes acceso de lectura. Para modificar la ficha necesitas permiso de edición.</p>}
      {obra&&<ProjectTrelloLink key={obra.id} obra={obra} canEdit={canEdit&&!busy}/>}
      <form onSubmit={onSave} className="space-y-4">
        <WorkCompletionStatus completion={completion} period={chargePeriod} plannedEnd={plannedEnd} />
        <fieldset disabled={!canEdit||busy} className="space-y-4 disabled:opacity-75">
          <section className="space-y-3"><label className="block text-sm font-bold text-slate-800">Nombre del proyecto<input required maxLength={150} value={form.nombre} onChange={e=>onChange({...form,nombre:e.target.value})} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-base" /></label><p className="text-xs text-slate-500">Cambiar el nombre conserva el mismo proyecto y sus registros vinculados.</p><div className="grid gap-3 sm:grid-cols-2">{field('especialidad','Especialidad')}{field('cliente','Cliente / mandante')}{field('cliente_email','Correo de contacto','email')}{field('cliente_telefono','Teléfono de contacto')}</div>{field('ubicacion','Ubicación')}</section>
          <section className="space-y-3 border-t border-slate-200 pt-4"><h4 className="text-xs font-black uppercase text-slate-500">Equipo responsable</h4><ProjectResponsibleFields company={obra?.empresa} form={form} onChange={onChange} showTemporary={obra?.admin_contrato_temporal!==undefined}/></section>
          <section className="space-y-3 border-t border-slate-200 pt-4"><label className="block text-xs font-bold text-slate-700">Estado del proyecto<select value={form.estado} onChange={e=>onChange({...form,estado:e.target.value})} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm">{['Activa','En pausa','En cierre','Terminada','Archivada'].map(state=><option key={state}>{state}</option>)}</select></label>{['Terminada','Archivada'].includes(form.estado)&&<div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-3"><p className="text-xs text-amber-900">Al cerrar, el proyecto quedará disponible en el historial.</p>{field('fecha_termino_real','Fecha real de término','date')}<label className="block text-xs font-bold">Motivo de cierre<textarea required rows={3} value={form.motivo_cierre} onChange={e=>onChange({...form,motivo_cierre:e.target.value})} className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm" /></label></div>}</section>
        </fieldset>
        {error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><button disabled={busy} type="button" onClick={onClose} className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold">{canEdit?'Cancelar':'Cerrar'}</button>{canEdit&&<button disabled={busy} type="submit" className="rounded-xl bg-blue-900 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?'Guardando…':'Guardar ficha'}</button>}</div>
      </form>
    </div>
  </div>;
}
