import RichText from './RichText';
import FormImagePicker from './FormImagePicker';
import EquipmentFormHeader from './EquipmentFormHeader';
import { companyLogoSrc } from '../utils/companyLogo';
import { actorField } from '../../../supabase/functions/_shared/formActor.mjs';
import React, { useCallback, useState, useEffect, useRef } from 'react';
import { groupQuestions } from './questionMatrixRows.mjs';
import { fillSections } from './fillSections.mjs';
import { workQuestion } from '../../../supabase/functions/_shared/formFields.mjs';
import { supabase } from '../supabaseClient';
import { complianceActorName, markComplianceDone } from '../utils/myComplianceData';
import { complianceDay } from '../utils/myCompliance';
import { removeHiddenAnswers, visibleFormFields, validateFormAnswers } from '../../../supabase/functions/_shared/formFields.mjs';
import { 
  Send, CheckCircle2, AlertCircle, Loader2, Plus
} from 'lucide-react';

function OtherChoice({ field, value, onChange }) {
  const multiple = field.type === 'checkbox';
  const values = multiple ? (Array.isArray(value) ? value : []) : [value];
  const prefix = 'Otro: ';
  const other = values.find(v => typeof v === 'string' && v.startsWith(prefix) && !field.options?.includes(v));
  const selected = other !== undefined;
  const update = text => {
    const retained = values.filter(v => v !== other);
    const next = text === null ? [] : [prefix + text];
    onChange(multiple ? [...retained, ...next] : next[0] || '');
  };
  return <div className="space-y-2">
    <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
      <input type={field.type} name={field.id} checked={selected}
        onChange={e => update(e.target.checked ? '' : null)} className="text-primary focus:ring-primary" />
      Otro
    </label>
    {selected && <input type="text" required pattern=".*\S.*" title="Escribe una respuesta"
      aria-label={'Otro: ' + field.label} placeholder="Escribe tu respuesta"
      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-primary"
      value={other.slice(prefix.length)} onChange={e => update(e.target.value)} />}
  </div>;
}

