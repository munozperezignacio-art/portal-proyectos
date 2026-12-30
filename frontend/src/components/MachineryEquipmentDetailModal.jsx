import { useEffect, useMemo, useState } from 'react';
import {supabase} from '../supabaseClient';
import { Activity, AlertTriangle, CalendarClock, Gauge, Wrench, X, FileText, QrCode } from 'lucide-react';
import MachineryDownload from './MachineryDownload';
import EquipmentRecordHistory from './EquipmentRecordHistory';
import EquipmentStartMeter from './EquipmentStartMeter';
import EquipmentQrDocuments from './EquipmentQrDocuments';
import EquipmentFormsEditor from './EquipmentFormsEditor';
import EquipmentQrImage from './EquipmentQrImage';
import EquipmentStatusPanel from './EquipmentStatusPanel';
import { equipmentQrDownloadImage } from '../utils/equipmentQrDownload';

export default function MachineryEquipmentDetailModal({ user, onReportDeleted, onReportCorrected, deletePermissions, deletePermissionsLoading, canEditForms=false, canChangeStatus=false, statusWork=null, onStatusChanged, canConfigureMeter=false, onMeterSaved, canReadChecklists=false, canDownloadChecklists=false, companyBranding, equipment, usage = [], failures = [], maintenance = [], scopeLabel = '', company, workName, canDownload = false, canConfigureDocuments = false, onClose, onUsage, onFailure, onMaintenance }) {
  const [tab, setTab] = useState('historial');
  const [panel, setPanel] = useState('');
  const [qrMessage, setQrMessage] = useState('');
  const [parentMeter,setParentMeter]=useState(null);
  useEffect(()=>{let active=true;setParentMeter(null);if(!equipment?.equipo_principal_id||equipment.horometro_origen)return;
    supabase.from('inventario_maquinaria').select('id,patente,horometro_inicial').eq('empresa',equipment.empresa||company).eq('id',equipment.equipo_principal_id).maybeSingle().then(({data,error})=>{if(active)setParentMeter(error||!data?{error:true}:data);});
    return()=>{active=false;};
  },[equipment?.equipo_principal_id,equipment?.horometro_origen,equipment?.empresa,company]);
  const meterValue=parentMeter?.horometro_inicial??equipment?.horometro_inicial;
  const meterOrigin=equipment?.horometro_origen||parentMeter?.patente;
  const qrUrl = equipment?.publico_token ? `https://www.obraxis.cl/?maquinaria_token=${encodeURIComponent(equipment.publico_token)}` : '';
  async function downloadQr() {
    try { const image = await equipmentQrDownloadImage(qrUrl, equipment); const link=document.createElement('a');link.href=image;link.download=`QR-${equipment.patente || equipment.id}.png`;link.click(); }
    catch { setQrMessage('No se pudo descargar el QR. Intenta nuevamente.'); }
  }
  const scopedUsage = useMemo(() => usage.filter(item => String(item.equipo_id) === String(equipment?.id)), [usage, equipment]);
  const scopedFailures = useMemo(() => failures.filter(item => String(item.equipo_id) === String(equipment?.id)), [failures, equipment]);
  const scopedMaintenance = useMemo(() => maintenance.filter(item => String(item.equipo_id) === String(equipment?.id)), [maintenance, equipment]);
  const history = useMemo(() => [
    ...scopedUsage.map(item => ({ ...item, kind: 'Uso', sortDate: item.fecha || item.created_at })),
    ...scopedFailures.map(item => ({ ...item, kind: 'Falla', sortDate: item.fecha || item.created_at })),
    ...scopedMaintenance.map(item => ({ ...item, kind: 'Mantención', sortDate: item.fecha || item.created_at })),
  ].sort((a, b) => String(b.sortDate).localeCompare(String(a.sortDate))), [scopedUsage, scopedFailures, scopedMaintenance]);
  const plans = useMemo(() => (Array.isArray(equipment?.planes_mantencion) ? equipment.planes_mantencion : []).map(plan => {
    const current = Number(meterValue || 0);
    const last = Number(plan.ultima_lectura || 0);
    const interval = Number(plan.intervalo || 0);
    return { ...plan, remaining: interval - (current - last), next: last + interval };
  }).sort((a, b) => a.remaining - b.remaining), [equipment,meterValue]);
  const totalUse = scopedUsage.reduce((sum, item) => sum + Number(item.horas_trabajadas || 0), 0);
  if (!equipment) return null;
  return <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm">
    <div role="dialog" aria-modal="true" aria-label="Ficha operativa del equipo" className="max-h-[94dvh] min-w-0 w-full max-w-4xl overflow-y-auto overflow-x-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white p-5">
        <div><p className="text-[10px] font-black uppercase tracking-widest text-blue-700">Ficha operativa del equipo</p><h3 className="mt-1 text-lg font-black text-slate-950">{equipment.tipo || 'Equipo'} · {equipment.patente || 'S/P'}</h3><p className="mt-1 text-xs text-slate-500">{scopeLabel || 'Historial completo de la empresa'}</p></div>
        <button onClick={onClose} className="shrink-0 rounded-xl bg-slate-100 p-2 text-slate-600 hover:bg-slate-200" aria-label="Cerrar ficha"><X className="h-5 w-5" /></button>
      </div>
      <div className="space-y-5 p-5">
        {meterOrigin&&<p className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-950">Horómetro heredado de <strong>{meterOrigin}</strong>. No genera reportes ni cargos adicionales.</p>}
        {parentMeter?.error&&<p role="alert" className="text-sm text-amber-800">No se pudo consultar el horómetro del equipo principal. Vuelve a abrir la ficha.</p>}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Acciones del equipo">
          <Action icon={FileText} label="Documentos" onClick={() => { setPanel('documentos'); setQrMessage(''); }} color="bg-blue-800" />
          <Action icon={QrCode} label="Código QR" onClick={() => { setPanel('qr'); setQrMessage(''); }} color="bg-slate-800" />
          {canEditForms&&user&&<EquipmentFormsEditor equipment={equipment} user={user} companyBranding={companyBranding}/>}
          <MachineryDownload toolbar companyBranding={companyBranding} company={company} equipmentId={equipment.id} workName={workName} allowed={canDownload} />
          {onUsage && <Action icon={Gauge} label="Registrar uso" onClick={onUsage} color="bg-emerald-700" />}
          {onFailure && <Action icon={AlertTriangle} label="Reportar falla" onClick={onFailure} color="bg-rose-700" />}
          {onMaintenance && <Action icon={Wrench} label="Registrar mantención" onClick={onMaintenance} color="bg-indigo-700" />}
          {canConfigureMeter && !equipment.equipo_principal_id && <Action icon={Gauge} label="Configurar horómetro" onClick={() => setPanel('meter')} color="bg-blue-900" />}
        </div>
        {panel === 'meter' && <EquipmentStartMeter key={equipment.id} equipment={equipment} onClose={()=>setPanel('')} onSaved={onMeterSaved}/>}
        {panel && panel !== 'meter' && <section className="space-y-3" aria-label={panel === 'qr' ? 'Código QR del equipo' : 'Documentos del equipo'}>
          <button onClick={() => setPanel('')} className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold">Volver al historial</button>
          {panel === 'documentos' ? <EquipmentQrDocuments key={equipment.id} equipmentId={equipment.id} canConfigure={canConfigureDocuments}/> : <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-center">
            <h4 className="font-bold">Código QR · {equipment.patente}</h4>
            {qrUrl ? <><div className="mx-auto aspect-square w-full max-w-64"><EquipmentQrImage value={qrUrl} label={`Código QR del equipo ${equipment.patente}`}/></div>
              <div className="flex flex-wrap justify-center gap-2"><a href={qrUrl} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-indigo-800 px-4 py-3 text-sm font-semibold text-white">Abrir enlace público</a><button onClick={downloadQr} className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold">Descargar QR</button><button onClick={async()=>{try{await navigator.clipboard.writeText(qrUrl);setQrMessage('Enlace copiado.');}catch{setQrMessage('No se pudo copiar. Usa Abrir enlace público.');}}} className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold">Copiar enlace</button></div>
              <p className="text-xs text-slate-500">El enlace solicita RUT y luego muestra Documentos, Reporte, Checklist y Mantenimiento.</p>
            </> : <p role="alert">Este equipo no tiene un enlace QR disponible.</p>}
            {qrMessage && <p role="status" className="text-sm">{qrMessage}</p>}
          </div>}
        </section>}
        {!panel && <><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi label={equipment.equipo_principal_id?'Lectura heredada':'Lectura actual'} value={equipment.equipo_principal_id&&!meterOrigin?'Por consultar':Number(meterValue || 0).toLocaleString('es-CL')} />
          <Kpi label="Uso registrado" value={`${totalUse.toLocaleString('es-CL')} h`} />
          <Kpi label="Fallas" value={scopedFailures.length} tone={scopedFailures.length ? 'rose' : 'green'} />
          <Kpi label="Mantenciones" value={scopedMaintenance.length} />
        </div>
        <EquipmentStatusPanel key={equipment.id} equipment={equipment} company={company} work={statusWork} canEdit={canChangeStatus} onChanged={onStatusChanged}/>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs"><div className="grid gap-2 sm:grid-cols-2"><p><b>Marca / modelo:</b> {equipment.marca || 'Sin informar'}</p><p><b>Ubicación:</b> {equipment.obra_nombre || 'Bodega / Sin asignar'}</p><p><b>Propiedad:</b> {equipment.tipo_activo || 'Propio'}</p>{equipment.tipo_activo==='Arrendado'&&<p><b>Proveedor:</b> {equipment.proveedor_nombre||'Pendiente de completar'}</p>}</div></div>
        <div className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-2">{[['historial', 'Historial'], ['mantenciones', 'Mantenciones'], ['planes', 'Próximas']].map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={`rounded-xl px-4 py-2 text-xs font-black ${tab === key ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-600'}`}>{label}</button>)}</div>
        {tab === 'historial' && <><EquipmentRecordHistory deletePermissions={deletePermissions} deletePermissionsLoading={deletePermissionsLoading} user={user} onReportDeleted={onReportDeleted} onReportCorrected={onReportCorrected} key={String(equipment.id)+':'+(workName||'')} company={company} equipment={equipment} workName={workName} companyBranding={companyBranding} canDownload={canDownload} canReadChecklists={canReadChecklists} canDownloadChecklists={canDownloadChecklists}/>{history.filter(item=>item.kind==='Falla').map(item=><HistoryItem key={item.id} item={item}/>)}</>}
        {tab === 'mantenciones' && <div className="space-y-2">{scopedMaintenance.length ? scopedMaintenance.map(item => <div key={item.id} className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4"><div className="flex justify-between gap-3"><b className="text-xs text-slate-900">{item.tipo || 'Mantención'}</b><span className="text-[10px] font-bold text-slate-500">{item.fecha}</span></div><p className="mt-1 text-xs text-slate-600">{item.descripcion || 'Sin descripción'}</p><p className="mt-2 text-[10px] font-bold text-indigo-800">Lectura {Number(item.horometro || 0).toLocaleString('es-CL')} · ${Number(item.costo || 0).toLocaleString('es-CL')} · {item.proveedor || item.responsable || 'Sin proveedor'}</p></div>) : <Empty text="No hay mantenciones registradas." />}</div>}
        {tab === 'planes' && <div className="space-y-2">{plans.length ? plans.map((plan, index) => <div key={plan.id || index} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4"><div><b className="text-xs text-slate-900">{plan.nombre || 'Mantención preventiva'}</b><p className="mt-1 text-[10px] text-slate-500">Próxima referencia: {plan.next.toLocaleString('es-CL')} {plan.unidad || 'horas'}</p></div><span className={`rounded-lg px-2.5 py-1 text-[10px] font-black ${plan.remaining <= 0 ? 'bg-rose-100 text-rose-800' : plan.remaining <= 10 ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'}`}>{plan.remaining <= 0 ? 'Vencida' : `${plan.remaining.toLocaleString('es-CL')} restantes`}</span></div>) : <Empty text="Este equipo no tiene planes de mantención configurados." />}</div>}
        </>}
      </div>
    </div>
  </div>;
}
function Kpi({ label, value, tone = 'blue' }) { const color = tone === 'rose' ? 'text-rose-700' : tone === 'green' ? 'text-emerald-700' : 'text-blue-950'; return <div className="rounded-2xl border border-slate-200 bg-white p-4"><span className="text-[9px] font-black uppercase tracking-wider text-slate-400">{label}</span><p className={`mt-1 text-2xl font-black ${color}`}>{value}</p></div>; }
function Action({ icon: Icon, label, onClick, color }) { return <button onClick={onClick} className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold text-white ${color}`}><Icon className="h-4 w-4" />{label}</button>; }
function HistoryItem({ item }) { const failure = item.kind === 'Falla', maintenance = item.kind === 'Mantención'; const Icon = failure ? AlertTriangle : maintenance ? Wrench : Activity; return <div className={`rounded-2xl border p-4 ${failure ? 'border-rose-200 bg-rose-50/50' : maintenance ? 'border-indigo-200 bg-indigo-50/40' : 'border-emerald-200 bg-emerald-50/40'}`}><div className="flex items-center justify-between gap-3"><span className="flex items-center gap-1.5 text-xs font-black"><Icon className="h-4 w-4" />{item.kind}</span><span className="text-[10px] font-bold text-slate-500">{item.fecha || String(item.created_at || '').slice(0, 10)}</span></div><p className="mt-2 text-xs text-slate-600">{failure ? `${item.descripcion || 'Sin descripción'} · ${item.horas_fuera_servicio || 0} h fuera de servicio` : maintenance ? `${item.tipo || ''} · ${item.descripcion || 'Sin descripción'}` : `${Number(item.horas_trabajadas || 0).toLocaleString('es-CL')} h · ${item.operador || 'Sin operador'}${item.observaciones ? ` · ${item.observaciones}` : ''}`}</p></div>; }
function Empty({ text }) { return <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center"><CalendarClock className="mx-auto h-7 w-7 text-slate-400" /><p className="mt-2 text-xs text-slate-500">{text}</p></div>; }
