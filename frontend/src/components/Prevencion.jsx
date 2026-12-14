import React, { useState, useEffect, useRef } from 'react';
import { useHistoryState } from '../utils/moduleHistory';
import { supabase } from '../supabaseClient';
import ModuleHeader from './ModuleHeader';
import CornerNotice from './CornerNotice';
import { isSuccessNotice } from '../utils/noticeTone';
import ImpactManual from './ImpactManual';
import { sendSystemEmail } from '../utils/emailService';
import {filterLegacyRoleEmails} from '../utils/roleNotificationEmails';
import useUserPermissions from '../utils/useUserPermissions';
import { can } from '../utils/permissionsCatalog';
import {navigationSubmenuEnabled} from '../utils/roleNavigation';
import { BRANDING_COLUMNS, companyLogoSrc, withLegacyLogo } from '../utils/companyLogo';
import { storeDataUrlsDeep, removeUploaded, uploadFile, openStoredFile, parseFileRef, fileMime } from '../utils/storedFiles';
import {loadPreventionHistory, loadPreventionDetail, preventionLoads, preventionLoadError} from '../utils/preventionLoading';
import { 
  ShieldAlert, Plus, Save, Trash2, FileText, CheckCircle2,
  ChevronUp, ChevronDown, GripVertical, 
  Share2, Copy, Eye, Edit, ChevronLeft, ChevronRight, Search, QrCode, AlertTriangle, 
  Type, AlignLeft, Hash, Calendar, CheckSquare, Radio, ToggleLeft, 
  PenTool, Camera, Sparkles, Send, Check, Download, Layers, Layers3,
  Award, BookOpen, GraduationCap, Video, FileSpreadsheet, Loader2
} from 'lucide-react';

const PreventionStatistics = React.lazy(() => import('./OperationalStatistics').then(module => ({ default: module.PreventionStatistics })));
const RiskMatrixManager = React.lazy(() => import('./RiskMatrixManager'));

