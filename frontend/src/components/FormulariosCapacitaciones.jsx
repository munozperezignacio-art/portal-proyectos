import FormDesignerWorkspace, {DesignerField} from './FormDesignerWorkspace';
import RichText from './RichText';
import RichTextEditor from './RichTextEditor';
import { companyLogoSrc } from '../utils/companyLogo';
import FormResponses from './FormResponses';
import NotifiableAnswers from './NotifiableAnswers';
import {MatrixList,newMatrixRows} from './QuestionMatrixDesigner';
import React, { useState, useEffect } from 'react';
import { useHistoryState } from '../utils/moduleHistory';
import { supabase } from '../supabaseClient';
import ModuleHeader from './ModuleHeader';
import CornerNotice from './CornerNotice';
import useUserPermissions from '../utils/useUserPermissions';
import { can } from '../utils/permissionsCatalog';
import { ACTOR_COLUMNS } from '../../../supabase/functions/_shared/formActor.mjs';
import { WORK_COLUMNS, RESPONSIBLE_COLUMNS, PERSONNEL_COLUMNS, workQuestion } from '../../../supabase/functions/_shared/formFields.mjs';
import { signFileRefs } from '../utils/storedFiles';
import { 
  ChevronRight, ClipboardCheck, Plus, FileText,
  Trash2, Share2, Download, Eye, GripVertical, ArrowUp, ArrowDown,
  GraduationCap, CheckSquare, Sparkles
} from 'lucide-react';

const FIELD_TYPE_LABELS = {
  heading: 'Sección',
  instructions: 'Título e instrucciones',
  text: 'Texto corto', textarea: 'Texto largo', date: 'Fecha', time: 'Hora',
  select: 'Lista desplegable', radio: 'Selección múltiple · una respuesta',
  checkbox: 'Checkbox · varias respuestas', rating: 'Nivel de valoración',
  photo: 'Subir imágenes', signature: 'Dibujar firma', repeater: 'Grupo repetible',
  number: 'Número', email: 'Correo electrónico', tel: 'Teléfono',
  attachments: 'Adjuntar varias imágenes', data_lookup: 'Datos vinculados'
};

const MACHINERY_SOURCE_COLUMNS = [
  { key: 'equipo', label: 'Equipo / patente' },
  { key: 'tipo', label: 'Tipo de equipo' },
  { key: 'patente', label: 'Patente / código' },
  { key: 'marca', label: 'Marca / modelo' },
  { key: 'estado_equipo', label: 'Estado del equipo' },
  { key: 'horometro_inicial', label: 'Lectura inicial' }
];