export default function PublicFormFiller({ formToken, qrContext = null, specialtyContext = null, workQrContext = null }) {
  const [lockedFields,setLockedFields]=useState([]);
  const [actorContext,setActorContext]=useState(null);
  const [actor,setActor]=useState(null);
  const [identityRequired,setIdentityRequired]=useState(false);
  const [identityRut,setIdentityRut]=useState('');
  const specialtyWork=specialtyContext?.workId,specialtyType=specialtyContext?.tipo_id,specialtyPart=specialtyContext?.partida_id;
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [fillAnswers, setFillAnswers] = useState({});
  const [fillMetadata, setFillMetadata] = useState({
    centro_gestion_id: '',
    obra_id: '',
    proyecto_nombre: '',
    inspector: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [pendingImages, setPendingImages] = useState(0);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  // Cumplimiento asignado: el enlace de "Mis cumplimientos" trae la asignación a marcar.
  const [assignmentId] = useState(() => qrContext || workQrContext || specialtyContext ? null : new URLSearchParams(window.location.search).get('asignacion'));
  const [assignmentMarked, setAssignmentMarked] = useState(null);

  // Firmas Canvas
  const mainCanvasRef = useRef(null);
  const repeaterCanvasRefs = useRef({});
  const [isDrawing, setIsDrawing] = useState(false);
  const [mainSignatureDataUrl, setMainSignatureDataUrl] = useState('');
  const [repeaterSignatures, setRepeaterSignatures] = useState({});

  const [obrasList, setObrasList] = useState([]);
  const [centrosGestion, setCentrosGestion] = useState([]);
  const [maquinariaList, setMaquinariaList] = useState([]);
  const [formCompanyBranding, setFormCompanyBranding] = useState(null);
  const [linkedCatalogs, setLinkedCatalogs] = useState({});

  // Formularios anteriores guardan un arreglo; los nuevos guardan además el
  // control documental dentro del mismo JSON. Ambos formatos siguen vigentes.
  const normalizeForm = useCallback((rawForm) => {
    const storedFields = rawForm?.campos;
    const control = storedFields && !Array.isArray(storedFields)
      ? (storedFields.control_documental || {})
      : {};
    let fields = Array.isArray(storedFields) ? storedFields : (storedFields?.items || []);
    // Compatibilidad con el formulario base creado antes de la integración de
    // maquinaria: se añade visualmente el dato automático sin perder campos.
    if ((control.tipo_registro ?? '') === 'maquinaria_uso' && !fields.some(field => field.id === 'marca_modelo')) {
      const equipmentIndex = fields.findIndex(field => field.id === 'equipo_patente');
      const automaticField = { id: 'marca_modelo', type: 'text', label: 'Marca y modelo', required: false, options: [], autoFilled: true };
      fields = [...fields];
      fields.splice(equipmentIndex >= 0 ? equipmentIndex + 1 : 0, 0, automaticField);
    }
    if ((control.tipo_registro ?? '') === 'maquinaria_uso') {
      if (!fields.some(field => field.id === 'unidad_medicion')) {
        const brandIndex = fields.findIndex(field => field.id === 'marca_modelo');
        fields = [...fields];
        fields.splice(brandIndex >= 0 ? brandIndex + 1 : 1, 0, { id: 'unidad_medicion', type: 'select', label: 'Unidad de lectura', required: true, options: ['Horómetro (hrs)', 'Kilometraje (km)'] });
      }
      fields = fields.map(field => field.id === 'horometro_inicial' ? { ...field, autoFilled: true } : field);
    }
    return {
      ...rawForm,
      campos: (control.tipo_registro==='maquinaria_uso'||fields.some(f=>f.source==='machinery')) ? [...fields.filter(workQuestion),...fields.filter(f=>!workQuestion(f))] : fields,
      codigo: control.codigo ?? rawForm?.codigo ?? '',
      revision: control.revision ?? rawForm?.revision ?? '',
      fecha_revision: control.fecha_revision ?? rawForm?.fecha_revision ?? '',
      tipo_registro: control.tipo_registro ?? ''
      ,personalPorCentro: control.personal_por_centro === true
    };
  }, []);

  const loadPublicForm = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data: publicPayload, error: err } = await supabase.functions.invoke('formulario-publico', {
        body: { action: 'cargar', token: String(formToken), qrContext, workQrContext, actorContext, specialty_context:specialtyType?{workId:specialtyWork,tipo_id:specialtyType,partida_id:specialtyPart}:null }
      });
      const data = publicPayload?.form;
      if (err) {let message;try{message=(await err.context.json()).error;}catch{}throw new Error(message||err.message);}
      if(publicPayload?.error)throw new Error(publicPayload.error);
      if(publicPayload?.identificacion_requerida){setIdentityRequired(true);return;}
      setIdentityRequired(false);
      setActor(publicPayload?.actor||null);
      setLockedFields(publicPayload?.lockedFields||[]);

      if (!data) {
        setError('El formulario solicitado no existe o no se encuentra disponible.');
      } else {
        const normalizedForm = normalizeForm(data);
        setForm(normalizedForm);
        setFormCompanyBranding(publicPayload?.branding || null);
        
        // Catálogos entregados por la misma función protegida por token. El
        // navegador no ejecuta RPC privilegiados ni consulta tablas internas.
        const centers = Array.isArray(publicPayload?.centros) ? publicPayload.centros : [];
        const loadedWorks = centers.filter(center => center.obra_id).map(center => ({ id: center.obra_id, nombre: center.obra_nombre, centro_gestion_id: center.id }));
        const linkedCatalogMap = publicPayload?.catalogos && typeof publicPayload.catalogos === 'object' ? publicPayload.catalogos : {};
        setCentrosGestion(centers);
        setObrasList(loadedWorks);
        setLinkedCatalogs(linkedCatalogMap);
        const linkedFields = (normalizedForm.campos || []).filter(field => field.type === 'data_lookup');
        const machineryCatalog = linkedCatalogMap.__usage_equipment || linkedFields.filter(field => field.source === 'machinery').flatMap(field => linkedCatalogMap[field.id] || []);
        setMaquinariaList(machineryCatalog.map(item => ({ obra_id:item.obra_id, id: item._id, patente: item.patente, tipo: item.tipo, marca: item.marca, obra_nombre: loadedWorks.find(work => work.id === item.obra_id)?.nombre || '', horometro_inicial: item.horometro_inicial })));
        
        // Inicializar respuestas para bloques repetibles con 1 elemento por defecto
        const initial = {};
        (normalizedForm.campos || []).forEach(f => {
          if (f.type === 'repeater') {
            initial[f.id] = [{}];
          }
        });
        setFillAnswers({...initial,...(publicPayload?.initialAnswers||{})});
        if(publicPayload?.initialMetadata)setFillMetadata(current=>({...current,...publicPayload.initialMetadata}));
        const obraPreseleccionada = new URLSearchParams(window.location.search).get('obra');
        if (!workQrContext && obraPreseleccionada && normalizedForm.campos.some(workQuestion)) {
          const selectedWork = loadedWorks.find(work => work.nombre === obraPreseleccionada);
          setFillMetadata(current => ({ ...current, proyecto_nombre: obraPreseleccionada, obra_id: selectedWork?.id || '', centro_gestion_id: selectedWork?.centro_gestion_id || '' }));
        }
      }
    } catch (err) {
      setError('Error cargando formulario: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [formToken, normalizeForm, qrContext,workQrContext,actorContext,specialtyWork,specialtyType,specialtyPart]);

  useEffect(() => {
    if (formToken) {
      loadPublicForm();
    }
  }, [formToken, loadPublicForm]);

  // Propone como responsable a quien abrió el formulario desde su cumplimiento asignado.
  useEffect(() => {
    if (!assignmentId || !form || actor) return;
    let live = true;
    complianceActorName(supabase).then(name => {
      if (live && name) setFillMetadata(current => current.inspector ? current : { ...current, inspector: name });
    }).catch(() => {});
    return () => { live = false; };
  }, [assignmentId, form, actor]);

  useEffect(() => {
    if (!form || !fillMetadata.centro_gestion_id) return;
    let active = true;
    // El personal de la obra se pide al servidor sólo para la obra o centro elegido.
    const ids = form.campos.filter(f => (form.personalPorCentro && f.source === 'responsibles') || (!workQrContext && f.source === 'personnel')).map(f => f.id);
    if (!ids.length) return;
    setLinkedCatalogs(prev => ({...prev,...Object.fromEntries(ids.map(id=>[id,[]]))}));
    supabase.functions.invoke('formulario-publico', {body:{action:'personal_centro',token:formToken,workQrContext,actorContext,centro_gestion_id:fillMetadata.centro_gestion_id}})
      .then(({data,error:failure}) => {
        if (!active) return;
        if (failure) setError('No se pudo cargar el personal de la obra.');
        else setLinkedCatalogs(prev => ({...prev,...data?.catalogos}));
      });
    return () => { active = false; };
  }, [form,formToken,workQrContext,actorContext,fillMetadata.centro_gestion_id]);

  const selectEquipment = (patente) => {
    const equipment = maquinariaList.find(item => item.patente === patente);
    if (!equipment) {
      setFillAnswers(previous => ({ ...previous, equipo_patente: patente }));
      return;
    }
    const lastHourmeter = Number(equipment.horometro_inicial) || 0;
    const vehicleType = /camion|camión|camioneta|minibus|vehiculo|vehículo|automóvil|auto/i.test(equipment.tipo || '');
    const measurementUnit = vehicleType ? 'Kilometraje (km)' : 'Horómetro (hrs)';
    setFillAnswers(previous => ({
      ...previous,
      equipo_patente: equipment.patente,
      marca_modelo: equipment.marca || equipment.tipo || 'Sin información',
      unidad_medicion: measurementUnit,
      horometro_inicial: String(lastHourmeter)
    }));
  };

  const isWarehouseEquipment = (equipment) => {
    const assignedWork = String(equipment.obra_nombre || '').trim().toLowerCase();
    return !assignedWork || assignedWork.includes('bodega') || assignedWork.includes('sin asignar') || assignedWork === 'libre';
  };

  const selectLinkedRecord = (field, recordId) => {
    const record = (linkedCatalogs[field.id] || []).find(item => String(item._id) === String(recordId));
    if (!record) {
      setFillAnswers(previous => ({ ...previous, [field.id]: null, ...(field.source === 'works' ? Object.fromEntries((form.campos || []).filter(item => item.type === 'data_lookup' && !actorField(item)).map(item => [item.id, null])) : {}) }));
      if (field.source === 'works') setFillMetadata(previous => ({ ...previous, centro_gestion_id: '', obra_id: '', proyecto_nombre: '', inspector: form.campos.some(item => item.source === 'responsibles') ? '' : previous.inspector }));
      if (field.source === 'responsibles'&&!actor) setFillMetadata(previous => ({ ...previous, inspector: '' }));
      return;
    }
    const selectedKeys = [field.selectorKey, ...(field.autofillKeys || [])];
    const answer = { _id: record._id, _display: record._display };
    selectedKeys.forEach(key => { answer[key] = record[key] ?? ''; });
    if (field.source === 'works') {
      setFillMetadata(previous => ({ ...previous, centro_gestion_id: record.centro_gestion_id, obra_id: record.obra_id, proyecto_nombre: record.nombre || record._display, inspector: form.campos.some(item => item.source === 'responsibles') ? '' : previous.inspector }));
      setFillAnswers(previous => ({ ...previous, ...Object.fromEntries((form.campos || []).filter(item => item.type === 'data_lookup' && !actorField(item)).map(item => [item.id, null])), [field.id]: answer }));
    } else {
      setFillAnswers(previous => ({ ...previous, [field.id]: answer }));
      if (field.source === 'responsibles'&&!actor) setFillMetadata(previous => ({ ...previous, inspector: record.nombre || '' }));
    }
  };

  // Manejo de bloques repetibles
  const handleAddRepeaterInstance = (fieldId) => {
    setFillAnswers(prev => ({
      ...prev,
      [fieldId]: [...(prev[fieldId] || []), {}]
    }));
  };

  const handleDeleteRepeaterInstance = (fieldId, index) => {
    setRepeaterSignatures(previous => Object.fromEntries(Object.entries(previous).flatMap(([key, value]) => {
      const prefix = `${fieldId}_instance_`;
      if (!key.startsWith(prefix)) return [[key, value]];
      const rest = key.slice(prefix.length), separator = rest.indexOf('_'), row = Number(rest.slice(0, separator));
      return row === index ? [] : [[`${prefix}${row > index ? row - 1 : row}${rest.slice(separator)}`, value]];
    })));
    setFillAnswers(prev => ({
      ...prev,
      [fieldId]: (prev[fieldId] || []).filter((_, idx) => idx !== index)
    }));
  };

  const handleUpdateRepeaterAnswer = (fieldId, instanceIndex, subFieldId, value) => {
    setFillAnswers(prev => {
      const instances = [...(prev[fieldId] || [])];
      instances[instanceIndex] = {
        ...(instances[instanceIndex] || {}),
        [subFieldId]: value
      };
      return { ...prev, [fieldId]: instances };
    });
  };

  // Lógica de dibujo de firma
  const startDrawing = (e, keyRef = 'main') => {
    const canvas = keyRef === 'main' ? mainCanvasRef.current : repeaterCanvasRefs.current[keyRef];
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX ?? e.touches?.[0]?.clientX) - rect.left) * canvas.width / rect.width;
    const y = ((e.clientY ?? e.touches?.[0]?.clientY) - rect.top) * canvas.height / rect.height;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(keyRef);
  };

  const draw = (e, keyRef = 'main') => {
    if (isDrawing !== keyRef) return;
    const canvas = keyRef === 'main' ? mainCanvasRef.current : repeaterCanvasRefs.current[keyRef];
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX ?? e.touches?.[0]?.clientX) - rect.left) * canvas.width / rect.width;
    const y = ((e.clientY ?? e.touches?.[0]?.clientY) - rect.top) * canvas.height / rect.height;

    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1e293b';
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = (keyRef = 'main') => {
    if (isDrawing === keyRef) {
      setIsDrawing(false);
      const canvas = keyRef === 'main' ? mainCanvasRef.current : repeaterCanvasRefs.current[keyRef];
      if (canvas) {
        const url = canvas.toDataURL();
        if (keyRef === 'main') setMainSignatureDataUrl(url);
        else {
          setRepeaterSignatures(prev => ({ ...prev, [keyRef]: url }));
        }
      }
    }
  };

  const clearSignature = (keyRef = 'main') => {
    const canvas = keyRef === 'main' ? mainCanvasRef.current : repeaterCanvasRefs.current[keyRef];
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (keyRef === 'main') setMainSignatureDataUrl('');
      else {
        setRepeaterSignatures(prev => ({ ...prev, [keyRef]: '' }));
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form || pendingImages > 0 || submitting) return;

    setSubmitting(true);
    setError('');

    try {
      const finalAnswers = JSON.parse(JSON.stringify(fillAnswers));
      Object.entries(repeaterSignatures).forEach(([key, sigUrl]) => {
        if (key.startsWith('field:')) { finalAnswers[key.slice(6)] = sigUrl; return; }
        const [fieldId, instanceKey] = key.split('_instance_');
        const separator = instanceKey?.indexOf('_');
        const instanceIndex = separator >= 0 ? instanceKey.slice(0, separator) : '';
        const subFieldId = separator >= 0 ? instanceKey.slice(separator + 1) : '';
        if (fieldId && subFieldId && finalAnswers[fieldId] && finalAnswers[fieldId][instanceIndex]) {
          finalAnswers[fieldId][instanceIndex][subFieldId] = sigUrl;
        }
      });
      // La firma principal corresponde al campo de firma del formulario. La
      // guardamos también dentro de las respuestas para que registros, correos
      // y PDF la presenten una sola vez con su etiqueta configurada.
      const signatureField = (form.campos || []).find(field => field.type === 'signature');
      if (signatureField && mainSignatureDataUrl && !finalAnswers[signatureField.id]) {
        finalAnswers[signatureField.id] = mainSignatureDataUrl;
      }

      removeHiddenAnswers(form.campos || [], finalAnswers);
      const validationErrors = validateFormAnswers(form.campos || [], finalAnswers);
      if (validationErrors.length) throw new Error(validationErrors.join('\n'));
      const { data: result, error: insErr } = await supabase.functions.invoke('formulario-publico', {
        body: {
          action: 'enviar', token: String(formToken), qrContext, workQrContext, actorContext, specialty_context:specialtyContext,
          centro_gestion_id: fillMetadata.centro_gestion_id ? Number(fillMetadata.centro_gestion_id) : null,
          obra_id: fillMetadata.obra_id ? Number(fillMetadata.obra_id) : null,
          proyecto_nombre: fillMetadata.proyecto_nombre.trim() || null,
          inspector: fillMetadata.inspector.trim() || 'Trabajador Terreno',
          respuestas: finalAnswers,
          firma_url: mainSignatureDataUrl || null,
          ...(assignmentId ? { asignacion_id: Number(assignmentId), fecha_cumplimiento: complianceDay() } : {})
        }
      });

      if (insErr) throw insErr;
      if (result?.error) throw new Error(result.error);

      // El servidor lo marca en el mismo envío; el respaldo cubre una función aún no actualizada.
      if (assignmentId) setAssignmentMarked(result?.cumplimiento === true || await markComplianceDone(supabase, assignmentId, form.id).catch(() => false));
      setSubmittedSuccess(true);
    } catch (err) {
      setError('Error al enviar respuestas: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-100 text-center space-y-3 max-w-sm w-full">
          <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto" />
          <p className="text-xs font-bold text-slate-700 uppercase">Cargando Formulario de Prevención...</p>
        </div>
      </div>
    );
  }

  if (identityRequired) return <main className="mx-auto max-w-lg p-5"><form onSubmit={e=>{e.preventDefault();setActorContext({rut:identityRut});}} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><h1 className="text-xl font-bold">Quién realiza el formulario</h1><p>Ingresa tu propio RUT para completar tus datos desde la nómina de la empresa.</p><label className="block font-bold">RUT<input required value={identityRut} onChange={e=>setIdentityRut(e.target.value)} placeholder="Con o sin puntos y guion" className="mt-2 w-full rounded-xl border border-slate-300 p-3"/></label>{error&&<p role="alert" className="text-red-700">{error}</p>}<button className="rounded-xl bg-primary px-5 py-3 font-bold text-white">Continuar</button></form></main>;

  if (!form) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-100 text-center space-y-4 max-w-md w-full">
          <div className="w-12 h-12 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h3 className="font-extrabold text-slate-800 text-sm uppercase">Formulario no Encontrado</h3>
          <p className="text-xs text-slate-500">{error || 'El enlace utilizado es inválido o no existe.'}</p>
        </div>
      </div>
    );
  }

  if (submittedSuccess) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-100 text-center space-y-4 max-w-md w-full animate-in fade-in zoom-in duration-200">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <div className="space-y-1">
            <h3 className="font-black text-slate-850 text-base uppercase tracking-tight">¡Inspección Enviada con Éxito!</h3>
            <p className="text-xs text-slate-500">
              Muchas gracias. El formulario "{form.titulo}" ha sido registrado correctamente en la plataforma de Prevención de Riesgos.
            </p>
          </div>
          {assignmentId && <>
            <p role="status" className={`rounded-xl p-3 text-xs font-bold ${assignmentMarked ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
              {assignmentMarked ? 'Tu cumplimiento de este periodo quedó registrado.' : 'El formulario se envió, pero no pudimos marcar tu cumplimiento. Avisa a Prevención para que lo registre.'}
            </p>
            <button type="button" onClick={() => window.location.assign(window.location.origin + window.location.pathname)} className="min-h-11 w-full rounded-xl bg-primary px-4 py-2 text-sm font-black text-white hover:bg-primary-hover">Volver a Obraxis</button>
          </>}
        </div>
      </div>
    );
  }

  return (
    <div className={qrContext||specialtyContext||workQrContext?"w-full space-y-5 font-sans":"min-h-screen bg-slate-100/60 px-2 py-3 sm:px-4 sm:py-8 flex items-center justify-center font-sans"}>
      {/* En el teléfono el formulario usa todo el ancho: sin fondos ni rellenos anidados que se coman los bordes. */}
      <div className={qrContext?"w-full space-y-5":"w-full max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:space-y-6 sm:rounded-3xl sm:p-8 sm:shadow-xl"}>
        
        {qrContext?<EquipmentFormHeader title={form.titulo} company={form.empresa} code={form.codigo} revision={form.revision}/>:<> {/* Cabecera corporativa del formulario público Obraxis */}
        <div className="border border-slate-300 rounded-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-12">
          {/* Logo Empresa */}
          <div className="sm:col-span-3 flex items-center justify-center p-3 sm:p-4 border-b sm:border-b-0 sm:border-r border-slate-300 bg-white">
            {companyLogoSrc(formCompanyBranding) ? (
              <img 
                src={companyLogoSrc(formCompanyBranding)} 
                className="max-h-12 max-w-full object-contain" 
                alt="Logo Empresa" 
              />
            ) : (
              <img src="/brand/obraxis-primary.png" alt="Obraxis" className="h-14 w-32 object-contain" />
            )}
          </div>

          {/* Título y Subtítulo Central */}
          <div className="sm:col-span-6 flex flex-col justify-center p-3 sm:p-4 border-b sm:border-b-0 sm:border-r border-slate-300 text-center bg-white">
            <div className="text-[9px] font-black text-slate-450 uppercase tracking-widest">REGISTRO OPERACIONAL DIGITAL</div>
            <h2 className="text-xs font-black text-primary uppercase tracking-wide mt-1">
              {form.titulo}
            </h2>
            {form.descripcion && (
              <p className="text-[9px] text-slate-500 mt-0.5">{form.descripcion}</p>
            )}
          </div>

          {/* Metadatos de la Revisión */}
          <div className="sm:col-span-3 flex flex-wrap gap-x-4 gap-y-1 sm:flex-col sm:flex-nowrap justify-center px-3 py-2 sm:p-4 text-[9px] text-slate-600 font-bold sm:space-y-1 text-left sm:pl-6 bg-slate-50/50">
            <div><span className="text-slate-400 font-normal">Código:</span> {form.codigo || 'N/A'}</div>
            <div><span className="text-slate-400 font-normal">Fecha rev.:</span> {form.fecha_revision || 'N/A'}</div>
            <div><span className="text-slate-400 font-normal">Revisión:</span> {form.revision || 'N/A'}</div>
          </div>
        </div>

        </>}
        <form onSubmit={handleSubmit} className={qrContext?"equipment-qr-form space-y-6 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5":"space-y-6"}>
          {error && <p role="alert" className="whitespace-pre-line rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          
          {/* Identificación del Terreno */}
          {!actor&&!(form.campos.some(field => field.source === 'works') && form.campos.some(field => field.source === 'responsibles')) && <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            {!form.campos.some(field => field.type === 'data_lookup' && field.source === 'responsibles') && <div>
              <label className="block text-[9px] font-bold uppercase text-slate-450 mb-1">Inspector / Trabajador *</label>
              <input required readOnly={Boolean(workQrContext||actor)} value={fillMetadata.inspector}
                onChange={(e) => setFillMetadata({ ...fillMetadata, inspector: e.target.value })}
                placeholder="Nombre del responsable"
                className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs font-semibold uppercase text-slate-800 focus:outline-none focus:border-primary" />
            </div>}
          </div>}

          {/* Preguntas Dinámicas */}
          <div className="space-y-6">
            {fillSections(groupQuestions(visibleFormFields(form.campos || [],fillAnswers))).map(({field:original,index,rows,title,heading,key,shortLabel}) => {
              if (heading) return <h3 key={key} className="border-b border-slate-200 pb-2 text-base font-bold text-slate-900">{heading}</h3>;
              if (original.type==='instructions') return <section key={original.id} className="space-y-2 break-words text-slate-800"><h3 className="font-bold">{original.label}</h3><RichText field={original} className="leading-relaxed"/></section>;
              const f = {...original, label: shortLabel};
              if (rows) return <section key={f.id} className="min-w-0 space-y-2">
                <div className="max-w-full overflow-x-auto rounded-xl border border-slate-200">
                  <table aria-label={title} className="w-full min-w-[32rem] border-collapse text-sm">
                    <thead className="bg-slate-100"><tr><th scope="col" className="w-1/2 p-3 text-left">Pregunta</th>{f.options.map(o=><th scope="col" key={o} className="px-2 py-3 text-center">{o}</th>)}</tr></thead>
                    <tbody>{rows.map(({field,question})=><tr key={field.id} className="border-t border-slate-200 even:bg-slate-50">
                      <th scope="row" className="p-3 text-left font-medium">{question}{field.required && ' *'}</th>
                      {field.options.map(o=><td key={o} className="text-center"><label className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center"><input type="radio" name={'matrix-'+field.id} aria-label={question+' — '+o} value={o} required={field.required} checked={fillAnswers[field.id]===o} onChange={()=>setFillAnswers(prev=>({...prev,[field.id]:o}))}/></label></td>)}
                    </tr>)}</tbody>
                  </table>
                </div>
              </section>;
              const isRepeater = f.type === 'repeater';

              if (isRepeater) {
                const instances = fillAnswers[f.id] || [{}];

                return (
                  <div key={f.id} className="space-y-4 border-2 border-amber-200 rounded-3xl p-5 bg-amber-50/20">
                    <div className="flex justify-between items-center border-b border-amber-200 pb-2">
                      <h4 className="text-xs font-black text-amber-900 uppercase">{index + 1}. {f.label}</h4>
                      <span className="text-[10px] font-bold text-amber-700 uppercase bg-amber-100 px-2 py-0.5 rounded-full">
                        {instances.length} registrados
                      </span>
                    </div>

                    {instances.map((inst, instIdx) => (
                      <div key={instIdx} className="bg-white border border-amber-200 rounded-2xl p-4 space-y-3 relative shadow-2xs">
                        <div className="flex justify-between items-center border-b border-slate-100 pb-1">
                          <span className="text-[10px] font-extrabold text-amber-800 uppercase">
                            #{instIdx + 1} {f.label}
                          </span>
                          {instances.length > 1 && (
                            <button
                              type="button"
                              disabled={pendingImages > 0 || submitting}
                              onClick={() => handleDeleteRepeaterInstance(f.id, instIdx)}
                              className="text-red-500 hover:bg-red-50 text-[10px] font-bold px-2 py-0.5 rounded"
                            >
                              Eliminar
                            </button>
                          )}
                        </div>

                        {(f.subFields || []).map((sub) => (
                          <div key={sub.id} className="space-y-1">
                            <label className="block text-[11px] font-bold text-slate-700 uppercase">
                              {sub.label}
                            </label>

                            {['text', 'date', 'time'].includes(sub.type) && (
                              <input
                                type={sub.type}
                                aria-label={sub.label}
                                required={sub.required}
                                value={inst[sub.id] || ''}
                                onChange={(e) => handleUpdateRepeaterAnswer(f.id, instIdx, sub.id, e.target.value)}
                                placeholder="Escriba aquí..."
                                className="w-full border border-slate-200 rounded-xl p-2 text-xs text-slate-800"
                              />
                            )}

                            {sub.type === 'select' && <select value={inst[sub.id] || ''} onChange={e => handleUpdateRepeaterAnswer(f.id, instIdx, sub.id, e.target.value)} className="w-full rounded-xl border border-slate-200 p-2 text-xs"><option value="">Seleccionar…</option>{(sub.options || []).map(option => <option key={option} value={option}>{option}</option>)}</select>}
                            {sub.type === 'radio' && <div className="space-y-1">{(sub.options || []).map(option => <label key={option} className="flex items-center gap-2 text-xs"><input type="radio" name={`${f.id}_${instIdx}_${sub.id}`} checked={inst[sub.id] === option} onChange={() => handleUpdateRepeaterAnswer(f.id, instIdx, sub.id, option)} />{option}</label>)}</div>}
                            {sub.type === 'checkbox' && <div className="space-y-1">{(sub.options || []).map(option => <label key={option} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={(inst[sub.id] || []).includes(option)} onChange={e => { const current = inst[sub.id] || []; handleUpdateRepeaterAnswer(f.id, instIdx, sub.id, e.target.checked ? [...current, option] : current.filter(value => value !== option)); }} />{option}</label>)}</div>}
                            {sub.type === 'photo' && <FormImagePicker field={sub} value={inst[sub.id]}
                              disabled={submitting} onPending={setPendingImages}
                              onChange={value => handleUpdateRepeaterAnswer(f.id, instIdx, sub.id, value)} />}

                            {sub.type === 'status_switch' && (
                              <div className="flex gap-2">
                                {['Cumple', 'No Cumple', 'N/A'].map(st => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => handleUpdateRepeaterAnswer(f.id, instIdx, sub.id, st)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                                      inst[sub.id] === st
                                        ? st === 'Cumple' ? 'bg-emerald-600 text-white' :
                                          st === 'No Cumple' ? 'bg-red-650 text-white' : 'bg-slate-700 text-white'
                                        : 'bg-slate-50 text-slate-700 border-slate-200'
                                    }`}
                                  >
                                    {st}
                                  </button>
                                ))}
                              </div>
                            )}

                            {sub.type === 'signature' && (
                              <div className="space-y-1">
                                <div className="border border-slate-200 rounded-xl p-1 bg-slate-50">
                                  <canvas
                                    ref={el => { repeaterCanvasRefs.current[`${f.id}_instance_${instIdx}_${sub.id}`] = el; }}
                                    width={450}
                                    height={120}
                                    onMouseDown={(e) => startDrawing(e, `${f.id}_instance_${instIdx}_${sub.id}`)}
                                    onMouseMove={(e) => draw(e, `${f.id}_instance_${instIdx}_${sub.id}`)}
                                    onMouseUp={() => stopDrawing(`${f.id}_instance_${instIdx}_${sub.id}`)}
                                    onTouchStart={(e) => startDrawing(e, `${f.id}_instance_${instIdx}_${sub.id}`)}
                                    onTouchMove={(e) => draw(e, `${f.id}_instance_${instIdx}_${sub.id}`)}
                                    onTouchEnd={() => stopDrawing(`${f.id}_instance_${instIdx}_${sub.id}`)}
                                    className="w-full h-28 bg-white rounded-lg touch-none cursor-crosshair"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => clearSignature(`${f.id}_instance_${instIdx}_${sub.id}`)}
                                  className="text-[10px] text-red-650 font-bold hover:underline"
                                >
                                  Limpiar Firma
                                </button>
                              </div>
                            )}
                          </div>
                        ))}

                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={() => handleAddRepeaterInstance(f.id)}
                      className="w-full bg-amber-600 hover:bg-amber-700 text-white font-extrabold py-2.5 rounded-2xl text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{String(f.buttonText || 'Agregar otro').replace(/^\+\s*/, '')}</span>
                    </button>
                  </div>
                );
              }

              // CAMPOS ESTÁNDAR
              if(f.type==='notice') return <p key={f.id} className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{f.label}</p>;
              const measurementName = fillAnswers.unidad_medicion === 'Kilometraje (km)' ? 'Kilometraje' : 'Horómetro';
              const displayedLabel = f.id === 'horometro_inicial' ? `${measurementName} inicial` : f.id === 'horometro_final' ? `${measurementName} final` : f.label;
              const linkedOptions = (linkedCatalogs[f.id] || []).filter(item => f.source === 'machinery' ? (!fillMetadata.obra_id || String(item.obra_id) === String(fillMetadata.obra_id)) : f.source === 'works' || !fillMetadata.centro_gestion_id || !item.centro_gestion_id || String(item.centro_gestion_id) === String(fillMetadata.centro_gestion_id));
              return (
                <div key={f.id} className="space-y-2 border-b border-slate-100 pb-5">
                  <label className="block text-xs font-extrabold text-slate-800 uppercase">
                    {index + 1}. {displayedLabel} {f.required && <span className="text-red-500">*</span>}
                  </label>

                  {lockedFields.includes(f.id) ? (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-sm font-semibold text-slate-800">{typeof fillAnswers[f.id]==='object' ? fillAnswers[f.id]?._display||fillAnswers[f.id]?.nombre : fillAnswers[f.id]}</p>{actorField(f)&&f.type==='data_lookup'&&(f.autofillKeys||[]).map(key=><p key={key} className="mt-1 text-sm">{key==='rut'?'RUT':'Cargo'}: {fillAnswers[f.id]?.[key]}</p>)}<p className="mt-1 text-xs text-slate-500">{actorField(f)?'Quien realiza · '+(actor?.identidad||'datos identificados'):'Dato asociado a la obra del QR'}</p></div>
                  ) : workQuestion(original) ? (
                    <div><input list={`work-${f.id}`} aria-label={f.label} required={f.required} maxLength={250} placeholder="Selecciona una obra o escribe su nombre" className="w-full rounded-xl border p-2.5" value={(f.type==='text'?fillAnswers[f.id]:fillAnswers[f.id]?.nombre) || ''} onChange={e=>{
                      const name=e.target.value;
                      const work=obrasList.find(w=>w.nombre?.trim().toLowerCase()===name.trim().toLowerCase());
                      const record=(linkedCatalogs[f.id]||[]).find(w=>work && String(w.obra_id)===String(work.id));
                      setFillMetadata(prev=>({...prev,obra_id:work?.id||'',centro_gestion_id:work?.centro_gestion_id||'',proyecto_nombre:name}));
                      setFillAnswers(prev=>({...prev,...(form.tipo_registro==="maquinaria_uso"?{equipo_patente:"",marca_modelo:"",horometro_inicial:""}:{}),...Object.fromEntries(form.campos.filter(x=>x.type==='data_lookup' && !actorField(x) && x.source!=='works').map(x=>[x.id,null])),[f.id]:f.type==='text'?name:record||(name.trim()?{_id:'manual',nombre:name,_display:name}:null)}));
                    }}/><datalist id={`work-${f.id}`}>{obrasList.map(w=><option key={w.id} value={w.nombre}/>)}</datalist></div>
                  ) : f.type==='data_lookup' && f.source==='responsibles' && !fillMetadata.centro_gestion_id ? (
                    <input aria-label={f.label} required={f.required} maxLength={200} className="w-full rounded-xl border p-2.5" placeholder="Escribe el nombre" value={fillAnswers[f.id]?.nombre||''} onChange={e=>{const nombre=e.target.value;setFillAnswers(prev=>({...prev,[f.id]:nombre.trim()?{_id:'manual',nombre,_display:nombre}:null}));}}/>
                  ) : f.type === 'data_lookup' ? (
                    <div className="space-y-3 rounded-2xl border border-blue-100 bg-blue-50/40 p-3">
                      <select aria-label={f.label} required={f.required} value={fillAnswers[f.id]?._id || ''} onChange={e => selectLinkedRecord(f, e.target.value)} disabled={!['works','machinery'].includes(f.source) && !fillMetadata.centro_gestion_id} className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 disabled:bg-slate-100">
                        <option value="">{['works','machinery'].includes(f.source) || fillMetadata.centro_gestion_id ? '-- Seleccionar --' : '-- Primero selecciona un centro de gestión --'}</option>
                        {linkedOptions.map(item => <option key={item._id} value={item._id}>{item._display}</option>)}
                      </select>
                      {fillAnswers[f.id] && <div className="grid gap-2 sm:grid-cols-2">{Object.entries(fillAnswers[f.id]).filter(([key]) => !key.startsWith('_')).map(([key, value]) => <div key={key} className="rounded-lg border border-blue-100 bg-white p-2"><p className="text-[9px] font-black uppercase text-slate-400">{f.sourceColumns?.find(column => column.key === key)?.label || key}</p><p className="mt-1 text-xs font-bold text-slate-700">{String(value || 'Sin información')}</p></div>)}</div>}
                      {!linkedOptions.length && fillMetadata.centro_gestion_id && <p className="text-[10px] font-bold text-amber-700">No hay registros disponibles para este centro de gestión.</p>}
                    </div>
                  ) : form.tipo_registro === 'maquinaria_uso' && f.id === 'equipo_patente' ? (
                    <select
                      required={f.required}
                      value={fillAnswers[f.id] || ''}
                      onChange={(e) => selectEquipment(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 disabled:cursor-not-allowed disabled:bg-slate-100"
                    >
                      <option value="">-- Selecciona equipo --</option>
                      {maquinariaList.filter(item => !fillMetadata.obra_id || String(item.obra_id) === String(fillMetadata.obra_id)).map(item => (
                        <option key={item.id || item.patente} value={item.patente}>{item.tipo || 'Equipo'} · {item.patente}</option>
                      ))}
                    </select>
                  ) : ['text','number','email','tel'].includes(f.type) && (
                    <input
                      aria-label={f.label}
                      type={f.type}
                      step={f.type === 'number' ? 'any' : undefined}
                      min={f.type === 'number' ? f.min : undefined}
                      max={f.type === 'number' ? f.max : undefined}
                      required={f.required}
                      value={fillAnswers[f.id] ?? ''}
                      onChange={(e) => setFillAnswers({ ...fillAnswers, [f.id]: e.target.value })}
                      placeholder="Escriba aquí..."
                      readOnly={Boolean(f.autoFilled)}
                      className={`w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 ${f.autoFilled ? 'bg-slate-50 text-slate-600' : ''}`}
                    />
                  )}

                  {f.type === 'select' && !(form.tipo_registro === 'maquinaria_uso' && f.id === 'equipo_patente') && <select aria-label={f.label} required={f.required} value={fillAnswers[f.id] ?? ''} onChange={e => setFillAnswers(previous => ({ ...previous, [f.id]: e.target.value }))} className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs"><option value="">Seleccionar…</option>{(f.options || []).map(option => <option key={option} value={option}>{option}</option>)}</select>}
                  {f.type === 'textarea' && (
                    <textarea
                      rows="3"
                      required={f.required}
                      value={fillAnswers[f.id] || ''}
                      onChange={(e) => setFillAnswers({ ...fillAnswers, [f.id]: e.target.value })}
                      placeholder="Escriba observaciones..."
                      className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800"
                    />
                  )}

                  {f.type === 'status_switch' && (
                    <div className="flex gap-3">
                      {['Cumple', 'No Cumple', 'N/A'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setFillAnswers({ ...fillAnswers, [f.id]: st })}
                          className={`px-4 py-2 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                            fillAnswers[f.id] === st
                              ? st === 'Cumple' ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs' :
                                st === 'No Cumple' ? 'bg-red-650 text-white border-red-650 shadow-xs' : 'bg-slate-700 text-white border-slate-700 shadow-xs'
                              : 'bg-slate-50 text-slate-700 border-slate-250'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}

                  {(f.type === 'radio' || f.type === 'checkbox') && (
                    <div className="space-y-1.5 pl-2">
                      {(f.options || []).map((opt, oIdx) => (
                        <label key={oIdx} className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                          <input
                            type={f.type === 'radio' ? 'radio' : 'checkbox'}
                            name={f.id}
                            checked={
                              f.type === 'radio'
                                ? fillAnswers[f.id] === opt
                                : (fillAnswers[f.id] || []).includes(opt)
                            }
                            onChange={(e) => {
                              if (f.type === 'radio') {
                                setFillAnswers({ ...fillAnswers, [f.id]: opt });
                              } else {
                                const currentArr = fillAnswers[f.id] || [];
                                const updated = e.target.checked
                                  ? [...currentArr, opt]
                                  : currentArr.filter(x => x !== opt);
                                setFillAnswers({ ...fillAnswers, [f.id]: updated });
                              }
                            }}
                            className="text-primary focus:ring-primary"
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                      {f.allowOther && <OtherChoice field={f} value={fillAnswers[f.id]} onChange={value => setFillAnswers(prev => ({ ...prev, [f.id]: value }))} />}
                    </div>
                  )}

                  {(f.type === 'date' || f.type === 'time') && (
                    <input type={f.type} required={f.required} value={fillAnswers[f.id] || ''} onChange={(e) => setFillAnswers({ ...fillAnswers, [f.id]: e.target.value })} className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800" />
                  )}

                  {f.type === 'rating' && (
                    <div className="flex flex-wrap gap-2">
                      {Array.from({ length: Number(f.maxRating) || 5 }, (_, index) => index + 1).map(level => (
                        <button key={level} type="button" onClick={() => setFillAnswers({ ...fillAnswers, [f.id]: level })} className={`h-9 min-w-9 rounded-lg border px-3 text-xs font-black transition ${Number(fillAnswers[f.id]) === level ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-primary'}`}>{level}</button>
                      ))}
                      {fillAnswers[f.id] && <span className="self-center text-[11px] font-bold text-slate-500">Valor seleccionado: {fillAnswers[f.id]}</span>}
                    </div>
                  )}

                  {f.type === 'signature' && (
                    <div className="space-y-2">
                      <div className="border-2 border-slate-200 rounded-2xl p-1 bg-slate-50/50">
                        <canvas
                          ref={el => { repeaterCanvasRefs.current[`field:${f.id}`] = el; }}
                          width={500}
                          height={150}
                          onMouseDown={(e) => startDrawing(e, `field:${f.id}`)}
                          onMouseMove={(e) => draw(e, `field:${f.id}`)}
                          onMouseUp={() => stopDrawing(`field:${f.id}`)}
                          onMouseLeave={() => stopDrawing(`field:${f.id}`)}
                          onTouchStart={(e) => startDrawing(e, `field:${f.id}`)}
                          onTouchMove={(e) => draw(e, `field:${f.id}`)}
                          onTouchEnd={() => stopDrawing(`field:${f.id}`)}
                          className="w-full h-32 bg-white rounded-xl touch-none border border-slate-200 cursor-crosshair"
                        />
                      </div>
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="text-slate-450 font-bold">Dibuja tu firma en el recuadro con el dedo</span>
                        <button
                          type="button"
                          onClick={() => clearSignature(`field:${f.id}`)}
                          className="text-red-650 hover:underline font-bold"
                        >
                          Limpiar Firma
                        </button>
                      </div>
                    </div>
                  )}

                  {(f.type === 'attachments' || f.type === 'photo') && (
                    <FormImagePicker field={f} value={fillAnswers[f.id]} disabled={submitting}
                      onPending={setPendingImages}
                      onChange={value => setFillAnswers(prev => ({ ...prev, [f.id]: value }))} />
                  )}

                </div>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={submitting || pendingImages > 0}
            className={qrContext?"flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-900 p-4 font-bold text-white disabled:opacity-50":"w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black py-3.5 rounded-2xl shadow-sm text-xs cursor-pointer flex items-center justify-center gap-2 transition uppercase tracking-wider"}
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'Enviando...' : 'Enviar'}</span>
          </button>
        </form>

      </div>
    </div>
  );
}