export default function Prevencion({ user, onBack, companyBranding }) {
  const { permissions, loading: permissionsLoading } = useUserPermissions(user);
  const canView = can(user, permissions, 'prevencion.registros.ver');
  const canCreate = can(user, permissions, 'prevencion.registros.crear');
  const canEdit = can(user, permissions, 'prevencion.registros.editar');
  const canDelete = can(user, permissions, 'prevencion.registros.eliminar');
  const canConfigure = can(user, permissions, 'prevencion.registros.configurar');
  // Apartado activo: '' (Menú), 'builder' (Creador), 'mis_formularios', 'completar', 'respuestas', 'capacitaciones', 'evaluaciones'
  const [activeSection, setActiveSection] = useHistoryState('prevencion', 'seccion', '');

  const isSubmenuEnabled = (submenuId) => {
    return navigationSubmenuEnabled(user,companyBranding,submenuId);
  };

  // Lista de Formularios Guardados (Plantillas)
  const [formularios, setFormularios] = useState([]);
  const [, setLoadingForms] = useState(true);

  // Lista de Respuestas Enviadas
  const [respuestas, setRespuestas] = useState([]);
  const [loadingRespuestas, setLoadingRespuestas] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [statisticsResponses, setStatisticsResponses] = useState(null);
  const [openingResponse, setOpeningResponse] = useState(null);
  const historyRequest = useRef(0);
  const detailRequest = useRef(0);

  // ESTADO DEL CREADOR DE FORMULARIOS
  const [builderTab, setBuilderTab] = useState('edit'); // 'edit' o 'preview'
  const [editingFormId, setEditingFormId] = useState(null);
  const [formMeta, setFormMeta] = useState({
    titulo: '',
    descripcion: '',
    categoria: 'Inspección EPP',
    correos_notificacion: '',
    codigo: '',
    revision: '',
    fecha_revision: '',
    cargos_obligados: ''
  });
  const [formFields, setFormFields] = useState([]);
  const [draggedIndex, setDraggedIndex] = useState(null);
  const [savingForm, setSavingForm] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState('');

  // ESTADOS DE PROCEDIMIENTOS DE TRABAJO SEGURO (PTS)
  const [procedimientosList, setProcedimientosList] = useState([]);
  const [showPtsModal, setShowPtsModal] = useState(false);
  const [ptsSource, setPtsSource] = useState(null);
  const [ptsBusy, setPtsBusy] = useState(false);
  const [ptsHistory, setPtsHistory] = useState({});
  function openPts(source = null, mode = 'create') {
    if (mode === 'create' ? !canCreate : !canEdit) return;
    setPtsSource(source);
    setNewPtsForm({
      codigo: source?.codigo ?? 'PTS-OBR-' + String(procedimientosList.length + 1).padStart(3, '0'),
      nombre: source?.nombre ?? '', area: source?.area ?? 'Construcción',
      obra_nombre: source?.obra_nombre ?? 'Sin Asignar (Biblioteca Corporativa)',
      version: mode === 'revision' ? source.version.replace(/\d+$/, n => String(Number(n)+1).padStart(n.length,'0')) : source?.version ?? 'v1.0',
      archivo_nombre: '', archivo_base64: '', archivo_tamano: ''
    });
    setShowPtsModal(mode);
  }
  // El archivo de una versión anterior se descarga solo al pedirlo: el historial lista nombres, no documentos.
  async function downloadPtsVersion(version) {
    const {data,error} = await supabase.from('pts_versiones').select('archivo_base64').eq('id',version.id).single();
    if (error || !data?.archivo_base64) return notify('No se pudo descargar esa versión.');
    await openStoredFile(supabase, data.archivo_base64, version.archivo_nombre || `PTS-${version.version}`).catch(() => notify('No se pudo descargar esa versión.'));
  }
  const [newPtsForm, setNewPtsForm] = useState({
    codigo: 'PTS-OBR-001',
    nombre: '',
    area: 'Construcción',
    version: 'v1.0',
    obra_nombre: 'Sin Asignar (Biblioteca Corporativa)',
    archivo_nombre: '',
    archivo_base64: '',
    archivo_tamano: ''
  });
  useEffect(() => {
    if (permissionsLoading || !canView || activeSection !== 'procedimientos') return;
    let active = true;
    const loadProcedimientos = async () => {
      const { data, error } = await supabase
        .from('prevencion_procedimientos')
        .select('*')
        .eq('empresa', user?.empresa || 'Obraxis')
        .order('codigo');
      if (!active) return;
      if (error) {
        console.error('No fue posible cargar los procedimientos:', error);
        setProcedimientosList([]);
        return;
      }
      setProcedimientosList(data || []);
    };
    loadProcedimientos();
    return () => { active = false; };
  }, [user?.empresa, user?.id, permissionsLoading, canView, activeSection]);

  const [obrasList, setObrasList] = useState([]);
  const [formCompanyBranding, setFormCompanyBranding] = useState(null);

  // ESTADO DE LLENADO DE FORMULARIO (COMPLETAR EN TERRENO)
  const [selectedFormToFill, setSelectedFormToFill] = useState(null);
  const [fillAnswers, setFillAnswers] = useState({});
  const [fillMetadata, setFillMetadata] = useState({
    proyecto_nombre: '',
    inspector: user ? `${user.nombre || ''} ${user.apellido || ''}`.trim() : ''
  });
  const [submittingFill, setSubmittingFill] = useState(false);

  // FIRMAS DINÁMICAS (Canvas refs)
  const mainCanvasRef = useRef(null);
  const repeaterCanvasRefs = useRef({});
  const [isDrawing, setIsDrawing] = useState(false);
  const [mainSignatureDataUrl, setMainSignatureDataUrl] = useState('');
  const [repeaterSignatures, setRepeaterSignatures] = useState({});

  // MODALES Y MENSAJES
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareFormItem, setShareFormItem] = useState(null);

  // --- SUBMÓDULO CAPACITACIONES & EVALUACIONES ---
  const [capacitaciones, setCapacitaciones] = useState([]);
  const [, setLoadingCapacitaciones] = useState(false);
  const [intentosEvaluaciones, setIntentosEvaluaciones] = useState([]);
  const [, setLoadingIntentos] = useState(false);

  // Formulario Capacitación (Crear / Editar)
  const [showCapModal, setShowCapModal] = useState(false);
  const [capId, setCapId] = useState(null);
  const [capTitulo, setCapTitulo] = useState('');
  const [capDescripcion, setCapDescripcion] = useState('');
  const [capVideoUrl, setCapVideoUrl] = useState('');
  const [capContenidoTexto, setCapContenidoTexto] = useState('');

  // Configuración de Cuestionario (Evaluación)
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [selectedCapForQuiz, setSelectedCapForQuiz] = useState(null);
  const [quizQuestions, setQuizQuestions] = useState([]); // [{"pregunta": "", "tipo": "multiple", "opciones": ["", ""], "correct_idx": 0, "puntos": 10}]

  // Compartir Capacitación
  const [showShareCapModal, setShowShareCapModal] = useState(false);
  const [shareCapItem, setShareCapItem] = useState(null);

  // Ver Detalle de Cuestionario de un Trabajador
  const [selectedIntentoDetail, setSelectedIntentoDetail] = useState(null);
  const [selectedResponseDetail, setSelectedResponseDetail] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const notify = (message) => { const ok = isSuccessNotice(message); setSuccessMsg(ok ? String(message) : ''); setErrorMsg(ok ? '' : String(message ?? '')); };

  // --- SUBMÓDULO CUMPLIMIENTO DE SEGURIDAD Y PREVENCIÓN ---
  const [personalMaestro, setPersonalMaestro] = useState([]);
  const [usuariosCumplimiento, setUsuariosCumplimiento] = useState([]);
  const [asignacionesCumplimiento, setAsignacionesCumplimiento] = useState([]);
  const [, setLoadingAsignaciones] = useState(false);
  const [registrosCumplimientoLog, setRegistrosCumplimientoLog] = useState([]);
  const [cumplimientoSubTab, setCumplimientoSubTab] = useState('seguimiento');
  const [statsWorkerFilter, setStatsWorkerFilter] = useState('all');
  const [scheduledReportEmails, setScheduledReportEmails] = useState('');
  const [isScheduledActive, setIsScheduledActive] = useState(false);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  
  // Formulario Asignación
  const [asigTrabajadorRut, setAsigTrabajadorRut] = useState('');
  const [asigTrabajadorNombre, setAsigTrabajadorNombre] = useState('');
  const [asigUsuarioId, setAsigUsuarioId] = useState('');
  const [asigRegistroNombre, setAsigRegistroNombre] = useState('');
  const [asigFormularioId, setAsigFormularioId] = useState('');
  const [asigFrecuencia, setAsigFrecuencia] = useState('Diario');
  const [, setAsigFormType] = useState('');
  const [asigHoraLimite, setAsigHoraLimite] = useState('17:00');
  const [asigDiaSemana, setAsigDiaSemana] = useState('4');
  const [asigDiaMes, setAsigDiaMes] = useState('20');
  const [asigNotificar, setAsigNotificar] = useState(true);

  // Registrar Cumplimiento (Log)
  const [showLogModal, setShowLogModal] = useState(false);
  const [selectedAsigForLog, setSelectedAsigForLog] = useState(null);
  const [logFecha, setLogFecha] = useState(new Date().toISOString().split('T')[0]);
  const [logEstado, setLogEstado] = useState('Cumple');
  const [logObservaciones, setLogObservaciones] = useState('');

  // Historial de una asignación
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [selectedAsigForHistory, setSelectedAsigForHistory] = useState(null);

  // Estados nuevos para la vista de Calendario y búsqueda por persona
  const [complianceSearch, setComplianceSearch] = useState('');
  const [currentWeekStart, setCurrentWeekStart] = useState(() => {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));
    monday.setHours(0, 0, 0, 0);
    return monday;
  });

  // Elementos disponibles para añadir en el Creador de Formularios
  const availableElements = [
    { type: 'text', label: 'Texto Corto', icon: <Type className="w-4 h-4 text-blue-600" />, defaultLabel: 'Nombre o Respuesta Corta' },
    { type: 'textarea', label: 'Texto Largo / Observaciones', icon: <AlignLeft className="w-4 h-4 text-indigo-600" />, defaultLabel: 'Observaciones o Descripción' },
    { type: 'number', label: 'Número / Medición', icon: <Hash className="w-4 h-4 text-emerald-600" />, defaultLabel: 'Cantidad o Medición' },
    { type: 'date', label: 'Fecha / Hora', icon: <Calendar className="w-4 h-4 text-amber-600" />, defaultLabel: 'Fecha de Inspección' },
    { type: 'status_switch', label: 'Cumple / No Cumple / N/A', icon: <ToggleLeft className="w-4 h-4 text-teal-600" />, defaultLabel: 'Estado de Cumplimiento' },
    { type: 'radio', label: 'Selección Única', icon: <Radio className="w-4 h-4 text-purple-600" />, defaultLabel: 'Seleccione una opción', options: ['Opción 1', 'Opción 2'] },
    { type: 'checkbox', label: 'Selección Múltiple', icon: <CheckSquare className="w-4 h-4 text-rose-600" />, defaultLabel: 'Verificación de Elementos', options: ['Elemento A', 'Elemento B', 'Elemento C'] },
    { type: 'signature', label: 'Firma Digital', icon: <PenTool className="w-4 h-4 text-slate-700" />, defaultLabel: 'Firma del Trabajador' },
    { type: 'photo', label: 'Captura Evidencia / Foto', icon: <Camera className="w-4 h-4 text-cyan-600" />, defaultLabel: 'Fotografía de Terreno' },
    { 
      type: 'repeater', 
      label: '📦 Bloque Repetible (Grupo +)', 
      icon: <Layers3 className="w-4 h-4 text-amber-600" />, 
      defaultLabel: 'Asistente / Firmante de Charla',
      buttonText: '+ Agregar Otro Integrante',
      subFields: [
        { id: 'sub_name_' + Date.now(), type: 'text', label: 'Nombre del Trabajador', required: true },
        { id: 'sub_rut_' + Date.now(), type: 'text', label: 'RUT / DNI', required: false },
        { id: 'sub_eval_' + Date.now(), type: 'status_switch', label: '¿Entendió Instrucciones?', required: true },
        { id: 'sub_sig_' + Date.now(), type: 'signature', label: 'Firma Digital', required: true }
      ]
    }
  ];

  const initializePrevention = React.useEffectEvent(() => {
    const loaders = {history:fetchRespuestas, forms:fetchFormularios, training:fetchCapacitaciones,
      attempts:fetchIntentosEvaluaciones, people:fetchPersonalMaestro, users:fetchUsuariosCumplimiento,
      assignments:fetchAsignacionesCumplimiento, complianceLog:fetchRegistrosCumplimientoLog,
      works:fetchObrasList, schedule:fetchScheduledReportConfig};
    preventionLoads(activeSection, {ready:!permissionsLoading && Boolean(user?.empresa), canView,
      canCreate, canConfigure, compliance:isSubmenuEnabled('prevencion_cumplimiento')})
      .forEach(key => loaders[key]());
  });
  useEffect(() => {
    setOpeningResponse(null);
    initializePrevention();
    return () => { historyRequest.current++; detailRequest.current++; };
  }, [user?.empresa, user?.id, permissionsLoading, canView, canCreate, canConfigure, activeSection]);
  useEffect(() => {
    setRespuestas([]);
    setSelectedResponseDetail(null);
    setOpeningResponse(null);
  }, [user?.id, user?.empresa]);
  // Statistics need answer values, but must not make every history visit download media.
  useEffect(() => {
    if (permissionsLoading || !canView || activeSection !== 'estadisticas') return;
    let active = true;
    setStatisticsResponses(null);
    const load = async () => {
      try {
        const rows = await loadPreventionHistory(supabase, user?.empresa);
        const compact = [];
        const findings = value => value && typeof value === 'object'
          ? Object.values(value).flatMap(findings)
          : ['no cumple','rechazado','rechazada','deficiente'].includes(String(value || '').trim().toLowerCase()) ? [value] : [];
        for (const row of rows) {
          if (!active) return;
          const detail = await loadPreventionDetail(supabase, row.id, user?.empresa);
          compact.push({...row, respuestas:{tipo:detail.respuestas?.tipo, hallazgos:findings(detail.respuestas)}});
        }
        if (active) setStatisticsResponses(compact);
      } catch (err) { if (active) setErrorMsg(preventionLoadError(err)); }
    };
    load();
    return () => {active = false;};
  }, [activeSection, user?.id, user?.empresa, permissionsLoading, canView]);

  const fetchObrasList = async () => {
    try {
      const { data, error } = await supabase
        .from('obras')
        .select('nombre')
        .order('nombre');
      if (error) throw error;
      setObrasList(data || []);
    } catch (err) {
      console.error('Error al cargar lista de obras:', err.message);
    }
  };

  const fetchFormCompanyBranding = async (empresaName) => {
    if (!empresaName) {
      setFormCompanyBranding(null);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('config_empresa')
        .select(BRANDING_COLUMNS)
        .eq('empresa', empresaName)
        .maybeSingle();
      if (error) throw error;
      setFormCompanyBranding(await withLegacyLogo(supabase, empresaName, data) || null);
    } catch (err) {
      console.error('Error al cargar branding de la empresa:', err.message);
      setFormCompanyBranding(null);
    }
  };

  const fetchFormularios = async () => {
    setLoadingForms(true);
    try {
      let query = supabase
        .from('prevencion_formularios')
        .select('*')
        .order('created_at', { ascending: false });
      if (user?.empresa) query = query.eq('empresa', user.empresa);
      const { data, error } = await query;
      if (error) throw error;
      setFormularios(data || []);
    } catch (err) {
      console.error('Error al cargar formularios:', err?.message || 'Error desconocido');
    } finally {
      setLoadingForms(false);
    }
  };

  const fetchRespuestas = async () => {
    const request = ++historyRequest.current;
    setLoadingRespuestas(true);
    setHistoryError('');
    try {
      const data = await loadPreventionHistory(supabase, user?.empresa);
      if (request !== historyRequest.current) return;
      setRespuestas(data || []);
    } catch (err) {
      if (request !== historyRequest.current) return;
      setHistoryError(preventionLoadError(err));
      console.error('Error al cargar respuestas:', err?.message || 'Error desconocido');
    } finally {
      if (request === historyRequest.current) setLoadingRespuestas(false);
    }
  };

  const openResponseDetail = async (row) => {
    const request = ++detailRequest.current;
    setOpeningResponse(row.id);
    setErrorMsg('');
    try {
      const detail = await loadPreventionDetail(supabase, row.id, user?.empresa);
      if (request === detailRequest.current) setSelectedResponseDetail(detail);
    } catch (err) {
      if (request === detailRequest.current) setErrorMsg(preventionLoadError(err));
    } finally {
      if (request === detailRequest.current) setOpeningResponse(null);
    }
  };

  const handleDeleteRespuesta = async (respId) => {
    if (!canDelete) { setErrorMsg('Tu perfil no está autorizado para eliminar registros.'); return; }
    if (!window.confirm('¿Está seguro de que desea eliminar este registro de inspección? Esta acción no se puede deshacer.')) {
      return;
    }
    try {
      const { error } = await supabase
        .from('prevencion_respuestas')
        .delete()
        .eq('id', respId);
      if (error) throw error;
      setRespuestas(prev => prev.filter(r => r.id !== respId));
      if (selectedResponseDetail && selectedResponseDetail.id === respId) {
        setSelectedResponseDetail(null);
      }
      setSuccessMsg('Registro de inspección eliminado con éxito');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      notify('Error al eliminar inspección: ' + err.message);
    }
  };

  const handleClearAllRespuestas = async () => {
    if (!canDelete) { setErrorMsg('Tu perfil no está autorizado para eliminar registros.'); return; }
    if (!window.confirm('⚠️ ¿ATENCIÓN: Está seguro de que desea eliminar TODO el historial de inspecciones? Esta acción borrará permanentemente todos los registros.')) {
      return;
    }
    try {
      const { error } = await supabase
        .from('prevencion_respuestas')
        .delete()
        .gt('id', 0);
      if (error) throw error;
      setRespuestas([]);
      setSelectedResponseDetail(null);
      setSuccessMsg('Se ha vaciado el historial completo de inspecciones');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      notify('Error al vaciar historial: ' + err.message);
    }
  };

  const fetchCapacitaciones = async () => {
    setLoadingCapacitaciones(true);
    try {
      const { data, error } = await supabase
        .from('prevencion_capacitaciones')
        .select('*')
        .eq('empresa', user?.empresa)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setCapacitaciones(data || []);
    } catch (err) {
      console.error('Error al cargar capacitaciones:', err?.message || 'Error desconocido');
    } finally {
      setLoadingCapacitaciones(false);
    }
  };

  const fetchIntentosEvaluaciones = async () => {
    setLoadingIntentos(true);
    try {
      const { data, error } = await supabase
        .from('prevencion_capacitaciones_intentos')
        .select('*, prevencion_capacitaciones(titulo)')
        .eq('empresa', user?.empresa)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setIntentosEvaluaciones(data || []);
    } catch (err) {
      console.error('Error al cargar intentos de evaluación:', err?.message || 'Error desconocido');
    } finally {
      setLoadingIntentos(false);
    }
  };

  const fetchUsuariosCumplimiento = async () => {
    try {
      let query = supabase
        .from('usuarios')
        .select('id, usuario, nombre, correo, cargo, trabajador_rut, empresa, auth_user_id')
        .order('nombre', { ascending: true, nullsFirst: false });
      if (user?.empresa) query = query.eq('empresa', user.empresa);
      const { data, error } = await query;
      if (error) throw error;
      setUsuariosCumplimiento((data || []).filter((item) => item.id && item.usuario));
    } catch (err) {
      console.error('Error al cargar usuarios para cumplimiento:', err?.message || 'Error desconocido');
    }
  };

  const fetchPersonalMaestro = async () => {
    try {
      let query = supabase
        .from('maestro_personal')
        .select('id, nombre, rut, cargo, empresa')
        .order('nombre', { ascending: true });
      if (user?.empresa) query = query.eq('empresa', user.empresa);
      const { data, error } = await query;
      if (error) throw error;
      setPersonalMaestro(data || []);
    } catch (err) {
      console.error('Error al cargar personal maestro:', err?.message || 'Error desconocido');
    }
  };

  const fetchAsignacionesCumplimiento = async () => {
    setLoadingAsignaciones(true);
    try {
      let query = supabase
        .from('prevencion_cumplimiento_asignaciones')
        .select('*')
        .eq('activo', true)
        .order('trabajador_nombre', { ascending: true });
      if (user?.empresa) query = query.eq('empresa', user.empresa);
      const { data, error } = await query;
      if (error) throw error;
      setAsignacionesCumplimiento(data || []);
    } catch (err) {
      console.error('Error al cargar asignaciones de cumplimiento:', err?.message || 'Error desconocido');
    } finally {
      setLoadingAsignaciones(false);
    }
  };

  const fetchRegistrosCumplimientoLog = async () => {
    try {
      let query = supabase
        .from('prevencion_cumplimiento_registros')
        .select('*')
        .order('fecha_cumplimiento', { ascending: false });
      if (user?.empresa) query = query.eq('empresa', user.empresa);
      const { data, error } = await query;
      if (error) throw error;
      setRegistrosCumplimientoLog(data || []);
    } catch (err) {
      console.error('Error al cargar logs de cumplimiento:', err?.message || 'Error desconocido');
    }
  };

  const fetchScheduledReportConfig = async () => {
    try {
      const { data, error } = await supabase
        .from('config_correos')
        .select('*')
        .eq('tipo', 'Informe Mensual Cumplimiento')
        .eq('empresa', user?.empresa)
        .maybeSingle();
      if (error) throw error;
      if (data) {
        setScheduledReportEmails(data.correos || '');
        setIsScheduledActive(data.filtro === 'activo');
      } else {
        setScheduledReportEmails('');
        setIsScheduledActive(false);
      }
    } catch (err) {
      console.error('Error al cargar config de informe mensual:', err.message);
    }
  };

  const handleSaveScheduledConfig = async () => {
    if (!canConfigure) { setErrorMsg('Tu perfil no está autorizado para configurar reportes.'); return; }
    setLoadingSchedule(true);
    try {
      const { data: existing } = await supabase
        .from('config_correos')
        .select('id')
        .eq('tipo', 'Informe Mensual Cumplimiento')
        .eq('empresa', user?.empresa)
        .maybeSingle();

      const payload = {
        tipo: 'Informe Mensual Cumplimiento',
        correos: scheduledReportEmails.trim(),
        filtro: isScheduledActive ? 'activo' : 'inactivo',
        empresa: user?.empresa
      };

      if (existing) {
        const { error } = await supabase
          .from('config_correos')
          .update(payload)
          .eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('config_correos')
          .insert([payload]);
        if (error) throw error;
      }
      notify('Configuración de envío mensual guardada con éxito.');
    } catch (err) {
      console.error('Error al guardar configuración:', err.message);
      notify('Error al guardar: ' + err.message);
    } finally {
      setLoadingSchedule(false);
    }
  };

  const handleDownloadPdfReport = async () => {
    try {
      const { loadPdfEngine } = await import('../services/documentEngines');
      const jsPDF = await loadPdfEngine();
      const doc = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4'
      });

      // Background decoration
      doc.setFillColor(248, 250, 252);
      doc.rect(0, 0, 210, 297, 'F');

      // Title header banner
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 210, 40, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('REPORTE DE CUMPLIMIENTO - PREVENCIÓN', 15, 18);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(200, 200, 200);
      doc.text(`Empresa: ${user?.empresa || 'Obraxis'} | Fecha Generación: ${new Date().toLocaleDateString('es-CL')}`, 15, 25);
      doc.text(`Semana de Análisis: ${getWeekDates(currentWeekStart)[0].toLocaleDateString('es-CL')} - ${getWeekDates(currentWeekStart)[6].toLocaleDateString('es-CL')}`, 15, 30);

      // White Card for stats
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(10, 48, 190, 235, 4, 4, 'F');

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('RESUMEN DE CUMPLIMIENTO POR TRABAJADOR', 15, 56);

      // Table Headers
      doc.setFillColor(241, 245, 249);
      doc.rect(15, 62, 180, 8, 'F');
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('TRABAJADOR / RUT', 17, 67);
      doc.text('REQUISITO / FRECUENCIA', 75, 67);
      doc.text('ESTADO / DETALLE', 145, 67);

      let y = 76;
      const weekDatesArr = getWeekDates(currentWeekStart).map(d => formatDateYYYYMMDD(d));

      if (asignacionesCumplimiento.length === 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.text('No hay asignaciones registradas.', 17, y);
      } else {
        asignacionesCumplimiento.forEach((a) => {
          if (y > 265) {
            doc.addPage();
            // Header for next page
            doc.setFillColor(248, 250, 252);
            doc.rect(0, 0, 210, 297, 'F');
            doc.setFillColor(255, 255, 255);
            doc.roundedRect(10, 10, 190, 275, 4, 4, 'F');
            // Table headers on next page
            doc.setFillColor(241, 245, 249);
            doc.rect(15, 15, 180, 8, 'F');
            doc.setTextColor(71, 85, 105);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(8);
            doc.text('TRABAJADOR / RUT', 17, 20);
            doc.text('REQUISITO / FRECUENCIA', 75, 20);
            doc.text('ESTADO / DETALLE', 145, 20);
            y = 28;
          }

          let complies = false;
          let detail = 'Pendiente';

          // Look for logs
          let log = null;
          if (a.frecuencia === 'Semanal') {
            log = registrosCumplimientoLog.find(l => l.asignacion_id === a.id && weekDatesArr.includes(l.fecha_cumplimiento));
          } else if (a.frecuencia === 'Mensual') {
            const prefix = `${new Date(currentWeekStart).getFullYear()}-${String(new Date(currentWeekStart).getMonth() + 1).padStart(2, '0')}`;
            log = registrosCumplimientoLog.find(l => l.asignacion_id === a.id && l.fecha_cumplimiento.startsWith(prefix));
          } else {
            const mandatoryDateStrings = getWeekDates(currentWeekStart)
              .filter(isDailyMandatoryDate)
              .map(formatDateYYYYMMDD);
            const completedDates = new Set(registrosCumplimientoLog
              .filter(l => l.asignacion_id === a.id && mandatoryDateStrings.includes(l.fecha_cumplimiento) && l.estado === 'Cumple')
              .map(l => l.fecha_cumplimiento));
            const matchingForm = getAssignedForm(a);
            if (matchingForm) {
              respuestas.forEach((response) => {
                const responseDate = response.created_at?.split('T')[0];
                if (
                  Number(response.formulario_id) === Number(matchingForm.id) &&
                  (response.inspector || '').trim().toLowerCase() === a.trabajador_nombre.trim().toLowerCase() &&
                  mandatoryDateStrings.includes(responseDate)
                ) completedDates.add(responseDate);
              });
            }
            complies = completedDates.size === mandatoryDateStrings.length;
            detail = `${completedDates.size} de ${mandatoryDateStrings.length} días obligatorios`;
          }

          if (log) {
            complies = log.estado === 'Cumple';
            detail = log.estado;
          } else if (a.frecuencia !== 'Diario') {
            // Check automatic responses
            const matchingForm = getAssignedForm(a);
            if (matchingForm) {
              const autoResp = respuestas.find(r => 
                r.formulario_id === matchingForm.id && 
                (r.inspector || '').trim().toLowerCase() === a.trabajador_nombre.trim().toLowerCase() && 
                r.created_at && weekDatesArr.includes(r.created_at.split('T')[0])
              );
              if (autoResp) {
                complies = true;
                detail = 'Cumple (Auto)';
              }
            }
          }

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(15, 23, 42);
          doc.text((a.trabajador_nombre || '').toUpperCase(), 17, y);
          
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(100, 116, 139);
          doc.text(a.trabajador_rut || '', 17, y + 4);

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.setTextColor(51, 65, 85);
          doc.text((a.registro_nombre || '').toUpperCase(), 75, y);

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          doc.text(a.frecuencia || '', 75, y + 4);

          // Status cell
          if (complies) {
            doc.setTextColor(16, 185, 129); // emerald-500
            doc.setFont('helvetica', 'bold');
            doc.text(`✓ ${detail}`, 145, y);
          } else {
            doc.setTextColor(239, 68, 68); // rose-500
            doc.setFont('helvetica', 'normal');
            doc.text(`✗ ${detail}`, 145, y);
          }

          // Line separator
          doc.setDrawColor(241, 245, 249);
          doc.line(15, y + 7, 195, y + 7);
          y += 12;
        });
      }

      doc.save(`Consolidado_Cumplimiento_${user?.empresa || 'Obraxis'}_${formatDateYYYYMMDD(currentWeekStart)}.pdf`);
    } catch (pdfErr) {
      console.error('Error al generar PDF de cumplimiento:', pdfErr);
      notify('Error al exportar PDF: ' + pdfErr.message);
    }
  };
  const handleSaveAsignacion = async () => {
    if (!canCreate) { setErrorMsg('Tu perfil no está autorizado para crear asignaciones.'); return; }
    if (!asigUsuarioId || !asigTrabajadorNombre.trim() || !asigFormularioId || !asigRegistroNombre.trim()) {
      setErrorMsg('Seleccione un usuario y un formulario válido para crear la asignación.');
      return;
    }
    setSavingForm(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const payload = {
        empresa: user?.empresa,
        usuario_id: Number(asigUsuarioId),
        formulario_id: Number(asigFormularioId),
        trabajador_rut: asigTrabajadorRut,
        trabajador_nombre: asigTrabajadorNombre.trim(),
        registro_nombre: asigRegistroNombre.trim(),
        frecuencia: asigFrecuencia,
        hora_limite: asigHoraLimite,
        dia_semana: asigFrecuencia === 'Semanal' ? Number(asigDiaSemana) : null,
        dia_mes: asigFrecuencia === 'Mensual' ? Number(asigDiaMes) : null,
        notificar_pendiente: asigNotificar,
        activo: true
      };

      const { error } = await supabase
        .from('prevencion_cumplimiento_asignaciones')
        .insert([payload]);
      if (error) throw error;

      setSuccessMsg('Asignación de cumplimiento guardada exitosamente.');
      
      // Reset form
      setAsigTrabajadorRut('');
      setAsigTrabajadorNombre('');
      setAsigUsuarioId('');
      setAsigRegistroNombre('');
      setAsigFormularioId('');
      setAsigFrecuencia('Diario');
      setAsigFormType('');
      setAsigHoraLimite('17:00');
      setAsigDiaSemana('4');
      setAsigDiaMes('20');
      setAsigNotificar(true);

      fetchAsignacionesCumplimiento();
    } catch (err) {
      setErrorMsg('Error al guardar asignación: ' + (err?.message || 'Error desconocido'));
    } finally {
      setSavingForm(false);
    }
  };

  const handleDeleteAsignacion = async (id) => {
    if (!canDelete) { setErrorMsg('Tu perfil no está autorizado para eliminar asignaciones.'); return; }
    if (!window.confirm('¿Está seguro de eliminar esta asignación de cumplimiento? Se borrará también su historial.')) return;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const { error } = await supabase
        .from('prevencion_cumplimiento_asignaciones')
        .delete()
        .eq('id', id);
      if (error) throw error;
      setSuccessMsg('Asignación eliminada exitosamente.');
      fetchAsignacionesCumplimiento();
      fetchRegistrosCumplimientoLog();
    } catch (err) {
      setErrorMsg('Error al eliminar asignación: ' + (err?.message || 'Error desconocido'));
    }
  };

  const handleSaveCumplimientoLog = async () => {
    if (!(canCreate || canEdit)) { setErrorMsg('Tu perfil no está autorizado para registrar cumplimiento.'); return; }
    if (!selectedAsigForLog) return;
    setSavingForm(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const payload = {
        empresa: selectedAsigForLog.empresa || user?.empresa,
        asignacion_id: selectedAsigForLog.id,
        fecha_cumplimiento: logFecha,
        estado: logEstado,
        observaciones: logObservaciones.trim(),
        verificado_por: user ? (user.correo || user.usuario) : 'Prevencionista'
      };

      const { data: existingLog, error: lookupError } = await supabase
        .from('prevencion_cumplimiento_registros')
        .select('id')
        .eq('asignacion_id', selectedAsigForLog.id)
        .eq('fecha_cumplimiento', logFecha)
        .maybeSingle();
      if (lookupError) throw lookupError;

      const saveQuery = existingLog?.id
        ? supabase.from('prevencion_cumplimiento_registros').update(payload).eq('id', existingLog.id)
        : supabase.from('prevencion_cumplimiento_registros').insert([payload]);
      const { error } = await saveQuery;
      if (error) throw error;

      setSuccessMsg('Cumplimiento registrado con éxito.');
      setShowLogModal(false);
      
      // Reset form
      setSelectedAsigForLog(null);
      setLogFecha(new Date().toISOString().split('T')[0]);
      setLogEstado('Cumple');
      setLogObservaciones('');

      fetchRegistrosCumplimientoLog();
    } catch (err) {
      setErrorMsg('Error al registrar cumplimiento: ' + (err?.message || 'Error desconocido'));
    } finally {
      setSavingForm(false);
    }
  };

  const getWeekDates = (start) => {
    const dates = [];
    for (let i = 0; i < 7; i++) {
      const nextDay = new Date(start);
      nextDay.setDate(start.getDate() + i);
      dates.push(nextDay);
    }
    return dates;
  };

  const getDayLabel = (date) => {
    const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    return `${days[date.getDay()]} ${date.getDate()}/${date.getMonth() + 1}`;
  };

  const formatDateYYYYMMDD = (date) => {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const isDailyMandatoryDate = (date) => {
    const day = date.getDay();
    return day >= 1 && day <= 5;
  };

  const getAssignedForm = (assignment) => formularios.find((form) =>
    assignment.formulario_id
      ? Number(form.id) === Number(assignment.formulario_id)
      : (form.titulo || '').trim().toLowerCase() === (assignment.registro_nombre || '').trim().toLowerCase()
  );

  const getMyAssignmentStatus = (assignment) => {
    const now = new Date();
    const today = formatDateYYYYMMDD(now);
    const monday = new Date(now);
    const isoDay = monday.getDay() || 7;
    monday.setDate(monday.getDate() - isoDay + 1);
    const weekDates = getWeekDates(monday).map(formatDateYYYYMMDD);
    const monthPrefix = today.slice(0, 7);
    const matchingForm = getAssignedForm(assignment);
    const matchesPeriod = (date) => assignment.frecuencia === 'Semanal'
      ? weekDates.includes(date)
      : assignment.frecuencia === 'Mensual'
        ? String(date || '').startsWith(monthPrefix)
        : date === today;
    const manual = registrosCumplimientoLog.some((log) =>
      Number(log.asignacion_id) === Number(assignment.id) && log.estado === 'Cumple' && matchesPeriod(log.fecha_cumplimiento)
    );
    const automatic = matchingForm && respuestas.some((response) =>
      Number(response.formulario_id) === Number(matchingForm.id) &&
      (response.inspector || '').trim().toLowerCase() === (assignment.trabajador_nombre || '').trim().toLowerCase() &&
      matchesPeriod(response.created_at?.split('T')[0])
    );
    const optional = assignment.frecuencia === 'Diario' && !isDailyMandatoryDate(now);
    return { completed: manual || automatic, optional, form: matchingForm };
  };

  const handleSaveCapacitacion = async () => {
    if (capId ? !canEdit : !canCreate) { setErrorMsg('Tu perfil no está autorizado para guardar capacitaciones.'); return; }
    if (!capTitulo.trim()) {
      setErrorMsg('Por favor ingresa un título para la capacitación.');
      return;
    }
    setSavingForm(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const token = Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10);
      const payload = {
        titulo: capTitulo,
        descripcion: capDescripcion,
        video_url: capVideoUrl,
        contenido_texto: capContenidoTexto,
        creado_por: user ? (user.correo || user.usuario) : 'Prevencionista',
        empresa: user?.empresa
      };

      if (capId) {
        const { error } = await supabase
          .from('prevencion_capacitaciones')
          .update(payload)
          .eq('id', capId);
        if (error) throw error;
        setSuccessMsg('Capacitación actualizada exitosamente.');
      } else {
        const { error } = await supabase
          .from('prevencion_capacitaciones')
          .insert([{ ...payload, publico_token: token, preguntas: [] }]);
        if (error) throw error;
        setSuccessMsg('Nueva capacitación creada exitosamente.');
      }

      setShowCapModal(false);
      // Reset form
      setCapId(null);
      setCapTitulo('');
      setCapDescripcion('');
      setCapVideoUrl('');
      setCapContenidoTexto('');

      fetchCapacitaciones();
    } catch (err) {
      setErrorMsg('Error al guardar capacitación: ' + (err?.message || 'Error desconocido'));
    } finally {
      setSavingForm(false);
    }
  };

  const handleDeleteCapacitacion = async (id) => {
    if (!canDelete) { setErrorMsg('Tu perfil no está autorizado para eliminar capacitaciones.'); return; }
    if (!window.confirm('¿Está seguro de eliminar esta capacitación y todas sus evaluaciones registradas?')) return;
    try {
      const { error } = await supabase
        .from('prevencion_capacitaciones')
        .delete()
        .eq('id', id);
      if (error) throw error;
      setSuccessMsg('Capacitación eliminada.');
      fetchCapacitaciones();
      fetchIntentosEvaluaciones();
    } catch (err) {
      setErrorMsg('Error al eliminar: ' + (err?.message || 'Error desconocido'));
    }
  };

  const handleSaveQuiz = async () => {
    if (!canEdit) { setErrorMsg('Tu perfil no está autorizado para editar evaluaciones.'); return; }
    if (!selectedCapForQuiz) return;
    setSavingForm(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const { error } = await supabase
        .from('prevencion_capacitaciones')
        .update({ preguntas: quizQuestions })
        .eq('id', selectedCapForQuiz.id);
      if (error) throw error;
      setSuccessMsg('Cuestionario de evaluación actualizado con éxito.');
      setShowQuizModal(false);
      fetchCapacitaciones();
    } catch (err) {
      setErrorMsg('Error al guardar cuestionario: ' + (err?.message || 'Error desconocido'));
    } finally {
      setSavingForm(false);
    }
  };

  const getShareCapUrl = (cap) => {
    const base = window.location.origin + window.location.pathname;
    return `${base}?prevencion_capacitacion=${cap.publico_token || cap.id}`;
  };

  // --- LÓGICA DE BUILDER ---
  const handleAddField = (elem) => {
    const newField = {
      id: 'field_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      type: elem.type,
      label: elem.defaultLabel,
      buttonText: elem.buttonText || '+ Agregar Otro',
      required: false,
      placeholder: '',
      options: elem.options ? [...elem.options] : [],
      subFields: elem.subFields ? JSON.parse(JSON.stringify(elem.subFields)) : []
    };
    setFormFields([...formFields, newField]);
  };

  const handleUpdateField = (id, key, value) => {
    setFormFields(prev => prev.map(f => {
      if (f.id === id) return { ...f, [key]: value };
      return f;
    }));
  };

  const handleDeleteField = (id) => {
    setFormFields(prev => prev.filter(f => f.id !== id));
  };

  // Métodos para editar opciones de Selección Única y Múltiple
  const handleAddOption = (fieldId) => {
    setFormFields(prev => prev.map(f => {
      if (f.id === fieldId) {
        const currentOptions = Array.isArray(f.options) ? f.options : [];
        return { ...f, options: [...currentOptions, `Nueva Opción ${currentOptions.length + 1}`] };
      }
      return f;
    }));
  };

  const handleUpdateOption = (fieldId, optionIdx, value) => {
    setFormFields(prev => prev.map(f => {
      if (f.id === fieldId) {
        const currentOptions = Array.isArray(f.options) ? [...f.options] : [];
        currentOptions[optionIdx] = value;
        return { ...f, options: currentOptions };
      }
      return f;
    }));
  };

  const handleDeleteOption = (fieldId, optionIdx) => {
    setFormFields(prev => prev.map(f => {
      if (f.id === fieldId) {
        const currentOptions = Array.isArray(f.options) ? [...f.options] : [];
        const filtered = currentOptions.filter((_, idx) => idx !== optionIdx);
        return { ...f, options: filtered };
      }
      return f;
    }));
  };

  // Métodos para reordenar campos (Botones + Drag & Drop)
  const handleMoveField = (index, direction) => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === formFields.length - 1) return;
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    const updated = [...formFields];
    const temp = updated[index];
    updated[index] = updated[targetIdx];
    updated[targetIdx] = temp;
    setFormFields(updated);
  };

  const handleDragStart = (index) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (index) => {
    if (draggedIndex === null || draggedIndex === index) return;
    const updated = [...formFields];
    const [removed] = updated.splice(draggedIndex, 1);
    updated.splice(index, 0, removed);
    setFormFields(updated);
    setDraggedIndex(null);
  };

  const handleAddSubFieldToRepeater = (repeaterId, type) => {
    const elem = availableElements.find(e => e.type === type) || availableElements[0];
    const newSub = {
      id: 'sub_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      type: type,
      label: elem.defaultLabel,
      required: false,
      options: elem.options ? [...elem.options] : []
    };
    setFormFields(prev => prev.map(f => {
      if (f.id === repeaterId) {
        return { ...f, subFields: [...(f.subFields || []), newSub] };
      }
      return f;
    }));
  };

  const handleUpdateSubField = (repeaterId, subId, key, value) => {
    setFormFields(prev => prev.map(f => {
      if (f.id === repeaterId) {
        const updatedSubs = (f.subFields || []).map(sub => {
          if (sub.id === subId) return { ...sub, [key]: value };
          return sub;
        });
        return { ...f, subFields: updatedSubs };
      }
      return f;
    }));
  };

  const handleDeleteSubField = (repeaterId, subId) => {
    setFormFields(prev => prev.map(f => {
      if (f.id === repeaterId) {
        return { ...f, subFields: (f.subFields || []).filter(s => s.id !== subId) };
      }
      return f;
    }));
  };

  const resetBuilder = () => {
    setEditingFormId(null);
    setFormMeta({
      titulo: '',
      descripcion: '',
      categoria: 'Inspección EPP',
      correos_notificacion: '',
      codigo: '',
      revision: '',
      fecha_revision: '',
      cargos_obligados: ''
    });
    setFormFields([]);
    setBuilderTab('edit');
  };

  const handleSaveForm = async () => {
    if (editingFormId ? !canEdit : !canCreate) { setErrorMsg('Tu perfil no está autorizado para guardar formularios preventivos.'); return; }
    if (!formMeta.titulo.trim()) {
      notify('Por favor, ingresa un título para el formulario.');
      return;
    }
    if (formFields.length === 0) {
      notify('Añade al menos un campo o pregunta al formulario.');
      return;
    }

    setSavingForm(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const publicToken = 'form-' + Math.random().toString(36).substring(2, 10);

      const payload = {
        titulo: formMeta.titulo.trim(),
        descripcion: formMeta.descripcion.trim(),
        categoria: formMeta.categoria,
        campos: formFields,
        correos_notificacion: formMeta.correos_notificacion ? formMeta.correos_notificacion.trim() : null,
        codigo: formMeta.codigo ? formMeta.codigo.trim() : null,
        revision: formMeta.revision ? formMeta.revision.trim() : null,
        fecha_revision: formMeta.fecha_revision ? formMeta.fecha_revision.trim() : null,
        empresa: user ? user.empresa : 'Obraxis',
        cargos_obligados: formMeta.cargos_obligados ? formMeta.cargos_obligados.trim() : null
      };

      if (editingFormId) {
        const { error } = await supabase
          .from('prevencion_formularios')
          .update(payload)
          .eq('id', editingFormId);
        if (error) throw error;
        setSuccessMsg('Formulario actualizado con éxito.');
      } else {
        const { error } = await supabase
          .from('prevencion_formularios')
          .insert([
            {
              ...payload,
              creado_por: user ? user.email : 'Prevencionista',
              publico_token: publicToken
            }
          ]);
        if (error) throw error;
        setSuccessMsg('Nuevo formulario publicado exitosamente.');
      }

      await fetchFormularios();
      setActiveSection('mis_formularios');
      resetBuilder();
    } catch (err) {
      setErrorMsg('Error al guardar formulario: ' + err.message);
    } finally {
      setSavingForm(false);
    }
  };

  const handleEditForm = (form) => {
    setEditingFormId(form.id);
    setFormMeta({
      titulo: form.titulo,
      descripcion: form.descripcion || '',
      categoria: form.categoria || 'Inspección EPP',
      correos_notificacion: form.correos_notificacion || '',
      codigo: form.codigo || '',
      revision: form.revision || '',
      fecha_revision: form.fecha_revision || '',
      cargos_obligados: form.cargos_obligados || ''
    });
    setFormFields(form.campos || []);
    setBuilderTab('edit');
    setActiveSection('builder');
  };

  // --- LÓGICA DE FIRMA CANVAS DE UN SOLO CAMPO O PRINCIPAL ---
  const startDrawing = (e, keyRef = 'main') => {
    const canvas = keyRef === 'main' ? mainCanvasRef.current : repeaterCanvasRefs.current[keyRef];
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX || (e.touches && e.touches[0].clientX)) - rect.left;
    const y = (e.clientY || (e.touches && e.touches[0].clientY)) - rect.top;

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
    const x = (e.clientX || (e.touches && e.touches[0].clientX)) - rect.left;
    const y = (e.clientY || (e.touches && e.touches[0].clientY)) - rect.top;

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

  // --- LÓGICA DE RESPONDER FORMULARIO ---
  const handleOpenFillForm = (form) => {
    setSelectedFormToFill(form);
    fetchFormCompanyBranding(form.empresa || user?.empresa || 'Obraxis');
    
    // Inicializar estructuras para bloques repetibles
    const initialAnswers = {};
    (form.campos || []).forEach(f => {
      if (f.type === 'repeater') {
        initialAnswers[f.id] = [{}]; // Iniciar con 1 bloque por defecto
      }
    });

    setFillAnswers(initialAnswers);
    setMainSignatureDataUrl('');
    setRepeaterSignatures({});
    setActiveSection('completar');
  };

  const handleAddRepeaterInstance = (fieldId) => {
    setFillAnswers(prev => ({
      ...prev,
      [fieldId]: [...(prev[fieldId] || []), {}]
    }));
  };

  const handleDeleteRepeaterInstance = (fieldId, index) => {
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

  const handleSubmitFill = async (e) => {
    e.preventDefault();
    if (!canCreate) { setErrorMsg('Tu perfil no está autorizado para emitir registros preventivos.'); return; }
    if (!selectedFormToFill) return;

    setSubmittingFill(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      // Fusionar firmas de repetidores en las respuestas
      const finalAnswers = JSON.parse(JSON.stringify(fillAnswers));
      Object.entries(repeaterSignatures).forEach(([key, sigUrl]) => {
        const [fId, idx, subId] = key.split('_instance_');
        if (finalAnswers[fId] && finalAnswers[fId][idx]) {
          finalAnswers[fId][idx][subId] = sigUrl;
        }
      });

      // Firmas e imágenes van a Storage; la fila guarda sólo la referencia.
      const uploaded = [];
      const fileOptions = { empresa: selectedFormToFill.empresa || user?.empresa, modulo: 'checklists', cache: new Map() };
      const storedAnswers = await storeDataUrlsDeep(supabase, fileOptions, finalAnswers, uploaded);
      const storedSignature = await storeDataUrlsDeep(supabase, fileOptions, mainSignatureDataUrl, uploaded);
      const { error } = await supabase
        .from('prevencion_respuestas')
        .insert([
          {
            formulario_id: selectedFormToFill.id,
            proyecto_nombre: fillMetadata.proyecto_nombre.trim() || 'General / Terreno',
            inspector: fillMetadata.inspector.trim() || 'Anónimo',
            respuestas: storedAnswers,
            firma_url: storedSignature
          }
        ]);

      if (error) { await removeUploaded(supabase, uploaded); throw error; }

      // --- Despachar Reporte de Prevención y Seguridad por Correo ---
      try {
        let destinationEmails = selectedFormToFill.correos_notificacion;

        if (!destinationEmails) {
          const { data: configAlertas } = await supabase
            .from('config_correos')
            .select('correos')
            .eq('tipo', 'Prevencion y Seguridad')
            .eq('empresa', user?.empresa)
            .maybeSingle();
          if (configAlertas && configAlertas.correos) {
            destinationEmails = configAlertas.correos;
          }
        }

        if (destinationEmails) {
          // Construir HTML del reporte
          let tableRowsHtml = "";
          (selectedFormToFill.campos || []).forEach((field) => {
            const ans = finalAnswers[field.id];
            let formattedAns = "";
            if (field.type === 'repeater') {
              if (Array.isArray(ans)) {
                formattedAns = `<table style="width: 100%; border-collapse: collapse; margin-top: 5px;">`;
                ans.forEach((instance, idx) => {
                  formattedAns += `<tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 5px; font-size: 11px; font-weight: bold; color: #64748b;">Instancia ${idx + 1}:</td><td style="padding: 5px;">`;
                  Object.entries(instance).forEach(([subId, subVal]) => {
                    const subField = field.subFields?.find(sf => sf.id === subId);
                    const subLabel = subField ? subField.label : subId;
                    if (subField?.type === 'signature' && subVal) {
                      formattedAns += `<b>${subLabel}:</b> <img src="${subVal}" style="max-height: 40px; vertical-align: middle;" /><br/>`;
                    } else {
                      formattedAns += `<b>${subLabel}:</b> ${subVal || '-'}<br/>`;
                    }
                  });
                  formattedAns += `</td></tr>`;
                });
                formattedAns += `</table>`;
              } else {
                formattedAns = "Sin registros";
              }
            } else if (field.type === 'signature' && ans) {
              formattedAns = `<img src="${ans}" style="max-height: 60px;" />`;
            } else {
              formattedAns = ans !== undefined ? String(ans) : "-";
            }

            tableRowsHtml += `
              <tr style="border-bottom: 1px solid #e2e8f0;">
                <td style="padding: 10px; font-size: 12px; color: #475569; font-weight: bold; width: 35%; background-color: #f8fafc;">${field.label}</td>
                <td style="padding: 10px; font-size: 12px; color: #1e293b;">${formattedAns}</td>
              </tr>
            `;
          });

          let mainSignatureHtml = "";
          if (mainSignatureDataUrl) {
            mainSignatureHtml = `
              <div style="margin-top: 25px; padding: 15px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #f8fafc; text-align: center;">
                <h4 style="margin: 0 0 10px 0; color: #475569; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em;">Firma del Inspector</h4>
                <img src="${mainSignatureDataUrl}" style="max-height: 80px; max-width: 100%;" />
              </div>
            `;
          }

          const mailHtml = `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 25px; max-width: 600px; margin: auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px;">
              <div style="text-align: center; border-bottom: 2px solid #2563eb; padding-bottom: 15px; margin-bottom: 20px;">
                <h2 style="color: #0f172a; margin: 0; font-size: 20px; text-transform: uppercase;">Portal de Prevención</h2>
                <p style="color: #2563eb; margin: 5px 0 0 0; font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.05em;">${selectedFormToFill.titulo}</p>
              </div>

              <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
                <tr style="background-color: #f1f5f9;">
                  <th colspan="2" style="padding: 10px; font-size: 12px; color: #334155; text-align: left; border-bottom: 1px solid #e2e8f0;">Metadata del Registro</th>
                </tr>
                <tr style="border-bottom: 1px solid #e2e8f0;">
                  <td style="padding: 8px 10px; font-size: 11px; color: #64748b; font-weight: bold; width: 35%;">Proyecto / Obra:</td>
                  <td style="padding: 8px 10px; font-size: 11px; color: #1e293b; font-weight: bold;">${fillMetadata.proyecto_nombre.trim() || 'General / Terreno'}</td>
                </tr>
                <tr style="border-bottom: 1px solid #e2e8f0;">
                  <td style="padding: 8px 10px; font-size: 11px; color: #64748b; font-weight: bold;">Inspector / Autor:</td>
                  <td style="padding: 8px 10px; font-size: 11px; color: #1e293b;">${fillMetadata.inspector.trim() || 'Anónimo'}</td>
                </tr>
                <tr>
                  <td style="padding: 8px 10px; font-size: 11px; color: #64748b; font-weight: bold;">Fecha de Registro:</td>
                  <td style="padding: 8px 10px; font-size: 11px; color: #1e293b;">${new Date().toLocaleDateString('es-CL')} ${new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}</td>
                </tr>
              </table>

              <h3 style="color: #0f172a; font-size: 13px; margin: 15px 0 10px 0; border-left: 4px solid #2563eb; padding-left: 8px; text-transform: uppercase; letter-spacing: 0.03em;">Registro</h3>
              <table style="width: 100%; border-collapse: collapse; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
                ${tableRowsHtml}
              </table>

              ${mainSignatureHtml}

              <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 25px 0;" />
              <p style="font-size: 10px; color: #94a3b8; text-align: center; margin: 0;">Este es un reporte automático enviado por el Portal de Proyectos de Obraxis.cl</p>
            </div>
          `;

          const { generateFormPdf } = await import('../utils/pdfGenerator');
          const pdfBase64 = await generateFormPdf({
            form: selectedFormToFill,
            metadata: fillMetadata,
            answers: finalAnswers,
            mainSignature: mainSignatureDataUrl,
            companyLogo: companyLogoSrc(formCompanyBranding)
          });

          const legacyRecipients=await filterLegacyRoleEmails(user.empresa,'prevencion_registro_recibido',{to:String(destinationEmails||'').split(',').map(x=>x.trim()).filter(Boolean),cc:[]});
          if(legacyRecipients.to.length)await sendSystemEmail({
            to: legacyRecipients.to,
            subject: `Nuevo Registro: "${selectedFormToFill.titulo}" - ${fillMetadata.proyecto_nombre || 'General'}`,
            htmlContent: mailHtml,
            attachments: [
              {
                content: pdfBase64,
                filename: `${selectedFormToFill.titulo.replace(/[^a-zA-Z0-9]/g, '_')}_Reporte.pdf`,
                content_type: 'application/pdf'
              }
            ],
            permissionKey: 'prevencion.registros.enviar'
          });
        }
      } catch (errMail) {
        console.error('Error al despachar correo de prevención:', errMail.toString());
        notify('Error al enviar correo: ' + errMail.toString());
      }

      setSuccessMsg(`Inspección "${selectedFormToFill.titulo}" guardada correctamente.`);
      setSelectedFormToFill(null);
      setFillAnswers({});
      setMainSignatureDataUrl('');
      setRepeaterSignatures({});
      await fetchRespuestas();
      setActiveSection('respuestas');
    } catch (err) {
      setErrorMsg('Error enviando formulario: ' + err.message);
    } finally {
      setSubmittingFill(false);
    }
  };

  const getFormPublicUrl = (form) => {
    const base = window.location.origin + window.location.pathname;
    return `${base}?prevencion_form=${form.publico_token || form.id}`;
  };

  const handleHeaderBack = () => {
    if (activeSection !== '') {
      setActiveSection('');
      setErrorMsg('');
      setSuccessMsg('');
    } else {
      onBack();
    }
  };

  if (permissionsLoading) return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Cargando permisos…</div>;
  if (!canView) return <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center text-sm font-bold text-amber-900">Tu perfil no tiene permiso para ver Prevención, Calidad y Medio Ambiente.</div>;
  return (
    <div className="space-y-6 font-sans">

      {/* 1. Cabecera Principal */}
      <ModuleHeader title="Prevención, Calidad y Medio Ambiente" subtitle="Gestión de inspecciones de terreno, análisis seguro de trabajo, matriz de riesgos y auditorías." Icon={ShieldAlert} onBack={handleHeaderBack} />

      {/* Alertas */}
      <CornerNotice success={successMsg} error={errorMsg} onDismissSuccess={() => setSuccessMsg('')} onDismissError={() => setErrorMsg('')} />
      {historyError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{historyError} <button type="button" onClick={fetchRespuestas} disabled={loadingRespuestas} className="ml-3 font-bold underline">Reintentar</button></div>}

      {/* ================= VISTA PRINCIPAL: RECTÁNGULOS ================= */}
      {activeSection === '' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">

          {/* Card 1: Inspecciones de Terreno */}
          <div 
            onClick={() => { setActiveSection('respuestas'); setErrorMsg(''); setSuccessMsg(''); }}
            className="group bg-white border border-slate-200 rounded-2xl p-6 shadow-xs hover:shadow-md hover:border-primary hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[160px]"
          >
            <div className="p-4 bg-primary/10 text-primary rounded-2xl group-hover:bg-primary group-hover:text-white transition-all duration-300 w-fit">
              <Layers className="w-6 h-6" />
            </div>
            <div className="space-y-1 mt-4">
              <h3 className="font-extrabold text-slate-850 text-sm uppercase tracking-wider group-hover:text-primary transition">
                Registro de Inspecciones ({respuestas.length})
              </h3>
              <p className="text-xs text-slate-500 leading-normal">
                Historial completo de inspecciones enviadas y auditorías de terreno en faena.
              </p>
            </div>
          </div>

          {/* Card 2: Completar Inspección */}
          {isSubmenuEnabled('prevencion_formularios') && (
            <div 
              onClick={() => { setActiveSection('completar'); setErrorMsg(''); setSuccessMsg(''); }}
              className="group bg-white border border-slate-200 rounded-2xl p-6 shadow-xs hover:shadow-md hover:border-blue-600 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[160px]"
            >
              <div className="p-4 bg-blue-50 text-blue-600 rounded-2xl group-hover:bg-blue-600 group-hover:text-white transition-all duration-300 w-fit">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1 mt-4">
                <h3 className="font-extrabold text-slate-850 text-sm uppercase tracking-wider group-hover:text-blue-600 transition">
                  Completar en Terreno
                </h3>
                <p className="text-xs text-slate-500 leading-normal">
                  Selecciona una plantilla activa para responder inspecciones, charlas o AST en faena.
                </p>
              </div>
            </div>
          )}

          {/* Card 7: Cumplimiento de Seguridad y Prevención */}
          {isSubmenuEnabled('prevencion_cumplimiento') && (
            <div 
              onClick={() => { 
                setActiveSection('cumplimiento'); 
                setErrorMsg(''); 
                setSuccessMsg(''); 
              }}
              className="group bg-white border border-slate-200 rounded-2xl p-6 shadow-xs hover:shadow-md hover:border-emerald-600 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[160px]"
            >
              <div className="p-4 bg-emerald-50 text-emerald-600 rounded-2xl group-hover:bg-emerald-600 group-hover:text-white transition-all duration-300 w-fit">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <div className="space-y-1 mt-4">
                <h3 className="font-extrabold text-slate-850 text-sm uppercase tracking-wider group-hover:text-emerald-600 transition">
                  Cumplimiento de Seguridad y Prevención
                </h3>
                <p className="text-xs text-slate-500 leading-normal">
                  Asigna registros operacionales a trabajadores con plazos diarios, semanales o mensuales y realiza su seguimiento.
                </p>
              </div>
            </div>
          )}
          {/* Card 8: Matriz de Riesgos */}
          <div 
            onClick={() => { setActiveSection('matriz_riesgos'); setErrorMsg(''); setSuccessMsg(''); }}
            className="group bg-white border border-slate-200 rounded-2xl p-6 shadow-xs hover:shadow-md hover:border-rose-700 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[160px]"
          >
            <div className="p-4 bg-rose-50 text-rose-700 rounded-2xl group-hover:bg-rose-700 group-hover:text-white transition-all duration-300 w-fit">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1 mt-4">
              <h3 className="font-extrabold text-slate-850 text-sm uppercase tracking-wider group-hover:text-rose-700 transition">
                Matriz de Riesgos
              </h3>
              <p className="text-xs text-slate-500 leading-normal">
                Identifica peligros, evalúa riesgos, define controles y mantiene su trazabilidad por obra.
              </p>
            </div>
          </div>

          {/* Card 9: Procedimientos de Empresa (PTS) */}
          <div 
            onClick={() => { setActiveSection('procedimientos'); setErrorMsg(''); setSuccessMsg(''); }}
            className="group bg-white border border-slate-200 rounded-2xl p-6 shadow-xs hover:shadow-md hover:border-amber-600 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[160px]"
          >
            <div className="p-4 bg-amber-50 text-amber-600 rounded-2xl group-hover:bg-amber-600 group-hover:text-white transition-all duration-300 w-fit">
              <BookOpen className="w-6 h-6" />
            </div>
            <div className="space-y-1 mt-4">
              <h3 className="font-extrabold text-slate-850 text-sm uppercase tracking-wider group-hover:text-amber-600 transition">
                Procedimientos (PTS)
              </h3>
              <p className="text-xs text-slate-500 leading-normal">
                Repositorio corporativo de Procedimientos de Trabajo Seguro con código, versiones y asignación a obras.
              </p>
            </div>
          </div>

        </div>
      )}

      {/* ================= BARRA DE NAVEGACIÓN DE APARTADO ================= */}
      {activeSection !== '' && (
        <div className="flex justify-between items-center bg-white p-4 border border-slate-200 rounded-2xl shadow-xs">
          <button
            onClick={() => { setActiveSection(''); setErrorMsg(''); setSuccessMsg(''); }}
            className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-850 font-bold cursor-pointer transition"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Volver al menú de Prevención</span>
          </button>

          {activeSection === 'builder' && (
            <div className="flex items-center gap-3">
              <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setBuilderTab('edit')}
                  className={`px-3 py-1.5 rounded-xl transition ${builderTab === 'edit' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'}`}
                >
                  Diseñar Formulario
                </button>
                <button
                  type="button"
                  onClick={() => setBuilderTab('preview')}
                  className={`px-3 py-1.5 rounded-xl transition ${builderTab === 'preview' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'}`}
                >
                  Vista Previa (Live)
                </button>
              </div>

              <button
                onClick={handleSaveForm}
                disabled={savingForm}
                className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{savingForm ? 'Publicando...' : 'Publicar Formulario'}</span>
              </button>
            </div>
          )}
          {activeSection === 'cumplimiento' && (
            <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold gap-1">
              <button
                type="button"
                onClick={() => setCumplimientoSubTab('seguimiento')}
                className={`px-3 py-1.5 rounded-xl transition ${cumplimientoSubTab === 'seguimiento' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'}`}
              >
                Seguimiento de Cumplimiento
              </button>
              {isSubmenuEnabled('prevencion_estadisticas') && (
                <button
                  type="button"
                  onClick={() => setCumplimientoSubTab('estadisticas')}
                  className={`px-3 py-1.5 rounded-xl transition ${cumplimientoSubTab === 'estadisticas' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'}`}
                >
                  Estadísticas y Reportes
                </button>
              )}
              <button
                type="button"
                onClick={() => setCumplimientoSubTab('asignar')}
                className={`px-3 py-1.5 rounded-xl transition ${cumplimientoSubTab === 'asignar' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-500'}`}
              >
                Asignar Registro Operacional
              </button>
            </div>
          )}
        </div>
      )}

      {/* ================= APARTADO 1: CREADOR DE FORMULARIOS ================= */}
      {activeSection === 'builder' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          
          {builderTab === 'edit' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              
              {/* PALETA IZQUIERDA DE ELEMENTOS */}
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
                <div>
                  <h3 className="font-extrabold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-primary" />
                    <span>Añadir Elementos al Formulario</span>
                  </h3>
                  <p className="text-[10px] text-slate-450 font-bold uppercase mt-0.5">Haz clic en un campo para incorporarlo</p>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {availableElements.map((elem, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleAddField(elem)}
                      className="flex items-center justify-between p-3 bg-slate-50 hover:bg-primary/5 hover:border-primary border border-slate-200 rounded-2xl transition cursor-pointer text-left group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-white rounded-xl border border-slate-200 group-hover:border-primary/30 shadow-2xs">
                          {elem.icon}
                        </div>
                        <div>
                          <span className="text-xs font-bold text-slate-800 group-hover:text-primary transition block">{elem.label}</span>
                        </div>
                      </div>
                      <Plus className="w-4 h-4 text-slate-400 group-hover:text-primary transition" />
                    </button>
                  ))}
                </div>
              </div>

              {/* LIENZO CENTRAL DE DISEÑO */}
              <div className="lg:col-span-8 space-y-6">
                
                {/* Meta del Formulario */}
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-3">
                      <label className="block text-[9px] font-bold uppercase text-slate-450 mb-1">Título del Formulario *</label>
                      <input
                        type="text"
                        value={formMeta.titulo}
                        onChange={(e) => setFormMeta({ ...formMeta, titulo: e.target.value })}
                        placeholder="ej: Charla 5 Minutos y Registro de AST"
                        className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-850 font-extrabold focus:outline-none focus:border-primary uppercase"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[9px] font-bold uppercase text-slate-450 mb-1">Código (Opcional)</label>
                      <input
                        type="text"
                        value={formMeta.codigo}
                        onChange={(e) => setFormMeta({ ...formMeta, codigo: e.target.value })}
                        placeholder="ej: RG-PCM-14-03"
                        className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold uppercase text-slate-450 mb-1">Fecha Revisión (Opcional)</label>
                      <input
                        type="text"
                        value={formMeta.fecha_revision}
                        onChange={(e) => setFormMeta({ ...formMeta, fecha_revision: e.target.value })}
                        placeholder="ej: 09/07/2026"
                        className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-bold uppercase text-slate-450 mb-1">Revisión (Opcional)</label>
                      <input
                        type="text"
                        value={formMeta.revision}
                        onChange={(e) => setFormMeta({ ...formMeta, revision: e.target.value })}
                        placeholder="ej: 13"
                        className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[9px] font-bold uppercase text-slate-450 mb-1">Descripción / Instrucciones</label>
                    <textarea
                      rows="2"
                      value={formMeta.descripcion}
                      onChange={(e) => setFormMeta({ ...formMeta, descripcion: e.target.value })}
                      placeholder="ej: Registro obligatorio de asistentes y evaluación de seguridad."
                      className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                    />
                  </div>

                  {/* Cargos obligados */}
                  <div className="space-y-1.5">
                    <label className="block text-[9px] font-bold uppercase text-slate-450">Cargos obligados a completar este registro (Opcional)</label>
                    {Array.from(new Set(personalMaestro.map(p => p.cargo).filter(Boolean).map(c => c.trim()))).length === 0 ? (
                      <p className="text-[10px] text-slate-400 italic">No hay cargos registrados en el maestro de personal.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto border border-slate-150 rounded-xl p-3 bg-slate-50/50">
                        {Array.from(new Set(personalMaestro.map(p => p.cargo).filter(Boolean).map(c => c.trim()))).map((cargo, idx) => {
                          const selectedCargosArr = formMeta.cargos_obligados 
                            ? formMeta.cargos_obligados.split(',').map(c => c.trim()) 
                            : [];
                          const isChecked = selectedCargosArr.includes(cargo);
                          return (
                            <label key={idx} className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-700 cursor-pointer hover:bg-slate-100 transition shadow-2xs select-none">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  let updated;
                                  if (e.target.checked) {
                                    updated = [...selectedCargosArr, cargo];
                                  } else {
                                    updated = selectedCargosArr.filter(c => c !== cargo);
                                  }
                                  setFormMeta({ ...formMeta, cargos_obligados: updated.join(', ') });
                                }}
                                className="w-3.5 h-3.5 rounded-md text-primary focus:ring-primary border-slate-350"
                              />
                              <span>{cargo}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    {(() => {
                      const emailsList = formMeta.correos_notificacion 
                        ? formMeta.correos_notificacion.split(',').map(e => e.trim()).filter(Boolean)
                        : [];
                      
                      const handleAddEmail = (e) => {
                        e.preventDefault();
                        const email = newEmailInput.trim().toLowerCase();
                        if (!email) return;
                        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.includes('..')) {
                          notify("Por favor ingrese un correo válido sin puntos consecutivos.");
                          return;
                        }
                        if (emailsList.includes(email)) {
                          notify("Este correo ya está agregado.");
                          return;
                        }
                        const updatedEmails = [...emailsList, email].join(', ');
                        setFormMeta({ ...formMeta, correos_notificacion: updatedEmails });
                        setNewEmailInput('');
                      };

                      const handleRemoveEmail = (emailToRemove) => {
                        const updatedEmails = emailsList.filter(e => e !== emailToRemove).join(', ');
                        setFormMeta({ ...formMeta, correos_notificacion: updatedEmails });
                      };

                      return (
                        <div className="space-y-2">
                          <label className="block text-[9px] font-bold uppercase text-slate-450 mb-1">Correos de Notificación de Alertas (Opcional)</label>
                          <div className="flex gap-2">
                            <input
                              type="email"
                              value={newEmailInput}
                              onChange={(e) => setNewEmailInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddEmail(e);
                                }
                              }}
                              placeholder="ej: supervisor@obraxis.cl"
                              className="flex-1 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                            />
                            <button
                              type="button"
                              onClick={handleAddEmail}
                              className="bg-primary hover:bg-primary-hover text-white px-4 rounded-xl text-xs font-bold transition flex items-center justify-center cursor-pointer shadow-xs"
                            >
                              + Agregar
                            </button>
                          </div>

                          {/* Lista de correos agregados */}
                          {emailsList.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1.5">
                              {emailsList.map((email, idx) => (
                                <span key={idx} className="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-200 text-slate-750 text-[10px] font-extrabold px-2.5 py-1 rounded-lg">
                                  <span>{email}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveEmail(email)}
                                    className="text-slate-400 hover:text-red-600 font-bold focus:outline-none cursor-pointer"
                                  >
                                    ✕
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}

                          <p className="text-[9px] text-slate-400 mt-1">Si dejas esta lista vacía, las respuestas se notificarán a los correos configurados de forma general en el panel de Alertas de Correo.</p>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* LIENZO DE CAMPOS Y BLOQUES */}
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">Estructura del Formulario ({formFields.length})</span>
                    <span className="text-[10px] text-slate-450 font-bold uppercase">Configura cada pregunta o bloque</span>
                  </div>

                  {formFields.length === 0 ? (
                    <div className="p-12 border-2 border-dashed border-slate-200 rounded-2xl text-center space-y-2">
                      <Sparkles className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-xs font-bold text-slate-600 uppercase">Formulario en blanco</p>
                      <p className="text-xs text-slate-450 max-w-sm mx-auto">
                        Haz clic en los elementos del panel izquierdo para incorporar preguntas o bloques repetibles de firmas.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {formFields.map((field, index) => {
                        const isRepeater = field.type === 'repeater';

                        return (
                          <div 
                            key={field.id} 
                            draggable
                            onDragStart={() => handleDragStart(index)}
                            onDragOver={(e) => handleDragOver(e, index)}
                            onDrop={() => handleDrop(index)}
                            className={`p-4 border rounded-2xl space-y-3 relative transition ${
                              isRepeater ? 'bg-amber-50/40 border-amber-300' : 'bg-slate-50 border-slate-200'
                            } ${draggedIndex === index ? 'opacity-40 border-dashed border-primary bg-primary/5' : ''}`}
                          >
                            <div className="flex justify-between items-center gap-2">
                              <div className="flex items-center gap-2">
                                <div className="cursor-grab active:cursor-grabbing p-1 hover:bg-slate-200 rounded-lg text-slate-400" title="Arrastra para reordenar">
                                  <GripVertical className="w-4 h-4" />
                                </div>
                                <span className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-md ${
                                  isRepeater ? 'bg-amber-500 text-white' : 'bg-primary/10 text-primary'
                                }`}>
                                  #{index + 1} - {isRepeater ? 'BLOQUE REPETIBLE (GRUPO +)' : field.type.toUpperCase()}
                                </span>
                              </div>
                              <div className="flex items-center gap-3">
                                {/* Botones para Reordenar con Click */}
                                <div className="flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
                                  <button
                                    type="button"
                                    onClick={() => handleMoveField(index, 'up')}
                                    disabled={index === 0}
                                    className={`p-1.5 hover:bg-slate-100 transition border-r border-slate-200 ${index === 0 ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}
                                    title="Mover arriba"
                                  >
                                    <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleMoveField(index, 'down')}
                                    disabled={index === formFields.length - 1}
                                    className={`p-1.5 hover:bg-slate-100 transition ${index === formFields.length - 1 ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}
                                    title="Mover abajo"
                                  >
                                    <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                                  </button>
                                </div>

                                {!isRepeater && (
                                  <label className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={field.required}
                                      onChange={(e) => handleUpdateField(field.id, 'required', e.target.checked)}
                                      className="rounded-md text-primary focus:ring-primary"
                                    />
                                    <span>Obligatorio</span>
                                  </label>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteField(field.id)}
                                  className="p-1 text-red-650 hover:bg-red-50 rounded-xl transition cursor-pointer"
                                  title="Eliminar elemento"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {/* Etiqueta Principal */}
                            <div>
                              <label className="block text-[9px] font-bold uppercase text-slate-450 mb-1">
                                {isRepeater ? 'Título del Bloque Repetible' : 'Título de la Pregunta / Etiqueta'}
                              </label>
                              <input
                                type="text"
                                value={field.label}
                                onChange={(e) => handleUpdateField(field.id, 'label', e.target.value)}
                                placeholder="Escribe el nombre aquí..."
                                className="w-full bg-white border border-slate-200 rounded-xl p-2.5 text-xs font-extrabold text-slate-850 focus:outline-none focus:border-primary"
                              />
                            </div>

                            {/* CONFIGURACIÓN ESPECIAL DE BLOQUE REPETIBLE */}
                            {isRepeater ? (
                              <div className="space-y-3 pt-2">
                                <div>
                                  <label className="block text-[9px] font-bold uppercase text-slate-450 mb-1">Texto del Botón para Agregar (+)</label>
                                  <input
                                    type="text"
                                    value={field.buttonText || '+ Agregar Otro'}
                                    onChange={(e) => handleUpdateField(field.id, 'buttonText', e.target.value)}
                                    className="w-full bg-white border border-slate-200 rounded-xl p-2 text-xs font-bold text-amber-800"
                                  />
                                </div>

                                <div className="space-y-2 border-t border-amber-200 pt-3">
                                  <div className="flex justify-between items-center">
                                    <span className="text-[10px] font-extrabold text-slate-700 uppercase tracking-wider">
                                      Campos contenidos dentro de este bloque:
                                    </span>
                                    <select
                                      onChange={(e) => {
                                        if (e.target.value) {
                                          handleAddSubFieldToRepeater(field.id, e.target.value);
                                          e.target.value = '';
                                        }
                                      }}
                                      className="text-xs bg-white border border-amber-300 rounded-lg p-1 font-bold text-amber-800"
                                    >
                                      <option value="">+ Añadir Campo al Bloque...</option>
                                      <option value="text">Texto Corto</option>
                                      <option value="status_switch">Cumple/No Cumple</option>
                                      <option value="signature">Firma Digital</option>
                                      <option value="textarea">Texto Largo</option>
                                    </select>
                                  </div>

                                  <div className="space-y-2 pl-2">
                                    {(field.subFields || []).map((sub) => (
                                      <div key={sub.id} className="flex items-center gap-2 bg-white p-2 border border-slate-200 rounded-xl">
                                        <span className="text-[9px] font-extrabold text-amber-600 uppercase w-20">{sub.type}</span>
                                        <input
                                          type="text"
                                          value={sub.label}
                                          onChange={(e) => handleUpdateSubField(field.id, sub.id, 'label', e.target.value)}
                                          className="flex-1 border-0 text-xs font-bold text-slate-800 focus:ring-0 p-1"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteSubField(field.id, sub.id)}
                                          className="text-red-500 hover:bg-red-50 p-1 rounded-md"
                                        >
                                          ✕
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            ) : (
                              /* Opciones estándar para Radio/Checkbox */
                              (field.type === 'radio' || field.type === 'checkbox') && (
                                <div className="space-y-2 pl-2 border-l-2 border-slate-200">
                                  <span className="text-[9px] font-bold uppercase text-slate-450 block">Opciones Seleccionables:</span>
                                  {field.options.map((opt, oIdx) => (
                                    <div key={oIdx} className="flex items-center gap-2">
                                      <input
                                        type="text"
                                        value={opt}
                                        onChange={(e) => handleUpdateOption(field.id, oIdx, e.target.value)}
                                        className="bg-white border border-slate-200 rounded-lg p-1.5 text-xs text-slate-800 flex-1 focus:outline-none"
                                      />
                                      <button
                                        onClick={() => handleDeleteOption(field.id, oIdx)}
                                        className="p-1 text-slate-400 hover:text-red-650"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() => handleAddOption(field.id)}
                                    className="text-[10px] font-extrabold text-primary hover:underline flex items-center gap-1 mt-1 cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" /> Añadir Opción
                                  </button>
                                </div>
                              )
                            )}

                          </div>
                        );
                      })}
                    </div>
                  )}

                </div>

              </div>

            </div>
          ) : (
            /* VISTA PREVIA LIVE */
            <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-3xl p-8 shadow-md space-y-6">
              <div className="border-b border-slate-100 pb-4 text-center space-y-1">
                <span className="text-[9px] font-extrabold uppercase bg-primary/10 text-primary px-3 py-1 rounded-full">
                  {formMeta.categoria}
                </span>
                <h2 className="text-lg font-black text-slate-850 uppercase tracking-wide mt-2">
                  {formMeta.titulo || 'Formulario sin título'}
                </h2>
                {formMeta.descripcion && (
                  <p className="text-xs text-slate-500">{formMeta.descripcion}</p>
                )}
              </div>

              <div className="space-y-5">
                {formFields.map((f, i) => (
                  <div key={f.id} className="space-y-2 border-b border-slate-100 pb-4">
                    <label className="block text-xs font-bold text-slate-800 uppercase">
                      {i + 1}. {f.label} {f.required && <span className="text-red-500">*</span>}
                    </label>

                    {f.type === 'repeater' ? (
                      <div className="bg-amber-50/50 p-4 border border-amber-200 rounded-2xl space-y-3">
                        <span className="text-[10px] font-bold text-amber-800 block uppercase">[ Bloque Repetible #1 ]</span>
                        {(f.subFields || []).map((s, sIdx) => (
                          <div key={sIdx} className="text-xs text-slate-700 font-semibold pl-2">
                            • {s.label} ({s.type})
                          </div>
                        ))}
                        <button disabled className="mt-2 bg-amber-600 text-white text-xs font-bold px-3 py-1.5 rounded-xl cursor-not-allowed">
                          {f.buttonText || '+ Agregar Otro'}
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 italic block">Campo estándar ({f.type})</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}

      {/* ================= APARTADO 2: MIS FORMULARIOS ================= */}
      {activeSection === 'mis_formularios' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-extrabold text-xs uppercase tracking-wider text-slate-800">Banco de Plantillas ({formularios.length})</h3>
              <button
                onClick={() => { resetBuilder(); setActiveSection('builder'); }}
                className="flex items-center gap-1 bg-primary text-white text-xs font-bold px-3 py-1.5 rounded-xl hover:bg-primary-hover transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Nuevo
              </button>
            </div>

            {formularios.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 italic">
                No has creado ningún formulario aún. Haz clic en "Nuevo Formulario" para diseñar tu primera plantilla.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {formularios.map((f) => (
                  <div key={f.id} className="bg-slate-50 border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between hover:border-primary transition space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between items-start">
                        <span className="text-[9px] font-extrabold uppercase bg-primary/10 text-primary px-2.5 py-0.5 rounded-full">
                          {f.categoria}
                        </span>
                        <span className="text-[10px] text-slate-400 font-bold">{f.campos ? f.campos.length : 0} elementos</span>
                      </div>
                      <h4 className="font-extrabold text-slate-850 text-sm uppercase leading-snug">{f.titulo}</h4>
                      {f.descripcion && <p className="text-xs text-slate-500 line-clamp-2">{f.descripcion}</p>}
                    </div>

                    <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <button
                        onClick={() => handleOpenFillForm(f)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold px-3 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Responder
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setShareFormItem(f);
                            setShowShareModal(true);
                          }}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-xl transition cursor-pointer"
                          title="Compartir Enlace Público / QR"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => handleEditForm(f)}
                          className="p-1.5 text-slate-650 hover:bg-slate-200 rounded-xl transition cursor-pointer"
                          title="Editar plantilla"
                        >
                          <Edit className="w-4 h-4" />
                        </button>

                        <button
                          onClick={async () => {
                            if (confirm(`¿Estás seguro de eliminar el formulario "${f.titulo}"?`)) {
                              await supabase.from('prevencion_formularios').delete().eq('id', f.id);
                              fetchFormularios();
                            }
                          }}
                          className="p-1.5 text-red-650 hover:bg-red-50 rounded-xl transition cursor-pointer"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= APARTADO 3: COMPLETAR EN TERRENO (SOPORTA BLOQUES REPETIBLES) ================= */}
      {activeSection === 'completar' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          
          {!selectedFormToFill ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
              <h3 className="font-extrabold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-3">
                Selecciona la inspección a realizar en terreno
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {formularios.map(f => (
                  <div 
                    key={f.id} 
                    onClick={() => handleOpenFillForm(f)}
                    className="bg-slate-50 border border-slate-200 hover:border-primary p-4 rounded-2xl transition cursor-pointer space-y-2"
                  >
                    <span className="text-[9px] font-bold uppercase text-primary">{f.categoria}</span>
                    <h4 className="font-bold text-slate-800 text-xs uppercase">{f.titulo}</h4>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitFill} className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-md space-y-6">
              {/* Formato de encabezado corporativo Obraxis */}
              <div className="border border-slate-300 rounded-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-12 mb-6">
                {/* Logo Empresa */}
                <div className="sm:col-span-3 flex items-center justify-center p-4 border-b sm:border-b-0 sm:border-r border-slate-300 bg-white">
                  {companyLogoSrc(formCompanyBranding) ? (
                    <img 
                      src={companyLogoSrc(formCompanyBranding)} 
                      className="max-h-12 max-w-full object-contain" 
                      alt="Logo Empresa" 
                    />
                  ) : (
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">OBRAXIS</div>
                  )}
                </div>

                {/* Título y Subtítulo Central */}
                <div className="sm:col-span-6 flex flex-col justify-center p-4 border-b sm:border-b-0 sm:border-r border-slate-300 text-center bg-white">
                  <div className="text-[9px] font-black text-slate-450 uppercase tracking-widest">REGISTRO OPERACIONAL DIGITAL</div>
                  <h2 className="text-xs font-black text-primary uppercase tracking-wide mt-1">
                    {selectedFormToFill.titulo}
                  </h2>
                  {selectedFormToFill.descripcion && (
                    <p className="text-[9px] text-slate-500 mt-0.5">{selectedFormToFill.descripcion}</p>
                  )}
                </div>

                {/* Metadatos de la Revisión */}
                <div className="sm:col-span-3 flex flex-col justify-center p-4 text-[9px] text-slate-600 font-bold space-y-1 text-left sm:pl-6 bg-slate-50/50">
                  <div><span className="text-slate-400 font-normal">Código:</span> {selectedFormToFill.codigo || 'N/A'}</div>
                  <div><span className="text-slate-400 font-normal">Fecha:</span> {selectedFormToFill.fecha_revision || 'N/A'}</div>
                  <div><span className="text-slate-400 font-normal">Revisión:</span> {selectedFormToFill.revision || 'N/A'}</div>
                </div>
              </div>

              {/* METADATOS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div>
                  <label className="block text-[9px] font-bold uppercase text-slate-450 mb-1">Obra Activa Seleccionada *</label>
                  <select
                    required
                    value={fillMetadata.proyecto_nombre}
                    onChange={(e) => setFillMetadata({ ...fillMetadata, proyecto_nombre: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded-xl p-2 text-xs font-semibold uppercase text-slate-800 focus:outline-none focus:border-primary"
                  >
                    <option value="">-- Selecciona Obra --</option>
                    {obrasList.map((ob, oIdx) => (
                      <option key={oIdx} value={ob.nombre}>{ob.nombre}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[9px] font-bold uppercase text-slate-450 mb-1">Inspector / Realizado Por *</label>
                  <select
                    required
                    value={fillMetadata.inspector}
                    onChange={(e) => setFillMetadata({ ...fillMetadata, inspector: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded-xl p-2 text-xs font-semibold uppercase text-slate-800 focus:outline-none focus:border-primary cursor-pointer"
                  >
                    <option value="">-- Selecciona Inspector / Trabajador --</option>
                    {(() => {
                      const selectedCargosArr = selectedFormToFill.cargos_obligados 
                        ? selectedFormToFill.cargos_obligados.split(',').map(c => c.trim().toLowerCase()) 
                        : [];
                      const filteredPersonnel = selectedCargosArr.length > 0 
                        ? personalMaestro.filter(p => p.cargo && selectedCargosArr.includes(p.cargo.trim().toLowerCase()))
                        : personalMaestro;
                      return filteredPersonnel.map((p, pIdx) => (
                        <option key={pIdx} value={p.nombre}>{p.nombre} ({p.cargo || 'Sin Cargo'})</option>
                      ));
                    })()}
                  </select>
                </div>
              </div>

              {/* PREGUNTAS Y BLOQUES REPETIBLES */}
              <div className="space-y-6">
                {(selectedFormToFill.campos || []).map((f, index) => {
                  if (f.type==='instructions') return <section key={f.id} className="space-y-2 break-words"><h3 className="font-bold">{f.label}</h3><p className="whitespace-pre-wrap">{f.instructions}</p></section>;
                  const isRepeater = f.type === 'repeater';

                  if (isRepeater) {
                    const instances = fillAnswers[f.id] || [{}];

                    return (
                      <div key={f.id} className="space-y-4 border-2 border-amber-200 rounded-2xl p-5 bg-amber-50/20">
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
                                  onClick={() => handleDeleteRepeaterInstance(f.id, instIdx)}
                                  className="text-red-500 hover:bg-red-50 text-[10px] font-bold px-2 py-0.5 rounded-md"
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

                                {sub.type === 'text' && (
                                  <input
                                    type="text"
                                    value={inst[sub.id] || ''}
                                    onChange={(e) => handleUpdateRepeaterAnswer(f.id, instIdx, sub.id, e.target.value)}
                                    placeholder="Escriba aquí..."
                                    className="w-full border border-slate-200 rounded-xl p-2 text-xs text-slate-800"
                                  />
                                )}

                                {sub.type === 'status_switch' && (
                                  <div className="flex gap-2">
                                    {['Cumple', 'No Cumple', 'N/A'].map(st => (
                                      <button
                                        key={st}
                                        type="button"
                                        onClick={() => handleUpdateRepeaterAnswer(f.id, instIdx, sub.id, st)}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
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
                          <span>{f.buttonText || '+ Agregar Otro'}</span>
                        </button>
                      </div>
                    );
                  }

                  // CAMPOS ESTÁNDAR
                  return (
                    <div key={f.id} className="space-y-2 border-b border-slate-100 pb-5">
                      <label className="block text-xs font-extrabold text-slate-800 uppercase">
                        {index + 1}. {f.label} {f.required && <span className="text-red-500">*</span>}
                      </label>

                      {f.type === 'text' && (
                        <input
                          type="text"
                          required={f.required}
                          value={fillAnswers[f.id] || ''}
                          onChange={(e) => setFillAnswers({ ...fillAnswers, [f.id]: e.target.value })}
                          placeholder="Escriba aquí..."
                          className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800"
                        />
                      )}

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
                                  ? st === 'Cumple' ? 'bg-emerald-600 text-white border-emerald-600' :
                                    st === 'No Cumple' ? 'bg-red-650 text-white border-red-650' : 'bg-slate-700 text-white border-slate-700'
                                  : 'bg-slate-50 text-slate-700 border-slate-250'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      )}

                      {f.type === 'signature' && (
                        <div className="space-y-2">
                          <div className="border-2 border-slate-200 rounded-2xl p-1 bg-slate-50/50">
                            <canvas
                              ref={mainCanvasRef}
                              width={500}
                              height={150}
                              onMouseDown={(e) => startDrawing(e, 'main')}
                              onMouseMove={(e) => draw(e, 'main')}
                              onMouseUp={() => stopDrawing('main')}
                              onTouchStart={(e) => startDrawing(e, 'main')}
                              onTouchMove={(e) => draw(e, 'main')}
                              onTouchEnd={() => stopDrawing('main')}
                              className="w-full h-32 bg-white rounded-xl touch-none border border-slate-200 cursor-crosshair"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => clearSignature('main')}
                            className="text-[10px] text-red-650 font-bold hover:underline"
                          >
                            Limpiar Firma
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="submit"
                disabled={submittingFill}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-3 rounded-2xl shadow-sm text-xs cursor-pointer flex items-center justify-center gap-2 transition"
              >
                <Send className="w-4 h-4" />
                <span>{submittingFill ? 'Enviando Inspección...' : 'Enviar Inspección de Prevención'}</span>
              </button>
            </form>
          )}

        </div>
      )}

      {/* ================= APARTADO 4: REGISTRO DE RESPUESTAS E INSPECCIONES ================= */}
      {activeSection === 'estadisticas' && (statisticsResponses === null ? <p role="status">Cargando estadísticas…</p> : <PreventionStatistics respuestas={statisticsResponses} formularios={formularios} cumplimiento={registrosCumplimientoLog} asignaciones={asignacionesCumplimiento} obras={obrasList} />)}

      {activeSection === 'respuestas' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3 mb-4">
              <h3 className="font-extrabold text-xs uppercase tracking-wider text-slate-800">
                Historial de Inspecciones Enviadas ({respuestas.length})
              </h3>
              {respuestas.length > 0 && (
                <button
                  onClick={handleClearAllRespuestas}
                  className="bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition border border-rose-200 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Vaciar Historial</span>
                </button>
              )}
            </div>

            {loadingRespuestas && <div role="status" className="p-4 text-sm text-slate-500">Cargando historial…</div>}
            {respuestas.length === 0 ? (!historyError && !loadingRespuestas &&
              <div className="p-8 text-center text-xs text-slate-400 italic">
                No hay inspecciones enviadas registradas en el sistema.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-650 font-bold text-[9px] uppercase tracking-wider select-none">
                      <th className="p-3.5">Formulario</th>
                      <th className="p-3.5">Proyecto / Faena</th>
                      <th className="p-3.5">Inspector</th>
                      <th className="p-3.5">Fecha y Hora</th>
                      <th className="p-3.5 w-24 text-center">Firma</th>
                      <th className="p-3.5 w-28 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-150">
                    {respuestas.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/50 transition">
                        <td className="p-3.5 font-bold text-slate-800 uppercase">
                          {r.prevencion_formularios ? r.prevencion_formularios.titulo : 'Formulario'}
                          <span className="block text-[9.5px] text-primary font-bold mt-0.5">
                            {r.prevencion_formularios ? r.prevencion_formularios.categoria : ''}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-700 font-semibold uppercase">{r.proyecto_nombre || '-'}</td>
                        <td className="p-3.5 text-slate-700 font-semibold uppercase">{r.inspector || '-'}</td>
                        <td className="p-3.5 text-slate-500 font-medium">
                          {new Date(r.created_at).toLocaleString('es-CL')}
                        </td>
                        <td className="p-3.5 text-center">
                          {r.firma_url ? (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                              <Check className="w-3 h-3" /> Firmado
                            </span>
                          ) : (
                            <span className="text-[9px] text-slate-400">Ver en detalle</span>
                          )}
                        </td>
                        <td className="p-3.5 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => openResponseDetail(r)}
                              disabled={openingResponse !== null}
                              className="p-1.5 text-primary hover:bg-primary/10 rounded-xl transition cursor-pointer"
                              title="Ver detalle completo"
                            >
                              {openingResponse === r.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
                            </button>
                            <button
                              onClick={() => handleDeleteRespuesta(r.id)}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                              title="Eliminar registro"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL DETALLE RESPUESTA */}
      {selectedResponseDetail && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-2xl p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">
                Detalle de Inspección #{selectedResponseDetail.id}
              </h3>
              <button onClick={() => setSelectedResponseDetail(null)} className="text-slate-400 hover:text-slate-650 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs">
                <div>
                  <span className="text-[9px] font-bold uppercase text-slate-400 block">Proyecto / Faena:</span>
                  <span className="font-extrabold text-slate-800 uppercase">{selectedResponseDetail.proyecto_nombre}</span>
                </div>
                <div>
                  <span className="text-[9px] font-bold uppercase text-slate-400 block">Inspector:</span>
                  <span className="font-extrabold text-slate-800 uppercase">{selectedResponseDetail.inspector}</span>
                </div>
              </div>

              <div className="space-y-3">
                <span className="text-[10px] font-extrabold uppercase text-slate-500 tracking-wider block">Respuestas Registradas:</span>
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 divide-y divide-slate-100">
                  {Object.entries(selectedResponseDetail.respuestas || {}).map(([fieldId, val], idx) => (
                    <div key={idx} className="pt-2 first:pt-0">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Pregunta ({fieldId}):</span>
                      <span className="text-xs font-bold text-slate-800 whitespace-pre-wrap">
                        {typeof val === 'string' && (val.startsWith('data:image') || val.includes('/storage/v1/object/sign/')) ? <img src={val} alt={fieldId} className="max-h-48 rounded-lg border border-slate-200" /> : Array.isArray(val) ? JSON.stringify(val, null, 2) : String(val)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end mt-6 border-t border-slate-100 pt-3">
              <button
                onClick={() => setSelectedResponseDetail(null)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL COMPARTIR */}
      {showShareModal && shareFormItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 space-y-5">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Share2 className="w-4 h-4 text-primary" />
                <span>Compartir Formulario</span>
              </h3>
              <button onClick={() => setShowShareModal(false)} className="text-slate-400 hover:text-slate-650 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <div className="space-y-2">
              <h4 className="text-sm font-black text-slate-850 uppercase">{shareFormItem.titulo}</h4>
              <p className="text-xs text-slate-500">
                Comparte este enlace para responder la inspección desde cualquier teléfono celular sin login.
              </p>
            </div>

            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
              <span className="text-[9px] font-bold uppercase text-slate-450 block">Enlace Público Único:</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={getFormPublicUrl(shareFormItem)}
                  className="bg-white border border-slate-200 rounded-xl p-2 text-xs font-mono text-slate-700 flex-1 select-all"
                />
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(getFormPublicUrl(shareFormItem));
                    setSuccessMsg('Enlace público copiado al portapapeles.');
                  }}
                  className="bg-primary hover:bg-primary-hover text-white p-2 rounded-xl transition cursor-pointer"
                  title="Copiar enlace"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowShareModal(false)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}



      {/* ================= APARTADO: CAPACITACIONES ================= */}
      {activeSection === 'capacitaciones' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="flex justify-between items-center">
            <h3 className="font-extrabold text-xs uppercase tracking-wider text-slate-800">
              Gestión de Capacitaciones ({capacitaciones.length})
            </h3>
            <button
              onClick={() => {
                setCapId(null);
                setCapTitulo('');
                setCapDescripcion('');
                setCapVideoUrl('');
                setCapContenidoTexto('');
                setShowCapModal(true);
              }}
              className="bg-primary hover:bg-primary-hover text-white text-xs font-bold px-4 py-2.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Capacitación</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {capacitaciones.map((cap) => {
              const cantPreguntas = Array.isArray(cap.preguntas) ? cap.preguntas.length : 0;
              return (
                <div key={cap.id} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <h4 className="font-black text-slate-850 text-xs uppercase tracking-wider line-clamp-1">{cap.titulo}</h4>
                      <span className="text-[8px] font-black uppercase px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 shrink-0">
                        {cantPreguntas} {cantPreguntas === 1 ? 'Pregunta' : 'Preguntas'}
                      </span>
                    </div>
                    {cap.descripcion && <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{cap.descripcion}</p>}
                    
                    <div className="flex flex-col gap-1 text-[10px] text-slate-450 font-bold uppercase pt-2">
                      <div className="flex items-center gap-1.5">
                        <Video className={`w-3.5 h-3.5 ${cap.video_url ? 'text-emerald-500' : 'text-slate-300'}`} />
                        <span>{cap.video_url ? 'Video Vinculado' : 'Sin Video'}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <FileText className={`w-3.5 h-3.5 ${cap.contenido_texto ? 'text-emerald-500' : 'text-slate-300'}`} />
                        <span>{cap.contenido_texto ? 'Texto Vinculado' : 'Sin Material Texto'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t pt-4">
                    <button
                      onClick={() => {
                        setCapId(cap.id);
                        setCapTitulo(cap.titulo);
                        setCapDescripcion(cap.descripcion || '');
                        setCapVideoUrl(cap.video_url || '');
                        setCapContenidoTexto(cap.contenido_texto || '');
                        setShowCapModal(true);
                      }}
                      className="border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-[10px] uppercase py-2 rounded-xl transition cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Edit className="w-3.5 h-3.5" /> Editar
                    </button>
                    <button
                      onClick={() => {
                        setSelectedCapForQuiz(cap);
                        setQuizQuestions(Array.isArray(cap.preguntas) ? JSON.parse(JSON.stringify(cap.preguntas)) : []);
                        setShowQuizModal(true);
                      }}
                      className="bg-primary/5 hover:bg-primary/10 text-primary font-extrabold text-[10px] uppercase py-2 rounded-xl transition cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Award className="w-3.5 h-3.5" /> Cuestionario
                    </button>
                    <button
                      onClick={() => {
                        setShareCapItem(cap);
                        setShowShareCapModal(true);
                      }}
                      className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-extrabold text-[10px] uppercase py-2 rounded-xl transition cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Compartir
                    </button>
                    <button
                      onClick={() => handleDeleteCapacitacion(cap.id)}
                      className="border border-red-200 hover:bg-red-50 text-red-650 font-bold text-[10px] uppercase py-2 rounded-xl transition cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Eliminar
                    </button>
                  </div>
                </div>
              );
            })}

            {capacitaciones.length === 0 && (
              <div className="md:col-span-3 bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center text-xs text-slate-500 font-bold uppercase">
                No tienes capacitaciones creadas aún. Presiona "Nueva Capacitación" arriba para empezar.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= APARTADO: RESULTADOS DE EVALUACIONES ================= */}
      {activeSection === 'evaluaciones' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
            <h3 className="font-extrabold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-3 mb-4">
              Historial de Evaluaciones y Calificaciones ({intentosEvaluaciones.length})
            </h3>

            {intentosEvaluaciones.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 italic">
                No hay evaluaciones registradas en el sistema todavía.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-655 font-bold text-[9px] uppercase tracking-wider select-none">
                      <th className="p-3.5">Capacitación</th>
                      <th className="p-3.5">Nombre Trabajador</th>
                      <th className="p-3.5">RUT / Identificación</th>
                      <th className="p-3.5 text-center">Respuestas (Correctas)</th>
                      <th className="p-3.5 text-center">Nota</th>
                      <th className="p-3.5 text-center">Resultado</th>
                      <th className="p-3.5">Fecha Intento</th>
                      <th className="p-3.5 w-24 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-150 text-slate-700 font-semibold">
                    {intentosEvaluaciones.map((i) => (
                      <tr key={i.id} className="hover:bg-slate-50/50">
                        <td className="p-3.5 max-w-[200px] truncate uppercase font-bold text-slate-800">
                          {i.prevencion_capacitaciones ? i.prevencion_capacitaciones.titulo : 'Capacitación'}
                        </td>
                        <td className="p-3.5 uppercase">{i.nombre_trabajador}</td>
                        <td className="p-3.5 font-mono">{i.rut_trabajador}</td>
                        <td className="p-3.5 text-center font-mono font-bold text-slate-600">
                          {i.puntaje_obtenido} / {i.puntaje_maximo}
                        </td>
                        <td className="p-3.5 text-center">
                          <span className={`text-sm font-black px-2 py-0.5 rounded ${i.aprobado ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                            {parseFloat(i.nota).toFixed(1)}
                          </span>
                        </td>
                        <td className="p-3.5 text-center select-none">
                          <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            i.aprobado ? 'bg-emerald-50 text-emerald-600 border border-emerald-250' : 'bg-rose-50 text-rose-600 border border-rose-250'
                          }`}>
                            {i.aprobado ? 'Aprobado' : 'Reprobado'}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-450 font-mono">
                          {new Date(i.created_at).toLocaleDateString()} {new Date(i.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="p-3.5 text-center">
                          <button
                            onClick={async () => {
                              try {
                                const { data: capData } = await supabase
                                  .from('prevencion_capacitaciones')
                                  .select('*')
                                  .eq('id', i.capacitacion_id)
                                  .maybeSingle();
                                setSelectedIntentoDetail({
                                  ...i,
                                  curso: capData
                                });
                              } catch (err) {
                                console.error('Error al cargar detalle:', err);
                              }
                            }}
                            className="bg-primary/5 hover:bg-primary/10 text-primary p-1.5 rounded-lg cursor-pointer"
                            title="Ver detalles de respuestas"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL CREAR / EDITAR CAPACITACIÓN */}
      {showCapModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-lg p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <GraduationCap className="w-5 h-5 text-primary" />
                <span>{capId ? 'Editar Capacitación' : 'Nueva Capacitación'}</span>
              </h3>
              <button onClick={() => setShowCapModal(false)} className="text-slate-400 hover:text-slate-650 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <div className="space-y-3 text-xs font-semibold text-slate-700">
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase text-slate-450">Título de la Capacitación</label>
                <input 
                  type="text" 
                  value={capTitulo} 
                  onChange={(e) => setCapTitulo(e.target.value)} 
                  placeholder="ej: Uso Correcto de EPP para Trabajo en Altura" 
                  className="w-full border border-slate-200 rounded-xl p-2 bg-white font-bold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase text-slate-450">Descripción Corta</label>
                <input 
                  type="text" 
                  value={capDescripcion} 
                  onChange={(e) => setCapDescripcion(e.target.value)} 
                  placeholder="Resumen del material para los trabajadores..." 
                  className="w-full border border-slate-200 rounded-xl p-2 bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase text-slate-450">Enlace de Video (YouTube / Vimeo)</label>
                <input 
                  type="text" 
                  value={capVideoUrl} 
                  onChange={(e) => setCapVideoUrl(e.target.value)} 
                  placeholder="https://www.youtube.com/watch?v=..." 
                  className="w-full border border-slate-200 rounded-xl p-2 bg-white font-mono text-slate-600"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase text-slate-450">Contenido de Texto / Instrucciones de Estudio</label>
                <textarea 
                  value={capContenidoTexto} 
                  onChange={(e) => setCapContenidoTexto(e.target.value)} 
                  placeholder="Escribe aquí el material instructivo, manuales, normas de seguridad y consideraciones..." 
                  rows="6"
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-white font-normal"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={() => setShowCapModal(false)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleSaveCapacitacion}
                disabled={savingForm}
                className="bg-primary hover:bg-primary-hover text-white text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-1"
              >
                {savingForm ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Guardar Capacitación</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIGURACIÓN CUESTIONARIO */}
      {showQuizModal && selectedCapForQuiz && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-2xl p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 flex flex-col max-h-[90vh]">
            
            <div className="flex justify-between items-center border-b border-slate-100 pb-2 shrink-0">
              <div className="space-y-0.5">
                <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Award className="w-5 h-5 text-emerald-650" />
                  <span>Configurar Evaluación (Cuestionario)</span>
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase">{selectedCapForQuiz.titulo}</p>
              </div>
              <button onClick={() => setShowQuizModal(false)} className="text-slate-400 hover:text-slate-650 font-bold text-sm cursor-pointer">✕</button>
            </div>

            {/* Listado de Preguntas */}
            <div className="flex-1 overflow-y-auto my-4 pr-1 space-y-4 text-xs font-semibold text-slate-700">
              {quizQuestions.map((q, idx) => (
                <div key={idx} className="bg-slate-50 border rounded-2xl p-4 space-y-3 relative">
                  <button 
                    onClick={() => setQuizQuestions(quizQuestions.filter((_, i) => i !== idx))}
                    className="absolute top-2.5 right-2.5 text-red-500 hover:bg-red-50 p-1.5 rounded-xl cursor-pointer transition"
                    title="Eliminar pregunta"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <div className="flex gap-2">
                    <div className="flex-1 space-y-1">
                      <label className="text-[9px] font-bold uppercase text-slate-450 block">Pregunta {idx + 1}</label>
                      <input 
                        type="text" 
                        value={q.pregunta} 
                        onChange={(e) => {
                          const updated = [...quizQuestions];
                          updated[idx].pregunta = e.target.value;
                          setQuizQuestions(updated);
                        }} 
                        placeholder="ej: ¿Cuál es la altura mínima para requerir arnés de seguridad?" 
                        className="w-full border border-slate-200 rounded-lg p-1.5 bg-white font-bold"
                      />
                    </div>
                    <div className="w-20 space-y-1 shrink-0">
                      <label className="text-[9px] font-bold uppercase text-slate-450 block text-right">Puntos</label>
                      <input 
                        type="number" 
                        value={q.puntos} 
                        onChange={(e) => {
                          const updated = [...quizQuestions];
                          updated[idx].puntos = parseFloat(e.target.value) || 1;
                          setQuizQuestions(updated);
                        }} 
                        className="w-full border border-slate-200 rounded-lg p-1.5 bg-white text-right font-bold"
                      />
                    </div>
                  </div>

                  {/* Opciones */}
                  <div className="space-y-2">
                    <label className="text-[9px] font-bold uppercase text-slate-450 flex justify-between items-center">
                      <span>Opciones de Respuesta</span>
                      <button 
                        onClick={() => {
                          const updated = [...quizQuestions];
                          updated[idx].opciones = [...(updated[idx].opciones || []), ''];
                          setQuizQuestions(updated);
                        }}
                        className="text-[8px] bg-slate-200 hover:bg-slate-300 text-slate-700 px-1.5 py-0.5 rounded-md cursor-pointer transition font-black uppercase"
                      >
                        + Agregar Opción
                      </button>
                    </label>

                    <div className="space-y-1.5">
                      {(q.opciones || []).map((op, opIdx) => (
                        <div key={opIdx} className="flex items-center gap-2">
                          <input 
                            type="radio" 
                            name={`correct-${idx}`} 
                            checked={parseInt(q.correct_idx) === opIdx}
                            onChange={() => {
                              const updated = [...quizQuestions];
                              updated[idx].correct_idx = opIdx;
                              setQuizQuestions(updated);
                            }}
                            className="w-4 h-4 text-primary border-slate-350 focus:ring-primary cursor-pointer"
                            title="Marcar como respuesta correcta"
                          />
                          <input 
                            type="text" 
                            value={op} 
                            onChange={(e) => {
                              const updated = [...quizQuestions];
                              updated[idx].opciones[opIdx] = e.target.value;
                              setQuizQuestions(updated);
                            }} 
                            placeholder={`Opción ${opIdx + 1}`} 
                            className="flex-1 border border-slate-200 rounded-lg p-1.5 bg-white font-semibold text-slate-800"
                          />
                          <button 
                            disabled={q.opciones.length <= 2}
                            onClick={() => {
                              const updated = [...quizQuestions];
                              updated[idx].opciones = updated[idx].opciones.filter((_, o) => o !== opIdx);
                              if (parseInt(q.correct_idx) >= updated[idx].opciones.length) {
                                updated[idx].correct_idx = 0;
                              }
                              setQuizQuestions(updated);
                            }}
                            className="text-red-500 hover:bg-red-50 p-1.5 rounded-xl cursor-pointer transition disabled:opacity-30 disabled:hover:bg-transparent"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}

              {quizQuestions.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-550 font-bold uppercase border border-dashed rounded-2xl bg-slate-50">
                  No hay preguntas en este cuestionario. Haz clic en "Agregar Pregunta" abajo.
                </div>
              )}

              <button
                onClick={() => {
                  setQuizQuestions([...quizQuestions, {
                    pregunta: '',
                    tipo: 'multiple',
                    opciones: ['Opción A', 'Opción B'],
                    correct_idx: 0,
                    puntos: 1
                  }]);
                }}
                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-[10px] uppercase py-2.5 rounded-xl border border-dashed border-slate-300 transition cursor-pointer"
              >
                + Agregar Pregunta
              </button>
            </div>

            <div className="flex justify-between items-center pt-3 border-t shrink-0">
              <span className="text-[10px] text-slate-450 font-bold uppercase">
                Total Puntos: {quizQuestions.reduce((s, q) => s + (parseFloat(q.puntos) || 0), 0)}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowQuizModal(false)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSaveQuiz}
                  disabled={savingForm}
                  className="bg-primary hover:bg-primary-hover text-white text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-1"
                >
                  {savingForm ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Guardar Evaluación</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* MODAL COMPARTIR CAPACITACIÓN */}
      {showShareCapModal && shareCapItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 space-y-5">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Share2 className="w-4 h-4 text-primary" />
                <span>Compartir Capacitación</span>
              </h3>
              <button onClick={() => setShowShareCapModal(false)} className="text-slate-400 hover:text-slate-655 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <div className="space-y-2">
              <h4 className="text-sm font-black text-slate-850 uppercase">{shareCapItem.titulo}</h4>
              <p className="text-xs text-slate-500">
                Comparte este enlace para que los trabajadores realicen el curso y respondan el examen desde cualquier dispositivo.
              </p>
            </div>

            <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
              <span className="text-[9px] font-bold uppercase text-slate-450 block">Enlace de la Capacitación:</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={getShareCapUrl(shareCapItem)}
                  className="bg-white border border-slate-200 rounded-xl p-2 text-xs font-mono text-slate-700 flex-1 select-all"
                />
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(getShareCapUrl(shareCapItem));
                    setSuccessMsg('Enlace de capacitación copiado.');
                    setShowShareCapModal(false);
                  }}
                  className="bg-primary hover:bg-primary-hover text-white p-2 rounded-xl transition cursor-pointer"
                  title="Copiar enlace"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowShareCapModal(false)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETALLES DEL INTENTO DE EVALUACIÓN */}
      {selectedIntentoDetail && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-xl p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2 shrink-0">
              <div className="space-y-0.5">
                <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Award className="w-5 h-5 text-emerald-650" />
                  <span>Hoja de Respuestas de Trabajador</span>
                </h3>
                <p className="text-[10px] text-slate-450 font-bold uppercase">{selectedIntentoDetail.nombre_trabajador}</p>
              </div>
              <button onClick={() => setSelectedIntentoDetail(null)} className="text-slate-400 hover:text-slate-655 font-bold text-sm cursor-pointer">✕</button>
            </div>

            {/* Ficha Resumen */}
            <div className="bg-slate-50 p-4 rounded-2xl border my-4 grid grid-cols-2 gap-4 text-xs font-semibold text-slate-700 shrink-0">
              <div className="space-y-1">
                <p className="text-[9px] font-bold text-slate-450 uppercase">RUT</p>
                <p className="text-slate-800 font-mono">{selectedIntentoDetail.rut_trabajador}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[9px] font-bold text-slate-450 uppercase">Nota Final</p>
                <p className={`text-sm font-black uppercase ${selectedIntentoDetail.aprobado ? 'text-emerald-700' : 'text-red-700'}`}>
                  {parseFloat(selectedIntentoDetail.nota).toFixed(1)} ({selectedIntentoDetail.aprobado ? 'Aprobado' : 'Reprobado'})
                </p>
              </div>
              <div className="space-y-1 col-span-2">
                <p className="text-[9px] font-bold text-slate-450 uppercase">Capacitación Realizada</p>
                <p className="text-slate-800 font-bold uppercase">{selectedIntentoDetail.prevencion_capacitaciones?.titulo || 'Desconocida'}</p>
              </div>
            </div>

            {/* Listado de Preguntas Contestadas */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-3 text-xs font-semibold text-slate-700">
              {Array.isArray(selectedIntentoDetail.curso?.preguntas) ? (
                selectedIntentoDetail.curso.preguntas.map((preg, idx) => {
                  const selectIdx = selectedIntentoDetail.respuestas[idx];
                  const correctIdx = parseInt(preg.correct_idx);
                  const isCorrect = selectIdx === correctIdx;
                  return (
                    <div key={idx} className={`border rounded-2xl p-4 space-y-2 ${isCorrect ? 'bg-emerald-50/30 border-emerald-100' : 'bg-red-50/30 border-red-100'}`}>
                      <div className="flex justify-between items-start gap-4">
                        <p className="font-extrabold text-slate-800">{idx + 1}. {preg.pregunta}</p>
                        <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded shrink-0 ${isCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                          {isCorrect ? `Correcto (+${preg.puntos} pts)` : 'Incorrecto (0 pts)'}
                        </span>
                      </div>
                      <div className="space-y-1 pl-2">
                        <p className="text-[10px]">
                          <span className="text-slate-450">Respuesta elegida:</span>{' '}
                          <span className={`font-bold ${isCorrect ? 'text-emerald-700' : 'text-red-700'}`}>
                            {preg.opciones[selectIdx] !== undefined ? preg.opciones[selectIdx] : '(No respondida)'}
                          </span>
                        </p>
                        {!isCorrect && (
                          <p className="text-[10px]">
                            <span className="text-slate-450">Respuesta correcta:</span>{' '}
                            <span className="text-emerald-700 font-bold">
                              {preg.opciones[correctIdx]}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-center text-slate-450 italic">No hay preguntas de referencia para mostrar.</p>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t shrink-0">
              <button
                onClick={() => setSelectedIntentoDetail(null)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}


      {/* ================= APARTADO: CUMPLIMIENTO DE SEGURIDAD Y PREVENCIÓN ================= */}
      {activeSection === 'cumplimiento' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
            <h3 className="font-extrabold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-3 mb-4">
              Cumplimiento de Seguridad y Prevención ({asignacionesCumplimiento.length})
            </h3>

            <div className="mb-6 rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-800">Mis registros asignados</h4>
                  <p className="mt-1 text-[10px] text-slate-500">Formularios preventivos que debes realizar durante el periodo actual.</p>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-[10px] font-black text-blue-700 border border-blue-100">
                  {asignacionesCumplimiento.filter((item) => Number(item.usuario_id) === Number(user?.id)).length} asignados
                </span>
              </div>
              {asignacionesCumplimiento.filter((item) => Number(item.usuario_id) === Number(user?.id)).length === 0 ? (
                <p className="rounded-xl bg-white p-4 text-center text-xs italic text-slate-400">No tienes registros preventivos asignados.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {asignacionesCumplimiento.filter((item) => Number(item.usuario_id) === Number(user?.id)).map((item) => {
                    const status = getMyAssignmentStatus(item);
                    return <div key={`mine-${item.id}`} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold text-slate-850">{status.form?.titulo || item.registro_nombre}</p>
                          <p className="mt-1 text-[9px] font-bold uppercase text-slate-450">{item.frecuencia} · {String(item.hora_limite || '17:00').slice(0, 5)}</p>
                        </div>
                        <span className={`rounded-full px-2 py-1 text-[8px] font-black uppercase ${status.completed ? 'bg-emerald-100 text-emerald-700' : status.optional ? 'bg-sky-100 text-sky-700' : 'bg-amber-100 text-amber-800'}`}>
                          {status.completed ? 'Completado' : status.optional ? 'Opcional' : 'Pendiente'}
                        </span>
                      </div>
                      {status.form?.publico_token ? <button type="button" onClick={() => window.location.assign(getFormPublicUrl(status.form))} className="mt-3 w-full rounded-xl bg-primary px-3 py-2 text-[10px] font-black text-white hover:bg-primary-hover">
                        {status.completed ? 'Realizar nuevamente' : 'Realizar ahora'}
                      </button> : <p className="mt-3 text-[9px] font-bold text-rose-600">El formulario todavía no está publicado.</p>}
                    </div>;
                  })}
                </div>
              )}
            </div>

            {cumplimientoSubTab === 'asignar' ? (
              /* PANEL DE ASIGNACIÓN */
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Formulario de Asignación */}
                <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
                  <span className="text-[10px] font-black uppercase text-slate-450 tracking-wider block">Asignar Registro Operacional</span>
                  
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold uppercase text-slate-550 block">Usuario responsable</label>
                    <select
                      value={asigUsuarioId}
                      onChange={(e) => {
                        const selectedId = e.target.value;
                        const selectedUser = usuariosCumplimiento.find((item) => String(item.id) === selectedId);
                        setAsigUsuarioId(selectedId);
                        setAsigTrabajadorRut(selectedUser?.trabajador_rut || selectedUser?.usuario || '');
                        setAsigTrabajadorNombre(selectedUser?.nombre || selectedUser?.usuario || '');
                      }}
                      className="w-full border border-slate-250 rounded-xl p-2.5 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-primary"
                    >
                      <option value="">-- Seleccione un usuario --</option>
                      {usuariosCumplimiento.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.nombre || item.usuario} · {item.cargo || item.usuario}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-bold uppercase text-slate-550 block">Formulario exigido</label>
                    <select
                      value={asigFormularioId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAsigFormType(val);
                        setAsigFormularioId(val);
                        const selectedForm = formularios.find((form) => String(form.id) === val);
                        setAsigRegistroNombre(selectedForm?.titulo || '');
                      }}
                      className="w-full border border-slate-250 rounded-xl p-2.5 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-primary"
                    >
                      <option value="">-- Seleccione un Formulario --</option>
                      {formularios.length > 0 && (
                        <optgroup label="Formularios del Sistema">
                          {formularios.map((f) => (
                            <option key={f.id} value={f.id}>{f.codigo ? `${f.codigo} · ` : ''}{f.titulo}</option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-bold uppercase text-slate-550 block">Frecuencia de Cumplimiento</label>
                    <select
                      value={asigFrecuencia}
                      onChange={(e) => setAsigFrecuencia(e.target.value)}
                      className="w-full border border-slate-250 rounded-xl p-2.5 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-primary"
                    >
                      <option value="Diario">Diario</option>
                      <option value="Semanal">Semanal</option>
                      <option value="Mensual">Mensual</option>
                    </select>
                    {asigFrecuencia === 'Diario' && (
                      <p className="text-[9px] leading-relaxed text-slate-500 pt-1">
                        Lunes a viernes serán obligatorios. Sábados y domingos podrán registrarse, pero serán opcionales y no reducirán el indicador.
                      </p>
                    )}
                  </div>

                  <div className={`grid gap-3 ${asigFrecuencia === 'Diario' ? 'grid-cols-1' : 'grid-cols-2'}`}>
                    {asigFrecuencia === 'Semanal' && (
                      <label className="space-y-1">
                        <span className="text-[9px] font-bold uppercase text-slate-550 block">Día de aviso</span>
                        <select value={asigDiaSemana} onChange={(e) => setAsigDiaSemana(e.target.value)} className="w-full border border-slate-250 rounded-xl p-2.5 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-primary">
                          <option value="1">Lunes</option><option value="2">Martes</option><option value="3">Miércoles</option><option value="4">Jueves</option><option value="5">Viernes</option>
                        </select>
                      </label>
                    )}
                    {asigFrecuencia === 'Mensual' && (
                      <label className="space-y-1">
                        <span className="text-[9px] font-bold uppercase text-slate-550 block">Día del mes</span>
                        <input type="number" min="1" max="28" value={asigDiaMes} onChange={(e) => setAsigDiaMes(e.target.value)} className="w-full border border-slate-250 rounded-xl p-2.5 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-primary" />
                      </label>
                    )}
                    <label className="space-y-1">
                      <span className="text-[9px] font-bold uppercase text-slate-550 block">Hora límite</span>
                      <input type="time" value={asigHoraLimite} onChange={(e) => setAsigHoraLimite(e.target.value)} className="w-full border border-slate-250 rounded-xl p-2.5 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-primary" />
                    </label>
                  </div>

                  <label className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-[10px] font-semibold text-blue-900">
                    <input type="checkbox" checked={asigNotificar} onChange={(e) => setAsigNotificar(e.target.checked)} className="mt-0.5" />
                    <span>Avisar si el formulario continúa pendiente al llegar la fecha y hora configuradas.</span>
                  </label>

                  <button
                    onClick={handleSaveAsignacion}
                    disabled={savingForm}
                    className="w-full bg-primary hover:bg-primary-hover text-white text-xs font-bold py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {savingForm ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    <span>Asignar Requisito</span>
                  </button>
                </div>

                {/* Listado de Asignaciones Existentes */}
                <div className="lg:col-span-7 space-y-3">
                  <span className="text-[10px] font-black uppercase text-slate-450 tracking-wider block">Asignaciones Activas</span>
                  
                  {asignacionesCumplimiento.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400 italic bg-slate-50 border border-dashed rounded-2xl">
                      No hay asignaciones de registros operacionales cargadas en el sistema.
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                      <div className="max-h-[500px] overflow-y-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-655 font-bold text-[9px] uppercase tracking-wider select-none sticky top-0 z-10">
                              <th className="p-3">Trabajador</th>
                              <th className="p-3">Registro Operacional</th>
                              <th className="p-3">Frecuencia</th>
                              <th className="p-3 w-16 text-center">Acciones</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-150 font-semibold text-slate-700">
                            {asignacionesCumplimiento.map((a) => (
                              <tr key={a.id} className="hover:bg-slate-55">
                                <td className="p-3">
                                  <span className="block font-bold text-slate-800 uppercase">{a.trabajador_nombre}</span>
                                  <span className="block text-[10px] text-slate-450 font-mono">{a.trabajador_rut}</span>
                                </td>
                                <td className="p-3 uppercase text-slate-800">{a.registro_nombre}</td>
                                <td className="p-3">
                                  <span className="text-[9px] font-black uppercase bg-slate-100 text-slate-550 px-2 py-0.5 rounded-md">
                                    {a.frecuencia}
                                  </span>
                                  <span className="mt-1 block text-[9px] text-slate-500">
                                    {a.frecuencia === 'Semanal' ? `${['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][Number(a.dia_semana ?? 4)]} · ` : a.frecuencia === 'Mensual' ? `Día ${a.dia_mes ?? 20} · ` : ''}{String(a.hora_limite || '17:00').slice(0, 5)}{a.notificar_pendiente === false ? ' · Sin aviso' : ''}
                                  </span>
                                </td>
                                <td className="p-3 text-center">
                                  <button
                                    onClick={() => handleDeleteAsignacion(a.id)}
                                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-xl transition cursor-pointer"
                                    title="Eliminar asignación"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : cumplimientoSubTab === 'estadisticas' ? (
              /* NUEVA PESTAÑA: ESTADISTICAS */
              <div className="space-y-6 animate-in fade-in duration-300">
                {/* BARRA DE HERRAMIENTAS DE ESTADISTICAS */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-50 p-4 border border-slate-200 rounded-2xl">
                  {/* Selector Filtro Individual */}
                  <div className="flex items-center gap-2">
                    <label className="text-[10px] font-black uppercase text-slate-500">Filtrar Trabajador:</label>
                    <select
                      value={statsWorkerFilter}
                      onChange={(e) => setStatsWorkerFilter(e.target.value)}
                      className="bg-white border border-slate-250 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-primary cursor-pointer shadow-3xs"
                    >
                      <option value="all">-- Todos los Trabajadores --</option>
                      {Array.from(new Set(asignacionesCumplimiento.map(a => `${a.trabajador_rut}|${a.trabajador_nombre}`))).map(str => {
                        const [rut, nombre] = str.split('|');
                        return <option key={rut} value={rut}>{nombre} ({rut})</option>;
                      })}
                    </select>
                  </div>

                  {/* Acciones de Reporte */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadPdfReport}
                      className="flex items-center gap-1.5 bg-slate-850 hover:bg-slate-900 text-white text-xs font-extrabold px-3 py-2 rounded-xl transition cursor-pointer shadow-3xs"
                    >
                      <Download className="w-4 h-4" />
                      <span>Descargar Informe Semanal (PDF)</span>
                    </button>
                  </div>
                </div>

                {/* COMPUTAR DATOS */}
                {(() => {
                  const weekDates = getWeekDates(currentWeekStart);
                  const weekDateStrings = weekDates.map(d => formatDateYYYYMMDD(d));
                  
                  const calcAsignacionesStats = asignacionesCumplimiento.map(a => {
                    let slotsRequeridos = 1;
                    let slotsCumplidos = 0;
                    
                    if (a.frecuencia === 'Diario') {
                      const mandatoryDates = weekDates.filter(isDailyMandatoryDate);
                      slotsRequeridos = mandatoryDates.length;
                      mandatoryDates.forEach((date) => {
                        const dateStr = formatDateYYYYMMDD(date);
                        let hasLog = registrosCumplimientoLog.some(l => l.asignacion_id === a.id && l.fecha_cumplimiento === dateStr && l.estado === 'Cumple');
                        if (!hasLog) {
                          const matchingForm = getAssignedForm(a);
                          if (matchingForm) {
                            hasLog = respuestas.some(r => 
                              r.formulario_id === matchingForm.id && 
                              (r.inspector || '').trim().toLowerCase() === a.trabajador_nombre.trim().toLowerCase() && 
                              r.created_at && r.created_at.split('T')[0] === dateStr
                            );
                          }
                        }
                        if (hasLog) slotsCumplidos++;
                      });
                    } else if (a.frecuencia === 'Semanal') {
                      slotsRequeridos = 1;
                      let hasLog = registrosCumplimientoLog.some(l => l.asignacion_id === a.id && weekDateStrings.includes(l.fecha_cumplimiento) && l.estado === 'Cumple');
                      if (!hasLog) {
                        const matchingForm = getAssignedForm(a);
                        if (matchingForm) {
                          hasLog = respuestas.some(r => 
                            r.formulario_id === matchingForm.id && 
                            (r.inspector || '').trim().toLowerCase() === a.trabajador_nombre.trim().toLowerCase() && 
                            r.created_at && weekDateStrings.includes(r.created_at.split('T')[0])
                          );
                        }
                      }
                      if (hasLog) slotsCumplidos = 1;
                    } else if (a.frecuencia === 'Mensual') {
                      slotsRequeridos = 1;
                      const currentMonthPrefix = `${weekDates[0].getFullYear()}-${String(weekDates[0].getMonth() + 1).padStart(2, '0')}`;
                      let hasLog = registrosCumplimientoLog.some(l => l.asignacion_id === a.id && l.fecha_cumplimiento.startsWith(currentMonthPrefix) && l.estado === 'Cumple');
                      if (!hasLog) {
                        const matchingForm = getAssignedForm(a);
                        if (matchingForm) {
                          hasLog = respuestas.some(r => 
                            r.formulario_id === matchingForm.id && 
                            (r.inspector || '').trim().toLowerCase() === a.trabajador_nombre.trim().toLowerCase() && 
                            r.created_at && r.created_at.split('T')[0].startsWith(currentMonthPrefix)
                          );
                        }
                      }
                      if (hasLog) slotsCumplidos = 1;
                    }
                    
                    const pct = slotsRequeridos > 0 ? Math.round((slotsCumplidos / slotsRequeridos) * 100) : 0;
                    return { ...a, slotsRequeridos, slotsCumplidos, pct };
                  });

                  const statsByWorker = {};
                  calcAsignacionesStats.forEach(a => {
                    if (!statsByWorker[a.trabajador_rut]) {
                      statsByWorker[a.trabajador_rut] = {
                        rut: a.trabajador_rut,
                        nombre: a.trabajador_nombre,
                        reqs: [],
                        totalRequeridos: 0,
                        totalCumplidos: 0
                      };
                    }
                    statsByWorker[a.trabajador_rut].reqs.push(a);
                    statsByWorker[a.trabajador_rut].totalRequeridos += a.slotsRequeridos;
                    statsByWorker[a.trabajador_rut].totalCumplidos += a.slotsCumplidos;
                  });

                  const workerStatsList = Object.values(statsByWorker).map(w => {
                    const pct = w.totalRequeridos > 0 ? Math.round((w.totalCumplidos / w.totalRequeridos) * 100) : 0;
                    return { ...w, pct };
                  });

                  // Global stats
                  const totalGlobalReq = calcAsignacionesStats.reduce((sum, a) => sum + a.slotsRequeridos, 0);
                  const totalGlobalCumple = calcAsignacionesStats.reduce((sum, a) => sum + a.slotsCumplidos, 0);
                  const globalPct = totalGlobalReq > 0 ? Math.round((totalGlobalCumple / totalGlobalReq) * 100) : 0;

                  // Filtered selection
                  const selectedWorkerData = statsWorkerFilter !== 'all' ? workerStatsList.find(w => w.rut === statsWorkerFilter) : null;

                  return (
                    <div className="space-y-6">
                      {/* VISTA RESUMEN GLOBAL */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {/* Gauge Tasa Cumplimiento */}
                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex items-center gap-4">
                          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                            <svg className="w-full h-full transform -rotate-90">
                              <circle cx="32" cy="32" r="28" className="text-slate-200" strokeWidth="6" fill="transparent" />
                              <circle cx="32" cy="32" r="28" className="text-primary transition-all" strokeWidth="6" fill="transparent" strokeDasharray={2 * Math.PI * 28} strokeDashoffset={2 * Math.PI * 28 * (1 - (selectedWorkerData ? selectedWorkerData.pct : globalPct) / 100)} stroke="currentColor" />
                            </svg>
                            <span className="absolute font-black text-xs text-slate-800">{selectedWorkerData ? selectedWorkerData.pct : globalPct}%</span>
                          </div>
                          <div>
                            <span className="block text-[9px] font-black text-slate-400 uppercase tracking-wider">
                              {selectedWorkerData ? 'CUMPLIMIENTO TRABAJADOR' : 'TASA GLOBAL DE CUMPLIMIENTO'}
                            </span>
                            <span className="block text-base font-black text-slate-800 mt-0.5">
                              {selectedWorkerData ? `${selectedWorkerData.totalCumplidos} / ${selectedWorkerData.totalRequeridos}` : `${totalGlobalCumple} / ${totalGlobalReq}`} Cumplidos
                            </span>
                            <span className="text-[9px] text-slate-500 font-bold block mt-0.5">
                              {selectedWorkerData ? `Requisitos asignados a ${selectedWorkerData.nombre}` : `Promedio del total de la empresa para esta semana`}
                            </span>
                          </div>
                        </div>

                        {/* Asignaciones Totales */}
                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex items-center gap-4">
                          <div className="p-3.5 bg-slate-200/50 rounded-2xl text-slate-700 shrink-0">
                            <Layers className="w-6 h-6" />
                          </div>
                          <div>
                            <span className="block text-[9px] font-black text-slate-400 uppercase tracking-wider">REQUISITOS ASIGNADOS</span>
                            <span className="block text-base font-black text-slate-800 mt-0.5">
                              {selectedWorkerData ? selectedWorkerData.reqs.length : calcAsignacionesStats.length} Registros Activos
                            </span>
                            <span className="text-[9px] text-slate-500 font-bold">Asignaciones en seguimiento</span>
                          </div>
                        </div>

                        {/* Total respuestas recibidas */}
                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex items-center gap-4">
                          <div className="p-3.5 bg-emerald-100 text-emerald-700 rounded-2xl shrink-0">
                            <CheckCircle2 className="w-6 h-6" />
                          </div>
                          <div>
                            <span className="block text-[9px] font-black text-slate-400 uppercase tracking-wider">FORMULARIOS ENVIADOS</span>
                            <span className="block text-base font-black text-slate-800 mt-0.5">
                              {respuestas.length} Registros Digitales
                            </span>
                            <span className="text-[9px] text-slate-500 font-bold">Total histórico en base de datos</span>
                          </div>
                        </div>
                      </div>

                      {/* VISTA PRINCIPAL O FILTRADA */}
                      {statsWorkerFilter === 'all' ? (
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                          {/* RANKING DE TRABAJADORES */}
                          <div className="lg:col-span-2 space-y-4">
                            <h4 className="font-extrabold text-[10px] text-slate-500 uppercase tracking-wider">Ranking de Cumplimiento de Personal</h4>
                            {workerStatsList.length === 0 ? (
                              <p className="text-xs text-slate-400 italic bg-slate-50 border border-dashed rounded-2xl p-6 text-center">No hay asignaciones para calcular estadísticas.</p>
                            ) : (
                              <div className="space-y-2">
                                {workerStatsList.map(w => (
                                  <div key={w.rut} className="bg-white border border-slate-150 rounded-2xl p-4 shadow-3xs flex items-center justify-between gap-4 hover:border-primary/50 transition">
                                    <div className="flex-1">
                                      <span className="block text-xs font-black text-slate-800 uppercase">{w.nombre}</span>
                                      <span className="block text-[9px] text-slate-400 font-mono mt-0.5">{w.rut}</span>
                                    </div>
                                    <div className="w-1/3 flex items-center gap-3">
                                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                        <div className={`h-full rounded-full transition-all ${w.pct >= 85 ? 'bg-emerald-500' : w.pct >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`} style={{ width: `${w.pct}%` }}></div>
                                      </div>
                                      <span className="text-xs font-black text-slate-700 min-w-[32px] text-right">{w.pct}%</span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setStatsWorkerFilter(w.rut)}
                                      className="text-[10px] font-black uppercase text-primary hover:underline cursor-pointer"
                                    >
                                      Detalles
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* CONFIGURACIÓN DE ENVÍO PROGRAMADO */}
                          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
                            <span className="text-[10px] font-black uppercase text-slate-450 tracking-wider block">Programar Informe Mensual</span>
                            <p className="text-[10px] text-slate-500 leading-relaxed font-bold">
                              Configura el envío automático del informe consolidado de cumplimiento mensual el primer día de cada mes.
                            </p>
                            
                            <div className="space-y-1">
                              <label className="text-[9px] font-bold uppercase text-slate-550 block">Correos Destinatarios (Separados por coma)</label>
                              <input
                                type="text"
                                placeholder="ej: prevencion@empresa.com, gerencia@empresa.com"
                                value={scheduledReportEmails}
                                onChange={(e) => setScheduledReportEmails(e.target.value)}
                                className="w-full bg-white border border-slate-250 rounded-xl p-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-primary"
                              />
                            </div>

                            <label className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl p-3 shadow-3xs cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={isScheduledActive}
                                onChange={(e) => setIsScheduledActive(e.target.checked)}
                                className="w-4 h-4 rounded-md text-primary focus:ring-primary border-slate-300"
                              />
                              <span className="text-xs font-bold text-slate-700">Activar Envío Programado</span>
                            </label>

                            <button
                              type="button"
                              onClick={handleSaveScheduledConfig}
                              disabled={loadingSchedule}
                              className="w-full bg-primary hover:bg-primary-hover text-white text-xs font-extrabold py-2.5 rounded-xl transition cursor-pointer shadow-3xs"
                            >
                              {loadingSchedule ? 'Guardando...' : 'Guardar Programación'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* VISTA DETALLE DEL TRABAJADOR SELECCIONADO */
                        <div className="space-y-4 animate-in slide-in-from-right duration-250">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <button
                              type="button"
                              onClick={() => setStatsWorkerFilter('all')}
                              className="text-[10px] font-black uppercase text-slate-550 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
                            >
                              <ChevronLeft className="w-4 h-4" />
                              Volver al Ranking General
                            </button>
                            <h4 className="font-extrabold text-[10px] text-slate-500 uppercase">Detalle de Cumplimiento</h4>
                          </div>

                          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-3xs">
                            <div className="border-b border-slate-100 pb-2">
                              <h3 className="font-black text-sm text-slate-800 uppercase leading-snug">{selectedWorkerData?.nombre}</h3>
                              <span className="text-[10px] text-slate-450 font-mono block mt-0.5">{selectedWorkerData?.rut}</span>
                            </div>

                            <div className="space-y-4">
                              {selectedWorkerData?.reqs.map(r => (
                                <div key={r.id} className="border border-slate-150 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50/50">
                                  <div>
                                    <span className="block font-black text-xs text-slate-800 uppercase">{r.registro_nombre}</span>
                                    <div className="flex gap-2 items-center mt-1">
                                      <span className="inline-block text-[8px] font-black uppercase bg-slate-150 text-slate-550 px-1.5 py-0.5 rounded-md">
                                        {r.frecuencia}
                                      </span>
                                      <span className="text-[10px] font-bold text-slate-500">
                                        {r.slotsCumplidos} de {r.slotsRequeridos} cumplidos
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-3 w-full sm:w-1/3">
                                    <div className="flex-1 h-2 bg-slate-200/50 rounded-full overflow-hidden">
                                      <div className={`h-full rounded-full transition-all ${r.pct >= 80 ? 'bg-emerald-500' : r.pct >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`} style={{ width: `${r.pct}%` }}></div>
                                    </div>
                                    <span className="text-xs font-black text-slate-700">{r.pct}%</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            ) : (
              /* SEGUIMIENTO / MATRIZ DE CONTROL */
              <div className="space-y-4">
                {/* Filtro por Persona y Selector de Semana */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 bg-slate-50 p-4 border border-slate-200 rounded-2xl">
                  <div className="flex-1 min-w-[250px]">
                    <label className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">Buscar por Persona / RUT</label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Escribe el nombre o RUT del trabajador..."
                        value={complianceSearch}
                        onChange={(e) => setComplianceSearch(e.target.value)}
                        className="w-full bg-white border border-slate-250 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold text-slate-700 placeholder-slate-455 focus:outline-none focus:border-primary shadow-2xs"
                      />
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    </div>
                  </div>

                  {/* Selector de Semana */}
                  <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl p-1 shadow-2xs">
                    <button
                      type="button"
                      onClick={() => {
                        const prev = new Date(currentWeekStart);
                        prev.setDate(prev.getDate() - 7);
                        setCurrentWeekStart(prev);
                      }}
                      className="p-1.5 hover:bg-slate-100 rounded-xl text-slate-500 transition cursor-pointer"
                      title="Semana anterior"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-[10px] font-black uppercase text-slate-650 px-2 min-w-[170px] text-center select-none">
                      Semana: {getWeekDates(currentWeekStart)[0].toLocaleDateString('es-CL', {day: 'numeric', month: 'short'})} - {getWeekDates(currentWeekStart)[6].toLocaleDateString('es-CL', {day: 'numeric', month: 'short'})}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = new Date(currentWeekStart);
                        next.setDate(next.getDate() + 7);
                        setCurrentWeekStart(next);
                      }}
                      className="p-1.5 hover:bg-slate-100 rounded-xl text-slate-500 transition cursor-pointer"
                      title="Semana siguiente"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const d = new Date();
                        const day = d.getDay();
                        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
                        const monday = new Date(d.setDate(diff));
                        monday.setHours(0,0,0,0);
                        setCurrentWeekStart(monday);
                      }}
                      className="px-2.5 py-1.5 hover:bg-slate-100 rounded-xl text-primary text-[9px] font-black uppercase transition cursor-pointer border border-primary/20"
                      title="Volver a la semana actual"
                    >
                      Hoy
                    </button>
                  </div>

                  {/* Leyenda */}
                  <div className="flex items-center gap-3 text-[9px] font-black uppercase text-slate-500 shrink-0 mb-1.5 md:mb-0">
                    <div className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 block"></span>
                      <span>Cumple</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 block"></span>
                      <span>No Cumple</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-400 block"></span>
                      <span>N/A</span>
                    </div>
                  </div>
                </div>

                {asignacionesCumplimiento.length === 0 ? (
                  <div className="p-12 text-center text-xs text-slate-400 italic bg-white border border-dashed rounded-2xl">
                    No tienes asignaciones de registros. Ve a la pestaña "Asignar Registro Operacional" para empezar.
                  </div>
                ) : asignacionesCumplimiento.filter(a => {
                  const term = complianceSearch.trim().toLowerCase();
                  if (!term) return true;
                  return (a.trabajador_nombre || '').toLowerCase().includes(term) || (a.trabajador_rut || '').toLowerCase().includes(term);
                }).length === 0 ? (
                  <div className="p-12 text-center text-xs text-slate-400 italic bg-white border border-dashed rounded-2xl">
                    No se encontraron trabajadores que coincidan con el término de búsqueda.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-2xl overflow-x-auto bg-white">
                    <table className="w-full text-left text-xs border-collapse min-w-[900px]">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-655 font-bold text-[9px] uppercase tracking-wider select-none">
                          <th className="p-3 w-64">Trabajador</th>
                          <th className="p-3 w-48">Registro / Frec.</th>
                          {getWeekDates(currentWeekStart).map((date, idx) => (
                            <th key={idx} className="p-3 text-center w-24">
                              {getDayLabel(date)}
                            </th>
                          ))}
                          <th className="p-3 w-20 text-center">Historial</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-150 font-semibold text-slate-700">
                        {(() => {
                          // 1. Filtrar asignaciones
                          const filteredAsignaciones = asignacionesCumplimiento.filter((a) => {
                            const term = complianceSearch.trim().toLowerCase();
                            if (!term) return true;
                            return (
                              (a.trabajador_nombre || '').toLowerCase().includes(term) ||
                              (a.trabajador_rut || '').toLowerCase().includes(term)
                            );
                          });

                          // 2. Agrupar por trabajador (rut)
                          const workerMap = new Map();
                          filteredAsignaciones.forEach((a) => {
                            const key = a.trabajador_rut || 'sin_rut';
                            if (!workerMap.has(key)) {
                              workerMap.set(key, {
                                rut: a.trabajador_rut,
                                nombre: a.trabajador_nombre,
                                items: []
                              });
                            }
                            workerMap.get(key).items.push(a);
                          });
                          const groupedList = Array.from(workerMap.values());

                          return groupedList.flatMap((worker) => {
                            return worker.items.map((a, idx) => {
                              return (
                                <tr key={a.id} className="hover:bg-slate-50/50">
                                  {idx === 0 && (
                                    <td className="p-3 align-middle border-r border-slate-100 bg-slate-50/10 w-64" rowSpan={worker.items.length}>
                                      <span className="block font-bold text-slate-800 uppercase leading-snug">{worker.nombre}</span>
                                      <span className="block text-[9px] text-slate-450 font-mono mt-0.5">{worker.rut}</span>
                                    </td>
                                  )}
                                  <td className="p-3">
                                    <span className="block uppercase text-slate-850 truncate leading-snug max-w-[170px]" title={a.registro_nombre}>
                                      {a.registro_nombre}
                                    </span>
                                    <span className="inline-block text-[8px] font-black uppercase bg-slate-100 text-slate-550 px-1.5 py-0.5 rounded-md mt-1">
                                      {a.frecuencia}
                                    </span>
                                  </td>
                                  {getWeekDates(currentWeekStart).map((date, dayIdx) => {
                                    const dateStr = formatDateYYYYMMDD(date);
                                    const isOptionalDailyDate = a.frecuencia === 'Diario' && !isDailyMandatoryDate(date);
                                    
                                    // 1. Buscar log manual
                                    let log = null;
                                    
                                    if (a.frecuencia === 'Semanal') {
                                      const weekDatesArr = getWeekDates(currentWeekStart).map(d => formatDateYYYYMMDD(d));
                                      log = registrosCumplimientoLog.find(l => l.asignacion_id === a.id && weekDatesArr.includes(l.fecha_cumplimiento));
                                    } else if (a.frecuencia === 'Mensual') {
                                      const monthPrefix = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                                      log = registrosCumplimientoLog.find(l => l.asignacion_id === a.id && l.fecha_cumplimiento.startsWith(monthPrefix));
                                    } else {
                                      // Diario
                                      log = registrosCumplimientoLog.find(l => l.asignacion_id === a.id && l.fecha_cumplimiento === dateStr);
                                    }
                                    
                                    // 2. Buscar si hay respuesta automática si no hay log manual
                                    if (!log) {
                                      const matchingForm = getAssignedForm(a);
                                      if (matchingForm) {
                                        if (a.frecuencia === 'Semanal') {
                                          const weekDatesArr = getWeekDates(currentWeekStart).map(d => formatDateYYYYMMDD(d));
                                          const autoResp = respuestas.find(r => 
                                            r.formulario_id === matchingForm.id && 
                                            (r.inspector || '').trim().toLowerCase() === a.trabajador_nombre.trim().toLowerCase() && 
                                            r.created_at && weekDatesArr.includes(r.created_at.split('T')[0])
                                          );
                                          if (autoResp) {
                                            log = {
                                              estado: 'Cumple',
                                              observaciones: 'COMPLETADO SEMANALMENTE (FORMULARIO ENVIADO)',
                                              autoGenerated: true,
                                              fecha_cumplimiento: autoResp.created_at.split('T')[0]
                                            };
                                          }
                                        } else if (a.frecuencia === 'Mensual') {
                                          const monthPrefix = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                                          const autoResp = respuestas.find(r => 
                                            r.formulario_id === matchingForm.id && 
                                            (r.inspector || '').trim().toLowerCase() === a.trabajador_nombre.trim().toLowerCase() && 
                                            r.created_at && r.created_at.split('T')[0].startsWith(monthPrefix)
                                          );
                                          if (autoResp) {
                                            log = {
                                              estado: 'Cumple',
                                              observaciones: 'COMPLETADO MENSUALMENTE (FORMULARIO ENVIADO)',
                                              autoGenerated: true,
                                              fecha_cumplimiento: autoResp.created_at.split('T')[0]
                                            };
                                          }
                                        } else {
                                          // Diario
                                          const autoResp = respuestas.find(r => 
                                            r.formulario_id === matchingForm.id && 
                                            (r.inspector || '').trim().toLowerCase() === a.trabajador_nombre.trim().toLowerCase() && 
                                            r.created_at && r.created_at.split('T')[0] === dateStr
                                          );
                                          if (autoResp) {
                                            log = {
                                              estado: 'Cumple',
                                              observaciones: 'COMPLETADO DIARIAMENTE (FORMULARIO ENVIADO)',
                                              autoGenerated: true,
                                              fecha_cumplimiento: dateStr
                                            };
                                          }
                                        }
                                      }
                                    }

                                    return (
                                      <td key={dayIdx} className="p-3 text-center align-middle">
                                        {log ? (
                                          log.estado === 'Cumple' ? (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                if (log.autoGenerated) {
                                                  notify("Este registro se marcó de forma automática al completar el formulario.");
                                                  return;
                                                }
                                                setSelectedAsigForLog(a);
                                                setLogFecha(dateStr);
                                                setLogEstado(log.estado);
                                                setLogObservaciones(log.observaciones || '');
                                                setShowLogModal(true);
                                              }}
                                              title={log.autoGenerated ? "Cumple - Completado automáticamente al llenar el formulario." : `Cumple - Observaciones: ${log.observaciones || 'Ninguna'}. Click para editar.`}
                                              className={`w-7 h-7 rounded-full bg-emerald-100 ${log.autoGenerated ? 'cursor-default' : 'hover:bg-emerald-250'} border border-emerald-350 text-emerald-700 flex items-center justify-center mx-auto shadow-3xs font-black transition-all`}
                                            >
                                              ✓
                                            </button>
                                          ) : log.estado === 'No Cumple' ? (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setSelectedAsigForLog(a);
                                                setLogFecha(dateStr);
                                                setLogEstado(log.estado);
                                                setLogObservaciones(log.observaciones || '');
                                                setShowLogModal(true);
                                              }}
                                              title={`No Cumple - Observaciones: ${log.observaciones || 'Ninguna'}. Click para editar.`}
                                              className="w-7 h-7 rounded-full bg-rose-100 hover:bg-rose-200 border border-rose-350 text-rose-700 flex items-center justify-center mx-auto shadow-3xs font-black transition-all"
                                            >
                                              ✗
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setSelectedAsigForLog(a);
                                                setLogFecha(dateStr);
                                                setLogEstado(log.estado);
                                                setLogObservaciones(log.observaciones || '');
                                                setShowLogModal(true);
                                              }}
                                              title={`N/A - Click para editar.`}
                                              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 border border-slate-250 text-slate-500 flex items-center justify-center mx-auto shadow-3xs font-bold transition-all"
                                            >
                                              -
                                            </button>
                                          )
                                        ) : (
                                          <div className="flex flex-col items-center gap-1">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setSelectedAsigForLog(a);
                                                setLogFecha(dateStr);
                                                setLogEstado('Cumple');
                                                setLogObservaciones('');
                                                setShowLogModal(true);
                                              }}
                                              title={isOptionalDailyDate ? 'Registro opcional: no afecta el indicador de cumplimiento' : 'Registrar cumplimiento obligatorio para este día'}
                                              className={`w-7 h-7 rounded-full flex items-center justify-center mx-auto cursor-pointer transition-all font-bold ${isOptionalDailyDate ? 'bg-sky-50 hover:bg-sky-100 border border-dashed border-sky-300 text-sky-600' : 'bg-slate-50 hover:bg-slate-200 border border-slate-200 text-slate-400 hover:text-slate-700'}`}
                                            >
                                              +
                                            </button>
                                            {isOptionalDailyDate && <span className="text-[7px] font-black uppercase text-sky-600">Opcional</span>}
                                          </div>
                                        )}
                                      </td>
                                    );
                                  })}
                                  <td className="p-3 text-center align-middle">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedAsigForHistory(a);
                                        setShowHistoryModal(true);
                                      }}
                                      title="Ver historial completo"
                                      className="p-1.5 hover:bg-slate-100 rounded-xl text-primary transition cursor-pointer inline-flex items-center justify-center"
                                    >
                                      <Eye className="w-4 h-4" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            });
                          });
                        })()}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL: REGISTRAR CUMPLIMIENTO LOG ================= */}
      {showLogModal && selectedAsigForLog && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-md p-4 sm:p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto my-auto">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1">
                <span>Registrar Verificación</span>
              </h3>
              <button onClick={() => setShowLogModal(false)} className="text-slate-400 hover:text-slate-650 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-[11px] font-bold text-slate-600 space-y-1">
                <p><span className="text-slate-400 uppercase">Trabajador:</span> {selectedAsigForLog.trabajador_nombre.toUpperCase()} ({selectedAsigForLog.trabajador_rut})</p>
                <p><span className="text-slate-400 uppercase">Registro:</span> {selectedAsigForLog.registro_nombre.toUpperCase()}</p>
                <p><span className="text-slate-400 uppercase">Frecuencia:</span> {selectedAsigForLog.frecuencia.toUpperCase()}</p>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase text-slate-500 block">Fecha del Registro</label>
                <input 
                  type="date"
                  value={logFecha}
                  onChange={(e) => setLogFecha(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2 bg-white font-bold"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase text-slate-500 block">Evaluación / Estado</label>
                <div className="grid grid-cols-3 gap-2">
                  {['Cumple', 'No Cumple', 'N/A'].map((est) => (
                    <button
                      key={est}
                      type="button"
                      onClick={() => setLogEstado(est)}
                      className={`py-2 rounded-xl border text-[10px] font-black uppercase transition cursor-pointer ${
                        logEstado === est 
                          ? 'bg-primary text-white border-primary shadow-xs' 
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {est}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase text-slate-500 block">Observaciones / Detalles</label>
                <textarea
                  placeholder="Detalles sobre el cumplimiento, notas adicionales, etc."
                  value={logObservaciones}
                  onChange={(e) => setLogObservaciones(e.target.value)}
                  rows="3"
                  className="w-full border border-slate-200 rounded-xl p-2.5 bg-white font-semibold text-slate-700 focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  onClick={() => setShowLogModal(false)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-4 py-2.5 rounded-xl transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSaveCumplimientoLog}
                  disabled={savingForm}
                  className="bg-primary hover:bg-primary-hover text-white text-xs font-bold px-5 py-2.5 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  {savingForm ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Guardar Registro</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: VER HISTORIAL DE CUMPLIMIENTOS ================= */}
      {showHistoryModal && selectedAsigForHistory && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-lg p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 flex flex-col max-h-[85vh]">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100 shrink-0">
              <h3 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1">
                <span>Historial de Cumplimiento</span>
              </h3>
              <button onClick={() => setShowHistoryModal(false)} className="text-slate-400 hover:text-slate-650 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-[11px] font-bold text-slate-600 space-y-1 shrink-0 mb-4">
              <p><span className="text-slate-400 uppercase">Trabajador:</span> {selectedAsigForHistory.trabajador_nombre.toUpperCase()} ({selectedAsigForHistory.trabajador_rut})</p>
              <p><span className="text-slate-400 uppercase">Registro:</span> {selectedAsigForHistory.registro_nombre.toUpperCase()}</p>
              <p><span className="text-slate-400 uppercase">Frecuencia:</span> {selectedAsigForHistory.frecuencia.toUpperCase()}</p>
            </div>

            <div className="flex-1 overflow-y-auto pr-1 space-y-3">
              {registrosCumplimientoLog.filter(l => l.asignacion_id === selectedAsigForHistory.id).length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-450 italic">
                  No hay registros de cumplimiento cargados para esta asignación aún.
                </div>
              ) : (
                registrosCumplimientoLog
                  .filter(l => l.asignacion_id === selectedAsigForHistory.id)
                  .map((log) => (
                    <div key={log.id} className="border border-slate-150 rounded-2xl p-4 bg-slate-50/20 text-xs font-semibold text-slate-700 space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="font-mono text-slate-600 font-bold">{new Date(log.fecha_cumplimiento + 'T00:00:00').toLocaleDateString()}</span>
                        <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                          log.estado === 'Cumple' 
                            ? 'bg-emerald-50 text-emerald-600 border-emerald-250' 
                            : log.estado === 'No Cumple' 
                              ? 'bg-rose-50 text-rose-600 border-rose-250' 
                              : 'bg-slate-50 text-slate-550 border-slate-200'
                        }`}>
                          {log.estado}
                        </span>
                      </div>
                      {log.observaciones && (
                        <p className="text-[11px] text-slate-500 font-normal leading-relaxed bg-white border rounded-xl p-2.5">
                          {log.observaciones}
                        </p>
                      )}
                      <div className="flex justify-between text-[9px] font-bold uppercase text-slate-400 pt-1">
                        <span>Verificado por: {log.verificado_por}</span>
                        <span>Registrado: {new Date(log.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))
              )}
            </div>

            <div className="flex justify-end pt-3 border-t shrink-0 mt-4">
              <button
                onClick={() => setShowHistoryModal(false)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= APARTADO: GENERAR QR OPERACIONAL ================= */}
      {activeSection === 'generar_qr' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="bg-white p-6 border border-slate-200 rounded-2xl shadow-xs space-y-3">
            <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
              <QrCode className="w-5 h-5 text-primary" />
              <span>Generación de Códigos QR Operacionales</span>
            </h3>
            <p className="text-xs text-slate-500">
              Genera Códigos QR vinculados a grupos de registros operacionales para pegar en faena (Charlas de 5 min, Checklists de Maquinaria, AST).
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              <div className="space-y-4">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-700 border-b pb-2">1. Configurar Agrupación para Código QR</h4>
                
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Obra / Faena Destino</label>
                  <select className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 bg-white">
                    <option value="">-- Toda la Empresa / Sin Obra Fija --</option>
                    {obrasList.map(o => <option key={o.nombre} value={o.nombre}>{o.nombre}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Agrupación de Registro Operacional</label>
                  <select className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 bg-white">
                    <option value="charlas">👥 Grupo Charlas de 5 Minutos Diarias</option>
                    <option value="ast">⚠️ Grupo Análisis Seguro de Trabajo (AST)</option>
                    <option value="epp">🛡️ Grupo Chequeo EPP e Inspección Terreno</option>
                    <option value="maquinaria">🚜 Grupo Checklists Maquinaria y Equipos</option>
                  </select>
                </div>

                <button
                  onClick={() => notify('Código QR Operacional generado con éxito. Listo para imprimir o descargar.')}
                  className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3 rounded-xl text-xs flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Generar Código QR Imprimible</span>
                </button>
              </div>

              {/* Vista previa del QR */}
              <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col items-center justify-center text-center space-y-4">
                <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm">
                  <QrCode className="w-32 h-32 text-slate-800" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold bg-blue-100 text-blue-900 px-3 py-1 rounded-full uppercase tracking-wider">
                    QR Operacional Activo
                  </span>
                  <h5 className="font-extrabold text-slate-800 text-xs mt-2">Acceso Rápido Registros de Terreno</h5>
                  <p className="text-[11px] text-slate-500">Escanea con la cámara de cualquier Smartphone</p>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* ================= APARTADO: MATRIZ DE RIESGOS ================= */}
      {activeSection === 'matriz_riesgos' && (
        <RiskMatrixManager user={user} obras={obrasList} canCreate={canCreate} canEdit={canEdit} canDelete={canDelete} />
      )}

      {/* ================= APARTADO: PROCEDIMIENTOS (PTS) ================= */}
      {activeSection === 'procedimientos' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <ImpactManual />
          <div className="bg-white p-6 border border-slate-200 rounded-2xl shadow-xs flex justify-between items-center">
            <div>
              <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-primary" />
                <span>Procedimientos de Trabajo Seguro (PTS)</span>
              </h3>
              <p className="text-xs text-slate-500">
                Repositorio máster corporativo con códigos, versiones y asignación multi-obra
              </p>
            </div>

            <button
              disabled={!canCreate} onClick={() => openPts()}
              className="bg-primary hover:bg-primary/90 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar PTS</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
            {procedimientosList.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-2xl space-y-2">
                <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs text-slate-600 font-semibold">No hay Procedimientos de Trabajo Seguro (PTS) registrados en la empresa aún.</p>
                <button disabled={!canCreate} onClick={() => openPts()} className="text-xs text-primary font-bold hover:underline cursor-pointer">
                  + Registrar el primer procedimiento (PTS)
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b text-slate-700 font-bold uppercase text-[10px]">
                      <th className="p-3">Código</th>
                      <th className="p-3">Nombre del Procedimiento (PTS)</th>
                      <th className="p-3">Área / Especialidad</th>
                      <th className="p-3">Versión Actual</th>
                      <th className="p-3">Documento Adjunto</th>
                      <th className="p-3">Asignación de Obra</th>
                      <th className="p-3 text-center">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-150 text-[11px]">
                    {procedimientosList.map((pts) => (
                      <tr key={pts.id || pts.codigo} className="hover:bg-slate-50">
                        <td className="p-3 font-mono font-bold text-rose-900">{pts.codigo}</td>
                        <td className="p-3 font-bold text-slate-800">{pts.nombre}</td>
                        <td className="p-3 font-semibold text-slate-600">{pts.area}</td>
                        <td className="p-3 font-bold text-blue-900">{pts.version || 'v1.0'}</td>
                        <td className="p-3 font-mono text-slate-700">
                          {pts.archivo_base64 ? (
                            <button
                              type="button"
                              onClick={() => openStoredFile(supabase, pts.archivo_base64, pts.archivo_nombre || `${pts.codigo}.pdf`).catch(() => notify('No se pudo abrir el documento.'))}
                              className="text-[10px] bg-rose-50 hover:bg-rose-100 text-rose-900 font-bold px-2.5 py-1 rounded-lg border border-rose-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <span>📄 {pts.archivo_nombre || 'Ver PTS'}</span>
                              {pts.archivo_tamano && <span className="text-[9px] text-rose-700">({pts.archivo_tamano})</span>}
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">Sin archivo adjunto</span>
                          )}
                        </td>
                        <td className="p-3">
                          <span className={`text-[10px] px-2 py-0.5 rounded font-bold border ${pts.obra_nombre?.includes('Biblioteca') ? 'bg-amber-50 text-amber-900 border-amber-200' : 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                            {pts.obra_nombre || 'Biblioteca Corporativa'}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <div className="flex flex-wrap justify-center gap-2">
                            {canEdit && <>
                              <button className="rounded-xl border border-slate-200 px-2 py-1 text-xs font-bold text-primary" onClick={() => openPts(pts,'edit')}>Editar</button>
                              <button className="rounded-xl bg-primary/10 px-2 py-1 text-xs font-bold text-primary" onClick={() => openPts(pts,'revision')}>Nueva versión</button>
                            </>}
                            <button className="rounded-xl border border-slate-200 px-2 py-1 text-xs font-bold text-slate-600" onClick={async () => {
                              if (ptsHistory[pts.id]) return setPtsHistory({});
                              const {data,error} = await supabase.from('pts_versiones').select('id,version,archivo_nombre').eq('empresa',pts.empresa).eq('procedimiento_id',pts.id).order('id',{ascending:false});
                              if(error) return notify('No se pudo consultar el historial.');
                              setPtsHistory({[pts.id]:data});
                            }}>Historial</button>
                            {ptsHistory[pts.id]?.length === 0 && <span className="basis-full text-xs text-slate-500">Sin versiones anteriores</span>}
                            {ptsHistory[pts.id]?.map(v => <button key={v.id} type="button" disabled={!v.archivo_nombre} className="basis-full text-xs font-semibold text-primary hover:underline disabled:text-slate-400 disabled:no-underline" onClick={() => downloadPtsVersion(v)}>Versión {v.version} · {v.archivo_nombre || 'Sin adjunto'}</button>)}
                          </div>
                          <button disabled={!canDelete}
                            onClick={async () => {
                              if (!window.confirm(`¿Eliminar el procedimiento ${pts.codigo}?`)) return;
                              const { error } = await supabase.from('prevencion_procedimientos').delete().eq('id', pts.id);
                              if (error) return notify(`No fue posible eliminar el procedimiento: ${error.message}`);
                              setProcedimientosList(prev => prev.filter(item => item.id !== pts.id));
                            }}
                            className="text-[10px] bg-slate-100 hover:bg-red-50 hover:text-red-700 text-slate-700 font-bold px-2 py-1 rounded-md cursor-pointer transition mt-2 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Eliminar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: REGISTRAR NUEVO PROCEDIMIENTO (PTS) */}
      {showPtsModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-3 border-b pb-2">
              <h3 className="font-extrabold text-slate-800 text-sm">{showPtsModal === 'edit' ? 'Editar PTS' : showPtsModal === 'revision' ? 'Nueva versión de PTS' : 'Registrar PTS en Biblioteca Corporativa'}</h3>
              <button disabled={ptsBusy} onClick={() => setShowPtsModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (ptsBusy || !newPtsForm.nombre.trim() || !(ptsSource ? canEdit : canCreate)) return;
                const {codigo,nombre,area,obra_nombre,version} = newPtsForm;
                const metadata = {codigo:codigo.trim(),nombre:nombre.trim(),area,obra_nombre};
                if (!metadata.codigo || !version.trim()) return notify('Indica código y versión.');
                if (showPtsModal === 'revision' && ((!newPtsForm.archivo_file && !newPtsForm.archivo_base64) || version.trim().toLowerCase() === ptsSource.version.trim().toLowerCase())) return notify('Indica una versión diferente y adjunta el documento actualizado.');
                setPtsBusy(true);
                const uploaded = [];
                try {
                  const table = supabase.from('prevencion_procedimientos');
                  // El documento va a Storage; la fila guarda sólo la referencia.
                  const { archivo_file, ...formValues } = newPtsForm;
                  if (showPtsModal !== 'edit' && archivo_file) {
                    formValues.archivo_base64 = await uploadFile(supabase, ptsSource?.empresa || user?.empresa || 'Obraxis', 'procedimientos', archivo_file);
                    uploaded.push(parseFileRef(formValues.archivo_base64).path);
                  }
                  const payload = showPtsModal === 'edit' ? metadata : {...formValues,...metadata,version:version.trim(),fecha:new Date().toISOString().slice(0,10)};
                  const query = ptsSource ? table.update(payload).eq('id',ptsSource.id).eq('empresa',ptsSource.empresa).eq('updated_at',ptsSource.updated_at) : table.insert({...payload,empresa:user?.empresa || 'Obraxis'});
                  const {data,error} = await query.select().single();
                  if (error) await removeUploaded(supabase, uploaded);
                  if (error) return notify(error.code === '23505' ? 'Código o versión ya registrado.' : 'No se pudo guardar. Actualiza la biblioteca y revisa los permisos.');
                  setProcedimientosList(prev => ptsSource ? prev.map(p => p.id === data.id ? data : p) : [...prev,data]);
                  setPtsHistory({});
                } catch {
                  await removeUploaded(supabase, uploaded);
                  return notify('No se pudo subir el documento. Revisa tu conexión e inténtalo de nuevo.');
                } finally { setPtsBusy(false); }
                setShowPtsModal(false);
                setNewPtsForm({
                  codigo: 'PTS-OBR-' + String(procedimientosList.length + 2).padStart(3, '0'),
                  nombre: '',
                  area: 'Construcción',
                  version: 'v1.0',
                  obra_nombre: 'Sin Asignar (Biblioteca Corporativa)',
                  archivo_nombre: '',
                  archivo_base64: '',
                  archivo_tamano: ''
                });
                notify('Procedimiento de Trabajo Seguro guardado con éxito en la Biblioteca Corporativa.');
              }}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Código PTS</label>
                  <input
                    type="text"
                    required
                    readOnly={showPtsModal === 'revision'}
                    value={newPtsForm.codigo}
                    onChange={(e) => setNewPtsForm({ ...newPtsForm, codigo: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-bold text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Versión</label>
                  <input readOnly={showPtsModal === 'edit'}
                    type="text"
                    required
                    value={newPtsForm.version}
                    onChange={(e) => setNewPtsForm({ ...newPtsForm, version: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold text-blue-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nombre del Procedimiento <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  required
                  value={newPtsForm.nombre}
                  onChange={(e) => setNewPtsForm({ ...newPtsForm, nombre: e.target.value })}
                  placeholder="Ej. Procedimiento Seguro Trabajo en Altura"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Área / Especialidad</label>
                  <input
                    type="text"
                    value={newPtsForm.area}
                    onChange={(e) => setNewPtsForm({ ...newPtsForm, area: e.target.value })}
                    placeholder="Estructuras, Excavaciones..."
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Asignación de Obra</label>
                  <select
                    value={newPtsForm.obra_nombre}
                    onChange={(e) => setNewPtsForm({ ...newPtsForm, obra_nombre: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 bg-white font-semibold"
                  >
                    <option value="Sin Asignar (Biblioteca Corporativa)">Sin Asignar (Biblioteca Corporativa)</option>
                    <option value="Todas las Obras">Todas las Obras</option>
                    {obrasList.map(o => <option key={o.nombre} value={o.nombre}>{o.nombre}</option>)}
                  </select>
                </div>
              </div>

              {/* Adjuntar Documento del PTS (Máx 25 MB) */}
              {showPtsModal === 'edit' ? <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">El documento se conserva. Para reemplazarlo, usa «Nueva versión».</p> : <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-3 space-y-1.5">
                <label className="block text-[10px] font-bold uppercase text-slate-700">
                  📁 Adjuntar Documento Oficial PTS <span className="text-slate-400 font-normal">(Máximo 25 MB)</span>
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.xlsx,.png,.jpg"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    setNewPtsForm(prev => ({...prev, archivo_nombre:'',archivo_base64:'',archivo_tamano:'',archivo_file:null}));
                    if (!file) return;

                    const maxBytes = 25 * 1024 * 1024; // 25 MB
                    if (file.size > maxBytes) {
                      notify(`⚠️ El documento "${file.name}" supera el tamaño máximo permitido de 25 MB (${(file.size / (1024 * 1024)).toFixed(1)} MB). Por favor selecciona un archivo más ligero.`);
                      e.target.value = null;
                      return;
                    }

                    if (!fileMime(file)) {
                      notify('El documento debe ser PDF, Word, Excel, PNG o JPG.');
                      e.target.value = null;
                      return;
                    }
                    const sizeMB = (file.size / (1024 * 1024)).toFixed(1) + ' MB';
                    // Se sube a Storage al guardar, no al elegirlo.
                    setNewPtsForm(prev => ({
                      ...prev,
                      archivo_nombre: file.name,
                      archivo_base64: '',
                      archivo_file: file,
                      archivo_tamano: sizeMB
                    }));
                  }}
                  className="w-full text-xs text-slate-700 cursor-pointer"
                />
                {newPtsForm.archivo_nombre && (
                  <p className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                    <span>✓ Archivo listo: {newPtsForm.archivo_nombre} ({newPtsForm.archivo_tamano})</span>
                  </p>
                )}
              </div>}

              <button disabled={ptsBusy}
                type="submit"
                className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-2.5 rounded-xl shadow-xs text-xs cursor-pointer disabled:cursor-wait disabled:opacity-60"
              >
                {ptsBusy ? 'Procesando…' : showPtsModal === 'edit' ? 'Guardar cambios' : showPtsModal === 'revision' ? 'Guardar nueva versión' : 'Guardar en Biblioteca PTS'}
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