export default function FormulariosCapacitaciones({ user, onBack, companyBranding, initialForm = null }) {
  const { permissions, loading: permissionsLoading } = useUserPermissions(user);
  const canView = can(user, permissions, 'formularios.formularios.ver');
  const canCreate = can(user, permissions, 'formularios.formularios.crear');
  const canEdit = can(user, permissions, 'formularios.formularios.editar');
  const canDelete = can(user, permissions, 'formularios.formularios.eliminar');
  const canSend = can(user, permissions, 'formularios.formularios.enviar');
  const canReview = can(user, permissions, 'formularios.formularios.revisar');
  const canDownload = can(user, permissions, 'formularios.formularios.descargar');
  const [activeTab, setActiveTab] = useHistoryState('formularios_capacitaciones', 'seccion', 'menu'); // menu, designer, forms_list, capacitaciones, respuestas
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [formSearch, setFormSearch] = useState('');
  const [responseSearch, setResponseSearch] = useState('');
  const [viewingResponse, setViewingResponse] = useState(null);
  const [pdfPreview, setPdfPreview] = useState('');
  const [qrPreview, setQrPreview] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [draggedField, setDraggedField] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  useEffect(() => () => { if (pdfPreview) URL.revokeObjectURL(pdfPreview); }, [pdfPreview]);

  // Módulos disponibles para asignar formularios
  const modulosAsignables = [
    { id: 'general', name: 'General (Todos los Módulos)' },
    { id: 'prevencion', name: 'Prevención, Calidad y Medio Ambiente' },
    { id: 'rrhh', name: 'Recursos Humanos' },
    { id: 'maquinaria', name: 'Maquinaria y Equipos' },
    { id: 'facturacion', name: 'Facturación y Costos' },
    { id: 'acreditaciones', name: 'Acreditaciones' }
  ];

  // Estados de Formularios
  const [formularios, setFormularios] = useState([]);
  const [respuestas, setRespuestas] = useState([]);

  // Formulario en edición
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formModulo, setFormModulo] = useState('general');
  const [formCodigo, setFormCodigo] = useState('');
  const [formRevision, setFormRevision] = useState('0');
  const [formFechaRevision, setFormFechaRevision] = useState(() => new Date().toISOString().slice(0, 10));
  const [formEmails, setFormEmails] = useState(['']);
  const [formAllowedCargos, setFormAllowedCargos] = useState([]);
  const [availableCargos, setAvailableCargos] = useState([]);
  const [availableCenters, setAvailableCenters] = useState([]);
  const [formCenterIds, setFormCenterIds] = useState([]);
  const [allWorks, setAllWorks] = useState(false);
  const [riskMatrices, setRiskMatrices] = useState([]);
  const [editingForm, setEditingForm] = useState(null);
  const [formFields, setFormFields] = useState([
    { id: Date.now(), type: 'text', label: 'Nombre o Título', required: true, options: [] }
  ]);

  const protectedBaseFields = {
    maquinaria_uso: ['equipo_patente', 'horometro_inicial', 'horometro_final'],
    pare: ['actividad', 'peligro', 'riesgo', 'accion', 'aviso', 'firma'],
    incidente_accidente: ['tipo', 'fecha_evento', 'hora_evento', 'descripcion', 'accion_inmediata', 'firma']
  };
  const formRegistrationType = (form) => {
    const stored = form?.campos;
    return !Array.isArray(stored) ? stored?.control_documental?.tipo_registro : '';
  };
  const isProtectedField = (field) => Boolean(field.systemRequired || (protectedBaseFields[formRegistrationType(editingForm)] || []).includes(field.id));

  // Estados de Capacitaciones
  const [capacitaciones, setCapacitaciones] = useState([]);
  const [capTitle, setCapTitle] = useState('');
  const [capDesc, setCapDesc] = useState('');
  const [capTipo, setCapTipo] = useState('Charla 5 Minutos');
  const [capQuiz, setCapQuiz] = useState([
    { id: Date.now(), pregunta: '¿Comprendió la charla?', opciones: ['Sí', 'No'], correcta: 0 }
  ]);

  const initializeForms = React.useEffectEvent(() => {
    fetchFormularios();
    fetchRespuestas();
    fetchCapacitaciones();
    fetchAvailableCargos();
    fetchAvailableCenters();
    fetchRiskMatrices();
  });
  useEffect(() => {
    if (user?.empresa) initializeForms();
  }, [user?.empresa]);

  const fetchRiskMatrices = async () => {
    const { data, error } = await supabase.from('prevencion_matrices_riesgo').select('id,nombre,codigo,version,columnas,obra_id').eq('empresa', user?.empresa).in('estado', ['Borrador', 'Vigente']).order('updated_at', { ascending: false });
    if (!error) setRiskMatrices(data || []);
  };

  const fetchAvailableCenters = async () => {
    const { data, error } = await supabase.from('facturacion_centros_gestion').select('id,codigo,nombre,tipo').eq('empresa', user?.empresa).eq('activo', true).order('codigo');
    if (!error) setAvailableCenters(data || []);
  };

  const fetchAvailableCargos = async () => {
    try {
      const { data, error } = await supabase.from('maestro_personal').select('cargo').eq('empresa', user?.empresa).order('cargo');
      if (error) throw error;
      setAvailableCargos([...new Set((data || []).map(person => person.cargo?.trim()).filter(Boolean))]);
    } catch (error) {
      console.warn('No se pudieron cargar los cargos:', error.message);
      setAvailableCargos([]);
    }
  };

  const fetchFormularios = async () => {
    try {
      const { data, error } = await supabase
        .from('prevencion_formularios')
        .select('*')
        .eq('empresa', user?.empresa)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setFormularios(data || []);
    } catch (error) {
      setFormularios([]);
      setErrorMsg(`No fue posible cargar los formularios: ${error.message}`);
    }
  };

  const fetchRespuestas = async () => {
    try {
      const { data, error } = await supabase
        .from('prevencion_respuestas')
        .select('*, prevencion_formularios(titulo, categoria, empresa)')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setRespuestas((data || []).filter(response => !response.prevencion_formularios?.empresa || response.prevencion_formularios.empresa === user?.empresa));
    } catch (error) {
      setRespuestas([]);
      setErrorMsg(`No fue posible cargar las respuestas: ${error.message}`);
    }
  };

  const fetchCapacitaciones = async () => {
    try {
      const { data, error } = await supabase
        .from('prevencion_capacitaciones')
        .select('*')
        .eq('empresa', user?.empresa)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCapacitaciones(data || []);
    } catch (error) {
      setCapacitaciones([]);
      setErrorMsg(`No fue posible cargar las capacitaciones: ${error.message}`);
    }
  };

  // Agregar campo en Diseñador
  const handleAddField = (type) => {
    if (type === 'repeater') {
      setFormFields([...formFields, { id: Date.now(), type: 'repeater', label: 'Grupo repetible', required: false, buttonText: '+ Agregar registro', subFields: [{ id: `${Date.now()}_select`, type: 'select', label: 'Lista desplegable', options: ['Opción 1', 'Opción 2'] }, { id: `${Date.now()}_multiple`, type: 'radio', label: 'Selección múltiple (una respuesta)', options: ['Opción 1', 'Opción 2'] }, { id: `${Date.now()}_signature`, type: 'signature', label: 'Firma' }] }]);
      return;
    }
    setFormFields([
      ...formFields,
      {
        id: Date.now(),
        type,
        label: type === 'instructions' ? 'Instrucciones' : type === 'heading' ? 'Nueva sección' : `Nuevo campo (${type})`,
        required: false,
        maxRating: type === 'rating' ? 5 : undefined,
        options: type === 'select' || type === 'radio' || type === 'checkbox' ? ['Opción 1', 'Opción 2'] : []
      }
    ]);
  };

  const handleUpdateField = (id, key, value) => {
    const field = formFields.find(item => item.id === id);
    if (field && isProtectedField(field) && ['label', 'required', 'type'].includes(key)) return;
    setFormFields(formFields.map(f => f.id === id ? { ...f, [key]: value } : f));
  };

  const moveField = (id, targetId) => {
    setFormFields(current => {
      const from = current.findIndex(field => field.id === id);
      const to = current.findIndex(field => field.id === targetId);
      if (from < 0 || to < 0 || from === to) return current;
      const reordered = [...current];
      const [field] = reordered.splice(from, 1);
      reordered.splice(to, 0, field);
      return reordered;
    });
    setDraggedField(null);
    setDropTarget(null);
  };

  const addLinkedDataField = (source) => {
    const matrix = riskMatrices[0];
    const sourceColumns = source === 'personnel' ? PERSONNEL_COLUMNS : source === 'responsibles' ? RESPONSIBLE_COLUMNS : source === 'works' ? WORK_COLUMNS : source === 'risk_matrix' ? (matrix?.columnas || []) : MACHINERY_SOURCE_COLUMNS;
    const selectorKey = ['actor', 'works', 'responsibles', 'personnel'].includes(source) ? 'nombre' : source === 'risk_matrix' ? (sourceColumns.find(column => column.key === 'tarea')?.key || sourceColumns[0]?.key || '') : 'equipo';
    // El personal se cruza con la obra del registro: sin una pregunta de obra no habría a quién mostrar.
    const workField = source === 'personnel' && !formFields.some(workQuestion) ? [{ id: `linked_${Date.now()}_obra`, type: 'data_lookup', label: 'Obra', required: true, source: 'works', selectorKey: 'nombre', autofillKeys: [], sourceColumns: WORK_COLUMNS }] : [];
    setFormFields(current => [...current, ...workField, {
      id: `linked_${Date.now()}`,
      type: 'data_lookup',
      label: source === 'personnel' ? 'Trabajador' : source === 'responsibles' ? 'Responsable' : source === 'works' ? 'Obra' : source === 'risk_matrix' ? 'Datos de matriz de riesgos' : 'Equipo / maquinaria',
      required: ['actor', 'works', 'responsibles'].includes(source),
      source,
      cargos: ['responsibles', 'personnel'].includes(source) ? [] : undefined,
      matrixId: source === 'risk_matrix' ? (matrix?.id || '') : undefined,
      selectorKey,
      autofillKeys: source === 'personnel' ? ['cargo', 'fecha_ingreso_obra'] : source === 'responsibles' ? ['cargo'] : source === 'works' ? ['admin_contrato', 'ubicacion', 'oficina_tecnica'] : source === 'risk_matrix' ? [] : ['tipo', 'patente', 'marca', 'estado_equipo'],
      sourceColumns
    }]);
  };
  const handleUpdateOption = (fieldId, optionIndex, value) => {
    setFormFields(formFields.map(field => field.id === fieldId ? { ...field, options: (field.options || []).map((option, index) => index === optionIndex ? value : option) } : field));
  };
  const addOption = (fieldId) => setFormFields(formFields.map(field => field.id === fieldId ? { ...field, options: [...(field.options || []), `Opción ${(field.options || []).length + 1}`] } : field));
  const removeOption = (fieldId, optionIndex) => setFormFields(formFields.map(field => field.id === fieldId ? { ...field, options: (field.options || []).filter((_, index) => index !== optionIndex) } : field));
  const addRepeaterField = (fieldId, type) => setFormFields(formFields.map(field => field.id === fieldId ? { ...field, subFields: [...(field.subFields || []), { id: `${Date.now()}_${type}`, type, label: `Nuevo ${type}`, options: ['Opción 1', 'Opción 2'] }] } : field));
  const removeRepeaterField = (fieldId, subId) => setFormFields(formFields.map(field => field.id === fieldId ? { ...field, subFields: (field.subFields || []).filter(sub => sub.id !== subId) } : field));
  const moveRepeaterField = (fieldId, fromIndex, toIndex) => setFormFields(formFields.map(field => {
    if (field.id !== fieldId || fromIndex === toIndex) return field;
    const subFields = [...(field.subFields || [])];
    const [moved] = subFields.splice(fromIndex, 1);
    subFields.splice(toIndex, 0, moved);
    return { ...field, subFields };
  }));
  const updateRepeaterSubField = (fieldId, subId, key, value) => setFormFields(formFields.map(field => field.id === fieldId ? { ...field, subFields: (field.subFields || []).map(sub => sub.id === subId ? { ...sub, [key]: value } : sub) } : field));
  const addRepeaterOption = (fieldId, subId) => setFormFields(formFields.map(field => field.id === fieldId ? { ...field, subFields: (field.subFields || []).map(sub => sub.id === subId ? { ...sub, options: [...(sub.options || []), `Opción ${(sub.options || []).length + 1}`] } : sub) } : field));
  const updateRepeaterOption = (fieldId, subId, index, value) => setFormFields(formFields.map(field => field.id === fieldId ? { ...field, subFields: (field.subFields || []).map(sub => sub.id === subId ? { ...sub, options: (sub.options || []).map((option, optionIndex) => optionIndex === index ? value : option) } : sub) } : field));

  const handleRemoveField = (id) => {
    const field = formFields.find(item => item.id === id);
    if (field && isProtectedField(field)) {
      setErrorMsg('Este es un campo base requerido para el funcionamiento del formulario y no se puede eliminar.');
      return;
    }
    setFormFields(formFields.filter(f => f.id !== id));
  };

  const openFormEditor = (form) => {
    const stored = form.campos;
    const control = stored && !Array.isArray(stored) ? (stored.control_documental || {}) : {};
    setEditingForm(form);
    setFormTitle(form.titulo || ''); setFormDesc(form.descripcion || ''); setFormModulo(form.categoria || form.modulo_asignado || 'general');
    setFormCodigo(control.codigo || ''); setFormRevision(control.revision || '0'); setFormFechaRevision(control.fecha_revision || new Date().toISOString().slice(0, 10)); setFormEmails((form.correos_notificacion || '').split(',').map(email => email.trim()).filter(Boolean).concat((form.correos_notificacion || '').trim() ? [] : ['']));
    setFormAllowedCargos((form.cargos_obligados || '').split(',').map(cargo => cargo.trim()).filter(Boolean));
    setFormCenterIds((control.centros_gestion_ids || []).map(Number).filter(Number.isFinite));
    setAllWorks(control.todas_las_obras === true);
    const requiredIds = protectedBaseFields[formRegistrationType(form)] || [];
    setFormFields((Array.isArray(stored) ? stored : (stored?.items || [])).map(field => (field.systemRequired || requiredIds.includes(field.id)) ? { ...field, systemRequired: true, required: true } : field));
    setActiveTab('designer');
  };

  const openInitialForm = React.useEffectEvent(() => {
    if(initialForm?.empresa===user?.empresa&&canEdit)openFormEditor(initialForm);
  });
  useEffect(()=>{if(initialForm&&!permissionsLoading)openInitialForm();},[initialForm,permissionsLoading]);

  const installOperationalTemplates = async () => {
    if (!canCreate) { setErrorMsg('Tu perfil no está autorizado para instalar plantillas.'); return; }
    const today = new Date().toISOString().slice(0, 10);
    const common = (codigo, modulo, titulo, descripcion, tipo_registro, items) => ({
      titulo, descripcion, categoria: modulo,
      publico_token: `FORM_${Math.random().toString(36).slice(2, 9).toUpperCase()}`,
      creado_por: user?.email || 'admin@obraxis.cl', empresa: user?.empresa, created_at: new Date().toISOString(),
      campos: { items: items.map(field => (protectedBaseFields[tipo_registro] || []).includes(field.id) ? { ...field, required: true, systemRequired: true } : field), control_documental: { codigo, revision: '0', fecha_revision: today, tipo_registro } }
    });
    const templates = [
      common('MAQ-REG-001', 'maquinaria', 'Registro diario de uso y horómetro', 'Registro base para controlar horas, combustible, operador y evidencia de uso.', 'maquinaria_uso', [
        { id: 'equipo_patente', type: 'text', label: 'Equipo / patente', required: true, options: [] }, { id: 'horometro_inicial', type: 'text', label: 'Horómetro inicial', required: true, options: [] }, { id: 'horometro_final', type: 'text', label: 'Horómetro final', required: true, options: [] }, { id: 'combustible', type: 'text', label: 'Combustible cargado (L)', required: false, options: [] }, { id: 'observaciones', type: 'textarea', label: 'Observaciones', required: false, options: [] }, { id: 'evidencia', type: 'photo', label: 'Evidencia fotográfica', required: false, options: [] }
      ]),
      common('PR-PARE-001', 'prevencion', 'Tarjeta PARE — detención preventiva', 'Detén la tarea, identifica el peligro, define controles e informa antes de reiniciar.', 'pare', [
        { id: 'actividad', type: 'text', label: 'Actividad detenida', required: true, options: [] }, { id: 'peligro', type: 'textarea', label: 'Peligro o condición detectada', required: true, options: [] }, { id: 'riesgo', type: 'rating', label: 'Nivel de riesgo antes del control', required: true, maxRating: 5, options: [] }, { id: 'accion', type: 'textarea', label: 'Acción inmediata y control definido', required: true, options: [] }, { id: 'aviso', type: 'radio', label: '¿Se informó a la supervisión?', required: true, options: ['Sí', 'No'] }, { id: 'evidencia', type: 'photo', label: 'Evidencia fotográfica', required: false, options: [] }, { id: 'firma', type: 'signature', label: 'Firma de quien detiene', required: true, options: [] }
      ]),
      common('PR-INC-001', 'prevencion', 'Informe de incidente o accidente', 'Registro inicial del evento. La clasificación y los días perdidos se completan posteriormente en Prevención.', 'incidente_accidente', [
        { id: 'tipo', type: 'radio', label: 'Tipo de evento', required: true, options: ['Incidente', 'Accidente'] }, { id: 'fecha_evento', type: 'date', label: 'Fecha del evento', required: true, options: [] }, { id: 'hora_evento', type: 'time', label: 'Hora del evento', required: true, options: [] }, { id: 'persona', type: 'text', label: 'Persona involucrada', required: false, options: [] }, { id: 'descripcion', type: 'textarea', label: 'Descripción inicial del evento', required: true, options: [] }, { id: 'accion_inmediata', type: 'textarea', label: 'Acciones inmediatas ejecutadas', required: true, options: [] }, { id: 'evidencia', type: 'photo', label: 'Evidencia fotográfica', required: false, options: [] }, { id: 'firma', type: 'signature', label: 'Firma del informante', required: true, options: [] }
      ])
    ];
    const incidentTemplate = templates.find(template => template.titulo === 'Informe de incidente o accidente');
    const existingIncident = formularios.find(form => form.titulo === incidentTemplate.titulo);
    if (existingIncident) {
      const refreshed = { ...existingIncident, descripcion: incidentTemplate.descripcion, campos: incidentTemplate.campos };
      if (!existingIncident.id) { setErrorMsg('La plantilla no está sincronizada con Supabase. Vuelve a cargar antes de actualizarla.'); return; }
      const { error: updateError } = await supabase.from('prevencion_formularios').update({ descripcion: refreshed.descripcion, campos: refreshed.campos }).eq('id', existingIncident.id);
      if (updateError) { setErrorMsg(`No fue posible actualizar la plantilla: ${updateError.message}`); return; }
    }
    const existingTitles = new Set(formularios.map(form => form.titulo));
    const pending = templates.filter(template => !existingTitles.has(template.titulo));
    if (!pending.length) { setSuccessMsg('Las plantillas operacionales ya están disponibles.'); return; }
    setLoading(true);
    try {
      const { error } = await supabase.from('prevencion_formularios').insert(pending);
      if (error) throw error;
      await fetchFormularios();
      setSuccessMsg(`${pending.length} plantillas operacionales instaladas.`);
    } catch (error) {
      setErrorMsg(`No fue posible instalar las plantillas: ${error.message}`);
    } finally { setLoading(false); setTimeout(() => setSuccessMsg(''), 4000); }
  };

  // Guardar Formulario Dinámico
  const handleSaveForm = async (e) => {
    e.preventDefault();
    if (editingForm ? !canEdit : !canCreate) { setErrorMsg('Tu perfil no está autorizado para guardar este formulario.'); return; }
    if (!formTitle.trim()) {
      setErrorMsg('Ingrese el título del formulario.');
      return;
    }
    if (formFields.some(field => field.source === 'responsibles' && !(field.cargos || []).length)) {
      setErrorMsg('Selecciona al menos un cargo para cada campo Responsable.');
      return;
    }
    if (formFields.some(field => field.source === 'personnel') && !formFields.some(workQuestion)) {
      setErrorMsg('El campo Datos de personal necesita una pregunta de Obra en el formulario, para mostrar solo al personal de esa obra o centro de trabajo.');
      return;
    }

    setLoading(true);
    const token = 'FORM_' + Math.random().toString(36).substring(2, 9).toUpperCase();

    const newForm = {
      titulo: formTitle,
      descripcion: formDesc,
      categoria: formModulo,
      campos: {
        items: formFields,
        control_documental: {
          ...(!Array.isArray(editingForm?.campos) ? editingForm?.campos?.control_documental : {}),
          codigo: formCodigo.trim(),
          revision: formRevision.trim(),
          fecha_revision: formFechaRevision,
          centros_gestion_ids: allWorks ? [] : formCenterIds,
          todas_las_obras: allWorks
        }
      },
      publico_token: editingForm?.publico_token || token,
      creado_por: user?.email || 'admin@obraxis.cl',
      correos_notificacion: formEmails.map(email => email.trim()).filter(Boolean).join(','),
      cargos_obligados: formAllowedCargos.join(','),
      empresa: user?.empresa,
      created_at: new Date().toISOString()
    };

    try {
      const request = editingForm?.id
        ? supabase.from('prevencion_formularios').update(newForm).eq('id', editingForm.id).select()
        : supabase.from('prevencion_formularios').insert([newForm]).select();
      const { error } = await request;
      if (error) throw error;
      setSuccessMsg(editingForm ? 'Formulario actualizado con éxito.' : '¡Formulario creado y asignado con éxito!');
      await fetchFormularios();
    } catch (err) {
      setErrorMsg(`No fue posible guardar el formulario: ${err.message}`);
    } finally {
      setLoading(false);
      setFormTitle('');
      setFormDesc('');
      setFormCodigo('');
      setFormRevision('0');
      setFormFechaRevision(new Date().toISOString().slice(0, 10));
      setFormEmails(['']);
      setFormAllowedCargos([]);
      setFormCenterIds([]);
      setAllWorks(false);
      setEditingForm(null);
      setFormFields([{ id: Date.now(), type: 'text', label: 'Nombre o Título', required: true, options: [] }]);
      setActiveTab('forms_list');
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  };

  // Guardar Capacitación / Charla
  const handleSaveCapacitacion = async (e) => {
    e.preventDefault();
    if (!canCreate) { setErrorMsg('Tu perfil no está autorizado para crear capacitaciones.'); return; }
    if (!capTitle.trim()) {
      setErrorMsg('Ingrese el título de la capacitación.');
      return;
    }

    setLoading(true);
    const token = 'CAP_' + Math.random().toString(36).substring(2, 9).toUpperCase();

    const newCap = {
      titulo: capTitle,
      descripcion: capDesc,
      preguntas: capQuiz,
      publico_token: token,
      creado_por: user?.correo || user?.email || user?.usuario || 'admin@obraxis.cl',
      empresa: user?.empresa || 'Obraxis'
    };

    try {
      const { error } = await supabase.from('prevencion_capacitaciones').insert([newCap]);
      if (error) throw error;
      setSuccessMsg('¡Capacitación registrada y publicada!');
      await fetchCapacitaciones();
    } catch (err) {
      setErrorMsg(`No fue posible guardar la capacitación: ${err.message}`);
    } finally {
      setLoading(false);
      setCapTitle('');
      setCapDesc('');
      setCapQuiz([{ id: Date.now(), pregunta: '¿Comprendió la charla?', opciones: ['Sí', 'No'], correcta: 0 }]);
      setActiveTab('capacitaciones');
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setSuccessMsg('¡Enlace copiado al portapapeles!');
    setTimeout(() => setSuccessMsg(''), 3000);
  };

  const publishLocalForm = async (form) => {
    if (!canSend) { setErrorMsg('Tu perfil no está autorizado para publicar formularios.'); return; }
    setLoading(true);
    try {
      const payload = {
        titulo: form.titulo, descripcion: form.descripcion || '', categoria: form.categoria || form.modulo_asignado || 'general', campos: form.campos,
        publico_token: form.publico_token || form.token_publico || `FORM_${Math.random().toString(36).slice(2, 9).toUpperCase()}`,
        creado_por: form.creado_por || form.creador_email || user?.email || 'admin@obraxis.cl', cargos_obligados: form.cargos_obligados || '', empresa: form.empresa || user?.empresa, created_at: form.created_at || new Date().toISOString()
      };
      const { error } = await supabase.from('prevencion_formularios').insert([payload]);
      if (error) throw error;
      await fetchFormularios();
      setSuccessMsg('Formulario publicado. Ahora su enlace es público.');
    } catch (error) {
      setErrorMsg(`No se pudo publicar el formulario: ${error.message}`);
    } finally { setLoading(false); }
  };

  const deleteForm = async (form) => {
    if (!canDelete) { setErrorMsg('Tu perfil no está autorizado para eliminar formularios.'); return; }
    if (!window.confirm(`¿Eliminar el formulario "${form.titulo}"? Esta acción no elimina las respuestas ya registradas.`)) return;
    setLoading(true);
    try {
      if (form.id) {
        const { error } = await supabase.from('prevencion_formularios').delete().eq('id', form.id);
        if (error) throw error;
      }
      const updated = formularios.filter(item => item !== form && item.id !== form.id);
      setFormularios(updated);
      setSuccessMsg('Formulario eliminado.');
    } catch (error) {
      setErrorMsg(`No se pudo eliminar el formulario: ${error.message}`);
    } finally { setLoading(false); }
  };

  const responseForm = (response) => {
    const form = response.prevencion_formularios || {};
    const storedFields = form.campos;
    const control = storedFields && !Array.isArray(storedFields) ? (storedFields.control_documental || {}) : {};
    const configuredFields = Array.isArray(storedFields) ? storedFields : (storedFields?.items || []);
    // Una respuesta nunca queda "vacía": este respaldo permite leer registros
    // históricos incluso si la relación de Supabase no trae el formulario.
    const fallbackFields = Object.entries(response.respuestas || {}).map(([id, value]) => ({
      id,
      label: id.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase()),
      type: typeof value === 'string' && (value.startsWith('data:image') || value.includes('/storage/v1/object/sign/')) ? 'photo' : 'text'
    }));
    return { ...form, campos: configuredFields.length ? configuredFields : fallbackFields, codigo: control.codigo || form.codigo, revision: control.revision || form.revision, fecha_revision: control.fecha_revision || form.fecha_revision };
  };

  const resolveResponseForm = async (response) => {
    if (!response.respuestas) {
      const {data,error}=await supabase.from('prevencion_respuestas').select('*,prevencion_formularios!inner(titulo,categoria,empresa)').eq('id',response.id).eq('prevencion_formularios.empresa',user.empresa).single();
      if(error)throw error;
      response=data;
    }
    // Fotos y firmas en Storage: URL firmadas sólo para ver y para el PDF.
    response={...response,respuestas:await signFileRefs(supabase,response.respuestas),firma_url:await signFileRefs(supabase,response.firma_url)};
    if (response.respuestas?._mobile && response.respuestas?._qr_formulario) return { ...response, prevencion_formularios: response.respuestas._qr_formulario };
    if (response.prevencion_formularios?.campos) return response;
    if (!response.formulario_id) return response;
    const { data, error } = await supabase.from('prevencion_formularios').select('*').eq('id', response.formulario_id).maybeSingle();
    if (error || !data) return response;
    return { ...response, prevencion_formularios: data };
  };

  const reviewResponse = async (response) => {
    if (!canReview) { setErrorMsg('Tu perfil no está autorizado para revisar respuestas.'); return; }
    setLoading(true);
    try {
      const resolved = await resolveResponseForm(response);
      const form = responseForm(resolved);
      const flattenedAnswers = { ...(resolved.respuestas || {}) };
      const flattenedFields = (form.campos || []).flatMap(field => {
        const groupAnswers = flattenedAnswers[field.id];
        if (field.type !== 'repeater' || !Array.isArray(groupAnswers)) return [field];
        delete flattenedAnswers[field.id];
        return groupAnswers.flatMap((instance, instanceIndex) => Object.entries(instance || {}).map(([subId, value]) => {
          const subField = field.subFields?.find(sub => sub.id === subId) || { label: subId, type: 'text' };
          const displayId = `${field.id}__${instanceIndex}__${subId}`;
          flattenedAnswers[displayId] = value;
          return { ...subField, id: displayId, label: `${field.label} · ${subField.label}` };
        }));
      });
      (flattenedFields || []).filter(field => field.type === 'signature' && !flattenedAnswers[field.id]).forEach(field => { if (resolved.firma_url) flattenedAnswers[field.id] = resolved.firma_url; });
      setViewingResponse({ ...resolved, respuestas: flattenedAnswers, prevencion_formularios: { ...form, campos: flattenedFields } });
    } finally {
      setLoading(false);
    }
  };

  const downloadResponsePdf = async (response) => {
    if (!canDownload) { setErrorMsg('Tu perfil no está autorizado para descargar respuestas.'); return; }
    const resolved = await resolveResponseForm(response);
    const form = responseForm(resolved);
    const { generateFormPdf } = await import('../utils/pdfGenerator');
    const base64 = await generateFormPdf({ form, metadata: { proyecto_nombre: resolved.proyecto_nombre || '', inspector: resolved.inspector || '', registro: resolved.id, fecha: resolved.identidad?.fecha || resolved.respuestas?._qr_identidad?.fecha || resolved.created_at }, answers: resolved.respuestas || {}, mainSignature: resolved.firma_url, companyLogo: companyLogoSrc(companyBranding) });
    const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const link = document.createElement('a'); link.href = url; link.download = `${(form.titulo || 'Formulario').replace(/[^a-zA-Z0-9]/g, '_')}_${new Date(response.created_at || Date.now()).toISOString().slice(0, 10)}.pdf`; link.click(); URL.revokeObjectURL(url);
  };

  const renderResponseAnswer = (field, response) => {
    if (field.type === 'instructions') return <RichText field={field} />;
    if (field.type === 'heading') return null;
    const value = response.respuestas?.[field.id] || (field.type === 'signature' ? response.firma_url : null);
    if (field.type === 'repeater') {
      if (!Array.isArray(value) || !value.length) return <p className="mt-1 text-sm text-slate-500">Sin registros</p>;
      return <div className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200">{value.map((instance, index) => <div key={index} className="space-y-3 p-3">{Object.entries(instance || {}).map(([subId, subValue]) => { const subField = field.subFields?.find(sub => sub.id === subId) || { label: subId, type: 'text' }; return <div key={subId}><p className="text-[10px] font-black uppercase text-slate-500">{subField.label}</p>{(subField.type === 'signature' || subField.type === 'photo') && subValue ? <img src={subValue} alt={subField.label} className={subField.type === 'photo' ? 'mt-1 max-h-64 rounded-lg border border-slate-200' : 'mt-1 max-h-24'} /> : <p className="mt-1 text-sm text-slate-800 whitespace-pre-wrap">{Array.isArray(subValue) ? subValue.join(', ') : (subValue || 'Sin respuesta')}</p>}</div>; })}</div>)}</div>;
    }
    if ((field.type === 'photo' || field.type === 'signature') && value) return <img src={value} alt={field.label} className={field.type === 'photo' ? 'mt-2 max-h-64 rounded-lg border border-slate-200' : 'mt-2 max-h-24'} />;
    if (field.type === 'data_lookup' && value && typeof value === 'object') return <div className="mt-2 grid gap-2 sm:grid-cols-2">{Object.entries(value).filter(([key]) => !key.startsWith('_')).map(([key, itemValue]) => <div key={key} className="rounded-lg bg-slate-50 p-2"><p className="text-[9px] font-black uppercase text-slate-400">{field.sourceColumns?.find(column => column.key === key)?.label || key}</p><p className="mt-1 text-xs font-bold text-slate-700">{String(itemValue || 'Sin información')}</p></div>)}</div>;
    return <p className="mt-1 text-sm text-slate-800 whitespace-pre-wrap">{Array.isArray(value) ? value.join(', ') : (typeof value === 'object' && value ? JSON.stringify(value) : (value || 'Sin respuesta'))}</p>;
  };

  if (permissionsLoading) return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Cargando permisos…</div>;
  if (!canView) return <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center text-sm font-bold text-amber-900">Tu perfil no tiene permiso para ver Formularios y Capacitaciones.</div>;
  const previewFormQr = async (form) => {
    const token = form.publico_token || form.token_publico;
    if (!token) { setErrorMsg('Guarda y publica el formulario para obtener su QR.'); return; }
    setQrLoading(true);
    try {
      const url = `${window.location.origin}/?prevencion_form=${encodeURIComponent(token)}`;
      const QRCode = await import('qrcode');
      const image = await QRCode.toDataURL(url, { width: 900, margin: 4, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } });
      setQrPreview({ image, url, title: form.titulo, filename: `QR-formulario-${form.id}.png` });
    } catch (error) { setErrorMsg(`No se pudo generar el QR: ${error.message}`); }
    finally { setQrLoading(false); }
  };

  const previewFormPdf = async (savedForm) => {
    setPreviewLoading(true);
    try {
      const stored = savedForm?.campos;
      const control = stored && !Array.isArray(stored) ? stored.control_documental || {} : {};
      const fields = savedForm ? (Array.isArray(stored) ? stored : stored?.items || []) : formFields;
      const previewForm = savedForm ? { ...savedForm, ...control, campos: fields } : { titulo: formTitle || 'Formulario', empresa: user.empresa, codigo: formCodigo, revision: formRevision, fecha_revision: formFechaRevision, campos: fields };
      const sample = field => field.type === 'data_lookup' ? Object.fromEntries([field.selectorKey, ...(field.autofillKeys || [])].map(key => [key, `[${field.sourceColumns?.find(c => c.key === key)?.label || key}]`])) : field.type === 'repeater' ? [Object.fromEntries((field.subFields || []).map(child => [child.id, sample(child)]))] : field.type === 'date' ? '2026-10-28' : field.type === 'time' ? '08:30' : field.type === 'checkbox' ? (field.options || []).slice(0, 2) : ['select', 'radio'].includes(field.type) ? field.options?.[0] || '' : field.type === 'rating' ? 3 : ['photo', 'signature'].includes(field.type) ? '' : '[Respuesta de ejemplo]';
      const { generateFormPdf } = await import('../utils/pdfGenerator');
      const base64 = await generateFormPdf({ form: previewForm, metadata: { inspector: 'VISTA PREVIA · Datos de ejemplo', proyecto_nombre: '[Obra seleccionada]' }, answers: Object.fromEntries(fields.map(field => [field.id, sample(field)])), companyLogo: companyLogoSrc(companyBranding) });
      setPdfPreview(URL.createObjectURL(new Blob([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], { type: 'application/pdf' })));
    } catch (error) { setErrorMsg(`No se pudo generar la vista previa: ${error.message}`); }
    finally { setPreviewLoading(false); }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-4 sm:p-6 font-sans">
      {/* Header Estándar de Obraxis */}
      <ModuleHeader className="mb-6" title="Formularios y Capacitaciones" subtitle="Crea formularios, listas de chequeo y capacitaciones asignables a los módulos de la empresa." Icon={ClipboardCheck} onBack={() => { if (activeTab !== 'menu') { setActiveTab('menu'); setSuccessMsg(''); setErrorMsg(''); } else { onBack(); } }} />

      {/* Alertas Estándar */}
      <CornerNotice success={successMsg} error={errorMsg} onDismissSuccess={() => setSuccessMsg('')} onDismissError={() => setErrorMsg('')} />

      {/* TAB 1: MENU PRINCIPAL DE TARJETAS (ESTILO ESTÁNDAR OBRAXIS) */}
      {activeTab === 'menu' && (
        <>
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mt-6 mb-4">
            SUBMÓDULOS DE FORMULARIOS Y CAPACITACIONES
          </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-in fade-in duration-200">
          
          {/* Card 1: Diseñador */}
          <div 
            onClick={() => setActiveTab('designer')}
            className="group bg-white border border-slate-200 rounded-2xl p-6 shadow-xs hover:shadow-md hover:border-primary hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[180px]"
          >
            <div className="flex items-start justify-between">
              <div className="p-4 bg-primary/10 text-primary rounded-2xl group-hover:bg-primary group-hover:text-white transition-all duration-300">
                <Sparkles className="w-6 h-6" />
              </div>
              <span className="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary uppercase">Crear</span>
            </div>
            <div className="space-y-1 mt-4">
              <h3 className="font-extrabold text-slate-850 text-sm uppercase tracking-wider group-hover:text-primary transition">
                Diseñador de Formularios
              </h3>
              <p className="text-xs text-slate-500 leading-normal">
                Crea encuestas, inspecciones y check-lists personalizados y asígnalos a cualquier módulo.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-extrabold text-primary group-hover:text-primary-hover">
              <span>Crear Nuevo</span>
              <ChevronRight className="w-4 h-4 text-primary group-hover:translate-x-1 transition-transform shrink-0" />
            </div>
          </div>

          {/* Card 2: Mis Formularios */}
          <div 
            onClick={() => setActiveTab('forms_list')}
            className="group bg-white border border-slate-200 rounded-2xl p-6 shadow-xs hover:shadow-md hover:border-blue-600 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[180px]"
          >
            <div className="flex items-start justify-between">
              <div className="p-4 bg-blue-50 text-blue-600 rounded-2xl group-hover:bg-blue-600 group-hover:text-white transition-all duration-300">
                <FileText className="w-6 h-6" />
              </div>
              <span className="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary uppercase">{formularios.length} Activos</span>
            </div>
            <div className="space-y-1 mt-4">
              <h3 className="font-extrabold text-slate-850 text-sm uppercase tracking-wider group-hover:text-blue-600 transition">
                Biblioteca de Formularios
              </h3>
              <p className="text-xs text-slate-500 leading-normal">
                Administra plantillas activas, genera enlaces públicos de llenado y edita sus asignaciones.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-extrabold text-blue-600">
              <span>Ver Listado</span>
              <ChevronRight className="w-4 h-4 text-primary group-hover:translate-x-1 transition-transform shrink-0" />
            </div>
          </div>

          {/* Card 3: Charlas y Capacitaciones */}
          <div 
            onClick={() => setActiveTab('capacitaciones')}
            className="group bg-white border border-slate-200 rounded-2xl p-6 shadow-xs hover:shadow-md hover:border-emerald-600 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[180px]"
          >
            <div className="flex items-start justify-between">
              <div className="p-4 bg-emerald-50 text-emerald-600 rounded-2xl group-hover:bg-emerald-600 group-hover:text-white transition-all duration-300">
                <GraduationCap className="w-6 h-6" />
              </div>
              <span className="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary uppercase">{capacitaciones.length} Charlas</span>
            </div>
            <div className="space-y-1 mt-4">
              <h3 className="font-extrabold text-slate-850 text-sm uppercase tracking-wider group-hover:text-emerald-600 transition">
                Charlas y Capacitaciones
              </h3>
              <p className="text-xs text-slate-500 leading-normal">
                Registra capacitaciones, charlas de 5 minutos, evaluación de conocimientos y control de asistencia.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-extrabold text-emerald-600">
              <span>Gestionar Charlas</span>
              <ChevronRight className="w-4 h-4 text-primary group-hover:translate-x-1 transition-transform shrink-0" />
            </div>
          </div>

          {/* Card 4: Respuestas */}
          <div 
            onClick={() => setActiveTab('respuestas')}
            className="group bg-white border border-slate-200 rounded-2xl p-6 shadow-xs hover:shadow-md hover:border-amber-600 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[180px]"
          >
            <div className="flex items-start justify-between">
              <div className="p-4 bg-amber-50 text-amber-600 rounded-2xl group-hover:bg-amber-600 group-hover:text-white transition-all duration-300">
                <CheckSquare className="w-6 h-6" />
              </div>
              <span className="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary uppercase">{respuestas.length} Envíos</span>
            </div>
            <div className="space-y-1 mt-4">
              <h3 className="font-extrabold text-slate-850 text-sm uppercase tracking-wider group-hover:text-amber-600 transition">
                Registros y Respuestas
              </h3>
              <p className="text-xs text-slate-500 leading-normal">
                Inspecciona y exporta los registros de respuestas completadas por trabajadores y contratistas.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-extrabold text-amber-600">
              <span>Revisar Respuestas</span>
              <ChevronRight className="w-4 h-4 text-primary group-hover:translate-x-1 transition-transform shrink-0" />
            </div>
          </div>
        </div>
        </>
      )}

      {/* TAB 2: DISEÑADOR DE FORMULARIOS */}
      {activeTab === 'designer' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in duration-200 space-y-6">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-850 uppercase tracking-wider">{editingForm ? 'Editar Formulario' : 'Crear Formulario Dinámico'}</h2>
              <p className="text-xs text-slate-500">Configura preguntas y define en qué módulo estará disponible.</p>
            </div>
          </div>

          <form onSubmit={handleSaveForm} className="space-y-6">
            <FormDesignerWorkspace title={formTitle} description={formDesc}
              responses={<FormResponses key={editingForm?.id||'new'} formId={editingForm?.id} company={user.empresa} canReview={canReview} canDownload={canDownload} onReview={reviewResponse} onDownload={async row=>{try{await downloadResponsePdf(row);}catch(error){setErrorMsg('No se pudo descargar la respuesta: '+error.message);}}}/>}
              settings={<>            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="md:col-span-2 space-y-1">
                <label className="block text-[10.5px] font-extrabold uppercase text-slate-600">Título del Formulario *</label>
                <input
                  type="text"
                  placeholder="Ej: Check-list de Entrega de EPP o Inspección de Herramientas"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-primary"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10.5px] font-extrabold uppercase text-slate-600">Asignar a Módulo *</label>
                <select
                  value={formModulo}
                  onChange={(e) => setFormModulo(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-primary"
                >
                  {modulosAsignables.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[10.5px] font-extrabold uppercase text-slate-600">Código documental</label>
                <input type="text" placeholder="Ej: PR-INS-001" value={formCodigo} onChange={(e) => setFormCodigo(e.target.value)} className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-primary" />
              </div>

              <div className="space-y-1">
                <label className="block text-[10.5px] font-extrabold uppercase text-slate-600">Versión</label>
                <input type="text" inputMode="numeric" placeholder="Ej: 1" value={formRevision} onChange={(e) => setFormRevision(e.target.value)} className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-primary" />
              </div>

              <div className="space-y-1">
                <label className="block text-[10.5px] font-extrabold uppercase text-slate-600">Fecha de versión</label>
                <input type="date" value={formFechaRevision} onChange={(e) => setFormFechaRevision(e.target.value)} className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:border-primary" />
              </div>

              <div className="md:col-span-3 space-y-1">
                <label className="block text-[10.5px] font-extrabold uppercase text-slate-600">Correos de difusión del formulario</label>
                <div className="space-y-2">{formEmails.map((email, index) => <div key={index} className="flex gap-2"><input type="email" placeholder="Ej: prevencion@empresa.cl" value={email} onChange={(e) => setFormEmails(values => values.map((value, position) => position === index ? e.target.value : value))} className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-medium text-slate-800 bg-white focus:outline-none focus:border-primary" />{formEmails.length > 1 && <button type="button" onClick={() => setFormEmails(values => values.filter((_, position) => position !== index))} className="rounded-xl px-3 text-xs font-black text-rose-700 hover:bg-rose-50">Quitar</button>}</div>)}</div>
                <button type="button" onClick={() => setFormEmails(values => [...values, ''])} className="mt-2 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2 text-xs font-black text-primary">+ Agregar correo</button>
                <p className="text-xs text-slate-400">Al recibir una respuesta, se enviará el registro y PDF a estos destinatarios.</p>
              </div>

              <div className="md:col-span-3 space-y-1">
                <label className="block text-[10.5px] font-extrabold uppercase text-slate-600">Descripción u Objetivo</label>
                <textarea
                  rows="2"
                  placeholder="Instrucciones para la persona que responderá este formulario..."
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 bg-white focus:outline-none focus:border-primary"
                ></textarea>
              </div>
              <div className="md:col-span-3 space-y-2 rounded-xl border border-slate-200 bg-white p-3">
                <div>
                  <label className="block text-[10.5px] font-extrabold uppercase text-slate-600">Centros de gestión autorizados (opcional)</label>
                  <p className="mt-1 text-xs text-slate-400">No es obligatorio asociar una obra. Las respuestas se guardan en este formulario. Esta selección limita los centros disponibles si agregas campos vinculados.</p>
                </div>
                <label className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs font-bold text-slate-700"><input type="checkbox" checked={allWorks} onChange={e => setAllWorks(e.target.checked)} />Todas las obras, actuales y futuras</label>
                {allWorks ? <p className="text-xs text-slate-500">Incluye automáticamente las obras de esta empresa y sus centros activos, también cuando se creen nuevas obras. No incluye centros independientes sin obra.</p> : availableCenters.length ? <div className="flex flex-wrap gap-2">{availableCenters.map(center => <label key={center.id} className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${formCenterIds.includes(center.id) ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-primary/50'}`}><input type="checkbox" className="sr-only" checked={formCenterIds.includes(center.id)} onChange={() => setFormCenterIds(current => current.includes(center.id) ? current.filter(id => id !== center.id) : [...current, center.id])} />{center.codigo} · {center.nombre}</label>)}</div> : <p className="text-xs text-amber-700">No hay centros disponibles. Puedes guardar el formulario sin asociarlo a una obra.</p>}
              </div>

              <div className="md:col-span-3 space-y-2 rounded-xl border border-slate-200 bg-white p-3">
                <div>
                  <label className="block text-[10.5px] font-extrabold uppercase text-slate-600">Cargos autorizados para responder</label>
                  <p className="mt-1 text-xs text-slate-400">Selecciona uno o más cargos. Sin selección, el formulario estará disponible para todo el personal.</p>
                </div>
                {availableCargos.length ? <div className="flex flex-wrap gap-2">{availableCargos.map(cargo => <label key={cargo} className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${formAllowedCargos.includes(cargo) ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-primary/50'}`}><input type="checkbox" className="sr-only" checked={formAllowedCargos.includes(cargo)} onChange={() => setFormAllowedCargos(current => current.includes(cargo) ? current.filter(item => item !== cargo) : [...current, cargo])} />{cargo}</label>)}</div> : <p className="text-xs text-amber-700">Aún no hay cargos creados en el maestro de personal.</p>}
              </div>
            </div>

</>}
              palette={<>            {/* Barra de herramientas para agregar campos */}
            <div className="space-y-3">
              <label className="block text-xs font-extrabold uppercase text-slate-700">Diseño de Campos y Preguntas</label>
              <p className="text-xs text-slate-500">Las respuestas se guardan en este formulario. La obra solo se registra cuando corresponda.</p>
              <div className="flex flex-wrap gap-2">
                {[['heading','Sección (agrupa las preguntas siguientes)'],['instructions','Título e instrucciones'],['text','Texto corto'],['textarea','Texto largo'],['date','Fecha'],['time','Hora'],['select','Lista desplegable'],['radio','Selección múltiple · una respuesta'],['checkbox','Checkbox · varias respuestas'],['rating','Nivel de valoración'],['photo','Subir imágenes'],['signature','Dibujar firma'],['repeater','Grupo repetible']].map(([type,label]) => <button key={type} type="button" onClick={() => handleAddField(type)} className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer">+ {label}</button>)}
                <button type="button" onClick={() => addLinkedDataField('risk_matrix')} className="rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-black text-rose-800 hover:bg-rose-100">+ Usar matriz de riesgo</button>
                <button type="button" onClick={()=>setFormFields(current=>[...current,...newMatrixRows()])} className="rounded-xl bg-primary/10 px-3.5 py-2 text-xs font-black text-primary">+ Matriz de preguntas y respuestas</button>
                {[['number','Número'],['email','Correo electrónico'],['tel','Teléfono'],['attachments','Adjuntar varias imágenes']].map(([type,label]) => <button key={type} type="button" onClick={() => handleAddField(type)} className="rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700">+ {label}</button>)}
                <button type="button" onClick={() => addLinkedDataField('machinery')} className="rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-black text-primary hover:bg-blue-100">+ Usar datos de maquinaria</button>
                <button type="button" onClick={() => addLinkedDataField('responsibles')} className="rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-black text-primary hover:bg-blue-100">+ Responsable por cargo</button>
                <button type="button" onClick={() => addLinkedDataField('personnel')} className="rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-black text-primary hover:bg-blue-100">+ Datos de personal</button>
                <button type="button" onClick={() => addLinkedDataField('works')} className="rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-black text-primary hover:bg-blue-100">+ Obra y datos de ficha</button>
              </div>
            </div>

</>}
              actions={<>            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button type="button" disabled={previewLoading} onClick={() => previewFormPdf()} className="rounded-xl border border-primary px-4 py-2 text-xs font-bold text-primary">{previewLoading ? 'Generando…' : 'Vista previa PDF'}</button>
              <button
                type="button"
                onClick={() => setActiveTab('menu')}
                className="px-5 py-2.5 rounded-xl text-xs font-extrabold text-slate-600 bg-slate-100 hover:bg-slate-200 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2.5 rounded-xl text-xs font-extrabold text-white bg-primary hover:bg-primary-hover transition cursor-pointer shadow-sm flex items-center gap-2"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>{loading ? 'Guardando...' : editingForm ? 'Guardar cambios' : 'Guardar y Publicar Formulario'}</span>
              </button>
            </div>
          </>}
            >
            {/* Lista de Campos */}
            <p className="text-xs text-slate-500">Arrastra el agarre de cada campo para cambiar el orden, o usa las flechas. Guarda los cambios para aplicarlos al formulario y al PDF.</p>
            <div className="space-y-3">
              <MatrixList fields={formFields} setFields={setFormFields}>{(field, index) => (
                <div key={field.id} data-field-id={field.id}
                  onDragOver={event => { if (draggedField === null) return; event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setDropTarget(field.id); }}
                  onDrop={event => { if (draggedField === null) return; event.preventDefault(); event.stopPropagation(); moveField(draggedField, field.id); }}
                  className={`p-4 rounded-2xl border bg-white shadow-xs space-y-3 relative ${dropTarget === field.id && draggedField !== field.id ? 'border-primary ring-2 ring-primary/20' : 'border-slate-200'} ${draggedField === field.id ? 'opacity-50' : ''}`}>
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2">
                      <button type="button" draggable aria-label={`Arrastrar ${field.label}`} title="Arrastra para ordenar"
                        onDragStart={event => { event.stopPropagation(); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('application/x-obraxis-field', String(field.id)); setDraggedField(field.id); }}
                        onDragEnd={() => { setDraggedField(null); setDropTarget(null); }}
                        className="cursor-grab rounded-xl p-2 text-slate-500 hover:bg-slate-100 active:cursor-grabbing"><GripVertical className="h-4 w-4" /></button>
                      <span className="min-w-0 break-words text-[10px] font-black text-primary uppercase tracking-wider">Campo #{index + 1} · {FIELD_TYPE_LABELS[field.type] || 'Campo personalizado'}</span>
                      <button type="button" aria-label={`Subir ${field.label}`} disabled={index === 0} onClick={() => moveField(field.id, formFields[index - 1]?.id)} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
                      <button type="button" aria-label={`Bajar ${field.label}`} disabled={index === formFields.length - 1} onClick={() => moveField(field.id, formFields[index + 1]?.id)} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
                    </div>
                    {isProtectedField(field) ? <span className="rounded-lg bg-amber-50 px-2 py-1 text-[9px] font-black uppercase text-amber-800">Campo base bloqueado</span> : <button type="button" onClick={() => handleRemoveField(field.id)} className="text-slate-400 hover:text-rose-600 transition cursor-pointer"><Trash2 className="w-4 h-4" /></button>}
                  </div>

                  <DesignerField field={field}>
                  {field.type==='text'&&!isProtectedField(field)&&<label className="block text-xs font-bold text-slate-700">Completar automáticamente<select value={field.autoSource||''} onChange={e=>handleUpdateField(field.id,'autoSource',e.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5"><option value="">Ingreso manual</option><option value="actor.nombre">Automático: quien realiza · Nombre</option><option value="actor.rut">Automático: quien realiza · RUT</option><option value="actor.cargo">Automático: quien realiza · Cargo</option><option value="work.ubicacion">Obra · Dirección / ubicación</option><option value="work.cliente">Obra · Mandante</option><option value="work.administrador">Ficha de obra · Administrador</option><option value="work.oficina_tecnica">Ficha de obra · Oficina técnica</option><option value="work.prevencionista">Ficha de obra · Prevencionista</option></select><span className="mt-1 block font-normal text-slate-500">Quien realiza se identifica por sesión o RUT. La obra se identifica por su QR. No reemplaza firmas ni concede permisos.</span></label>}
                  {['select','radio','checkbox'].includes(field.type) && <NotifiableAnswers options={field.options} selected={field.notifyAnswers} onChange={values=>handleUpdateField(field.id,'notifyAnswers',values)}/>}
                  {field.type === 'heading' ? <>
                    <label className="block text-sm font-bold">Nombre de la sección<input className="mt-1 w-full rounded-xl border border-slate-300 p-3" value={field.label} onChange={e=>handleUpdateField(field.id,'label',e.target.value)}/></label>
                    <p className="text-xs text-slate-500">Agrupa todas las preguntas que vienen debajo, hasta la siguiente sección. En el PDF aparece como franja numerada. Usa las flechas para moverla.</p>
                  </> : field.type === 'instructions' ? <>
                    <label className="block text-sm font-bold">Título<input className="mt-1 w-full rounded-xl border border-slate-300 p-3" value={field.label} onChange={e=>handleUpdateField(field.id,'label',e.target.value)}/></label>
                    <div className="block text-sm font-bold">Texto de instrucciones<div className="mt-1"><RichTextEditor key={field.id} label="Texto de instrucciones" placeholder="Escribe aquí las indicaciones. Puedes separar los párrafos con Enter." value={field.instructionsRich} plainText={field.instructions||''} onChange={(blocks,plain)=>setFormFields(fields=>fields.map(f=>f.id===field.id?{...f,instructions:plain,instructionsRich:blocks}:f))}/></div></div>
                    <p className="text-xs text-slate-500">Solo lectura. No solicita respuesta.</p>
                  </> : (<div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2 space-y-1">
                      <label className="block text-[9.5px] font-bold text-slate-500 uppercase">Etiqueta de la Pregunta</label>
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) => handleUpdateField(field.id, 'label', e.target.value)}
                        readOnly={isProtectedField(field)}
                        className={`w-full border border-slate-200 rounded-xl p-2 text-xs font-bold text-slate-800 ${isProtectedField(field) ? 'bg-slate-50 text-slate-500' : ''}`}
                      />
                    </div>

                    <div className="flex items-center gap-2 pt-4">
                      <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={(e) => handleUpdateField(field.id, 'required', e.target.checked)}
                          disabled={isProtectedField(field)}
                          className="w-4 h-4 text-primary rounded-md"
                        />
                        <span>Obligatorio</span>
                      </label>
                    </div>
                  </div>)}
                  {['select', 'radio', 'checkbox'].includes(field.type) && <div className="space-y-2"><label className="block text-[9.5px] font-bold text-slate-500 uppercase">Alternativas</label>{(field.options || []).map((option, optionIndex) => <div key={optionIndex} className="flex gap-2"><input value={option} onChange={e => handleUpdateOption(field.id, optionIndex, e.target.value)} className="h-9 flex-1 rounded-lg border border-slate-200 px-3 text-xs font-medium"/><button type="button" onClick={() => removeOption(field.id, optionIndex)} className="rounded-xl px-2 text-xs font-black text-rose-700 hover:bg-rose-50">Quitar</button></div>)}<button type="button" onClick={() => addOption(field.id)} className="rounded-xl border border-primary/25 bg-primary/5 px-3 py-2 text-xs font-black text-primary">+ Agregar opción</button></div>}
                  {['radio','checkbox'].includes(field.type) && (
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                      <input type="checkbox" checked={!!field.allowOther} onChange={e => handleUpdateField(field.id, 'allowOther', e.target.checked)} />
                      Permitir «Otro» con respuesta escrita
                    </label>
                  )}
                  {!isProtectedField(field) && formFields.slice(0,index).some(x=>['select','radio','checkbox'].includes(x.type)&&x.options?.length) && <div className="flex flex-wrap gap-2">
                    <label>Mostrar pregunta <select value={field.showWhen?.fieldId ?? ''} onChange={e=>{
                      const parent=formFields.slice(0,index).find(x=>String(x.id)===e.target.value);
                      handleUpdateField(field.id,'showWhen',parent?{fieldId:parent.id,equals:parent.options[0]}:undefined);
                    }}><option value="">Siempre</option>{formFields.slice(0,index).filter(x=>['select','radio','checkbox'].includes(x.type)&&x.options?.length).map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
                    {field.showWhen && <label>Cuando la respuesta sea <select value={field.showWhen.equals} onChange={e=>handleUpdateField(field.id,'showWhen',{...field.showWhen,equals:e.target.value})}>{formFields.find(x=>String(x.id)===String(field.showWhen.fieldId))?.options?.map(o=><option key={o}>{o}</option>)}</select></label>}
                  </div>}
                  {field.type==='attachments' && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={field.includeInPdf!==false} onChange={e=>handleUpdateField(field.id,'includeInPdf',e.target.checked)}/>Incorporar imágenes al PDF</label>}
                  {field.type === 'rating' && <div className="space-y-1"><label className="block text-[9.5px] font-bold text-slate-500 uppercase">Máximo de la escala</label><select value={field.maxRating || 5} onChange={e => handleUpdateField(field.id, 'maxRating', Number(e.target.value))} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-bold"><option value="3">1 a 3</option><option value="5">1 a 5</option><option value="10">1 a 10</option></select></div>}
                  {field.type === 'data_lookup' && (() => {
                    const selectedMatrix = riskMatrices.find(matrix => matrix.id === field.matrixId);
                    const sourceColumns = field.source === 'actor' ? ACTOR_COLUMNS : field.source === 'personnel' ? PERSONNEL_COLUMNS : field.source === 'responsibles' ? RESPONSIBLE_COLUMNS : field.source === 'works' ? WORK_COLUMNS : field.source === 'risk_matrix' ? (selectedMatrix?.columnas || field.sourceColumns || []) : MACHINERY_SOURCE_COLUMNS;
                    const updateSource = source => {
                      const matrix = riskMatrices[0];
                      const nextColumns = source === 'actor' ? ACTOR_COLUMNS : source === 'personnel' ? PERSONNEL_COLUMNS : source === 'responsibles' ? RESPONSIBLE_COLUMNS : source === 'works' ? WORK_COLUMNS : source === 'risk_matrix' ? (matrix?.columnas || []) : MACHINERY_SOURCE_COLUMNS;
                      setFormFields(current => current.map(item => item.id === field.id ? { ...item, source, matrixId: source === 'risk_matrix' ? matrix?.id || '' : undefined, sourceColumns: nextColumns, selectorKey: ['actor', 'works', 'responsibles', 'personnel'].includes(source) ? 'nombre' : source === 'risk_matrix' ? nextColumns[0]?.key || '' : 'equipo', autofillKeys: source === 'actor' ? ['rut','cargo'] : source === 'personnel' ? ['cargo', 'fecha_ingreso_obra'] : source === 'responsibles' ? ['cargo'] : [], cargos: ['responsibles', 'personnel'].includes(source) ? [] : undefined } : item));
                    };
                    const updateMatrix = matrixId => {
                      const matrix = riskMatrices.find(item => item.id === matrixId);
                      setFormFields(current => current.map(item => item.id === field.id ? { ...item, matrixId, sourceColumns: matrix?.columnas || [], selectorKey: matrix?.columnas?.[0]?.key || '', autofillKeys: [] } : item));
                    };
                    return <div className="space-y-3 rounded-xl border border-blue-100 bg-blue-50/50 p-3">
                      <div className="grid gap-3 md:grid-cols-2">
                        <label className="text-[10px] font-black uppercase text-slate-600">Fuente de datos<select value={field.source || 'machinery'} onChange={e => updateSource(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 text-xs"><option value="risk_matrix">Matriz de riesgos</option><option value="machinery">Maquinaria y equipos</option><option value="works">Obra y ficha del proyecto</option><option value="responsibles">Responsables por cargo (RRHH)</option><option value="personnel">Personal de la obra (RRHH)</option><option value="actor">Automático: quien realiza</option></select></label>
                        {field.source === 'risk_matrix' && <label className="text-[10px] font-black uppercase text-slate-600">Matriz<select value={field.matrixId || ''} onChange={e => updateMatrix(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 text-xs"><option value="">Seleccionar matriz</option>{riskMatrices.map(matrix => <option key={matrix.id} value={matrix.id}>{matrix.codigo} · {matrix.nombre} · v{matrix.version}</option>)}</select></label>}
                      </div>
                      <label className="block text-[10px] font-black uppercase text-slate-600">{field.source==='actor'?'Dato principal automático':'Campo que seleccionará el usuario'}<select disabled={['actor', 'works', 'responsibles', 'personnel'].includes(field.source)} value={field.selectorKey || ''} onChange={e => handleUpdateField(field.id, 'selectorKey', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 text-xs">{sourceColumns.map(column => <option key={column.key} value={column.key}>{column.label}</option>)}</select></label>
                      {field.source === 'responsibles' && <div><p className="text-xs font-bold">Cargos de los responsables</p><p className="my-2 text-xs text-slate-500">Selecciona uno o varios cargos de Recursos Humanos. En el enlace público se mostrarán únicamente nombres y cargos de las personas vinculadas a la obra elegida. Esta selección no verifica la identidad de quien responde.</p><div className="flex flex-wrap gap-2">{availableCargos.map(cargo => <label key={cargo} className="flex items-center gap-2 rounded-lg border bg-white p-2 text-xs"><input type="checkbox" checked={(field.cargos || []).includes(cargo)} onChange={event => handleUpdateField(field.id, 'cargos', event.target.checked ? [...(field.cargos || []), cargo] : field.cargos.filter(item => item !== cargo))} />{cargo}</label>)}</div>{!availableCargos.length && <p className="text-xs text-amber-700">No hay cargos registrados en Recursos Humanos.</p>}</div>}
                      {field.source === 'personnel' && <div><p className="text-xs font-bold">Personal de la obra</p><p className="my-2 text-xs text-slate-500">Quien llena el formulario elige a un trabajador vigente de la obra o centro de trabajo del registro, y los datos marcados abajo se completan desde su ficha de Recursos Humanos. Nunca se muestran RUT, remuneraciones, previsión, datos bancarios ni contacto.</p><p className="text-[10px] font-black uppercase text-slate-600">Limitar a ciertos cargos (opcional)</p><div className="mt-2 flex flex-wrap gap-2">{availableCargos.map(cargo => <label key={cargo} className="flex items-center gap-2 rounded-lg border bg-white p-2 text-xs"><input type="checkbox" checked={(field.cargos || []).includes(cargo)} onChange={event => handleUpdateField(field.id, 'cargos', event.target.checked ? [...(field.cargos || []), cargo] : (field.cargos || []).filter(item => item !== cargo))} />{cargo}</label>)}</div>{!(field.cargos || []).length && <p className="mt-2 text-xs text-slate-500">Sin cargos marcados se lista todo el personal de la obra.</p>}</div>}
                      <div><p className="text-[10px] font-black uppercase text-slate-600">Campos que se completarán automáticamente</p><div className="mt-2 flex flex-wrap gap-2">{sourceColumns.filter(column => column.key !== field.selectorKey).map(column => <label key={column.key} className={`cursor-pointer rounded-lg border px-2 py-1 text-xs font-bold ${field.autofillKeys?.includes(column.key) ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-200 bg-white text-slate-600'}`}><input type="checkbox" className="sr-only" checked={field.autofillKeys?.includes(column.key) || false} onChange={() => handleUpdateField(field.id, 'autofillKeys', field.autofillKeys?.includes(column.key) ? field.autofillKeys.filter(key => key !== column.key) : [...(field.autofillKeys || []), column.key])} />{column.label}</label>)}</div></div>
                    </div>;
                  })()}
                  {field.type === 'repeater' && <div className="space-y-2 rounded-xl bg-amber-50 p-3"><p className="text-xs font-semibold text-amber-900">Campos dentro del grupo. Arrastra ⠿ para ordenar:</p><div className="flex flex-wrap gap-2">{[['text','Texto corto'],['date','Fecha'],['time','Hora'],['select','Lista'],['radio','Selección múltiple · una respuesta'],['checkbox','Checkbox · varias respuestas'],['photo','Imagen'],['signature','Firma']].map(([type,label])=><button key={type} type="button" onClick={()=>addRepeaterField(field.id,type)} className="rounded-xl border border-amber-300 bg-white px-2 py-1 text-xs font-black text-amber-900">+ {label}</button>)}</div>{(field.subFields || []).map((sub, subIndex)=><div key={sub.id} draggable onDragStart={event=>event.dataTransfer.setData('text/plain', String(subIndex))} onDragOver={event=>event.preventDefault()} onDrop={event=>{ event.preventDefault(); moveRepeaterField(field.id, Number(event.dataTransfer.getData('text/plain')), subIndex); }} className="cursor-grab rounded-lg bg-white p-3 text-xs active:cursor-grabbing"><div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2"><b className="text-slate-400">⠿</b><b className="text-slate-400">({sub.type})</b></span><button type="button" onClick={()=>removeRepeaterField(field.id,sub.id)} className="text-xs font-black text-rose-700">Quitar</button></div><input value={sub.label} onChange={e=>updateRepeaterSubField(field.id,sub.id,'label',e.target.value)} className="mt-2 h-9 w-full rounded-lg border border-slate-200 px-3 text-xs font-semibold"/>{['select','radio','checkbox'].includes(sub.type) && <div className="mt-2 space-y-1">{(sub.options || []).map((option, index)=><input key={index} value={option} onChange={e=>updateRepeaterOption(field.id,sub.id,index,e.target.value)} className="h-8 w-full rounded-lg border border-slate-200 px-2 text-xs"/>)}<button type="button" onClick={()=>addRepeaterOption(field.id,sub.id)} className="text-xs font-black text-primary">+ Agregar opción</button></div>}</div>)}</div>}
                  </DesignerField>
                </div>
              )}</MatrixList>
            </div>

            </FormDesignerWorkspace>
          </form>
        </div>
      )}

      {/* TAB 3: LISTADO DE FORMULARIOS CREADOS */}
      {activeTab === 'forms_list' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in duration-200 space-y-4">
          <div className="flex justify-between items-center border-b border-slate-100 pb-3">
            <div><h2 className="text-sm font-extrabold text-slate-850 uppercase tracking-wider">Biblioteca de Formularios</h2><p className="mt-1 text-xs text-slate-500">{formularios.length} formularios disponibles para publicar y responder.</p></div>
            <div className="flex flex-wrap justify-end gap-2">
              <button onClick={installOperationalTemplates} disabled={loading} className="px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-bold cursor-pointer hover:bg-emerald-100 transition">Instalar formularios base</button>
              <button
                onClick={() => setActiveTab('designer')}
                className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm hover:bg-primary-hover transition"
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo Formulario</span>
              </button>
            </div>
          </div>

          {formularios.length > 0 && <input value={formSearch} onChange={e => setFormSearch(e.target.value)} placeholder="Buscar por título, módulo o descripción…" className="h-10 w-full max-w-md rounded-xl border border-slate-200 px-3 text-xs font-medium outline-none focus:border-primary" />}

          {formularios.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <FileText className="w-12 h-12 mx-auto mb-2 opacity-40" />
              <p className="text-xs font-bold">No hay formularios registrados.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {formularios.filter(form => `${form.titulo} ${form.descripcion || ''} ${form.categoria || form.modulo_asignado || ''}`.toLowerCase().includes(formSearch.toLowerCase())).map(form => {
                const publicUrl = `${window.location.origin}/?prevencion_form=${form.publico_token || form.token_publico || ''}`;
                const modObj = modulosAsignables.find(m => m.id === (form.categoria || form.modulo_asignado)) || { name: 'General' };

                return (
                  <div key={form.id} className="p-5 rounded-2xl border border-slate-200 bg-white hover:border-primary shadow-xs transition flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[9.5px] font-black uppercase px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                          Módulo: {modObj.name}
                        </span>
                        <span className="text-xs text-slate-400">
                          {new Date(form.created_at || Date.now()).toLocaleDateString('es-CL')}
                        </span>
                      </div>

                      <h4 className="text-xs font-extrabold text-slate-850 uppercase leading-snug">{form.titulo}</h4>
                      {(form.campos?.control_documental?.codigo || form.campos?.control_documental?.revision) && <p className="mt-1 text-xs font-bold text-slate-400">{form.campos.control_documental.codigo || 'Sin código'} · Versión {form.campos.control_documental.revision || '0'}</p>}
                      {form.descripcion && <p className="text-xs text-slate-500 line-clamp-2 mt-1">{form.descripcion}</p>}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2"><button disabled={previewLoading} onClick={() => previewFormPdf(form)} className="rounded-xl border border-primary px-3 py-2 text-xs font-bold text-primary">Vista previa PDF</button>{form.publico_token && <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold">Abrir enlace público</a>}
                      {(form.publico_token || form.token_publico) && <button type="button" onClick={() => previewFormQr(form)} disabled={qrLoading} className="rounded-xl border border-primary bg-primary/5 px-3 py-2 text-xs font-bold text-primary disabled:opacity-50">{qrLoading ? 'Generando QR…' : 'Ver / descargar QR'}</button>}
                      {!form.id && <button onClick={() => publishLocalForm(form)} disabled={loading} className="py-2 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700">Publicar</button>}
                      <button
                        onClick={() => (form.publico_token || form.token_publico) ? copyToClipboard(publicUrl) : setErrorMsg('Primero publica este formulario para generar un enlace público.')}
                        className="flex-1 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border border-slate-200"
                      >
                        <Share2 className="w-3.5 h-3.5 text-primary" />
                        <span>Copiar Enlace</span>
                      </button>
                      <button onClick={() => openFormEditor(form)} className="py-2 px-3 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50">Editar</button>
                      <button onClick={() => deleteForm(form)} disabled={loading} className="py-2 px-3 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50">Eliminar</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: CAPACITACIONES Y CHARLAS */}
      {activeTab === 'capacitaciones' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in duration-200 space-y-6">
          <div className="flex justify-between items-center border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-850 uppercase tracking-wider">Gestor de Charlas y Capacitaciones</h2>
              <p className="text-xs text-slate-500">Publica charlas de seguridad, material interactivo y cuestionarios de conocimiento.</p>
            </div>
          </div>

          <form onSubmit={handleSaveCapacitacion} className="space-y-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <h3 className="text-xs font-black text-slate-800 uppercase">Registrar Nueva Capacitación</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2 space-y-1">
                <label className="block text-[9.5px] font-bold uppercase text-slate-600">Título de la Charla / Curso *</label>
                <input
                  type="text"
                  placeholder="Ej: Charla de Uso Correcto de EPP e Higiene Industrial"
                  value={capTitle}
                  onChange={(e) => setCapTitle(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 bg-white focus:outline-none focus:border-primary"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[9.5px] font-bold uppercase text-slate-600">Tipo de Contenido</label>
                <select
                  value={capTipo}
                  onChange={(e) => setCapTipo(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 bg-white focus:outline-none focus:border-primary"
                >
                  <option value="Charla 5 Minutos">Charla 5 Minutos</option>
                  <option value="Capacitación Teórica">Capacitación Teórica</option>
                  <option value="Inducción General">Inducción General</option>
                </select>
              </div>

              <div className="md:col-span-3 space-y-1">
                <label className="block text-[9.5px] font-bold uppercase text-slate-600">Descripción o Resumen</label>
                <textarea
                  rows="2"
                  placeholder="Resumen de los temas abordados..."
                  value={capDesc}
                  onChange={(e) => setCapDesc(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 bg-white focus:outline-none focus:border-primary"
                ></textarea>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-hover transition cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <GraduationCap className="w-4 h-4" />
                <span>{loading ? 'Guardando...' : 'Publicar Capacitación'}</span>
              </button>
            </div>
          </form>

          {/* Listado de Capacitaciones */}
          <div className="space-y-3">
            <h3 className="text-xs font-extrabold text-slate-850 uppercase">Capacitaciones Publicadas ({capacitaciones.length})</h3>
            
            {capacitaciones.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No hay capacitaciones registradas.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {capacitaciones.map(cap => (
                  <div key={cap.id} className="p-5 rounded-2xl border border-slate-200 bg-white space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9.5px] font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 uppercase">
                        {cap.tipo || 'Charla'}
                      </span>
                      <span className="text-xs text-slate-400">{new Date(cap.created_at || Date.now()).toLocaleDateString('es-CL')}</span>
                    </div>
                    <h4 className="text-xs font-black text-slate-850 uppercase">{cap.titulo}</h4>
                    {cap.descripcion && <p className="text-xs text-slate-500 line-clamp-2">{cap.descripcion}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: RESPUESTAS REGISTRADAS */}
      {activeTab === 'respuestas' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in duration-200 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-extrabold text-slate-850 uppercase tracking-wider">Registros de Respuestas Recibidas</h2>
            <p className="text-xs text-slate-500">Historial completo de formularios completados por personal o subcontratistas.</p>
          </div>

          {respuestas.length > 0 && <input value={responseSearch} onChange={e => setResponseSearch(e.target.value)} placeholder="Buscar formulario, persona o RUT…" className="h-10 w-full max-w-md rounded-xl border border-slate-200 px-3 text-xs font-medium outline-none focus:border-primary" />}

          {respuestas.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <CheckSquare className="w-12 h-12 mx-auto mb-2 opacity-40" />
              <p className="text-xs font-bold">Aún no se registran respuestas en los formularios.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {respuestas.filter(resp => `${resp.prevencion_formularios?.titulo || resp.formulario_titulo || ''} ${resp.inspector || resp.usuario_nombre || ''} ${resp.proyecto_nombre || resp.usuario_rut || ''}`.toLowerCase().includes(responseSearch.toLowerCase())).map(resp => (
                <div key={resp.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold text-slate-850 uppercase">{resp.prevencion_formularios?.titulo || resp.formulario_titulo || 'Formulario'}</h4>
                    <p className="text-xs text-slate-500">Respondido por: {resp.inspector || resp.usuario_nombre || 'Anónimo'} · Obra: {resp.proyecto_nombre || 'Sin obra informada'}</p>
                  </div>
                  <div className="flex items-center gap-2"><span className="text-xs text-slate-400">{new Date(resp.created_at || Date.now()).toLocaleDateString('es-CL')}</span><button onClick={() => reviewResponse(resp)} className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-black text-slate-700 hover:bg-slate-50"><Eye className="mr-1 inline h-3.5 w-3.5" />Revisar</button><button onClick={() => downloadResponsePdf(resp)} className="rounded-xl bg-primary px-2.5 py-1.5 text-xs font-black text-white hover:bg-primary-hover"><Download className="mr-1 inline h-3.5 w-3.5" />PDF</button></div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {qrPreview && <div role="dialog" aria-modal="true" aria-label="Código QR del formulario" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onKeyDown={event => { if (event.key === 'Escape') setQrPreview(null); }}><div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"><div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">Código QR del formulario</h3><p className="mt-1 text-sm text-slate-600">{qrPreview.title}</p></div><button autoFocus type="button" onClick={() => setQrPreview(null)} className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold">Cerrar</button></div><img src={qrPreview.image} alt={`QR para abrir ${qrPreview.title}`} className="mx-auto my-4 aspect-square w-full max-w-xs" /><p className="mb-4 text-xs text-slate-500">Escanea con la cámara para abrir el formulario público. No requiere iniciar sesión.</p><div className="flex flex-wrap gap-2"><a href={qrPreview.image} download={qrPreview.filename} className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white">Descargar QR (PNG)</a><a href={qrPreview.url} target="_blank" rel="noopener noreferrer" className="rounded-xl border px-4 py-2 text-sm font-bold">Abrir formulario</a><button type="button" onClick={() => copyToClipboard(qrPreview.url)} className="rounded-xl border px-4 py-2 text-sm font-bold">Copiar enlace</button></div></div></div>}
      {pdfPreview && <div role="dialog" aria-modal="true" aria-label="Vista previa PDF" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"><div className="flex h-[90vh] w-full max-w-5xl flex-col rounded-2xl bg-white p-4"><div className="mb-3 flex items-center justify-between gap-3"><div><h3 className="font-bold">Vista previa PDF</h3><p className="text-xs text-slate-500">Datos de ejemplo. No se guarda ni envía una respuesta.</p></div><button type="button" onClick={() => setPdfPreview('')} className="rounded-xl bg-slate-100 px-4 py-2 font-bold">Cerrar</button></div><iframe title="Vista previa del formulario PDF" src={pdfPreview} className="min-h-0 flex-1 rounded-xl border" /><a href={pdfPreview} target="_blank" rel="noopener noreferrer" className="mt-2 text-sm underline">Abrir PDF en otra pestaña</a></div></div>}
      {viewingResponse && (() => { const form = responseForm(viewingResponse); return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-xl"><div className="mb-5 flex items-start justify-between gap-4 border-b border-slate-100 pb-4"><div><h3 className="text-sm font-black uppercase text-slate-850">{form.titulo || 'Formulario'}</h3><p className="mt-1 text-xs text-slate-500">{viewingResponse.inspector || 'Anónimo'} · {viewingResponse.proyecto_nombre || 'Sin centro'} · {new Date(viewingResponse.created_at || Date.now()).toLocaleString('es-CL')}</p></div><button onClick={() => setViewingResponse(null)} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-700">Cerrar</button></div><div className="space-y-4">{(form.campos || []).map(field => field.type === 'heading' ? <h4 key={field.id} className="border-b border-slate-200 pb-2 pt-2 text-sm font-black uppercase text-slate-800">{field.label}</h4> : <div key={field.id} className="rounded-xl border border-slate-200 p-3"><p className="text-[10px] font-black uppercase text-slate-500">{field.label}</p>{renderResponseAnswer(field, viewingResponse)}</div>)}</div></div></div>; })()}
    </div>
  );
}
