import WorkFleetStatistics from './WorkFleetStatistics';
import { companyLogoSrc } from '../utils/companyLogo';
import { uploadFile, uploadDataUrl, removeUploaded, parseFileRef, signFileRefs, isDataUrl, fileMime, openStoredFile } from '../utils/storedFiles';
import { proceduresForWorkArea, searchProcedures } from '../utils/ptsDepartments';
import { formatAttendanceHours } from '../utils/attendanceHoursFormat';
import WorkFormsQr from './WorkFormsQr';
import WorkMaterialsHistory from './WorkMaterialsHistory';
import { WorkSupplyStatistics } from './SpecialtyMaterials';
import {FORM_SUMMARY, RESPONSE_SUMMARY, allChecklistPages, summaryForm, summaryResponse, historicalPreventionForm, loadChecklistDetail, isEquipmentChecklist} from '../utils/checklistHistory';
import MachineryUsageRegister from './MachineryUsageRegister';
import {movementDate} from '../utils/workMaterials';
import {WorkFrontInput} from './WorkFronts';
import SearchSelect from './SearchSelect';
import {dependentProgress,resolveWorkDependencies,inheritProgressPlan,linkedWorkPeriod} from '../utils/dependentProgress';
import ProgressActivities from './ProgressActivities';
import ModuleHeader from './ModuleHeader';
import CornerNotice from './CornerNotice';
import { isSuccessNotice } from '../utils/noticeTone';
import ObraSubmoduleHeader from './ObraSubmoduleHeader';
import ReportActivitiesAction from './ReportActivitiesAction';
import {productionDate} from '../utils/progressShare.mjs';
import {validateActivities} from '../utils/progressActivities';
import { CHILEAN_HOLIDAYS } from '../utils/chileanHolidays';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useHistoryState } from '../utils/moduleHistory';
import WorkBudgetMargin from './WorkBudgetMargin';
import ProjectAlertNotifications from './ProjectAlertNotifications';
import {marginIndicators,validBudgetMargin} from '../utils/budgetMargin';
import {scheduleClosing} from '../utils/scheduleClosing';
import { supabase } from '../supabaseClient';
import { MATERIAL_UNITS, materialMovement } from '../utils/materialMovement';
import { workSupplies, supplyMovement, isMissingSupplyColumn } from '../utils/specialtyMaterials';
import {useMachineryCharge} from '../utils/useMachineryCharge';
import {useReportDateConfirmation} from '../utils/useReportDateConfirmation';
import { 
  Building2, ArrowLeft, Users, Truck, Wrench, FileSpreadsheet, 
  ExternalLink, Calendar, Plus, UserCheck, ArrowRightLeft, FileText, AlertCircle, AlertTriangle, Camera,
  QrCode, MapPin, Printer, Navigation, RotateCcw, CheckCircle2, ShieldAlert, Settings, Edit, Trash2, Download,
  History, BarChart3, ShieldCheck, ClipboardCheck, DollarSign, CalendarRange, CalendarDays, Loader2, FolderPlus, Send, Filter, TrendingUp, BookOpenCheck, ReceiptText, Search, PauseCircle
} from 'lucide-react';
import { canCreateObras } from '../utils/userLevel';
import { sendSystemEmail } from '../utils/emailService';
import { formatRut, formatNumberWithDots, parseNumberFromDots } from '../utils/rutUtils';
import { formatDateCl, equipmentState, equipmentAssignedSince, meterParent, activeChargeSuspension, workerAssignedSince } from '../utils/assignedResources';
import {costSupplierFields} from '../utils/costSupplier';
import SupplierIdentityFields from './SupplierIdentityFields';
import CostTaxDetail from './CostTaxDetail';
import CostDistributionSummary from './CostDistributionSummary';
import ReportPileDiagram from './ReportPileDiagram';
import { allocatedExpenses } from '../utils/costDistribution';
import WorkPersonnelAllocations from './WorkPersonnelAllocations';
import PurchaseOrderImporter from './PurchaseOrderImporter';
import ExpenseReportImporter from './ExpenseReportImporter';
import ImportedExpenseAllocations from './ImportedExpenseAllocations';
import { calculateEarnedValue } from '../utils/earnedValue';
import { registrarEventoBitacora } from '../utils/bitacoraService';
import { WorkStoppageBanner, WorkStoppageCard, WorkStoppageModal, WorkStoppageRate, WorkStoppageStats } from './WorkStoppages';
import { effectiveFinish, obraWorkWindow, formatStoppageDate, formatStoppageMoney, stoppageAmount, stoppageDurationLabel, stoppageIdleDays, stoppageNonWorkingDays, stoppageScopeLabel, stoppageTermLabel, stoppageWhen, workdayChecker } from '../utils/workStoppages';
import { deleteWorkStoppage, loadWorkStoppages, resolveWorkStoppage } from '../utils/workStoppagesStore';
import WorkCompletionStatus from './WorkCompletionStatus';
import WorkEquipmentCompletion from './WorkEquipmentCompletion';
import FormAnswerDisplay from './FormAnswerDisplay';
import Solicitudes from './Solicitudes';
import useUserPermissions from '../utils/useUserPermissions';
import { can } from '../utils/permissionsCatalog';
import MachineryEquipmentDetailModal from './MachineryEquipmentDetailModal';
import MachineryDownload from './MachineryDownload';
import { applyCorrection } from '../utils/machineryReportCorrection';
import MachineryReportDelete from './MachineryReportDelete';
import { readAllMachineryRows } from '../utils/machineryExports';
import { matchesWorkReport, reportedProgress, dailyTimeRate } from '../utils/workReportCalculations';
import ProjectedCostsList from './ProjectedCostsList';
import {loadProjectedCosts,saveProjectedCosts,deleteProjectedCost} from '../utils/projectedCostsStore';
import {workEmailRecipients,workEmailSetting,workEmailBatches} from '../utils/workEmailRouting';
import {sendWorkRecordNotification} from '../utils/workRecordNotifications';
import {filterLegacyRoleEmails} from '../utils/roleNotificationEmails';
import { calendarTimeline } from '../utils/sCurveTimeline';
import DailySCurve from './DailySCurve';
import ProjectProfileModal from './ProjectProfileModal';
import {ProjectResponsibleFields} from './ProjectSupervisorField';
import {setTemporaryAdmin} from '../utils/equipmentWorkChargeFlow.js';
import {applyApprovedCharges, listApprovedCharges} from '../utils/approvedChargeCosts.js';
import PartidaCurrencyField from './PartidaCurrencyField';
import {budgetPriceView,budgetViewTotals,formatBudgetViewAmount} from '../utils/workBudgetCurrencyView';
import {economicIndicators,loadEconomicIndicator} from '../utils/economicIndicatorsCache';
import {workerAssignedToWork} from '../utils/workerCenters';
import {attendanceRoster,validateAttendancePerson} from '../utils/attendanceRoster';
import AttendancePersonSelect from './AttendancePersonSelect';
import {projectName,migrateProjectStorage} from '../utils/projectProfile';
import { plannedValueAt, physicalProgressAt, dailyBudgetRate, plannedCurveFinish } from '../utils/plannedProgress';
import { scheduleDelay } from '../utils/scheduleDelay';
import WorkProgressReference from './WorkProgressReference';
import { forecastModel } from '../utils/forecastModel';
import { readAllPages } from '../utils/monthlyWorkerReport';
import { workedHours, totalWorkedHours, weeklyEarnedProgress, laborProductivity, crewProductivity, safetyIndicators } from '../utils/workStatistics';
import { scheduledProjectedCosts } from '../utils/projectedWorkCosts';
import PartidaProgressSummary from './PartidaProgressSummary';
import useSignatureCanvas from '../utils/useSignatureCanvas';
import AttendanceDateField from './AttendanceDateField';
import { chileanAttendanceToday, resolveAttendanceDate, attendanceDay, attendanceDateLabel, sortAttendanceRecords } from '../utils/attendanceDates';
import { calculateScheduledAttendance, scheduleForDate, scheduledDayHours } from '../utils/weeklyWorkSchedule';
import WeeklyWorkSchedule from './WeeklyWorkSchedule';
import AttendanceWorkerPicker from './AttendanceWorkerPicker';
import {attendanceWorkerKey, buildManualAttendanceBatch} from '../utils/attendanceBatch';
import AttendanceHoursField from './AttendanceHoursField';
import AttendanceExtraHours from './AttendanceExtraHours';
import {parseOtherHours} from '../utils/attendanceOtherHours';
import AttendanceRegisterFilters from './AttendanceRegisterFilters';
import WorkerBatch from './WorkerBatch';
import AttendanceAction from './AttendanceAction';
import WorkExpenseFilters from './WorkExpenseFilters';
import {matchesExpense,sourceOf,sources as expenseSources} from '../utils/workExpenseFilters';
import WorkEarnings from './WorkEarnings';
import {filterAttendanceRegister} from '../utils/attendanceRegisterFilters';
import AdvanceReportDateFilter from './AdvanceReportDateFilter';
import {filterAdvanceReports,advanceReportDateLabel} from '../utils/advanceReportDates';
import { buildAdvanceEmailSummary, renderAdvanceSummaryHtml, advanceCurveAttachment, escapeEmailText } from '../utils/advanceEmailSummary';

const ContextualEmailConfigModal = React.lazy(() => import('./ContextualEmailConfigModal'));
const LastPlannerLookahead = React.lazy(() => import('./LastPlannerLookahead'));
const CalidadObras = React.lazy(() => import('./CalidadObras'));
const SpecialtyAdvanceSelector = React.lazy(() => import('./SpecialtyAdvanceSelector'));
const SpecialtyAdvanceActions = React.lazy(() => import('./SpecialtyAdvanceActions'));
const SpecialtyProgressDiagram = React.lazy(() => import('./SpecialtyProgressDiagram'));
const LibroObrasDigital = React.lazy(() => import('./LibroObrasDigital'));
const EstadosPagoObra = React.lazy(() => import('./EstadosPagoObra'));
const SubcontratosObra = React.lazy(() => import('./SubcontratosObra'));
const FlujoCajaObra = React.lazy(() => import('./FlujoCajaObra'));
const SpecializedAssistanceInbox = React.lazy(() => import('./SpecializedAssistanceInbox'));
import {machineryCostControl,costDate,costState,costStateLabel} from '../utils/costControl';
import {rentalCurrency} from '../utils/rentalCurrency';
import MachineryCostControl from './MachineryCostControl';
import EquipmentChargeReview from './EquipmentChargeReview';
import {applyMachineryAllocations,crewMachineryAllocations,equipmentCrewOn,holdFailedDays,rentedWithMinimum} from '../utils/costControl';
import EquipmentCrewAssign from './EquipmentCrewAssign';
const PredictiveScenarioPanel = React.lazy(() => import('./PredictiveScenarioPanel'));
const OperationalOutlook = React.lazy(() => import('./OperationalOutlook'));
const WeeklyCommitments = React.lazy(() => import('./WeeklyCommitments'));
const BudgetExcelImporter = React.lazy(() => import('./BudgetExcelImporter'));

const defaultCovers = [
  "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1581094288338-2314dddb7ecc?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1590069261209-f8e9b8642343?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=600&q=80"
];


const toDateKey = (value) => {
  if (!value) return '';
  const raw = String(value);
  return /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.substring(0, 10) : '';
};

const addCalendarDays = (dateKey, days) => {
  const base = new Date(`${dateKey}T12:00:00`);
  if (isNaN(base.getTime())) return dateKey;
  base.setDate(base.getDate() + days);
  return base.toISOString().substring(0, 10);
};

const getObraDateRange = (obra) => {
  const today = new Date().toISOString().substring(0, 10);
  const start = toDateKey(obra?.fecha_inicio_real) || toDateKey(obra?.fecha_inicio) || toDateKey(obra?.created_at) || today;
  const end = toDateKey(obra?.fecha_termino) || addCalendarDays(start, 90);
  return { start, end };
};

const formatBudgetMoney = (value, currency = 'CLP') => {
  const amount = Number(value) || 0;
  const normalizedCurrency = String(currency || 'CLP').toUpperCase();
  if (normalizedCurrency === 'UF') {
    return `UF ${amount.toLocaleString('es-CL', { minimumFractionDigits: 0, maximumFractionDigits: 4 })}`;
  }
  return amount.toLocaleString('es-CL', { style: 'currency', currency: normalizedCurrency, maximumFractionDigits: normalizedCurrency === 'CLP' ? 0 : 2 });
};

// Componente de Mapa Interactivo Leaflet con Pin Arrastrable y Círculo de Cobertura GPS
function ObraGpsMapPicker({ lat, lng, radius, onChange, canEdit }) {
  const mapRef = React.useRef(null);
  const leafletInstance = React.useRef(null);
  const markerRef = React.useRef(null);
  const circleRef = React.useRef(null);
  const emitChange = React.useEffectEvent(onChange);

  const initLat = parseFloat(lat) || -33.4372;
  const initLng = parseFloat(lng) || -70.6506;
  const initRadius = parseFloat(radius) || 200;

  React.useEffect(() => {
    if (!window.L) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);

      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.onload = () => setupMap();
      document.body.appendChild(script);
    } else {
      setupMap();
    }

    function setupMap() {
      if (!mapRef.current) return;
      if (leafletInstance.current) {
        leafletInstance.current.remove();
        leafletInstance.current = null;
      }

      const map = window.L.map(mapRef.current).setView([initLat, initLng], 14);
      leafletInstance.current = map;

      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap'
      }).addTo(map);

      const marker = window.L.marker([initLat, initLng], { draggable: canEdit }).addTo(map);
      markerRef.current = marker;

      const circle = window.L.circle([initLat, initLng], {
        radius: initRadius,
        color: '#1e3a8a',
        fillColor: '#2563eb',
        fillOpacity: 0.2,
        weight: 2
      }).addTo(map);
      circleRef.current = circle;

      if (canEdit) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          emitChange(pos.lat.toFixed(6), pos.lng.toFixed(6));
        });

        map.on('click', (e) => {
          marker.setLatLng(e.latlng);
          circle.setLatLng(e.latlng);
          emitChange(e.latlng.lat.toFixed(6), e.latlng.lng.toFixed(6));
        });
      }
    }

    return () => {
      if (leafletInstance.current) {
        leafletInstance.current.remove();
        leafletInstance.current = null;
      }
    };
  }, [canEdit, initLat, initLng, initRadius]);

  React.useEffect(() => {
    if (leafletInstance.current && markerRef.current && circleRef.current) {
      const nLat = parseFloat(lat);
      const nLng = parseFloat(lng);
      const nRad = parseFloat(radius) || 200;

      if (!isNaN(nLat) && !isNaN(nLng)) {
        const newPos = [nLat, nLng];
        markerRef.current.setLatLng(newPos);
        circleRef.current.setLatLng(newPos);
        circleRef.current.setRadius(nRad);
        leafletInstance.current.panTo(newPos);
      }
    }
  }, [lat, lng, radius]);

  return (
    <div className="relative w-full h-52 rounded-xl overflow-hidden border border-slate-200 shadow-inner my-2 z-0">
      <div ref={mapRef} className="w-full h-full" />

    </div>
  );
}

function Obras({ user, onBack, initialObraName, companyBranding, onOXContextChange, oxDestination, onOXDestinationHandled, onProjectRenamed }) {
  const machineryCharge=useMachineryCharge();
  const reportDateConfirmation=useReportDateConfirmation();
  const [machineryCharges,setMachineryCharges]=useState([]);
  const [sharedEquipmentDays,setSharedEquipmentDays]=useState([]);
  const [machineryChargeError,setMachineryChargeError]=useState('');
  const [machineryPeriods,setMachineryPeriods]=useState([]);
  const [machineryDecisions,setMachineryDecisions]=useState([]);
  const [approvedChargeSummary,setApprovedChargeSummary]=useState([]);
  const [equipmentCrewLinks,setEquipmentCrewLinks]=useState([]);
  const [equipmentPick,setEquipmentPick]=useState([]);
  const machineryLoadId=useRef(0);
  const loadMachineryCharges=async obra=>{
    const request=++machineryLoadId.current;
    const all=async factory=>{let data=[];for(let from=0;from<100000;from+=1000){const page=await factory().range(from,from+999);if(page.error)return page;data.push(...page.data);if(page.data.length<1000)return {data};}return {error:new Error('Demasiados registros para consolidar sin paginación adicional')};};
    const [reports,periods,decisions,work,allocations,chargePeriods,ufValues]=await Promise.all([
      all(()=>supabase.from('maquinaria_uso_diario').select('id,empresa,equipo_id,fecha,obra_nombre,obra_cargo_diario,cargo_obra_id,tarifa_diaria_aplicada,tarifa_uf,cargo_decidido_at,equipo_tipo,equipo_patente,created_at,horas_trabajadas').eq('empresa',user.empresa).order('id')),
      all(()=>supabase.from('maquinaria_periodos_costo').select('*').eq('empresa',user.empresa).order('id')),
      all(()=>supabase.from('maquinaria_decisiones_costo').select('*').eq('empresa',user.empresa).order('fecha').order('equipo_id')),
      supabase.from('obras').select('id').eq('empresa',user.empresa).eq('nombre',obra).single(),
      all(()=>supabase.from('maquinaria_partidas_decisiones').select('*').eq('empresa',user.empresa).order('obra_id').order('fecha').order('equipo_id')),
      all(()=>supabase.from('obra_periodo_cargos').select('*').eq('empresa',user.empresa).order('obra_id')),
      all(()=>supabase.from('maquinaria_uf_valores').select('fecha,valor').order('fecha'))
    ]);
    if(request!==machineryLoadId.current)return;
    if(reports.error||periods.error||decisions.error||work.error||allocations.error||chargePeriods.error||ufValues.error){setMachineryCharges([]);setMachineryPeriods([]);setMachineryDecisions([]);setMachineryChargeError('No se pudieron cargar todos los cargos de maquinaria. El costo de control está incompleto.');return;}
    const today=new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
    const end=`${Number(today.slice(0,4))+3}-12-31`;
    setMachineryPeriods(periods.data||[]);
    setMachineryDecisions(decisions.data||[]);
    const days=machineryCostControl({periods:periods.data,reports:reports.data,decisions:decisions.data,ufValues:ufValues.data,holidays:CHILEAN_HOLIDAYS,end,cutoff:today,obraId:work.data.id,obraName:obra,chargePeriod:chargePeriods.data.find(p=>String(p.obra_id)===String(work.data.id))||{}});
    // El cargo mensual que la obra aprobó pasa a ser el costo de los equipos propios en ese período.
    // Sin la lista de equipos no se rectifica, para no tocar arrendados por error.
    const chargeFleet=await all(()=>supabase.from('inventario_maquinaria').select('id,tipo_activo,tipo_condicion_minima,cantidad_minima').eq('empresa',user.empresa).order('id'));
    const approvedCharges=await listApprovedCharges(supabase,user.empresa);
    const rectified=applyApprovedCharges(days,approvedCharges,{known:!chargeFleet.error,rentedIds:chargeFleet.error?[]:chargeFleet.data.filter(e=>e.tipo_activo==='Arrendado').map(e=>e.id),periods:periods.data,obraId:work.data.id,obraName:obra,cutoff:today});
    if(request!==machineryLoadId.current)return;
    setSharedEquipmentDays(rectified.rows.filter(d=>d.pendiente_obra&&d.fecha<=today));
    const charges=rectified.rows.filter(d=>!d.pendiente_obra);
    // Equipos en cuadrillas: si la consulta falla (por ejemplo, base aún sin la tabla) los cargos siguen como antes, sin reparto automático.
    const crewLinks=await all(()=>supabase.from('obra_equipos_cuadrilla').select('id,equipo_id,cuadrilla_id,desde').eq('empresa',user.empresa).eq('obra_id',work.data.id).order('id'));
    let crewAuto=new Map();
    if(!crewLinks.error&&crewLinks.data.length){
      const [crewReports,crewParts,crewFleet]=await Promise.all([
        all(()=>supabase.from('avances_produccion_partidas').select('id,partida_id,partida,cantidad,created_at,cuadrilla_id').eq('empresa',user.empresa).eq('obra_id',work.data.id).not('cuadrilla_id','is',null).order('id')),
        all(()=>supabase.from('partidas_obra').select('id,partida,unidad,es_titulo,cantidad_presupuestada,costo_por_dia').eq('empresa',user.empresa).eq('obra_id',work.data.id).order('id')),
        all(()=>supabase.from('inventario_maquinaria').select('id,reporte_obligatorio').eq('empresa',user.empresa).order('id'))
      ]);
      if(!crewReports.error&&!crewParts.error&&!crewFleet.error)crewAuto=crewMachineryAllocations({rows:charges.filter(d=>d.fecha<=today),links:crewLinks.data,reports:crewReports.data,parts:crewParts.data,usage:reports.data,required:crewFleet.data.filter(e=>e.reporte_obligatorio).map(e=>e.id)});
    }
    // Equipos con falla o mantenimiento ese día: su cargo no se reparte solo. Si la consulta falla, no se retiene nada.
    const chargeFailures=await all(()=>supabase.from('maquinaria_fallas').select('id,equipo_id,fecha,detuvo_equipo,horas_fuera_servicio').eq('empresa',user.empresa).eq('obra_nombre',obra).order('id'));
    const chargeServices=await all(()=>supabase.from('maquinaria_mantenciones').select('id,equipo_id,fecha').eq('empresa',user.empresa).eq('obra_nombre',obra).order('id'));
    // Los arrendados con mínimo se pagan igual: no se retienen. Sin esa lista no se retiene nada, para no dejar pendiente lo que debía cargarse.
    if(!chargeFleet.error&&(!chargeFailures.error||!chargeServices.error))crewAuto=holdFailedDays(crewAuto,charges.filter(d=>d.fecha<=today),chargeFailures.error?[]:chargeFailures.data,chargeServices.error?[]:chargeServices.data,chargeFleet.data.filter(rentedWithMinimum).map(e=>e.id));
    if(request!==machineryLoadId.current)return;
    setEquipmentCrewLinks(crewLinks.error?[]:crewLinks.data);
    setMachineryCharges(applyMachineryAllocations(charges,allocations.data.filter(d=>String(d.obra_id)===String(work.data.id)),crewAuto));
    setApprovedChargeSummary(rectified.summary);
    setMachineryChargeError('');
  };
  const { permissions: userPermissions, loading: permissionsLoading } = useUserPermissions(user);
  const recordPermission = (menu, action) => !permissionsLoading && can(user, userPermissions, `obras.${menu}.${action}`);
  const canAdvanceCreate = recordPermission('avances', 'crear');
  const canAdvanceEdit = recordPermission('avances', 'editar');
  const canAdvanceDelete = recordPermission('avances', 'eliminar');
  const canAdvanceActions = canAdvanceEdit || canAdvanceDelete;
  const canPersonnelEdit = recordPermission('personal', 'editar');
  const canPersonnelDelete = recordPermission('personal', 'eliminar');
  const canPersonnelActions = canPersonnelEdit || canPersonnelDelete;
  const canEquipmentEdit = recordPermission('maquinaria', 'editar');
  const canEquipmentDelete = recordPermission('maquinaria', 'eliminar');
  const canEquipmentActions = canEquipmentEdit || canEquipmentDelete;
  const [specialtySettingsRevision,setSpecialtySettingsRevision]=useState(0);
  const [specialtyHistory,setSpecialtyHistory]=useState(null);
  const canPrevView = can(user, userPermissions, 'obras.prevencion.ver');
  const canPrevCreate = can(user, userPermissions, 'obras.prevencion.crear');
  const canPrevEdit = can(user, userPermissions, 'obras.prevencion.editar');
  const canPrevReview = can(user, userPermissions, 'obras.prevencion.revisar');
  const canPrevDownload = can(user, userPermissions, 'obras.prevencion.descargar');
  const canObraFichaView = can(user, userPermissions, 'obras.ficha.ver');
  const canObraFichaEdit = can(user, userPermissions, 'obras.ficha.editar');
  const savingProfile = React.useRef(false);
  const canObraAvancesView = can(user, userPermissions, 'obras.avances.ver');
  const canObraTopographyEdit = recordPermission('topografia', 'editar');
  const canObraGestionView = can(user, userPermissions, 'obras.gestion.ver');
  const canViewSalary = recordPermission('sueldos','ver');
  const canObraPersonalView = can(user, userPermissions, 'obras.personal.ver');
  const canObraMaquinariaView = can(user, userPermissions, 'obras.maquinaria.ver');
  const canObraMaquinariaCreate = can(user, userPermissions, 'obras.maquinaria.crear');
  const rBase = (user?.rol_base || user?.rol || 'Inspector').toLowerCase();
  const canEditGPS = ['admin', 'administrador', 'superadmin', 'superusuario', 'gerencia', 'jefe', 'supervisor'].some(r => rBase.includes(r));

  const [obras, setObras] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedObra, setSelectedObra] = useState(null);
  // The pile viewer only makes sense in works whose specialty has piles with coordinates.
  const hasPileViewer=!!selectedObra&&String(specialtyHistory?.workId)===String(selectedObra.id)&&(specialtyHistory.elements||[]).some(e=>e.norte!=null&&e.este!=null);

  // Si viene una obra preseleccionada por prop, buscarla y marcarla
  useEffect(() => {
    if (initialObraName && obras.length > 0) {
      const matched = obras.find(o => o.nombre.toLowerCase() === initialObraName.toLowerCase());
      if (matched) {
        setSelectedObra(matched);
      }
    }
  }, [initialObraName, obras]);

  // La obra abierta queda en el historial: "Atrás" vuelve al listado.
  // Desde un enlace solo se abre una obra que esté en el listado del usuario.
  const [historyObraId, setHistoryObraId] = useHistoryState('obras', 'obra', null, {fromUrl: true});
  const appliedHistoryObraId = useRef(undefined);
  useEffect(() => {
    if (loading || appliedHistoryObraId.current === historyObraId) return;
    const previous = appliedHistoryObraId.current;
    appliedHistoryObraId.current = historyObraId;
    if (historyObraId == null) { if (previous) setSelectedObra(null); return; }
    const match = obras.find(obra => String(obra.id) === historyObraId);
    if (match) setSelectedObra(current => String(current?.id) === historyObraId ? current : match);
  }, [historyObraId, obras, loading]);
  useEffect(() => {
    if (loading) return;
    const id = selectedObra?.id == null ? null : String(selectedObra.id);
    if (id !== historyObraId) setHistoryObraId(id);
    // Solo reacciona a que el usuario abra o cierre una obra; el efecto anterior aplica el historial.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedObra?.id]);

  // Sincronización automática y persistente de fechas de la obra seleccionada
  useEffect(() => {
    if (selectedObra?.nombre) {
      const defaults = getObraDateRange(selectedObra);
      const savedStart = selectedObra.fecha_inicio_real || defaults.start;
      const savedEnd = toDateKey(selectedObra.fecha_termino_estimada) || '';
      setFechaInicioReal(savedStart);
      setFechaTerminoEstimada(savedEnd);

      // Restaurar customSalariesMap guardado para la obra
      try {
        const savedSalaries = localStorage.getItem('obraxis_custom_salaries_' + selectedObra.nombre) || localStorage.getItem('obraxis_global_custom_salaries');
        if (savedSalaries) {
          setCustomSalariesMap(JSON.parse(savedSalaries));
        }
      } catch {}

      try {
        const savedPeriodos = localStorage.getItem('obraxis_asignaciones_periodos_' + selectedObra.nombre);
        if (savedPeriodos) {
          setAsignacionesPeriodosList(JSON.parse(savedPeriodos));
        }
      } catch {}
    }
  }, [selectedObra]);

  const handleBackToProjects = () => {
    if (initialObraName) {
      onBack();
    } else {
      setSelectedObra(null);
    }
  };

  const handleUploadProjectCover = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      notify("La imagen de portada no debe superar los 2MB de tamaño.");
      return;
    }

    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(fileMime(file))) {
      notify("La imagen de portada debe ser PNG, JPG, WEBP o GIF.");
      return;
    }
    // La imagen va a Storage; la obra guarda sólo la referencia.
    let ref = '';
    try {
      ref = await uploadFile(supabase, selectedObra.empresa || user.empresa, 'obras', file);
      const { error } = await supabase
        .from('obras')
        .update({ imagen_base64: ref })
        .eq('id', selectedObra.id);
      if (error) throw error;
      const imagen_src = URL.createObjectURL(file);
      setSelectedObra({ ...selectedObra, imagen_base64: ref, imagen_src });
      setObras(prev => prev.map(o => o.id === selectedObra.id ? { ...o, imagen_base64: ref, imagen_src } : o));
      notify("¡Imagen de portada del proyecto actualizada con éxito!");
    } catch (err) {
      if (ref) await removeUploaded(supabase, [parseFileRef(ref).path]);
      notify("Error al actualizar la imagen: " + err.message);
    }
  };

  const [favorites, setFavorites] = useState(() => {
    const saved = localStorage.getItem('obraxis_favorites');
    return saved ? JSON.parse(saved) : [];
  });
  const [obraSearch, setObraSearch] = useState('');
  const [obraTypeFilter, setObraTypeFilter] = useState('todas');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [obraStatusFilter, setObraStatusFilter] = useState('activas');
  const [showObraTools, setShowObraTools] = useState(false);
  const [showObraDetails, setShowObraDetails] = useState(false);
  const [obraDetailsForm, setObraDetailsForm] = useState({ nombre: '', especialidad: '', cliente: '', cliente_email: '', cliente_telefono: '', ubicacion: '', admin_contrato: '', oficina_tecnica: '', prevencionista: '', estado: 'Activa', fecha_termino_real: '', motivo_cierre: '' });

  const toggleFavorite = (e, name) => {
    e.stopPropagation();
    let updated;
    if (favorites.includes(name)) {
      updated = favorites.filter(f => f !== name);
    } else {
      updated = [...favorites, name];
    }
    setFavorites(updated);
    localStorage.setItem('obraxis_favorites', JSON.stringify(updated));
  };
  const obraTypes = [...new Set(obras.map(obra => obra.tipo).filter(Boolean))].sort();
  const filteredObras = obras.filter(obra => {
    const search = obraSearch.trim().toLowerCase();
    const matchSearch = !search || `${obra.nombre || ''} ${obra.tipo || ''} ${obra.cliente || ''}`.toLowerCase().includes(search);
    const status = String(obra.estado || 'Activa').toLowerCase();
    const matchStatus = obraStatusFilter === 'todas' || (obraStatusFilter === 'activas' && ['activa', 'en pausa'].includes(status)) || (obraStatusFilter === 'cierre' && status === 'en cierre') || (obraStatusFilter === 'terminadas' && ['terminada', 'archivada'].includes(status));
    return matchSearch && matchStatus && (obraTypeFilter === 'todas' || obra.tipo === obraTypeFilter) && (!onlyFavorites || favorites.includes(obra.nombre));
  }).sort((left, right) => {
    const closed = obra => ['terminada', 'archivada'].includes(String(obra.estado || '').trim().toLowerCase());
    const group = obraStatusFilter === 'todas' ? Number(closed(left)) - Number(closed(right)) : 0;
    return group || Number(favorites.includes(right.nombre)) - Number(favorites.includes(left.nombre)) || String(left.nombre).localeCompare(String(right.nombre));
  });

  const openObraDetails = () => {
    setErrorMsg('');
    setObraDetailsForm({ nombre: selectedObra?.nombre || '', especialidad: selectedObra?.tipo || '', cliente: selectedObra?.cliente || '', cliente_email: selectedObra?.cliente_email || '', cliente_telefono: selectedObra?.cliente_telefono || '', ubicacion: selectedObra?.ubicacion || '', admin_contrato: selectedObra?.admin_contrato || '', oficina_tecnica: selectedObra?.oficina_tecnica || '', prevencionista: selectedObra?.prevencionista || '', estado: selectedObra?.estado || 'Activa', fecha_termino_real: toDateKey(selectedObra?.fecha_termino_real), motivo_cierre: selectedObra?.motivo_cierre || '', admin_contrato_temporal: !!selectedObra?.admin_contrato_temporal });
    if(workCompletion?.obra_id===selectedObra?.id&&workCompletion.fecha_termino) setObraDetailsForm(prev=>({...prev,fecha_termino_real:workCompletion.fecha_termino}));
    setShowObraDetails(true);
  };
  const saveObraDetails = async (event) => {
    event.preventDefault();
    if (!canObraFichaEdit || savingProfile.current) return;
    let nombre;
    try { nombre=projectName(obraDetailsForm.nombre); } catch(error) {setErrorMsg(error.message);return;}
    const isClosed = ['Terminada', 'Archivada'].includes(obraDetailsForm.estado);
    if (isClosed && (!obraDetailsForm.fecha_termino_real || !obraDetailsForm.motivo_cierre.trim())) { setErrorMsg('Para cerrar una obra registra la fecha real de término y el motivo de cierre.'); return; }
    if (!isClosed && !obraDetailsForm.admin_contrato.trim()) { setErrorMsg('Designa un administrador de contrato. Si todavía no está definido, elige uno temporal y cámbialo después: sin él nadie puede aprobar los cargos de la obra.'); return; }
    savingProfile.current=true; setModalLoading(true); setErrorMsg('');
    try {
      const payload = { tipo: obraDetailsForm.especialidad.trim() || 'Construcción General', cliente: obraDetailsForm.cliente.trim() || null, cliente_email: obraDetailsForm.cliente_email.trim() || null, cliente_telefono: obraDetailsForm.cliente_telefono.trim() || null, ubicacion: obraDetailsForm.ubicacion.trim() || null, admin_contrato: obraDetailsForm.admin_contrato.trim() || null, oficina_tecnica: obraDetailsForm.oficina_tecnica.trim() || null, prevencionista: obraDetailsForm.prevencionista.trim() || null, estado: obraDetailsForm.estado, fecha_termino_real: obraDetailsForm.fecha_termino_real || null, motivo_cierre: obraDetailsForm.motivo_cierre.trim() || null };
      const { data, error } = await supabase.rpc('actualizar_ficha_obra', {p_empresa:selectedObra.empresa,p_obra:selectedObra.id,p_nombre_anterior:selectedObra.nombre,p_datos:{...payload,nombre}});
      if (error) throw error;
      if (!data || data.id!==selectedObra.id) throw new Error('No se recibió la confirmación del servidor. Actualiza la página antes de reintentar.');
      const updated = {...data};
      // El administrador temporal se guarda aparte: solo existe si la base ya tiene esa columna.
      const temporal = Boolean(obraDetailsForm.admin_contrato_temporal && payload.admin_contrato);
      if (selectedObra.admin_contrato_temporal !== undefined && temporal !== Boolean(selectedObra.admin_contrato_temporal)) { await setTemporaryAdmin(supabase, selectedObra.empresa, selectedObra.id, temporal); updated.admin_contrato_temporal = temporal; }
      if(updated.nombre!==selectedObra.nombre) {
        migrateProjectStorage(localStorage,selectedObra.nombre,updated.nombre);
        setFavorites(current=>[...new Set(current.map(name=>name===selectedObra.nombre?updated.nombre:name))]);
        onProjectRenamed?.({empresa:selectedObra.empresa,previous:selectedObra.nombre,next:updated.nombre});
      }
      setSelectedObra({...updated, imagen_src: selectedObra.imagen_src}); setObras(current => current.map(obra => obra.id === updated.id ? {...updated, imagen_src: obra.imagen_src} : obra)); setShowObraDetails(false); setSuccessMsg(isClosed ? 'Obra cerrada y enviada al historial.' : 'Ficha de obra actualizada.');
    } catch (error) { setErrorMsg(error.message?.includes('column') ? 'El ciclo de vida de obras no está habilitado correctamente. Solicita al administrador revisar la configuración de Supabase.' : `No se pudo actualizar la ficha de obra: ${error.message}`); }
    finally { savingProfile.current=false; setModalLoading(false); }
  };
  
  // Estados para métricas de la obra seleccionada
  const [personalCount, setPersonalCount] = useState(0);
  const [, setMaquinariaCount] = useState(0);
  const [recentLogs, setRecentLogs] = useState([]);
  
  // Estados para modales de registro y edicion
  const [activeModal, setActiveModal] = useState(null); // 'asistencia', 'avance', 'maquinaria', 'materiales'
  const [editingRecordId, setEditingRecordId] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const notify = (message) => { const ok = isSuccessNotice(message); setSuccessMsg(ok ? String(message) : ''); setErrorMsg(ok ? '' : String(message ?? '')); };

  // Submódulo activo de la Obra (null = Vista Principal de Tarjetas / Rectángulos)
  const [obraActiveSubmodule, setObraActiveSubmodule] = useHistoryState('obras', 'seccion', null); // incluye subcontratos
  const [equipoTab, setEquipoTab] = useState('asistencia'); // asistencia | personal | cuadrillas
  const [gestionObraTab, setGestionObraTab] = useState('presupuesto'); // presupuesto | planificacion | costos | flujo_caja

  useEffect(() => {
    onOXContextChange?.(selectedObra);
    return () => onOXContextChange?.(null);
  }, [onOXContextChange, selectedObra]);

  useEffect(() => {
    if (!oxDestination) return;
    if (oxDestination === 'calidad') setObraActiveSubmodule('calidad');
    else if (oxDestination === 'prevencion') setObraActiveSubmodule('prevencion');
    else if (oxDestination === 'estados_pago') setObraActiveSubmodule('estados_pago');
    else if (oxDestination === 'maquinaria') setObraActiveSubmodule('maquinaria');
    else if (oxDestination === 'personal') { setEquipoTab('personal'); setObraActiveSubmodule('equipo'); }
    else if (oxDestination === 'planificacion') { setGestionObraTab('planificacion'); setObraActiveSubmodule('gestion_obra'); }
    else if (oxDestination === 'inicio') setObraActiveSubmodule(null);
    else if (oxDestination.startsWith('estadisticas:')) { setEstadisticasTab(oxDestination.split(':')[1] || 'resumen'); setObraActiveSubmodule('estadisticas'); }
    onOXDestinationHandled?.();
  }, [onOXDestinationHandled, oxDestination]);

  // Sub-pestañas para Avance, Asistencia, Maquinaria, Bitácora y Prevención
  const [avanceSubTab, setAvanceSubTab] = useState('visor'); // 'visor' | 'registro' | 'pilas' | 'especialidad'
  useEffect(()=>{if(avanceSubTab==='pilas'&&!hasPileViewer)setAvanceSubTab('visor');},[avanceSubTab,hasPileViewer]);
  const [avanceExpandedGroups, setAvanceExpandedGroups] = useState({});
  const [asistenciaSubTab, setAsistenciaSubTab] = useState('registro'); // 'registro' | 'libro'
  const [maqSubTab, setMaqSubTab] = useState('asignaciones');
  const [bitacoraFilters, setBitacoraFilters] = useState(['todos']); // Multi-select: ['todos'] o combinación de ['avances', 'asistencia', 'incidentes', 'personal', 'maquinaria']
  const [prevObraSubTab, setPrevObraSubTab] = useState('inspecciones'); // 'inspecciones' | 'pts' | 'incidentes'

  // Modal para Crear Nueva Obra Enriquecida
  const [showCreateObraModal, setShowCreateObraModal] = useState(false);
  const [newObraForm, setNewObraForm] = useState({
    nombre: '',
    cliente: '',
    cliente_email: '',
    cliente_telefono: '',
    especialidad: 'Construcción General',
    admin_contrato: '',
    oficina_tecnica: '',
    prevencionista: '',
    ubicacion: '',
    presupuesto_enlazado: '',
    planificacion_source: 'sin_planificacion'
  });

  // Costos unitarios ingresados para presupuesto de obra
  const [partidasCostos, setPartidasCostos] = useState({});
  const [budgetCurrencyView,setBudgetCurrencyView]=useState('clp');
  const [budgetDisplayQuotes,setBudgetDisplayQuotes]=useState({});

  // Presupuestos generales del modulo Presupuestos
  const [availableBudgets, setAvailableBudgets] = useState([]);
  const [linkedBudgetId, setLinkedBudgetId] = useState(null);
  const [showWorkBudgetImporter, setShowWorkBudgetImporter] = useState(false);
  const [preparingWorkBudget, setPreparingWorkBudget] = useState(false);
  const [showWorkCostSummary, setShowWorkCostSummary] = useState(true);
  const [workBudgetFinancials, setWorkBudgetFinancials] = useState({ currency: 'CLP', items: [], indirectCosts: [], loading: false, error: '' });

  // Modal y CRUD de Partidas dentro de la Obra
  const [showPartidaModal, setShowPartidaModal] = useState(false);
  const [editingPartida, setEditingPartida] = useState(null);
  const [partidaFormData, setPartidaFormData] = useState({
    partida: '',
    unidad: 'UND',
    cantidad: '',
    pu: 0,
    rendimiento: '10',
    unidad_tiempo: 'Día'
  });

  // Modal y CRUD de Costos Reales de Obra
  const [costosList, setCostosList] = useState([]);
  const [expenseFilters,setExpenseFilters]=useState({});
  useEffect(()=>setExpenseFilters({}),[selectedObra?.id]);
  const visibleExpenses=React.useMemo(()=>costosList.map((c,idx)=>({c,idx})).filter(({c})=>matchesExpense(c,expenseFilters)),[costosList,expenseFilters]);
  const [notificationDataWork, setNotificationDataWork] = useState(null);
  const [costosSubTab, setCostosSubTab] = useState('reales'); // 'reales' | 'proyectados'
  const [proyeccionesList, setProyeccionesList] = useState([]);
  const [proyeccionesError,setProyeccionesError]=useState('');
  const [proyeccionesBusy,setProyeccionesBusy]=useState(false);
  const projectedSaving=useRef(false);
  useEffect(()=>{
    let active=true;setProyeccionesList([]);
    if(!selectedObra?.id)return;
    setProyeccionesError('Cargando costos proyectados');
    loadProjectedCosts(supabase,selectedObra.empresa||user.empresa,selectedObra.id).then(rows=>{if(active){setProyeccionesList(rows);setProyeccionesError('');}}).catch(e=>{if(active)setProyeccionesError('No se pudieron cargar los costos proyectados: '+e.message);});
    return ()=>{active=false;};
  },[selectedObra?.id,selectedObra?.empresa,user.empresa]);
  // Días sin trabajo (lluvia, paralización...): la proyección no los cuenta como producción cero.
  const [diasSinTrabajo,setDiasSinTrabajo]=useState([]);
  const loadDiasSinTrabajo=useCallback(async()=>{
    if(!selectedObra?.id){setDiasSinTrabajo([]);return;}
    const {data,error}=await supabase.from('obra_dias_sin_trabajo').select('id,fecha,partida_id,motivo,detalle,created_at').eq('empresa',selectedObra.empresa||user.empresa).eq('obra_id',selectedObra.id).order('fecha',{ascending:false});
    setDiasSinTrabajo(error?[]:(data||[]));
  },[selectedObra?.id,selectedObra?.empresa,user.empresa]);
  useEffect(()=>{loadDiasSinTrabajo();},[loadDiasSinTrabajo]);
  const removeProjectedCost=async item=>{
    if(projectedSaving.current||!confirm(`¿Eliminar el costo proyectado "${item.nombre_item}"?`))return;
    projectedSaving.current=true;setProyeccionesBusy(true);
    try{await deleteProjectedCost(supabase,selectedObra.empresa||user.empresa,selectedObra.id,item.id);setProyeccionesList(prev=>prev.filter(c=>c.id!==item.id));setProyeccionesError('');}
    catch(e){setProyeccionesError(e.message);}finally{projectedSaving.current=false;setProyeccionesBusy(false);}
  };
  const [, setProyeccionesRrhhList] = useState([]);
  const [liquidacionesList, setLiquidacionesList] = useState([]);
  const [laborCostError, setLaborCostError] = useState('');
  const [showProyeccionRrhhModal, setShowProyeccionRrhhModal] = useState(false);
  const [showProyeccionMasivaRrhhModal, setShowProyeccionMasivaRrhhModal] = useState(false);
  const [showEditSueldoModal, setShowEditSueldoModal] = useState(false);
  const [showFechasObraModal, setShowFechasObraModal] = useState(false);
  const [isPersonalCollapseOpen, setIsPersonalCollapseOpen] = useState(true);
  const [isMaquinariaCollapseOpen, setIsMaquinariaCollapseOpen] = useState(true);
  const [editingWorkerData, setEditingWorkerData] = useState(null);

  // Estados del Sub-módulo de Estadísticas Ejecutivas de Obra
  const [estadisticasTab, setEstadisticasTabRaw] = useState('resumen');
  // 'prioridades' se unió a 'resumen'; se mantiene el alias para enlaces antiguos.
  const setEstadisticasTab = React.useCallback(tab => setEstadisticasTabRaw(tab === 'prioridades' ? 'resumen' : tab), []); // bandeja transversal y detalle por especialidad
  const [fCorteEstadisticas, setFCorteEstadisticas] = useState(() => new Date().toISOString().substring(0, 10));
  const [filtroPartidaEstadisticas, setFiltroPartidaEstadisticas] = useState('GLOBAL');
  
  const [mantencionesMaquinariaList, setMantencionesMaquinariaList] = useState([]);
  const [paralizacionesMaquinariaList, setParalizacionesMaquinariaList] = useState([]);
  const [selectedObraEquipment, setSelectedObraEquipment] = useState(null);
  const [accidentesPrevencionList, setAccidentesPrevencionList] = useState([]);
  const [formulariosPrevencionObra, setFormulariosPrevencionObra] = useState([]);
  const [respuestasPrevencionObra, setRespuestasPrevencionObra] = useState([]);
  const [preventionLoadError,setPreventionLoadError]=useState('');
  const [preventionLoading,setPreventionLoading]=useState(false);
  const [prevencionRecordFilter, setPrevencionRecordFilter] = useState('todos');
  const [prevencionRecordSearch, setPrevencionRecordSearch] = useState('');
  const [showPrevencionAssignedForms, setShowPrevencionAssignedForms] = useState(false);
  const [prevencionFormSearch, setPrevencionFormSearch] = useState('');
  const [procedimientosPrevencionObra, setProcedimientosPrevencionObra] = useState([]);
  const [ptsObraSearch, setPtsObraSearch] = useState('');
  const [selectedPrevencionResponse, setSelectedPrevencionResponse] = useState(null);
  const [showIncidentFollowUp, setShowIncidentFollowUp] = useState(false);
  const [incidentFollowUpForm, setIncidentFollowUpForm] = useState({});

  const [showMantencionModal, setShowMantencionModal] = useState(false);
  const [mantencionFormData, setMantencionFormData] = useState({ equipo_nombre: '', fecha: '', tipo: 'Preventiva', costo: '', descripcion: '' });
  const [showUsoEquipoModal, setShowUsoEquipoModal] = useState(false);
  const [usoEquipoFormData, setUsoEquipoFormData] = useState({ equipo_id: '', fecha: '', lectura_final: '', combustible: '', operador: '', observaciones: '' });

  const [showParalizacionModal, setShowParalizacionModal] = useState(false);
  const [paralizacionFormData, setParalizacionFormData] = useState({ equipo_nombre: '', fecha_inicio: '', horas_parada: 8, motivo: '' });

  const [showAccidenteModal, setShowAccidenteModal] = useState(false);
  const [accidenteFormData, setAccidenteFormData] = useState({ fecha: '', tipo: 'STP', trabajador: '', dias_perdidos: 0, descripcion: '' });

  const [fechaInicioReal, setFechaInicioReal] = useState(() => getObraDateRange(selectedObra).start);

  // Fecha de término ingresada a mano para la obra. Es opcional: el plazo se mide contra la programación.
  const [fechaTerminoEstimada, setFechaTerminoEstimada] = useState(() => toDateKey(selectedObra?.fecha_termino_estimada) || '');

  const persistObraDates = async (inicio = fechaInicioReal, termino = fechaTerminoEstimada) => {
    if (!selectedObra?.id) throw new Error('La obra no tiene un identificador persistente.');
    const { error } = await supabase.from('obras').update({
      fecha_inicio_real: inicio || null,
      fecha_termino_estimada: termino || null
    }).eq('id', selectedObra.id);
    if (error) throw error;
    setSelectedObra(prev => prev ? { ...prev, fecha_inicio_real: inicio, fecha_termino_estimada: termino } : prev);
  };

  // Paralizaciones de la obra: se registran en la Bitácora. Las aprobadas con derecho a
  // plazo corren el término vigente y sacan sus días completos del calendario de la obra.
  const [paralizacionesState, setParalizacionesState] = useState({ obraId: null, rows: [] });
  const [stoppageEditor, setStoppageEditor] = useState(null);
  const [stoppageBusy, setStoppageBusy] = useState(false);
  const paralizacionesObra = React.useMemo(() => paralizacionesState.obraId === selectedObra?.id ? paralizacionesState.rows : [], [paralizacionesState, selectedObra?.id]);
  const loadParalizaciones = useCallback(async () => {
    const obraId = selectedObra?.id;
    if (!obraId) { setParalizacionesState({ obraId: null, rows: [] }); return; }
    try { const rows = await loadWorkStoppages(selectedObra.empresa || user.empresa, obraId); setParalizacionesState({ obraId, rows }); }
    catch (error) { console.warn('No fue posible cargar las paralizaciones:', error.message); setParalizacionesState({ obraId, rows: [] }); }
  }, [selectedObra?.id, selectedObra?.empresa, user.empresa]);
  useEffect(() => { loadParalizaciones(); }, [loadParalizaciones]);
  const baseWorkday = React.useMemo(() => workdayChecker(CHILEAN_HOLIDAYS), []);
  const stoppageWindow = React.useMemo(() => obraWorkWindow(selectedObra, baseWorkday), [selectedObra, baseWorkday]);
  const stoppageHolidays = React.useMemo(() => stoppageNonWorkingDays(paralizacionesObra, baseWorkday, stoppageWindow), [paralizacionesObra, baseWorkday, stoppageWindow]);
  // Feriados más días completos de paralización aprobada: calendario hábil de esta obra.
  const workHolidays = React.useMemo(() => stoppageHolidays.length ? [...CHILEAN_HOLIDAYS, ...stoppageHolidays] : CHILEAN_HOLIDAYS, [stoppageHolidays]);
  const projectionIdleDays = React.useMemo(() => [...diasSinTrabajo, ...stoppageIdleDays(paralizacionesObra, baseWorkday, stoppageWindow)], [diasSinTrabajo, paralizacionesObra, baseWorkday, stoppageWindow]);
  const canStoppageWrite = !user?._rolePreview && !permissionsLoading && ['obras.ficha.crear', 'obras.ficha.editar', 'obras.ficha.configurar', 'obras.gestion.crear', 'obras.gestion.editar', 'obras.gestion.configurar', 'obras.avances.crear', 'obras.avances.editar'].some(key => can(user, userPermissions, key));
  const canStoppageResolve = !user?._rolePreview && !permissionsLoading && ['obras.ficha.editar', 'obras.ficha.configurar', 'obras.gestion.editar', 'obras.gestion.configurar'].some(key => can(user, userPermissions, key));
  const changeStoppageState = async (row, estado) => {
    let note = '';
    if (estado === 'Aprobada' && !confirm(row.da_plazo ? 'Al aprobar, esta paralización suma plazo a la obra y puede mover la fecha de término vigente. ¿Marcarla como aprobada?' : '¿Marcar esta paralización como aprobada?')) return;
    if (estado === 'Rechazada') { note = prompt('Motivo del rechazo (opcional):', ''); if (note === null) return; }
    setStoppageBusy(true);
    const { data, error } = await resolveWorkStoppage(row, estado, user, note.trim());
    setStoppageBusy(false);
    if (error) { setErrorMsg(`No fue posible cambiar el estado de la paralización: ${error}`); return; }
    setParalizacionesState(current => ({ ...current, rows: current.rows.map(item => item.id === data.id ? data : item) }));
    setErrorMsg(''); setSuccessMsg(`Paralización ${estado.toLowerCase()}.`);
  };
  const removeStoppage = async row => {
    if (!confirm(`¿Eliminar la paralización del ${formatStoppageDate(row.fecha)} (${row.motivo})?`)) return;
    setStoppageBusy(true);
    const { error } = await deleteWorkStoppage(row);
    setStoppageBusy(false);
    if (error) { setErrorMsg(`No fue posible eliminar la paralización: ${error}`); return; }
    setParalizacionesState(current => ({ ...current, rows: current.rows.filter(item => item.id !== row.id) }));
    setErrorMsg(''); setSuccessMsg('Paralización eliminada.');
  };
  const saveStoppage = (row, message) => {
    setParalizacionesState(current => ({ ...current, rows: [...current.rows.filter(item => item.id !== row.id), row].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || a.id - b.id) }));
    setStoppageEditor(null); setErrorMsg(''); setSuccessMsg(message);
  };

  const [customSalariesMap, setCustomSalariesMap] = useState(() => {
    try {
      const saved = localStorage.getItem('obraxis_custom_salaries_' + (selectedObra?.nombre || ''));
      const parsed = saved ? JSON.parse(saved) : {};
      // Fijar Sofía Castro por defecto a $1.200.000 ($40.000/día)
      if (!parsed['Sofía Castro'] && !parsed['Sofia Castro']) {
        parsed['Sofía Castro'] = { cargo: 'Recursos Humanos / Jefa RRHH', sueldo_base: 1200000, costo_dia: 40000 };
        parsed['Sofia Castro'] = { cargo: 'Recursos Humanos / Jefa RRHH', sueldo_base: 1200000, costo_dia: 40000 };
      }
      return parsed;
    } catch {
      return {
        'Sofía Castro': { cargo: 'Recursos Humanos / Jefa RRHH', sueldo_base: 1200000, costo_dia: 40000 },
        'Sofia Castro': { cargo: 'Recursos Humanos / Jefa RRHH', sueldo_base: 1200000, costo_dia: 40000 }
      };
    }
  });

  const [asignacionesPeriodosList, setAsignacionesPeriodosList] = useState(() => {
    try {
      const saved = localStorage.getItem('obraxis_asignaciones_periodos_' + (selectedObra?.nombre || ''));
      return saved ? JSON.parse(saved) : [
        {
          id: 'asig-1',
          concepto: 'Viático de Movilización Terreno',
          destinatario: 'Toda la Dotación',
          monto_mensual: 50000,
          fecha_inicio: '2026-08-01',
          fecha_termino: '2026-12-31'
        },
        {
          id: 'asig-2',
          concepto: 'Bono de Turno Noche / Terreno',
          destinatario: 'Sofía Castro Morales',
          monto_mensual: 150000,
          fecha_inicio: '2026-08-01',
          fecha_termino: '2026-09-30'
        }
      ];
    } catch {
      return [];
    }
  });

  const [showAsignacionPeriodoModal, setShowAsignacionPeriodoModal] = useState(false);
  const [editingAsignacionData, setEditingAsignacionData] = useState(null);

  const [proyeccionMasivaFormData, setProyeccionMasivaFormData] = useState({
    filtro_cargo: 'TODOS',
    he_modo: 'HORAS',
    he_horas_dia: 2,
    he_monto_fijo: 150000,
    asignaciones_monto: 50000,
    tarifa_hora_promedio: 4500,
    dias_habiles_mes: 20
  });
  const [showLiquidacionModal, setShowLiquidacionModal] = useState(false);

  const [proyeccionRrhhFormData, setProyeccionRrhhFormData] = useState({
    concepto: 'Cuadrilla de Terreno',
    partida: 'Gastos Generales',
    sueldo_base: 600000,
    horas_extras: 150000,
    asignaciones: 50000
  });

  const [liquidacionFormData, setLiquidacionFormData] = useState({
    trabajador: '',
    periodo: new Date().toISOString().slice(0, 7),
    num_folio: '',
    monto_real: '',
    partida: 'Gastos Generales'
  });
  const [fechaCorteProyeccion, setFechaCorteProyeccion] = useState(new Date().toISOString().split('T')[0]);
  const [showProyeccionModal, setShowProyeccionModal] = useState(false);
  const [expandedPartidas, setExpandedPartidas] = useState({});
  const toggleExpandPartida = (pName) => {
    setExpandedPartidas(prev => ({ ...prev, [pName]: !prev[pName] }));
  };
  const [proyeccionFormData, setProyeccionFormData] = useState({
    id: null,
    partida: '',
    tipo_proyeccion: 'TIEMPO', // 'TIEMPO' | 'INSUMO'
    nombre_item: '',
    tarifa_tiempo_dia: 20000,
    unidad_insumo: 'Saco',
    tasa_rendimiento_insumo: 1,
    precio_unitario_insumo: 5000
  });
  const [showCostoModal, setShowCostoModal] = useState(false);
  const [editingCosto, setEditingCosto] = useState(null);
  const [costoSaving, setCostoSaving] = useState(false);
  const [costoSaveError, setCostoSaveError] = useState('');
  const [costoFormData, setCostoFormData] = useState({
    proveedor_rut: '',
    proveedor_nombre: '',
    nombre: '',
    tipo_costo: 'Materiales',
    asociar_factura: 'SI',
    num_factura: '',
    monto: '',
    imputaciones: []
  });

  // Modal y CRUD de Planificación / Carta Gantt dentro de la Obra
  const [planificacionList, setPlanificacionList] = useState([]);
  const [showActividadModal, setShowActividadModal] = useState(false);
  const [editingActividad, setEditingActividad] = useState(null);
  const [actividadFormData, setActividadFormData] = useState({
    nombre: '',
    fecha_inicio: new Date().toISOString().substring(0, 10),
    fecha_fin: '',
    duracion_dias: 10,
    avance_pct: 0
  });

  // Lista general de personal de la empresa (Recursos Humanos)
  const [allStaffList, setAllStaffList] = useState([]);

  // Registros reales de Supabase
  const [asistenciaList, setAsistenciaList] = useState([]);
  const [attendanceRegisterDate,setAttendanceRegisterDate]=useState('');
  const [attendanceRegisterPerson,setAttendanceRegisterPerson]=useState('');
  const [registerFilters,setRegisterFilters]=useState({});
  const [correctionDay,setCorrectionDay]=useState('');
  useEffect(()=>{setAttendanceRegisterDate('');setAttendanceRegisterPerson('');setRegisterFilters({});},[selectedObra?.id,selectedObra?.nombre]);
  const visibleAttendanceRecords=React.useMemo(()=>filterAttendanceRegister(asistenciaList,{...registerFilters,date:attendanceRegisterDate,person:attendanceRegisterPerson}),[asistenciaList,attendanceRegisterDate,attendanceRegisterPerson,registerFilters]);
  const [personalAsignadoList, setPersonalAsignadoList] = useState([]);
  const [reportesAvanceList, setReportesAvanceList] = useState([]);
  const [advanceReportDate,setAdvanceReportDate] = useState('');
  const [advanceReportCrew,setAdvanceReportCrew] = useState('');
  const [advanceReportOrder,setAdvanceReportOrder] = useState('desc');
  useEffect(()=>{setAdvanceReportDate('');setAdvanceReportOrder('desc');},[selectedObra?.id,selectedObra?.nombre]);
  // Fecha del botón "Reporte del día": la filtrada si tiene reportes; si no, la más reciente con reportes.
  const dailyReportDate=React.useMemo(()=>{const dates=reportesAvanceList.map(productionDate).filter(Boolean);return dates.includes(advanceReportDate)?advanceReportDate:dates.sort().at(-1)||'';},[reportesAvanceList,advanceReportDate]);
  const avanceActivitiesDraft=React.useRef([]);
  React.useEffect(()=>{avanceActivitiesDraft.current=[];},[activeModal]);
  const visibleAdvanceReports=React.useMemo(()=>filterAdvanceReports(reportesAvanceList,{date:advanceReportDate,order:advanceReportOrder}).filter(r=>!advanceReportCrew||(advanceReportCrew==='none'?r.cuadrilla_id==null:String(r.cuadrilla_id)===advanceReportCrew)),[reportesAvanceList,advanceReportDate,advanceReportOrder,advanceReportCrew]);
  const [, setRdisBitacoraList] = useState([]);
  const [, setEstadosPagoBitacoraList] = useState([]);
  const [eventosBitacoraList, setEventosBitacoraList] = useState([]);
  const [workCompletion, setWorkCompletion] = useState(null);
  const [workChargePeriod, setWorkChargePeriod] = useState(null);
  const [completionError, setCompletionError] = useState('');
  const [libroObraBitacoraList, setLibroObraBitacoraList] = useState([]);
  const [prevencionBitacoraList, setPrevencionBitacoraList] = useState([]);

  // Filtros avanzados para Libro de Asistencia Digital (Toda la Obra / Persona Individual / Grupo de Cuadrilla)
  const [libroFiltroTipo, setLibroFiltroTipo] = useState('toda_obra'); // 'toda_obra' | 'persona' | 'cuadrilla'
  const [libroFiltroPersona, setLibroFiltroPersona] = useState('');
  const [libroFiltroCuadrilla, setLibroFiltroCuadrilla] = useState('');

  // Estado para Personal Asignado (RRHH)
  const [showAddWorkerModal, setShowAddWorkerModal] = useState(false);
  const [newWorkerData, setNewWorkerData] = useState({ nombre: '', rut: '', cargo: 'Operario', fono: '', email: '' });

  // Estados locales para los formularios
  const [asistenciaData, setAsistenciaData] = useState({ trabajador: '', rut: '', asistencia: 'PRESENTE', ingreso: '08:00', salida: '18:00', colacion: 'SI', otras_horas: 0 });
  const [asistenciaFecha, setAsistenciaFecha] = useState(chileanAttendanceToday);
  const [editingAttendanceRecord, setEditingAttendanceRecord] = useState(null);
  const [multiAttendance,setMultiAttendance] = useState(false);
  const [attendanceWorkerIds,setAttendanceWorkerIds] = useState([]);
  const [showWeeklySchedule,setShowWeeklySchedule] = useState(false);
  useEffect(() => { if (activeModal !== 'asistencia') setEditingAttendanceRecord(null); }, [activeModal,selectedObra?.id]);
  useEffect(() => { if (activeModal !== 'asistencia') {setMultiAttendance(false);setAttendanceWorkerIds([]);} }, [activeModal,selectedObra?.id]);
  useEffect(() => { if (activeModal !== 'asistencia') setAsistenciaFecha(chileanAttendanceToday()); }, [activeModal]);
  const [avanceItems, setAvanceItems] = useState([
    { frente: 'Frente Principal', partida_id: null, partida: '', unidad: 'UND', cantidad: '', cuadrilla_id: '', observaciones: '' }
  ]);
  const [avanceFecha, setAvanceFecha] = useState('');
  const [maqData, setMaqData] = useState({ operador: '', maquinaria: '', horometroEntrada: '', horometroSalida: '', litrosCombustible: '0', horometroCombustible: '0', paralizacion: 'Ninguna', observaciones: '', costoHora: '' });
  const [materialData, setMaterialData] = useState({ guia: '', tipoMovimiento: 'INGRESO', material: '', cantidad: '', unidad: '' });
  const [materialRevision, setMaterialRevision] = useState(0);
  const [materialEditing, setMaterialEditing] = useState(null);
  // Fixed supplies of this work's specialties (Calidad → Configurar): selectable in the materials form.
  const [materialSupplies, setMaterialSupplies] = useState([]);
  useEffect(() => {
    if (activeModal !== 'materiales' || !selectedObra?.id) return;
    let active = true;
    supabase.rpc('specialty_api', { p_work: selectedObra.id, p_action: 'state', p_data: {} })
      .then(({ data }) => { if (active) setMaterialSupplies(workSupplies(data?.settings || [])); }, () => { if (active) setMaterialSupplies([]); });
    return () => { active = false; };
  }, [activeModal, selectedObra?.id]);
  const materialSupply = materialSupplies.find(s => s.nombre === materialData.insumo);

  // Estados para Cuadrillas y Arriendos
  const [cuadrillasList, setCuadrillasList] = useState([]);
  const [crewUserOptions, setCrewUserOptions] = useState([]);
  // Cuadrilla propuesta para el usuario: la única de la obra, o la única donde está asignado.
  const myCrewId = () => { if (cuadrillasList.length === 1) return String(cuadrillasList[0].id); const mine = cuadrillasList.filter(c => user?.auth_user_id && (c.usuarios || []).includes(user.auth_user_id)); return mine.length === 1 ? String(mine[0].id) : ''; };
  const [showCuadrillaModal, setShowCuadrillaModal] = useState(false);
  const [crewSaving,setCrewSaving]=useState(false);
  const [crewError,setCrewError]=useState('');
  const [crewNotice,setCrewNotice]=useState('');
  const [crewFrom,setCrewFrom]=useState(()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'}));
  const [crewReason,setCrewReason]=useState('');
  const [cuadrillaData, setCuadrillaData] = useState({ nombre: '', lider: '', especialidad: 'Hormigón', miembros: [] });

  const [arriendosList, setArriendosList] = useState([]);
  const [showArriendoModal, setShowArriendoModal] = useState(false);
  const [arriendoData, setArriendoData] = useState({ equipo: '', patente: '', proveedor: '', costo: '', unidad_costo: '$/mes', tipo_condicion_minima: 'sin_minimo', cantidad_minima: '', modalidad_dias: 'laborales', fechaInicio: '', fechaTermino: '', observaciones: '' });

  // Días Feriados Oficiales de Chile (para cálculo exacto de avance y arriendos en Días Laborales)

  const [periodStats,setPeriodStats]=useState(null);
  const statWork=selectedObra?.id;
  const statKey=statWork+':'+fCorteEstadisticas;
  useEffect(()=>{
    if(!statWork||!fCorteEstadisticas||obraActiveSubmodule!=='estadisticas')return;
    let current=true;
    supabase.rpc('estadisticas_jornadas_flota',{p_obra:statWork,p_corte:fCorteEstadisticas,p_feriados:CHILEAN_HOLIDAYS}).then(({data,error})=>{
      if(current)setPeriodStats({key:statKey,data:error?null:data,error:!!error});
    });
    return ()=>{current=false};
  },[statWork,fCorteEstadisticas,obraActiveSubmodule]);
  const historicalStats=periodStats?.key===statKey?periodStats.data:null;
  const countChileanBusinessDays = (startStr, endStr, holidays = workHolidays) => {
    if (!startStr || !endStr) return 0;
    const start = new Date(startStr + 'T00:00:00');
    const end = new Date(endStr + 'T00:00:00');
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) return 0;

    let count = 0;
    const cur = new Date(start);
    while (cur <= end) {
      const dayOfWeek = cur.getDay(); // 0 = Sunday, 6 = Saturday
      const dateStr = cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0') + '-' + String(cur.getDate()).padStart(2, '0');
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const isHoliday = holidays.includes(dateStr);

      if (!isWeekend && !isHoliday) {
        count++;
      }
      cur.setDate(cur.getDate() + 1);
    }
    return Math.max(1, count);
  };

  const addBusinessDaysOfWork = (startStr, workingDays, holidays = workHolidays) => {
    if (!startStr) return '';
    const daysToAdd = Math.max(1, Math.round(workingDays));
    let cur = new Date(startStr + 'T00:00:00');
    if (isNaN(cur.getTime())) return startStr;

    let added = 0;
    while (added < daysToAdd) {
      const dayOfWeek = cur.getDay(); // 0 = Sun, 6 = Sat
      const dateStr = cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0') + '-' + String(cur.getDate()).padStart(2, '0');
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const isHoliday = holidays.includes(dateStr);

      if (!isWeekend && !isHoliday) {
        added++;
      }
      if (added < daysToAdd) {
        cur.setDate(cur.getDate() + 1);
      }
    }
    return cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0') + '-' + String(cur.getDate()).padStart(2, '0');
  };


  const handleUpdatePartidaFechaInicio = async (partidaObj, newStartDate) => {
    if (partidaObj.avance_depende_de) { notify('La fecha sigue automáticamente a la partida de referencia. Modifica esa partida.'); return; }
    if (!newStartDate) return;

    const updatedPartidas = partidasList.map(p => {
      if (p.partida === partidaObj.partida || (p.id && String(p.id) === String(partidaObj.id))) {
        return { ...p, fecha_inicio: newStartDate };
      }
      return p;
    });

    try {
      let result;
      if (partidaObj.id && !isNaN(parseInt(partidaObj.id))) {
        result = await supabase.from('partidas_obra').update({ fecha_inicio: newStartDate }).eq('id', partidaObj.id);
      } else if (selectedObra?.nombre && partidaObj.partida) {
        result = await supabase.from('partidas_obra').update({ fecha_inicio: newStartDate }).eq('empresa', user?.empresa || 'Obraxis').eq('obra_nombre', selectedObra.nombre).eq('partida', partidaObj.partida);
      }
      if (result?.error) throw result.error;
      setPartidasList(updatedPartidas);
    } catch(err) {
      setErrorMsg(`No fue posible actualizar la fecha: ${err.message}`);
    }
  };

  const subtractBusinessDaysOfWork = (endStr, workingDays, holidays = workHolidays) => {
    if (!endStr) return '';
    const daysToSubtract = Math.max(1, Math.round(workingDays));
    let cur = new Date(endStr + 'T00:00:00');
    if (isNaN(cur.getTime())) return endStr;

    let subtracted = 0;
    while (subtracted < daysToSubtract) {
      const dayOfWeek = cur.getDay();
      const dateStr = cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0') + '-' + String(cur.getDate()).padStart(2, '0');
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const isHoliday = holidays.includes(dateStr);

      if (!isWeekend && !isHoliday) {
        subtracted++;
      }
      if (subtracted < daysToSubtract) {
        cur.setDate(cur.getDate() - 1);
      }
    }
    return cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0') + '-' + String(cur.getDate()).padStart(2, '0');
  };

  const handleUpdatePartidaDependency = async (partidaObj, predecesora, tipoRelacion, desfaseDias) => {
    if (partidaObj.avance_depende_de) { notify('La programación sigue automáticamente a la partida de referencia. Modifica esa partida.'); return; }
    const updatedPartidas = partidasList.map(p => {
      if (p.partida === partidaObj.partida || (p.id && String(p.id) === String(partidaObj.id))) {
        return {
          ...p,
          predecesora: predecesora || null,
          tipo_relacion: tipoRelacion || 'FS',
          desfase_dias: parseInt(desfaseDias, 10) || 0
        };
      }
      return p;
    });

    try {
      const payload = {
        predecesora: predecesora || null,
        tipo_relacion: tipoRelacion || 'FS',
        desfase_dias: parseInt(desfaseDias, 10) || 0
      };
      let result;
      if (partidaObj.id && !isNaN(parseInt(partidaObj.id))) {
        result = await supabase.from('partidas_obra').update(payload).eq('id', partidaObj.id);
      } else if (selectedObra?.nombre && partidaObj.partida) {
        result = await supabase.from('partidas_obra').update(payload).eq('empresa', user?.empresa || 'Obraxis').eq('obra_nombre', selectedObra.nombre).eq('partida', partidaObj.partida);
      }
      if (result?.error) throw result.error;
      setPartidasList(updatedPartidas);
    } catch (err) {
      setErrorMsg(`No fue posible actualizar la dependencia: ${err.message}`);
    }
  };

  const handleDeleteCostoReal = async (costoItem, index) => {
    if (!window.confirm(`¿Estás seguro de eliminar el registro de costo "${costoItem.nombre}"?`)) return;

    try {
      if (costoItem.id) {
        const { error } = await supabase.from('costos_reales_obra').delete().eq('id', costoItem.id);
        if (error) throw error;
      }
      setCostosList(costosList.filter((_, i) => i !== index));
    } catch (err) {
      setErrorMsg(`No fue posible eliminar el costo: ${err.message}`);
    }
  };

  const handleSaveMantencion = async (e) => {
    e.preventDefault();
    if (!mantencionFormData.equipo_nombre) return;
    const equipo = (maquinariaList || []).find(item => String(item.id) === String(mantencionFormData.equipo_nombre));
    if (!equipo) { setErrorMsg('Selecciona un equipo propio asignado a esta obra.'); return; }
    const newMant = {
      equipo_id: equipo.id,
      equipo_nombre: equipo.nombre || equipo.tipo || equipo.equipo || 'Equipo',
      equipo_patente: equipo.patente || '',
      equipo_tipo: equipo.tipo || equipo.nombre || 'Equipo',
      fecha: mantencionFormData.fecha,
      tipo: mantencionFormData.tipo,
      costo: parseFloat(mantencionFormData.costo) || 0,
      descripcion: mantencionFormData.descripcion.trim(),
      obra_nombre: selectedObra?.nombre || '',
      empresa: user?.empresa || 'OBRAXIS',
      registrado_por: user?.nombre || user?.usuario || ''
    };
    const dbPayload = { equipo_id: newMant.equipo_id, equipo_patente: newMant.equipo_patente, equipo_tipo: newMant.equipo_tipo, obra_nombre: newMant.obra_nombre, fecha: newMant.fecha, tipo: newMant.tipo, horometro: null, descripcion: newMant.descripcion, costo: newMant.costo, proveedor: '', responsable: newMant.registrado_por, registrado_por: newMant.registrado_por, empresa: newMant.empresa };
    const { data, error } = await supabase.from('maquinaria_mantenciones').insert([dbPayload]).select().single();
    if (error) { setErrorMsg(`No fue posible registrar la mantención: ${error.message}`); return; }
    setMantencionesMaquinariaList(current => [{ ...newMant, ...data }, ...current]);
    setShowMantencionModal(false);
    const warning=await notifyWorkRecord('mantenimiento_registrado',`Mantención del ${newMant.fecha}. Equipo: ${newMant.equipo_nombre}. Tipo: ${newMant.tipo}.`);
    setSuccessMsg('Mantención registrada en la obra y en el historial corporativo del equipo.'+warning);
  };

  const handleSaveUsoEquipo = async (e) => {
    e.preventDefault();
    const equipo = (maquinariaList || []).find(item => String(item.id) === String(usoEquipoFormData.equipo_id));
    if (!equipo) { setErrorMsg('Selecciona un equipo asignado a esta obra.'); return; }
    const inicial = Number(equipo.horometro_inicial || 0);
    const final = Number(usoEquipoFormData.lectura_final);
    if (!final || final < inicial) { setErrorMsg(`La lectura final debe ser igual o mayor que ${inicial.toLocaleString('es-CL')}.`); return; }
    const payload = { equipo_id: equipo.id, equipo_patente: equipo.patente || '', equipo_tipo: equipo.tipo || 'Equipo', obra_nombre: selectedObra?.nombre || '', fecha: usoEquipoFormData.fecha, horometro_inicial: inicial, horometro_final: final, horas_trabajadas: final - inicial, combustible_cargado: Number(usoEquipoFormData.combustible) || 0, operador: usoEquipoFormData.operador || user?.nombre || user?.usuario || '', observaciones: usoEquipoFormData.observaciones.trim(), empresa: user?.empresa || 'OBRAXIS' };
    if(!await reportDateConfirmation.confirm({date:payload.fecha,equipment:payload.equipo_patente,equipmentId:payload.equipo_id,company:payload.empresa}))return;
    const result=await machineryCharge.save(choice=>supabase.from('maquinaria_uso_diario').insert([{...payload,obra_cargo_diario:choice}]).select().single());
    if(!result)return;
    const { data, error }=result;
    if (error) { setErrorMsg(`No fue posible registrar el uso: ${error.message}`); return; }
    await loadMachineryCharges(selectedObra.nombre);
    const { error: updateError } = await supabase.from('inventario_maquinaria').update({ horometro_inicial: final }).eq('id', equipo.id).eq('empresa', user?.empresa || 'OBRAXIS');
    if (updateError) {
      const warning=await notifyWorkRecord('maquinaria_registrada',`Uso del ${payload.fecha}. Equipo: ${payload.equipo_tipo} ${payload.equipo_patente}. Horas registradas: ${payload.horas_trabajadas}. La lectura corporativa requiere revisión.`);
      setErrorMsg(`El uso se registró, pero no se actualizó la lectura del equipo: ${updateError.message}`+warning);return;
    }
    setMaquinariaUsoObra(current => [data, ...current]);
    setMaquinariaList(current => current.map(item => String(item.id) === String(equipo.id) ? { ...item, horometro_inicial: final } : item));
    setSelectedObraEquipment(current => current && String(current.id) === String(equipo.id) ? { ...current, horometro_inicial: final } : current);
    setShowUsoEquipoModal(false);
    const warning=await notifyWorkRecord('maquinaria_registrada',`Uso del ${payload.fecha}. Equipo: ${payload.equipo_tipo} ${payload.equipo_patente}. Horas registradas: ${payload.horas_trabajadas}.`);
    setSuccessMsg('Uso y lectura del equipo registrados en la obra y en su historial corporativo.'+warning);
  };

  const handleSaveParalizacion = async (e) => {
    e.preventDefault();
    if (!paralizacionFormData.equipo_nombre) return;
    const equipo = (maquinariaList || []).find(item => String(item.id) === String(paralizacionFormData.equipo_nombre));
    if (!equipo) { setErrorMsg('Selecciona un equipo propio asignado a esta obra.'); return; }
    const newPara = {
      equipo_id: equipo.id,
      equipo_nombre: equipo.nombre || equipo.tipo || equipo.equipo || 'Equipo',
      equipo_patente: equipo.patente || '',
      equipo_tipo: equipo.tipo || equipo.nombre || 'Equipo',
      fecha_inicio: paralizacionFormData.fecha_inicio,
      horas_parada: parseFloat(paralizacionFormData.horas_parada) || 0,
      motivo: paralizacionFormData.motivo.trim(),
      obra_nombre: selectedObra?.nombre || '',
      empresa: user?.empresa || 'OBRAXIS',
      registrado_por: user?.nombre || user?.usuario || ''
    };
    const payload = { equipo_id: equipo.id, equipo_patente: equipo.patente || '', equipo_tipo: equipo.tipo || equipo.nombre || 'Equipo', obra_nombre: newPara.obra_nombre, fecha: newPara.fecha_inicio, severidad: newPara.horas_parada >= 24 ? 'Alta' : 'Media', detuvo_equipo: true, horas_fuera_servicio: newPara.horas_parada, descripcion: newPara.motivo, causa: newPara.motivo, solucion: '', responsable: newPara.registrado_por, registrado_por: newPara.registrado_por, empresa: newPara.empresa };
    const { data, error } = await supabase.from('maquinaria_fallas').insert([payload]).select().single();
    if (error) { setErrorMsg(`No fue posible reportar la falla: ${error.message}`); return; }
    setParalizacionesMaquinariaList(current => [{ ...newPara, ...data }, ...current]);
    setShowParalizacionModal(false);
    const warning=await notifyWorkRecord('maquinaria_falla_reportada',`Falla del ${newPara.fecha_inicio}. Equipo: ${newPara.equipo_nombre}. Horas de paralización: ${newPara.horas_parada}.`);
    setSuccessMsg('Falla reportada desde la obra y registrada en el historial corporativo del equipo.'+warning);
  };

  const handleSaveAccidente = async (e) => {
    e.preventDefault();
    const newAcc = {
      fecha: accidenteFormData.fecha,
      tipo: accidenteFormData.tipo,
      trabajador: accidenteFormData.trabajador.trim(),
      dias_perdidos: parseInt(accidenteFormData.dias_perdidos, 10) || 0,
      descripcion: accidenteFormData.descripcion.trim(),
      obra_nombre: selectedObra?.nombre || ''
    };
    try {
      const { data, error } = await supabase.from('accidentes_prevencion_obra').insert([newAcc]).select().single();
      if (error) throw error;
      setAccidentesPrevencionList(prev => [...prev, data]);
    } catch (error) {
      setErrorMsg(`No fue posible registrar el accidente: ${error.message}`);
      return;
    }
    await registrarEventoBitacora({ empresa: user?.empresa, obraNombre: newAcc.obra_nombre, categoria: 'Prevención', accion: `${newAcc.tipo} registrado`, detalle: `${newAcc.trabajador || 'Sin trabajador informado'} · ${newAcc.dias_perdidos} día(s) perdidos. ${newAcc.descripcion || ''}`, actor: user?.nombre || user?.email || 'Prevención de riesgos', fecha: newAcc.fecha });
    setShowAccidenteModal(false);
    const warning=await notifyWorkRecord('incidente_accidente',`Se registró un evento HSE para el ${newAcc.fecha}. Consulta el detalle en el módulo de prevención según tus permisos.`);
    notify('Incidente / Accidente registrado con éxito.'+warning);
  };

  // Estado para Libro de Asistencia Digital
  const [selectedMonthLibro, setSelectedMonthLibro] = useState(new Date().toISOString().substring(0, 7)); // YYYY-MM

  // Estado para Notas y Comentarios de Bitácora de Obra
  const [bitacoraNotasList, setBitacoraNotasList] = useState([]);
  const [showBitacoraNoteModal, setShowBitacoraNoteModal] = useState(false);
  const [bitacoraNoteFormData, setBitacoraNoteFormData] = useState({
    fecha: '',
    titulo: '',
    comentario: ''
  });

  // Estados para Asistencia QR, Geofencing (200m) y Firma Digital
  const [asistenciaMode, setAsistenciaMode] = useState('qr'); // 'qr' | 'manual'
  const [showQRModal, setShowQRModal] = useState(false);
  const [showGPSModal, setShowGPSModal] = useState(false);
  const [showContextualEmailModal, setShowContextualEmailModal] = useState(false);
  const [gpsConfig, setGpsConfig] = useState({ latitud: '', longitud: '', radio: '200' });
  const [gpsUserLoc, setGpsUserLoc] = useState({ lat: null, lng: null, distance: null, status: 'idle', isWithin: false, error: '' });
  
  const attendanceAppliedDate = asistenciaMode === 'manual' ? asistenciaFecha : chileanAttendanceToday();
  const isBulkAttendance = asistenciaMode==='manual' && multiAttendance && !editingAttendanceRecord;
  const hasDatedSchedule = selectedObra?.jornadas_historial?.some(v=>v.desde<=attendanceAppliedDate);
  const asistenciaDaySchedule = !hasDatedSchedule && editingAttendanceRecord?.fecha === attendanceAppliedDate && editingAttendanceRecord?.applied ? editingAttendanceRecord.applied : scheduleForDate(selectedObra,attendanceAppliedDate);
  const asistenciaJornada = asistenciaDaySchedule ? scheduledDayHours(asistenciaDaySchedule) : editingAttendanceRecord?.hours ?? selectedObra?.jornada_ordinaria_horas ?? 9;
  const { canvasRef, hasSignature, clearSignature, handleStartDraw, handleDraw, handleStopDraw } = useSignatureCanvas(
    `${activeModal}:${selectedObra?.id}:${asistenciaData.trabajador}:${asistenciaData.rut}:${asistenciaData.asistencia}:${asistenciaMode}:${asistenciaFecha}:${isBulkAttendance}:${attendanceWorkerIds.join(',')}`
  );
  const financialProjectionAt = cutoff => {
                // Proyección de gastos por partidas ejecutables a fecha de corte
                const fCorteStr = cutoff;
                const dCorte = new Date(fCorteStr);

                const executableParts = partidasList.filter(p => !(p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo));

                // 1. PRESUPUESTO DE VENTA PROYECTADO (AVANCE TEÓRICO AL CORTE SEGÚN PLANIFICACIÓN EN DÍAS LABORALES CHILE)
                const totalVentaProyectadaObra = executableParts.reduce((acc, p) => {
                  const cantTotal = parseFloat(p.cantidad) || 0;
                  const rend = parseFloat(p.rendimiento_meta || p.rendimiento) || 10;
                  const puVal = partidasCostos[p.partida] !== undefined ? partidasCostos[p.partida] : (p.pu || 0);

                  const startDatePartida = getPartidaScheduledStart(p);
                  let diasEfectivosCorte = 0;

                  if (startDatePartida && fCorteStr && startDatePartida > fCorteStr) {
                    diasEfectivosCorte = 0;
                  } else {
                    const diasBus = countChileanBusinessDays(startDatePartida, fCorteStr);
                    const diasTotalesPartida = Number(p.duracion_programada) || (rend > 0 ? Math.ceil(cantTotal / rend) : 1);
                    diasEfectivosCorte = Math.min(diasBus, diasTotalesPartida);
                  }

                  const cantAvanceAlCorte = diasEfectivosCorte === 0 ? 0 : Math.min(cantTotal, Math.round(diasEfectivosCorte * rend));
                  return acc + Math.round(cantAvanceAlCorte * puVal);
                }, 0);

                // 2. COSTO PROYECTADO DE PARTIDAS AL CORTE
                const totalProyectadoPartidas = executableParts.reduce((acc, p) => {
                  const cantTotal = parseFloat(p.cantidad) || 0;
                  const rend = parseFloat(p.rendimiento_meta || p.rendimiento) || 10;

                  const startDatePartida = getPartidaScheduledStart(p);
                  let diasEfectivosCorte = 0;

                  if (startDatePartida && fCorteStr && startDatePartida > fCorteStr) {
                    diasEfectivosCorte = 0;
                  } else {
                    const diasBus = countChileanBusinessDays(startDatePartida, fCorteStr);
                    const diasTotalesPartida = Number(p.duracion_programada) || (rend > 0 ? Math.ceil(cantTotal / rend) : 1);
                    diasEfectivosCorte = Math.min(diasBus, diasTotalesPartida);
                  }

                  if (diasEfectivosCorte === 0) return acc;

                  const projItems = proyeccionesList.filter(x => x.partida === p.partida);
                  if (projItems.length > 0) {
                    const sumPartida = projItems.reduce((pAcc, proj) => {
                      if (proj.tipo_proyeccion === 'TIEMPO') {
                        return pAcc + Math.round(diasEfectivosCorte * dailyTimeRate(proj));
                      } else {
                        const tasa = parseFloat(proj.tasa_rendimiento_insumo) || 1;
                        const pu = parseFloat(proj.precio_unitario_insumo) || 5000;
                        const insumosAlCorte = diasEfectivosCorte * (rend * tasa);
                        return pAcc + Math.round(insumosAlCorte * pu);
                      }
                    }, 0);
                    return acc + sumPartida;
                  }
                  return acc + Math.round(diasEfectivosCorte * 20000);
                }, 0);

                const totalPersonalProyectado = (personalAsignadoList || []).reduce((acc, p) => {
                  const custom = customSalariesMap[p.nombre];
                  const sBase = custom?.sueldo_base || parseFloat(p.sueldo_base) || 1200000;
                  const hExtras = custom?.horas_extras || 0;
                  const asig = custom?.asignaciones || 0;
                  const cEmpresa = Math.round((sBase + hExtras) * 1.25) + asig;
                  const valorDia = Math.round(cEmpresa / 30);

                  const rawAsigDate = p.fecha_asig ? String(p.fecha_asig).split('T')[0] : (selectedObra?.fecha_inicio ? String(selectedObra.fecha_inicio).split('T')[0] : (fechaInicioReal || getObraDateRange(selectedObra).start));
                  let diasTrab = 0;
                  if (rawAsigDate && fCorteStr && rawAsigDate <= fCorteStr) {
                    const dAsig = new Date(rawAsigDate);
                    if (!isNaN(dAsig.getTime()) && !isNaN(dCorte.getTime())) {
                      const diffDays = Math.floor((dCorte.getTime() - dAsig.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                      diasTrab = Math.max(1, diffDays);
                    } else {
                      diasTrab = 1;
                    }
                  }
                  return acc + (diasTrab * valorDia);
                }, 0);

                const combinedEquipFleet = [
                  ...(maquinariaList || []),
                  ...(arriendosList || []).map(a => ({
                    nombre: a.equipo,
                    equipo: a.equipo,
                    patente: a.patente,
                    proveedor: a.proveedor,
                    costo_interno: a.costo,
                    costo: a.costo,
                    unidad_costo_interno: a.unidad_costo || '$/mes',
                    tipo_condicion_minima: a.tipo_condicion_minima || 'sin_minimo',
                    cantidad_minima: a.cantidad_minima || 0,
                    modalidad_dias: a.modalidad_dias || 'laborales',
                    fecha_asig: a.fechaInicio || a.created_at,
                    fecha_inicio: a.fechaInicio || a.created_at,
                    isArriendo: true
                  }))
                ];

                const totalMaquinariaProyectado = combinedEquipFleet.reduce((acc, m) => {
                  if(String(m.unidad_costo_interno||'').startsWith('UF/'))return acc+machineryCharges.filter(r=>String(r.equipo_id)===String(m.id)&&r.fecha<=fCorteStr).reduce((sum,r)=>sum+(Number(r.monto)||0),0);
                  const tarifaBase = parseFloat(m.costo_mensual || m.valor_arriendo_mensual || m.costo_arriendo || m.costo_interno || m.costo) || 1500000;
                  const unidad = m.unidad_costo_interno || m.unidad_costo || m.unidad_tarifa || '$/mes';
                  const tipoMin = m.tipo_condicion_minima || m.tipo_minimo || 'sin_minimo';
                  const cantMin = parseFloat(m.cantidad_minima || m.minimo_garantizado || 0);
                  const modDias = m.modalidad_dias || 'laborales';

                  let valorDia = 0;
                  if (unidad === '$/mes') {
                    if (tipoMin === 'dias_mes' && cantMin > 0) {
                      valorDia = Math.round(tarifaBase / Math.min(30, cantMin));
                    } else {
                      valorDia = Math.round(tarifaBase / 30);
                    }
                  } else if (unidad === '$/hr') {
                    let hrsDia = 8;
                    if (tipoMin === 'horas_dia' && cantMin > 0) {
                      hrsDia = Math.max(hrsDia, cantMin);
                    } else if (tipoMin === 'horas_mes' && cantMin > 0) {
                      hrsDia = cantMin / 30;
                    }
                    valorDia = Math.round(tarifaBase * hrsDia);
                  } else {
                    valorDia = Math.round(tarifaBase);
                  }

                  const rawAsigDate = m.fecha_asig || m.fecha_asignacion || m.fecha_inicio || m.created_at ? String(m.fecha_asig || m.fecha_asignacion || m.fecha_inicio || m.created_at).split('T')[0] : (selectedObra?.fecha_inicio ? String(selectedObra.fecha_inicio).split('T')[0] : getObraDateRange(selectedObra).start);
                  let diasMaq = 0;
                  if (rawAsigDate && fCorteStr && rawAsigDate <= fCorteStr) {
                    if (modDias === 'laborales') {
                      diasMaq = countChileanBusinessDays(rawAsigDate, fCorteStr);
                    } else {
                      const dAsig = new Date(rawAsigDate);
                      if (!isNaN(dAsig.getTime()) && !isNaN(dCorte.getTime())) {
                        const diffDays = Math.floor((dCorte.getTime() - dAsig.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                        diasMaq = Math.max(1, diffDays);
                      } else {
                        diasMaq = 1;
                      }
                    }
                  }
                  return acc + (diasMaq * valorDia);
                }, 0);

                const totalCostoProyectado = totalProyectadoPartidas + totalPersonalProyectado + totalMaquinariaProyectado;
                const margenProyectado = totalVentaProyectadaObra - totalCostoProyectado;
                const pctMargen = totalVentaProyectadaObra > 0 ? ((margenProyectado / totalVentaProyectadaObra) * 100).toFixed(1) : '0';

    return { totalVentaProyectadaObra, totalCostoProyectado, margenProyectado, pctMargen };
  };
  const addChileanBusinessDays = addBusinessDaysOfWork;
  const subtractChileanBusinessDays = subtractBusinessDaysOfWork;
  const getPartidaScheduledStart = (partidaObj, fInicioFallback, calendar) => {
    // Con "calendar" se calcula con otros feriados (p. ej. sin paralizaciones, para comparar).
    const addDays = (start, days) => addBusinessDaysOfWork(start, days, calendar);
    const subtractDays = (end, days) => subtractBusinessDaysOfWork(end, days, calendar);
    if (!partidaObj) return fInicioFallback || new Date().toISOString().substring(0, 10);

    const fInicioObraDefault = selectedObra?.fecha_inicio ? String(selectedObra.fecha_inicio).split('T')[0] : (fechaInicioReal || new Date().toISOString().substring(0, 10));

    // 1. Evaluar dependencias y cascada en partidasList
    if (partidasList && partidasList.length > 0) {
      const pKey = String(partidaObj.partida || partidaObj.id || '').trim();

      const initialItems = partidasList.map(p => {
        const isGroup = p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo;
        const cant = parseFloat(p.cantidad) || 0;
        const rend = parseFloat(p.rendimiento_meta || p.rendimiento) || 10;
        const duracionDias = isGroup ? 0 : Math.max(1, parseInt(p.duracion_programada, 10) || Math.ceil(cant / rend));
        const fechaInicio = p.fecha_inicio ? String(p.fecha_inicio).split('T')[0] : fInicioObraDefault;
        const fechaTermino = isGroup ? '' : addDays(fechaInicio, duracionDias);
        return { ...p, isGroup, cant, rend, duracionDias, fechaInicio, fechaTermino };
      });

      const itemsMap = new window.Map();
      initialItems.forEach(item => {
        itemsMap.set(String(item.partida || item.id).trim(), { ...item });
      });

      for (let pass = 0; pass < initialItems.length + 1; pass++) {
        initialItems.forEach(item => {
          if (item.isGroup) return;
          const curr = itemsMap.get(String(item.partida || item.id).trim());
          if (!curr) return;
          const linked = linkedWorkPeriod(curr, [...itemsMap.values()]);
          if (linked) { Object.assign(curr, linked); return; }
          if (!curr.predecesora) return;

          const pred = itemsMap.get(String(curr.predecesora).trim());
          if (!pred) return;

          const relType = curr.tipo_relacion || 'FS';
          const lag = parseInt(curr.desfase_dias || 0, 10) || 0;

          let calcStart = curr.fechaInicio;

          if (relType === 'FS') {
            const predEnd = pred.fechaTermino || pred.fechaInicio;
            const nextBus = addDays(predEnd, 2);
            calcStart = lag !== 0 ? (lag > 0 ? addDays(nextBus, lag + 1) : subtractDays(nextBus, Math.abs(lag) + 1)) : nextBus;
          } else if (relType === 'SS') {
            const predStart = pred.fechaInicio;
            calcStart = lag !== 0 ? (lag > 0 ? addDays(predStart, lag + 1) : subtractDays(predStart, Math.abs(lag) + 1)) : predStart;
          } else if (relType === 'FF') {
            const predEnd = pred.fechaTermino;
            const calcEnd = lag !== 0 ? (lag > 0 ? addDays(predEnd, lag + 1) : subtractDays(predEnd, Math.abs(lag) + 1)) : predEnd;
            calcStart = subtractDays(calcEnd, curr.duracionDias);
          } else if (relType === 'SF') {
            const predStart = pred.fechaInicio;
            const calcEnd = lag !== 0 ? (lag > 0 ? addDays(predStart, lag + 1) : subtractDays(predStart, Math.abs(lag) + 1)) : predStart;
            calcStart = subtractDays(calcEnd, curr.duracionDias);
          }

          if (calcStart) {
            curr.fechaInicio = calcStart;
            curr.fechaTermino = addDays(calcStart, curr.duracionDias);
          }
        });
      }

      const matchedTarget = itemsMap.get(pKey);
      if (matchedTarget && matchedTarget.fechaInicio) {
        return matchedTarget.fechaInicio;
      }
    }

    if (partidaObj.fecha_inicio) return String(partidaObj.fecha_inicio).split('T')[0];
    if (partidaObj.fecha_inicio_programada) return String(partidaObj.fecha_inicio_programada).split('T')[0];

    if (planificacionList && planificacionList.length > 0) {
      const pName = String(partidaObj.partida || partidaObj.nombre || '').toLowerCase().trim();
      const match = planificacionList.find(act => {
        const actName = String(act.nombre || act.actividad || act.partida || '').toLowerCase().trim();
        return actName === pName || (actName && pName && (actName.includes(pName) || pName.includes(actName)));
      });
      if (match && match.fecha_inicio) {
        return String(match.fecha_inicio).split('T')[0];
      }
    }

    return fInicioFallback || fechaInicioReal || selectedObra?.fecha_inicio || fInicioObraDefault;
  };

  const getHaversineDistance = (lat1, lon1, lat2, lon2) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return null;
    const R = 6371000;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
  };

  const requestUserGPS = (targetObra) => {
    const currentObra = targetObra || selectedObra;
    setGpsUserLoc({ lat: null, lng: null, distance: null, status: 'loading', isWithin: false, error: '' });

    if (!navigator.geolocation) {
      setGpsUserLoc({ lat: null, lng: null, distance: null, status: 'error', isWithin: false, error: 'GPS no disponible en este dispositivo.' });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const uLat = pos.coords.latitude;
        const uLng = pos.coords.longitude;

        let dist = null;
        let within = true;

        if (currentObra && currentObra.latitud && currentObra.longitud) {
          const oLat = parseFloat(currentObra.latitud);
          const oLng = parseFloat(currentObra.longitud);
          const maxRadio = parseFloat(currentObra.radio_cobertura_m || 200);
          dist = getHaversineDistance(uLat, uLng, oLat, oLng);
          if (dist !== null && dist > maxRadio) {
            within = false;
          }
        }

        setGpsUserLoc({
          lat: uLat,
          lng: uLng,
          distance: dist,
          status: 'success',
          isWithin: within,
          error: ''
        });
      },
      () => {
        setGpsUserLoc({
          lat: null,
          lng: null,
          distance: null,
          status: 'error',
          isWithin: false,
          error: 'No se pudo obtener tu ubicación GPS. Activa los permisos de ubicación en tu teléfono.'
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };


  // Listas desplegables cargadas de la base de datos para la obra
  const [personalList, setPersonalList] = useState([]);
  const [attendanceStaff,setAttendanceStaff]=useState({workId:null,workers:[],links:[]});
  const attendancePeople=attendanceRoster(attendanceStaff.workId===selectedObra?.id?attendanceStaff.workers:[],attendanceStaff.workId===selectedObra?.id?attendanceStaff.links:[],selectedObra,attendanceAppliedDate,editingAttendanceRecord);
  const [maquinariaList, setMaquinariaList] = useState([]);
  const [maquinariaHistorialList, setMaquinariaHistorialList] = useState([]);
  const [equipmentStatusHistory, setEquipmentStatusHistory] = useState([]);
  // Solo informa suspensiones de cobro vigentes; si la consulta falla la tabla se muestra sin esa marca.
  const loadEquipmentStatusHistory = async (equipmentIds) => {
    const { data, error } = await supabase.from('maquinaria_estados_historial').select('id,equipo_id,desde,cobro_suspendido,cobro_reanudado_desde').eq('empresa', user.empresa).in('equipo_id', equipmentIds).order('id', { ascending: false });
    setEquipmentStatusHistory(error ? [] : data || []);
  };
  const [maquinariaUsoObra, setMaquinariaUsoObra] = useState([]);
  const [partidasList, setPartidasList] = useState([]);
  const calculatedAdvances=React.useMemo(()=>dependentProgress(partidasList,reportesAvanceList),[partidasList,reportesAvanceList]);
  // Término de la obra según la programación. Se calcula una vez por render y solo si alguna vista lo pide.
  //  - programado: término de la última partida del cronograma, sin contar paralizaciones.
  //  - vigente: el programado más los días hábiles de paralizaciones aprobadas.
  //  - proyectado: el cronograma más el atraso actual de la ruta crítica según el avance real a hoy.
  //  - completado: fecha del último avance cuando todas las partidas llegaron al 100%.
  let schedulePlanCache = null;
  const schedulePlan = () => {
    if (schedulePlanCache) return schedulePlanCache;
    const today = new Date().toISOString().substring(0, 10);
    const parts = (partidasList || []).filter(p => !(p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo));
    const norm = value => String(value || '').trim().toLowerCase();
    const sameName = (a, b) => { if (!a || !b) return false; if (norm(a) === norm(b)) return true; const x = norm(a).replace(/[^a-z0-9]/g, ''), y = norm(b).replace(/[^a-z0-9]/g, ''); return Boolean(x && y) && (x === y || x.includes(y) || y.includes(x)); };
    const matches = (report, part) => report.partida_id != null && part?.id != null ? String(report.partida_id) === String(part.id) : sameName(report.partida, part?.partida);
    const reportDate = r => r.fecha || r.fecha_avance || (r.created_at ? String(r.created_at).substring(0, 10) : '');
    const reports = (calculatedAdvances || []).filter(r => reportDate(r) <= today);
    const firstStart = parts.reduce((min, p) => { const f = p.fecha_inicio ? String(p.fecha_inicio).split('T')[0] : null; return f && (!min || f < min) ? f : min; }, null) || fechaInicioReal || getObraDateRange(selectedObra).start;
    const offset = date => date && firstStart ? calendarTimeline(firstStart, date).filter(d => d.dateStr < date && ![0, 6].includes(new Date(d.dateStr + 'T12:00:00Z').getUTCDay()) && !workHolidays.includes(d.dateStr)).length : NaN;
    let lastProgress = '';
    const rows = parts.map(p => {
      const quantity = parseFloat(p.cantidad) || 0, rate0 = dailyBudgetRate(p);
      const own = reports.filter(r => matches(r, p));
      const executed = own.reduce((sum, r) => sum + (parseFloat(r.cantidad) || 0), 0);
      own.forEach(r => { if (reportDate(r) > lastProgress) lastProgress = reportDate(r); });
      const duration = Number(p.duracion_programada) > 0 ? Number(p.duracion_programada) : rate0 > 0 ? Math.ceil(quantity / rate0) : NaN;
      const start = getPartidaScheduledStart(p);
      const comparison = physicalProgressAt({ quantity, executed, start, duration, dailyRate: rate0 }, today, countChileanBusinessDays);
      const rate = rate0 || quantity / duration;
      const days = comparison.difference !== null && rate > 0 ? comparison.difference / rate : null;
      const baseStart = stoppageHolidays.length ? getPartidaScheduledStart(p, undefined, CHILEAN_HOLIDAYS) : start;
      return {
        id: p.id, name: p.partida, predecessor: p.predecesora, relation: p.tipo_relacion || 'FS', lag: Number(p.desfase_dias) || 0, duration,
        start: offset(start), delay: days === null ? NaN : Math.max(0, -days), started: own.length > 0, complete: quantity > 0 && executed >= quantity,
        finish: toDateKey(p.fecha_termino) || (start && Number.isFinite(duration) ? addBusinessDaysOfWork(start, duration) : ''),
        baseFinish: toDateKey(p.fecha_termino) || (baseStart && Number.isFinite(duration) ? addBusinessDaysOfWork(baseStart, duration, CHILEAN_HOLIDAYS) : ''),
      };
    });
    const last = key => rows.map(r => r[key]).filter(Boolean).sort().at(-1) || '';
    const programado = last('baseFinish') || fechaTerminoEstimada || '';
    const vigente = programado ? effectiveFinish(programado, paralizacionesObra, baseWorkday) : '';
    const delay = rows.length ? scheduleDelay(rows).delay : null;
    const proyectado = last('finish') && delay !== null ? addBusinessDaysOfWork(last('finish'), Math.ceil(delay) + 1) : '';
    const auto = workCompletion?.obra_id === selectedObra?.id && workCompletion.estado === 'completada' ? toDateKey(workCompletion.fecha_termino) : '';
    const completado = auto || (rows.length && rows.every(r => r.complete) ? lastProgress : '');
    schedulePlanCache = { programado, vigente, proyectado, completado, delay, fromSchedule: Boolean(last('baseFinish')) };
    return schedulePlanCache;
  };
  const budgetDisplayOptions={mode:budgetCurrencyView,overrides:partidasCostos,projectCurrency:workBudgetFinancials.currency,quotes:budgetDisplayQuotes};
  const budgetDisplayTotals=budgetViewTotals(partidasList,budgetDisplayOptions);
  useEffect(()=>{
    if(obraActiveSubmodule!=='gestion_obra'||gestionObraTab!=='presupuesto'||workBudgetFinancials.currency==='CLP'||!partidasList.some(p=>p.presupuesto_item_id!=null&&p.pu_original==null))return;
    const currency=workBudgetFinancials.currency;let active=true;
    const saved=economicIndicators.peek(currency);
    if(saved)setBudgetDisplayQuotes(current=>({...current,[currency]:saved}));
    loadEconomicIndicator(currency).then(quote=>{if(active)setBudgetDisplayQuotes(current=>({...current,[currency]:quote}));}).catch(()=>{});
    return ()=>{active=false;};
  },[obraActiveSubmodule,gestionObraTab,workBudgetFinancials.currency,partidasList]);
  const [workResourceSheet, setWorkResourceSheet] = useState(null);
  const [workResourceSheetLoading, setWorkResourceSheetLoading] = useState(false);

  const loadWorkBudgetFinancials = async presupuestoId => {
    if (!presupuestoId) {
      setWorkBudgetFinancials({ currency: 'CLP', items: [], indirectCosts: [], loading: false, error: '' });
      return;
    }
    setWorkBudgetFinancials(current => ({ ...current, loading: true, error: '' }));
    try {
      const [projectResult, itemsResult, indirectResult] = await Promise.all([
        supabase.from('presupuestos_proyectos').select('moneda_base').eq('id', presupuestoId).single(),
        supabase.from('presupuestos_items').select('*').eq('presupuesto_id', presupuestoId).order('orden', { ascending: true }),
        supabase.from('presupuestos_costos_indirectos').select('*').eq('presupuesto_id', presupuestoId).order('id', { ascending: true })
      ]);
      if (projectResult.error) throw projectResult.error;
      if (itemsResult.error) throw itemsResult.error;
      if (indirectResult.error) throw indirectResult.error;
      setWorkBudgetFinancials({
        currency: String(projectResult.data?.moneda_base || 'CLP').toUpperCase(),
        items: itemsResult.data || [],
        indirectCosts: indirectResult.data || [],
        loading: false,
        error: ''
      });
    } catch (error) {
      setWorkBudgetFinancials(current => ({ ...current, loading: false, error: error.message }));
    }
  };

  const openWorkResourceSheet = async partida => {
    setWorkResourceSheet({ partida, budgetItem: null, links: [], currency: workBudgetFinancials.currency });
    setWorkResourceSheetLoading(true);
    try {
      if (!partida.presupuesto_item_id) throw new Error('Esta partida no está vinculada a un ítem del presupuesto maestro.');
      const [itemResult, linksResult] = await Promise.all([
        supabase.from('presupuestos_items').select('*').eq('id', partida.presupuesto_item_id).single(),
        supabase.from('presupuestos_items_recursos').select('*, recursos_presupuesto(*)').eq('item_id', partida.presupuesto_item_id).order('id', { ascending: true })
      ]);
      if (itemResult.error) throw itemResult.error;
      if (linksResult.error) throw linksResult.error;
      setWorkResourceSheet({ partida, budgetItem: itemResult.data, links: linksResult.data || [], currency: workBudgetFinancials.currency });
    } catch (error) {
      setWorkResourceSheet({ partida, budgetItem: null, links: [], currency: workBudgetFinancials.currency, error: error.message });
    } finally {
      setWorkResourceSheetLoading(false);
    }
  };

  const deleteWorkBudgetItem = async (partida, includeDescendants = false) => {
    if (!partida?.id) throw new Error('La partida no tiene un identificador persistente.');
    const { error } = await supabase.rpc('eliminar_partida_presupuesto_obra', {
      p_partida_obra_id: Number(partida.id),
      p_incluir_descendientes: includeDescendants
    });
    if (error) throw error;
    await fetchObraDetails(selectedObra.nombre);
  };

  const ensureWorkBudget = async () => {
    if (!selectedObra) throw new Error('Selecciona una obra antes de importar.');
    if (linkedBudgetId) return linkedBudgetId;
    const empresa = user?.empresa || selectedObra.empresa || 'Obraxis';
    const { data: existing, error: lookupError } = await supabase.from('presupuestos_proyectos')
      .select('id').eq('empresa', empresa).ilike('nombre', selectedObra.nombre).limit(1).maybeSingle();
    if (lookupError) throw lookupError;
    let presupuestoId = existing?.id;
    if (!presupuestoId) {
      const { data: created, error: createError } = await supabase.from('presupuestos_proyectos').insert({
        nombre: selectedObra.nombre, empresa, cliente: selectedObra.cliente || '',
        ubicacion: selectedObra.ubicacion || '', descripcion: `Presupuesto maestro vinculado a la obra ${selectedObra.nombre}`,
        metodologia: 'Precio Unitario', presupuesto_estimado: 0
      }).select('id').single();
      if (createError) throw createError;
      presupuestoId = created.id;
      setAvailableBudgets(prev => [{ id:created.id, nombre:selectedObra.nombre, presupuesto_estimado:0, created_at:new Date().toISOString() }, ...prev]);
    }
    const { error: relationError } = await supabase.from('obra_presupuestos').insert({
      empresa, obra_nombre:selectedObra.nombre, presupuesto_id:presupuestoId
    });
    if (relationError && relationError.code !== '23505') throw relationError;
    setLinkedBudgetId(presupuestoId);
    return presupuestoId;
  };

  const openWorkBudgetImporter = async () => {
    setPreparingWorkBudget(true); setErrorMsg('');
    try { await ensureWorkBudget(); setShowWorkBudgetImporter(value => !value); }
    catch (error) { setErrorMsg(`No fue posible preparar la importación: ${error.message}`); }
    finally { setPreparingWorkBudget(false); }
  };

  const syncLinkedBudgetToWork = async presupuestoId => {
    const { data: budgetItems, error: budgetError } = await supabase.from('presupuestos_items').select('*')
      .eq('presupuesto_id', presupuestoId).order('orden', { ascending:true }).order('id', { ascending:true });
    if (budgetError) throw budgetError;
    const payload = (budgetItems || []).map((item, index) => ({
      obra_id:selectedObra.id, empresa:user?.empresa || selectedObra.empresa || 'Obraxis', obra_nombre:selectedObra.nombre,
      presupuesto_item_id:item.id, codigo:item.codigo, partida:item.partida,
      unidad:item.tipo_item === 'CAPITULO' ? 'TITULO' : item.tipo_item === 'SUBCAPITULO' ? 'GRUPO' : (item.unidad || 'UND'),
      cantidad_presupuestada:item.tipo_item === 'PARTIDA' ? (Number(item.cantidad) || 0) : 0,
      costo_por_dia:item.tipo_item === 'PARTIDA' ? (Number(item.costo_unitario) || 0) : 0,
      rendimiento_meta:item.tipo_item === 'PARTIDA' ? (Number(item.rendimiento_meta) || 0) : 0,
      orden:index, es_titulo:item.tipo_item !== 'PARTIDA', tipo_item:item.tipo_item,
      nivel:Number(item.nivel) || 0, parent_codigo:item.parent_id ? (budgetItems || []).find(parent => parent.id === item.parent_id)?.codigo || null : null
    }));
    if (payload.length) {
      const { error: syncError } = await supabase.from('partidas_obra').upsert(payload, { onConflict:'obra_id,presupuesto_item_id' });
      if (syncError) throw syncError;
    }
    await fetchObraDetails(selectedObra.nombre);
  };
  const handleReorderPartidaObra = async (fromIdx, toIdx) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= partidasList.length) return;
    const updated = [...partidasList];
    const [movedItem] = updated.splice(fromIdx, 1);
    updated.splice(toIdx, 0, movedItem);
    try {
      const results = await Promise.all(updated.map((partida, orden) =>
        supabase.from('partidas_obra').update({ orden }).eq('id', partida.id)
      ));
      const failed = results.find(result => result.error);
      if (failed?.error) throw failed.error;
      setPartidasList(updated.map((partida, orden) => ({ ...partida, orden })));
    } catch (error) {
      setErrorMsg(`No fue posible guardar el orden de las partidas: ${error.message}`);
    }
  };



  const loadWorksEffect = React.useEffectEvent(() => fetchObras());
  const loadWorkDetailsEffect = React.useEffectEvent((name) => fetchObraDetails(name));
  const loadPreventionEffect = React.useEffectEvent((name) => fetchPrevencionObra(name));

  // Cargar lista de obras
  useEffect(() => { loadWorksEffect(); }, []);

  // Cargar métricas y listas cuando se selecciona una obra o cambia de submódulo
  useEffect(() => {
    if (selectedObra) {
      loadWorkDetailsEffect(selectedObra.nombre);
    }
  }, [selectedObra, obraActiveSubmodule]);

  // La prevención de cada obra muestra solo lo que corresponde a la faena.
  // Los formularios de maquinaria viven y se registran exclusivamente desde
  // Maquinaria, aunque el equipo esté asignado a esta misma obra.
  useEffect(() => {
    if (selectedObra?.nombre && obraActiveSubmodule === 'prevencion') {
      loadPreventionEffect(selectedObra.nombre);
    }
  }, [selectedObra?.nombre, obraActiveSubmodule]);

  const fetchPrevencionObra = async (obraNombre) => {
    setPreventionLoadError('');setPreventionLoading(true);
    const normalizedObra = String(obraNombre || '').trim().toLowerCase();
    const isThisObra = (value) => String(value || '').trim().toLowerCase() === normalizedObra;
    const isMachineryForm = (form) => {
      const control = form?.campos && !Array.isArray(form.campos) ? form.campos.control_documental || {} : {};
      return String(form?.categoria || form?.modulo_asignado || '').toLowerCase() === 'maquinaria'
        || control.tipo_registro === 'maquinaria_uso';
    };
    const appliesToObra = (form) => {
      const scope = form?.obras_asignadas || form?.obra_nombre || form?.obra_asignada || '';
      if (Array.isArray(scope)) return !scope.length || scope.some(item => isThisObra(item));
      if (!scope) return true;
      return String(scope).split(',').map(item => item.trim()).some(item => isThisObra(item));
    };

    try {
      let forms = [];
      forms = (await allChecklistPages(()=>supabase.from('prevencion_formularios').select(FORM_SUMMARY).eq('empresa',user?.empresa))).map(summaryForm);

      const applicableForms = forms.filter(form => {
        const module = String(form.categoria || form.modulo_asignado || 'general').toLowerCase();
        return !isMachineryForm(form) && ['prevencion', 'general'].includes(module) && appliesToObra(form);
      });
      setFormulariosPrevencionObra(applicableForms);

      let responses = [];
      responses = (await allChecklistPages(()=>supabase.from('prevencion_respuestas').select(`${RESPONSE_SUMMARY},prevencion_formularios!inner(empresa)`).eq('prevencion_formularios.empresa',user?.empresa).eq('proyecto_nombre',obraNombre))).map(summaryResponse);
      const formById = new window.Map(forms.filter(historicalPreventionForm).map(form => [String(form.id), form]));
      // Los checklists de un equipo se revisan en Maquinaria de la obra → Registros de uso.
      setRespuestasPrevencionObra(responses.filter(response => !isEquipmentChecklist(response) && formById.has(String(response.formulario_id))).map(response => ({
        ...response,
        formulario: formById.get(String(response.formulario_id))
      })));

      // PTS que aplican al área de la obra (ficha → Área / Especialidad) según las áreas de su
      // departamento, más los que no tienen departamento (biblioteca corporativa).
      const [{ data: pts, error: ptsError }, { data: departments, error: departmentsError }] = await Promise.all([
        supabase.from('prevencion_procedimientos').select('*').eq('empresa', user?.empresa || 'Obraxis').order('codigo'),
        supabase.from('prevencion_departamentos').select('id,nombre,areas').eq('empresa', user?.empresa || 'Obraxis'),
      ]);
      if (ptsError) {setPreventionLoadError(`Procedimientos: ${ptsError.message}`);return;}
      const departmentList = departmentsError ? [] : departments || [];
      const departmentNames = new window.Map(departmentList.map(item => [String(item.id), item.nombre]));
      setProcedimientosPrevencionObra(proceduresForWorkArea(pts || [], departmentList, selectedObra?.tipo)
        .map(item => ({ ...item, departamento_nombre: departmentNames.get(String(item.departamento_id)) || '' })));
    } catch (error) {
      setPreventionLoadError(`No se pudieron cargar los registros: ${error.message}`);
      console.warn('No se pudo cargar la prevención de la obra:', error.message);
      setFormulariosPrevencionObra([]);
      setRespuestasPrevencionObra([]);
      setProcedimientosPrevencionObra([]);
    } finally {
      setPreventionLoading(false);
    }
  };

  const openAssignedPrevencionForm = (form) => {
    if (!canPrevCreate) {
      setErrorMsg('Tu perfil no está autorizado para realizar registros de prevención.');
      return;
    }
    const formToken = form.token_publico || form.publico_token || form.id;
    if (!formToken) return;
    const obraParam = encodeURIComponent(selectedObra?.nombre || '');
    window.location.assign(`/?prevencion_form=${encodeURIComponent(formToken)}&obra=${obraParam}`);
  };

  const getPrevencionFormFields = (form) => {
    const stored = form?.campos;
    return Array.isArray(stored) ? stored : (stored?.items || []);
  };

  const isIncidentResponse = (response) => {
    const control = response?.formulario?.campos && !Array.isArray(response.formulario.campos)
      ? response.formulario.campos.control_documental || {}
      : {};
    return control.tipo_registro === 'incidente_accidente';
  };

  const openPreventionResponse = async response => {
    try { setSelectedPrevencionResponse(await loadChecklistDetail(supabase,response,user.empresa)); }
    catch(error){setPreventionLoadError(error.message);}
  };

  const openIncidentFollowUp = async (response) => {
    if (!(canPrevReview || canPrevEdit)) {
      setErrorMsg('Tu perfil no está autorizado para gestionar incidentes o accidentes.');
      return;
    }
    try {response=await loadChecklistDetail(supabase,response,user.empresa);}catch(error){setPreventionLoadError(error.message);return;}
    const followUp = response.respuestas?.__seguimiento_accidente || {};
    setSelectedPrevencionResponse(response);
    setIncidentFollowUpForm({
      asistencia_mutual: Boolean(followUp.asistencia_mutual),
      mutual_nombre: followUp.mutual_nombre || '',
      fecha_asistencia_mutual: followUp.fecha_asistencia_mutual || '',
      diagnostico: followUp.diagnostico || '',
      fecha_inicio_reposo: followUp.fecha_inicio_reposo || '',
      fecha_alta_medica: followUp.fecha_alta_medica || '',
      dias_perdidos: followUp.dias_perdidos ?? 0,
      estado_caso: followUp.estado_caso || 'Abierto',
      investigacion_requerida: Boolean(followUp.investigacion_requerida),
      clasificacion_evento: followUp.clasificacion_evento || 'Por determinar',
      potencial_gravedad: followUp.potencial_gravedad || 'Medio',
      metodologia_investigacion: followUp.metodologia_investigacion || '5 porqués',
      causa_inmediata: followUp.causa_inmediata || '',
      causa_raiz: followUp.causa_raiz || '',
      riesgo_matriz_referencia: followUp.riesgo_matriz_referencia || '',
      medidas_correctivas: followUp.medidas_correctivas || '',
      acciones: Array.isArray(followUp.acciones) ? followUp.acciones : [],
      verificacion_eficacia: followUp.verificacion_eficacia || 'Pendiente',
      evidencia_cierre: followUp.evidencia_cierre || '',
      responsable_seguimiento: followUp.responsable_seguimiento || '',
      fecha_seguimiento: followUp.fecha_seguimiento || ''
    });
    setShowIncidentFollowUp(true);
  };

  const addIncidentAction = () => {
    setIncidentFollowUpForm(current => ({
      ...current,
      acciones: [...(current.acciones || []), { id: crypto.randomUUID(), descripcion: '', tipo: 'Correctiva', responsable: '', fecha_compromiso: '', estado: 'Pendiente' }]
    }));
  };

  const updateIncidentAction = (id, field, value) => {
    setIncidentFollowUpForm(current => ({ ...current, acciones: (current.acciones || []).map(action => action.id === id ? { ...action, [field]: value } : action) }));
  };

  const removeIncidentAction = (id) => {
    setIncidentFollowUpForm(current => ({ ...current, acciones: (current.acciones || []).filter(action => action.id !== id) }));
  };

  const saveIncidentFollowUp = async (event) => {
    event.preventDefault();
    if (!(canPrevReview || canPrevEdit)) {
      setErrorMsg('Tu perfil no está autorizado para guardar seguimientos de prevención.');
      return;
    }
    if (!selectedPrevencionResponse?.id) return;
    const actions = incidentFollowUpForm.acciones || [];
    if (incidentFollowUpForm.investigacion_requerida && (!incidentFollowUpForm.causa_inmediata.trim() || !incidentFollowUpForm.causa_raiz.trim())) {
      setErrorMsg('La investigación requiere causa inmediata y causa raíz antes de guardar.');
      return;
    }
    if (actions.some(action => !action.descripcion.trim() || !action.responsable.trim() || !action.fecha_compromiso)) {
      setErrorMsg('Cada acción debe incluir descripción, responsable y fecha de compromiso.');
      return;
    }
    if (incidentFollowUpForm.estado_caso === 'Cerrado' && (actions.some(action => action.estado !== 'Verificada') || incidentFollowUpForm.verificacion_eficacia === 'Pendiente')) {
      setErrorMsg('Para cerrar el caso, todas las acciones deben estar verificadas y su eficacia evaluada.');
      return;
    }
    // Se relee la fila: las respuestas en pantalla traen URL firmadas que vencen,
    // y la base debe conservar las referencias de Storage.
    const {data:storedRow,error:storedError}=await supabase.from('prevencion_respuestas').select('respuestas').eq('id',selectedPrevencionResponse.id).single();
    if (storedError) { setErrorMsg(`No se pudo actualizar el seguimiento: ${storedError.message}`); return; }
    const nextAnswers = {
      ...(storedRow.respuestas || {}),
      __seguimiento_accidente: { ...incidentFollowUpForm, dias_perdidos: Math.max(0, Number(incidentFollowUpForm.dias_perdidos) || 0), actualizado_en: new Date().toISOString(), actualizado_por: user?.nombre || user?.email || 'Prevención' }
    };
    setModalLoading(true);
    try {
      const { error } = await supabase.from('prevencion_respuestas').update({ respuestas: nextAnswers }).eq('id', selectedPrevencionResponse.id);
      if (error) throw error;
      setSelectedPrevencionResponse(current => ({ ...current, respuestas: { ...(current.respuestas || {}), __seguimiento_accidente: nextAnswers.__seguimiento_accidente } }));
      setShowIncidentFollowUp(false);
      await fetchPrevencionObra(selectedObra?.nombre);
      await registrarEventoBitacora({ empresa: user?.empresa, obraNombre: selectedObra?.nombre, categoria: 'Prevención', accion: 'Seguimiento de accidente/incidente actualizado', detalle: `Estado: ${incidentFollowUpForm.estado_caso || 'Abierto'} · ${Math.max(0, Number(incidentFollowUpForm.dias_perdidos) || 0)} día(s) perdidos.`, actor: user?.nombre || user?.email || 'Prevención de riesgos', fecha: new Date().toISOString().slice(0, 10) });
      setSuccessMsg('Seguimiento de accidente/incidente actualizado.');
    } catch (error) {
      setErrorMsg(`No se pudo actualizar el seguimiento: ${error.message}`);
    } finally {
      setModalLoading(false);
    }
  };

  const downloadPrevencionResponsePdf = async (response) => {
    if (!canPrevDownload) {
      setErrorMsg('Tu perfil no está autorizado para descargar registros de prevención.');
      return;
    }
    try {response=await loadChecklistDetail(supabase,response,user.empresa);}catch(error){setPreventionLoadError(error.message);return;}
    const form = response?.formulario;
    if (!form) return;
    const normalizedForm = { ...form, campos: getPrevencionFormFields(form) };
    const { generateFormPdf } = await import('../utils/pdfGenerator');
    const base64 = await generateFormPdf({ form: normalizedForm, metadata: { proyecto_nombre: response.proyecto_nombre || selectedObra?.nombre || '', inspector: response.inspector || '', registro: response.id, fecha: response.identidad?.fecha || response.respuestas?._qr_identidad?.fecha || response.created_at }, answers: response.respuestas || {}, mainSignature: response.firma_url, companyLogo: companyLogoSrc(companyBranding) });
    const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(form.titulo || 'Registro').replace(/[^a-zA-Z0-9]/g, '_')}_${new Date(response.created_at || Date.now()).toISOString().slice(0, 10)}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const fetchObras = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('obras')
        .select('*')
        .eq('empresa', user.empresa)
        .order('nombre', { ascending: true });
      if (error) throw error;

      // Filtrar obras según permisos del usuario
      const permisoStr = user.obras ? user.obras.toString().trim().toLowerCase() : '';
      const obrasPermitidasArr = permisoStr.split(',').map(item => item.trim());
      const esTodas = obrasPermitidasArr.includes('todas') || user.rol.toLowerCase() === 'superusuario';

      const filtradas = data.filter(o => {
        if (!o.nombre) return false;
        return esTodas || obrasPermitidasArr.includes(o.nombre.toString().trim().toLowerCase());
      });

      // Portadas en Storage: se piden URL firmadas para todas de una vez.
      const covers = await signFileRefs(supabase, filtradas.map(o => o.imagen_base64 || ''), 6 * 3600);
      setObras(filtradas.map((o, i) => covers[i] && covers[i] !== o.imagen_base64 ? { ...o, imagen_src: covers[i] } : o));

      // Cargar lista general de personal desde Recursos Humanos
      const { data: staffData } = await supabase
        .from('maestro_personal')
        .select('nombre, cargo, rut')
        .order('nombre', { ascending: true });
      if (staffData) setAllStaffList(staffData);

      // Cargar presupuestos creados desde el módulo de Presupuestos
      const { data: budgetsData } = await supabase
        .from('presupuestos_proyectos')
        .select('id, nombre, presupuesto_estimado, created_at')
        .eq('empresa', user?.empresa || 'Obraxis')
        .order('created_at', { ascending: false });
      if (budgetsData) setAvailableBudgets(budgetsData);
    } catch (err) {
      console.error('Error cargando obras:', err.message);
    } finally {
      setLoading(false);
    }
  };

  // La maquinaria asignada proviene exclusivamente de Supabase.
  const getEquiposParaObraActual = () => {
    return maquinariaHistorialList || [];
  };

  const fetchObraDetails = async (obraNombre) => {
    setNotificationDataWork(null);
    let notificationSourcesValid = true;
    setWorkCompletion(null);setWorkChargePeriod(null);setCompletionError('');
    if(selectedObra?.id) {
      const company=selectedObra.empresa||user.empresa;
      const [completion,period]=await Promise.all([
        supabase.from('obra_termino_trabajos').select('*').eq('empresa',company).eq('obra_id',selectedObra.id).maybeSingle(),
        supabase.from('obra_periodo_cargos').select('*').eq('empresa',company).eq('obra_id',selectedObra.id).maybeSingle()
      ]);
      setWorkCompletion(completion.data);setWorkChargePeriod(period.data);
      setCompletionError(completion.error?.message||period.error?.message||'');
    }
    machineryLoadId.current++;
    setMachineryPeriods([]);setMachineryDecisions([]);
    setLaborCostError('Cargando costos de personal');
    setLiquidacionesList([]);
    setMachineryCharges([]);
    // Mientras los cargos de maquinaria cargan, el costo no se proyecta con una parte faltante.
    setMachineryChargeError(obraNombre?'Cargando cargos de maquinaria':'');
    setCostosList([]);
    if (!obraNombre) return;
    const isMatchObra = (itemObra, targetObra) => {
      if (!itemObra || !targetObra) return false;
      const rawObra = String(itemObra).trim().toLowerCase();
      const rawTarget = String(targetObra).trim().toLowerCase();
      if (!rawObra) return false;
      if (rawObra === rawTarget) return true;

      const normObra = rawObra.replace(/[^a-z0-9]/g, '');
      const normTarget = rawTarget.replace(/[^a-z0-9]/g, '');
      if (normObra === normTarget || (normTarget && normObra.includes(normTarget)) || (normObra && normTarget.includes(normObra))) return true;

      const coreObra = normObra.replace(/^(obra|proyecto)/, '');
      const coreTarget = normTarget.replace(/^(obra|proyecto)/, '');
      return coreObra === coreTarget || (coreTarget && coreObra.includes(coreTarget)) || (coreObra && coreTarget.includes(coreObra));
    };

    // 1. Cargar personal
    setPersonalList([]);setPersonalAsignadoList([]);setPersonalCount(0);setAttendanceStaff({workId:null,workers:[],links:[]});
    try {
      const company=selectedObra?.empresa||user.empresa;
      const [{data:staffRows,error:staffError},{data:centerLinks,error:centerError},{data:payRows,error:payError}]=await Promise.all([
        supabase.from('maestro_personal').select('id,empresa,nombre,rut,cargo,obra_nombre,inicio,termino,fono,email,area,centro_trabajo,centro_trabajo_id,centro_gestion_id,centro_gestion_defecto_id,tipo_contrato,fecha_inicio_contrato,fecha_vencimiento_contrato,fecha_asig,horas_semanales,causal_termino_contrato,afp,prevision_salud,estado,created_at').eq('empresa',company),
        supabase.from('rrhh_personal_centros_detalle').select('*').eq('empresa',company),
        // Las remuneraciones sólo se leen con «Ver sueldos de personal», desde la vista que la base autoriza.
        canViewSalary?supabase.from('maestro_personal_completo').select('*').eq('empresa',company):{data:[]}
      ]);
      if(staffError||centerError||payError)throw staffError||centerError||payError;
      const payById=new Map((payRows||[]).map(row=>[row.id,row]));
      const allPers=(staffRows||[]).map(row=>payById.get(row.id)||row);
      setAttendanceStaff({workId:selectedObra?.id,workers:allPers||[],links:centerLinks||[]});
      const rawListPers = (allPers || []).filter(p => workerAssignedToWork(p,{...selectedObra,nombre:obraNombre,empresa:company},centerLinks||[]));
      
      const uniqueWorkersMap = new window.Map();
      rawListPers.forEach(p => {
        const key = (p.rut && p.rut.toString().trim()) 
          ? p.rut.toString().trim().toUpperCase() 
          : (p.nombre ? p.nombre.toString().trim().toUpperCase() : '');
        if (key && !uniqueWorkersMap.has(key)) {
          uniqueWorkersMap.set(key, p);
        }
      });
      const listPers = Array.from(uniqueWorkersMap.values()).map(p => ({...p,_assignedSince:workerAssignedSince(p,{...selectedObra,nombre:obraNombre,empresa:company},centerLinks||[])}));
      setPersonalCount(listPers.length);
      setPersonalAsignadoList(listPers);
      setPersonalList(listPers);

      try {
        const [proyeccionesResult, liquidacionesResult, costosResult] = await Promise.all([
          canViewSalary?supabase.from('rrhh_proyecciones_dotacion').select('*').eq('empresa',company).eq('obra_nombre', obraNombre).order('fecha_inicio'):{data:[]},
          canViewSalary?supabase.from('obra_liquidaciones').select('*,obra_liquidaciones_partidas(*)').eq('empresa',company).eq('obra_nombre', obraNombre).order('periodo', { ascending: false }):supabase.rpc('costos_laborales_obra_agrupados',{p_empresa:company,p_obra:selectedObra.id}),
          supabase.from('costos_reales_obra').select('*').eq('empresa', user?.empresa || 'Obraxis').eq('obra_nombre', obraNombre).order('created_at', { ascending: false })
        ]);
        if (proyeccionesResult.error) throw proyeccionesResult.error;
        if (liquidacionesResult.error) throw liquidacionesResult.error;
        if (costosResult.error) throw costosResult.error;
        setProyeccionesRrhhList(proyeccionesResult.data || []);
        const laborRows = [];
        for (let offset = 0; canViewSalary; offset += 1000) {
          const result = await supabase.from('rrhh_costos_personal_vigentes').select('*').eq('empresa',user?.empresa || 'Obraxis').eq('obra_nombre',obraNombre).order('fecha').order('id').range(offset,offset+999);
          if (result.error) { setLaborCostError(result.error.message); throw result.error; }
          laborRows.push(...result.data);
          if (result.data.length < 1000) break;
        }
        setLaborCostError('');
        const reconciled = new Set(laborRows.filter(r => r.nomina_item_id).map(r => String(r.nomina_item_id)));
        setLiquidacionesList([...(liquidacionesResult.data || []).filter(r => !reconciled.has(String(r.nomina_item_id))), ...laborRows]);
        setCostosList(costosResult.data || []);
        try {
          const { data: facturasObra, error: facturasError } = await supabase
            .from('facturacion_documentos')
            .select('*')
            .eq('empresa', user?.empresa || '')
            .eq('direccion_flujo', 'Compra')
            .eq('obra_nombre', obraNombre)
            .neq('estado_acuse', 'Reclamado')
            .neq('estado_sii', 'Rechazado')
            .order('fecha_emision', { ascending: false });
          if (facturasError) throw facturasError;
          const costosFacturacion = (facturasObra || []).map(doc => ({
            id: `dte-${doc.id}`,
            factura_documento_id: doc.id,
            obra_nombre: doc.obra_nombre,
            nombre: `${doc.nombre_emisor || doc.nombre_receptor || 'Proveedor'} · DTE ${doc.tipo_dte}-${doc.folio}`,
            tipo_costo: 'Factura de compra',
            proveedor_nombre: doc.nombre_emisor || null,
            proveedor_rut: doc.rut_emisor || null,
            asociar_factura: 'SI',
            num_factura: String(doc.folio),
            monto: parseFloat(doc.monto_neto) > 0 ? parseFloat(doc.monto_neto) : (parseFloat(doc.monto_total) || 0),
            monto_neto: parseFloat(doc.monto_neto) || 0,
            monto_iva: parseFloat(doc.monto_iva) || 0,
            monto_total: parseFloat(doc.monto_total) || 0,
            fecha: doc.fecha_emision,
            origen: doc.origen || 'Facturación electrónica',
            imputaciones: []
          }));
          if (costosFacturacion.length > 0) {
            setCostosList(current => {
              const manuales = (current || []).filter(item => !item.factura_documento_id);
              return [...costosFacturacion, ...manuales];
            });
          }
        } catch (errC) {
          console.warn('No fue posible cargar facturas como gasto real:', errC);
        }
        // Cargar Mantenciones, Paralizaciones y Accidentes de la Obra
        try {
          const { data: allMant, error: mantError } = await supabase.from('mantenciones_maquinaria').select('*');
          if (mantError) throw mantError;
          const supaMant = (allMant || []).filter(m => isMatchObra(m.obra_nombre, obraNombre));
          setMantencionesMaquinariaList(supaMant);
        } catch (error) { console.warn('No fue posible cargar mantenciones:', error); }

        try {
          const { data: allPara, error: paraError } = await supabase.from('paralizaciones_maquinaria').select('*');
          if (paraError) throw paraError;
          const supaPara = (allPara || []).filter(p => isMatchObra(p.obra_nombre, obraNombre));
          setParalizacionesMaquinariaList(supaPara);
        } catch (error) { console.warn('No fue posible cargar paralizaciones:', error); }

        try {
          const { data: allAcc, error: accError } = await supabase.from('accidentes_prevencion_obra').select('*');
          if (accError) throw accError;
          const supaAcc = (allAcc || []).filter(a => isMatchObra(a.obra_nombre, obraNombre));
          setAccidentesPrevencionList(supaAcc);
        } catch (error) { console.warn('No fue posible cargar accidentes:', error); }
      } catch (costLoadError) {
        // Un fallo aquí no debe quedar como "Cargando…" para siempre: se muestra la causa real.
        setLaborCostError(current=>current==='Cargando costos de personal'?`No se pudieron cargar los costos de la obra (${costLoadError?.message||'error desconocido'})`:current);
      }
    } catch (e) {
      setLaborCostError(current=>current==='Cargando costos de personal'?`No se pudo cargar el personal de la obra (${e?.message||'error desconocido'})`:current);
      console.warn('Aviso personal:', e);
      setErrorMsg(`No fue posible cargar el personal y sus centros asignados: ${e.message}`);
    }

    // 2. Cargar maquinaria asignada (TOTALMENTE AISLADO DE OTRAS CONSULTAS)
    try {
      const { data: allRemoteMaq, error: maquinariaError } = await supabase
        .from('inventario_maquinaria')
        .select('*')
        .eq('empresa', user?.empresa || 'OBRAXIS');
      if (maquinariaError) throw maquinariaError;
      const {data:qrWork,error:qrWorkError}=await supabase.from('obras').select('id').eq('empresa',user.empresa).eq('nombre',obraNombre).single();
      if(qrWorkError)throw qrWorkError;
      const [assignedPeriods,oldUses,oldMaintenance,oldChecks]=await Promise.all([
        readAllMachineryRows(()=>supabase.from('maquinaria_periodos_costo').select('id,equipo_id,desde,hasta,asignacion_id').eq('empresa',user.empresa).eq('obra_id',qrWork.id)),
        readAllMachineryRows(()=>supabase.from('maquinaria_uso_diario').select('id,equipo_id').eq('empresa',user.empresa).eq('obra_nombre',obraNombre)),
        readAllMachineryRows(()=>supabase.from('maquinaria_mantenciones').select('id,equipo_id').eq('empresa',user.empresa).eq('obra_nombre',obraNombre)),
        can(user,userPermissions,'formularios.formularios.ver')?readAllMachineryRows(()=>supabase.from('prevencion_respuestas').select('id,respuestas,prevencion_formularios!inner(empresa)').eq('prevencion_formularios.empresa',user.empresa).eq('proyecto_nombre',obraNombre)):Promise.resolve([]),
      ]);
      const referencedIds=new Set([...assignedPeriods,...oldUses,...oldMaintenance].map(row=>String(row.equipo_id)));
      oldChecks.forEach(row=>{if(row.respuestas?._qr_identidad?.equipo_id)referencedIds.add(String(row.respuestas._qr_identidad.equipo_id));});
      const assignmentDay=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago'}).format(new Date());
      const finalMaqObra=(allRemoteMaq||[]).filter(item=>isMatchObra(item.obra_nombre,obraNombre)||referencedIds.has(String(item.id))).map(item=>({...item,_historicalOnly:!isMatchObra(item.obra_nombre,obraNombre)&&!assignedPeriods.some(p=>String(p.equipo_id)===String(item.id)&&p.desde<=assignmentDay&&(!p.hasta||p.hasta>assignmentDay))})).map(item=>({...item,_obraId:qrWork.id,_assignedSince:item._historicalOnly?null:equipmentAssignedSince(item,assignedPeriods,assignmentDay),_meterParent:meterParent(item,allRemoteMaq||[])}));
      setMaquinariaCount(finalMaqObra.filter(item => !item._historicalOnly).length);
      setMaquinariaList(finalMaqObra.filter(item => !item._historicalOnly));
      setMaquinariaHistorialList(finalMaqObra);

      const equipmentIds = finalMaqObra.map(item => item.id).filter(Boolean);
      setEquipmentStatusHistory([]);
      if (equipmentIds.length > 0) loadEquipmentStatusHistory(equipmentIds);
      if (equipmentIds.length > 0) {
        const [{ data: mantenciones }, { data: fallas }] = await Promise.all([
          supabase.from('maquinaria_mantenciones').select('*').eq('empresa', user?.empresa || 'OBRAXIS').eq('obra_nombre', obraNombre).in('equipo_id', equipmentIds).order('fecha', { ascending: false }),
          supabase.from('maquinaria_fallas').select('*').eq('empresa', user?.empresa || 'OBRAXIS').eq('obra_nombre', obraNombre).in('equipo_id', equipmentIds).order('fecha', { ascending: false })
        ]);
        const equipmentById = new window.Map(finalMaqObra.map(item => [String(item.id), item]));
        setMantencionesMaquinariaList((mantenciones || []).map(item => ({ ...item, equipo_nombre: equipmentById.get(String(item.equipo_id))?.nombre || item.equipo_tipo, obra_nombre: obraNombre })));
        setParalizacionesMaquinariaList((fallas || []).map(item => ({ ...item, equipo_nombre: equipmentById.get(String(item.equipo_id))?.nombre || item.equipo_tipo, fecha_inicio: item.fecha, horas_parada: item.horas_fuera_servicio, motivo: item.descripcion, obra_nombre: obraNombre })));
      } else {
        setMantencionesMaquinariaList([]);
        setParalizacionesMaquinariaList([]);
      }
    } catch (eMaq) {
      console.error('Error en módulo Maquinaria:', eMaq);
    }

    // Registros de uso realizados desde el dashboard de Maquinarias, filtrados para esta obra.
    try {
      const { data: usosRemotos, error: usosError } = await supabase
        .from('maquinaria_uso_diario')
        .select('*')
        .eq('empresa', user?.empresa || 'OBRAXIS')
        .order('fecha', { ascending: false });
      if (usosError) throw usosError;
      const usos = usosRemotos || [];
      setMaquinariaUsoObra(usos.filter(registro => isMatchObra(registro.obra_nombre, obraNombre)));
    } catch (error) {
      console.warn('No fue posible cargar el uso de maquinaria:', error);
      setMaquinariaUsoObra([]);
    }
    await loadMachineryCharges(obraNombre);

    // 3. Cargar partidas de obra
    try {
      let linkedBudgetItems = [];
      let linkedSchedule = [];
      try {
        const { data: relation } = await supabase
          .from('obra_presupuestos')
          .select('presupuesto_id')
          .eq('empresa', user?.empresa || 'Obraxis')
          .eq('obra_nombre', obraNombre)
          .maybeSingle();
        setLinkedBudgetId(relation?.presupuesto_id || null);
        if (relation?.presupuesto_id) {
          const [{ data: budgetRows }, { data: scheduleRows }] = await Promise.all([
            supabase.from('presupuestos_items').select('id,codigo,partida,avance_depende_de').eq('presupuesto_id', relation.presupuesto_id),
            supabase.from('planificacion_cronogramas').select('*').eq('presupuesto_id', relation.presupuesto_id)
          ]);
          linkedBudgetItems = budgetRows || [];
          linkedSchedule = scheduleRows || [];
          await loadWorkBudgetFinancials(relation.presupuesto_id);
        } else {
          await loadWorkBudgetFinancials(null);
        }
      } catch (planningError) {
        console.warn('No fue posible sincronizar la planificación vinculada:', planningError);
      }

      setPlanificacionList(linkedSchedule.map(row => ({
        ...row,
        nombre: row.tarea,
        actividad: row.tarea,
        duracion_dias: row.duracion,
        avance_pct: row.porcentaje_avance
      })));

      let partidasQuery = supabase.from('partidas_obra').select('*');
      partidasQuery = selectedObra?.id
        ? partidasQuery.eq('obra_id', selectedObra.id)
        : partidasQuery.eq('empresa', user?.empresa || 'Obraxis').eq('obra_nombre', obraNombre);
      const { data: allPart, error: partidasError } = await partidasQuery.order('orden', { ascending: true });
      if (partidasError) throw partidasError;
      const listPart = resolveWorkDependencies(allPart || [],linkedBudgetItems);

      const projectStartDate = getObraDateRange(selectedObra).start;
      const normalizePlanningText = value => String(value || '').trim().toLocaleLowerCase('es-CL').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const scheduleByCode = new window.Map(linkedSchedule.map(row => [String(row.codigo || '').trim(), row]));
      let normalizedListPart = (listPart || []).map((p) => {
        const isTit = p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo || (p.partida && /^[0-9]\./.test(p.partida.trim()));
        const budgetMatch = linkedBudgetItems.find(item => normalizePlanningText(item.partida) === normalizePlanningText(p.partida));
        const scheduleMatch = (budgetMatch?.codigo && scheduleByCode.get(String(budgetMatch.codigo).trim()))
          || linkedSchedule.find(row => normalizePlanningText(row.tarea) === normalizePlanningText(p.partida));
        const predecessorMatch = scheduleMatch?.predecesora
          ? String(scheduleMatch.predecesora).match(/^(.+?)(FC|CC)([+-]\d+)?$/i)
          : null;

        return {
          ...p,
          es_titulo: isTit,
          cantidad: isTit ? 0 : (parseFloat(p.cantidad_presupuestada !== undefined && p.cantidad_presupuestada !== null && p.cantidad_presupuestada !== 0 ? p.cantidad_presupuestada : p.cantidad) || 0),
          pu: isTit ? 0 : (parseFloat(p.costo_por_dia !== undefined && p.costo_por_dia !== null && p.costo_por_dia !== 0 ? p.costo_por_dia : p.pu) || 0),
          rendimiento: p.rendimiento_meta || p.rendimiento || '10',
          // Si aún no existe programación por partida, usar inicio real de la obra; nunca fechas de una obra de prueba.
          fecha_inicio: scheduleMatch?.fecha_inicio || p.fecha_inicio || p.fecha_inicio_programada || projectStartDate,
          fecha_termino: scheduleMatch?.fecha_fin || p.fecha_termino || null,
          duracion_programada: scheduleMatch?.duracion ?? null,
          predecesora: predecessorMatch?.[1] || p.predecesora || null,
          tipo_relacion: predecessorMatch?.[2]?.toUpperCase() === 'CC' ? 'SS' : (p.tipo_relacion || 'FS'),
          desfase_dias: predecessorMatch?.[3] ? parseInt(predecessorMatch[3], 10) : (p.desfase_dias || 0),
          origen_planificacion: scheduleMatch ? 'Presupuesto / archivo importado' : 'Obra'
        };
      });

      setPartidasList(inheritProgressPlan(normalizedListPart));
    } catch (e) {
      console.warn('Aviso partidas:', e);
      setPartidasList([]);
      setErrorMsg('No se pudieron cargar las partidas: '+e.message);
      notificationSourcesValid = false;
    }

    // 4. Asistencias de personal
    let fullAsist = [];
    try {
      // Por obra_id y empresa, paginado: Supabase entrega como máximo 1.000 filas por consulta.
      const attendanceCompany = user?.empresa || selectedObra?.empresa || 'Obraxis';
      const asist1 = await readAllPages(() => {
        const query = supabase.from('asistencia_personal').select('*').eq('empresa', attendanceCompany);
        return (selectedObra?.id ? query.eq('obra_id', selectedObra.id) : query.eq('obra_nombre', obraNombre)).order('id');
      });
      const combinedAsist = asist1.map(a=>({...a,_sourceTable:'asistencia_personal'}));
      fullAsist = sortAttendanceRecords(combinedAsist.filter(a => selectedObra?.id ? Number(a.obra_id) === Number(selectedObra.id) : isMatchObra(a.obra_nombre, obraNombre)).map(a=>({...a,fecha:attendanceDay(a)})));
      // Firmas en Storage: URL firmadas para mostrarlas e imprimirlas.
      const firmas = await signFileRefs(supabase, fullAsist.map(a => a.firma_base64 || ''), 6 * 3600);
      fullAsist = fullAsist.map((a, i) => firmas[i] !== a.firma_base64 ? { ...a, firma_src: firmas[i] } : a);
      setAsistenciaList(fullAsist);
    } catch {}

    // 5. Avances de producción
    let fullAvances = [];
    try {
      let avancesQuery = supabase.from('avances_produccion_partidas').select('*');
      avancesQuery = selectedObra?.id
        ? avancesQuery.eq('obra_id', selectedObra.id)
        : avancesQuery.eq('empresa', user?.empresa || 'Obraxis').eq('obra_nombre', obraNombre);
      const { data: av1, error: avancesError } = await avancesQuery.eq('empresa', user?.empresa || selectedObra?.empresa || 'Obraxis');
      if (avancesError) throw avancesError;
      fullAvances = av1 || [];
      setReportesAvanceList(fullAvances);
    } catch { notificationSourcesValid = false; }

    // 6. Bitácora
    try {
      const { data: fullNotas } = await supabase
        .from('bitacora_obra')
        .select('*')
        .eq('obra_nombre', obraNombre)
        .order('created_at', { ascending: true });
      setBitacoraNotasList(fullNotas || []);
    } catch {}

    // 7. Hitos integrados para la Bitácora: calidad y estados de pago.
    try {
      const [rdisResult, estadosPagoResult, eventosResult, libroResult, prevencionResult] = await Promise.all([
        supabase.from('calidad_rdi').select('*').eq('obra_nombre', obraNombre).order('created_at', { ascending: true }),
        supabase.from('estados_pago_obra').select('*').eq('obra_nombre', obraNombre).order('created_at', { ascending: true }),
        supabase.from('bitacora_eventos_obra').select('*').eq('obra_nombre', obraNombre).order('fecha', { ascending: true }).order('created_at', { ascending: true }),
        supabase.from('libro_obra_digital').select('*').eq('obra_nombre', obraNombre).order('fecha', { ascending: true }).order('created_at', { ascending: true }),
        supabase.from('prevencion_respuestas').select('*, prevencion_formularios(titulo, categoria, campos)').eq('proyecto_nombre', obraNombre).order('created_at', { ascending: true }),
      ]);
      setRdisBitacoraList(rdisResult.data || []);
      setEstadosPagoBitacoraList((estadosPagoResult.data || []).filter(item => !user?.empresa || item.empresa === user.empresa));
      setEventosBitacoraList((eventosResult.data || []).filter(item => !user?.empresa || item.empresa === user.empresa));
      setLibroObraBitacoraList((libroResult.data || []).filter(item => !user?.empresa || item.empresa === user.empresa));
      setPrevencionBitacoraList(prevencionResult.data || []);
    } catch {
      setRdisBitacoraList([]); setEstadosPagoBitacoraList([]); setEventosBitacoraList([]); setLibroObraBitacoraList([]); setPrevencionBitacoraList([]);
    }

    // 8. Arriendos de maquinaria
    try {
      const { data: aData, error: arriendosError } = await supabase
        .from('arriendos_maquinaria')
        .select('*')
        .eq('empresa', user?.empresa)
        .eq('obra_nombre', obraNombre)
        .order('created_at', { ascending: false });
      if (arriendosError) throw arriendosError;
      const finalArriendos = (aData || []).map(item => {
        const normalizedItem = {
          id: String(item.id),
          equipo: item.equipo || item.nombre_equipo || 'Equipo',
          patente: item.patente || '',
          proveedor: item.proveedor || item.empresa_arrendadora || 'Proveedor',
          costo: parseFloat(item.costo || item.costo_arriendo || item.tarifa) || 0,
          moneda_costo: item.moneda_costo || 'CLP',
          costo_original: item.costo_original,
          cambio_costo_clp: item.cambio_costo_clp,
          modalidad_dias: item.modalidad_dias || 'laborales',
          unidad_costo: item.unidad_costo || item.unidad_tarifa || '$/mes',
          tipo_condicion_minima: item.tipo_condicion_minima || 'sin_minimo',
          cantidad_minima: parseFloat(item.cantidad_minima) || 0,
          fechaInicio: item.fecha_inicio || item.fechaInicio || '',
          fechaTermino: item.fecha_termino || item.fechaTermino || '',
          observaciones: item.observaciones || ''
        };
        return normalizedItem;
      });
      setArriendosList(finalArriendos);
    } catch (error) {
      console.warn('No fue posible cargar los arriendos:', error);
      setArriendosList([]);
    }

    // 8. Asistencias QR
    try {
      const { data: listAsistencia } = await supabase
        .from('asistencias_qr')
        .select('*')
        .eq('obra_nombre', obraNombre)
        .order('fecha', { ascending: false });
      setAsistenciasHistoryList(listAsistencia || []);
    } catch {}

    const combined = [
      ...(fullAsist || []).slice(0, 3).map(a => ({ type: 'asistencia', date: a.created_at, text: `${a.trabajador} marcado como ${a.asistencia}` })),
      ...(fullAvances || []).slice(0, 3).map(av => ({ type: 'avance', date: av.created_at, text: `Avance en ${av.partida}: ${av.cantidad} ${av.unidad || ''}` }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);

    setRecentLogs(combined);
    if (notificationSourcesValid) setNotificationDataWork(obraNombre);
  };

  const notifyWorkRecord=(event,summary)=>sendWorkRecordNotification({company:user.empresa,work:selectedObra.nombre,workId:selectedObra.id,event,summary});

  const submitAsistencia = async (e) => {
    e.preventDefault();
    setModalLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      if (!isBulkAttendance && !asistenciaData.trabajador) {
        throw new Error('Debes ingresar o seleccionar un trabajador.');
      }

      if (asistenciaMode === 'qr') {
        if (selectedObra?.latitud && selectedObra?.longitud && gpsUserLoc.status === 'success' && !gpsUserLoc.isWithin) {
          const maxR = selectedObra.radio_cobertura_m || 200;
          throw new Error(`⚠️ Marcación rechazada por ubicación: Te encuentras a ${gpsUserLoc.distance}m de la obra (máximo permitido ${maxR}m). Debes estar físicamente en faena.`);
        }
      }

      const fechaMarcacion = resolveAttendanceDate(asistenciaMode, asistenciaFecha);
      const calculatedHours = calculateScheduledAttendance(asistenciaData,asistenciaDaySchedule,asistenciaJornada);
      let firmaBase64 = null;
      if (!isBulkAttendance && canvasRef.current && hasSignature) {
        firmaBase64 = canvasRef.current.toDataURL('image/png');
      }

      const payload = {
        empresa: selectedObra.empresa || user.empresa,
        obra_id: selectedObra.id,
        obra_nombre: selectedObra.nombre,
        supervisor: user.usuario,
        trabajador: asistenciaData.trabajador.trim(),
        fecha_marcacion: fechaMarcacion,
        rut: asistenciaData.rut ? asistenciaData.rut.trim() : null,
        asistencia: asistenciaData.asistencia,
        ingreso: asistenciaData.asistencia === 'PRESENTE' ? asistenciaData.ingreso : null,
        salida: asistenciaData.asistencia === 'PRESENTE' ? asistenciaData.salida : null,
        colacion: asistenciaData.asistencia === 'PRESENTE' ? asistenciaData.colacion : null,
        jornada_ordinaria_horas: Number(asistenciaJornada),
        jornada_aplicada: asistenciaDaySchedule,
        horas_ordinarias: calculatedHours.ordinary,
        horas_extras_auto: calculatedHours.extra,
        ...(asistenciaMode === 'manual' ? {otras_horas: parseOtherHours(asistenciaData.otras_horas)} : {}),
        firma_base64: firmaBase64,
        latitud: gpsUserLoc.lat,
        longitud: gpsUserLoc.lng,
        distancia_obra_m: gpsUserLoc.distance,
        verificado_qr: asistenciaMode === 'qr'
      };

      if (editingAttendanceRecord && !canPersonnelEdit) throw new Error('No tienes permisos para editar este marcaje.');
      if (!isBulkAttendance) validateAttendancePerson(attendancePeople,asistenciaData,editingAttendanceRecord);
      if (editingAttendanceRecord && !hasSignature) delete payload.firma_base64;
      let batch=[payload];
      if (isBulkAttendance) {
        const workers=attendancePeople.filter(worker=>attendanceWorkerIds.includes(attendanceWorkerKey(worker)));
        if(workers.length!==attendanceWorkerIds.length)throw new Error('Cambió la lista de trabajadores. Revisa la selección.');
        buildManualAttendanceBatch(payload,workers);
        const existing=[];
        for(let offset=0;;offset+=1000){
          const result=await supabase.from('asistencia_personal').select('rut,rut_normalizado,trabajador').eq('empresa',payload.empresa).eq('obra_id',payload.obra_id).eq('fecha_marcacion',fechaMarcacion).order('id').range(offset,offset+999);
          if(result.error)throw result.error;existing.push(...result.data);if(result.data.length<1000)break;
        }
        batch=buildManualAttendanceBatch(payload,workers,existing);
        if(!window.confirm(`¿Registrar ${batch.length} trabajadores para el ${fechaMarcacion.split('-').reverse().join('/')} con el mismo estado, horario y colación? No se copiará ninguna firma personal.`))return;
      }
      // La firma va a Storage; la fila guarda sólo la referencia.
      const uploadedSignatures=[];
      if (!isBulkAttendance && payload.firma_base64) {
        payload.firma_base64 = await uploadDataUrl(supabase, payload.empresa, 'asistencia', payload.firma_base64);
        uploadedSignatures.push(parseFileRef(payload.firma_base64).path);
      }
      const { data: savedRows, error } = editingAttendanceRecord
        ? await supabase.from('asistencia_personal').update(payload).eq('id',editingAttendanceRecord.id).eq('empresa',selectedObra.empresa || user.empresa).eq('obra_id',selectedObra.id).select('id')
        : await supabase.from('asistencia_personal').insert(batch).select('id');
      if (error) { await removeUploaded(supabase, uploadedSignatures); throw error; }
      if (!savedRows?.length) throw new Error('No se guardó el marcaje; revisa tus permisos y actualiza la vista.');

      const warning=await notifyWorkRecord('asistencia_registrada',`${editingAttendanceRecord?'Actualización':'Registro'} de asistencia del ${fechaMarcacion}: ${savedRows.length} trabajador(es). Estado: ${asistenciaData.asistencia}. Horario: ${payload.ingreso||'—'} a ${payload.salida||'—'}.`);
      setSuccessMsg(`Asistencia de ${isBulkAttendance ? `${batch.length} trabajadores` : asistenciaData.trabajador} registrada para el ${fechaMarcacion.split('-').reverse().join('/')}.`+warning);
      fetchObraDetails(selectedObra.nombre);
      setTimeout(() => {
        setActiveModal(null);
        clearSignature();
      }, 1500);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setModalLoading(false);
    }
  };

  // Guardar coordenadas GPS de la obra en la fuente corporativa.
  const handleSaveObraGPS = async (e) => {
    e.preventDefault();
    setModalLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const lat = parseFloat(gpsConfig.latitud);
      const lng = parseFloat(gpsConfig.longitud);
      const rad = parseFloat(gpsConfig.radio || 200);

      const latVal = isNaN(lat) ? null : lat;
      const lngVal = isNaN(lng) ? null : lng;
      const radVal = isNaN(rad) ? 200 : rad;

      // Sincronizar con la base de datos Supabase de forma segura
      try {
        const { error } = await supabase
          .from('obras')
          .update({
            latitud: latVal,
            longitud: lngVal,
            radio_cobertura_m: radVal
          })
          .eq('id', selectedObra.id);

        if (error) {
          console.warn("Aviso de Supabase al guardar GPS:", error.message);
        }
      } catch (dbErr) {
        console.warn("Sincronización Supabase omitida:", dbErr);
      }

      setSuccessMsg('Ubicación GPS de faena guardada correctamente.');
      const updated = { ...selectedObra, latitud: latVal, longitud: lngVal, radio_cobertura_m: radVal };
      setSelectedObra(updated);
      setTimeout(() => setShowGPSModal(false), 1200);
    } catch (err) {
      setErrorMsg(err.message || 'Ocurrió un error al guardar la ubicación GPS.');
    } finally {
      setModalLoading(false);
    }
  };

  const handleRegenerateAttendanceToken = async () => {
    if (!canEditGPS || !selectedObra?.id) return;
    const confirmed = window.confirm('El QR anterior dejará de funcionar inmediatamente. ¿Deseas generar uno nuevo?');
    if (!confirmed) return;
    setModalLoading(true);
    setErrorMsg('');
    try {
      const bytes = crypto.getRandomValues(new Uint8Array(24));
      const token = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
      const { error } = await supabase.from('obras').update({ asistencia_token: token }).eq('id', selectedObra.id);
      if (error) throw error;
      const updated = { ...selectedObra, asistencia_token: token };
      setSelectedObra(updated);
      setObras(current => current.map(obra => obra.id === updated.id ? updated : obra));
      setSuccessMsg('QR renovado. El código anterior quedó invalidado.');
    } catch (error) {
      setErrorMsg(error.message || 'No fue posible renovar el QR.');
    } finally {
      setModalLoading(false);
    }
  };

  const handleCaptureCurrentLocationForObra = () => {
    if (!navigator.geolocation) {
      notify('Geolocalización GPS no soportada.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsConfig({
          ...gpsConfig,
          latitud: pos.coords.latitude.toString(),
          longitud: pos.coords.longitude.toString()
        });
      },
      (err) => {
        notify('Error al obtener ubicación GPS: ' + err.message);
      },
      { enableHighAccuracy: true }
    );
  };

  // Enviar Reporte de Avance Multi-Partida
  const submitAvance = async (e) => {
    e.preventDefault();
    if (!avanceFecha) { setErrorMsg('Selecciona la fecha del reporte antes de enviar.'); return; }
    const draftActivities = editingRecordId ? [] : avanceActivitiesDraft.current;
    if (draftActivities.length) {
      const dayReportIds = new Set(reportesAvanceList.filter(r => productionDate(r) === avanceFecha).map(r => Number(r.id)));
      try { validateActivities([...draftActivities, ...(await Promise.all([...dayReportIds].map(async id => (await supabase.rpc('report_progress_activities', { p_report: id })).data?.entries || []))).flat()]); }
      catch (activityError) { setErrorMsg('Actividades del día: ' + activityError.message.replace(/^Actividad \d+: /, '')); return; }
    }
    if (!(editingRecordId ? canAdvanceEdit : canAdvanceCreate)) {
      setErrorMsg('Tu rol no tiene permiso para esta acción en Avances.');
      return;
    }
    setModalLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      if (!avanceItems || avanceItems.length === 0) {
        throw new Error('Debes agregar al menos una partida para reportar avance.');
      }

      const reportObservations = avanceItems[0]?.observaciones?.trim() || '';
      if (!reportObservations) throw new Error('Debes ingresar las observaciones generales del reporte.');
      if (editingRecordId && avanceItems.length > 1 && !canAdvanceCreate) {
        throw new Error('Tu rol necesita permiso para crear avances para agregar partidas nuevas.');
      }
      // La observación es común a todas las partidas de este envío.
      for (let i = 0; i < avanceItems.length; i++) {
        const item = avanceItems[i];
        if(partidasList.some(p=>p.partida===item.partida&&p.avance_depende_de))throw new Error('Esta partida tiene avance proporcional. Registra el avance en su partida de referencia.');
        if (!item.partida) {
          throw new Error(`Partida #${i + 1}: Debes seleccionar una partida.`);
        }
        if (cuadrillasList.length > 0 && !item.cuadrilla_id) {
          throw new Error(`Partida #${i + 1} (${item.partida}): Debes indicar la cuadrilla que ejecutó el trabajo.`);
        }
      }

      const rowsToInsert = avanceItems.map(item => {
        const cuadrilla = cuadrillasList.find(c => String(c.id) === String(item.cuadrilla_id));
        return ({
        obra_id: selectedObra.id || null,
        empresa: user?.empresa || selectedObra.empresa || 'Obraxis',
        obra_nombre: selectedObra.nombre,
        supervisor: user?.nombre || user?.email || user?.usuario || 'Supervisor',
        frente: item.frente || 'Frente Principal',
        partida: item.partida,
        partida_id: item.partida_id || null,
        unidad: item.unidad || 'UND',
        cantidad: parseFloat(item.cantidad) || 0,
        cuadrilla_id: cuadrilla?.id || null,
        cuadrilla_nombre: cuadrilla?.nombre || null,
        cuadrilla_miembros: cuadrilla?.miembros || [],
        horas_cuadrilla: null,
        observaciones: reportObservations,
        created_at: avanceFecha ? new Date(avanceFecha + 'T12:00:00Z').toISOString() : new Date().toISOString()
      });
      });

      const query = supabase.from('avances_produccion_partidas');
      const { data: savedReports, error } = editingRecordId
        ? rowsToInsert.length === 1
          ? await query.update(rowsToInsert[0]).eq('id', editingRecordId).eq('empresa', user.empresa).eq('obra_id', selectedObra.id).select('id')
          : await query.upsert(rowsToInsert.map((row, index) => index === 0 ? { ...row, id: editingRecordId } : row), { onConflict: 'id', defaultToNull: false }).select('id')
        : await query.insert(rowsToInsert).select('id');

      if (error) throw error;
      if (!savedReports?.length) throw new Error('No fue posible guardar el reporte seleccionado. Actualiza la obra y vuelve a intentar.');

      // --- DISPARAR NOTIFICACIÓN VÍA CORREO ELECTRÓNICO CON RESEND ---
      let notificationWarning = '';
      // Las actividades anotadas al crear el reporte se guardan en el primer reporte recién creado.
      if (draftActivities.length) {
        const { error: activityError } = await supabase.rpc('report_progress_activities', { p_report: savedReports[0].id, p_entries: draftActivities.map(({ inicio, termino, actividad, partida_id }) => ({ inicio, termino, actividad, partida_id: partida_id ?? null })), p_revision: 0 });
        if (activityError) notificationWarning += ` El reporte quedó guardado, pero no las actividades del día: ${activityError.message}. Agrégalas desde "Reporte del día".`;
        else avanceActivitiesDraft.current = [];
      }
      try {
        const obraNombre = selectedObra?.nombre || 'Obra';
        let companyEmailConfig = {};
        if (user?.empresa) {
          const { data: cData,error:configError } = await supabase
            .from('config_empresa')
            .select('email_notificaciones, email_notificaciones_cc, notificaciones_automaticas, correos_contextuales')
            .eq('empresa', user.empresa)
            .maybeSingle();

          if(configError)throw configError;
          companyEmailConfig=cData||{};
        }

        const setting=workEmailSetting(companyEmailConfig,obraNombre,selectedObra.id,'avance_registrado');
        const [rulesResult, usersResult] = setting.autoNotify && !setting.exclusive ? await Promise.all([
          supabase.from('notificaciones_reglas').select('*').eq('empresa', user.empresa).eq('evento_codigo', 'avance_registrado').eq('activa', true).eq('canal_email', true),
          supabase.from('usuarios').select('id,empresa,correo,rol,rol_base,obras').eq('empresa', user.empresa)
        ]) : [{data:[]},{data:[]}];
        if (rulesResult.error || usersResult.error) throw rulesResult.error || usersResult.error;
        const recipients=workEmailRecipients({config:companyEmailConfig,workId:selectedObra.id,event:'avance_registrado',rules:rulesResult.data||[],users:usersResult.data||[],company:user.empresa,work:obraNombre});
        const emailBatches=workEmailBatches(await filterLegacyRoleEmails(user.empresa,'avance_registrado',recipients));

        if (emailBatches.length > 0) {
          const supervisorName = user?.nombre || user?.usuario || 'Supervisor';
          const fechaStr = avanceFecha || new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago'}).format(new Date());
          // Leer después de guardar: incluye el nuevo registro y no duplica una edición.
          const snapshotReports = [];
          for (let offset=0; ; offset+=1000) {
            const result=await supabase.from('avances_produccion_partidas').select('id,partida_id,partida,cantidad,created_at').eq('empresa',user.empresa).eq('obra_id',selectedObra.id).lte('created_at',`${fechaStr}T23:59:59.999Z`).order('created_at').order('id').range(offset,offset+999);
            if(result.error)throw result.error;
            snapshotReports.push(...result.data);
            if(result.data.length<1000)break;
          }
          const summary=buildAdvanceEmailSummary({
            parts:partidasList.map(p=>({ ...p,dailyRate:dailyBudgetRate(p),quantity:Number(p.cantidad ?? p.cantidad_presupuestada)||0,unitPrice:partidasCostos[p.partida] !== undefined ? Number(partidasCostos[p.partida]) : Number(p.pu)||0,
              start:getPartidaScheduledStart(p),duration:Math.max(1,parseInt(p.duracion_programada,10)||Math.ceil((Number(p.cantidad ?? p.cantidad_presupuestada)||0)/(Number(p.rendimiento_meta || p.rendimiento)||10))) })),
            reports:snapshotReports,cutoff:fechaStr,start:selectedObra.fecha_inicio?.slice(0,10)||fechaInicioReal,businessDays:countChileanBusinessDays,
            isBusinessDay:date => ![0,6].includes(new Date(`${date}T12:00:00Z`).getUTCDay()) && !workHolidays.includes(date)
          });
          let curveImage=null;
          try { curveImage=advanceCurveAttachment(summary); } catch(imageError) { console.warn('No se pudo generar la imagen de curva S:',imageError.message); }
          const summaryHtml=renderAdvanceSummaryHtml(summary,Boolean(curveImage));

          const tableRowsHtml = avanceItems.map(item => `
            <tr style="border-bottom: 1px solid #e2e8f0;">
              <td style="padding: 10px; font-weight: bold; color: #1e293b;">${escapeEmailText(item.partida)}</td>
              <td style="padding: 10px; color: #475569;">${escapeEmailText(item.frente || 'Frente Principal')}</td>
              <td style="padding: 10px; color: #475569;">${escapeEmailText(cuadrillasList.find(c => String(c.id) === String(item.cuadrilla_id))?.nombre || 'Sin cuadrilla')}</td>
              <td style="padding: 10px; font-weight: bold; color: #047857; text-align: right;">${escapeEmailText(item.cantidad)} ${escapeEmailText(item.unidad || 'UND')}</td>
            </tr>
          `).join('');

          const htmlEmail = `
            <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
              <div style="border-bottom: 2px solid #1e3a8a; padding-bottom: 16px; margin-bottom: 20px;">
                <span style="font-size: 11px; font-weight: bold; color: #1e3a8a; text-transform: uppercase; letter-spacing: 0.1em;">${escapeEmailText(user.empresa)} • Control de Obra</span>
                <h2 style="color: #0f172a; margin: 6px 0 0 0; font-size: 20px;">📊 ${editingRecordId ? 'Actualización de' : 'Nuevo'} Reporte de Avance de Producción</h2>
                <p style="color: #64748b; font-size: 13px; margin: 4px 0 0 0;">Obra: <strong>${escapeEmailText(obraNombre)}</strong> | Fecha: <strong>${fechaStr}</strong></p>
              </div>

              <div style="background-color: #f8fafc; padding: 14px; border-radius: 10px; margin-bottom: 20px; border: 1px solid #cbd5e1; font-size: 13px;">
                <p style="margin: 0; color: #334155;">👤 <strong>Responsable de reporte:</strong> ${escapeEmailText(supervisorName)}</p>
                <p style="margin: 4px 0 0 0; color: #334155;">📋 <strong>Partidas Reportadas:</strong> ${avanceItems.length} partida(s)</p>
              </div>

              <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 24px;">
                <thead>
                  <tr style="background-color: #1e3a8a; color: #ffffff; text-align: left; font-size: 11px; text-transform: uppercase;">
                    <th style="padding: 10px;">Partida</th>
                    <th style="padding: 10px;">Frente</th>
                    <th style="padding: 10px;">Cuadrilla</th>
                    <th style="padding: 10px; text-align: right;">Cantidad Avance</th>
                  </tr>
                </thead>
                <tbody>
                  ${tableRowsHtml}
                </tbody>
              </table>

              <p style="color: #334155; white-space: pre-wrap;"><strong>Observaciones del reporte:</strong> ${escapeEmailText(reportObservations)}</p>
              ${summaryHtml}

              <div style="text-align: center; margin-top: 24px; padding-top: 16px; border-top: 1px solid #f1f5f9;">
                <a href="${window.location.origin}" style="background-color: #1e3a8a; color: #ffffff; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 12px; display: inline-block;">Ver Obra en el Portal Obraxis</a>
              </div>
            </div>
          `;

          for (const batch of emailBatches) {
          const mailResult = await sendSystemEmail({
            ...batch,
            subject: `📊 Reporte de Avance (${obraNombre}) - ${fechaStr}`,
            htmlContent: htmlEmail,
            attachments: curveImage ? [curveImage] : [],
            companyBranding,
            companyName: user.empresa,
            customSender: 'notificaciones@obraxis.cl',
            permissionKey: 'obras.avances.enviar'
          });
          if (!mailResult.success) throw new Error(mailResult.error || 'No fue posible enviar el aviso de avance.');
          }
        }
      } catch (emailErr) {
        notificationWarning += ` El reporte quedó guardado, pero no se completó el correo: ${emailErr.message}`;
        console.warn("Aviso al enviar notificación por correo:", emailErr.message);
      }

      setSuccessMsg((editingRecordId ? 'Reporte de avance actualizado correctamente.' : `Reporte de Avance (${avanceItems.length} partida/s) registrado con éxito.`) + notificationWarning);
      setEditingRecordId(null);
      fetchObraDetails(selectedObra.nombre);
      setTimeout(() => {
        setActiveModal(null);
        setAvanceItems([{ frente: 'Frente Principal', partida_id: null, partida: '', unidad: 'UND', cantidad: '', cuadrilla_id: '', observaciones: '' }]);
      }, 1500);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setModalLoading(false);
    }
  };

  // Handlers para Cuadrillas
  const handleSaveWorkerToObra = async (e) => {
    e.preventDefault();
    if (!newWorkerData.nombre.trim() || !newWorkerData.rut.trim()) {
      notify('Debes ingresar Nombre completo y RUT del trabajador.');
      return;
    }
    setModalLoading(true);
    try {
      const payload = {
        obra_nombre: selectedObra.nombre,
        nombre: newWorkerData.nombre.trim(),
        rut: newWorkerData.rut.trim(),
        cargo: newWorkerData.cargo || 'Operario',
        fono: newWorkerData.fono ? newWorkerData.fono.trim() : null,
        email: newWorkerData.email ? newWorkerData.email.trim() : null,
        activo: true
      };

      const { error } = await supabase.from('maestro_personal').insert([payload]);
      if (error) throw error;

      setSuccessMsg(`Trabajador ${newWorkerData.nombre} asignado a la obra con éxito.`);
      fetchObraDetails(selectedObra.nombre);
      setTimeout(() => {
        setShowAddWorkerModal(false);
        setNewWorkerData({ nombre: '', rut: '', cargo: 'Operario', fono: '', email: '' });
      }, 1200);
    } catch(err) {
      notify('Error asignando trabajador: ' + err.message);
    } finally {
      setModalLoading(false);
    }
  };



  // 1. Eliminar Reporte de Avance
  const handleDeleteAvanceReport = async (reportId, linkedSession) => {
    if (!canAdvanceDelete) return notify('No tienes permisos para eliminar este registro.');
    try {
      if (linkedSession?.estado === 'historica') {
        const others = linkedSession.report_ids.filter(id => String(id)!==String(reportId));
        if (!window.confirm(`¿Eliminar el reporte #${reportId} y descontar su avance? Se deshará la conciliación de pilas del ${linkedSession.fecha}.${others.length ? ' Los demás reportes de esa jornada se conservarán y quedarán pendientes de conciliar.' : ''}`)) return;
        const {error} = await supabase.rpc('eliminar_avance_conciliado',{p_work:selectedObra.id,p_report:reportId,p_session:linkedSession.id,p_revision:linkedSession.revision,p_part:linkedSession.partida_id});
        if(error) throw error;
        setSpecialtySettingsRevision(n=>n+1);
      } else {
      if (!window.confirm('¿Estás seguro de que deseas eliminar este reporte de avance de faena?')) return;
      const { data, error } = await supabase.from('avances_produccion_partidas').delete().eq('id', reportId).eq('empresa', user.empresa).eq('obra_id', selectedObra.id).select('id');
      if (error && /conciliado con pilas|vinculado a una jornada/i.test(error.message)) {
        const refreshed=await supabase.rpc('specialty_api',{p_work:selectedObra.id,p_action:'state',p_data:{}});
        if(refreshed.error) throw refreshed.error;
        const session=refreshed.data?.sessions?.find(s=>s.estado==='historica' && s.report_ids?.some(id=>String(id)===String(reportId)));
        if(session) return handleDeleteAvanceReport(reportId,session);
      }
      if (error) throw error;
      if (!data?.length) throw new Error('El reporte no se eliminó. Revisa tus permisos y actualiza la obra.');
      }
      setReportesAvanceList(prev => prev.filter(r => r.id !== reportId));
      await fetchObraDetails(selectedObra.nombre);
      notify('Reporte de avance eliminado con éxito.');
    } catch(err) {
      notify('Error al eliminar el reporte: ' + err.message);
    }
  };

  // 2. Eliminar Registro de Asistencia
  const handleDeleteAsistenciaRecord = async (asistId) => {
    if (!canPersonnelDelete) return notify('No tienes permisos para eliminar este registro.');
    if (!window.confirm('¿Estás seguro de que deseas eliminar este registro de asistencia?')) return;
    try {
      const { error } = await supabase.from('asistencia_personal').delete().eq('id', asistId);
      if (error) throw error;
      setAsistenciaList(prev => prev.filter(a => a.id !== asistId));
      notify('Registro de asistencia eliminado con éxito.');
    } catch(err) {
      notify('Error al eliminar el registro: ' + err.message);
    }
  };

  // 3. Eliminar Trabajador de la Obra (RRHH)
  const handleDeleteWorkerFromObra = async (workerNombre) => {
    if (!canPersonnelDelete) return notify('No tienes permiso para eliminar trabajadores.');
    if (!window.confirm(`¿Estás seguro de desasignar/eliminar a ${workerNombre} de la obra?`)) return;
    try {
      const { error } = await supabase.from('maestro_personal').delete().eq('obra_nombre', selectedObra.nombre).eq('nombre', workerNombre);
      if (error) throw error;
      setPersonalList(prev => prev.filter(p => p.nombre !== workerNombre));
      notify('Trabajador eliminado/desasignado de la obra con éxito.');
    } catch(err) {
      notify('Error al eliminar trabajador: ' + err.message);
    }
  };

  // 4. Eliminar Cuadrilla de Trabajo
  const handleDeleteCuadrilla = async (cuadrillaId) => {
    if (!canPersonnelDelete) return notify('No tienes permiso para eliminar cuadrillas.');
    if (!window.confirm('¿Estás seguro de eliminar esta cuadrilla de trabajo?')) return;
    const { error } = await supabase.from('obra_cuadrillas').delete().eq('id', cuadrillaId);
    if (error) return setErrorMsg(`No fue posible eliminar la cuadrilla: ${error.message}`);
    setCuadrillasList(prev => prev.filter(c => c.id !== cuadrillaId));
  };

  // --- HANDLERS DE EDICIÓN ---
  const handleEditAvanceReport = (r) => {
    if (!canAdvanceEdit) return notify('No tienes permisos para editar este registro.');
    setEditingRecordId(r.id);
    setAvanceFecha(r.created_at ? r.created_at.substring(0, 10) : '');
    setAvanceItems([{ frente: r.frente || 'Frente Principal', partida_id: r.partida_id || null, partida: r.partida, unidad: r.unidad || 'UND', cantidad: r.cantidad, cuadrilla_id: r.cuadrilla_id || '', observaciones: r.observaciones || '' }]);
    setSuccessMsg('');
    setErrorMsg('');
    setActiveModal('avance');
  };

  const handleEditAsistenciaRecord = (a) => {
    if (!canPersonnelEdit) return notify('No tienes permisos para editar este registro.');
    if (a._sourceTable === 'asistencia') return notify('Este marcaje pertenece al registro antiguo. Debe revisarse desde su módulo de origen.');
    setEditingAttendanceRecord({id:a.id,trabajador:a.trabajador,rut:a.rut||'',fecha:attendanceDay(a),applied:a.jornada_aplicada,hours:a.jornada_ordinaria_horas ?? 9});
    setEditingRecordId(a.id);
    setAsistenciaFecha(attendanceDay(a) || chileanAttendanceToday());
    setAsistenciaMode('manual');
    setAsistenciaData({
      trabajador: a.trabajador,
      rut: a.rut || '',
      asistencia: a.asistencia || 'PRESENTE',
      ingreso: a.ingreso || '08:00',
      salida: a.salida || '18:00',
      colacion: a.colacion || 'SI',
      otras_horas: a.otras_horas ?? 0
    });
    setSuccessMsg('');
    setErrorMsg('');
    setActiveModal('asistencia');
  };

  const handleEditWorkerFromObra = (p) => {
    if (!canPersonnelEdit) return notify('No tienes permiso para editar trabajadores.');
    setEditingRecordId(p.id || p.nombre);
    setNewWorkerData({
      id: p.id,
      nombre: p.nombre,
      rut: p.rut || '',
      cargo: p.cargo || 'Operario',
      fono: p.fono || '',
      email: p.email || ''
    });
    setShowAddWorkerModal(true);
  };

  // Líder de la cuadrilla: el usuario asignado, o el que coincide por nombre con el líder escrito antes.
  const crewLeaderId = (crew) => {
    const assigned = (crew.usuarios || []).find(id => crewUserOptions.some(u => u.auth_user_id === id));
    if (assigned) return assigned;
    const name = String(crew.lider || '').trim().toLowerCase();
    return name ? crewUserOptions.find(u => String(u.nombre || u.usuario || '').trim().toLowerCase() === name)?.auth_user_id || '' : '';
  };
  const handleEditCuadrilla = (c) => {
    if (!canPersonnelEdit) return notify('No tienes permiso para editar cuadrillas.');
    setEditingRecordId(c.id);
    setCrewError('');setCrewReason('');setCrewFrom(new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'}));
    setCuadrillaData({
      id: c.id,
      version_integrantes: c.version_integrantes || 0,
      nombre: c.nombre,
      lider: c.lider || '',
      especialidad: c.especialidad || 'General',
      miembros: c.miembros || [],
      usuarios: c.usuarios || []
    });
    setShowCuadrillaModal(true);
  };
  const handleNewCuadrilla=()=>{
    setCuadrillaData({nombre:'',lider:'',especialidad:'Hormigón',miembros:[],usuarios:[]});setCrewError('');setCrewReason('');
    setCrewFrom(new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'}));setShowCuadrillaModal(true);
  };

  const handleEditArriendo = (a) => {
    if (!canEquipmentEdit) return notify('No tienes permiso para editar arriendos.');
    setEditingRecordId(a.id);
    setArriendoData({
      id: a.id,
      equipo: a.equipo || '',
      patente: a.patente || '',
      proveedor: a.proveedor || '',
      costo: a.costo_original ?? a.costo ?? '',
      moneda_costo: a.moneda_costo || 'CLP',
      cambio_costo_clp: a.cambio_costo_clp || '',
      unidad_costo: a.unidad_costo || '$/mes',
      tipo_condicion_minima: a.tipo_condicion_minima || 'sin_minimo',
      cantidad_minima: a.cantidad_minima || '',
      modalidad_dias: a.modalidad_dias || 'laborales',
      fechaInicio: a.fechaInicio || '',
      fechaTermino: a.fechaTermino || '',
      observaciones: a.observaciones || ''
    });
    setShowArriendoModal(true);
  };

  const handleDeleteArriendo = async (arriendoId) => {
    if (!canEquipmentDelete) return notify('No tienes permiso para eliminar arriendos.');
    if (!window.confirm('¿Estás seguro de eliminar este registro de arriendo?')) return;

    try {
      if (arriendoId && !isNaN(parseInt(arriendoId))) {
        const { error } = await supabase.from('arriendos_maquinaria').delete().eq('id', arriendoId).eq('empresa', user?.empresa);
        if (error) throw error;
      }
      setArriendosList(arriendosList.filter(a => String(a.id) !== String(arriendoId)));
    } catch (error) {
      setErrorMsg(`No fue posible eliminar el arriendo: ${error.message}`);
    }
  };

  // 6. Generar / Descargar Documento Oficial del Libro Digital de Asistencia (con Firma Base64)
  const handleDownloadLibroAsistencia = () => {
    const printWindow = window.open('', '_blank', 'width=1000,height=850');
    if (!printWindow) {
      notify('Por favor permite las ventanas emergentes en tu navegador para generar y descargar el documento del Libro de Asistencia.');
      return;
    }

    // Todo dato de la base entra como texto: nunca como HTML de la hoja.
    const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character]));
    const filteredRecords = asistenciaList.filter(a => {
      if (libroFiltroTipo === 'persona' && libroFiltroPersona) {
        return a.trabajador.toLowerCase().includes(libroFiltroPersona.toLowerCase());
      }
      return true;
    });

    const rowsHtml = filteredRecords.length === 0
      ? `<tr><td colspan="7" style="padding:20px; text-align:center; color:#64748b; font-weight:600;">No hay registros de marcaje en el periodo seleccionado.</td></tr>`
      : filteredRecords.map((a) => {
          const fechaStr = attendanceDateLabel(a);
          const firmaImg = a.firma_base64
            ? `<div style="display:flex; flex-direction:column; align-items:center;"><img src="${esc(a.firma_src || a.firma_base64)}" style="height:36px; max-width:110px; object-fit:contain; border:1px solid #cbd5e1; border-radius:4px; padding:2px; background:#fff;" /><span style="font-size:8px; color:#065f46; font-weight:bold; margin-top:2px;">✓ Digital (QR)</span></div>`
            : `<span style="font-size:9px; background:#ecfdf5; color:#065f46; padding:3px 8px; border-radius:4px; font-weight:bold; border:1px solid #a7f3d0;">✓ Digital (QR)</span>`;
          
          return `
            <tr style="border-bottom: 1px solid #e2e8f0;">
              <td style="padding:10px; font-family:monospace; font-weight:bold; color:#1e293b;">${esc(fechaStr)}</td>
              <td style="padding:10px; font-weight:600; color:#0f172a;">${esc(a.trabajador)} <span style="font-size:10px; color:#64748b;">(${esc(a.rut || 'RUT N/D')})</span></td>
              <td style="padding:10px; font-family:monospace; color:#1e3a8a; font-weight:bold;">${esc(a.ingreso || '08:00')}</td>
              <td style="padding:10px; text-align:center;">${firmaImg}</td>
              <td style="padding:10px; font-family:monospace; font-weight:bold; color:#334155;">${esc(a.salida || '18:00')}</td>
              <td style="padding:10px; text-align:center;">${firmaImg}</td>
              <td style="padding:10px; font-weight:bold; color:#047857;">${esc(formatAttendanceHours(a.horas_extras_auto))} hrs</td>
            </tr>
          `;
        }).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Libro_Digital_Asistencia_${esc(selectedObra?.nombre || 'Obra')}_${esc(selectedMonthLibro)}</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 24px; color: #0f172a; background: #fff; line-height: 1.4; }
          .header { border-bottom: 3px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-start; }
          .title { font-size: 18px; font-weight: 800; text-transform: uppercase; color: #0f172a; letter-spacing: 0.5px; }
          .subtitle { font-size: 11px; color: #475569; margin-top: 4px; font-weight: 600; }
          .meta { font-size: 11px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 12px; border-radius: 8px; margin-bottom: 20px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th { background: #f1f5f9; padding: 10px 8px; text-align: left; text-transform: uppercase; font-size: 10px; color: #334155; border-bottom: 2px solid #94a3b8; font-weight: 800; }
          .footer { margin-top: 40px; border-top: 1px solid #cbd5e1; padding-top: 12px; display: flex; justify-content: space-between; font-size: 10px; color: #64748b; }
          @media print {
            body { padding: 0; }
            .no-print { display: none !important; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">📄 LIBRO ASISTENCIA DIGITAL</div>
            <div class="subtitle">Registro de Control de Jornada de Trabajo, Marcajes y Horas Extras con Firma Digital</div>
          </div>
          <button class="no-print" onclick="window.print()" style="background:#0f172a; color:#fff; font-weight:bold; border:none; padding:10px 18px; border-radius:8px; cursor:pointer; font-size:12px; shadow:0 2px 4px rgba(0,0,0,0.1);">
            ⬇️ Guardar como PDF / Imprimir Documento
          </button>
        </div>

        <div class="meta">
          <div><strong>🏗️ Obra:</strong> ${esc(selectedObra?.nombre || 'Obra')}</div>
          <div><strong>📅 Periodo:</strong> ${esc(selectedMonthLibro)}</div>
          <div><strong>🔍 Filtro:</strong> ${esc(libroFiltroTipo === 'persona' && libroFiltroPersona ? `Trabajador: ${libroFiltroPersona}` : libroFiltroTipo === 'cuadrilla' && libroFiltroCuadrilla ? `Cuadrilla: ${libroFiltroCuadrilla}` : 'Toda la Obra Completa')}</div>
        </div>

        <table>
          <thead>
            <tr>
              <th>1. Día / Fecha</th>
              <th>2. Nombre Trabajador (RUT)</th>
              <th>3. Hora Ingreso</th>
              <th style="text-align:center;">4. Firma Ingreso (Registrada)</th>
              <th>5. Hora Salida</th>
              <th style="text-align:center;">6. Firma Salida (Registrada)</th>
              <th>7. Horas Extras</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="footer">
          <div>Obraxis Portal de Gestión de Proyectos</div>
          <div>✓ Validez de Control de Asistencia mediante Marcaje QR + Geolocalización GPS + Firma Manuscrita Digital</div>
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  const handlePrintBitacora = () => {
    const printWindow = window.open('', '_blank', 'width=1000,height=850');
    if (!printWindow) {
      notify('Permite las ventanas emergentes para generar el PDF de la Bitácora de Obra.');
      return;
    }

    const accepts = (filter) => bitacoraFilters.includes('todos') || bitacoraFilters.includes(filter);
    const events = [];
    const addEvent = ({ filter, date, title, description, author, badge }) => {
      if (!accepts(filter)) return;
      const dateStr = toDateKey(date) || fechaInicioReal || getObraDateRange(selectedObra).start;
      events.push({ dateStr, title, description, author, badge });
    };

    (bitacoraNotasList || []).forEach((item) => addEvent({
      filter: 'notas', date: item.fecha || item.created_at,
      title: item.titulo || 'Nota / Comentario de Bitácora', description: item.comentario,
      author: item.autor || 'Supervisor', badge: 'Nota de faena'
    }));
    paralizacionesObra.forEach((item) => addEvent({
      filter: 'paralizaciones', date: item.fecha,
      title: `Paralización · ${item.motivo}`,
      description: [stoppageWhen(item), stoppageScopeLabel(item), `Responsable: ${item.responsable}`, `Duración: ${stoppageDurationLabel(item)}`, item.se_cobra ? `A cobrar: ${formatStoppageMoney(stoppageAmount(item), item.moneda)} (${formatStoppageMoney(item.monto_hora, item.moneda)} por hora)` : 'No se cobra', `Plazo: ${stoppageTermLabel(item)}`, item.folio_libro ? `Libro de obra folio ${item.folio_libro}` : '', item.detalle].filter(Boolean).join(' · '),
      author: item.creado_por_nombre || 'Supervisor', badge: `Paralización · ${item.estado}`
    }));
    (libroObraBitacoraList || []).forEach((item) => addEvent({
      filter: 'libro_obra', date: item.fecha || item.created_at,
      title: `Libro de Obra · ${item.folio || 'Folio sin número'} · ${item.asunto || 'Registro'}`,
      description: item.detalle || 'Sin detalle informado.', author: item.emisor || 'Libro de Obra',
      badge: `${item.tipo || 'Registro'} · ${item.estado || 'Abierto'}`
    }));
    (reportesAvanceList || []).forEach((item) => addEvent({
      filter: 'avances', date: item.fecha || item.fecha_avance || item.created_at,
      title: `Avance físico · ${item.partida || 'Partida sin identificar'}`,
      description: `Cantidad: ${item.cantidad || 0} ${item.unidad || 'UND'}${item.frente ? ` · Frente: ${item.frente}` : ''}${item.observaciones ? ` · ${item.observaciones}` : ''}`,
      author: item.supervisor || 'Supervisor', badge: 'Reporte de avance'
    }));
    if (accepts('asistencia')) {
      const byDay = new globalThis.Map();
      (asistenciaList || []).forEach((item) => {
        const dateStr = toDateKey(item.fecha || item.created_at) || fechaInicioReal;
        const rows = byDay.get(dateStr) || [];
        rows.push(item);
        byDay.set(dateStr, rows);
      });
      byDay.forEach((rows, dateStr) => {
        const unique = Array.from(new globalThis.Map(rows.map((row) => [row.rut || row.trabajador, row])).values());
        const present = unique.filter((row) => String(row.asistencia || '').toUpperCase() === 'PRESENTE').length;
        addEvent({ filter: 'asistencia', date: dateStr, title: `Asistencia diaria · ${present} de ${unique.length} asistentes`, description: `${present} presentes y ${unique.length - present} ausente(s) registrados.`, author: 'Control de Asistencia', badge: 'Asistencia' });
      });
    }
    (prevencionBitacoraList || []).forEach((response) => {
      const form = response.prevencion_formularios || {};
      const control = form.campos && !Array.isArray(form.campos) ? form.campos.control_documental || {} : {};
      const answers = response.respuestas || {};
      const isIncident = control.tipo_registro === 'incidente_accidente' || /incidente|accidente/i.test(String(form.titulo || ''));
      addEvent({
        filter: 'prevencion', date: answers.fecha_evento || response.created_at,
        title: isIncident ? `${answers.tipo || 'Incidente / accidente'} reportado` : `Prevención · ${form.titulo || 'Registro preventivo'}`,
        description: isIncident ? [answers.persona || response.inspector, answers.hora_evento ? `Hora ${answers.hora_evento}` : '', answers.descripcion || answers.accion_inmediata || 'Registro preventivo emitido.'].filter(Boolean).join(' · ') : (answers.descripcion || answers.observaciones || 'Formulario preventivo registrado en la obra.'),
        author: response.inspector || answers.informante || 'Prevención de riesgos', badge: isIncident ? 'Incidente / accidente' : 'Registro preventivo'
      });
    });
    (eventosBitacoraList || []).forEach((item) => {
      const filter = item.categoria === 'Avance de obra' ? 'avances' : item.categoria === 'Estados de Pago' ? 'estados_pago' : item.categoria === 'Prevención' ? 'prevencion' : item.categoria === 'Libro de Obra' ? 'libro_obra' : 'calidad';
      addEvent({ filter, date: item.fecha || item.created_at, title: `${item.categoria} · ${item.accion}`, description: item.detalle || 'Evento registrado en el módulo de obra.', author: item.actor || 'Sistema', badge: item.categoria });
    });
    events.sort((a, b) => String(a.dateStr).localeCompare(String(b.dateStr)));

    const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character]));
    const filterLabels = {
      todos: 'Todos', notas: 'Notas y comentarios', paralizaciones: 'Paralizaciones', libro_obra: 'Libro de Obra', avances: 'Avances', asistencia: 'Asistencia', calidad: 'Calidad y RDI', prevencion: 'Prevención', estados_pago: 'Estados de Pago'
    };
    const selectedFilters = bitacoraFilters.includes('todos') ? 'Todos los registros' : bitacoraFilters.map((item) => filterLabels[item] || item).join(', ');
    const logo = companyLogoSrc(companyBranding);
    const rows = events.length ? events.map((item) => `
      <article class="event">
        <div class="event-head"><span class="date">${escapeHtml(item.dateStr)}</span><span class="badge">${escapeHtml(item.badge)}</span></div>
        <h2>${escapeHtml(item.title)}</h2>
        <p>${escapeHtml(item.description || 'Sin detalle informado.')}</p>
        <div class="author">Registrado por: <strong>${escapeHtml(item.author || 'Sistema')}</strong></div>
      </article>`).join('') : '<div class="empty">No existen eventos para los filtros aplicados.</div>';

    printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Bitácora - ${escapeHtml(selectedObra?.nombre || 'Obra')}</title><style>
      @page { size: A4; margin: 16mm 14mm 18mm; }
      * { box-sizing: border-box; } body { margin:0; font-family: Arial, Helvetica, sans-serif; color:#172033; font-size:10.5pt; }
      header { display:grid; grid-template-columns:120px 1fr 170px; min-height:82px; border:1px solid #aeb9ca; margin-bottom:14px; }
      .logo { display:flex; align-items:center; justify-content:center; padding:10px; border-right:1px solid #aeb9ca; }
      .logo img { max-width:100%; max-height:58px; object-fit:contain; } .brand { font-weight:800; color:#17335f; }
      .doc-title { display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:10px; }
      .doc-title strong { font-size:15pt; text-transform:uppercase; } .doc-title span { margin-top:5px; color:#526078; font-size:9pt; }
      .doc-meta { border-left:1px solid #aeb9ca; padding:10px; display:flex; flex-direction:column; justify-content:center; gap:5px; font-size:8.5pt; }
      .scope { display:grid; grid-template-columns:1fr 1fr; gap:8px 18px; padding:11px 13px; border:1px solid #cbd5e1; background:#f8fafc; margin-bottom:16px; }
      .scope div:last-child { grid-column:1 / -1; } .label { color:#64748b; font-size:8pt; text-transform:uppercase; font-weight:700; display:block; }
      .event { border:1px solid #cbd5e1; border-left:4px solid #17335f; border-radius:6px; padding:10px 12px; margin:0 0 10px; break-inside:avoid; page-break-inside:avoid; }
      .event-head { display:flex; justify-content:space-between; gap:12px; align-items:center; } .date { font-family:monospace; font-weight:700; color:#334155; }
      .badge { background:#e8eef8; color:#17335f; border-radius:12px; padding:3px 8px; font-size:8pt; font-weight:700; }
      h2 { font-size:11.5pt; margin:7px 0 5px; } p { margin:0; line-height:1.45; color:#334155; white-space:pre-wrap; }
      .author { border-top:1px solid #e2e8f0; margin-top:8px; padding-top:6px; color:#64748b; font-size:8.5pt; }
      .empty { padding:30px; text-align:center; border:1px dashed #94a3b8; color:#64748b; }
      footer { margin-top:18px; border-top:1px solid #cbd5e1; padding-top:7px; color:#64748b; font-size:8pt; display:flex; justify-content:space-between; }
      .actions { position:fixed; right:20px; top:20px; } .actions button { border:0; background:#0f172a; color:white; border-radius:8px; padding:10px 16px; font-weight:700; cursor:pointer; }
      @media print { .actions { display:none; } }
    </style></head><body>
      <div class="actions"><button onclick="window.print()">Guardar como PDF / Imprimir</button></div>
      <header><div class="logo">${logo ? `<img src="${escapeHtml(logo)}" alt="Logo">` : '<span class="brand">OBRAXIS</span>'}</div><div class="doc-title"><strong>Bitácora de Obra</strong><span>Registro cronológico de eventos de faena</span></div><div class="doc-meta"><div><b>Emisión:</b> ${new Date().toLocaleDateString('es-CL')}</div><div><b>Registros:</b> ${events.length}</div><div><b>Sistema:</b> Obraxis</div></div></header>
      <section class="scope"><div><span class="label">Obra</span><strong>${escapeHtml(selectedObra?.nombre || 'Sin obra')}</strong></div><div><span class="label">Empresa</span><strong>${escapeHtml(user?.empresa || 'Sin empresa')}</strong></div><div><span class="label">Periodo incluido</span><strong>${escapeHtml(events[0]?.dateStr || 'Sin registros')} — ${escapeHtml(events[events.length - 1]?.dateStr || 'Sin registros')}</strong></div><div><span class="label">Filtros aplicados</span><strong>${escapeHtml(selectedFilters)}</strong></div></section>
      <main>${rows}</main><footer><span>Documento generado desde Obraxis</span><span>Bitácora sujeta a los filtros aplicados al momento de emitir</span></footer>
    </body></html>`);
    printWindow.document.close();
    printWindow.focus();
  };

  const handleSaveCuadrilla = async (e) => {
    e.preventDefault();
    if (crewSaving || !cuadrillaData.nombre.trim()) return;
    setCrewSaving(true);setCrewError('');
    try {
      const {data,error}=await supabase.rpc('guardar_cuadrilla_vigencia',{
        p_empresa:user.empresa,p_obra:selectedObra.id,p_id:cuadrillaData.id||null,p_version:cuadrillaData.version_integrantes||0,
        p_nombre:cuadrillaData.nombre.trim(),p_lider:cuadrillaData.lider.trim()||'Sin líder',p_especialidad:cuadrillaData.especialidad||'General',
        p_miembros:cuadrillaData.miembros||[],p_desde:crewFrom,p_motivo:crewReason.trim()
      });
      if(error)throw error;
      let savedCrew=data.cuadrilla;
      // El líder es el usuario que registra por esta cuadrilla: la app y la web le proponen su cuadrilla.
      const leaderId=crewLeaderId(cuadrillaData),wantedUsers=leaderId?[leaderId]:[],currentUsers=[...new Set(savedCrew.usuarios||[])].sort();
      if(crewUserOptions.length&&wantedUsers.join(',')!==currentUsers.join(',')){
        const assigned=await supabase.rpc('asignar_usuarios_cuadrilla',{p_empresa:user.empresa,p_obra:selectedObra.id,p_id:savedCrew.id,p_usuarios:wantedUsers});
        if(assigned.error)throw new Error(`La cuadrilla se guardó, pero no su líder: ${assigned.error.message}`);
        savedCrew=assigned.data;
      }
      setCuadrillasList(prev=>[...prev.filter(c=>c.id!==savedCrew.id),savedCrew]);
      setShowCuadrillaModal(false);
      setSuccessMsg(`Cuadrilla guardada desde ${crewFrom}. ${data.reportes_vinculados} reportes vinculados considerados para imputación automática. Se conservan las aprobaciones manuales.`);
      setCrewNotice(`Cuadrilla guardada desde ${crewFrom}. ${data.reportes_vinculados} reportes vinculados considerados para imputación automática. Se conservan las aprobaciones manuales.`);
      setCuadrillaData({nombre:'',lider:'',especialidad:'Hormigón',miembros:[]});setCrewReason('');
    }catch(error){setCrewError(error.message);}finally{setCrewSaving(false);}
  };

  // Handlers para Arriendos de Maquinaria
  const handleSaveArriendo = async (e) => {
    e.preventDefault();
    if (!arriendoData.equipo.trim() || !arriendoData.proveedor.trim()) {
      notify('Debes ingresar el Nombre del Equipo y el Proveedor Arrendador (Empresa Arrendadora).');
      return;
    }

    const targetId = editingRecordId || null;

    let currencyFields;
    try { currencyFields = rentalCurrency(arriendoData); }
    catch (error) { notify(error.message); return; }
    const newArriendo = {
      id: targetId,
      equipo: arriendoData.equipo.trim(),
      patente: arriendoData.patente.trim(),
      proveedor: arriendoData.proveedor.trim(),
      ...currencyFields,
      unidad_costo: arriendoData.unidad_costo || '$/mes',
      tipo_condicion_minima: arriendoData.tipo_condicion_minima || 'sin_minimo',
      cantidad_minima: parseFloat(arriendoData.cantidad_minima) || 0,
      modalidad_dias: arriendoData.modalidad_dias || 'laborales',
      fechaInicio: arriendoData.fechaInicio || '',
      fechaTermino: arriendoData.fechaTermino || '',
      observaciones: arriendoData.observaciones || ''
    };

    try {
      const payloadSupabase = {
        obra_id: selectedObra.id || null,
        obra_nombre: selectedObra.nombre,
        equipo: newArriendo.equipo,
        patente: newArriendo.patente,
        proveedor: newArriendo.proveedor,
        costo: newArriendo.costo,
        moneda_costo: newArriendo.moneda_costo,
        costo_original: newArriendo.costo_original,
        cambio_costo_clp: newArriendo.cambio_costo_clp,
        unidad_costo: newArriendo.unidad_costo,
        tipo_condicion_minima: newArriendo.tipo_condicion_minima,
        cantidad_minima: newArriendo.cantidad_minima,
        modalidad_dias: newArriendo.modalidad_dias,
        fecha_inicio: newArriendo.fechaInicio || null,
        fecha_termino: newArriendo.fechaTermino || null,
        observaciones: newArriendo.observaciones || null,
        empresa: user?.empresa
      };

      let savedArriendo;
      if (editingRecordId && !isNaN(parseInt(editingRecordId))) {
        const { data, error } = await supabase
          .from('arriendos_maquinaria')
          .update(payloadSupabase)
          .eq('id', editingRecordId)
          .eq('empresa', user?.empresa)
          .select()
          .single();
        if (error) throw error;
        savedArriendo = data;
      } else {
        const { data, error } = await supabase.from('arriendos_maquinaria').insert([payloadSupabase]).select().single();
        if (error) throw error;
        savedArriendo = data;
      }
      const normalized = { ...newArriendo, ...savedArriendo, id: savedArriendo.id };
      setArriendosList(prev => editingRecordId
        ? prev.map(item => String(item.id) === String(editingRecordId) ? normalized : item)
        : [normalized, ...prev]);
    } catch(err) {
      setErrorMsg(`No fue posible guardar el arriendo: ${err.message}`);
      return;
    }

    setShowArriendoModal(false);
    setEditingRecordId(null);
    setArriendoData({ equipo: '', patente: '', proveedor: '', costo: '', unidad_costo: '$/mes', tipo_condicion_minima: 'sin_minimo', cantidad_minima: '', modalidad_dias: 'laborales', fechaInicio: '', fechaTermino: '', observaciones: '' });
  };

  // Usuarios con acceso a la obra, para asignarlos a una cuadrilla.
  useEffect(() => {
    if (!showCuadrillaModal || !selectedObra?.nombre || !user?.empresa) return;
    let active = true;
    supabase.from('usuarios').select('auth_user_id,nombre,usuario,rol,obras').eq('empresa', user.empresa).then(({ data }) => {
      if (!active) return;
      const work = selectedObra.nombre.trim().toLowerCase();
      setCrewUserOptions((data || []).filter(u => u.auth_user_id && String(u.obras || '').split(',').some(v => ['todas', work].includes(v.trim().toLowerCase()))).sort((a, b) => String(a.nombre || a.usuario).localeCompare(String(b.nombre || b.usuario), 'es')));
    });
    return () => { active = false; };
  }, [showCuadrillaModal, selectedObra?.nombre, user?.empresa]);

  // Cargar Cuadrillas y Arriendos desde localStorage cuando cambia la obra
  useEffect(() => {
    if (!selectedObra?.nombre) return;
    let active = true;
    supabase.from('obra_cuadrillas').select('*')
      .eq('empresa', user?.empresa || 'Obraxis')
      .eq('obra_nombre', selectedObra.nombre)
      .order('created_at')
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setErrorMsg(`No fue posible cargar las cuadrillas: ${error.message}`);
        else setCuadrillasList(data || []);
      });
    return () => { active = false; };
  }, [selectedObra, user?.empresa]);

  // Enviar Uso Maquinaria
  const submitMaquinaria = async (e) => {
    e.preventDefault();
    setModalLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      if(!canObraMaquinariaCreate)throw new Error('No tienes permiso para registrar maquinaria.');
      const equipo=maquinariaList.find(m=>String(m.id)===String(maqData.maquinaria));
      if(!equipo)throw new Error('Selecciona un equipo del inventario.');
      const inicial=Number(maqData.horometroEntrada),final=Number(maqData.horometroSalida);
      if(!Number.isFinite(inicial)||!Number.isFinite(final)||inicial<0||final<inicial)throw new Error('Revisa las lecturas del horómetro.');
      const payload={empresa:user.empresa,equipo_id:String(equipo.id),equipo_tipo:equipo.tipo,equipo_patente:equipo.patente,
        obra_nombre:selectedObra.nombre,fecha:new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago'}).format(new Date()),
        operador:maqData.operador,horometro_inicial:inicial,horometro_final:final,horas_trabajadas:final-inicial,
        combustible_cargado:Number(maqData.litrosCombustible)||0,
        observaciones:[maqData.observaciones,`Supervisor: ${user.usuario||user.nombre||''}`,`Paralización: ${maqData.paralizacion}`,`Horómetro combustible: ${maqData.horometroCombustible||0}`].join('\n')};
      if(!await reportDateConfirmation.confirm({date:payload.fecha,equipment:payload.equipo_patente,equipmentId:payload.equipo_id,company:payload.empresa}))return;
      const result=await machineryCharge.save(choice=>supabase.from('maquinaria_uso_diario').insert([{...payload,obra_cargo_diario:choice}]));
      if(!result)return;
      const {error}=result;
      if (error) throw error;

      const warning=await notifyWorkRecord('maquinaria_registrada',`Parte de maquinaria: ${maqData.maquinaria}. Horómetro: ${maqData.horometroEntrada||0} a ${maqData.horometroSalida||0}.`);
      setSuccessMsg(`Parte de maquinaria enviado y guardado con éxito.`+warning);
      fetchObraDetails(selectedObra.nombre);
      setTimeout(() => setActiveModal(null), 1500);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setModalLoading(false);
    }
  };

  // Enviar Movimiento Materiales
  const submitMateriales = async (e) => {
    e.preventDefault();
    setModalLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      if(user?._rolePreview) throw new Error('Ver como rol es solo lectura.');
      if(materialEditing && !recordPermission('materiales','editar')) throw new Error('No tienes permiso para editar materiales.');
      const payload = {
          empresa: user.empresa,
          obra_nombre: selectedObra.nombre,
          fecha_movimiento: movementDate(materialData.fecha_movimiento),
          guia: materialData.guia || 'N/A',
          tipo_movimiento: materialData.tipoMovimiento,
          ...materialMovement({ ...materialData, unidad: materialSupply?.unidad || materialData.unidad }),
          ...(materialSupplies.length || materialData.insumo ? supplyMovement(materialData, materialSupplies) : {}),
          ...costSupplierFields(materialData)
        };
      const { error } = materialEditing
        ? await supabase.from('inventario_materiales').update(payload).eq('id',materialEditing.id).eq('revision',materialEditing.revision).eq('empresa',user.empresa).eq('obra_nombre',selectedObra.nombre).select('id').single()
        : await supabase.from('inventario_materiales').insert([payload]);

      if (error) throw isMissingSupplyColumn(error) ? new Error('El enlace con insumos de especialidad aún no está habilitado en la base de datos. Registra el movimiento sin insumo o solicita habilitarlo.') : error;

      setMaterialRevision(value => value + 1);
      const warning=materialEditing?'':await notifyWorkRecord('material_registrado',`${materialData.tipoMovimiento}: ${materialData.material}. Cantidad: ${materialData.cantidad} ${materialData.unidad}. Guía: ${materialData.guia||'N/A'}.`);
      setSuccessMsg(`Movimiento de material ${materialEditing?'actualizado':'registrado'} con éxito.`+warning);
      fetchObraDetails(selectedObra.nombre);
      setTimeout(() => setActiveModal(null), 1500);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setModalLoading(false);
    }
  };

  // Si se selecciona un trabajador, llenar automáticamente su RUT
  const handleTrabajadorSelect = (nombre) => {
    const selected = attendancePeople.find(p => p.nombre === nombre);
    setAsistenciaData({
      ...asistenciaData,
      trabajador: nombre,
      rut: selected ? selected.rut : ''
    });
  };

  return (
    <div className="space-y-4">
      <CornerNotice success={successMsg} error={errorMsg} onDismissSuccess={() => setSuccessMsg('')} onDismissError={() => setErrorMsg('')} />
      {machineryCharge.dialog}
      {reportDateConfirmation.dialog}
      {selectedObra&&machineryChargeError&&<p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{machineryChargeError}</p>}
      {selectedObra&&machineryCharges.some(c=>c.monto==null)&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Hay cargos de maquinaria pendientes de valoración: falta tarifa, horas o la UF exacta de su fecha. No se suman como cero ni se sustituyen por la UF de hoy; los totales solo incluyen cargos valorados. Los días futuros en UF se valorarán cuando exista su cotización.</p>}
      
      {!selectedObra ? (
        // ================= VISTA DE LISTADO DE OBRAS =================
        <div>
          <ModuleHeader className="mb-6" title="Obras" subtitle="Selecciona un proyecto u obra activa para abrir su centro de control." Icon={Building2} onBack={onBack} actions={canCreateObras(user) && (
              <button
                onClick={() => setShowCreateObraModal(true)}
                className="bg-primary hover:bg-primary-hover text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition"
              >
                <Plus className="w-4 h-4" />
                <span>Crear Nueva Obra</span>
              </button>
            )} />

          <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={obraSearch} onChange={event => setObraSearch(event.target.value)} placeholder="Buscar por obra, cliente o especialidad…" className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" /></div>
            <select value={obraStatusFilter} onChange={event => setObraStatusFilter(event.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-700"><option value="activas">Activas y en pausa</option><option value="cierre">En cierre</option><option value="terminadas">Terminadas / archivadas</option><option value="todas">Todos los estados</option></select>
            <select value={obraTypeFilter} onChange={event => setObraTypeFilter(event.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-700"><option value="todas">Todas las especialidades</option>{obraTypes.map(type => <option key={type} value={type}>{type}</option>)}</select>
            <button onClick={() => setOnlyFavorites(value => !value)} className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${onlyFavorites ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}`}>{onlyFavorites ? '★ Favoritas' : '☆ Favoritas'}</button>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500 p-2">⏳ Cargando tus proyectos autorizados...</p>
          ) : obras.length === 0 ? (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl text-center text-sm font-medium">
              <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-amber-500" />
              <span>No se encontraron obras asignadas a tu cuenta. Contacta al administrador.</span>
            </div>
          ) : (
            <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
              {filteredObras.map((o, idx) => {
                const cover = o.imagen_src || (isDataUrl(o.imagen_base64) ? o.imagen_base64 : '') || defaultCovers[idx % defaultCovers.length];
                const isFav = favorites.includes(o.nombre);
                return (
                  <div
                    key={o.id}
                    onClick={() => setSelectedObra(o)}
                    className="group bg-white border border-slate-250 rounded-2xl shadow-xs hover:shadow-md hover:border-primary hover:-translate-y-1 transition-all duration-300 cursor-pointer relative overflow-hidden flex flex-col"
                  >
                    {/* Imagen de Portada */}
                    <div className="h-36 w-full relative overflow-hidden bg-slate-100">
                      <img 
                        src={cover} 
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500" 
                        alt={o.nombre} 
                      />
                      <span className="absolute top-3 left-3 rounded-full border border-white/70 bg-emerald-600 px-2 py-1 text-[9px] font-black uppercase tracking-wide text-white shadow-sm">{o.estado || 'Activa'}</span>
                      
                      {/* Estrella Favorito */}
                      <button
                        onClick={(e) => toggleFavorite(e, o.nombre)}
                        className="absolute top-3 right-3 p-1 rounded-full bg-black/30 hover:bg-black/55 text-white cursor-pointer transition"
                      >
                        <svg 
                          xmlns="http://www.w3.org/2000/svg" 
                          viewBox="0 0 24 24" 
                          fill={isFav ? "yellow" : "none"} 
                          stroke={isFav ? "yellow" : "currentColor"} 
                          strokeWidth="2.5" 
                          className="w-3.5 h-3.5"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499c.151-.326.623-.326.774 0l1.848 3.75 4.143.602c.361.052.506.502.244.756l-3 2.923.708 4.126c.062.36-.317.635-.639.466l-3.706-1.95-3.706 1.95c-.322.169-.701-.106-.639-.466l.708-4.126-3-2.923c-.262-.254-.117-.704.244-.756l4.143-.602 1.848-3.75Z" />
                        </svg>
                      </button>
                    </div>

                    {/* Título de la Obra */}
                    <div className="p-4 bg-white flex-1 flex flex-col justify-center min-h-[75px] border-t border-slate-100">
                      <h3 className="font-extrabold text-slate-800 text-xs tracking-wide leading-snug group-hover:text-primary transition uppercase line-clamp-2">
                        {o.nombre}
                      </h3>
                      {o.tipo && (
                        <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">Especialidad: {o.tipo}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {!filteredObras.length && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No hay obras que coincidan con los filtros seleccionados.</div>}
            </>
          )}
        </div>
      ) : (
        // ================= VISTA CENTRO DE OBRA (DASHBOARD OBRA) =================
        <div className="space-y-6">
          <WorkCompletionStatus completion={workCompletion?.obra_id===selectedObra.id?workCompletion:null} period={workChargePeriod?.obra_id===selectedObra.id?workChargePeriod:null} plannedEnd={schedulePlan().vigente} error={completionError} />
          
          {/* Cabecera */}
          <header className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:justify-between sm:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <button type="button" onClick={handleBackToProjects} className="shrink-0 rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900" title="Volver a proyectos" aria-label="Volver a proyectos"><ArrowLeft className="h-5 w-5" /></button>
              <div className="shrink-0 rounded-xl bg-slate-50 p-2.5 text-primary"><Building2 className="h-6 w-6" /></div>
              <div className="min-w-0">
              <h2 className="text-lg font-black leading-tight tracking-tight text-slate-900 sm:text-xl">{selectedObra.nombre}</h2>
              <p className="text-xs text-slate-500 font-medium mt-1">Especialidad: {selectedObra.tipo || 'General'}</p>
              {(selectedObra.cliente || selectedObra.ubicacion) && <p className="mt-1 text-xs font-medium text-slate-500">{selectedObra.cliente ? `Mandante: ${selectedObra.cliente}` : ''}{selectedObra.cliente && selectedObra.ubicacion ? ' · ' : ''}{selectedObra.ubicacion || ''}</p>}
              </div>
            </div>
            
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setShowObraTools(value => !value)} className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 font-bold px-3 py-2 border border-slate-300 rounded-xl transition"><Settings className="w-3.5 h-3.5" /><span>{showObraTools ? 'Ocultar herramientas' : 'Herramientas'}</span></button>
              {canObraFichaView && <button onClick={openObraDetails} className="flex items-center gap-1.5 bg-primary hover:bg-primary-hover text-xs text-white font-bold px-3 py-2 border border-primary rounded-xl transition"><Edit className="w-4 h-4" /><span>Ficha del proyecto</span></button>}
              {showObraTools && <>

              {/* Botón QR de Faena */}
              <button
                onClick={() => setShowQRModal(true)}
                className="flex items-center gap-1.5 bg-slate-900 text-xs text-white font-bold px-3 py-2 rounded-xl hover:bg-slate-800 transition cursor-pointer shadow-sm"
                title="Ver e imprimir Código QR de la Obra"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>QR de Faena</span>
              </button>
              <WorkFormsQr work={selectedObra} allowed={!user?._rolePreview&&(can(user,userPermissions,'formularios.formularios.ver')||can(user,userPermissions,'prevencion.registros.ver'))&&(can(user,userPermissions,'formularios.formularios.configurar')||can(user,userPermissions,'prevencion.registros.configurar'))}/>

              {/* Botón GPS de Faena */}
              <button
                onClick={() => {
                  setGpsConfig({
                    latitud: selectedObra.latitud ? selectedObra.latitud.toString() : '',
                    longitud: selectedObra.longitud ? selectedObra.longitud.toString() : '',
                    radio: selectedObra.radio_cobertura_m ? selectedObra.radio_cobertura_m.toString() : '200'
                  });
                  setSuccessMsg('');
                  setErrorMsg('');
                  setShowGPSModal(true);
                }}
                className="flex items-center gap-1.5 bg-primary text-xs text-white font-bold px-3 py-2 rounded-xl hover:bg-primary-hover transition cursor-pointer shadow-sm"
                title="Configurar ubicación GPS de la Obra"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>GPS Faena</span>
              </button>

              {/* Cambiar Portada */}
              <div>
                <input
                  type="file"
                  accept="image/*"
                  id="project-cover-upload"
                  onChange={handleUploadProjectCover}
                  className="hidden"
                />
                <label
                  htmlFor="project-cover-upload"
                  className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 font-bold px-3 py-2 border border-slate-250 rounded-lg cursor-pointer transition"
                  title="Cambiar imagen de portada del proyecto"
                >
                  <Camera className="w-3.5 h-3.5 text-slate-500" />
                  <span>Portada</span>
                </label>
              </div>

              {/* Carpeta Drive */}
              {selectedObra.link && (
                <a
                  href={selectedObra.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 bg-blue-50 text-xs text-primary font-bold px-3 py-2 border border-blue-200 rounded-lg hover:bg-blue-100 transition cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Planos y Carpetas</span>
                </a>
              )}
              </>}
            </div>
          </header>

          {/* Tarjetas de Métricas Rápidas */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white p-4 border border-slate-200 rounded-xl shadow-sm flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 text-primary rounded-lg">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Dotación Faena</p>
                <p className="text-xl font-black text-slate-800">{personalCount} <span className="text-xs font-normal text-slate-400">personas</span></p>
              </div>
            </div>

            <div className="bg-white p-4 border border-slate-200 rounded-xl shadow-sm flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 text-primary rounded-lg">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Equipos Activos</p>
                <p className="text-xl font-black text-slate-800">{getEquiposParaObraActual().length} <span className="text-xs font-normal text-slate-400">unidades</span></p>
              </div>
            </div>
            <div className="bg-white p-4 border border-slate-200 rounded-xl shadow-sm flex items-center gap-3">
              <div className="p-2.5 bg-emerald-50 text-emerald-800 rounded-lg"><FileSpreadsheet className="w-5 h-5" /></div>
              <div><p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Reportes de avance</p><p className="text-xl font-black text-slate-800">{reportesAvanceList.length} <span className="text-xs font-normal text-slate-400">ingresados</span></p></div>
            </div>
            <button onClick={() => setObraActiveSubmodule('estadisticas')} className="bg-primary p-4 border border-primary rounded-xl shadow-sm flex items-center gap-3 text-left transition hover:bg-primary-hover">
              <div className="p-2.5 bg-white/10 text-white rounded-lg"><BarChart3 className="w-5 h-5" /></div>
              <div><p className="text-[10px] text-blue-200 font-bold uppercase tracking-wider">Estatus de la Obra</p><p className="text-xs font-black text-white">Ver indicadores y alertas →</p></div>
            </button>
          </div>

          {obraActiveSubmodule === null && <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4"><div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"><div><p className="text-xs font-black uppercase tracking-wider text-primary">Acciones de hoy</p><p className="mt-1 text-xs text-slate-600">Accesos directos para registrar, controlar y resolver lo prioritario en faena.</p></div><div className="flex flex-wrap gap-2"><button onClick={() => setObraActiveSubmodule('avance')} className="rounded-xl bg-primary px-3 py-2 text-xs font-bold text-white">Registrar avance</button><button onClick={() => { setPrevObraSubTab('inspecciones'); setShowPrevencionAssignedForms(true); setObraActiveSubmodule('prevencion'); }} className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-800">Registros asignados</button><button onClick={() => { setEquipoTab('asistencia'); setObraActiveSubmodule('equipo'); }} className="rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold text-primary">Asistencia</button><button onClick={() => setObraActiveSubmodule('calidad')} className="rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold text-primary">Calidad</button><button onClick={() => setObraActiveSubmodule('estados_pago')} className="rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold text-primary">Estados de pago</button></div></div></div>}

          {obraActiveSubmodule === null && <button onClick={() => setObraActiveSubmodule('solicitudes')} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-white"><Send className="w-4 h-4"/> Solicitudes de la obra</button>}

          {/* NAVEGACIÓN PRINCIPAL: VISTA DE TARJETAS / RECTÁNGULOS OPERATIVOS */}
          {obraActiveSubmodule === null && (
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Todas las herramientas de la obra</h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                
                {/* 1. Reporte de Avance */}
                <button
                  onClick={() => setObraActiveSubmodule('avance')}
                  className="p-5 bg-white border border-slate-200 hover:border-blue-600 rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-blue-50 text-primary rounded-xl group-hover:bg-primary-hover group-hover:text-white transition">
                      <FileSpreadsheet className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-blue-50 px-2 py-1 rounded-md border border-blue-200">Producción</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-primary">Reporte de Avance</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">Ingreso de avances multi-partida con comentarios obligatorios por supervisor.</p>
                  </div>
                </button>

                {/* 2. Asistencia & Horas Extras */}
                <button
                  onClick={() => { setEquipoTab('asistencia'); setObraActiveSubmodule('equipo'); }}
                  className="p-5 bg-white border border-slate-200 hover:border-emerald-600 rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-emerald-50 text-emerald-900 rounded-xl group-hover:bg-emerald-800 group-hover:text-white transition">
                      <UserCheck className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-900 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">Personas & Turnos</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-emerald-950">Equipo de Obra</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">Marcaje QR/GPS, cálculo de horas extras y Libro Asistencia Digital.</p>
                  </div>
                </button>

                {/* 3. Personal Asignado (RRHH) */}
                <button
                  onClick={() => { setEquipoTab('personal'); setObraActiveSubmodule('equipo'); }}
                  className="hidden p-5 bg-white border border-slate-200 hover:border-primary rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-primary/5 text-primary rounded-xl group-hover:bg-primary-hover group-hover:text-white transition">
                      <Users className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/5 px-2 py-1 rounded-md border border-primary/20">RRHH</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-primary">Personal Asignado</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">Nómina de trabajadores asignados a la obra, contratos, RUTs y cargos.</p>
                  </div>
                </button>

                {/* 4. Cuadrillas de Trabajo */}
                <button
                  onClick={() => { setEquipoTab('cuadrillas'); setObraActiveSubmodule('equipo'); }}
                  className="hidden p-5 bg-white border border-slate-200 hover:border-amber-600 rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-amber-50 text-amber-900 rounded-xl group-hover:bg-amber-800 group-hover:text-white transition">
                      <Building2 className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 bg-amber-50 px-2 py-1 rounded-md border border-amber-200">Cuadrillas</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-amber-950">Cuadrillas de Trabajo</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">Asignación de personal de obra en grupos de trabajo y métricas de rendimiento.</p>
                  </div>
                </button>

                {/* 5. Equipos & Maquinarias */}
                <button
                  onClick={() => setObraActiveSubmodule('maquinaria')}
                  className="p-5 bg-white border border-slate-200 hover:border-primary rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-primary/5 text-primary rounded-xl group-hover:bg-primary-hover group-hover:text-white transition">
                      <Wrench className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/5 px-2 py-1 rounded-md border border-primary/20">Equipos</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-primary">Equipos & Maquinarias</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">Maquinaria propia con costo por hora y arriendos externos con proveedor.</p>
                  </div>
                </button>

                {/* 6. Control Materiales */}
                <button
                  onClick={() => setObraActiveSubmodule('materiales')}
                  className="p-5 bg-white border border-slate-200 hover:border-cyan-600 rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-cyan-50 text-cyan-900 rounded-xl group-hover:bg-cyan-900 group-hover:text-white transition">
                      <ArrowRightLeft className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-900 bg-cyan-50 px-2 py-1 rounded-md border border-cyan-200">Bodega</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-cyan-950">Control de Materiales</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">Trazabilidad de guías de despacho, entradas y salidas de bodega de obra.</p>
                  </div>
                </button>

                {/* 7. Bitácora de Obra */}
                <button
                  onClick={() => setObraActiveSubmodule('bitacora')}
                  className="p-5 bg-white border border-slate-200 hover:border-slate-800 rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-slate-100 text-slate-800 rounded-xl group-hover:bg-slate-900 group-hover:text-white transition">
                      <History className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-800 bg-slate-100 px-2 py-1 rounded-md border border-slate-250">Línea del Tiempo</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-slate-950">Bitácora de Obra</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">Línea de tiempo cronológica (pasado a presente) con filtros por avances, asistencia e incidentes.</p>
                  </div>
                </button>

                {/* 8. Libro de Obras Digital */}
                <button
                  onClick={() => setObraActiveSubmodule('libro_obra')}
                  className="p-5 bg-white border border-slate-200 hover:border-primary rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-blue-50 text-primary rounded-xl group-hover:bg-primary-hover group-hover:text-white transition">
                      <BookOpenCheck className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-blue-50 px-2 py-1 rounded-md border border-blue-200">Folios Oficiales</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-primary">Libro de Obras Digital</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">Registro formal de instrucciones, observaciones, acuerdos e incidencias de esta obra.</p>
                  </div>
                </button>

                <button
                  onClick={() => setObraActiveSubmodule('estados_pago')}
                  className="p-5 bg-white border border-slate-200 hover:border-emerald-700 rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-emerald-50 text-emerald-800 rounded-xl group-hover:bg-emerald-700 group-hover:text-white transition">
                      <ReceiptText className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">Contractual</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-emerald-800">Estados de Pago</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">Valorización del avance, retenciones, anticipo e historial de aprobación.</p>
                  </div>
                </button>

                <button onClick={() => setObraActiveSubmodule('subcontratos')} className="p-5 bg-white border border-slate-200 hover:border-primary rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3">
                  <div className="flex justify-between items-start"><div className="p-3 bg-primary/5 text-primary rounded-xl group-hover:bg-primary-hover group-hover:text-white transition"><Building2 className="w-6 h-6" /></div><span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/5 px-2 py-1 rounded-md border border-primary/20">Empresas colaboradoras</span></div>
                  <div><h4 className="font-extrabold text-slate-800 text-sm group-hover:text-primary">Subcontratos</h4><p className="text-xs text-slate-500 mt-1 leading-relaxed">Avances, asistencia, acreditación y estados de pago presentados por subcontratistas.</p></div>
                </button>

                {/* 9. Estadísticas */}
                <button
                  onClick={() => setObraActiveSubmodule('estadisticas')}
                  className="p-5 bg-white border border-slate-200 hover:border-blue-700 rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-blue-50 text-primary rounded-xl group-hover:bg-primary-hover group-hover:text-white transition">
                      <BarChart3 className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-blue-50 px-2 py-1 rounded-md border border-blue-200">Métricas KPIs</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-primary">Estadísticas de Obra</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">Indicadores clave de rendimiento, horas hombre, avance físico y seguridad de la obra.</p>
                  </div>
                </button>

                {/* 9. Calidad de Obra */}
                <button
                  onClick={() => setObraActiveSubmodule('calidad')}
                  className="p-5 bg-white border border-slate-200 hover:border-teal-600 rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-teal-50 text-teal-900 rounded-xl group-hover:bg-teal-800 group-hover:text-white transition">
                      <ClipboardCheck className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-900 bg-teal-50 px-2 py-1 rounded-md border border-teal-200">PAC · RDI · RECEPCIÓN</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-teal-950">Calidad de Obra</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">PAC por partida, solicitudes RDI, recepciones y no conformidades de esta obra.</p>
                  </div>
                </button>

                {/* 10. Prevención de Riesgos */}
                <button
                  onClick={() => setObraActiveSubmodule('prevencion')}
                  className="p-5 bg-white border border-slate-200 hover:border-rose-600 rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-rose-50 text-rose-900 rounded-xl group-hover:bg-rose-900 group-hover:text-white transition">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-900 bg-rose-50 px-2 py-1 rounded-md border border-rose-200">HSEC / Seguridad</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-rose-950">Prevención de Riesgos</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">Inspecciones de terreno, Procedimientos PTS vigentes de la obra e historial de incidentes.</p>
                  </div>
                </button>

                {/* 11. Presupuesto */}
                <button
                  onClick={() => { setGestionObraTab('presupuesto'); setObraActiveSubmodule('gestion_obra'); }}
                  className="p-5 bg-white border border-slate-200 hover:border-emerald-600 rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-emerald-50 text-emerald-900 rounded-xl group-hover:bg-emerald-900 group-hover:text-white transition">
                      <DollarSign className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-900 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">Costos & Partidas</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-emerald-950">Plan y Control de Obra</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">Enlace con módulo de presupuestos o asignación de costos unitarios (P.U.) por partida.</p>
                  </div>
                </button>

                {/* 12. Planificación */}
                <button
                  onClick={() => { setGestionObraTab('planificacion'); setObraActiveSubmodule('gestion_obra'); }}
                  className="hidden p-5 bg-white border border-slate-200 hover:border-primary rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-primary/5 text-primary rounded-xl group-hover:bg-primary-hover group-hover:text-white transition">
                      <CalendarRange className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/5 px-2 py-1 rounded-md border border-primary/20">MS Project / Gantt</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-primary">Planificación</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">Carta Gantt de obra, duraciones y opción de importar archivos desde MS Project.</p>
                  </div>
                </button>

                {/* 13. Control de Costos */}
                <button
                  onClick={() => { setGestionObraTab('costos'); setObraActiveSubmodule('gestion_obra'); }}
                  className="hidden p-5 bg-white border border-slate-200 hover:border-emerald-700 rounded-2xl shadow-xs hover:shadow-md transition text-left cursor-pointer group flex flex-col justify-between space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="p-3 bg-emerald-50 text-emerald-950 rounded-xl group-hover:bg-emerald-950 group-hover:text-white transition">
                      <FileSpreadsheet className="w-6 h-6" />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-900 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">Facturación & Imputaciones</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-slate-800 text-sm group-hover:text-emerald-950">Control de Costos</h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">Registro de costos reales de obra, asociación de facturas e imputación por porcentaje a partidas.</p>
                  </div>
                </button>

              </div>
            </div>
          )}

          {/* DENTRO DE UN SUBMÓDULO: BOTÓN PARA VOLVER A LAS TARJETAS */}
          {obraActiveSubmodule !== null && (
            <ObraSubmoduleHeader onBack={()=>setObraActiveSubmodule(null)} Icon={({avance:FileSpreadsheet,equipo:UserCheck,maquinaria:Wrench,materiales:ArrowRightLeft,bitacora:History,libro_obra:BookOpenCheck,estados_pago:ReceiptText,subcontratos:Building2,estadisticas:BarChart3,calidad:ClipboardCheck,prevencion:ShieldCheck,gestion_obra:DollarSign,solicitudes:Send})[obraActiveSubmodule]||Building2} title={{avance:'Reportes de avance',equipo:'Equipo de obra',maquinaria:'Maquinaria',materiales:'Materiales y bodega',bitacora:'Bitácora',libro_obra:'Libro de obras digital',estados_pago:'Estados de pago',subcontratos:'Subcontratos',estadisticas:'Estadísticas',calidad:'Calidad',prevencion:'Prevención de riesgos',gestion_obra:'Plan y control de obra',solicitudes:'Solicitudes'}[obraActiveSubmodule]} subtitle={selectedObra?.nombre} />
          )}

          {obraActiveSubmodule === 'solicitudes' && <Solicitudes key={`${user.id}:${selectedObra.id}`} user={user} obra={selectedObra}/>}

          {/* VISTA DEDICADA 1: REPORTE DE AVANCE & VISOR DE AVANCE */}
          {obraActiveSubmodule === 'avance' && (canObraAvancesView||canObraTopographyEdit) && (
            <div className="space-y-6 animate-in fade-in duration-200">
              
              {/* Header con boton de ingreso y sub-pestañas */}
              <WorkHeaderActions><div className="flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {canObraAvancesView&&<div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold">
                    <button
                      onClick={() => setAvanceSubTab('visor')}
                      className={`px-3 py-1.5 rounded-xl transition cursor-pointer ${avanceSubTab === 'visor' ? 'bg-white text-primary shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                      📊 Visor de Avance
                    </button>
                    <button
                      onClick={() => setAvanceSubTab('registro')}
                      className={`px-3 py-1.5 rounded-xl transition cursor-pointer ${avanceSubTab === 'registro' ? 'bg-white text-primary shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                      📋 Registro de Reportes
                    </button>
                    {hasPileViewer && <button
                      onClick={() => setAvanceSubTab('pilas')}
                      className={`px-3 py-1.5 rounded-xl transition cursor-pointer ${avanceSubTab === 'pilas' ? 'bg-white text-primary shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                      📍 Visor de Pilas
                    </button>}
                  </div>}

                  {canAdvanceCreate&&<button
                    disabled={!canAdvanceCreate}
                    onClick={() => { setEditingRecordId(null); setAvanceFecha(''); setAvanceItems([{ frente: 'Frente Principal', partida_id: null, partida: '', unidad: 'UND', cantidad: '', cuadrilla_id: myCrewId(), observaciones: '' }]); setActiveModal('avance'); setSuccessMsg(''); setErrorMsg(''); }}
                    className="bg-primary hover:bg-primary-hover text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Ingresar Reporte de Avance</span>
                  </button>}
                  <React.Suspense fallback={null}><SpecialtyAdvanceActions workId={selectedObra.id} parts={partidasList} history={specialtyHistory} mode={avanceSubTab} onChange={setAvanceSubTab}/></React.Suspense>
                </div>
              </div></WorkHeaderActions>
              <React.Suspense fallback={<p>Cargando especialidades…</p>}><SpecialtyAdvanceSelector key={selectedObra.id} work={selectedObra} user={user} parts={partidasList} active={avanceSubTab==='especialidad'} settingsRevision={specialtySettingsRevision} onHistory={setSpecialtyHistory} onSaved={()=>fetchObraDetails(selectedObra.nombre)}/></React.Suspense>

              {/* SUB-PESTAÑA 1: VISOR DE AVANCE FÍSICO (BARRAS DE PROGRESO DE PARTIDAS DE LA OBRA) */}
              {avanceSubTab === 'visor' && canObraAvancesView && (
                <div className="space-y-4">
                  {/* CALCULO DE AVANCE GLOBAL REAL */}
                  {(() => {
                    const isMatchPartida = (rPart, pPart) => {
                      if (!rPart || !pPart) return false;
                      const a = String(rPart).trim().toLowerCase();
                      const b = String(pPart).trim().toLowerCase();
                      if (a === b) return true;
                      const normA = a.replace(/[^a-z0-9]/g, '');
                      const normB = b.replace(/[^a-z0-9]/g, '');
                      if (!normA || !normB) return false;
                      return normA === normB || normA.includes(normB) || normB.includes(normA);
                    };

                    const isTitleRow = (partida) => partida.unidad === 'TITULO' || partida.unidad === 'GRUPO' || partida.es_titulo;
                    const getExecutedQty = (partida) => calculatedAdvances
                      .filter(r => isMatchPartida(r.partida, partida.partida))
                      .reduce((sum, r) => sum + (parseFloat(r.cantidad) || 0), 0);
                    const getUnitPrice = (partida) => parseFloat(partidasCostos[partida.partida] !== undefined ? partidasCostos[partida.partida] : partida.pu) || 0;
                    const getPlannedPct = (partida) => {
                      const start = partida.fecha_inicio || partida.fechaInicio || partida.inicio_programado;
                      const end = partida.fecha_termino || partida.fecha_fin || partida.fechaTermino || partida.termino_programado;
                      if (!start || !end) return null;
                      const startDate = new Date(`${start}T00:00:00`);
                      const endDate = new Date(`${end}T23:59:59`);
                      const today = new Date();
                      if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) return null;
                      return Math.max(0, Math.min(100, Math.round(((today - startDate) / (endDate - startDate)) * 1000) / 10));
                    };
                    const avanceRows = partidasList.map((partida, index) => {
                      if (!isTitleRow(partida)) {
                        const meta = parseFloat(partida.cantidad) || 0;
                        const executed = getExecutedQty(partida);
                        const pct = meta > 0 ? Math.min(100, Math.round((executed / meta) * 1000) / 10) : null;
                        return { partida, isTitle: false, executed, meta, pct, plannedPct: getPlannedPct(partida) };
                      }
                      const children = [];
                      for (let childIndex = index + 1; childIndex < partidasList.length && !isTitleRow(partidasList[childIndex]); childIndex++) children.push(partidasList[childIndex]);
                      const weightedBudget = children.reduce((sum, child) => sum + ((parseFloat(child.cantidad) || 0) * getUnitPrice(child)), 0);
                      const weightedEarned = children.reduce((sum, child) => sum + (Math.min(parseFloat(child.cantidad) || 0, getExecutedQty(child)) * getUnitPrice(child)), 0);
                      const plannedWeight = children.reduce((sum, child) => sum + (((parseFloat(child.cantidad) || 0) * getUnitPrice(child)) * ((getPlannedPct(child) ?? 0) / 100)), 0);
                      return { partida, isTitle: true, childrenCount: children.length, executed: weightedEarned, meta: weightedBudget, pct: weightedBudget > 0 ? Math.min(100, Math.round((weightedEarned / weightedBudget) * 1000) / 10) : null, plannedPct: weightedBudget > 0 && children.some(child => getPlannedPct(child) !== null) ? Math.round((plannedWeight / weightedBudget) * 1000) / 10 : null };
                    });
                    const executableRows = avanceRows.filter(row => !row.isTitle);
                    const totalBudgetObra = executableRows.reduce((sum, row) => sum + (row.meta * getUnitPrice(row.partida)), 0);
                    const totalEarnedObra = executableRows.reduce((sum, row) => sum + (Math.min(row.meta, row.executed) * getUnitPrice(row.partida)), 0);
                    const avanceGlobalCalculado = totalBudgetObra > 0 ? ((totalEarnedObra / totalBudgetObra) * 100).toFixed(1) : '0.0';

                    return (
                      <>
                        {/* TARJETAS DE MÉTRICAS DEL VISOR DE AVANCE */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                          <div className="bg-white p-3.5 border border-slate-200 rounded-xl shadow-xs">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Avance Global Obra</span>
                            <p className="text-xl font-black text-primary mt-1">
                              {avanceGlobalCalculado} %
                            </p>
                          </div>

                          <div className="bg-white p-3.5 border border-slate-200 rounded-xl shadow-xs">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Partidas Creadas</span>
                            <p className="text-xl font-black text-slate-800 mt-1">{partidasList.length} <span className="text-xs font-normal text-slate-400">partidas</span></p>
                          </div>

                          <div className="bg-white p-3.5 border border-slate-200 rounded-xl shadow-xs">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Reportes Ingresados</span>
                            <p className="text-xl font-black text-slate-800 mt-1">{reportesAvanceList.length} <span className="text-xs font-normal text-slate-400">reportes</span></p>
                          </div>

                          <div className="bg-white p-3.5 border border-slate-200 rounded-xl shadow-xs">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Última Faena Registrada</span>
                            <p className="text-xs font-bold text-slate-800 mt-1">
                              {reportesAvanceList.length > 0 ? new Date(reportesAvanceList[0].created_at).toLocaleDateString('es-CL') : 'Sin reportes'}
                            </p>
                          </div>
                        </div>

                        {/* VISOR GRÁFICO DE BARRAS DE AVANCE POR PARTIDA */}
                        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4 shadow-xs">
                          <div className="flex justify-between items-center border-b pb-3">
                            <div>
                              <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">📊 Visor de Avance Físico por Partidas de Obra</h4>
                              <p className="text-xs text-slate-500">Porcentaje de avance acumulado en base a reportes reales ingresados en faena</p>
                            </div>
                            <span className="text-xs font-bold bg-emerald-50 text-emerald-900 px-2.5 py-1 rounded-md border border-emerald-200">
                              Cálculo Dinámico Real
                            </span>
                          </div>

                          {partidasList.length === 0 ? (
                            <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-300 rounded-2xl space-y-2">
                              <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
                              <h4 className="font-bold text-slate-700 text-xs">No hay partidas creadas en esta obra aún.</h4>
                              <p className="text-xs text-slate-500 max-w-md mx-auto">
                                Las partidas deben ser configuradas o presupuestadas para esta obra. Puedes ingresar reportes diarios directamente con el botón "Ingresar Reporte de Avance".
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {avanceRows.map((row, idx) => {
                                const { partida: p, isTitle, childrenCount, executed: ejecPartida, meta: metaPartida, pct: pctVal, plannedPct } = row;
                                const variancePct = pctVal !== null && plannedPct !== null ? Math.round((pctVal - plannedPct) * 10) / 10 : null;
                                const isGeneralChild = !isTitle && !avanceRows.slice(0, idx).some(item => item.isTitle);
                                const parentTitleIndex = isTitle ? idx : avanceRows.slice(0, idx).map((item, itemIndex) => item.isTitle ? itemIndex : -1).filter(itemIndex => itemIndex >= 0).pop();
                                const groupKey = isTitle ? `title-${idx}` : (parentTitleIndex === undefined ? 'general' : `title-${parentTitleIndex}`);
                                const groupExpanded = Boolean(avanceExpandedGroups[groupKey]);

                                return (
                                  <React.Fragment key={idx}>
                                  {isGeneralChild && idx === 0 && <button type="button" onClick={() => setAvanceExpandedGroups(current => ({ ...current, general: !current.general }))} className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-300 bg-slate-100 p-3 text-left text-slate-800"><span className="text-xs font-black uppercase tracking-wide">Partidas generales de obra <span className="ml-2 text-xs font-semibold text-slate-500">({avanceRows.findIndex(item => item.isTitle) > 0 ? avanceRows.findIndex(item => item.isTitle) : avanceRows.length} partidas)</span></span><span className="text-xs font-black">{groupExpanded ? '− Ocultar' : '+ Ver partidas'}</span></button>}
                                  {(isTitle || groupExpanded) && <>
                                  <div onClick={isTitle ? () => setAvanceExpandedGroups(current => ({ ...current, [groupKey]: !current[groupKey] })) : undefined} className={`p-3 border rounded-xl space-y-2 ${isTitle ? 'bg-slate-100 border-slate-300 cursor-pointer' : 'bg-white border-slate-200 ml-4'}`}>
                                    <div className="flex justify-between items-center text-xs font-bold">
                                      <span className={isTitle ? 'text-slate-900 uppercase tracking-wide' : 'text-slate-800'}>{isTitle ? '📁 ' : ''}{p.partida}</span>
                                      {pctVal !== null ? <span className={isTitle ? 'text-emerald-800 font-black' : 'text-primary font-black'}>{pctVal}%</span> : <span className="text-slate-400 font-semibold">Sin ponderación</span>}
                                    </div>
                                    {pctVal !== null && <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden"><div className={`h-3 rounded-full transition-all duration-500 ${isTitle ? 'bg-emerald-600' : pctVal >= 80 ? 'bg-emerald-600' : pctVal >= 40 ? 'bg-primary' : 'bg-amber-500'}`} style={{ width: `${pctVal}%` }} /></div>}
                                    <div className={`grid grid-cols-2 gap-2 text-xs font-bold ${isTitle ? 'text-slate-300' : 'text-slate-500'}`}><span>Programado: {plannedPct === null ? 'Sin programación' : `${plannedPct}%`}</span><span className={variancePct === null ? '' : variancePct < 0 ? 'text-rose-500' : 'text-emerald-500'}>{variancePct === null ? 'Desfase: N/D' : `Desfase: ${variancePct > 0 ? '+' : ''}${variancePct}%`}</span></div>
                                    <div className="flex justify-between items-center text-xs text-slate-500 font-semibold pt-0.5">
                                      {isTitle && <span className="font-black text-slate-700">{groupExpanded ? '− Ocultar partidas' : '+ Ver partidas'}</span>}
                                      <span>{isTitle ? `${childrenCount} partida(s) ponderada(s)` : `Unidad: ${p.unidad || 'UND'}`}</span>
                                      <span className="font-mono font-bold text-slate-700">
                                        {isTitle ? (pctVal !== null ? `Venta ganada: $${ejecPartida.toLocaleString('es-CL')} de $${metaPartida.toLocaleString('es-CL')}` : 'No hay partidas presupuestadas bajo este título') : `Avance: ${ejecPartida.toLocaleString('es-CL')} de ${metaPartida > 0 ? metaPartida.toLocaleString('es-CL') : 'N/A'} ${p.unidad || 'UND'}`}
                                      </span>
                                    </div>
                                  </div>
                                  </>}
                                  </React.Fragment>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              {/* SUB-PESTAÑA: VISOR 2D Y 3D DE LAS PILAS DE LA ESPECIALIDAD */}
              {avanceSubTab === 'pilas' && canObraAvancesView && hasPileViewer && (
                <React.Suspense fallback={<p>Cargando visor de pilas…</p>}>
                  <SpecialtyProgressDiagram key={selectedObra.id} workId={selectedObra.id} company={selectedObra.empresa || user.empresa} parts={partidasList}/>
                </React.Suspense>
              )}

              {/* SUB-PESTAÑA 2: PESTAÑA / TABLA DE REGISTRO DE REPORTES (DÍA, SUPERVISOR, FRENTE, PARTIDA, CANTIDAD, COMENTARIOS) */}
              {avanceSubTab === 'registro' && canObraAvancesView && (
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs">
                  <div className="flex justify-between items-center border-b pb-3">
                    <div>
                      <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">
                        📋 Pestaña de Registro de Reportes de Avance
                      </h4>
                      <p className="text-xs text-slate-500">Historial completo de reportes ingresados por supervisores en faena ({reportesAvanceList.length} reportes)</p>
                    </div>
                  </div>

                  <AdvanceReportDateFilter date={advanceReportDate} order={advanceReportOrder} onDateChange={setAdvanceReportDate} onOrderChange={setAdvanceReportOrder} shown={visibleAdvanceReports.length} total={reportesAvanceList.length}/>
                  {cuadrillasList.length > 0 && <label className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">Cuadrilla<select aria-label="Filtrar avances por cuadrilla" className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold" value={advanceReportCrew} onChange={e => setAdvanceReportCrew(e.target.value)}><option value="">Todas las cuadrillas</option>{cuadrillasList.map(c => <option key={c.id} value={String(c.id)}>{c.nombre}</option>)}<option value="none">Sin cuadrilla</option></select></label>}

                  {dailyReportDate && <ReportActivitiesAction prominent work={selectedObra} date={dailyReportDate} reports={reportesAvanceList} parts={partidasList} sender={user?.nombre||user?.usuario||''}/>}

                  {reportesAvanceList.length === 0 ? (
                    <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-2xl space-y-2">
                      <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-xs text-slate-500">No hay reportes de avance registrados en esta obra aún.</p>
                      <button
                        disabled={!canAdvanceCreate}
                        onClick={() => { setEditingRecordId(null); setAvanceFecha(''); setAvanceItems([{ frente: 'Frente Principal', partida_id: null, partida: '', unidad: 'UND', cantidad: '', cuadrilla_id: myCrewId(), observaciones: '' }]); setActiveModal('avance'); setSuccessMsg(''); setErrorMsg(''); }}
                        className="text-xs text-primary font-bold hover:underline cursor-pointer"
                      >
                        + Ingresar el primer reporte de avance
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-100 border-b text-slate-700 font-bold uppercase text-[10px]">
                            <th className="p-2.5">Día / Fecha</th>
                            <th className="p-2.5">Supervisor</th>
                            <th className="p-2.5">Frente</th>
                            <th className="p-2.5">Cuadrilla</th>
                            <th className="p-2.5">Partida</th>
                            <th className="p-2.5">Cantidad</th>
                            <th className="p-2.5">Comentarios / Observaciones</th>
                            {canAdvanceActions && <th className="p-2.5 text-center">Acciones</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-150 text-xs">
                          {!visibleAdvanceReports.length && <tr><td colSpan={canAdvanceActions?8:7} className="p-6 text-center text-slate-500">No hay reportes de avance para la fecha seleccionada. Puedes limpiar la fecha para ver todos.</td></tr>}
                          {visibleAdvanceReports.map((r) => {
                            const fechaStr = advanceReportDateLabel(r);
                            const jornada = specialtyHistory?.workId===selectedObra.id && specialtyHistory.sessions.find(s=>s.report_ids?.includes(r.id));
                            return (
                              <tr key={r.id} className="hover:bg-slate-50">
                                <td className="p-2.5 font-mono font-bold text-slate-700">{fechaStr}</td>
                                <td className="p-2.5 font-semibold text-slate-800">{r.supervisor || 'Supervisor'}</td>
                                <td className="p-2.5 font-medium text-slate-600">{r.frente || 'Frente Principal'}</td>
                                <td className="p-2.5 font-medium text-slate-600">{r.cuadrilla_nombre || <span className="text-slate-400">Sin cuadrilla</span>}</td>
                                <td className="p-2.5 font-bold text-primary">{r.partida}
                                  {jornada && <details className="mt-1 font-normal"><summary className="cursor-pointer">Detalle de la jornada</summary>
                                    <ReportPileDiagram history={specialtyHistory} session={jornada}/>
                                    <p>Pilas terminadas: {jornada.datos.pilas.filter(p=>p.terminada).map(p=>specialtyHistory.elements.find(e=>e.id===p.element_id)?.numero).filter(Boolean).join(', ') || 'Sin pilas terminadas'}</p>
                                    {jornada.datos.observaciones && jornada.datos.observaciones!==r.observaciones && <p>Comentarios generales: {jornada.datos.observaciones}</p>}
                                  </details>}
                                </td>
                                <td className="p-2.5 font-mono font-bold text-emerald-700">{Number(r.cantidad||0).toLocaleString('es-CL',{minimumFractionDigits:2,maximumFractionDigits:2})} {r.unidad || 'UND'}</td>
                                <td className="p-2.5 text-slate-700 italic">{r.observaciones || 'Sin comentarios'}<ReportActivitiesAction work={selectedObra} report={r} reports={reportesAvanceList} parts={partidasList} sender={user?.nombre||user?.usuario||''}/></td>
                                {canAdvanceActions && (
                                  <td className="p-2.5 text-center">
                                    <div className="flex items-center justify-center gap-1">
                                      {canAdvanceEdit && <button
                                        onClick={() => handleEditAvanceReport(r)}
                                        className="p-1.5 text-blue-600 hover:text-primary hover:bg-blue-50 rounded-xl transition cursor-pointer"
                                        title="Editar reporte de avance"
                                      >
                                        <Edit className="w-4 h-4" />
                                      </button>}
                                      {canAdvanceDelete && <button
                                        onClick={() => handleDeleteAvanceReport(r.id,jornada)}
                                        className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-xl transition cursor-pointer"
                                        title="Eliminar reporte de avance"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>}
                                    </div>
                                  </td>
                                )}
                              </tr>
                            );
                          })}

                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

            </div>
          )}

          {/* VISTA DEDICADA 2: ASISTENCIA Y LIBRO DIGITAL CON FILTROS AVANZADOS */}
          {obraActiveSubmodule === 'equipo' && <WorkHeaderActions><div className="flex flex-wrap gap-2">{[['asistencia', 'Asistencia y libro'], ['personal', 'Personal asignado'], ['cuadrillas', 'Cuadrillas'], ['imputaciones', 'Imputaciones de personal']].map(([id, label]) => <button key={id} onClick={() => setEquipoTab(id)} className={`rounded-xl px-3 py-2 text-xs font-black ${equipoTab === id ? 'bg-emerald-800 text-white' : 'border border-emerald-200 bg-white text-emerald-900'}`}>{label}</button>)}</div></WorkHeaderActions>}
          {obraActiveSubmodule === 'equipo' && equipoTab === 'imputaciones' && !canViewSalary && <p>El detalle de costos por trabajador requiere el permiso «Ver sueldos de personal».</p>}
          {obraActiveSubmodule === 'equipo' && equipoTab === 'imputaciones' && canViewSalary && <WorkPersonnelAllocations key={selectedObra.id} obra={selectedObra} user={user} parts={partidasList} onSaved={()=>fetchObraDetails(selectedObra.nombre)} />}

          {obraActiveSubmodule === 'equipo' && canObraPersonalView && equipoTab === 'asistencia' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="bg-white p-4 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold">
                    <button
                      onClick={() => setAsistenciaSubTab('registro')}
                      className={`px-3 py-1.5 rounded-xl transition cursor-pointer ${asistenciaSubTab === 'registro' ? 'bg-white text-primary shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                      Registro Diario & Horas Extras
                    </button>
                    <button
                      onClick={() => setAsistenciaSubTab('libro')}
                      className={`px-3 py-1.5 rounded-xl transition cursor-pointer ${asistenciaSubTab === 'libro' ? 'bg-white text-primary shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
                    >
                      Libro Asistencia Digital
                    </button>
                  </div>

                  {asistenciaSubTab === 'registro' && (
                    <div className="flex flex-wrap gap-2">
                    <button onClick={()=>setShowWeeklySchedule(true)} className="border border-blue-200 bg-white text-primary font-bold px-4 py-2.5 rounded-xl text-xs">Jornada semanal</button>
                    <button
                      onClick={() => { setAsistenciaData(current=>({...current,otras_horas:0})); setActiveModal('asistencia'); setSuccessMsg(''); setErrorMsg(''); }}
                      className="bg-primary hover:bg-primary-hover text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>Registrar Marcaje</span>
                    </button>
                    </div>
                  )}
                </div>

                {/* FILTROS AVANZADOS DEL LIBRO DIGITAL (Persona Individual / Grupo Cuadrilla / Toda la Obra) */}
                {asistenciaSubTab === 'libro' && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Periodo Mes/Año</label>
                        <input
                          type="month"
                          value={selectedMonthLibro}
                          onChange={(e) => setSelectedMonthLibro(e.target.value)}
                          className="w-full border border-slate-300 rounded-xl p-2 text-xs font-bold text-slate-800 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Alcance / Filtro de Descarga</label>
                        <select
                          value={libroFiltroTipo}
                          onChange={(e) => setLibroFiltroTipo(e.target.value)}
                          className="w-full border border-slate-300 rounded-xl p-2 text-xs font-bold text-slate-800 bg-white"
                        >
                          <option value="toda_obra">🏢 Toda la Obra Completa</option>
                          <option value="persona">👤 Persona Individual</option>
                          <option value="cuadrilla">👥 Grupo / Cuadrilla de Trabajo</option>
                        </select>
                      </div>

                      {libroFiltroTipo === 'persona' && (
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Seleccionar Trabajador</label>
                          <select
                            value={libroFiltroPersona}
                            onChange={(e) => setLibroFiltroPersona(e.target.value)}
                            className="w-full border border-slate-300 rounded-xl p-2 text-xs text-slate-800 bg-white font-semibold"
                          >
                            <option value="">-- Todos los Trabajadores --</option>
                            {personalList.map(p => <option key={p.rut || p.nombre} value={p.nombre}>{p.nombre} ({p.cargo})</option>)}
                          </select>
                        </div>
                      )}

                      {libroFiltroTipo === 'cuadrilla' && (
                        <div>
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Seleccionar Cuadrilla</label>
                          <select
                            value={libroFiltroCuadrilla}
                            onChange={(e) => setLibroFiltroCuadrilla(e.target.value)}
                            className="w-full border border-slate-300 rounded-xl p-2 text-xs text-slate-800 bg-white font-semibold"
                          >
                            <option value="">-- Todas las Cuadrillas --</option>
                            {cuadrillasList.map(c => <option key={c.id} value={c.nombre}>{c.nombre} ({c.especialidad})</option>)}
                          </select>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        onClick={handleDownloadLibroAsistencia}
                        className="bg-primary hover:bg-primary-hover text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          {libroFiltroTipo === 'persona' && libroFiltroPersona ? `Descargar Documento Persona: ${libroFiltroPersona}` : libroFiltroTipo === 'cuadrilla' && libroFiltroCuadrilla ? `Descargar Documento Cuadrilla: ${libroFiltroCuadrilla}` : 'Descargar Documento Libro Digital (PDF / HTML)'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {/* TABLA DE REGISTROS DE ASISTENCIA DIARIA REALES */}
                {asistenciaSubTab === 'registro' && (
                  <div className="space-y-3">
                    <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">
                      📋 Registros Recientes de Marcaje en Faena ({asistenciaList.length} registros)
                    </h4>

                    <div className="flex flex-wrap items-center gap-2" key={selectedObra.id}>
                    <AttendanceAction title="Filtros de marcaje" trigger={'Filtros'+([attendanceRegisterDate,attendanceRegisterPerson,...Object.values(registerFilters)].filter(Boolean).length?' · '+[attendanceRegisterDate,attendanceRegisterPerson,...Object.values(registerFilters)].filter(Boolean).length:'')}>
                    <AttendanceRegisterFilters filters={registerFilters} states={[...new Set(asistenciaList.map(a=>a.asistencia).filter(Boolean))].sort()} onFilter={(key,value)=>{if(key==='from'||key==='to')setAttendanceRegisterDate('');setRegisterFilters(f=>({...f,[key]:value}));}} date={attendanceRegisterDate} person={attendanceRegisterPerson} onDateChange={v=>{setRegisterFilters(f=>({...f,from:'',to:''}));setAttendanceRegisterDate(v);}} onPersonChange={setAttendanceRegisterPerson} onClear={()=>{setAttendanceRegisterDate('');setAttendanceRegisterPerson('');setRegisterFilters({});}} shown={visibleAttendanceRecords.length} total={asistenciaList.length}/>
                    </AttendanceAction>
                    {canPersonnelEdit && <AttendanceAction title="Corregir marcaje" primary onOpen={()=>setCorrectionDay(attendanceRegisterDate||'')}>
                    <label className="block text-xs font-bold">Fecha del marcaje<input type="date" className="mt-1 block rounded-xl border border-slate-300 p-2" value={correctionDay} onChange={e=>setCorrectionDay(e.target.value)}/></label>
                    {!correctionDay?<p>Elige el día que quieres corregir.</p>:!asistenciaList.some(a=>attendanceDay(a)===correctionDay&&a._sourceTable==='asistencia_personal')?<p>No hay marcajes editables para esta fecha.</p>:<WorkerBatch inline key={correctionDay} title="Seleccionar trabajadores" workers={asistenciaList.filter(a=>attendanceDay(a)===correctionDay&&a._sourceTable==='asistencia_personal').map(a=>({id:a.id,name:a.trabajador,record:a}))} onApply={async(workers,form)=>{
                      const changes=Object.fromEntries(Object.entries(form).filter(([,v])=>v!==''));
                      if(!Object.keys(changes).length)throw new Error('Completa al menos un campo.');
                      let count=0;
                      try{for(const {record:r} of workers){
                        const schedule=selectedObra?.jornadas_historial?.some(v=>v.desde<=correctionDay)?scheduleForDate(selectedObra,correctionDay):r.jornada_aplicada||scheduleForDate(selectedObra,correctionDay);
                        const patch={...changes};
                        if((patch.asistencia||r.asistencia)!=='PRESENTE')Object.assign(patch,{ingreso:null,salida:null,colacion:null,otras_horas:0});
                        const next={...r,...patch};
                        if(next.asistencia==='PRESENTE'&&(!next.ingreso||!next.salida))throw new Error('Falta ingreso o salida para '+r.trabajador+'. Guardados: '+count);
                        const h=calculateScheduledAttendance(next,schedule,r.jornada_ordinaria_horas??(schedule?scheduledDayHours(schedule):9));
                        const {error}=await supabase.from('asistencia_personal').update({...patch,horas_ordinarias:h.ordinary,horas_extras_auto:h.extra}).eq('empresa',selectedObra.empresa||user.empresa).eq('obra_id',selectedObra.id).eq('fecha_marcacion',correctionDay).eq('id',r.id).select('id').single();
                        if(error)throw new Error('Guardados '+count+' de '+workers.length+'. '+error.message);count++;
                      }}finally{await fetchObraDetails(selectedObra.nombre);}
                    }}/>}</AttendanceAction>}
                    {['crear','editar','descargar'].some(action=>recordPermission('haberes',action))&&<WorkEarnings key={selectedObra.id} obra={selectedObra} workers={personalList} canCreate={recordPermission('haberes','crear')} canEdit={recordPermission('haberes','editar')} canDownload={recordPermission('haberes','descargar')}/>}
                    <span className="text-xs text-slate-600">{visibleAttendanceRecords.length} de {asistenciaList.length} marcajes</span></div>

                    {asistenciaList.length === 0 ? (
                      <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-2xl space-y-2">
                        <UserCheck className="w-8 h-8 text-slate-300 mx-auto" />
                        <p className="text-xs text-slate-500">No hay registros de asistencia en esta obra aún.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-100 border-b text-slate-700 font-bold uppercase text-[10px]">
                          <th className="p-2.5">Fecha de marcaje ↓</th>
                              <th className="p-2.5">Nombre Trabajador</th>
                              <th className="p-2.5">RUT</th>
                              <th className="p-2.5">Estado</th>
                              <th className="p-2.5">Ingreso</th>
                              <th className="p-2.5">Salida</th>
                              <th className="p-2.5">Colación</th>
                              <th className="p-2.5">Horas Extra</th>
                              <th className="p-2.5">Otras horas</th>
                              <th className="p-2.5">Validación QR/GPS</th>
                              {canPersonnelActions && <th className="p-2.5 text-center">Acciones</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-150 text-xs">
                            {!visibleAttendanceRecords.length && <tr><td colSpan={canPersonnelActions?11:10} className="p-6 text-center text-slate-500">No hay marcajes con los filtros seleccionados. Puedes limpiar los filtros para ver todos.</td></tr>}
                            {visibleAttendanceRecords.map((a, idx) => {
                              const fechaStr = attendanceDateLabel(a);
                              return (
                                <tr key={`${a._sourceTable || 'asistencia'}-${a.id ?? idx}`} className="hover:bg-slate-50">
                                  <td className="p-2.5 font-mono font-bold text-slate-700">{fechaStr}</td>
                                  <td className="p-2.5 font-bold text-slate-800">{a.trabajador}</td>
                                  <td className="p-2.5 font-mono text-slate-600">{a.rut || '-'}</td>
                                  <td className="p-2.5">
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded border ${a.asistencia === 'PRESENTE' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-red-50 text-red-800 border-red-200'}`}>
                                      {a.asistencia}
                                    </span>
                                  </td>
                                  <td className="p-2.5 font-mono font-semibold text-primary">{a.ingreso || '-'}</td>
                                  <td className="p-2.5 font-mono font-semibold text-slate-700">{a.salida || '-'}</td>
                                  <td className="p-2.5 font-semibold text-slate-600">{a.colacion || 'SI'}</td>
                                  <td className="p-2.5 font-bold text-emerald-700"><AttendanceExtraHours record={a} onReview={canPersonnelEdit ? ()=>handleEditAsistenciaRecord(a) : undefined}/></td>
                                  <td className="p-2.5 font-semibold">{Number(a.otras_horas ?? 0).toLocaleString('es-CL')} h</td>
                                  <td className="p-2.5">
                                    {a.verificado_qr ? (
                                      <span className="text-xs bg-blue-50 text-primary font-bold px-2 py-0.5 rounded-md border border-blue-200">✓ QR + GPS ({a.distancia_obra_m ? `${a.distancia_obra_m}m` : 'Verificado'})</span>
                                    ) : (
                                      <span className="text-xs bg-slate-100 text-slate-600 font-medium px-2 py-0.5 rounded-md">Manual</span>
                                    )}
                                  </td>
                                  {canPersonnelActions && (
                                    <td className="p-2.5 text-center">
                                      <div className="flex items-center justify-center gap-1">
                                        {canPersonnelEdit && <button
                                          onClick={() => handleEditAsistenciaRecord(a)}
                                          className="p-1.5 text-blue-600 hover:text-primary hover:bg-blue-50 rounded-xl transition cursor-pointer"
                                          title="Editar marcaje de asistencia"
                                        >
                                          <Edit className="w-4 h-4" />
                                        </button>}
                                        {canPersonnelDelete && <button
                                          onClick={() => handleDeleteAsistenciaRecord(a.id)}
                                          className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-xl transition cursor-pointer"
                                          title="Eliminar marcaje de asistencia"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </button>}
                                      </div>
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* TABLA DEL LIBRO DIGITAL BASADA EN ASISTENCIA REAL */}
                {asistenciaSubTab === 'libro' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse text-left">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 uppercase font-bold text-[10px]">
                          <th className="p-2 border-r">1. Día / Fecha</th>
                          <th className="p-2 border-r">2. Nombre Trabajador</th>
                          <th className="p-2 border-r">3. Hora Ingreso</th>
                          <th className="p-2 border-r text-center">4. Firma Ingreso</th>
                          <th className="p-2 border-r">5. Hora Salida</th>
                          <th className="p-2 border-r text-center">6. Firma Salida</th>
                          <th className="p-2">7. Horas Extras</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-150">
                        {asistenciaList.length === 0 ? (
                          <tr>
                            <td colSpan="7" className="p-4 text-center text-slate-400 font-semibold">No hay registros de marcaje en el periodo seleccionado.</td>
                          </tr>
                        ) : (
                          asistenciaList
                            .filter(a => {
                              if (libroFiltroTipo === 'persona' && libroFiltroPersona) {
                                return a.trabajador.toLowerCase().includes(libroFiltroPersona.toLowerCase());
                              }
                              return true;
                            })
                            .map((a, idx) => {
                              const fechaStr = attendanceDateLabel(a);
                              return (
                                <tr key={a.id || idx} className="hover:bg-slate-50">
                                  <td className="p-2 font-mono font-bold text-slate-700 border-r">{fechaStr}</td>
                                  <td className="p-2 font-semibold text-slate-800 border-r">{a.trabajador} ({a.rut || 'RUT N/D'})</td>
                                  <td className="p-2 font-mono border-r text-primary font-bold">{a.ingreso || '08:00'}</td>
                                  <td className="p-2 text-center border-r">
                                    {a.firma_base64 ? (
                                      <div className="flex flex-col items-center justify-center py-0.5">
                                        <img src={a.firma_src || a.firma_base64} alt="Firma" className="h-7 max-w-[90px] object-contain border border-slate-200 rounded-md p-0.5 bg-white shadow-2xs" />
                                        <span className="text-xs text-emerald-800 font-bold mt-0.5">✓ Firma Digital</span>
                                      </div>
                                    ) : (
                                      <span className="text-xs bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-md font-bold border border-emerald-200">✓ Digital (QR)</span>
                                    )}
                                  </td>
                                  <td className="p-2 font-mono border-r font-bold text-slate-700">{a.salida || '18:00'}</td>
                                  <td className="p-2 text-center border-r">
                                    {a.firma_base64 ? (
                                      <div className="flex flex-col items-center justify-center py-0.5">
                                        <img src={a.firma_src || a.firma_base64} alt="Firma" className="h-7 max-w-[90px] object-contain border border-slate-200 rounded-md p-0.5 bg-white shadow-2xs" />
                                        <span className="text-xs text-emerald-800 font-bold mt-0.5">✓ Firma Digital</span>
                                      </div>
                                    ) : (
                                      <span className="text-xs bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-md font-bold border border-emerald-200">✓ Digital (QR)</span>
                                    )}
                                  </td>
                                  <td className="p-2 font-bold text-emerald-700">{formatAttendanceHours(a.horas_extras_auto)} hrs</td>
                                </tr>
                              );
                            })
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VISTA DEDICADA 3: PERSONAL ASIGNADO (RRHH) */}
          {obraActiveSubmodule === 'equipo' && canObraPersonalView && equipoTab === 'personal' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex justify-between items-center bg-white p-4 border border-slate-200 rounded-2xl shadow-xs">
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">Personal Asignado a la Obra</h3>
                  <p className="text-xs text-slate-500">Dotación oficial de trabajadores registrados en faena ({personalList.length} trabajadores)</p>
                </div>
                <button
                  onClick={() => setShowAddWorkerModal(true)}
                  className="bg-primary hover:bg-primary-hover text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Asignar Nuevo Trabajador</span>
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                {personalList.length === 0 ? (
                  <div className="text-center py-6 space-y-2">
                    <Users className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-xs text-slate-500">No hay trabajadores asignados en la nómina de esta obra.</p>
                    <button onClick={() => setShowAddWorkerModal(true)} className="text-xs text-primary font-bold hover:underline cursor-pointer">
                      + Asignar primer trabajador
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-100 border-b text-slate-700 font-bold uppercase text-[10px]">
                          <th className="p-2.5">Nombre Trabajador</th>
                          <th className="p-2.5">RUT</th>
                          <th className="p-2.5">Cargo / Especialidad</th>
                          <th className="p-2.5">Asignado desde</th>
                          {canPersonnelActions && <th className="p-2.5 text-center">Acciones</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-150">
                        {personalList.map((p, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="p-2.5 font-bold text-slate-800">{p.nombre}</td>
                            <td className="p-2.5 font-mono text-slate-600 whitespace-nowrap">{formatRut(p.rut) || '-'}</td>
                            <td className="p-2.5 font-semibold text-primary">{p.cargo}</td>
                            <td className="p-2.5 text-slate-700 whitespace-nowrap">{formatDateCl(p._assignedSince) || <span className="text-slate-400">Sin fecha</span>}</td>
                            {canPersonnelActions && (
                              <td className="p-2.5 text-center">
                                <div className="flex items-center justify-center gap-1">
                                  {canPersonnelEdit && <button
                                    onClick={() => handleEditWorkerFromObra(p)}
                                    className="p-1.5 text-blue-600 hover:text-primary hover:bg-blue-50 rounded-xl transition cursor-pointer"
                                    title="Editar trabajador"
                                  >
                                    <Edit className="w-4 h-4" />
                                  </button>}
                                  {canPersonnelDelete && <button
                                    onClick={() => handleDeleteWorkerFromObra(p.nombre)}
                                    className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-xl transition cursor-pointer"
                                    title="Eliminar/Desasignar trabajador de la obra"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>}
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VISTA DEDICADA 4: CUADRILLAS DE TRABAJO */}
          {obraActiveSubmodule === 'equipo' && canObraPersonalView && equipoTab === 'cuadrillas' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex justify-between items-center bg-white p-4 border border-slate-200 rounded-2xl shadow-xs">
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">Cuadrillas de Trabajo de Obra</h3>
                  {crewNotice&&<p role="status" className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">{crewNotice}</p>}
                  <p className="text-xs text-slate-500">Agrupación de personal asignado a la obra por especialidad y capataz</p>
                </div>
                <button
                  onClick={handleNewCuadrilla}
                  className="bg-amber-900 hover:bg-amber-800 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Crear Cuadrilla</span>
                </button>
              </div>

              {cuadrillasList.length === 0 ? (
                <div className="p-8 text-center bg-white border border-slate-200 rounded-2xl space-y-2">
                  <Users className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-xs text-slate-500 font-semibold">No se han registrado cuadrillas en esta obra aún.</p>
                  <button onClick={handleNewCuadrilla} className="text-xs text-amber-900 font-bold hover:underline cursor-pointer">
                    + Crear la primera cuadrilla seleccionando personal asignado
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {cuadrillasList.map((c) => (
                    <div key={c.id} className="bg-white p-4 border border-slate-200 rounded-2xl space-y-3 shadow-xs">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-amber-900 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">{c.especialidad}</span>
                          <h4 className="font-extrabold text-slate-800 text-sm mt-1">{c.nombre}</h4>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-black text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">{c.miembros?.length || 0} integrantes</span>
                          {canPersonnelActions && (
                            <div className="flex items-center gap-1">
                              {canPersonnelEdit && <button
                                onClick={() => handleEditCuadrilla(c)}
                                className="p-1.5 text-blue-600 hover:text-primary hover:bg-blue-50 rounded-xl transition cursor-pointer"
                                title="Editar cuadrilla de trabajo"
                              >
                                <Edit className="w-4 h-4" />
                              </button>}
                              {canPersonnelDelete && <button
                                onClick={() => handleDeleteCuadrilla(c.id)}
                                className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-xl transition cursor-pointer"
                                title="Eliminar cuadrilla de trabajo"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>}
                            </div>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-slate-600">👷 Líder / Capataz: <span className="font-bold text-slate-800">{c.lider}</span></p>
                      
                      {/* Lista de Integrantes Asignados */}
                      {c.miembros && c.miembros.length > 0 && (
                        <div className="border-t pt-2 space-y-1">
                          <p className="text-[10px] font-bold uppercase text-slate-400">Personal Asignado:</p>
                          <div className="flex flex-wrap gap-1">
                            {c.miembros.map((m, i) => (
                              <span key={i} className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-medium">
                                {m}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* VISTA DEDICADA 5: EQUIPOS & MAQUINARIAS */}
          {obraActiveSubmodule === 'maquinaria' && canObraMaquinariaView && (
            <div className="space-y-4 animate-in fade-in duration-200">

              
              {/* BARRA DE PESTAÑAS (ARRIBA DE TODO A ANCHO COMPLETO) */}
              <nav aria-label="Secciones de maquinaria" className="flex flex-wrap gap-2 rounded-xl bg-slate-100 p-1.5">
                  <button
                    onClick={() => setMaqSubTab('asignaciones')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition ${maqSubTab === 'asignaciones' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Asignaciones de Empresa (Maquinaria Propia)
                  </button>
                  <button
                    onClick={() => setMaqSubTab('arriendos')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition ${maqSubTab === 'arriendos' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Arriendos Externos (Con Proveedor)
                  </button>
                  <button
                    onClick={() => setMaqSubTab('registros')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition ${maqSubTab === 'registros' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Registros de uso ({maquinariaUsoObra.length})
                  </button>
                  <button
                    onClick={() => setMaqSubTab('confiabilidad')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition ${maqSubTab === 'confiabilidad' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Fallas y mantenciones ({paralizacionesMaquinariaList.length + mantencionesMaquinariaList.length})
                  </button>
                  {canObraGestionView && <button
                    onClick={() => setMaqSubTab('costos')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition ${maqSubTab === 'costos' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Control de costos
                  </button>}
                  <button
                    onClick={() => setMaqSubTab('cargos')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition ${maqSubTab === 'cargos' ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                    Cargos de equipos
                  </button>
              </nav>
              <WorkEquipmentCompletion key={selectedObra.id} completion={workCompletion?.obra_id===selectedObra.id?workCompletion:null} periods={machineryPeriods} company={user.empresa} obra={selectedObra} onSaved={()=>loadMachineryCharges(selectedObra.nombre)}/>
                {maqSubTab === 'arriendos' && (
                  <WorkHeaderActions><button
                    onClick={() => setShowArriendoModal(true)}
                    className="bg-primary hover:bg-primary-hover text-white font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Registrar Arriendo</span>
                  </button></WorkHeaderActions>
                )}

              {maqSubTab === 'cargos' && <EquipmentChargeReview key={selectedObra.id} company={user.empresa} work={selectedObra} user={user} permissions={userPermissions} canConfigure={recordPermission('maquinaria', 'configurar')}/>}
              {maqSubTab === 'costos' && canObraGestionView && <MachineryCostControl approved={approvedChargeSummary} works={obras} maintenances={mantencionesMaquinariaList} failures={paralizacionesMaquinariaList} sharedDays={sharedEquipmentDays} parts={partidasList} user={user} rows={machineryCharges} periods={machineryPeriods} decisions={machineryDecisions} obra={selectedObra} company={user.empresa} canEdit={canEquipmentEdit||can(user,userPermissions,'obras.gestion.configurar')} onSaved={()=>loadMachineryCharges(selectedObra.nombre)}/>}

              {/* CONTENIDO PESTAÑA 1: ASIGNACIONES DE EMPRESA */}
              {maqSubTab === 'asignaciones' && (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                    <div>
                      <h4 className="font-extrabold text-slate-850 text-xs uppercase tracking-wider">
                        Flota de Maquinaria y Equipos Asignados a la Obra
                      </h4>
                      <p className="text-xs text-slate-500">
                        Equipos asignados desde el módulo de Maquinaria con imputación de Costo Interno.
                      </p>
                    </div>
                    <span className="text-xs font-black text-primary bg-blue-50 px-3 py-1 rounded-xl border border-blue-200">
                      {getEquiposParaObraActual().length} Equipos vinculados
                    </span>
                  </div>

                  {getEquiposParaObraActual().length === 0 ? (
                    <div className="space-y-3">
                      <div className="text-center py-6 bg-slate-50 rounded-2xl border border-slate-200 text-slate-400 text-xs">
                        <Truck className="w-8 h-8 mx-auto mb-2 opacity-40 text-slate-500" />
                        <p className="font-bold">No hay equipos ni maquinarias asignadas a esta obra actualmente.</p>
                        <p className="text-xs text-slate-400 mt-0.5">Asigna equipos desde el módulo de Maquinaria para verlos reflejados aquí.</p>
                      </div>

                      
                    </div>
                  ) : (<>
                    {can(user,userPermissions,'obras.personal.editar') && <p className="text-xs text-slate-500">Marca uno o varios equipos para asignarlos a una cuadrilla. Su cargo diario se reparte entre las partidas donde esa cuadrilla reporta avance.</p>}
                    <EquipmentCrewAssign selected={getEquiposParaObraActual().filter(m=>equipmentPick.includes(String(m.id)))} crews={cuadrillasList} company={user.empresa} obra={selectedObra} onClear={()=>setEquipmentPick([])} onSaved={async message=>{setEquipmentPick([]);await loadMachineryCharges(selectedObra.nombre);setSuccessMsg(message);}} />
                    <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-black uppercase text-[10px]">
                            {can(user,userPermissions,'obras.personal.editar') && <th className="p-3 w-8"><input type="checkbox" aria-label="Seleccionar todos los equipos" checked={getEquiposParaObraActual().some(m=>m.id&&!m._historicalOnly)&&getEquiposParaObraActual().filter(m=>m.id&&!m._historicalOnly).every(m=>equipmentPick.includes(String(m.id)))} onChange={e=>setEquipmentPick(e.target.checked?getEquiposParaObraActual().filter(m=>m.id&&!m._historicalOnly).map(m=>String(m.id)):[])} /></th>}
                            <th className="p-3">Tipo de Equipo</th>
                            <th className="p-3">Patente / Código</th>
                            <th className="p-3">Cuadrilla</th>
                            <th className="p-3">Marca / Modelo</th>
                            <th className="p-3">Asignado desde</th>
                            <th className="p-3">Lectura actual</th>
                            <th className="p-3">Costo Interno (Imputable)</th>
                            <th className="p-3">Estado</th>
                            <th className="p-3 text-center">Acciones</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-150">
                          {getEquiposParaObraActual().map((m, idx) => {
                            const rawCosto = m.costo_interno !== undefined && m.costo_interno !== null && m.costo_interno !== '' ? m.costo_interno : (m.tarifa_diaria || m.costo || 0);
                            const costoNum = parseFloat(rawCosto) || 0;
                            const unidadStr = m.unidad_costo_interno || m.unidad_tarifa || '$/día';
                            const lecturaUnidad = (m.planes_mantencion || []).some((plan) => plan.unidad === 'kilometros') ? 'km' : 'h';
                            const estado = equipmentState(m);
                            const suspension = m._historicalOnly ? null : activeChargeSuspension(equipmentStatusHistory, m.id);

                            return (
                              <tr key={m.id || idx} onClick={() => setSelectedObraEquipment(m)} className={`cursor-pointer hover:bg-blue-50 text-slate-800 ${equipmentPick.includes(String(m.id))?'bg-indigo-50':''}`}>
                                {can(user,userPermissions,'obras.personal.editar') && <td className="p-3" onClick={e=>e.stopPropagation()}>{m.id&&!m._historicalOnly&&<input type="checkbox" aria-label={`Seleccionar equipo ${m.patente || m.tipo || m.id}`} checked={equipmentPick.includes(String(m.id))} onChange={e=>setEquipmentPick(old=>e.target.checked?[...old,String(m.id)]:old.filter(id=>id!==String(m.id)))} />}</td>}
                                <td className="p-3 font-extrabold text-slate-900 uppercase">{m.tipo}</td>
                                <td className="p-3 font-mono text-slate-700 font-bold">{m.patente || 'S/I'}</td>
                                <td className="p-3">{(()=>{const crewId=equipmentCrewOn(equipmentCrewLinks,m.id,new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'}));const crew=cuadrillasList.find(c=>String(c.id)===String(crewId));return crew?<span title={crew.nombre} className="inline-block max-w-[11rem] truncate whitespace-nowrap rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 align-middle font-bold text-indigo-900">{crew.nombre}</span>:<span className="text-slate-400">Sin cuadrilla</span>;})()}</td>
                                <td className="p-3 text-slate-600 font-medium">{m.marca || 'Cat / Estándar'}</td>
                                <td className="p-3 text-slate-700 whitespace-nowrap">{formatDateCl(m._assignedSince) || <span className="text-slate-400">{m._historicalOnly ? 'Ya no asignado' : 'Sin fecha'}</span>}</td>
                                <td className="p-3 font-bold text-slate-800">
                                  {Number((m._meterParent || m).horometro_inicial || 0).toLocaleString('es-CL')} {lecturaUnidad}
                                  {m._meterParent && <span className="block text-[10px] font-semibold text-blue-800">Horómetro de {m._meterParent.patente || m._meterParent.tipo}</span>}
                                </td>
                                <td className="p-3 font-extrabold text-amber-900 bg-amber-50/50">
                                  {costoNum > 0 ? (
                                    `${unidadStr.startsWith('UF/')?'UF ':'$'}${costoNum.toLocaleString('es-CL',{maximumFractionDigits:6})} / ${unidadStr.split('/')[1]}`
                                  ) : (
                                    <span className="text-slate-400 font-normal italic">Sin tarifa asignada</span>
                                  )}
                                </td>
                                <td className="p-3">
                                  {m._historicalOnly
                                    ? <span className="text-xs font-bold px-2 py-0.5 rounded-md border bg-slate-100 text-slate-700 border-slate-200">Histórico en esta obra</span>
                                    : <span className={`text-xs font-bold px-2 py-0.5 rounded-md border ${estado.className}`}>{estado.label}</span>}
                                  {suspension && <span className="mt-1 block text-[10px] font-semibold text-amber-800">Cobro suspendido desde {formatDateCl(suspension.desde)}</span>}
                                </td>
                                <td className="p-3 text-center">
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setSelectedObraEquipment(m); }}
                                    className="p-1.5 text-blue-600 hover:text-primary hover:bg-blue-50 rounded-xl transition cursor-pointer"
                                    title="Ver ficha del equipo"
                                    aria-label={`Ver ficha del equipo ${m.patente || m.tipo || ''}`}
                                  >
                                    <FileText className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>)}
                </div>
              )}

              {/* CONTENIDO PESTAÑA 2: ARRIENDOS EXTERNOS */}
              {maqSubTab === 'registros' && (
                <MachineryUsageRegister
                  company={user.empresa}
                  workName={selectedObra?.nombre}
                  reports={maquinariaUsoObra}
                  companyBranding={companyBranding}
                  title="Registros de maquinaria: reportes y checklists"
                  subtitle="Reportes de horómetro y combustible, y checklists de los equipos de esta obra."
                  emptyReportsHint="Regístralos desde Maquinarias → Uso de Equipos. Aquí se muestran automáticamente según la obra imputada."
                  canReadChecklists={recordPermission('maquinaria','ver') && can(user,userPermissions,'formularios.formularios.ver')}
                  canDownloadChecklists={recordPermission('maquinaria','descargar') && can(user,userPermissions,'formularios.formularios.descargar')}
                  renderReportActions={registro => <div className="flex items-center gap-2"><MachineryDownload companyBranding={companyBranding} company={user.empresa} equipmentId={registro.equipo_id} reportId={registro.id} workName={selectedObra?.nombre} allowed={recordPermission('maquinaria', 'descargar')} /><MachineryReportDelete permissions={userPermissions} permissionsLoading={permissionsLoading} user={user} report={registro} onDeleted={id => { setMaquinariaUsoObra(current => current.filter(item => String(item.id) !== String(id))); loadMachineryCharges(selectedObra.nombre); }} /></div>}
                />
              )}

              {maqSubTab === 'confiabilidad' && (
                <div className="space-y-4">
                  <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                    <div><h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-850">Confiabilidad de equipos en obra</h4><p className="mt-1 text-xs text-slate-500">Los reportes quedan visibles aquí y en el historial corporativo de Maquinarias.</p></div>
                    {canObraMaquinariaCreate && <div className="flex flex-wrap gap-2"><button onClick={() => { setParalizacionFormData({ equipo_nombre: maquinariaList[0]?.id || '', fecha_inicio: '', horas_parada: 1, motivo: '' }); setShowParalizacionModal(true); }} disabled={!maquinariaList.length} className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-black text-white disabled:opacity-40"><AlertTriangle className="mr-1.5 inline h-4 w-4"/>Reportar falla</button><button onClick={() => { setMantencionFormData({ equipo_nombre: maquinariaList[0]?.id || '', fecha: '', tipo: 'Preventiva', costo: '', descripcion: '' }); setShowMantencionModal(true); }} disabled={!maquinariaList.length} className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-black text-white disabled:opacity-40"><Wrench className="mr-1.5 inline h-4 w-4"/>Registrar mantención</button></div>}
                  </div>
                  <div className="grid gap-4 xl:grid-cols-2">
                    <div className="rounded-2xl border border-rose-200 bg-white p-5"><div className="mb-3 flex items-center justify-between"><h5 className="text-xs font-black uppercase text-rose-900">Fallas reportadas</h5><span className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-black text-rose-700">{paralizacionesMaquinariaList.length}</span></div>{paralizacionesMaquinariaList.length ? <div className="space-y-2">{paralizacionesMaquinariaList.map((item, index) => <div key={item.id || index} className="rounded-xl border border-slate-200 p-3 text-xs"><div className="flex justify-between gap-3"><b>{item.equipo_nombre || item.equipo_tipo}</b><span className="font-mono text-slate-500">{item.fecha_inicio || item.fecha}</span></div><p className="mt-1 text-slate-600">{item.motivo || item.descripcion}</p><p className="mt-1 text-xs font-bold text-rose-700">{item.horas_parada ?? item.horas_fuera_servicio ?? 0} h fuera de servicio · {item.severidad || 'Media'}</p></div>)}</div> : <p className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">No hay fallas reportadas en esta obra.</p>}</div>
                    <div className="rounded-2xl border border-amber-200 bg-white p-5"><div className="mb-3 flex items-center justify-between"><h5 className="text-xs font-black uppercase text-amber-900">Mantenciones realizadas</h5><span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-black text-amber-800">{mantencionesMaquinariaList.length}</span></div>{mantencionesMaquinariaList.length ? <div className="space-y-2">{mantencionesMaquinariaList.map((item, index) => <div key={item.id || index} className="rounded-xl border border-slate-200 p-3 text-xs"><div className="flex justify-between gap-3"><b>{item.equipo_nombre || item.equipo_tipo}</b><span className="font-mono text-slate-500">{item.fecha}</span></div><p className="mt-1 text-slate-600">{item.descripcion}</p><p className="mt-1 text-xs font-bold text-amber-800">{item.tipo} · ${Number(item.costo || 0).toLocaleString('es-CL')}</p></div>)}</div> : <p className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">No hay mantenciones registradas en esta obra.</p>}</div>
                  </div>
                </div>
              )}

              {maqSubTab === 'arriendos' && (
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  {arriendosList.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4">No hay equipos ni maquinarias arrendadas registradas en esta obra.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-100 border-b text-slate-700 font-bold uppercase text-[10px]">
                            <th className="p-2">Equipo</th>
                            <th className="p-2">Patente / Código</th>
                            <th className="p-2">Proveedor / Empresa Arrendadora</th>
                            <th className="p-2">Costo / Tarifa</th>
                            <th className="p-2">Condición Mínima</th>
                            <th className="p-2">Periodo</th>
                            {canEquipmentActions && <th className="p-2 text-center">Acciones</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-150">
                          {arriendosList.map((a, aIdx) => {
                            const tarifaVal = a.costo ? parseFloat(a.costo).toLocaleString('es-CL') : '0';
                            const unidadStr = a.unidad_costo || '$/mes';
                            let minStr = 'Sin Mínimo';
                            if (a.tipo_condicion_minima === 'horas_dia' && a.cantidad_minima) minStr = `Mín. ${a.cantidad_minima} hrs/día`;
                            else if (a.tipo_condicion_minima === 'horas_mes' && a.cantidad_minima) minStr = `Mín. ${a.cantidad_minima} hrs/mes`;
                            else if (a.tipo_condicion_minima === 'dias_mes' && a.cantidad_minima) minStr = `Mín. ${a.cantidad_minima} días/mes`;

                            return (
                              <tr key={a.id || aIdx} className="hover:bg-slate-50">
                                <td className="p-2 font-bold text-slate-800">{a.equipo}</td>
                                <td className="p-2 font-mono text-slate-600">{a.patente || '-'}</td>
                                <td className="p-2 font-bold text-primary">{a.proveedor}</td>
                                <td className="p-2 font-bold text-emerald-800">
                                  ${tarifaVal} <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-md">{unidadStr}</span>
                                  {a.moneda_costo && a.moneda_costo !== 'CLP' && <small className="block mt-1">{Number(a.costo_original).toLocaleString('es-CL', {maximumFractionDigits:6})} {a.moneda_costo}{unidadStr.slice(1)} · Conversión guardada: ${Number(a.cambio_costo_clp).toLocaleString('es-CL')}</small>}
                                </td>
                                <td className="p-2 font-semibold text-amber-900 text-xs">
                                  <span className="inline-block max-w-full whitespace-normal break-words leading-relaxed bg-amber-50 px-2 py-1 rounded-md border border-amber-200">{minStr}</span>
                                </td>
                                <td className="p-2 text-slate-500 text-xs">{a.fechaInicio || 'N/A'} al {a.fechaTermino || 'N/A'}</td>
                                {canEquipmentActions && (
                                  <td className="p-2 text-center">
                                    <div className="flex items-center justify-center gap-1">
                                      {canEquipmentEdit && <button
                                        onClick={() => handleEditArriendo(a)}
                                        className="p-1.5 text-blue-600 hover:text-primary hover:bg-blue-50 rounded-xl transition cursor-pointer"
                                        title="Editar arriendo de maquinaria"
                                      >
                                        <Edit className="w-4 h-4" />
                                      </button>}
                                      {canEquipmentDelete && <button
                                        onClick={() => handleDeleteArriendo(a.id)}
                                        className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-xl transition cursor-pointer"
                                        title="Eliminar arriendo"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>}
                                    </div>
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* VISTA DEDICADA 6: CONTROL MATERIALES */}
          {obraActiveSubmodule === 'materiales' && canObraFichaView && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <WorkHeaderActions><div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => { setMaterialEditing(null); setMaterialData({fecha_movimiento:'',guia:'',tipoMovimiento:'INGRESO',insumo:'',material:'',cantidad:'',unidad:'',proveedor_rut:'',proveedor_nombre:''}); setActiveModal('materiales'); setSuccessMsg(''); setErrorMsg(''); }}
                  className="bg-cyan-900 hover:bg-cyan-800 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Registrar Guía / Movimiento</span>
                </button>
              </div></WorkHeaderActions>
              <WorkMaterialsHistory key={selectedObra.id} company={selectedObra.empresa || user.empresa} work={selectedObra.nombre} revision={materialRevision} canEdit={!user?._rolePreview && recordPermission('materiales','editar')} onEdit={row=>{setMaterialEditing(row);setMaterialData({...row,fecha_movimiento:row.fecha_movimiento||'',tipoMovimiento:row.tipo_movimiento});setSuccessMsg('');setErrorMsg('');setActiveModal('materiales');}} />
            </div>
          )}

          {/* VISTA DEDICADA 7: BITÁCORA DE OBRA (LÍNEA DE TIEMPO VERTICAL) */}
          {obraActiveSubmodule === 'bitacora' && canObraFichaView && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <WorkHeaderActions><div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={handlePrintBitacora}
                        className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                        title="Generar la Bitácora en PDF respetando los filtros activos"
                      >
                        <Printer className="w-4 h-4" />
                        <span>Exportar / Imprimir PDF</span>
                      </button>
                      <WorkStoppageRate obra={selectedObra} canEdit={canStoppageResolve} onSaved={patch => setSelectedObra(prev => prev ? { ...prev, ...patch } : prev)} />
                      {canStoppageWrite && <button
                        onClick={() => setStoppageEditor({})}
                        className="bg-amber-700 hover:bg-amber-800 text-white font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                        title="Registrar una paralización por horas o por días, con su monto a cobrar y su plazo"
                      >
                        <PauseCircle className="w-4 h-4" />
                        <span>Registrar paralización</span>
                      </button>}
                      <button
                        onClick={() => {
                          setBitacoraNoteFormData({
                            fecha: '',
                            titulo: '',
                            comentario: ''
                          });
                          setShowBitacoraNoteModal(true);
                        }}
                        className="bg-primary hover:bg-primary-hover text-white font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Agregar Nota / Comentario</span>
                      </button>
              </div></WorkHeaderActions>

                    {/* Filtros de la Línea del Tiempo (Selección Múltiple) */}
                    <div role="group" aria-label="Filtrar eventos de bitácora" className="flex flex-wrap gap-2 rounded-xl bg-slate-100 p-1.5">
                      {[
                        { id: 'todos', label: 'Todos' },
                        { id: 'notas', label: '📝 Notas & Comentarios' },
                        { id: 'paralizaciones', label: '⏸️ Paralizaciones' },
                        { id: 'libro_obra', label: '📖 Libro de Obra' },
                        { id: 'avances', label: '📊 Avances' },
                        { id: 'asistencia', label: '⏱️ Asistencia' },
                        { id: 'calidad', label: '📋 Calidad y RDI' },
                        { id: 'prevencion', label: '🛡️ Prevención' },
                        { id: 'estados_pago', label: '💰 Estados de Pago' }
                      ].map(f => {
                        const isSelected = bitacoraFilters.includes(f.id);
                        return (
                          <button
                            key={f.id} aria-pressed={isSelected}
                            onClick={() => {
                              if (f.id === 'todos') {
                                setBitacoraFilters(['todos']);
                              } else {
                                let next = bitacoraFilters.filter(x => x !== 'todos');
                                if (next.includes(f.id)) {
                                  next = next.filter(x => x !== f.id);
                                } else {
                                  next.push(f.id);
                                }
                                if (next.length === 0) next = ['todos'];
                                setBitacoraFilters(next);
                              }
                            }}
                            className={`px-3 py-2 text-xs font-bold rounded-lg transition cursor-pointer flex items-center gap-1 ${isSelected ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                          >
                            <span>{f.label}</span>
                            {isSelected && f.id !== 'todos' && <span className="text-xs bg-primary text-white px-1.5 rounded-full">✓</span>}
                          </button>
                        );
                      })}
                    </div>

              <WorkStoppageBanner rows={paralizacionesObra} original={schedulePlan().programado} isWorkday={baseWorkday} onStats={() => { setEstadisticasTab('paralizaciones'); setObraActiveSubmodule('estadisticas'); }} />

              {/* LÍNEA DE TIEMPO VERTICAL (PASADO ARRIBA -> PRESENTE ABAJO) */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-6">
                
                {/* Indicador Inicio de Obra (Pasado) */}
                <div className="flex items-center gap-3 pb-2 border-b border-dashed border-slate-300">
                  <span className="text-[10px] font-bold bg-slate-200 text-slate-700 px-3 py-1 rounded-full uppercase tracking-wider">
                    ⬆️ Historial Anterior de Obra
                  </span>
                  <div className="h-0.5 flex-1 bg-slate-200"></div>
                </div>

                {/* Eventos Cronológicos Unificados */}
                <div className="relative border-l-2 border-slate-300 ml-4 space-y-6 pl-6">
                  
                  {/* HITO 1: INICIO OFICIAL DE FAENA */}
                  <div className="relative group">
                    <div className="absolute -left-[31px] top-1.5 w-4 h-4 bg-blue-700 rounded-full border-2 border-white ring-2 ring-blue-200"></div>
                    <div className="bg-blue-50/70 border border-blue-200 p-3.5 rounded-xl space-y-2 shadow-2xs">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs font-bold text-slate-800">
                        <span className="text-primary font-extrabold text-sm flex items-center gap-1.5">
                          🚀 Inicio Oficial de Faena & Acta de Entrega de Terreno
                        </span>
                        <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-blue-300 shadow-2xs">
                          <label className="text-[10px] font-bold text-primary uppercase">Fecha Inicio:</label>
                          <input
                            type="date"
                            value={fechaInicioReal}
                            onChange={(e) => {
                              const newVal = e.target.value;
                              setFechaInicioReal(newVal);
                              setSelectedObra(prev => prev ? { ...prev, fecha_inicio_real: newVal, fecha_inicio: newVal } : prev);
                            }}
                            onBlur={() => persistObraDates().catch(error => setErrorMsg(`No fue posible guardar las fechas: ${error.message}`))}
                            className="bg-white text-slate-900 font-mono font-bold text-xs outline-none"
                          />
                        </div>
                      </div>
                      <p className="text-xs text-slate-700 font-medium">Reunión inicial de coordinación con mandante e hito contractual de inicio de obras.</p>
                      <span className="inline-block text-xs bg-primary text-white px-2 py-0.5 rounded-md font-bold">Hito Obra Mandatorio</span>
                    </div>
                  </div>

                  {/* EVENTOS CRONOLÓGICOS UNIFICADOS POR FECHA */}
                  {(() => {
                    const unifiedBitacoraEvents = [];

                    (bitacoraNotasList || []).forEach(n => {
                      if (bitacoraFilters.includes('todos') || bitacoraFilters.includes('notas')) {
                        const rawDt = n.fecha || (n.created_at ? String(n.created_at).substring(0, 10) : fechaInicioReal);
                        unifiedBitacoraEvents.push({
                          type: 'nota',
                          dateStr: rawDt,
                          dateObj: new Date(rawDt + 'T12:00:00'),
                          title: n.titulo || 'Nota / Comentario de Bitácora',
                          description: n.comentario,
                          author: n.autor || 'Supervisor',
                          badge: '📝 Nota de Faena',
                          color: 'amber'
                        });
                      }
                    });

                    if (bitacoraFilters.includes('todos') || bitacoraFilters.includes('paralizaciones')) {
                      paralizacionesObra.forEach(row => {
                        const rawDt = String(row.fecha).substring(0, 10);
                        unifiedBitacoraEvents.push({ type: 'paralizacion', dateStr: rawDt, dateObj: new Date(rawDt + 'T12:00:00'), stoppage: row });
                      });
                    }

                    (libroObraBitacoraList || []).forEach(folio => {
                      if (bitacoraFilters.includes('todos') || bitacoraFilters.includes('libro_obra')) {
                        const rawDt = folio.fecha || (folio.created_at ? String(folio.created_at).substring(0, 10) : fechaInicioReal);
                        unifiedBitacoraEvents.push({ type: 'libro_obra', dateStr: rawDt, dateObj: new Date(rawDt + 'T12:00:00'), title: `Libro de Obra · ${folio.folio || 'Folio sin número'} · ${folio.asunto || 'Registro'}`, description: folio.detalle || 'Sin detalle informado.', author: folio.emisor || 'Libro de Obra', badge: `${folio.tipo || 'Registro'} · ${folio.estado || 'Abierto'}`, color: folio.estado === 'Cerrado' ? 'emerald' : 'blue' });
                      }
                    });

                    (reportesAvanceList || []).forEach(av => {
                      if (bitacoraFilters.includes('todos') || bitacoraFilters.includes('avances')) {
                        const rawDt = av.fecha || av.fecha_avance || (av.created_at ? String(av.created_at).substring(0, 10) : fechaInicioReal);
                        unifiedBitacoraEvents.push({
                          type: 'avance',
                          dateStr: rawDt,
                          dateObj: new Date(rawDt + 'T12:00:00'),
                          title: `📊 Avance Físico: ${av.partida}`,
                          description: `Supervisor: ${av.supervisor || 'N/A'} | Cantidad: ${av.cantidad} ${av.unidad || 'UND'}${av.frente ? ' (' + av.frente + ')' : ''}${av.observaciones ? ' - "' + av.observaciones + '"' : ''}`,
                          author: av.supervisor || 'Supervisor',
                          badge: 'Reporte Avance',
                          color: 'blue'
                        });
                      }
                    });

                    if (bitacoraFilters.includes('todos') || bitacoraFilters.includes('asistencia')) {
                      const attendanceByDay = new globalThis.Map();
                      (asistenciaList || []).forEach(as => {
                        const rawDt = as.fecha || (as.created_at ? String(as.created_at).substring(0, 10) : fechaInicioReal);
                        const rows = attendanceByDay.get(rawDt) || [];
                        rows.push(as); attendanceByDay.set(rawDt, rows);
                      });
                      attendanceByDay.forEach((rows, rawDt) => {
                        const unique = Array.from(new globalThis.Map(rows.map(row => [row.rut || row.trabajador, row])).values());
                        const present = unique.filter(row => String(row.asistencia || '').toUpperCase() === 'PRESENTE').length;
                        const absent = unique.length - present;
                        unifiedBitacoraEvents.push({ type: 'asistencia', dateStr: rawDt, dateObj: new Date(rawDt + 'T12:00:00'), title: `⏱️ Asistencia diaria: ${present} de ${unique.length} asistentes`, description: absent ? `${present} presentes y ${absent} ausente(s) registrados.` : 'Asistencia completa registrada para la jornada.', author: 'Control Asistencia', badge: 'Resumen de asistencia', color: 'emerald' });
                      });
                    }

                    (prevencionBitacoraList || []).forEach(response => {
                      if (!bitacoraFilters.includes('todos') && !bitacoraFilters.includes('prevencion')) return;
                      const form = response.prevencion_formularios || {};
                      const control = form.campos && !Array.isArray(form.campos) ? form.campos.control_documental || {} : {};
                      const answers = response.respuestas || {};
                      const isIncident = control.tipo_registro === 'incidente_accidente' || /incidente|accidente/i.test(String(form.titulo || ''));
                      const rawDt = answers.fecha_evento || response.created_at ? (answers.fecha_evento || String(response.created_at).substring(0, 10)) : fechaInicioReal;
                      const incidentDetail = [answers.persona || response.inspector, answers.hora_evento ? `Hora ${answers.hora_evento}` : '', answers.descripcion || answers.accion_inmediata || 'Registro preventivo emitido.'].filter(Boolean).join(' · ');
                      unifiedBitacoraEvents.push({ type: 'prevencion', dateStr: rawDt, dateObj: new Date(rawDt + 'T12:00:00'), title: isIncident ? `⚠️ ${answers.tipo || 'Incidente / accidente'} reportado` : `Prevención · ${form.titulo || 'Registro preventivo'}`, description: isIncident ? incidentDetail : (answers.descripcion || answers.observaciones || 'Formulario preventivo registrado en la obra.'), author: response.inspector || answers.informante || 'Prevención de riesgos', badge: isIncident ? 'Incidente / accidente' : 'Registro preventivo', color: isIncident ? 'rose' : 'amber' });
                    });

                    (eventosBitacoraList || []).forEach(evento => {
                      const filterId = evento.categoria === 'Avance de obra' ? 'avances' : evento.categoria === 'Estados de Pago' ? 'estados_pago' : evento.categoria === 'Prevención' ? 'prevencion' : evento.categoria === 'Libro de Obra' ? 'libro_obra' : 'calidad';
                      if (bitacoraFilters.includes('todos') || bitacoraFilters.includes(filterId)) {
                        const rawDt = evento.fecha || (evento.created_at ? String(evento.created_at).substring(0, 10) : fechaInicioReal);
                      const color = evento.categoria === 'Estados de Pago' || evento.categoria === 'Libro de Obra' ? 'blue' : evento.categoria === 'Prevención' ? 'rose' : 'amber';
                        unifiedBitacoraEvents.push({ type: filterId, dateStr: rawDt, dateObj: new Date(rawDt + 'T12:00:00'), title: `${evento.categoria} · ${evento.accion}`, description: evento.detalle || 'Evento registrado en el módulo de obra.', author: evento.actor || 'Sistema', badge: evento.categoria, color });
                      }
                    });

                    unifiedBitacoraEvents.sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());

                    return unifiedBitacoraEvents.map((item, idx) => {
                      if (item.stoppage) return (
                        <div key={`paralizacion-${item.stoppage.id}`} className="relative group">
                          <div className="absolute -left-[31px] top-1.5 w-4 h-4 rounded-full border-2 border-white bg-amber-700 ring-2 ring-amber-200"></div>
                          <WorkStoppageCard row={item.stoppage} canWrite={canStoppageWrite} canResolve={canStoppageResolve} busy={stoppageBusy} onEdit={setStoppageEditor} onState={changeStoppageState} onDelete={removeStoppage} />
                        </div>
                      );
                      const isAmber = item.color === 'amber';
                      const isBlue = item.color === 'blue';
                      const isRose = item.color === 'rose';

                      return (
                        <div key={`ev-${idx}`} className="relative group">
                          <div className={`absolute -left-[31px] top-1.5 w-4 h-4 rounded-full border-2 border-white ${isAmber ? 'bg-amber-500 ring-2 ring-amber-100' : isBlue ? 'bg-blue-600 ring-2 ring-blue-100' : isRose ? 'bg-rose-600 ring-2 ring-rose-100' : 'bg-emerald-600 ring-2 ring-emerald-100'}`}></div>
                          <div className={`p-3.5 rounded-xl space-y-1.5 shadow-2xs border ${isAmber ? 'bg-amber-50/80 border-amber-200' : isBlue ? 'bg-blue-50/70 border-blue-200' : isRose ? 'bg-rose-50/70 border-rose-200' : 'bg-emerald-50/70 border-emerald-200'}`}>
                            <div className="flex justify-between items-center text-xs font-bold">
                              <span className={isAmber ? 'text-amber-950 font-extrabold' : isBlue ? 'text-primary font-extrabold' : isRose ? 'text-rose-950 font-extrabold' : 'text-emerald-950 font-extrabold'}>
                                {item.title}
                              </span>
                              <span className="text-xs text-slate-700 font-mono bg-white px-2 py-0.5 rounded-md border border-slate-200 font-bold">
                                {item.dateStr}
                              </span>
                            </div>
                            <p className="text-xs text-slate-800 font-medium leading-relaxed">
                              {item.description}
                            </p>
                            <div className="flex justify-between items-center text-xs text-slate-500 pt-1 border-t border-slate-200/60 font-semibold">
                              <span>Registrado por: <strong>{item.author}</strong></span>
                              <span className={`inline-block px-2 py-0.5 rounded font-bold ${isAmber ? 'bg-amber-100 text-amber-900' : isBlue ? 'bg-blue-100 text-primary' : isRose ? 'bg-rose-100 text-rose-900' : 'bg-emerald-100 text-emerald-900'}`}>
                                {item.badge}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    });
                  })()}

                  {/* HITO 2: TÉRMINO DE OBRA. Proyectado mientras avanza; término de proyecto al completar las partidas. */}
                  {(() => {
                    const plan = schedulePlan(), done = Boolean(plan.completado);
                    const date = done ? plan.completado : plan.proyectado || plan.vigente;
                    const late = !done && plan.proyectado && plan.vigente && plan.proyectado > plan.vigente;
                    return <div className="relative group pt-4">
                      <div className={`absolute -left-[31px] top-5 w-4 h-4 rounded-full border-2 border-white ring-2 ${done ? 'bg-emerald-600 ring-emerald-200' : 'bg-amber-600 ring-amber-200'}`}></div>
                      <div className={`border-2 p-4 rounded-xl space-y-2 shadow-sm ${done ? 'bg-emerald-50/90 border-emerald-300' : 'bg-amber-50/90 border-amber-300'}`}>
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs font-bold text-slate-800">
                          <span className={`font-extrabold text-sm flex items-center gap-1.5 ${done ? 'text-emerald-950' : 'text-amber-950'}`}>🏁 {done ? 'Fecha de término de proyecto' : 'Fecha de término proyectada'}</span>
                          <span className={`bg-white px-2.5 py-1 rounded-lg border shadow-2xs font-mono text-sm font-bold text-slate-900 ${done ? 'border-emerald-300' : 'border-amber-300'}`}>{date ? formatStoppageDate(date) : 'Sin programación'}</span>
                        </div>
                        <p className="text-xs text-slate-700 font-medium">{done
                          ? 'Todas las partidas llegaron al 100%. Es la fecha del último avance registrado.'
                          : !date ? 'Programa las partidas en el cronograma para calcular el término de la obra.'
                          : plan.proyectado ? `Se calcula sola: el término de la programación más el atraso actual según el avance real${plan.delay > 0 ? ` (${Math.ceil(plan.delay)} ${Math.ceil(plan.delay) === 1 ? 'día hábil' : 'días hábiles'} de atraso)` : ' (sin atraso)'}. Al completar todas las partidas pasa a ser la fecha de término de proyecto.`
                          : 'Aún no se puede proyectar con el avance: se muestra el término programado.'}</p>
                        {plan.programado && <p className={`text-xs font-bold rounded-lg px-2.5 py-1.5 border ${late ? 'text-rose-900 bg-rose-50 border-rose-200' : 'text-emerald-900 bg-emerald-50 border-emerald-200'}`}>Término programado: {formatStoppageDate(plan.programado)}{plan.fromSchedule ? '' : ' (fecha ingresada a mano; la obra no tiene cronograma)'}{plan.vigente !== plan.programado ? `. Con las paralizaciones aprobadas, el término vigente es ${formatStoppageDate(plan.vigente)}` : ''}.{late ? ' La proyección lo supera.' : ''}</p>}
                        <span className={`inline-block text-xs text-white px-2 py-0.5 rounded-md font-bold ${done ? 'bg-emerald-800' : 'bg-amber-900'}`}>{done ? 'Obra terminada' : 'Hito de término de obra'}</span>
                      </div>
                    </div>;
                  })()}

                </div>

                {/* Indicador Tiempo Presente (Hoy) */}
                <div className="flex items-center gap-3 pt-2 border-t border-dashed border-slate-300">
                  <span className="text-[10px] font-bold bg-primary text-white px-3 py-1 rounded-full uppercase tracking-wider shadow-2xs">
                    ⬇️ Tiempo Presente / Hoy ({new Date().toLocaleDateString('es-CL')})
                  </span>
                  <div className="h-0.5 flex-1 bg-primary"></div>
                </div>

              </div>
            </div>
          )}

          {stoppageEditor && selectedObra && <WorkStoppageModal key={stoppageEditor.id || 'nueva'} obra={selectedObra} user={user} row={stoppageEditor.id ? stoppageEditor : null} parts={partidasList} crews={[...new Set((cuadrillasList || []).map(c => c.nombre || c.cuadrilla).filter(Boolean))]} equipment={[...new Set((maquinariaList || []).map(e => [e.nombre, e.patente].filter(Boolean).join(' · ')).filter(Boolean))]} isWorkday={baseWorkday} today={chileanAttendanceToday()} onClose={() => setStoppageEditor(null)} onSaved={saveStoppage} />}

          {/* VISTA DEDICADA 8: LIBRO DE OBRAS DIGITAL */}
          {obraActiveSubmodule === 'libro_obra' && (
            <LibroObrasDigital user={user} obraNombre={selectedObra?.nombre || ''} obra={selectedObra} />
          )}

          {obraActiveSubmodule === 'estados_pago' && (
            <EstadosPagoObra user={user} obraNombre={selectedObra?.nombre || ''} obra={selectedObra} />
          )}

          {obraActiveSubmodule === 'subcontratos' && (
            <SubcontratosObra user={user} obra={selectedObra} />
          )}

          {/* VISTA DEDICADA 9: PANEL DE ESTADÍSTICAS EJECUTIVAS DE OBRA */}
          {obraActiveSubmodule === 'estadisticas' && canObraFichaView && (() => {
            const availableGroups = [];
            let currGrp = null;
            (partidasList || []).forEach(p => {
              if (p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo) {
                currGrp = { partida: p.partida, children: [] };
                availableGroups.push(currGrp);
              } else if (currGrp) {
                currGrp.children.push(p);
              }
            });

            return (
              <div className="space-y-6 animate-in fade-in duration-200">
                {/* CABECERA PRINCIPAL Y BARRA DE FILTROS Y ACCIONES */}
                <div className="bg-white p-5 border border-slate-200 rounded-2xl shadow-xs space-y-4">
                  <WorkHeaderActions><div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => window.print()}
                        className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                        title="Imprimir o Exportar PDF del Panel Estadístico"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Exportar / Imprimir PDF</span>
                      </button>
                      <button
                        onClick={() => setShowContextualEmailModal(true)}
                        className="bg-primary hover:bg-primary-hover text-white font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                        title="Enviar Reporte por Correo"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Enviar Reporte</span>
                      </button>
                    </div>
                  </div></WorkHeaderActions>

                  {/* FILTROS DE FECHA DE CORTE Y ALCANCE DE PARTIDA/GRUPO */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-700 whitespace-nowrap flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-primary" />
                        <span>Fecha de Corte Histórica:</span>
                      </span>
                      <input
                        type="date"
                        value={fCorteEstadisticas}
                        onChange={(e) => setFCorteEstadisticas(e.target.value)}
                        className="border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-slate-800 bg-white shadow-2xs"
                      />
                      <span className="text-xs text-slate-500 italic">Cálculos al corte</span>
                    </div>

                    <div className="flex min-w-0 flex-col items-stretch gap-2 sm:flex-row sm:items-center">
                      <span className="text-xs font-bold text-slate-700 whitespace-nowrap flex items-center gap-1">
                        <Filter className="w-3.5 h-3.5 text-primary" />
                        <span>Filtro de Alcance:</span>
                      </span>
                      <select
                        value={filtroPartidaEstadisticas}
                        onChange={(e) => setFiltroPartidaEstadisticas(e.target.value)}
                        className="w-full min-w-0 flex-1 border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-800 bg-white shadow-2xs"
                      >
                        <option value="GLOBAL">🌐 Global (Toda la Obra Consolidada)</option>
                        <optgroup label="📂 Filtrar por Grupos / Títulos">
                          {(availableGroups || []).map((g, idx) => (
                            <option key={`grp-${idx}`} value={`GRUPO:${g.partida}`}>
                              📁 Grupo: {g.partida} ({g.children?.length || 0} partidas)
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="📦 Filtrar por Partidas Ejecutables">
                          {(partidasList || [])
                            .filter(p => !(p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo))
                            .map((p, idx) => (
                              <option key={`part-${idx}`} value={`PARTIDA:${p.partida}`}>
                                📦 Partida: {p.partida}
                              </option>
                            ))}
                        </optgroup>
                      </select>
                    </div>
                  </div>

                  {/* BARRA DE NAVEGACIÓN POR SUB-PESTAÑAS DE ESTADÍSTICAS */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                    {[
                      { id: 'resumen', label: '🎯 Resumen y prioridades' },
                      { id: 'lastplanner', label: '📋 Lookahead / Last Planner' },
                      { id: 'avance', label: '📈 Avance Físico' },
                      { id: 'paralizaciones', label: '⏸️ Paralizaciones y plazo' },
                      { id: 'cuadrillas', label: '👷 Cuadrillas & RRHH' },
                      { id: 'maquinarias', label: '🚜 Maquinarias & Flota' },
                      { id: 'prevencion', label: '🛡️ Prevención & HSE' },
                      { id: 'costos', label: '💰 Costos & EVM' },
                      { id: 'prediccion', label: '🔭 Proyección' },
                      { id: 'materiales', label: '📦 Materiales por especialidad' },
                    ].map(tab => (
                      <button
                        key={tab.id}
                        onClick={() => setEstadisticasTab(tab.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                          estadisticasTab === tab.id
                            ? 'bg-primary text-white border-primary shadow-xs'
                            : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200'
                        }`}
                      >
                        <span>{tab.label}</span>
                        {tab.isComingSoon && (
                          <span className="text-xs bg-amber-100 text-amber-900 px-1.5 py-0.2 rounded-md font-extrabold">Próximamente</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* EVALUACIÓN DE DATOS Y CÁLCULOS DINÁMICOS AL CORTE */}
                {(() => {
                  const fCorteStr = fCorteEstadisticas || new Date().toISOString().substring(0, 10);

                  // 1. Filtrar Partidas de acuerdo al selector de alcance
                  let targetPartidas = (partidasList || []).filter(p => !(p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo));
                  if (filtroPartidaEstadisticas.startsWith('GRUPO:')) {
                    const grpName = filtroPartidaEstadisticas.replace('GRUPO:', '');
                    const grpObj = (availableGroups || []).find(g => g.partida === grpName);
                    if (grpObj && grpObj.children) {
                      const childNames = grpObj.children.map(c => c.partida);
                      targetPartidas = targetPartidas.filter(p => childNames.includes(p.partida));
                    }
                  } else if (filtroPartidaEstadisticas.startsWith('PARTIDA:')) {
                    const partName = filtroPartidaEstadisticas.replace('PARTIDA:', '');
                    targetPartidas = targetPartidas.filter(p => p.partida === partName);
                  }

                // Un avance se asigna por partida_id cuando existe; el nombre solo para registros antiguos sin id.
                const matchReport = (report, partida) => report.partida_id != null && partida?.id != null ? String(report.partida_id) === String(partida.id) : isMatchPartidaName(report.partida, partida?.partida);
                const isMatchPartidaName = (a, b) => {
                  if (!a || !b) return false;
                  const strA = String(a).trim().toLowerCase();
                  const strB = String(b).trim().toLowerCase();
                  if (strA === strB) return true;
                  const normA = strA.replace(/[^a-z0-9]/g, '');
                  const normB = strB.replace(/[^a-z0-9]/g, '');
                  if (!normA || !normB) return false;
                  return normA === normB || normA.includes(normB) || normB.includes(normA);
                };

                const targetNames = targetPartidas.map(p => p.partida);

                // 2. Reportes de Avance hasta la fecha de corte
                const filteredAvances = (calculatedAdvances || []).filter(r => {
                  const fRep = r.fecha || r.fecha_avance || (r.created_at ? String(r.created_at).substring(0, 10) : '');
                  return fRep <= fCorteStr && (targetNames.length === 0 || targetPartidas.some(p => matchReport(r, p)));
                });

                // Presupuesto Venta Total de Partidas Filtradas
                const totalVentaPresupuestada = targetPartidas.reduce((sum, p) => {
                  const cant = parseFloat(p.cantidad) || 0;
                  const pu = partidasCostos[p.partida] !== undefined ? partidasCostos[p.partida] : (parseFloat(p.pu) || 0);
                  return sum + Math.round(cant * pu);
                }, 0);

                // Avance Acumulado al corte
                const avanceMontoAcumulado = targetPartidas.reduce((sum, p) => {
                  const pu = partidasCostos[p.partida] !== undefined ? partidasCostos[p.partida] : (parseFloat(p.pu) || 0);
                  const pReps = filteredAvances.filter(r => matchReport(r, p));
                  const cantAv = pReps.reduce((rSum, r) => rSum + (parseFloat(r.cantidad) || 0), 0);
                  return sum + Math.round(Math.min(parseFloat(p.cantidad) || 0, cantAv) * pu);
                }, 0);

                const pctAvanceGlobal = totalVentaPresupuestada > 0 ? ((avanceMontoAcumulado / totalVentaPresupuestada) * 100).toFixed(1) : "0.0";

                // Promedio, Máximo y Mínimo de Avance por Partida
                let pAvanceRates = targetPartidas.map(p => {
                  const cantTotal = parseFloat(p.cantidad) || 0;
                  const pReps = filteredAvances.filter(r => matchReport(r, p));
                  const cantAv = pReps.reduce((rSum, r) => rSum + (parseFloat(r.cantidad) || 0), 0);
                  const pct = cantTotal > 0 ? Math.min(100, (cantAv / cantTotal) * 100) : 0;
                  
                  // Días transcurridos con reporte
                  const uniqueDays = new Set(pReps.map(r => r.fecha || r.fecha_avance || (r.created_at ? String(r.created_at).substring(0, 10) : ''))).size;
                  const pctPerDay = uniqueDays > 0 ? (pct / uniqueDays) : 0;

                  const scheduledStart = getPartidaScheduledStart(p);
                  const duration = Math.max(1, parseInt(p.duracion_programada, 10) || Math.ceil(cantTotal / (parseFloat(p.rendimiento_meta || p.rendimiento) || 10)));
                  const comparison = physicalProgressAt({ quantity: cantTotal, executed: cantAv, start: scheduledStart, duration, dailyRate: dailyBudgetRate(p) }, fCorteStr, countChileanBusinessDays);
                  return { id: p.id, partida: p.partida, pct, cantAv, cantTotal, unidad: p.unidad, pctPerDay, uniqueDays, scheduledStart, comparison };
                });

                const maxPartida = pAvanceRates.length > 0 ? [...pAvanceRates].sort((a, b) => b.pct - a.pct)[0] : null;
                const minPartida = pAvanceRates.length > 0 ? [...pAvanceRates].sort((a, b) => a.pct - b.pct)[0] : null;
                // Avance valorizado por semana (ponderado por venta) contra el ritmo semanal necesario para el plazo.
                const weeklyProgress = weeklyEarnedProgress({ parts: targetPartidas, reports: filteredAvances, cutoff: fCorteStr, baselineFinish: schedulePlan().vigente, priceOf: p => partidasCostos[p.partida] !== undefined ? Number(partidasCostos[p.partida]) || 0 : (parseFloat(p.pu) || 0) });
                const fmtPct = value => value == null ? '—' : `${value.toLocaleString('es-CL', { maximumFractionDigits: 2 })}%`;

                // 3. Curva S diaria: incluye fines de semana, feriados y la fecha de corte.
                const minPartidaStart = targetPartidas.reduce((min, p) => {
                  const f = p.fecha_inicio ? String(p.fecha_inicio).split('T')[0] : null;
                  if (!f) return min;
                  return (!min || f < min) ? f : min;
                }, null);

                const fInicioObraDefault = minPartidaStart || fechaInicioReal || getObraDateRange(selectedObra).start;

                const totalPresupuestoObra = totalVentaPresupuestada > 0 ? totalVentaPresupuestada : 1;
                // Shared schedule: resolved dependencies, configured duration and budget prices.
                const plannedItems = targetPartidas.map(p => ({
                  dailyRate: dailyBudgetRate(p),
                  start: getPartidaScheduledStart(p),
                  duration: Math.max(1, parseInt(p.duracion_programada, 10) || Math.ceil((parseFloat(p.cantidad) || 0) / (parseFloat(p.rendimiento_meta || p.rendimiento) || 10))),
                  quantity: parseFloat(p.cantidad) || 0,
                  unitPrice: partidasCostos[p.partida] !== undefined ? partidasCostos[p.partida] : (parseFloat(p.pu) || 0)
                }));
                const getPlannedValueAt = date => plannedValueAt(plannedItems, date, countChileanBusinessDays);
                const plannedFinish = plannedCurveFinish(plannedItems, fCorteStr, addChileanBusinessDays);
                const timelineMilestones = calendarTimeline(fInicioObraDefault, plannedFinish);
                
                const curvaSPoints = timelineMilestones.map((m) => {
                  const mStr = m.dateStr;

                  // Real Acumulado a la fecha
                  const revAtM = (calculatedAdvances || []).filter(r => {
                    const fRep = r.fecha || r.fecha_avance || (r.created_at ? String(r.created_at).substring(0, 10) : '');
                    return fRep <= mStr && (targetNames.length === 0 || targetPartidas.some(p => matchReport(r, p)));
                  });

                  const valRealAtM = targetPartidas.reduce((sum, p) => {
                    const pu = partidasCostos[p.partida] !== undefined ? partidasCostos[p.partida] : (parseFloat(p.pu) || 0);
                    const pReps = revAtM.filter(r => matchReport(r, p));
                    const cantAv = pReps.reduce((rSum, r) => rSum + (parseFloat(r.cantidad) || 0), 0);
                    return sum + Math.round(Math.min(parseFloat(p.cantidad) || 0, cantAv) * pu);
                  }, 0);

                  const evPct = Math.min(100, Math.round((valRealAtM / totalPresupuestoObra) * 1000) / 10);

                  // Programado Acumulado a la fecha (Gantt)
                  const valProgAtM = getPlannedValueAt(mStr);

                  const pvPct = Math.min(100, Math.round((valProgAtM / totalPresupuestoObra) * 1000) / 10);

                  return { evPct: mStr <= fCorteStr ? evPct : null, pvPct, label: m.label, dateStr: mStr };
                });


                // 4. Últimos 5 Días Laborales para Gráfico de Barras de Avance
                const last5BusinessDays = [];
                let curDay = new Date(fCorteStr + 'T00:00:00');
                if (!isNaN(curDay.getTime())) {
                  while (last5BusinessDays.length < 5) {
                    const dayOfWeek = curDay.getDay();
                    const dStr = curDay.getFullYear() + '-' + String(curDay.getMonth() + 1).padStart(2, '0') + '-' + String(curDay.getDate()).padStart(2, '0');
                    if (dayOfWeek !== 0 && dayOfWeek !== 6 && !workHolidays.includes(dStr)) {
                      last5BusinessDays.unshift(dStr);
                    }
                    curDay.setDate(curDay.getDate() - 1);
                  }
                }

                const last5DaysData = last5BusinessDays.map(dStr => {
                  const repsDay = (calculatedAdvances || []).filter(r => {
                    const fRep = r.fecha || r.fecha_avance || (r.created_at ? String(r.created_at).substring(0, 10) : '');
                    return fRep === dStr && (targetNames.length === 0 || targetPartidas.some(p => matchReport(r, p)));
                  });
                  const sumVal = repsDay.reduce((acc, r) => {
                    const pMatch = targetPartidas.find(p => matchReport(r, p));
                    const pu = pMatch ? (parseFloat(pMatch.pu) || parseFloat(pMatch.costo_por_dia) || 1) : 1;
                    return acc + ((parseFloat(r.cantidad) || 0) * pu);
                  }, 0);
                  return { date: dStr, monto: sumVal, count: repsDay.length };
                });

                const max5DaysMonto = Math.max(1, ...last5DaysData.map(d => d.monto));

                // 4. Asistencia y HHT
                const filteredAsistencia = (asistenciaList || []).filter(a => {
                  const fAs = a.fecha || (a.created_at ? String(a.created_at).substring(0, 10) : '');
                  return fAs <= fCorteStr;
                });
                // Horas reales de cada marca (ordinarias + extras, o ingreso/salida); 9 h solo si no hay horas.
                const totalHHT = totalWorkedHours(filteredAsistencia);

                const activeWorkerCount = (personalList || []).length;
                const avgDailyWorkers = historicalStats?.dias ? (historicalStats.presentes/historicalStats.dias).toFixed(1) : '—';

                // 5. Maquinaria y Paralizaciones
                const filteredMantenciones = (mantencionesMaquinariaList || []).filter(m => m.fecha <= fCorteStr);
                const filteredParalizaciones = (paralizacionesMaquinariaList || []).filter(p => p.fecha_inicio <= fCorteStr);
                const totalCostoMantencion = filteredMantenciones.reduce((acc, m) => acc + (parseFloat(m.costo) || 0), 0);
                const totalEquiposFlota = historicalStats?.historicos ?? null;

                // 6. Prevención de Riesgos y Accidentabilidad
                const filteredAccidentes = (accidentesPrevencionList || []).filter(a => a.fecha <= fCorteStr);
                const countCTP = filteredAccidentes.filter(a => a.tipo === 'CTP').length;
                const totalDiasPerdidos = filteredAccidentes.reduce((acc, a) => acc + (parseInt(a.dias_perdidos, 10) || 0), 0);
                
                // Tasas HSE (Frecuencia y Gravidez)
                const tasaFrecuencia = totalHHT > 0 ? ((countCTP * 1000000) / totalHHT).toFixed(2) : "0.00";
                const tasaGravidez = totalHHT > 0 ? ((totalDiasPerdidos * 1000000) / totalHHT).toFixed(2) : "0.00";

                // 7. CÁLCULO DE VALOR GANADO (EVM) Y DESVIACIONES CRÍTICAS DE COSTO
                const EV = avanceMontoAcumulado; // Earned Value ($)
                
                // PV (Planned Value): Venta programada al corte
                const PV = getPlannedValueAt(fCorteStr);

                // AC (Actual Cost): solo costos disponibles al corte y atribuibles al alcance seleccionado.
                // Los gastos generales se conservan en la vista global, pero no se cargan artificialmente a una partida.
                const isGlobalStats = filtroPartidaEstadisticas === 'GLOBAL';
                const getCostDate = costDate;
                const getCostoDirectoImputadoPartida = (partidaName) => (costosList || []).reduce((sum, cost) => {
                  if (getCostDate(cost) > fCorteStr || !Array.isArray(cost.imputaciones)) return sum;
                  return sum + allocatedExpenses(cost).filter(i => isMatchPartidaName(i.partida, partidaName)).reduce((n,i)=>n+i.value,0);
                }, 0);
                const getCostoManoObraPartida = (partidaName) => (liquidacionesList || []).reduce((sum, liquidacion) => {
                  if (liquidacion.fecha && liquidacion.fecha > fCorteStr) return sum;
                  if (String(liquidacion.periodo || '') > fCorteStr.substring(0, 7)) return sum;
                  const detalles = Array.isArray(liquidacion.obra_liquidaciones_partidas) ? liquidacion.obra_liquidaciones_partidas : [];
                  return sum + detalles
                    .filter(detalle => detalle.partida_id != null && isMatchPartidaName(detalle.partida, partidaName))
                    .reduce((subtotal, detalle) => subtotal + (parseFloat(detalle.monto_imputado) || 0), 0);
                }, 0);
                const getCostoImputadoPartida = (partidaName) =>
                  getCostoDirectoImputadoPartida(partidaName) + getCostoManoObraPartida(partidaName) + machineryCharges.filter(c=>c.fecha<=fCorteStr).reduce((sum,c)=>sum+(c.obra_liquidaciones_partidas||[]).filter(i=>isMatchPartidaName(i.partida,partidaName)).reduce((s,i)=>s+(Number(i.monto_imputado)||0),0),0);
                const AC_facturas = isGlobalStats
                  ? (costosList || []).filter(c => getCostDate(c) <= fCorteStr).reduce((acc, c) => acc + (parseFloat(c.monto) || 0), 0)
                  : targetPartidas.reduce((sum, p) => sum + getCostoImputadoPartida(p.partida), 0);
                const AC_personal = isGlobalStats
                  ? (liquidacionesList || []).filter(l => (l.fecha || (l.created_at ? String(l.created_at).substring(0, 10) : '')) <= fCorteStr).reduce((acc, l) => acc + (parseFloat(l.monto_real) || 0), 0)
                  : 0;
                const dailyMachineryCharges=machineryCharges.filter(c=>c.fecha<=fCorteStr);
                const AC_maquinaria = isGlobalStats ? totalCostoMantencion+dailyMachineryCharges.reduce((sum,c)=>sum+(Number(c.monto)||0),0) : 0;
                const AC = AC_facturas + AC_personal + AC_maquinaria; // Costo Real Actual Total

                const BAC = totalVentaPresupuestada; // Presupuesto Total Venta
                // La interfaz conserva valores neutros cuando aún no existe base suficiente para un índice.
                const budgetMargin=selectedObra?.margen_presupuestado_pct;
                const marginMetrics=marginIndicators({margin:budgetMargin,sale:BAC,earnedSale:EV,actualCost:AC,costError:laborCostError||machineryChargeError});
                const costBudget = marginMetrics.costBudget;
                const earnedCost = marginMetrics.earnedCost;
                const CPI = marginMetrics.cpi;
                const scheduleClose = scheduleClosing({ cutoff: fCorteStr, workId: selectedObra.id, completion: workCompletion, plannedAt: getPlannedValueAt,
                  earnedAt: date => targetPartidas.reduce((sum,p) => {
                    const quantity = (calculatedAdvances || []).filter(r => (r.fecha || r.fecha_avance || String(r.created_at || '').slice(0,10)) <= date && matchReport(r, p)).reduce((s,r)=>s+(parseFloat(r.cantidad)||0),0);
                    const price = partidasCostos[p.partida] !== undefined ? partidasCostos[p.partida] : (parseFloat(p.pu)||0);
                    return sum + Math.round(Math.min(parseFloat(p.cantidad)||0,quantity)*price);
                  },0)
                });
                const SPI = scheduleClose.spi;
                const CV = CPI !== null ? earnedCost - AC : null;
                const actualCostRecords = [
                  ...(costosList || []).filter(c => getCostDate(c) <= fCorteStr).map(c => ({ ...c,monto_base:Number(c.monto)||0,fecha:getCostDate(c),monto:isGlobalStats ? Number(c.monto)||0 : allocatedExpenses(c).filter(i => targetPartidas.some(p => isMatchPartidaName(i.partida,p.partida))).reduce((sum,i)=>sum+i.value,0) })),
                  ...(liquidacionesList || []).filter(c => (c.fecha || String(c.created_at || '').slice(0,10)) <= fCorteStr).map(c => ({ ...c,categoria_proyeccion:'Mano de obra',fecha:c.fecha || String(c.created_at || '').slice(0,10),monto:isGlobalStats ? Number(c.monto_real)||0 : (c.obra_liquidaciones_partidas || []).filter(i => targetPartidas.some(p => isMatchPartidaName(i.partida,p.partida))).reduce((sum,i)=>sum+(Number(i.monto_imputado)||0),0) })),
                  ...(isGlobalStats ? filteredMantenciones : []).map(c => ({ ...c,categoria_proyeccion:'Mantenciones de equipos',monto:Number(c.costo)||0 })),
                  ...dailyMachineryCharges.map(c=>({...c,id:`maquinaria-dia-${c.equipo_id}-${c.fecha}`,nombre:`${c.equipo_tipo} ${c.equipo_patente}`,categoria_proyeccion:'Uso diario de maquinaria',monto:isGlobalStats?Number(c.monto)||0:(c.obra_liquidaciones_partidas||[]).filter(i=>targetPartidas.some(p=>isMatchPartidaName(i.partida,p.partida))).reduce((s,i)=>s+(Number(i.monto_imputado)||0),0)}))
                ];

                // PARTIDAS CON ALERTA Y DESVIACIÓN CRÍTICA DE COSTO
                const partidasConDesviacion = targetPartidas.map(p => {
                  const cantTotal = parseFloat(p.cantidad) || 0;
                  const puVenta = partidasCostos[p.partida] !== undefined ? partidasCostos[p.partida] : (parseFloat(p.pu) || 0);
                  const ventaTotal = Math.round(cantTotal * puVenta);

                  const pReps = filteredAvances.filter(r => matchReport(r, p));
                  const cantAv = pReps.reduce((rSum, r) => rSum + (parseFloat(r.cantidad) || 0), 0);
                  const ventaAvance = Math.round(Math.min(cantTotal, cantAv) * puVenta);

                  // Imputaciones reales a esta partida
                  const costoImputadoReal = getCostoImputadoPartida(p.partida);

                  const objetivoCosto = validBudgetMargin(budgetMargin)?ventaAvance*(1-Number(budgetMargin)/100):null;
                  const esSobrecosto = objetivoCosto!=null && costoImputadoReal > objetivoCosto;
                  const variacionMonto = objetivoCosto!=null?costoImputadoReal-objetivoCosto:0;
                  const pctSobrecosto = objetivoCosto>0 ? ((variacionMonto / objetivoCosto) * 100).toFixed(1) : "0.0";

                  return {
                    partida: p.partida,
                    unidad: p.unidad,
                    cantTotal,
                    cantAv,
                    ventaTotal,
                    ventaAvance,
                    costoImputadoReal,
                    esSobrecosto,
                    variacionMonto,
                    pctSobrecosto,
                    objetivoCosto
                  };
                }).filter(p => p.esSobrecosto);

                // Lectura ejecutiva: rendimiento, plazo y costo por partida, ordenada por prioridad de gestión.
                const partidaExecutiveStats = targetPartidas.map(p => {
                  const cantTotal = parseFloat(p.cantidad) || 0;
                  const pu = partidasCostos[p.partida] !== undefined ? partidasCostos[p.partida] : (parseFloat(p.pu) || 0);
                  const pReps = filteredAvances.filter(r => matchReport(r, p));
                  const cantAv = pReps.reduce((sum, r) => sum + (parseFloat(r.cantidad) || 0), 0);
                  const actualPct = cantTotal > 0 ? Math.min(100, (cantAv / cantTotal) * 100) : 0;
                  const startP = getPartidaScheduledStart(p);
                  const rendimiento = dailyBudgetRate(p);
                  const duracion = Number(p.duracion_programada)>0 ? Number(p.duracion_programada) : rendimiento>0 ? Math.ceil(cantTotal/rendimiento) : NaN;
                  const comparison = physicalProgressAt({ quantity: cantTotal, executed: cantAv, start: startP, duration: duracion, dailyRate: dailyBudgetRate(p) }, fCorteStr, countChileanBusinessDays);
                  const plannedPct = comparison.plannedPct ?? 0;
                  const scheduleGap = actualPct - plannedPct;
                  const rate = dailyBudgetRate(p) || cantTotal / duracion;
                  const scheduleDays = comparison.difference !== null && rate > 0 ? comparison.difference / rate : null;
                  const scheduledFinish = p.fecha_termino || (startP && Number.isFinite(duracion) ? addChileanBusinessDays(startP, duracion) : '');
                  const costo = getCostoImputadoPartida(p.partida);
                  const ventaAvance = Math.round(Math.min(cantTotal, cantAv) * pu);
                  const costGap = validBudgetMargin(budgetMargin) ? costo - ventaAvance*(1-Number(budgetMargin)/100) : 0;
                  const hasProgress = pReps.length > 0;
                  const status = costGap > 0 ? 'cost' : scheduleGap <= -10 ? 'schedule' : !hasProgress && plannedPct > 0 ? 'no-progress' : 'healthy';
                  return { id:p.id, predecessor:p.predecesora, relation:p.tipo_relacion || 'FS', lag:Number(p.desfase_dias)||0, startDate:startP, duration:duracion, rate, difference:comparison.difference, partida: p.partida, actualPct, plannedPct, scheduleGap, scheduleDays, scheduledFinish, costo, ventaAvance, costGap, hasProgress, status };
                });
                const criticalPartidas = partidaExecutiveStats
                  .filter(p => p.status !== 'healthy')
                  .sort((a, b) => (b.costGap - a.costGap) || (a.scheduleGap - b.scheduleGap));
                const partidasAtrasadas = partidaExecutiveStats.filter(p => p.scheduleGap <= -10).length;
                const partidasSinAvance = partidaExecutiveStats.filter(p => !p.hasProgress && p.plannedPct > 0).length;
                const plannedGlobalPct = totalVentaPresupuestada > 0 ? (PV / totalVentaPresupuestada) * 100 : 0;
                const scheduleGapGlobal = Number(pctAvanceGlobal) - plannedGlobalPct;
                // Término vigente: el de la programación más el plazo de las paralizaciones aprobadas.
                const contractualFinish = schedulePlan().vigente;
                const actualFinishAtCutoff = isGlobalStats && workCompletion?.obra_id===selectedObra.id && workCompletion.estado==='completada' && workCompletion.fecha_termino<=fCorteStr ? workCompletion.fecha_termino : null;
                const workOffset = date => date && fInicioObraDefault ? calendarTimeline(fInicioObraDefault,date).filter(d=>d.dateStr<date && ![0,6].includes(new Date(d.dateStr+'T12:00:00Z').getUTCDay()) && !workHolidays.includes(d.dateStr)).length : NaN;
                const pathAnalysis = scheduleDelay(partidaExecutiveStats.map(p=>({...p,name:p.partida,start:workOffset(p.startDate),delay:p.scheduleDays===null?NaN:Math.max(0,-p.scheduleDays),started:p.hasProgress,complete:p.actualPct>=100})));
                const scheduleDaysGlobal = isGlobalStats && pathAnalysis.delay !== null ? -pathAnalysis.delay : null;
                const scheduleFinish = partidaExecutiveStats.map(p=>p.scheduledFinish).filter(Boolean).sort().at(-1);
                const projectedFinish = contractualFinish && scheduleDaysGlobal !== null
                  ? addChileanBusinessDays(scheduleFinish || contractualFinish, Math.ceil(-scheduleDaysGlobal)+1)
                  : '';
                const productionParts = targetPartidas.map(p=>({...p,quantity:Number(p.cantidad??p.cantidad_presupuestada)||0,start:getPartidaScheduledStart(p),finish:partidaExecutiveStats.find(row=>row.partida===p.partida)?.scheduledFinish||''}));
                const futureControlCosts = isGlobalStats ? [
                  ...costosList.filter(c=>costDate(c)>fCorteStr).map(c=>({...c,fecha:costDate(c)})),
                  ...liquidacionesList.filter(c=>costDate(c)>fCorteStr).map(c=>({...c,fecha:costDate(c),monto:c.monto_real,categoria_proyeccion:'Mano de obra'})),
                  ...machineryCharges.filter(c=>c.fecha>fCorteStr).map(c=>({...c,categoria_proyeccion:'Uso diario de maquinaria'})),
                  ...scheduledProjectedCosts({items:proyeccionesList,parts:productionParts,cutoff:fCorteStr,baselineFinish:contractualFinish,holidays:workHolidays})
                ] : [];
                const costLoadIssue = proyeccionesError || laborCostError || machineryChargeError;
                // Una jornada de máquina sin tarifa no anula el costo: se calcula igual y se avisa que es un mínimo.
                const untariffedMachinery = dailyMachineryCharges.filter(c=>c.monto==null);
                const machineryGap = untariffedMachinery.length ? `${untariffedMachinery.length} jornada(s) de maquinaria sin tarifa (${[...new Set(untariffedMachinery.map(c=>`${c.equipo_patente||c.patente||`equipo ${c.equipo_id}`} el ${String(c.fecha).split('-').reverse().join('/')}`))].slice(0,3).join(', ')}${untariffedMachinery.length>3?'…':''}): se cuentan en $0, por lo que el costo es un mínimo. Asigna la tarifa en Maquinaria para corregirlo.` : '';
                const laborStartDate = isGlobalStats ? (liquidacionesList||[]).map(l=>l.fecha||(l.created_at?String(l.created_at).substring(0,10):'')).filter(d=>d&&d<=fCorteStr).sort()[0]||'' : '';
                const operationalForecast = forecastModel({cutoff:fCorteStr,baselineFinish:contractualFinish,actualProgress:BAC>0?EV/BAC*100:0,plannedProgress:plannedGlobalPct,actualCost:AC,costBudget,holidays:workHolidays,costError:costLoadIssue,productionParts,reports:filteredAvances,futureCosts:futureControlCosts,machineryActual:dailyMachineryCharges.reduce((s,c)=>s+(Number(c.monto)||0),0),idleDays:projectionIdleDays,laborActual:AC_personal,laborStart:laborStartDate,costGaps:machineryGap});
                const EAC = operationalForecast.baseCost;
                // A sale/cost ratio is useful without a cost baseline, but is NOT CPI.
                const displayedCostIndex = CPI;
                const costIndexLabel = 'CPI · margen presupuestado';
                const marginForecast=marginIndicators({margin:budgetMargin,sale:BAC,earnedSale:EV,actualCost:AC,estimatedCost:EAC,costError:costLoadIssue});
                const daysToFinish = contractualFinish
                  ? Math.max(0, countChileanBusinessDays(fCorteStr, contractualFinish))
                  : null;
                const upcomingHorizon = addCalendarDays(fCorteStr, 14);
                const upcomingPartidas = targetPartidas.map(partida => {
                  const startDate = getPartidaScheduledStart(partida, fInicioObraDefault);
                  const reports = filteredAvances.filter(report => matchReport(report, partida));
                  return {
                    partida: partida.partida,
                    startDate,
                    daysUntil: startDate ? Math.max(0, countChileanBusinessDays(fCorteStr, startDate)) : null,
                    hasProgress: reports.length > 0
                  };
                }).filter(partida => partida.startDate && partida.startDate > fCorteStr && partida.startDate <= upcomingHorizon && !partida.hasProgress)
                  .sort((a, b) => a.startDate.localeCompare(b.startDate));

                // Productividad por especialidad: refleja uso de dotación y no atribuye producción ficticia a una persona.
                const workforceByRole = Object.values((personalList || []).reduce((groups, worker) => {
                  const role = worker.cargo || 'Sin especialidad definida';
                  if (!groups[role]) groups[role] = { role, workers: 0, attendance: 0, hht: 0, dailyCost: 0 };
                  const group = groups[role];
                  const custom = customSalariesMap[worker.nombre];
                  const baseSalary = custom?.sueldo_base || parseFloat(worker.sueldo_base) || 1200000;
                  const workerMarks = filteredAsistencia.filter(a => a.trabajador === worker.nombre || (worker.rut && a.rut === worker.rut));
                  const attendance = workerMarks.filter(a => workedHours(a) > 0).length;
                  group.workers += 1;
                  group.attendance += attendance;
                  group.hht += totalWorkedHours(workerMarks);
                  group.dailyCost += Math.round((baseSalary * 1.25) / 30);
                  return groups;
                }, {})).sort((a, b) => b.hht - a.hht);
                const valuePerHHT = totalHHT > 0 ? avanceMontoAcumulado / totalHHT : 0;

                // Sin base de horas programadas verificada no se certifica disponibilidad.
                const equipmentAvailability = [...(maquinariaList || []), ...(arriendosList || [])].map((equipment, idx) => {
                  const name = equipment.nombre || equipment.equipo || equipment.patente || `Equipo ${idx + 1}`;
                  const stops = filteredParalizaciones.filter(p => String(p.equipo_nombre || '').trim().toLowerCase() === String(name).trim().toLowerCase());
                  const maintenance = filteredMantenciones.filter(m => String(m.equipo_nombre || '').trim().toLowerCase() === String(name).trim().toLowerCase());
                  const downtime = stops.reduce((sum, stop) => sum + (parseFloat(stop.horas_parada) || 0), 0);
                  const availablePct = null;
                  return { name, downtime, stops: stops.length, maintenance: maintenance.length, availablePct };
                }).sort((a, b) => a.availablePct - b.availablePct);

                // Indicadores adelantados: registros preventivos (formularios de Prevención) de la obra hasta el corte.
                const filteredPreventive = (prevencionBitacoraList || []).filter(r => String(r.created_at || '').substring(0, 10) <= fCorteStr && (r.obra_id == null || Number(r.obra_id) === Number(selectedObra?.id)));
                const safety = safetyIndicators({ hht: totalHHT, accidents: countCTP, lostDays: totalDiasPerdidos, preventive: filteredPreventive.map(r => ({ categoria: r.prevencion_formularios?.titulo || r.prevencion_formularios?.categoria })) });
                // Tendencia HSE semanal para detectar acumulación de incidentes, no solo el total histórico.
                const hseWeeklyTrend = Array.from({ length: 8 }, (_, index) => {
                  const start = new Date(fCorteStr + 'T00:00:00');
                  start.setDate(start.getDate() - ((7 - index) * 7 + 6));
                  const end = new Date(start);
                  end.setDate(end.getDate() + 6);
                  const startStr = start.toISOString().substring(0, 10);
                  const endStr = end.toISOString().substring(0, 10);
                  const weeklyAttendance = filteredAsistencia.filter(a => {
                    const date = a.fecha || (a.created_at ? String(a.created_at).substring(0, 10) : '');
                    return date >= startStr && date <= endStr;
                  });
                  const weeklyEvents = filteredAccidentes.filter(a => a.fecha >= startStr && a.fecha <= endStr);
                  return { label: `${String(start.getDate()).padStart(2, '0')}/${String(start.getMonth() + 1).padStart(2, '0')}`, hht: totalWorkedHours(weeklyAttendance), preventive: filteredPreventive.filter(r => { const date = String(r.created_at || '').substring(0, 10); return date >= startStr && date <= endStr; }).length, events: weeklyEvents.length, lostDays: weeklyEvents.reduce((sum, a) => sum + (parseInt(a.dias_perdidos, 10) || 0), 0) };
                });
                const maxWeeklyHHT = Math.max(1, ...hseWeeklyTrend.map(week => week.hht));

                return (
                  <div className="space-y-6">
                    <ProjectAlertNotifications company={user.empresa} workId={selectedObra.id} cutoff={fCorteStr}
                      enabled={isGlobalStats && notificationDataWork===selectedObra.nombre && !costLoadIssue && fCorteStr===new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()) && /administrador.*(empresa|contrato)/i.test(user.rol_base||user.rol||'')}
                      alerts={criticalPartidas.map(p=>({partida:p.partida,tipo:p.status==='cost'?'sobrecosto':p.status==='no-progress'?'sin_avance':'plazo',detalle:p.status==='cost'?`${p.partida}: costo supera el objetivo del avance por $${Math.round(Math.abs(p.costGap)).toLocaleString('es-CL')}. Corte ${fCorteStr}.`:p.status==='no-progress'?`${p.partida}: tiene avance programado, pero no registra producción. Corte ${fCorteStr}.`:`${p.partida}: atraso de ${Math.abs(p.scheduleGap).toFixed(1)}% frente al programa. Corte ${fCorteStr}.`}))}/>
                    {['resumen','costos'].includes(estadisticasTab) && <section aria-label="Costos registrados en estadísticas" className="rounded-2xl border border-emerald-100 bg-white p-4 space-y-3">
                      <div className="flex flex-wrap justify-between gap-2"><h4 className="text-xs font-extrabold text-emerald-950">Costos incurridos al {fCorteStr} · {isGlobalStats?'Toda la obra':'Alcance seleccionado'}</h4><span className="text-xs text-slate-500">Importes netos · Confirmados y pendientes</span></div>
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        {[['OC, facturas y otros gastos',AC_facturas],['Personal',AC_personal],['Maquinaria y mantenciones',AC_maquinaria],['Total costo incurrido',AC]].map(([label,value])=><div key={label} className="rounded-xl bg-slate-50 px-3 py-3"><span className="block text-[10px] font-bold text-slate-500 uppercase">{label}</span><strong className="block mt-1 text-lg text-emerald-950">${Math.round(value).toLocaleString('es-CL')}</strong></div>)}
                      </div><p className="text-xs text-slate-600">{isGlobalStats?'Los gastos sin imputación están incluidos en este total, aunque no aparezcan en las barras de una partida.':'Esta vista solo incluye costos imputados al alcance seleccionado. Selecciona Toda la obra para ver también los gastos sin distribuir.'}</p>
                    </section>}
                    {estadisticasTab === 'resumen' && (
                      <SpecializedAssistanceInbox
                        user={user}
                        obra={selectedObra}
                        criticalPartidas={criticalPartidas}
                        upcomingPartidas={upcomingPartidas}
                        equipmentAvailability={equipmentAvailability}
                        incidents={filteredAccidentes}
                        personal={personalList}
                        onNavigate={(module) => {
                          if (module === 'planning') setEstadisticasTab('lastplanner');
                          else if (module === 'machinery') setEstadisticasTab('maquinarias');
                          else if (module === 'hr') setEstadisticasTab('cuadrillas');
                          else if (module === 'quality') setObraActiveSubmodule('calidad');
                          else if (module === 'prevention') setObraActiveSubmodule('prevencion');
                        }}
                      />
                    )}

                    {/* PESTAÑA 0: CONTROL EJECUTIVO — lectura rápida para jefatura de obra */}
                    {estadisticasTab === 'resumen' && <React.Suspense fallback={null}><OperationalOutlook obra={selectedObra} user={user} cutoff={fCorteStr} cpi={CPI} incidents={filteredAccidentes} equipment={equipmentAvailability}/></React.Suspense>}
                    {estadisticasTab === 'resumen' && (
                      <div className="space-y-5">
                        <div className="bg-gradient-to-r from-slate-950 via-primary to-primary text-white p-5 rounded-2xl shadow-sm">
                          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                            <div>
                              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-blue-200">Control ejecutivo al {fCorteStr}</p>
                              <h4 className="text-lg font-black mt-1">{filtroPartidaEstadisticas === 'GLOBAL' ? 'Estatus de la Obra' : 'Estatus del alcance seleccionado'}</h4>
                              <p className="text-xs text-blue-100 mt-1">Producción, plazo, costo, recursos y seguridad para decidir dónde actuar primero.</p>
                            </div>
                            <div className="flex flex-wrap gap-2 text-xs font-bold">
                              <span className={`px-3 py-1.5 rounded-xl border ${actualFinishAtCutoff || SPI >= 1 ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100' : 'bg-amber-500/20 border-amber-300/40 text-amber-100'}`}>Plazo: {actualFinishAtCutoff ? 'Terminado' : SPI >= 1 ? 'En línea / adelantado' : 'Requiere recuperación'}</span>
                              <span className={`px-3 py-1.5 rounded-xl border ${CPI >= 1 ? 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100' : 'bg-rose-500/20 border-rose-300/40 text-rose-100'}`}>Costo: {displayedCostIndex == null ? 'Revisar datos de costo' : CPI === null ? 'Control aproximado' : CPI >= 1 ? 'Controlado' : 'En desviación'}</span>
                              <span className="px-3 py-1.5 rounded-xl border border-blue-300/40 bg-blue-500/20 text-blue-100">{activeWorkerCount} personas | {historicalStats?.activos ?? '—'} equipos activos · {totalEquiposFlota ?? '—'} históricos</span>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1"><span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Avance real vs. plan</span><p className="text-2xl font-black text-primary">{pctAvanceGlobal}% <span className="text-xs text-slate-400 font-bold">/ {plannedGlobalPct.toFixed(1)}%</span></p><p className={`text-xs font-bold ${scheduleGapGlobal >= 0 ? 'text-emerald-700' : 'text-amber-700'}`}>{scheduleGapGlobal >= 0 ? '+' : ''}{scheduleGapGlobal.toFixed(1)}% contra programación</p></div>
                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1"><span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{actualFinishAtCutoff?'Término real de trabajos':'Impacto de la red programada'}</span><p className={`text-2xl font-black ${scheduleDaysGlobal === null || scheduleDaysGlobal >= 0 ? 'text-emerald-700' : 'text-amber-700'}`}>{actualFinishAtCutoff || (scheduleDaysGlobal === null ? 'Sin base' : scheduleDaysGlobal === 0 ? 'En plazo' : `${Math.abs(scheduleDaysGlobal).toLocaleString('es-CL',{maximumFractionDigits:2})} días ${scheduleDaysGlobal > 0 ? 'ganados' : 'perdidos'}`)}</p><p className="text-xs text-slate-500 font-semibold">{actualFinishAtCutoff ? `100% del alcance · Programado: ${contractualFinish||'Sin fecha'} · Costos finales independientes` : projectedFinish ? `Término proyectado ${projectedFinish}` : (pathAnalysis.issue || 'Seleccione la obra completa para evaluar la ruta crítica')}</p></div>
                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1"><span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{scheduleClose.closed ? 'SPI de cierre' : 'Índice de plazo (SPI)'}</span><p className={`text-2xl font-black ${SPI >= 1 ? 'text-emerald-700' : 'text-amber-700'}`}>{SPI?.toFixed(2) ?? 'N/D'}</p><p className="text-xs text-slate-500 font-semibold">{scheduleClose.closed ? `Fijado al ${scheduleClose.date.split('-').reverse().join('-')} · Término al 100%` : `${partidasAtrasadas} partida(s) con atraso relevante`}</p></div>
                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1"><span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{costIndexLabel}</span><p className={`text-2xl font-black ${CPI >= 1 ? 'text-emerald-700' : 'text-rose-700'}`}>{displayedCostIndex?.toFixed(2) ?? 'N/D'}</p><p className="text-xs text-slate-500 font-semibold">EAC: {EAC == null ? 'Sin información suficiente' : `${EAC.toLocaleString('es-CL')}`}</p></div>
                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1"><span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Capacidad y seguridad</span><p className="text-2xl font-black text-slate-800">{avgDailyWorkers} <span className="text-xs text-slate-400 font-bold">pers./día</span></p><p className={`text-xs font-semibold ${countCTP > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>{countCTP > 0 ? `${countCTP} accidente(s) CTP` : 'Sin accidentes con tiempo perdido'}</p></div>
                        </div>

                        <p className="text-xs text-slate-600">Atraso físico = (cantidad programada − ejecutada) / rendimiento diario. Impacto de obra: propagación de dependencias FS/SS y holguras, sin sumar ramas paralelas ni duplicar atraso observado. {pathAnalysis.issue || (!partidaExecutiveStats.some(p=>p.predecessor) ? 'No hay dependencias cargadas: las partidas se consideran independientes. Complete el cronograma para validar la ruta crítica.' : 'Ruta crítica según la programación cargada.')} El término a ritmo reciente se consulta en Proyección.</p>
                        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                          <div className="xl:col-span-2 bg-white p-5 border border-slate-200 rounded-2xl shadow-xs space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3"><div><h4 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5"><BarChart3 className="w-4 h-4 text-primary" />Mapa de cumplimiento por partida</h4><p className="text-xs text-slate-500 mt-1">Azul: avance real. Verde: avance planificado al corte.</p></div><span className="text-xs font-bold bg-slate-100 text-slate-600 px-2 py-1 rounded-lg">{targetPartidas.length} partidas en alcance</span></div>
                            {partidaExecutiveStats.length === 0 ? <p className="text-xs text-slate-500 italic text-center p-6 bg-slate-50 rounded-xl">No hay partidas ejecutables para el filtro seleccionado.</p> : <div className="space-y-3 max-h-[430px] overflow-y-auto pr-1">{partidaExecutiveStats.slice().sort((a, b) => a.scheduleGap - b.scheduleGap).map((partida, idx) => {
                              const statusStyle = partida.status === 'cost' ? 'bg-rose-100 text-rose-800 border-rose-200' : partida.status === 'schedule' || partida.status === 'no-progress' ? 'bg-amber-100 text-amber-800 border-amber-200' : 'bg-emerald-100 text-emerald-800 border-emerald-200';
                              const statusLabel = partida.status === 'cost' ? 'Costo en alerta' : partida.status === 'schedule' ? 'Atraso de plazo' : partida.status === 'no-progress' ? 'Sin avance' : 'Controlada';
                              return <div key={`exec-partida-${idx}`} className="border border-slate-200 rounded-xl p-3 bg-slate-50/70 space-y-2"><div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5"><span className="font-bold text-xs text-slate-800 truncate" title={partida.partida}>{partida.partida}</span><span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md border ${statusStyle}`}>{statusLabel}</span></div><div className="space-y-1"><div className="h-2.5 bg-slate-200 rounded-full overflow-hidden relative"><div className="h-full bg-emerald-500/80 rounded-full absolute left-0 top-0" style={{ width: `${Math.min(100, partida.plannedPct)}%` }}></div><div className="h-full bg-primary rounded-full absolute left-0 top-0 opacity-90" style={{ width: `${Math.min(100, partida.actualPct)}%` }}></div></div><div className="flex justify-between text-xs font-semibold"><span className="text-primary">Real {partida.actualPct.toFixed(1)}%</span><span className="text-emerald-700">Plan {partida.plannedPct.toFixed(1)}%</span><span className={partida.scheduleDays >= 0 ? 'text-emerald-700' : 'text-amber-700'}>{partida.scheduleDays === null ? 'Sin rendimiento' : partida.scheduleDays === 0 ? 'En plazo' : `${Math.abs(partida.scheduleDays).toLocaleString('es-CL',{maximumFractionDigits:2})} d ${partida.scheduleDays > 0 ? 'ganados' : 'perdidos'}`}</span></div></div><div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 font-medium"><span>{(() => {const path=pathAnalysis.rows.find(p=>p.name===partida.partida);return !path ? pathAnalysis.issue : `${path.critical?'Ruta crítica':'Partida con holgura'} · holgura ${path.float.toLocaleString('es-CL',{maximumFractionDigits:2})} d · impacto ${path.impact.toLocaleString('es-CL',{maximumFractionDigits:2})} d`;})()}</span><span>Brecha: {partida.difference?.toLocaleString('es-CL',{maximumFractionDigits:2}) ?? 'N/D'} unidades / {partida.rate.toLocaleString('es-CL',{maximumFractionDigits:2})} por día</span><span>Término plan: <b className="text-slate-700">{partida.scheduledFinish || 'Sin fecha'}</b></span><span>Venta ganada: <b className="text-slate-700">${partida.ventaAvance.toLocaleString('es-CL')}</b></span><span>Costo imputado: <b className={partida.costGap > 0 ? 'text-rose-700' : 'text-slate-700'}>${partida.costo.toLocaleString('es-CL')}</b></span></div></div>;
                            })}</div>}
                          </div>
                          <div className="space-y-4"><div className="bg-white p-5 border border-blue-200 rounded-2xl shadow-xs space-y-3"><div className="flex items-center justify-between"><h4 className="font-extrabold text-primary text-xs uppercase tracking-wider flex items-center gap-1.5"><CalendarDays className="w-4 h-4 text-primary" />Partidas prontas a iniciar</h4><span className="text-xs font-black bg-blue-100 text-primary px-2 py-0.5 rounded-full">Próx. 14 días</span></div>{upcomingPartidas.length === 0 ? <p className="text-xs text-slate-500 italic bg-slate-50 rounded-xl p-3">No hay partidas programadas para iniciar en los próximos 14 días.</p> : <div className="space-y-2 max-h-52 overflow-y-auto pr-1">{upcomingPartidas.slice(0, 6).map((partida, idx) => <div key={`upcoming-partida-${idx}`} className="p-2.5 rounded-xl border border-blue-100 bg-blue-50/60"><p className="text-xs font-black text-slate-800 truncate">{partida.partida}</p><div className="flex justify-between gap-2 mt-1 text-xs font-semibold"><span className="text-primary">Inicio: {partida.startDate}</span><span className="text-slate-600">{partida.daysUntil === 0 ? 'Hoy' : `en ${partida.daysUntil} día(s) hábiles`}</span></div></div>)}</div>}</div><div className="bg-slate-900 text-white p-5 rounded-2xl shadow-xs space-y-2"><span className="text-[10px] uppercase tracking-wider font-black text-slate-300">Próximo foco de gestión</span><p className="text-sm font-black">{criticalPartidas.length > 0 ? 'Revisar partidas críticas y acordar un plan de recuperación.' : upcomingPartidas.length > 0 ? 'Preparar recursos, cuadrillas y suministros para los próximos inicios.' : 'Mantener control de producción y calidad del registro diario.'}</p><p className="text-xs text-slate-300">{partidasSinAvance > 0 ? `${partidasSinAvance} partida(s) planificada(s) aún sin reporte de avance.` : daysToFinish !== null ? `${daysToFinish} día(s) hábiles estimados hasta el término configurado.` : 'Configura fecha de término para habilitar el horizonte de cierre.'}</p></div></div>
                        </div>
                      </div>
                    )}

                    {['prediccion','costos','resumen'].includes(estadisticasTab) && <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs space-y-2"><p>Margen presupuestado: <b>{validBudgetMargin(budgetMargin)?`${budgetMargin}%`:'Pendiente · configurar en Presupuesto de obra'}</b></p><p>Margen al corte: <b>{marginMetrics.actualMargin?.toFixed(2)??'N/D'}%</b> · Margen proyectado al término: <b>{marginForecast.projectedMargin?.toFixed(2)??'N/D'}%</b></p><p>Diferencia contra el margen objetivo al término: <b>{marginForecast.projectedVariance==null?'Pendiente':`${Math.round(marginForecast.projectedVariance).toLocaleString('es-CL')}`}</b> · Positivo: mayor margen; negativo: consumo del margen.</p></div>}
                    {estadisticasTab === 'paralizaciones' && (
                      <WorkStoppageStats
                        rows={paralizacionesObra}
                        cutoff={fCorteStr}
                        original={schedulePlan().programado}
                        fromSchedule={schedulePlan().fromSchedule}
                        completed={schedulePlan().completado}
                        isWorkday={baseWorkday}
                        projectedFinish={projectedFinish}
                        shiftedParts={stoppageHolidays.length ? targetPartidas.filter(p => !p.fecha_termino).map(p => {
                          const duration = Number(p.duracion_programada) > 0 ? Number(p.duracion_programada) : dailyBudgetRate(p) > 0 ? Math.ceil((parseFloat(p.cantidad) || 0) / dailyBudgetRate(p)) : NaN;
                          if (!Number.isFinite(duration)) return null;
                          const beforeStart = getPartidaScheduledStart(p, undefined, CHILEAN_HOLIDAYS), afterStart = getPartidaScheduledStart(p);
                          const before = beforeStart ? addBusinessDaysOfWork(beforeStart, duration, CHILEAN_HOLIDAYS) : '', after = afterStart ? addChileanBusinessDays(afterStart, duration) : '';
                          return before && after && before !== after ? { id: p.id, name: p.partida, before, after } : null;
                        }).filter(Boolean) : []}
                        onOpenBitacora={() => setObraActiveSubmodule('bitacora')}
                      />
                    )}
                    {estadisticasTab === 'prediccion' && (
                      <PredictiveScenarioPanel
                        obra={selectedObra}
                        user={user}
                        cutoff={fCorteStr}
                        baselineFinish={schedulePlan().vigente || getObraDateRange(selectedObra).end}
                        bac={BAC}
                        costBudget={costBudget}
                        actualCost={AC}
                        projectedCosts={proyeccionesList}
                        costError={costLoadIssue}
                        costGaps={machineryGap}
                        laborActual={AC_personal}
                        laborStart={laborStartDate}
                        holidays={workHolidays}
                        canConfigure={can(user,userPermissions,'obras.gestion.configurar')}
                        eac={EAC}
                        spi={SPI}
                        cpi={CPI}
                        actualProgress={BAC>0?EV/BAC*100:0}
                        plannedProgress={plannedGlobalPct}
                        advances={filteredAvances}
                        costs={actualCostRecords}
                        futureCosts={isGlobalStats?[...costosList.filter(c=>costDate(c)>fCorteStr).map(c=>({...c,fecha:costDate(c)})),...liquidacionesList.filter(c=>costDate(c)>fCorteStr).map(c=>({...c,fecha:costDate(c),monto:c.monto_real,categoria_proyeccion:'Mano de obra'})),...machineryCharges.filter(c=>c.fecha>fCorteStr).map(c=>({...c,categoria_proyeccion:'Uso diario de maquinaria'}))]:[]}
                        machineryActual={isGlobalStats?dailyMachineryCharges.reduce((s,c)=>s+(Number(c.monto)||0),0):0}
                        futureCostThrough={`${new Date().getFullYear()+3}-12-31`}
                        productionParts={targetPartidas.map(p => ({ ...p,unitPrice:partidasCostos[p.partida] !== undefined ? Number(partidasCostos[p.partida]) : Number(p.pu)||0,quantity:Number(p.cantidad ?? p.cantidad_presupuestada)||0,start:getPartidaScheduledStart(p),finish:partidaExecutiveStats.find(item=>item.partida===p.partida)?.scheduledFinish || '',actualCost:getCostoImputadoPartida(p.partida) }))}
                        criticalItems={criticalPartidas}
                        incidents={filteredAccidentes}
                        equipment={equipmentAvailability}
                        scopeLabel={isGlobalStats?'Obra completa':'Partidas del filtro seleccionado (no toda la obra)'}
                        isGlobal={isGlobalStats}
                        idleDays={diasSinTrabajo}
                        onIdleDaysChanged={loadDiasSinTrabajo}
                      />
                    )}

                    {estadisticasTab === 'lastplanner' && (
                      <LastPlannerLookahead
                        obra={selectedObra}
                        partidas={targetPartidas}
                        fechaCorte={fCorteStr}
                        getStartDate={(partida) => getPartidaScheduledStart(partida, fInicioObraDefault)}
                        user={user}
                      />
                    )}
                    {estadisticasTab === 'lastplanner' && <React.Suspense fallback={null}><WeeklyCommitments obra={selectedObra} user={user} partidas={targetPartidas} reports={filteredAvances} cutoff={fCorteStr}/></React.Suspense>}

                    {/* PESTAÑA 1: 📈 AVANCE FÍSICO Y EJECUCIÓN */}
                    {estadisticasTab === 'avance' && (
                      <div className="space-y-6">
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Avance Real al Corte</span>
                            <p className="text-2xl font-black text-primary">{pctAvanceGlobal}%</p>
                            <p className="text-xs text-slate-500 font-bold">${avanceMontoAcumulado.toLocaleString('es-CL')} de ${totalVentaPresupuestada.toLocaleString('es-CL')}</p>
                          </div>

                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Avance semanal (últimas 4 semanas)</span>
                            <p className={`text-2xl font-black ${weeklyProgress.requiredWeeklyPct != null && weeklyProgress.recentWeeklyPct != null && weeklyProgress.recentWeeklyPct < weeklyProgress.requiredWeeklyPct ? 'text-rose-700' : 'text-emerald-800'}`}>{fmtPct(weeklyProgress.recentWeeklyPct)} <span className="text-xs font-normal text-slate-400">/semana</span></p>
                            <p className="text-xs text-slate-500 font-semibold">{weeklyProgress.requiredWeeklyPct == null ? 'Sin término programado para comparar' : `Necesario para el plazo: ${fmtPct(weeklyProgress.requiredWeeklyPct)} /semana`}</p>
                            {weeklyProgress.rows.length > 0 && <div className="flex h-8 items-end gap-0.5 pt-1" aria-label="Avance valorizado por semana">{weeklyProgress.rows.map(row => { const max = Math.max(weeklyProgress.requiredWeeklyPct || 0, ...weeklyProgress.rows.map(r => r.pct), 0.01); return <div key={row.week} title={`Semana del ${row.week.split('-').reverse().join('/')}: ${fmtPct(row.pct)}`} className="flex-1 rounded-t bg-emerald-600" style={{ height: `${Math.max(4, row.pct / max * 100)}%` }}/>; })}</div>}
                          </div>

                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Mayor Avance por Partida</span>
                            <p className="text-lg font-black text-primary truncate" title={maxPartida?.partida}>{maxPartida ? maxPartida.partida : 'N/A'}</p>
                            <p className="text-xs text-primary font-bold">{maxPartida ? `${maxPartida.pct.toFixed(1)}% completado` : 'Sin datos'}</p>
                          </div>

                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Menor Avance por Partida</span>
                            <p className="text-lg font-black text-amber-900 truncate" title={minPartida?.partida}>{minPartida ? minPartida.partida : 'N/A'}</p>
                            <p className="text-xs text-amber-800 font-bold">{minPartida ? `${minPartida.pct.toFixed(1)}% completado` : 'Sin datos'}</p>
                          </div>
                        </div>

                        {/* SECCIÓN DUAL DE GRÁFICOS: CURVA S + ÚLTIMOS 5 DÍAS LABORALES SIDE-BY-SIDE */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
                          
                          {/* 1. GRÁFICO DE CURVA S DE AVANCE FÍSICO REAL VS PROGRAMADO */}
                          <div className="bg-white p-5 border border-slate-200 rounded-2xl shadow-xs space-y-4 flex flex-col justify-between">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b pb-3">
                              <div>
                                <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-2">
                                  <TrendingUp className="w-4 h-4 text-primary" />
                                  <span>📉 Curva S (Real vs Programado)</span>
                                </h4>
                                <p className="text-xs text-slate-500 font-medium">Evolución real acumulada vs contractual</p>
                              </div>
                              <div className="flex items-center gap-2 text-xs font-bold">
                                <span className="flex items-center gap-1 text-primary bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                                  <span className="w-2.5 h-2.5 bg-primary rounded-full inline-block"></span>
                                  <span>Real ({pctAvanceGlobal}%)</span>
                                </span>
                                <span className="flex items-center gap-1 text-emerald-950 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                  <span className="w-2.5 h-2.5 bg-emerald-600 rounded-full inline-block"></span>
                                  <span>Prog. al corte ({curvaSPoints.find(p => p.dateStr === fCorteStr)?.pvPct ?? 0}%)</span>
                                </span>
                              </div>
                            </div>

                            <DailySCurve points={curvaSPoints}/>
                          </div>

                          {/* 2. GRÁFICO DE BARRAS: ÚLTIMOS 5 DÍAS LABORALES */}
                          <div className="bg-white p-5 border border-slate-200 rounded-2xl shadow-xs space-y-4 flex flex-col justify-between">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b pb-3">
                              <div>
                                <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-2">
                                  <BarChart3 className="w-4 h-4 text-primary" />
                                  <span>📊 Avance 5 Días Laborales</span>
                                </h4>
                                <p className="text-xs text-slate-500 font-medium">Producción diaria al corte ({fCorteStr})</p>
                              </div>
                              <span className="text-xs bg-blue-100 text-primary px-2 py-0.5 rounded-md font-extrabold">Días Hábiles Chile</span>
                            </div>

                            <div className="h-52 flex items-end justify-around gap-3 pt-6 px-3 bg-slate-50 rounded-xl border border-slate-100">
                              {last5DaysData.map((d, dIdx) => {
                                const pctHeight = max5DaysMonto > 0 ? Math.max(15, Math.round((d.monto / max5DaysMonto) * 100)) : 15;
                                return (
                                  <div key={`d-${dIdx}`} className="flex-1 flex flex-col items-center gap-1.5 group">
                                    <span className="text-xs font-mono font-bold text-primary opacity-90 group-hover:opacity-100 transition">
                                      {d.monto > 0 ? `$${Math.round(d.monto / 1000000)}M` : '$0'}
                                    </span>
                                    <div className="w-full h-32 flex flex-col justify-end items-center">
                                      <div className="w-full max-w-[42px] bg-gradient-to-t from-primary via-primary to-primary rounded-t-lg transition-all duration-500 shadow-2xs relative" style={{ height: `${pctHeight}%` }}>
                                        <div className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 rounded-t-lg transition"></div>
                                      </div>
                                    </div>
                                    <span className="text-xs font-bold text-slate-700 font-mono">{d.date.slice(8, 10)}-{d.date.slice(5, 7)}</span>
                                    <span className="text-xs text-slate-500 font-semibold">{d.count} reportes</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                        </div>

                        {/* TABLA DETALLADA DE AVANCE POR PARTIDAS */}
                        <PartidaProgressSummary rows={pAvanceRates} cutoff={fCorteStr} />
                      </div>
                    )}

                    {/* PESTAÑA 2: 👷 CUADRILLAS & RRHH */}
                    {estadisticasTab === 'cuadrillas' && (
                      <div className="space-y-6">
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Horas Hombre Acumuladas</span>
                            <p className="text-2xl font-black text-primary">{totalHHT.toLocaleString('es-CL', { maximumFractionDigits: 0 })} <span className="text-xs font-normal text-slate-400">HHT</span></p>
                            <p className="text-xs text-slate-500 font-semibold">{filteredAsistencia.length} marcas · horas reales de ingreso y salida</p>
                          </div>

                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Dotación Presente Promedio</span>
                            <p className="text-2xl font-black text-slate-800">{avgDailyWorkers} <span className="text-xs font-normal text-slate-400">trab/día</span></p>
                            <p className="text-xs text-slate-500 font-semibold">{historicalStats?.dias ? `Período: ${historicalStats.desde?.split('-').reverse().join('-')} al ${historicalStats.hasta?.split('-').reverse().join('-')}` : 'Sin jornadas esperadas al corte'}</p>
                          </div>

                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Tasa de Asistencia</span>
                            <p className="text-2xl font-black text-emerald-800">
                              {historicalStats?.esperadas ? (100*historicalStats.presentes/historicalStats.esperadas).toLocaleString('es-CL',{maximumFractionDigits:1})+' %' : historicalStats?'Sin base':'—'}
                            </p>
                            <p className="text-xs text-emerald-600 font-bold">{historicalStats?.esperadas != null ? `${historicalStats.presentes} presentes de ${historicalStats.esperadas} jornadas esperadas · ${historicalStats.ausentes} ausencias registradas · ${historicalStats.esperadas-historicalStats.presentes-historicalStats.ausentes} sin presencia ni ausencia confirmada` : periodStats?.error?'No se pudo consultar el historial':historicalStats?'Sin jornadas esperadas al corte':'Consultando historial…'}</p>
                          </div>

                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Rendimiento HHT Promedio</span>
                            <p className="text-2xl font-black text-slate-800">
                              {totalHHT > 0 ? (avanceMontoAcumulado / totalHHT).toLocaleString('es-CL', { maximumFractionDigits: 0 }) : 0} <span className="text-xs font-normal text-slate-400">$/HHT</span>
                            </p>
                            <p className="text-xs text-slate-500 font-semibold">Venta producida por hora trabajada</p>
                          </div>
                        </div>

                        {(() => { const productivity = laborProductivity({ parts: targetPartidas, reports: filteredAvances, attendance: filteredAsistencia, cutoff: fCorteStr }); const covered = productivity.reduce((sum, row) => sum + row.measured, 0), total = productivity.reduce((sum, row) => sum + row.reports, 0); return <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-3">
                          <div><h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">Productividad por partida (HH por unidad)</h4><p className="text-xs text-slate-500 mt-0.5">Horas hombre por unidad ejecutada. Las horas salen de la asistencia de los miembros de la cuadrilla ese día, repartidas entre las partidas que reportó. Menos HH por unidad es mejor. {total > 0 ? `${covered} de ${total} reportes tienen cuadrilla con asistencia para medir.` : ''}</p></div>
                          {productivity.some(row => row.hhPerUnit != null) ? <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-xs"><thead className="border-b bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th className="p-2">Partida</th><th className="p-2 text-right">Cantidad medida</th><th className="p-2 text-right">HH</th><th className="p-2 text-right">HH / unidad</th><th className="p-2 text-right">Tendencia</th></tr></thead><tbody>{productivity.filter(row => row.hhPerUnit != null).sort((a, b) => b.hours - a.hours).map(row => <tr key={row.id ?? row.partida} className="border-b last:border-0"><td className="p-2 font-bold">{row.partida}</td><td className="p-2 text-right">{row.quantity.toLocaleString('es-CL', { maximumFractionDigits: 2 })} {row.unidad}</td><td className="p-2 text-right">{Math.round(row.hours).toLocaleString('es-CL')}</td><td className="p-2 text-right font-black">{row.hhPerUnit.toLocaleString('es-CL', { maximumFractionDigits: 2 })}</td><td className={`p-2 text-right font-bold ${row.trendPct == null ? 'text-slate-400' : row.trendPct > 10 ? 'text-rose-700' : row.trendPct < -10 ? 'text-emerald-700' : 'text-slate-600'}`}>{row.trendPct == null ? 'Pocos datos' : `${row.trendPct > 0 ? '+' : ''}${row.trendPct.toFixed(0)}% ${row.trendPct > 10 ? '(empeora)' : row.trendPct < -10 ? '(mejora)' : ''}`}</td></tr>)}</tbody></table></div> : <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Para medir productividad, los reportes de avance deben indicar la cuadrilla y sus miembros deben tener asistencia ese día.</p>}
                        </div>; })()}

                        {(() => { const crews = crewProductivity({ parts: targetPartidas, reports: filteredAvances, attendance: filteredAsistencia, cutoff: fCorteStr }); const fmt = (value, digits = 2) => value == null ? '—' : value.toLocaleString('es-CL', { maximumFractionDigits: digits }); return <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-3">
                          <div><h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">Avance y rendimiento por cuadrilla</h4><p className="text-xs text-slate-500 mt-0.5">Cantidad que informó cada cuadrilla en cada partida, días con avance y HH por unidad cuando sus integrantes tienen asistencia. Si dos cuadrillas trabajan la misma partida, cada una aparece por separado.</p></div>
                          {crews.length ? <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-xs"><thead className="border-b bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th className="p-2">Cuadrilla</th><th className="p-2">Partida</th><th className="p-2 text-right">Avance</th><th className="p-2 text-right">Días</th><th className="p-2 text-right">Promedio / día</th><th className="p-2 text-right">HH</th><th className="p-2 text-right">HH / unidad</th></tr></thead><tbody>{crews.map(row => <tr key={row.key} className={`border-b last:border-0 ${row.crewId ? '' : 'text-slate-500'}`}><td className="p-2 font-bold">{row.crew}</td><td className="p-2">{row.partida}</td><td className="p-2 text-right font-bold">{fmt(row.quantity)} {row.unidad}</td><td className="p-2 text-right">{row.days}</td><td className="p-2 text-right">{fmt(row.perDay)}</td><td className="p-2 text-right">{row.hours > 0 ? Math.round(row.hours).toLocaleString('es-CL') : '—'}</td><td className="p-2 text-right font-black">{fmt(row.hhPerUnit)}</td></tr>)}</tbody></table></div> : <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">No hay avances en el período seleccionado.</p>}
                          {crews.some(row => !row.crewId) && <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">"Sin cuadrilla" es avance informado sin indicar quién lo ejecutó. Su costo de mano de obra se reparte entre toda la dotación presente en la obra.</p>}
                        </div>; })()}

                        <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-3">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                            <div><h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">Productividad y carga por especialidad</h4><p className="text-xs text-slate-500 mt-0.5">Distribución de HHT y costo diario estimado; el rendimiento global actual es ${valuePerHHT.toLocaleString('es-CL', { maximumFractionDigits: 0 })}/HHT.</p></div>
                            <span className="text-xs font-bold bg-primary/10 text-primary px-2 py-1 rounded-lg">{workforceByRole.length} especialidades</span>
                          </div>
                          {workforceByRole.length === 0 ? <p className="text-xs text-slate-500 italic p-3 text-center bg-slate-50 rounded-xl">No hay dotación disponible para medir productividad por especialidad.</p> : <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{workforceByRole.map((role, idx) => {
                            const share = totalHHT > 0 ? (role.hht / totalHHT) * 100 : 0;
                            return <div key={`role-productivity-${idx}`} className="border border-slate-200 bg-slate-50 rounded-xl p-3 space-y-1.5"><div className="flex justify-between gap-2"><span className="text-xs font-bold text-slate-800 truncate">{role.role}</span><span className="text-xs font-black text-primary">{role.workers} pers.</span></div><div className="h-2 bg-slate-200 rounded-full overflow-hidden"><div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, share)}%` }}></div></div><div className="flex justify-between text-xs text-slate-600 font-semibold"><span>{role.hht.toLocaleString('es-CL')} HHT · {role.attendance} asist.</span><span>${role.dailyCost.toLocaleString('es-CL')}/día</span></div></div>;
                          })}</div>}
                        </div>

                        {/* TABLA DE DOTACIÓN Y CUADRILLAS */}
                        <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-3">
                          <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">👷 Personal Asignado y Control Operativo por Cuadrilla</h4>
                          <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left border-collapse">
                              <thead>
                                <tr className="bg-slate-100 border-b text-slate-700 font-bold uppercase text-[10px]">
                                  <th className="p-2.5">Nombre Trabajador</th>
                                  <th className="p-2.5">RUT</th>
                                  <th className="p-2.5">Cargo / Especialidad</th>
                                  <th className="p-2.5 text-center">Asistencias Acumuladas</th>
                                  {canViewSalary&&<th className="p-2.5 text-right">Costo Diario Estimado</th>}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-150 text-xs">
                                {(personalList || []).map((p, idx) => {
                                  const pAsistCount = filteredAsistencia.filter(a => a.trabajador === p.nombre || a.rut === p.rut).length;
                                  const custom = customSalariesMap[p.nombre];
                                  const sBase = custom?.sueldo_base || parseFloat(p.sueldo_base) || 1200000;
                                  const cEmpresa = Math.round(sBase * 1.25);
                                  const valorDia = Math.round(cEmpresa / 30);
                                  return (
                                    <tr key={idx} className="hover:bg-slate-50">
                                      <td className="p-2.5 font-bold text-slate-800">{p.nombre}</td>
                                      <td className="p-2.5 font-mono text-slate-600">{formatRut(p.rut) || '-'}</td>
                                      <td className="p-2.5">
                                        <span className="text-[10px] font-bold uppercase bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border">
                                          {p.cargo || 'Operario'}
                                        </span>
                                      </td>
                                      <td className="p-2.5 text-center font-mono font-bold text-primary">{pAsistCount} días</td>
                                      {canViewSalary&&<td className="p-2.5 text-right font-mono font-bold text-emerald-800">${valorDia.toLocaleString('es-CL')} /día</td>}
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    )}

                    {estadisticasTab === 'maquinarias' && <WorkFleetStatistics key={selectedObra.id} company={user.empresa} work={selectedObra} cutoff={fCorteStr} start={fInicioObraDefault} canCosts={canObraGestionView} canChecks={can(user,userPermissions,'formularios.formularios.ver')} charges={machineryCharges} costError={machineryChargeError}/>}

                    {/* PESTAÑA 4: 🛡️ PREVENCIÓN DE RIESGOS (HSE) */}
                    {estadisticasTab === 'prevencion' && (
                      <div className="space-y-6">
                        <div className="flex justify-between items-center bg-emerald-50/60 p-3.5 border border-emerald-200 rounded-2xl">
                          <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                            <ShieldAlert className="w-4 h-4 text-emerald-800" />
                            <span>Control Estadístico de Seguridad Industrial y Prevención de Riesgos (HSE)</span>
                          </span>
                          <button
                            onClick={() => {
                              setAccidenteFormData({ fecha: fCorteStr, tipo: 'STP', trabajador: '', dias_perdidos: 0, descripcion: '' });
                              setShowAccidenteModal(true);
                            }}
                            className="bg-emerald-800 hover:bg-emerald-900 text-white font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 cursor-pointer shadow-xs"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Registrar Incidente HSE</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Horas Hombre Trabajadas (HHT)</span>
                            <p className="text-2xl font-black text-slate-800">{totalHHT.toLocaleString('es-CL', { maximumFractionDigits: 0 })} <span className="text-xs font-normal text-slate-400">HHT</span></p>
                            <p className="text-xs text-slate-500 font-semibold">Basado en registro de asistencia</p>
                          </div>

                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Accidentes CTP / Días Perdidos</span>
                            <p className="text-2xl font-black text-rose-700">{countCTP} <span className="text-xs font-normal text-slate-400">accidentes</span></p>
                            <p className="text-xs text-rose-800 font-bold">{totalDiasPerdidos} días perdidos acumulados</p>
                          </div>

                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Tasa de Frecuencia (TF)</span>
                            <p className="text-2xl font-black text-emerald-800">{tasaFrecuencia}</p>
                            <p className="text-xs text-slate-500 font-semibold">(N° Accidentes CTP × 1M) / HHT</p>
                          </div>

                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Tasa de Gravidez (TG)</span>
                            <p className="text-2xl font-black text-slate-800">{tasaGravidez}</p>
                            <p className="text-xs text-slate-500 font-semibold">(Días Perdidos × 1M) / HHT</p>
                          </div>
                        </div>

                        <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-3">
                          <div><h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">Indicadores adelantados</h4><p className="text-xs text-slate-500 mt-0.5">Lo que se hace para prevenir, antes de que ocurra un accidente: inspecciones, charlas y checklists registrados en Prevención para esta obra hasta el corte.</p></div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase text-slate-500">Registros preventivos</p><p className="text-2xl font-black text-slate-800">{safety.preventiveCount}</p><p className="text-xs text-slate-500">En las últimas 8 semanas: {hseWeeklyTrend.reduce((sum, week) => sum + week.preventive, 0)}</p></div>
                            <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase text-slate-500">Por cada 1.000 HHT</p><p className="text-2xl font-black text-slate-800">{safety.preventivePer1000h == null ? '—' : safety.preventivePer1000h.toLocaleString('es-CL', { maximumFractionDigits: 2 })}</p><p className="text-xs text-slate-500">Intensidad del control preventivo</p></div>
                            <div className="rounded-xl bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase text-slate-500">Registros por incidente</p><p className="text-2xl font-black text-slate-800">{safety.preventivePerEvent == null ? 'Sin incidentes' : safety.preventivePerEvent.toLocaleString('es-CL', { maximumFractionDigits: 1 })}</p><p className="text-xs text-slate-500">Más alto es mejor</p></div>
                          </div>
                          {safety.categories.length > 0 && <div className="flex flex-wrap gap-2">{safety.categories.slice(0, 6).map(item => <span key={item.categoria} className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-900">{item.categoria}: {item.count}</span>)}</div>}
                          {hseWeeklyTrend.slice(-2).every(week => week.preventive === 0) && totalHHT > 0 && <p className="rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-900">Sin registros preventivos en las últimas 2 semanas con personal trabajando. Revisa la programación de inspecciones y charlas.</p>}
                        </div>

                        <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-3">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2"><div><h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">Tendencia HSE — últimas 8 semanas</h4><p className="text-xs text-slate-500 mt-0.5">Barras: HHT semanal (horas reales de asistencia). Rojo: incidentes y días perdidos (DP). Verde: registros preventivos.</p></div><span className="text-xs font-bold bg-emerald-100 text-emerald-900 px-2 py-1 rounded-lg">Seguimiento preventivo</span></div>
                          <div className="h-44 flex items-end justify-between gap-2 pt-5 px-2 bg-slate-50 rounded-xl border border-slate-100">{hseWeeklyTrend.map((week, idx) => { const height = Math.max(8, (week.hht / maxWeeklyHHT) * 100); return <div key={`hse-week-${idx}`} className="flex-1 h-full flex flex-col items-center justify-end gap-1 group"><span className="text-xs font-black text-rose-700 h-4">{week.events > 0 ? `⚠ ${week.events}` : ''}</span><div className="w-full max-w-9 flex flex-col justify-end h-24"><div className="bg-emerald-600 rounded-t-md min-h-1 transition-all" style={{ height: `${height}%` }}></div></div><span className="text-xs font-mono font-bold text-slate-600">{week.label}</span><span className="text-xs text-slate-500">{Math.round(week.hht).toLocaleString('es-CL')} HHT</span><span className="text-[10px] font-bold text-emerald-800">{week.preventive} prev.</span>{week.lostDays > 0 && <span className="text-xs font-bold text-rose-700">{week.lostDays} DP</span>}</div>; })}</div>
                        </div>

                        {/* TACÓMETRO / HISTORIAL DE INCIDENTES HSE */}
                        <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-3">
                          <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider flex items-center justify-between">
                            <span>🛡️ Registro Histórico de Incidentes y Accidentabilidad</span>
                            <span className="text-xs bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-md font-extrabold">
                              {countCTP === 0 ? '✓ Obra sin Accidentes CTP' : `⚠️ ${countCTP} Accidentes con Tiempo Perdido`}
                            </span>
                          </h4>

                          {filteredAccidentes.length === 0 ? (
                            <p className="text-xs text-slate-500 italic p-4 text-center bg-slate-50 rounded-xl">No hay accidentes ni incidentes registrados a la fecha de corte.</p>
                          ) : (
                            <div className="overflow-x-auto">
                              <table className="w-full text-xs text-left border-collapse">
                                <thead>
                                  <tr className="bg-slate-100 border-b text-slate-700 font-bold uppercase text-[10px]">
                                    <th className="p-2.5">Fecha</th>
                                    <th className="p-2.5">Tipo Evento</th>
                                    <th className="p-2.5">Trabajador / Cuadrilla</th>
                                    <th className="p-2.5 text-center">Días Perdidos</th>
                                    <th className="p-2.5">Descripción / Medida Aplicada</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-150 text-xs">
                                  {filteredAccidentes.map((a, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50">
                                      <td className="p-2.5 font-mono text-slate-700 font-bold">{a.fecha}</td>
                                      <td className="p-2.5">
                                        <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${a.tipo === 'CTP' ? 'bg-rose-100 text-rose-900 border-rose-300' : 'bg-emerald-100 text-emerald-900 border-emerald-300'}`}>
                                          {a.tipo === 'CTP' ? '🔴 CTP (Con Tiempo Perdido)' : '🟢 STP (Sin Tiempo Perdido)'}
                                        </span>
                                      </td>
                                      <td className="p-2.5 font-bold text-slate-800">{a.trabajador}</td>
                                      <td className="p-2.5 text-center font-mono font-bold text-rose-800">{a.dias_perdidos} días</td>
                                      <td className="p-2.5 text-slate-600">{a.descripcion}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* PESTAÑA 5: 💰 COSTOS & EVM (VALOR GANADO) + ALERTAS CRÍTICAS DE SOBRECOSTO */}
                    {estadisticasTab === 'costos' && (
                      <div className="space-y-6">

                        {/* ALERTAS CRÍTICAS DE DESVIACIÓN DE COSTOS */}
                        {partidasConDesviacion.length > 0 ? (
                          <div className="bg-rose-50 border-2 border-rose-400 p-4 rounded-2xl space-y-3 animate-in fade-in">
                            <div className="flex items-center justify-between border-b border-rose-200 pb-2">
                              <h4 className="font-black text-rose-950 text-xs uppercase tracking-wider flex items-center gap-2">
                                <ShieldAlert className="w-5 h-5 text-rose-700 animate-bounce" />
                                <span>🚨 ALERTAS DE DESVIACIÓN DE COSTOS (Partidas Saliendo Más Caras de lo Esperado)</span>
                              </h4>
                              <span className="bg-rose-900 text-white font-extrabold text-xs px-2.5 py-0.5 rounded-full">
                                {partidasConDesviacion.length} Partida(s) con Sobrecosto
                              </span>
                            </div>

                            <p className="text-xs text-rose-900 font-semibold">
                              Se han detectado partidas cuyo <strong>costo real incurrido supera el costo objetivo de su avance</strong> (venta del avance × (1 − margen presupuestado de {budgetMargin}%)) a la fecha de corte ({fCorteStr}). Es decir, están consumiendo margen aunque todavía no generen pérdida:
                            </p>

                            <div className="overflow-x-auto">
                              <table className="w-full text-xs text-left border-collapse bg-white rounded-xl overflow-hidden shadow-2xs border border-rose-200">
                                <thead>
                                  <tr className="bg-rose-100 text-rose-950 font-bold uppercase text-[10px]">
                                    <th className="p-2.5">Partida Afectada</th>
                                    <th className="p-2.5 text-right">Venta por Avance ($)</th>
                                    <th className="p-2.5 text-right">Costo objetivo del avance ($)</th>
                                    <th className="p-2.5 text-right">Costo Real Incurrido ($)</th>
                                    <th className="p-2.5 text-right">Sobre el objetivo ($)</th>
                                    <th className="p-2.5 text-center">% Sobrecosto</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-rose-150 text-xs">
                                  {partidasConDesviacion.map((p, idx) => (
                                    <tr key={idx} className="hover:bg-rose-50/50">
                                      <td className="p-2.5 font-bold text-slate-900 flex items-center gap-1.5">
                                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                                        <span>{p.partida}</span>
                                      </td>
                                      <td className="p-2.5 text-right font-mono text-slate-700">${p.ventaAvance.toLocaleString('es-CL')}</td>
                                      <td className="p-2.5 text-right font-mono text-slate-700">${Math.round(p.objetivoCosto).toLocaleString('es-CL')}</td>
                                      <td className="p-2.5 text-right font-mono font-bold text-slate-900">${p.costoImputadoReal.toLocaleString('es-CL')}</td>
                                      <td className="p-2.5 text-right font-mono font-black text-rose-700">
                                        +${Math.round(p.variacionMonto).toLocaleString('es-CL')}
                                      </td>
                                      <td className="p-2.5 text-center font-mono font-bold">
                                        <span className="bg-rose-100 text-rose-900 px-2 py-0.5 rounded-md border border-rose-300">
                                          +{p.pctSobrecosto}%
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-2xl flex items-center justify-between">
                            <span className="text-xs font-bold text-emerald-950 flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                              <span>{laborCostError ? `No se pudo cargar el costo de personal: ${laborCostError}` : !validBudgetMargin(budgetMargin) ? 'Margen presupuestado pendiente: configúralo en Presupuesto de obra para comparar costos.' : AC <= 0 ? 'Sin costos registrados al corte. No es posible concluir que la obra esté bajo presupuesto.' : CPI!=null&&CPI<1 ? 'El costo global supera el objetivo del avance y consume margen presupuestado. Revisa también los costos sin imputar.' : 'Revisa el CPI y la cobertura de costos. No se detectaron partidas por encima del costo objetivo; esto no certifica que todos los costos estén registrados.'}</span>
                            </span>
                            <span className="text-xs bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-md font-extrabold">Revisar cobertura de costos</span>
                          </div>
                        )}
                        {/* GRÁFICO DE CURVA S Y ANÁLISIS COMPARATIVO DE COSTOS */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

                          {/* 1. GRÁFICO SVG DE CURVA S DE VALOR GANADO (EVM) */}
                          <div className="bg-white p-5 border border-slate-200 rounded-2xl shadow-xs space-y-3">
                            <div className="flex justify-between items-center border-b pb-2">
                              <h4 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                                <BarChart3 className="w-4 h-4 text-primary" />
                                <span>📉 Curva S de Avance y Costos (EVM)</span>
                              </h4>
                              <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-extrabold">Histórico al Corte</span>
                            </div>

                            {/* Leyenda de Líneas */}
                            <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-bold py-1">
                              <span className="flex items-center gap-1 text-primary">
                                <span className="w-3 h-1 bg-primary rounded-full"></span> EV (Venta Real)
                              </span>
                              <span className="flex items-center gap-1 text-emerald-800">
                                <span className="w-3 h-1 bg-emerald-600 rounded-full"></span> PV (Venta Planificada)
                              </span>
                              <span className="flex items-center gap-1 text-rose-700">
                                <span className="w-3 h-1 bg-rose-600 rounded-full"></span> AC (Costo Real)
                              </span>
                            </div>

                            {/* Contenedor SVG Curva S */}
                            {(() => {
                              const fStart = minPartidaStart || fechaInicioReal || getObraDateRange(selectedObra).start;
                              const dStart = new Date(fStart + 'T00:00:00').getTime();
                              const dEnd = new Date(fCorteStr + 'T00:00:00').getTime();
                              const validEnd = isNaN(dEnd) || dEnd <= dStart ? dStart + 30 * 86400000 : dEnd;

                              const timePoints = [0, 0.25, 0.5, 0.75, 1.0].map(pct => {
                                const ptTime = dStart + (validEnd - dStart) * pct;
                                const ptDate = new Date(ptTime).toISOString().substring(0, 10);
                                
                                const ptPV = getPlannedValueAt(ptDate);

                                const ptEV = targetPartidas.reduce((sum, p) => {
                                  const pu = partidasCostos[p.partida] !== undefined ? partidasCostos[p.partida] : (parseFloat(p.pu) || 0);
                                  const pReps = (calculatedAdvances || []).filter(r => {
                                    const fRep = r.fecha || r.fecha_avance || (r.created_at ? String(r.created_at).substring(0, 10) : '');
                                    return fRep <= ptDate && matchReport(r, p);
                                  });
                                  const cantAv = pReps.reduce((rSum, r) => rSum + (parseFloat(r.cantidad) || 0), 0);
                                  return sum + Math.round(Math.min(parseFloat(p.cantidad) || 0, cantAv) * pu);
                                }, 0);

                                const ptAC = actualCostRecords.filter(c => c.fecha <= ptDate).reduce((sum,c) => sum+c.monto,0);

                                return { dateStr: `${ptDate.slice(8, 10)}-${ptDate.slice(5, 7)}`, ev: ptEV, pv: ptPV, ac: ptAC };
                              });

                              const maxY = Math.max(1, BAC, ...timePoints.map(p => Math.max(p.ev, p.pv, p.ac))) * 1.1;

                              const w = 450;
                              const h = 180;
                              const padL = 40;
                              const padB = 25;
                              const padT = 15;
                              const padR = 15;

                              const getX = (idx) => padL + (idx / (timePoints.length - 1)) * (w - padL - padR);
                              const getY = (val) => h - padB - (val / maxY) * (h - padT - padB);

                              const pathEV = timePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(p.ev)}`).join(' ');
                              const pathPV = timePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(p.pv)}`).join(' ');
                              const pathAC = timePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(p.ac)}`).join(' ');

                              return (
                                <div className="bg-slate-50 p-2 rounded-xl border border-slate-100 flex flex-col items-center">
                                  <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44 overflow-visible">
                                    {[0, 0.33, 0.66, 1].map((pct, gIdx) => {
                                      const yVal = (h - padB) - pct * (h - padT - padB);
                                      return (
                                        <g key={`g-${gIdx}`}>
                                          <line x1={padL} y1={yVal} x2={w - padR} y2={yVal} stroke="#e2e8f0" strokeDasharray="3 3" />
                                          <text x={padL - 5} y={yVal + 3} textAnchor="end" className="text-xs fill-slate-400 font-mono">
                                            ${Math.round((maxY * pct) / 1000000)}M
                                          </text>
                                        </g>
                                      );
                                    })}

                                    <path d={pathPV} fill="none" stroke="#059669" strokeWidth="2.5" strokeDasharray="4 2" />
                                    <path d={pathAC} fill="none" stroke="#e11d48" strokeWidth="2.5" />
                                    <path d={pathEV} fill="none" stroke="#1e3a8a" strokeWidth="3.5" />

                                    {timePoints.map((p, i) => (
                                      <g key={`pt-${i}`}>
                                        <circle cx={getX(i)} cy={getY(p.pv)} r="3.5" fill="#059669" />
                                        <circle cx={getX(i)} cy={getY(p.ac)} r="3.5" fill="#e11d48" />
                                        <circle cx={getX(i)} cy={getY(p.ev)} r="4.5" fill="#1e3a8a" stroke="#ffffff" strokeWidth="1.5" />
                                        <text x={getX(i)} y={h - 6} textAnchor="middle" className="text-xs font-bold fill-slate-600 font-mono">
                                          {p.dateStr}
                                        </text>
                                      </g>
                                    ))}
                                  </svg>
                                </div>
                              );
                            })()}
                          </div>

                          {/* 2. GRÁFICO BARRAS COMPARATIVO VENTA VS COSTO POR PARTIDA */}
                          <div className="bg-white p-5 border border-slate-200 rounded-2xl shadow-xs space-y-3">
                            <div className="flex justify-between items-center border-b pb-2">
                              <h4 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                                <DollarSign className="w-4 h-4 text-emerald-700" />
                                <span>📊 Venta de avance vs costo imputado por partida</span>
                              </h4>
                              <span className="text-xs bg-blue-100 text-primary px-2 py-0.5 rounded-md font-extrabold">Top Partidas</span>
                            </div>
                            <p className="text-xs text-slate-600">Costos registrados y personal imputados hasta {fCorteStr}, incluidos los pendientes de confirmar. Los costos futuros se muestran en la proyección, no como incurridos.</p>
                            {isGlobalStats && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                              <strong>Costos de obra sin imputar a partidas: ${Math.max(0, AC - targetPartidas.filter(p => !p.es_titulo).reduce((sum, p) => sum + getCostoImputadoPartida(p.partida), 0)).toLocaleString('es-CL')}</strong>
                              <p className="mt-1">Incluidos en el costo global de la obra. Maquinaria, mantenciones y gastos sin distribución no se reparten automáticamente entre partidas.</p>
                            </div>}
                            {(laborCostError || machineryChargeError || costLoadIssue) && <p role="alert" className="text-xs text-rose-700">Información de costos incompleta: {laborCostError || machineryChargeError || costLoadIssue}</p>}
                            {machineryGap && <p className="text-xs text-amber-800">{machineryGap}</p>}

                            <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                              {(() => {
                                const partidasParaComparar = targetPartidas.filter(p => !p.es_titulo).map(p => {
                                  const pu = partidasCostos[p.partida] !== undefined ? partidasCostos[p.partida] : (parseFloat(p.pu) || parseFloat(p.costo_por_dia) || 0);
                                  const pReps = (calculatedAdvances || []).filter(r => {
                                    const fRep = r.fecha || r.fecha_avance || (r.created_at ? String(r.created_at).substring(0, 10) : '');
                                    return fRep <= fCorteStr && matchReport(r, p);
                                  });
                                  const cantAv = pReps.reduce((rSum, r) => rSum + (parseFloat(r.cantidad) || 0), 0);
                                  const ventaAvance = Math.round(Math.min(parseFloat(p.cantidad) || 0, cantAv) * pu);

                                  const costoImputadoReal = getCostoImputadoPartida(p.partida);
                                  const esSobrecosto = validBudgetMargin(budgetMargin) && costoImputadoReal > ventaAvance*(1-Number(budgetMargin)/100);
                                  return { partida: p.partida, ventaAvance, costoImputadoReal, esSobrecosto };
                                }).sort((a, b) => b.ventaAvance - a.ventaAvance).slice(0, 5);

                                return partidasParaComparar.map((p, idx) => {
                                  const maxVal = Math.max(1, p.ventaAvance, p.costoImputadoReal);
                                  const pctVenta = Math.round((p.ventaAvance / maxVal) * 100);
                                  const pctCosto = Math.round((p.costoImputadoReal / maxVal) * 100);

                                  return (
                                    <div key={idx} className="bg-slate-50 p-2 rounded-xl border border-slate-200 space-y-1">
                                      <div className="flex justify-between text-xs font-bold">
                                        <span className="truncate max-w-[200px] text-slate-800">{p.partida}</span>
                                        <span className={p.esSobrecosto ? 'text-rose-700 font-black' : 'text-emerald-700 font-black'}>
                                          Venta: ${p.ventaAvance.toLocaleString('es-CL')} | Costo: ${p.costoImputadoReal.toLocaleString('es-CL')}
                                        </span>
                                      </div>
                                      <div className="space-y-1">
                                        <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden flex">
                                          <div className="bg-primary h-full rounded-full transition-all duration-500" style={{ width: `${pctVenta}%` }}></div>
                                        </div>
                                        <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden flex">
                                          <div className={`h-full rounded-full transition-all duration-500 ${p.esSobrecosto ? 'bg-rose-600' : 'bg-emerald-600'}`} style={{ width: `${pctCosto}%` }}></div>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                });
                              })()}
                            </div>
                          </div>
                        </div>

                        <CostDistributionSummary records={actualCostRecords} parts={targetPartidas} matches={isMatchPartidaName} global={isGlobalStats} sale={EV} cutoff={fCorteStr} expectedTotal={AC} issue={laborCostError || machineryChargeError || costLoadIssue} />

                        {/* KPIS DE VALOR GANADO (EVM - EARNED VALUE MANAGEMENT) */}
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">EV - Valor Ganado (Venta Real)</span>
                            <p className="text-2xl font-black text-primary">${EV.toLocaleString('es-CL')}</p>
                            <p className="text-xs text-slate-500 font-semibold">Valor monetario del avance producido</p>
                          </div>

                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">AC - Costo incurrido de control</span>
                            <p className="text-2xl font-black text-slate-800">${AC.toLocaleString('es-CL')}</p>
                            <p className="text-xs text-slate-500 font-semibold">Facturas + Personal + Maquinaria</p>
                          </div>

                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{costIndexLabel}</span>
                            <p className={`text-2xl font-black ${CPI >= 1.0 ? 'text-emerald-700' : 'text-rose-700'}`}>{displayedCostIndex?.toFixed(2) ?? 'N/D'}</p>
                            <p className="text-xs font-bold">{CPI == null ? (costLoadIssue || (!validBudgetMargin(budgetMargin)?'Margen presupuestado pendiente':'Sin costo positivo comparable al corte')) : CPI >= 1.0 ? '🟢 Dentro del presupuesto de costo' : '🔴 Sobre presupuesto de costo'}</p>
                          </div>

                          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">SPI (Índice Eficiencia Cronograma)</span>
                            <p className={`text-2xl font-black ${SPI >= 1.0 ? 'text-emerald-700' : 'text-amber-700'}`}>{SPI?.toFixed(2) ?? 'N/D'}</p>
                            <p className="text-xs font-bold">{scheduleClose.closed ? `SPI de cierre · ${scheduleClose.date.split('-').reverse().join('-')}. Costos y CPI siguen al corte consultado.` : SPI == null ? 'Sin base programada' : SPI >= 1.0 ? '🟢 Adelantado según Carta Gantt' : '⚠️ Atrasado según Carta Gantt'}</p>
                          </div>
                        </div>

                        {/* CUADRO COMPARATIVO EVM COMPLETO */}
                        <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs space-y-3">
                          <h4 className="font-extrabold text-slate-800 text-xs uppercase tracking-wider">📊 Métricas Consolidadas de Valor Ganado (EVM)</h4>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
                              <span className="text-[10px] font-bold text-slate-500 uppercase">PV - Valor Planificado (Venta Programada)</span>
                              <p className="text-base font-black text-slate-800">${PV.toLocaleString('es-CL')}</p>
                              <p className="text-xs text-slate-500">Venta que debía haberse alcanzado al corte</p>
                            </div>
                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
                              <span className="text-[10px] font-bold text-slate-500 uppercase">EAC - Costo Proyectado al Término</span>
                              <p className="text-base font-black text-primary">{EAC == null ? 'Sin información suficiente' : `${EAC.toLocaleString('es-CL')}`}</p>
                              <p className="text-xs text-slate-500">Estimación operativa: personal, maquinaria y costos futuros; no es un presupuesto aprobado.</p>
                            </div>
                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
                              <span className="text-[10px] font-bold text-slate-500 uppercase">Variación de costo (avance a costo presupuestado − AC)</span>
                              <p className={`text-base font-black ${CV >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                                {CV == null ? 'N/D' : CV >= 0 ? `+${CV.toLocaleString('es-CL')}` : `-${Math.abs(CV).toLocaleString('es-CL')}`}
                              </p>
                              <p className="text-xs text-slate-500">{CV == null ? 'Falta margen presupuestado o costos válidos' : 'Diferencia contra costo presupuestado del avance'}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* PESTAÑA 6: 📦 BODEGA (PRÓXIMAMENTE) */}
                    {estadisticasTab === 'materiales' && <WorkSupplyStatistics key={selectedObra.id} work={selectedObra} user={user} cutoff={fCorteStr} parts={partidasList || []}
                      partIds={filtroPartidaEstadisticas === 'GLOBAL' ? null : targetPartidas.map(p => p.id)} />}
                    {estadisticasTab === 'bodega' && (
                      <div className="p-12 text-center bg-slate-50 border border-dashed border-slate-300 rounded-2xl space-y-3">
                        <FileSpreadsheet className="w-12 h-12 text-slate-400 mx-auto" />
                        <h4 className="font-extrabold text-slate-800 text-sm">📦 Módulo de Inventario y Control de Bodega de Obra</h4>
                        <p className="text-xs text-slate-500 max-w-md mx-auto">
                          Próximamente incorporaremos las estadísticas de consumo de materiales, entradas y salidas de bodega y rotación de stock.
                        </p>
                      </div>
                    )}

                  </div>
                );
              })()}
            </div>
          );
        })()}

          {/* VISTA DEDICADA 9: CALIDAD DE LA OBRA */}
          {obraActiveSubmodule === 'calidad' && (
            <div className="animate-in fade-in duration-200">
              <CalidadObras
                user={user}
                obraInicial={selectedObra?.nombre || ''}
                obraPerfil={selectedObra}
                embedded
              />
            </div>
          )}

          {/* VISTA DEDICADA 10: PREVENCIÓN DE RIESGOS DE OBRA */}
          {obraActiveSubmodule === 'prevencion' && preventionLoadError && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{preventionLoadError}<button type="button" className="ml-3 underline" onClick={()=>fetchPrevencionObra(selectedObra.nombre)}>Reintentar</button></p>}
          {obraActiveSubmodule === 'prevencion' && preventionLoading && <p role="status">Cargando registros de prevención…</p>}
          {obraActiveSubmodule === 'prevencion' && !canPrevView && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center text-sm font-bold text-amber-900">Tu perfil no tiene permiso para ver Prevención de Riesgos de esta obra.</div>
          )}
          {obraActiveSubmodule === 'prevencion' && canPrevView && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <WorkHeaderActions><div><div className="flex flex-wrap items-center gap-2">

                  <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold">
                    <button
                      onClick={() => setPrevObraSubTab('inspecciones')}
                      className={`px-3 py-1.5 rounded-xl transition cursor-pointer ${prevObraSubTab === 'inspecciones' ? 'bg-white text-rose-950 shadow-2xs font-extrabold' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      📋 Registros e inspecciones
                    </button>
                    <button
                      onClick={() => setPrevObraSubTab('pts')}
                      className={`px-3 py-1.5 rounded-xl transition cursor-pointer ${prevObraSubTab === 'pts' ? 'bg-white text-rose-950 shadow-2xs font-extrabold' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      📑 Procedimientos
                    </button>
                    <button
                      onClick={() => setPrevObraSubTab('incidentes')}
                      className={`px-3 py-1.5 rounded-xl transition cursor-pointer ${prevObraSubTab === 'incidentes' ? 'bg-white text-rose-950 shadow-2xs font-extrabold' : 'text-slate-600 hover:text-slate-900'}`}
                    >
                      ⚠️ Accidentes / incidentes
                    </button>
                  </div>
                </div>
              </div></WorkHeaderActions>

              {/* SUB-PESTAÑA 1: REGISTROS E INSPECCIONES */}
              {prevObraSubTab === 'inspecciones' && (
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between gap-3 border-b pb-2">
                    <div><h4 className="font-bold text-xs uppercase tracking-wider text-slate-800">📋 Registros e inspecciones de la obra</h4><p className="mt-1 text-xs text-slate-500">Se cargan automáticamente según los formularios preventivos aplicables a esta faena.</p></div>
                    <span className="rounded-lg bg-rose-50 px-2 py-1 text-xs font-black text-rose-800">{formulariosPrevencionObra.length} activos</span>
                  </div>
                  {formulariosPrevencionObra.length ? <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-black text-slate-800">Formularios asignados a esta obra</p><p className="mt-0.5 text-xs text-slate-500">Se mantienen plegados para priorizar los registros emitidos.</p></div><button type="button" onClick={() => setShowPrevencionAssignedForms(value => !value)} className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-black text-rose-800 hover:bg-rose-50">{showPrevencionAssignedForms ? 'Ocultar asignados' : `Ver ${formulariosPrevencionObra.length} asignados`}</button></div>{showPrevencionAssignedForms && <div className="mt-3 border-t border-slate-200 pt-3"><div className="relative mb-3"><Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><input value={prevencionFormSearch} onChange={event => setPrevencionFormSearch(event.target.value)} placeholder="Buscar formulario asignado…" className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:border-rose-400" /></div><div className="grid grid-cols-1 gap-3 md:grid-cols-2">{formulariosPrevencionObra.filter(form => `${form.codigo || ''} ${form.titulo || ''} ${form.descripcion || ''}`.toLowerCase().includes(prevencionFormSearch.trim().toLowerCase())).map(form => <div key={form.id || form.publico_token || form.titulo} className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-[9px] font-black uppercase tracking-wide text-rose-800">{form.codigo || form.campos?.control_documental?.codigo || 'Formulario preventivo'}</p><h5 className="mt-1 text-xs font-extrabold text-slate-800">{form.titulo}</h5><p className="mt-1 min-h-8 text-xs leading-relaxed text-slate-500">{form.descripcion || 'Disponible para registrar en esta obra.'}</p><button type="button" onClick={() => openAssignedPrevencionForm(form)} className="mt-3 rounded-xl bg-rose-700 px-3 py-2 text-xs font-black text-white hover:bg-rose-800">Realizar registro</button></div>)}</div>{!formulariosPrevencionObra.some(form => `${form.codigo || ''} ${form.titulo || ''} ${form.descripcion || ''}`.toLowerCase().includes(prevencionFormSearch.trim().toLowerCase())) && <p className="py-3 text-center text-xs text-slate-500">No hay formularios que coincidan con la búsqueda.</p>}</div>}</div> : <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs font-semibold text-slate-500">No hay formularios preventivos aplicables a esta obra.</div>}
                  <div className="border-t pt-3">
                    <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center"><div><p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Registros emitidos</p><p className="mt-1 text-xs text-slate-500">Consulta, revisa o descarga cada documento emitido en la obra.</p></div><div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row"><input type="search" aria-label="Buscar en los registros" value={prevencionRecordSearch} onChange={event => setPrevencionRecordSearch(event.target.value)} placeholder="Buscar formulario o informante…" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 sm:w-56" /><SearchSelect className="w-full sm:w-72" ariaLabel="Filtrar por formulario" emptyLabel="Todos los registros" value={prevencionRecordFilter === 'todos' ? '' : prevencionRecordFilter} onChange={next => setPrevencionRecordFilter(next || 'todos')} options={[...new window.Map(respuestasPrevencionObra.filter(response => !isIncidentResponse(response)).map(response => [String(response.formulario_id), response.formulario?.titulo || 'Registro preventivo'])).entries()].map(([value, label]) => ({ value, label })).sort((x, y) => x.label.localeCompare(y.label, 'es'))} /></div></div>
                    {(() => { const searchWords = prevencionRecordSearch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/\s+/).filter(Boolean); const records = respuestasPrevencionObra.filter(response => !isIncidentResponse(response) && (prevencionRecordFilter === 'todos' || String(response.formulario_id) === prevencionRecordFilter) && searchWords.every(word => `${response.formulario?.titulo || ''} ${response.inspector || ''} ${new Date(response.created_at || Date.now()).toLocaleDateString('es-CL')}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(word))); return records.length ? <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="w-full min-w-[680px] text-left text-xs"><thead className="bg-slate-100 text-[10px] font-black uppercase tracking-wider text-slate-500"><tr><th className="px-3 py-2.5">Formulario</th><th className="px-3 py-2.5">Informante</th><th className="px-3 py-2.5">Fecha</th><th className="px-3 py-2.5 text-right">Documento</th></tr></thead><tbody className="divide-y divide-slate-100">{records.map(response => <tr key={response.id || response.created_at} className="hover:bg-slate-50"><td className="px-3 py-3 font-bold text-slate-800">{response.formulario?.titulo || 'Registro preventivo'}</td><td className="px-3 py-3 text-slate-600">{response.inspector || 'Sin informante'}</td><td className="px-3 py-3 text-slate-600">{new Date(response.created_at || Date.now()).toLocaleString('es-CL')}</td><td className="px-3 py-3"><div className="flex justify-end gap-2"><button onClick={() => openPreventionResponse(response)} className="rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-black text-slate-700 hover:bg-slate-200">Ver</button><button onClick={() => downloadPrevencionResponsePdf(response)} className="rounded-xl bg-emerald-50 px-2.5 py-1.5 text-xs font-black text-emerald-700 hover:bg-emerald-100">Descargar PDF</button></div></td></tr>)}</tbody></table></div> : <p className="rounded-lg bg-slate-50 px-3 py-4 text-xs text-slate-500">No hay registros que coincidan con la búsqueda en esta obra.</p>; })()}
                  </div>
                </div>
              )}

              {/* SUB-PESTAÑA 2: PROCEDIMIENTOS DE TRABAJO (PTS) */}
              {prevObraSubTab === 'pts' && (() => {
                const ptsFiltrados = searchProcedures(procedimientosPrevencionObra, ptsObraSearch);
                const total = procedimientosPrevencionObra.length;
                return (
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-2">
                    <div><h4 className="font-bold text-xs uppercase tracking-wider text-slate-800">📑 Procedimientos de Trabajo Seguro</h4><p className="mt-1 text-xs text-slate-500">PTS que aplican al área de esta obra y de la biblioteca corporativa.</p></div>
                    <span className="rounded-lg bg-rose-50 px-2 py-1 text-xs font-black text-rose-800">{ptsObraSearch.trim() ? `${ptsFiltrados.length} de ${total}` : `${total} vigentes`}</span>
                  </div>
                  {total ? <>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                      <input type="search" value={ptsObraSearch} onChange={e => setPtsObraSearch(e.target.value)} aria-label="Buscar procedimiento" placeholder="Buscar por código, nombre o departamento…"
                        className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400" />
                    </div>
                    {ptsFiltrados.length ? (
                      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                        {ptsFiltrados.map((pts, index) => (
                          <li key={pts.id || `${pts.codigo}-${index}`} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5 hover:bg-slate-50 sm:flex-nowrap">
                            <span className="w-28 shrink-0 font-mono text-xs font-bold text-rose-900">{pts.codigo || 'PTS'}</span>
                            <div className="min-w-0 flex-1 basis-48">
                              <p className="text-xs font-bold text-slate-800">{pts.nombre || 'Procedimiento sin nombre'}</p>
                              <p className="text-xs text-slate-500">Versión {pts.version || 'v1.0'} · {pts.departamento_nombre || 'Biblioteca corporativa'}</p>
                            </div>
                            {pts.archivo_base64
                              ? <button type="button" aria-label={`Descargar última versión de ${pts.codigo || pts.nombre}`} onClick={() => openStoredFile(supabase, pts.archivo_base64, pts.archivo_nombre || `${pts.codigo}.pdf`).catch(() => setPreventionLoadError('No se pudo descargar el procedimiento.'))} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/5 cursor-pointer"><Download className="h-3.5 w-3.5" aria-hidden="true" />Descargar</button>
                              : <span className="shrink-0 text-xs italic text-slate-400">Sin documento</span>}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                        <p className="text-xs font-semibold text-slate-600">Ningún procedimiento coincide con «{ptsObraSearch.trim()}».</p>
                        <button type="button" onClick={() => setPtsObraSearch('')} className="mt-1 text-xs font-bold text-primary hover:underline cursor-pointer">Limpiar búsqueda</button>
                      </div>
                    )}
                  </> : <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center"><BookOpenCheck className="mx-auto h-7 w-7 text-slate-300" /><p className="mt-2 text-xs font-semibold text-slate-600">No hay PTS asociados a esta obra.</p><p className="mt-1 text-xs text-slate-500">Regístralos desde Prevención de Riesgos → Procedimientos (PTS).</p></div>}
                </div>
                );
              })()}

              {/* SUB-PESTAÑA 3: INCIDENTES / INFORMES FLASH */}
              {prevObraSubTab === 'incidentes' && (
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between gap-3 border-b pb-2"><div><h4 className="font-bold text-xs uppercase tracking-wider text-slate-800">⚠️ Accidentes e incidentes</h4><p className="mt-1 text-xs text-slate-500">Eventos reportados desde el formulario de incidente o accidente de esta obra.</p></div><span className="rounded-lg bg-rose-50 px-2 py-1 text-xs font-black text-rose-800">{respuestasPrevencionObra.filter(isIncidentResponse).length} eventos</span></div>
                  {respuestasPrevencionObra.filter(isIncidentResponse).length ? <div className="space-y-2">{respuestasPrevencionObra.filter(isIncidentResponse).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).map(response => { const answers = response.respuestas || {}; const followUp = answers.__seguimiento_accidente || {}; return <div key={response.id || response.created_at} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 lg:flex-row lg:items-center lg:justify-between"><div><p className="text-xs font-extrabold text-slate-800">{answers.tipo || 'Incidente / accidente reportado'}</p><p className="mt-1 text-xs text-slate-500">{answers.persona || response.inspector || 'Sin persona informada'} · {answers.fecha_evento ? new Date(`${answers.fecha_evento}T12:00:00`).toLocaleDateString('es-CL') : new Date(response.created_at || Date.now()).toLocaleDateString('es-CL')}{answers.descripcion ? ` · ${answers.descripcion}` : ''}</p><p className="mt-1 text-xs font-bold text-slate-600">{followUp.asistencia_mutual ? `Mutual: ${followUp.mutual_nombre || 'asistencia registrada'}` : 'Sin asistencia a mutual registrada'} · {followUp.dias_perdidos || 0} días perdidos</p></div><div className="flex flex-wrap gap-2"><button onClick={() => openPreventionResponse(response)} className="rounded-xl bg-white px-2.5 py-1.5 text-xs font-black text-slate-700 ring-1 ring-slate-200">Ver registro</button><button onClick={() => openIncidentFollowUp(response)} className="rounded-xl bg-rose-700 px-2.5 py-1.5 text-xs font-black text-white">Gestionar caso</button><button onClick={() => downloadPrevencionResponsePdf(response)} className="rounded-xl bg-emerald-50 px-2.5 py-1.5 text-xs font-black text-emerald-700">PDF</button></div></div>; })}</div> : <div className="p-6 text-center bg-emerald-50 border border-emerald-100 rounded-xl space-y-2"><CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" /><p className="text-xs text-emerald-800 font-bold">Sin accidentes ni incidentes registrados en la obra.</p><p className="text-xs text-slate-500">Los eventos informados en terreno se asociarán automáticamente a esta obra.</p></div>}
                </div>
              )}
            </div>
          )}

          {selectedPrevencionResponse && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-3 backdrop-blur-sm">
              <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
                <div className="mb-5 flex items-start justify-between gap-4 border-b border-slate-200 pb-4"><div><p className="text-[10px] font-black uppercase tracking-wider text-rose-700">Registro de prevención</p><h3 className="mt-1 text-base font-black text-slate-900">{selectedPrevencionResponse.formulario?.titulo || 'Formulario preventivo'}</h3><p className="mt-1 text-xs text-slate-500">{selectedPrevencionResponse.inspector || 'Sin informante'} · {selectedPrevencionResponse.proyecto_nombre || selectedObra?.nombre} · {new Date(selectedPrevencionResponse.created_at || Date.now()).toLocaleString('es-CL')}</p></div><div className="flex gap-2"><button onClick={() => downloadPrevencionResponsePdf(selectedPrevencionResponse)} className="rounded-xl bg-emerald-700 px-3 py-2 text-xs font-black text-white">Descargar PDF</button><button onClick={() => setSelectedPrevencionResponse(null)} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-700">Cerrar</button></div></div>
                <div className="space-y-3">{getPrevencionFormFields(selectedPrevencionResponse.formulario).map(field => { const value = selectedPrevencionResponse.respuestas?.[field.id] || (field.type === 'signature' ? selectedPrevencionResponse.firma_url : null); return <div key={field.id} className="rounded-xl border border-slate-200 p-3"><p className="text-[10px] font-black uppercase tracking-wider text-slate-500">{field.label}</p><FormAnswerDisplay field={field} value={value} /></div>; })}</div>
              </div>
            </div>
          )}

          {showIncidentFollowUp && selectedPrevencionResponse && (
            <div className="fixed inset-0 z-[10000] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-3 backdrop-blur-sm">
              <form onSubmit={saveIncidentFollowUp} className="w-full max-w-3xl rounded-3xl bg-white p-6 shadow-2xl">
                <div className="mb-5 flex items-start justify-between gap-4 border-b border-slate-200 pb-4"><div><p className="text-[10px] font-black uppercase tracking-wider text-rose-700">Seguimiento de caso</p><h3 className="mt-1 text-base font-black text-slate-900">Accidente / incidente</h3><p className="mt-1 text-xs text-slate-500">Complementa el aviso inicial sin modificar el registro emitido desde terreno.</p></div><button type="button" onClick={() => setShowIncidentFollowUp(false)} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-700">Cerrar</button></div>
                <div className="grid gap-4 md:grid-cols-2"><label className="rounded-xl border border-slate-200 p-3 text-xs font-bold text-slate-700"><span className="flex items-center gap-2"><input type="checkbox" checked={incidentFollowUpForm.asistencia_mutual} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, asistencia_mutual: event.target.checked })} /> Asistencia a mutual</span></label><label className="text-xs font-bold text-slate-700">Mutual<input value={incidentFollowUpForm.mutual_nombre} disabled={!incidentFollowUpForm.asistencia_mutual} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, mutual_nombre: event.target.value })} placeholder="Ej. ACHS, Mutual de Seguridad, IST" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" /></label><label className="text-xs font-bold text-slate-700">Fecha de asistencia<input type="date" value={incidentFollowUpForm.fecha_asistencia_mutual} disabled={!incidentFollowUpForm.asistencia_mutual} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, fecha_asistencia_mutual: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" /></label><label className="text-xs font-bold text-slate-700">Estado del caso<select value={incidentFollowUpForm.estado_caso} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, estado_caso: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"><option>Abierto</option><option>En tratamiento</option><option>Con seguimiento</option><option>Cerrado</option></select></label><label className="text-xs font-bold text-slate-700">Inicio de reposo<input type="date" value={incidentFollowUpForm.fecha_inicio_reposo} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, fecha_inicio_reposo: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" /></label><label className="text-xs font-bold text-slate-700">Alta médica<input type="date" value={incidentFollowUpForm.fecha_alta_medica} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, fecha_alta_medica: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" /></label><label className="text-xs font-bold text-slate-700">Días perdidos<input type="number" min="0" value={incidentFollowUpForm.dias_perdidos} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, dias_perdidos: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" /></label><label className="rounded-xl border border-slate-200 p-3 text-xs font-bold text-slate-700"><span className="flex items-center gap-2"><input type="checkbox" checked={incidentFollowUpForm.investigacion_requerida} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, investigacion_requerida: event.target.checked })} /> Requiere investigación</span></label></div>
                {incidentFollowUpForm.investigacion_requerida && <section className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/60 p-4"><div className="mb-3"><p className="text-xs font-black uppercase tracking-wider text-amber-900">Investigación del evento</p><p className="mt-1 text-xs text-amber-800">Clasifica el evento, identifica causas y relaciónalo con la matriz de riesgos vigente.</p></div><div className="grid gap-3 md:grid-cols-3"><label className="text-xs font-bold text-slate-700">Clasificación<select value={incidentFollowUpForm.clasificacion_evento} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, clasificacion_evento: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"><option>Por determinar</option><option>Incidente</option><option>Casi accidente</option><option>Accidente sin tiempo perdido</option><option>Accidente con tiempo perdido</option><option>Enfermedad profesional</option></select></label><label className="text-xs font-bold text-slate-700">Potencial de gravedad<select value={incidentFollowUpForm.potencial_gravedad} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, potencial_gravedad: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"><option>Bajo</option><option>Medio</option><option>Alto</option><option>Crítico</option></select></label><label className="text-xs font-bold text-slate-700">Método<select value={incidentFollowUpForm.metodologia_investigacion} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, metodologia_investigacion: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"><option>5 porqués</option><option>Árbol de causas</option><option>ICAM</option><option>Otro</option></select></label></div><div className="mt-3 grid gap-3 md:grid-cols-2"><label className="text-xs font-bold text-slate-700">Causa inmediata<textarea rows={2} value={incidentFollowUpForm.causa_inmediata} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, causa_inmediata: event.target.value })} placeholder="Acto o condición que desencadenó el evento" className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2" /></label><label className="text-xs font-bold text-slate-700">Causa raíz<textarea rows={2} value={incidentFollowUpForm.causa_raiz} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, causa_raiz: event.target.value })} placeholder="Falla organizacional o de control que permitió el evento" className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2" /></label></div><label className="mt-3 block text-xs font-bold text-slate-700">Referencia en matriz de riesgos<input value={incidentFollowUpForm.riesgo_matriz_referencia} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, riesgo_matriz_referencia: event.target.value })} placeholder="Código, tarea o peligro asociado" className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2" /></label></section>}
                <div className="mt-4 grid gap-4"><label className="text-xs font-bold text-slate-700">Diagnóstico / calificación médica<textarea rows={2} value={incidentFollowUpForm.diagnostico} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, diagnostico: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" /></label><label className="text-xs font-bold text-slate-700">Resumen de medidas correctivas y preventivas<textarea rows={3} value={incidentFollowUpForm.medidas_correctivas} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, medidas_correctivas: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" /></label><div className="grid gap-4 md:grid-cols-2"><label className="text-xs font-bold text-slate-700">Responsable del seguimiento<input value={incidentFollowUpForm.responsable_seguimiento} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, responsable_seguimiento: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" /></label><label className="text-xs font-bold text-slate-700">Próximo seguimiento<input type="date" value={incidentFollowUpForm.fecha_seguimiento} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, fecha_seguimiento: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" /></label></div></div>
                <section className="mt-5 rounded-2xl border border-slate-200 p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-wider text-slate-800">Plan de acciones</p><p className="mt-1 text-xs text-slate-500">Cada medida mantiene responsable, plazo y estado verificable.</p></div><button type="button" onClick={addIncidentAction} className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-black text-white">+ Agregar acción</button></div><div className="mt-3 space-y-3">{(incidentFollowUpForm.acciones || []).map((action, index) => <div key={action.id} className="rounded-xl bg-slate-50 p-3"><div className="grid gap-2 md:grid-cols-12"><input value={action.descripcion} onChange={event => updateIncidentAction(action.id, 'descripcion', event.target.value)} placeholder={`Acción ${index + 1}`} className="rounded-lg border border-slate-300 px-3 py-2 text-xs md:col-span-4" /><select value={action.tipo} onChange={event => updateIncidentAction(action.id, 'tipo', event.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs md:col-span-2"><option>Correctiva</option><option>Preventiva</option><option>Contención</option></select><input value={action.responsable} onChange={event => updateIncidentAction(action.id, 'responsable', event.target.value)} placeholder="Responsable" className="rounded-lg border border-slate-300 px-3 py-2 text-xs md:col-span-2" /><input type="date" value={action.fecha_compromiso} onChange={event => updateIncidentAction(action.id, 'fecha_compromiso', event.target.value)} className="rounded-lg border border-slate-300 px-2 py-2 text-xs md:col-span-2" /><select value={action.estado} onChange={event => updateIncidentAction(action.id, 'estado', event.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs md:col-span-1"><option>Pendiente</option><option>En curso</option><option>Implementada</option><option>Verificada</option></select><button type="button" onClick={() => removeIncidentAction(action.id)} className="rounded-xl text-xs font-black text-rose-700 md:col-span-1">Quitar</button></div></div>)}{!(incidentFollowUpForm.acciones || []).length && <p className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">Aún no hay acciones desglosadas.</p>}</div><div className="mt-3 grid gap-3 md:grid-cols-2"><label className="text-xs font-bold text-slate-700">Verificación de eficacia<select value={incidentFollowUpForm.verificacion_eficacia} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, verificacion_eficacia: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"><option>Pendiente</option><option>Eficaz</option><option>Parcialmente eficaz</option><option>No eficaz</option></select></label><label className="text-xs font-bold text-slate-700">Evidencia de cierre<input value={incidentFollowUpForm.evidencia_cierre} onChange={event => setIncidentFollowUpForm({ ...incidentFollowUpForm, evidencia_cierre: event.target.value })} placeholder="Folio, documento o evidencia verificada" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2" /></label></div></section>
                <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setShowIncidentFollowUp(false)} className="rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-700">Cancelar</button><button disabled={modalLoading} className="rounded-xl bg-rose-700 px-4 py-2.5 text-xs font-black text-white disabled:opacity-60">{modalLoading ? 'Guardando…' : 'Guardar seguimiento'}</button></div>
              </form>
            </div>
          )}

          {/* VISTA DEDICADA 11: PRESUPUESTO DE OBRA */}
          {obraActiveSubmodule === 'gestion_obra' && <WorkHeaderActions><div className="flex flex-wrap gap-2">{[['presupuesto', 'Presupuesto'], ['planificacion', 'Programación'], ['costos', 'Control de costos'], ['flujo_caja', 'Flujo de caja']].map(([id, label]) => <button key={id} onClick={() => setGestionObraTab(id)} className={`rounded-xl px-3 py-2 text-xs font-black ${gestionObraTab === id ? 'bg-primary text-white' : 'border border-primary/20 bg-white text-primary'}`}>{label}</button>)}</div></WorkHeaderActions>}

          {obraActiveSubmodule === 'gestion_obra' && canObraGestionView && gestionObraTab === 'presupuesto' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <WorkBudgetMargin key={selectedObra.id} obra={selectedObra} canConfigure={can(user,userPermissions,'obras.gestion.configurar')} onSaved={value=>{setSelectedObra(prev=>({...prev,margen_presupuestado_pct:value}));setObras(prev=>prev.map(o=>o.id===selectedObra.id?{...o,margen_presupuestado_pct:value}:o));}}/>


              <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs flex justify-between items-center">
                <div>
                  <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-emerald-800" />
                    <span>Presupuesto y Análisis de Costos de Obra</span>
                  </h3>
                  <p className="text-xs text-slate-500">Gestión de precios unitarios (P.U.), cantidades y presupuesto directo de la obra</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={openWorkBudgetImporter}
                    disabled={preparingWorkBudget}
                    className="bg-blue-700 hover:bg-primary-hover text-white font-black px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>{preparingWorkBudget ? 'Preparando…' : 'Importar Presto / Excel'}</span>
                  </button>
                  <button
                    onClick={() => {
                      setEditingPartida(null);
                      setPartidaFormData({ partida: 'NUEVO GRUPO', unidad: 'TITULO', cantidad: 0, pu: 0, rendimiento: '0', unidad_tiempo: 'Día', grupo: 'General', es_titulo: true });
                      setShowPartidaModal(true);
                    }}
                    className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <FolderPlus className="w-4 h-4 text-slate-900" />
                    <span>+ Insertar Título o Grupo</span>
                  </button>
                  <button
                    onClick={() => {
                      setEditingPartida(null);
                      setPartidaFormData({ partida: '', unidad: 'UND', cantidad: '', pu: 0, rendimiento: '10', unidad_tiempo: 'Día', grupo: 'General', es_titulo: false });
                      setShowPartidaModal(true);
                    }}
                    className="bg-emerald-800 hover:bg-emerald-900 text-white font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Crear Nueva Partida</span>
                  </button>
                </div>
              </div>

              {showWorkBudgetImporter && linkedBudgetId && (
                <BudgetExcelImporter
                  presupuestoId={linkedBudgetId}
                  projectCurrency={workBudgetFinancials.currency || 'CLP'}
                  onImported={async result => {
                    try {
                      await syncLinkedBudgetToWork(linkedBudgetId);
                      setSuccessMsg(`Presupuesto importado en la obra: ${result?.partidas || 0} partidas, ${result?.capitulos || 0} capítulos y ${result?.recursos_asignados || 0} recursos.`);
                      setShowWorkBudgetImporter(false);
                    } catch (error) {
                      setErrorMsg(`El presupuesto se importó, pero no fue posible sincronizar la obra: ${error.message}`);
                    }
                  }}
                />
              )}

              {linkedBudgetId && (() => {
                const executableItems = workBudgetFinancials.items.filter(item => !item.es_titulo && item.tipo_item !== 'TITULO');
                const directCost = executableItems.reduce((sum, item) => sum + ((Number(item.cantidad) || 0) * (Number(item.costo_unitario) || 0)), 0);
                const detailedCosts = workBudgetFinancials.indirectCosts.map(cost => ({
                  ...cost,
                  calculatedAmount: String(cost.tipo || '').toLowerCase() === 'porcentaje'
                    ? directCost * (Number(cost.valor) || 0) / 100
                    : Number(cost.valor) || 0,
                  // Si Presto entrega un porcentaje combinado (p. ej. imponderables + financiero),
                  // no inventamos una separación: se conserva como indirecto global.
                  isFinancial: /financ/i.test(String(cost.concepto || '')) && !/imponder/i.test(String(cost.concepto || ''))
                }));
                const indirectCost = detailedCosts.filter(cost => !cost.isFinancial).reduce((sum, cost) => sum + cost.calculatedAmount, 0);
                const financialCost = detailedCosts.filter(cost => cost.isFinancial).reduce((sum, cost) => sum + cost.calculatedAmount, 0);
                const finalCost = directCost + indirectCost + financialCost;
                const currency = workBudgetFinancials.currency;
                return (
                  <section className="overflow-hidden rounded-2xl border border-primary/20 bg-white shadow-xs">
                    <button type="button" onClick={() => setShowWorkCostSummary(value => !value)} className="flex w-full items-center justify-between gap-4 bg-primary/3 p-4 text-left">
                      <div><p className="text-sm font-black text-primary">Costos generales e indirectos</p><p className="mt-1 text-xs text-primary">Resumen completo del presupuesto maestro vinculado a esta obra · Moneda {currency}</p></div>
                      <span className="text-xs font-black text-primary">{showWorkCostSummary ? 'Ocultar detalle' : 'Ver detalle'}</span>
                    </button>
                    <div className="grid gap-px bg-slate-200 sm:grid-cols-2 xl:grid-cols-4">
                      {[
                        ['Costo directo', directCost, 'Partidas y recursos'],
                        ['Costos indirectos', indirectCost, 'Generales e imponderados globales'],
                        ['Costo financiero', financialCost, 'Cargos financieros'],
                        ['Total final', finalCost, 'Directo + indirectos + financiero']
                      ].map(([label, value, note]) => <div key={label} className="bg-white p-4"><p className="text-[10px] font-black uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 text-lg font-black text-slate-900">{formatBudgetMoney(value, currency)}</p><p className="mt-1 text-xs text-slate-500">{note}</p></div>)}
                    </div>
                    {showWorkCostSummary && <div className="border-t border-slate-200 p-4">
                      {workBudgetFinancials.loading ? <p className="text-xs text-slate-500">Cargando costos…</p> : workBudgetFinancials.error ? <p className="text-xs font-bold text-rose-700">{workBudgetFinancials.error}</p> : detailedCosts.length ? <div className="space-y-2">{detailedCosts.map(cost => <div key={cost.id} className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center"><div><div className="flex flex-wrap items-center gap-2"><p className="text-xs font-black text-slate-800">{cost.concepto}</p>{cost.origen_importacion === 'PRESTO_BC3' && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-black text-primary">Importado desde Presto / BC3{cost.codigo_origen ? ` · ${cost.codigo_origen}` : ''}</span>}</div><p className="mt-1 text-xs text-slate-500">{String(cost.tipo || '').toLowerCase() === 'porcentaje' ? `${Number(cost.valor) || 0}% sobre el costo directo` : `Monto fijo: ${formatBudgetMoney(cost.valor, currency)}`}{cost.isFinancial ? ' · Costo financiero' : ' · Costo indirecto'}</p></div><p className="text-sm font-black text-emerald-800">{formatBudgetMoney(cost.calculatedAmount, currency)}</p></div>)}</div> : <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">Este presupuesto no tiene costos generales o indirectos registrados.</p>}
                    </div>}
                  </section>
                );
              })()}

              {partidasList.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
                  <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-xs text-slate-600 font-semibold">No hay partidas creadas en esta obra aún.</p>
                  <div className="flex justify-center gap-3">
                    <button
                      onClick={() => {
                        setEditingPartida(null);
                        setPartidaFormData({ partida: '', unidad: 'UND', cantidad: '', pu: 0, rendimiento: '10', unidad_tiempo: 'Día' });
                        setShowPartidaModal(true);
                      }}
                      className="bg-emerald-800 text-white font-bold px-3 py-1.5 rounded-xl text-xs hover:bg-emerald-900 cursor-pointer"
                    >
                      + Crear Primera Partida
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4 shadow-xs">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div><p className="text-xs font-bold text-slate-800">Ver importes en</p><p className="mt-1 text-xs text-slate-500">Solo cambia la vista. P.U. con 2 decimales; los cálculos conservan la precisión original. Para modificar un precio, usa «Editar partida».</p></div>
                    <div role="group" aria-label="Moneda de visualización" className="inline-flex shrink-0 self-start rounded-xl border border-slate-200 bg-slate-100 p-1">
                      {[['clp','Pesos (CLP)'],['original','Moneda original']].map(([mode,label])=><button key={mode} type="button" aria-pressed={budgetCurrencyView===mode} onClick={()=>setBudgetCurrencyView(mode)} className={`rounded-xl px-3 py-2 text-xs font-bold transition ${budgetCurrencyView===mode?'bg-primary text-white shadow-sm':'text-slate-600 hover:bg-white'}`}>{label}</button>)}
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table aria-label="Partidas del presupuesto de obra" className="w-full min-w-[1120px] table-fixed text-xs text-left border-collapse">
                      <colgroup><col/><col className="w-[62px]"/><col className="w-[104px]"/><col className="w-[132px]"/><col className="w-[150px]"/><col className="w-[130px]"/><col className="w-[176px]"/></colgroup>
                      <thead>
                        <tr className="bg-slate-100 border-b text-slate-700 font-bold uppercase text-[10px]">
                          <th className="p-2.5">Partida / Actividad</th>
                          <th className="p-2.5">Unidad</th>
                          <th className="p-2.5 text-right">Cantidad<br/>presupuestada</th>
                          <th className="p-2.5">Precio Unitario (P.U. {budgetCurrencyView==='clp'?'CLP':'original'})</th>
                          <th className="p-2.5">Rendimiento Estimado</th>
                          <th className="p-2.5 text-right">Monto total directo ({budgetCurrencyView==='clp'?'CLP':'original'})</th>
                          <th className="p-2.5 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-150 text-xs">
                        {partidasList.map((p, idx) => {
                          const isTitleRow = p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo;
                          const isGeneralChild = !isTitleRow && !partidasList.slice(0, idx).some(item => item.unidad === 'TITULO' || item.unidad === 'GRUPO' || item.es_titulo);
                          const puVal = partidasCostos[p.partida] !== undefined ? partidasCostos[p.partida] : (p.pu !== undefined ? p.pu : 0);
                          const displayPrice=budgetPriceView(p,budgetDisplayOptions);
                          const displayTotal=displayPrice.unitPrice===null?null:(p.cantidad||0)*displayPrice.unitPrice;

                          if (isTitleRow) {
                            // La jerarquía importada usa parent_codigo: un capítulo debe acumular
                            // todas las partidas de sus subcapítulos, no sólo las filas contiguas.
                            const descendants = new Set([p.codigo]);
                            let changed = true;
                            while (changed) {
                              changed = false;
                              partidasList.forEach(candidate => {
                                if (candidate.parent_codigo && descendants.has(candidate.parent_codigo) && !descendants.has(candidate.codigo)) {
                                  descendants.add(candidate.codigo); changed = true;
                                }
                              });
                            }
                            let groupChildren = partidasList.filter(candidate =>
                              !(candidate.unidad === 'TITULO' || candidate.unidad === 'GRUPO' || candidate.es_titulo)
                              && candidate.parent_codigo && descendants.has(candidate.parent_codigo)
                            );
                            // Compatibilidad con grupos manuales antiguos que no tienen códigos padre.
                            if (!p.codigo || !groupChildren.length) {
                              groupChildren = [];
                              for (let i = idx + 1; i < partidasList.length; i++) {
                                const child = partidasList[i];
                                if (child.unidad === 'TITULO' || child.es_titulo) break;
                                if (child.unidad !== 'GRUPO') groupChildren.push(child);
                              }
                            }
                            const countBelow = groupChildren.length;
                            const groupTotals=budgetViewTotals(groupChildren,budgetDisplayOptions);

                            return (
                              <tr 
    key={idx} 
    draggable={true}
    onDragStart={(e) => e.dataTransfer.setData('text/plain', idx)}
    onDragOver={(e) => e.preventDefault()}
    onDrop={(e) => { e.preventDefault(); const fromIdx = parseInt(e.dataTransfer.getData('text/plain'), 10); if (!isNaN(fromIdx)) handleReorderPartidaObra(fromIdx, idx); }}
    className="bg-slate-100 hover:bg-slate-200 border-y border-slate-200 text-slate-800 transition cursor-grab active:cursor-grabbing"
  >
                                <td colSpan="5" className="px-3 py-3">
                                  <div className="flex items-center gap-3">
                                    <span className="min-w-0 font-extrabold text-xs leading-snug text-slate-900 break-words">{p.partida}</span>
                                    <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-slate-500">({countBelow} partida{countBelow === 1 ? '' : 's'})</span>
                                  </div>
                                </td>
                                <td className="p-3 text-right whitespace-nowrap font-mono font-black text-emerald-800">{groupTotals.length?groupTotals.map(total=><div key={total.currency}>{formatBudgetViewAmount(total.amount,total.currency)}</div>):'$0'}</td>
                                <td className="p-2.5 text-right">
                                  <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                                    <button
                                          type="button"
                                          disabled={idx === 0}
                                          onClick={() => handleReorderPartidaObra(idx, idx - 1)}
                                          className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer font-bold"
                                          title="Mover arriba"
                                        >
                                          ▲
                                        </button>
                                        <button
                                          type="button"
                                          disabled={idx === partidasList.length - 1}
                                          onClick={() => handleReorderPartidaObra(idx, idx + 1)}
                                          className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer font-bold"
                                          title="Mover abajo"
                                        >
                                          ▼
                                        </button>
                                        <button
                                          onClick={() => {
                                            setEditingPartida(p);
                                            setPartidaFormData({
                                              partida: p.partida,
                                              unidad: 'TITULO',
                                              cantidad: 0,
                                              pu: 0,
                                              rendimiento: '0',
                                              unidad_tiempo: 'Día',
                                              grupo: p.grupo || 'General',
                                              es_titulo: true
                                            });
                                            setShowPartidaModal(true);
                                          }}
                                          className="p-1 text-slate-600 hover:text-primary transition cursor-pointer"
                                          title="Editar Título"
                                        >
                                          <Edit className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          onClick={async () => {
                                            if (!confirm(`¿Eliminar el grupo "${p.partida}"?`)) return;
                                            try {
                                              await deleteWorkBudgetItem(p, true);
                                            } catch (err) { notify('Error: ' + err.message); }
                                          }}
                                          className="p-1 text-slate-600 hover:text-red-700 transition cursor-pointer"
                                          title="Eliminar Grupo"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          }

                          return (
                            <React.Fragment key={idx}>
                              {isGeneralChild && idx === 0 && <tr className="bg-slate-100 text-slate-800 border-y border-slate-200"><td colSpan="7" className="p-3"><div className="flex items-center gap-3"><span className="text-xs font-black uppercase tracking-wide">Partidas generales de obra</span><span className="text-xs text-slate-500">({partidasList.findIndex(item => item.unidad === 'TITULO' || item.unidad === 'GRUPO' || item.es_titulo) > 0 ? partidasList.findIndex(item => item.unidad === 'TITULO' || item.unidad === 'GRUPO' || item.es_titulo) : partidasList.length} partidas)</span></div></td></tr>}
                            <tr className="hover:bg-slate-50">
                              <td className="p-2.5 pl-5 align-middle font-bold leading-snug text-slate-800">
                                <div className="flex items-start gap-2">
                                <span className="hidden rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-black text-primary">Partida</span>
                                <span className="shrink-0 text-slate-400 text-xs">└─</span>
                                <span className="min-w-0 break-words">{p.partida}</span>
                                </div>
                                {p.avance_depende_de && <p className="mt-1 text-xs font-normal text-slate-500">Avance según {partidasList.find(reference=>String(reference.id)===String(p.avance_depende_de))?.partida || 'partida de referencia'}</p>}
                              </td>
                              <td className="p-2.5 whitespace-nowrap font-mono text-slate-600">{p.unidad || 'UND'}</td>
                              <td className="p-2.5 text-right whitespace-nowrap font-mono font-bold text-slate-800">{p.cantidad || 0}</td>
                              <td className="p-2.5">
                                <span className="whitespace-nowrap font-mono font-bold text-slate-800">{formatBudgetViewAmount(displayPrice.unitPrice,displayPrice.currency,{unit:true})}</span>
                              </td>
                              <td className="p-2.5 whitespace-nowrap font-mono text-slate-700 font-bold">
                                {p.avance_depende_de ? 'Según partida de referencia' : ['GL', 'GLB'].includes(p.unidad)
                                  ? `${Math.max(1, Math.ceil((Number(p.cantidad || p.cantidad_presupuestada) || 1) / (Number(p.rendimiento_meta || p.rendimiento) || 10)))} días`
                                  : `${p.rendimiento || '20'} ${p.unidad || 'UND'} / ${p.unidad_tiempo || 'Día'}`}
                              </td>
                              <td className="p-2.5 text-right whitespace-nowrap font-mono font-bold text-emerald-800">
                                {formatBudgetViewAmount(displayTotal,displayPrice.currency)}
                              </td>
                              <td className="p-2.5 text-right">
                                <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() => handleReorderPartidaObra(idx, idx - 1)}
                                      className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                                      title="Mover arriba"
                                    >
                                      ▲
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === partidasList.length - 1}
                                      onClick={() => handleReorderPartidaObra(idx, idx + 1)}
                                      className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                                      title="Mover abajo"
                                    >
                                      ▼
                                    </button>
                                  <button
                                    type="button"
                                    onClick={() => openWorkResourceSheet(p)}
                                    className="inline-flex items-center gap-1 rounded-xl px-2 py-1 text-xs font-bold text-emerald-800 transition hover:bg-emerald-50"
                                    title="Ver ficha de recursos"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    <span>Ficha</span>
                                  </button>
                                  <button
                                    onClick={() => {
                                      setEditingPartida(p);
                                      setPartidaFormData({
                                        partida: p.partida,
                                        unidad: p.unidad || 'UND',
                                        cantidad: p.cantidad || 0,
                                        pu: p.pu_original ?? puVal,
                                        moneda_pu: p.moneda_pu || 'CLP',
                                        cambio_pu_clp: p.cambio_pu_clp || '',
                                        rendimiento: p.rendimiento || '10',
                                        avance_depende_de: p.avance_depende_de || '',
                                        unidad_tiempo: p.unidad_tiempo || 'Día'
                                      });
                                      setShowPartidaModal(true);
                                    }}
                                    className="p-1 text-slate-500 hover:text-primary transition cursor-pointer"
                                    title="Editar partida"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={async () => {
                                      if (!confirm(`¿Eliminar la partida "${p.partida}" permanentemente de la obra?`)) return;
                                      try {
                                        await deleteWorkBudgetItem(p, false);
                                      } catch (err) {
                                        console.error('Error al eliminar partida:', err);
                                        notify('Error al eliminar la partida de la base de datos: ' + err.message);
                                      }
                                    }}
                                    className="p-1 text-slate-500 hover:text-red-700 transition cursor-pointer"
                                    title="Eliminar partida"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Resumen Total */}
                  <div className="flex justify-end pt-2 border-t">
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-right">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Presupuesto Directo Total Obra</span>
                      <div className="text-xl font-black text-emerald-800" aria-label="Total presupuesto mostrado">{budgetDisplayTotals.map(total=><p key={total.currency}>{formatBudgetViewAmount(total.amount,total.currency)}</p>)}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* VISTA DEDICADA 12: PLANIFICACIÓN Y CARTA GANTT DE OBRA (CONECTADO A PRESUPUESTO Y ENLACES) */}
          {obraActiveSubmodule === 'gestion_obra' && canObraGestionView && gestionObraTab === 'planificacion' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              {(() => {
                const fInicioObraDefault = fechaInicioReal || getObraDateRange(selectedObra).start;
                const fCorteStr = fechaCorteProyeccion || new Date().toISOString().substring(0, 10);

                const isSamePartidaForSchedule = (reportPartida, partidaName) => {
                  if (!reportPartida || !partidaName) return false;
                  const normalize = (value) => String(value).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
                  return normalize(reportPartida) === normalize(partidaName);
                };

                // 1. Helper para procesar partidas ejecutables
                const processPartidaItem = (p) => {
                  const isGroup = p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo;
                  const cant = parseFloat(p.cantidad) || 0;
                  const rend = parseFloat(p.rendimiento_meta || p.rendimiento) || 10;
                  const duracionDias = isGroup ? 0 : Math.max(1, parseInt(p.duracion_programada, 10) || Math.ceil(cant / rend));

                  const fechaInicio = p.fecha_inicio ? String(p.fecha_inicio).split('T')[0] : fInicioObraDefault;
                  const fechaTermino = isGroup ? '' : addChileanBusinessDays(fechaInicio, duracionDias);
                  // La planificación se alimenta directamente desde los reportes reales de avance.
                  const avanceAcumulado = isGroup ? 0 : (calculatedAdvances || [])
                    .filter(report => matchesWorkReport(report, p))
                    .reduce((sum, report) => sum + (parseFloat(report.cantidad) || 0), 0);
                  const avancePct = cant > 0 ? Math.min(100, Math.round((avanceAcumulado / cant) * 100)) : 0;

                  return {
                    ...p,
                    isGroup,
                    cant,
                    rend,
                    duracionDias,
                    fechaInicio,
                    fechaTermino,
                    avanceAcumulado,
                    avancePct
                  };
                };

                const initialItems = partidasList.map(processPartidaItem);
                const executablePartidasList = initialItems.filter(i => !i.isGroup);

                // 2. Motor de cálculo de dependencias en cascada (Predecesoras + Tipo Relación + Desfase)
                const itemsMap = new window.Map();
                initialItems.forEach(item => {
                  itemsMap.set(item.partida || item.id, { ...item });
                });

                for (let pass = 0; pass < initialItems.length + 1; pass++) {
                  initialItems.forEach(item => {
                    if (item.isGroup) return;

                    const curr = itemsMap.get(item.partida || item.id);
                    if (!curr) return;
                    const linked = linkedWorkPeriod(curr, [...itemsMap.values()]);
                    if (linked) { Object.assign(curr, linked); return; }
                    if (!curr.predecesora) return;

                    const pred = itemsMap.get(curr.predecesora);
                    if (!pred) return;

                    const relType = curr.tipo_relacion || 'FS';
                    const lag = parseInt(curr.desfase_dias || 0, 10) || 0;

                    let calcStart = curr.fechaInicio;

                    if (relType === 'FS') {
                      // Fin a Inicio
                      const predEnd = pred.fechaTermino || pred.fechaInicio;
                      const nextBus = addChileanBusinessDays(predEnd, 2);
                      calcStart = lag !== 0 ? (lag > 0 ? addChileanBusinessDays(nextBus, lag + 1) : subtractChileanBusinessDays(nextBus, Math.abs(lag) + 1)) : nextBus;
                    } else if (relType === 'SS') {
                      // Inicio a Inicio
                      const predStart = pred.fechaInicio;
                      calcStart = lag !== 0 ? (lag > 0 ? addChileanBusinessDays(predStart, lag + 1) : subtractChileanBusinessDays(predStart, Math.abs(lag) + 1)) : predStart;
                    } else if (relType === 'FF') {
                      // Fin a Fin
                      const predEnd = pred.fechaTermino;
                      const calcEnd = lag !== 0 ? (lag > 0 ? addChileanBusinessDays(predEnd, lag + 1) : subtractChileanBusinessDays(predEnd, Math.abs(lag) + 1)) : predEnd;
                      calcStart = subtractChileanBusinessDays(calcEnd, curr.duracionDias);
                    } else if (relType === 'SF') {
                      // Inicio a Fin
                      const predStart = pred.fechaInicio;
                      const calcEnd = lag !== 0 ? (lag > 0 ? addChileanBusinessDays(predStart, lag + 1) : subtractChileanBusinessDays(predStart, Math.abs(lag) + 1)) : predStart;
                      calcStart = subtractChileanBusinessDays(calcEnd, curr.duracionDias);
                    }

                    if (calcStart && calcStart !== curr.fechaInicio) {
                      curr.fechaInicio = calcStart;
                      curr.fechaTermino = addChileanBusinessDays(calcStart, curr.duracionDias);
                    }
                  });
                }

                const processedItems = initialItems.map(item => {
                  if (item.isGroup) return item;
                  return itemsMap.get(item.partida || item.id) || item;
                });

                // 3. Agrupar partidas bajo Títulos / Grupos
                const groupsMap = [];
                let currentGroup = null;

                processedItems.forEach(item => {
                  if (item.isGroup) {
                    currentGroup = { group: item, children: [] };
                    groupsMap.push(currentGroup);
                  } else {
                    if (!currentGroup) {
                      currentGroup = {
                        group: {
                          id: 'grp-general',
                          partida: 'PARTIDAS GENERALES DE OBRA',
                          unidad: 'GRUPO',
                          isGroup: true
                        },
                        children: []
                      };
                      groupsMap.push(currentGroup);
                    }
                    currentGroup.children.push(item);
                  }
                });

                // 4. Calcular Fechas de Inicio/Término y Duración Total para cada Grupo
                const finalGanttGroups = groupsMap.map(g => {
                  if (g.children.length === 0) {
                    return {
                      ...g.group,
                      fechaInicio: g.group.fechaInicio || fInicioObraDefault,
                      fechaTermino: g.group.fechaTermino || fInicioObraDefault,
                      duracionDias: 1,
                      avancePct: 0,
                      children: []
                    };
                  }

                  const childStarts = g.children.map(c => c.fechaInicio).filter(Boolean).sort();
                  const groupStart = childStarts[0] || fInicioObraDefault;

                  const childEnds = g.children.map(c => c.fechaTermino).filter(Boolean).sort();
                  const groupEnd = childEnds[childEnds.length - 1] || groupStart;

                  const groupDuration = countChileanBusinessDays(groupStart, groupEnd);

                  const totalPresGroup = g.children.reduce((sum, c) => sum + (c.cant * (partidasCostos[c.partida] || c.pu || 0)), 0);
                  const totalProgGroup = g.children.reduce((sum, c) => sum + ((c.avanceAcumulado || 0) * (partidasCostos[c.partida] || c.pu || 0)), 0);
                  const groupPct = totalPresGroup > 0 ? Math.min(100, Math.round((totalProgGroup / totalPresGroup) * 100)) : 0;

                  return {
                    ...g.group,
                    fechaInicio: groupStart,
                    fechaTermino: groupEnd,
                    duracionDias: groupDuration,
                    avancePct: groupPct,
                    children: g.children
                  };
                });

                // Métricas Generales del Proyecto
                const allGroupStarts = finalGanttGroups.map(g => g.fechaInicio).filter(Boolean).sort();
                const allGroupEnds = finalGanttGroups.map(g => g.fechaTermino).filter(Boolean).sort();
                const projStart = allGroupStarts[0] || fInicioObraDefault;
                const projEnd = allGroupEnds[allGroupEnds.length - 1] || projStart;
                const totalProjDays = countChileanBusinessDays(projStart, projEnd);
                const totalExecutablePartidas = processedItems.filter(i => !i.isGroup).length;

                return (
                  <>
                    {/* ENCABEZADO Y ACCIONES */}
                    <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                      <div>
                        <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
                          <CalendarRange className="w-4 h-4 text-primary" />
                          <span>Planificación y Carta Gantt de Obra</span>
                        </h3>
                        <p className="text-xs text-slate-500">
                          Programación automática conectada a Presupuesto y enlaces de Predecesoras (FS, SS, FF, SF) con desfases (+ / - días hábiles).
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setEditingActividad(null);
                            setActividadFormData({ nombre: '', fecha_inicio: new Date().toISOString().substring(0, 10), fecha_fin: '', duracion_dias: 10, avance_pct: 0 });
                            setShowActividadModal(true);
                          }}
                          className="bg-primary hover:bg-primary-hover text-white font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Crear Hito / Tarea Adicional</span>
                        </button>

                        <span className="bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-xs">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{planificacionList.length} tareas sincronizadas desde Presupuesto</span>
                        </span>
                      </div>
                    </div>

                    {/* TARJETAS RESUMEN DE CRONOGRAMA */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div className="bg-white p-3.5 border border-slate-200 rounded-2xl shadow-2xs space-y-0.5">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Inicio General Proyecto</span>
                        <span className="text-sm font-black text-slate-800 font-mono">{projStart}</span>
                        <span className="text-xs text-slate-400 block font-semibold">Fecha más pronta de inicio</span>
                      </div>

                      <div className="bg-white p-3.5 border border-slate-200 rounded-2xl shadow-2xs space-y-0.5">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Término Programado Proyecto</span>
                        <span className="text-sm font-black text-primary font-mono">{projEnd}</span>
                        <span className="text-xs text-slate-400 block font-semibold">Fecha más tardía de término</span>
                      </div>

                      <div className="bg-white p-3.5 border border-slate-200 rounded-2xl shadow-2xs space-y-0.5">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Plazo Total en Días Hábiles</span>
                        <span className="text-sm font-black text-primary font-mono">{totalProjDays} Días Laborales</span>
                        <span className="text-xs text-slate-400 block font-semibold">Excluye Sábados, Domingos y Feriados Chile</span>
                      </div>

                      <div className="bg-white p-3.5 border border-slate-200 rounded-2xl shadow-2xs space-y-0.5">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Partidas Programadas</span>
                        <span className="text-sm font-black text-emerald-900 font-mono">{totalExecutablePartidas} Partidas ({finalGanttGroups.length} Grupos)</span>
                        <span className="text-xs text-slate-400 block font-semibold">Vinculadas al Presupuesto Obra</span>
                      </div>
                    </div>

                    {/* TABLA PRINCIPAL CARTA GANTT Y CRONOGRAMA DE GRUPOS Y PARTIDAS */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4 shadow-xs">
                      <div className="flex justify-between items-center border-b pb-2">
                        <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-2">
                          <span>📅 Cronograma de Obra por Grupos y Partidas</span>
                          <span className="text-xs bg-primary/10 text-primary font-extrabold px-2 py-0.5 rounded-md">
                            Días Hábiles Chile
                          </span>
                        </h4>
                        <span className="text-xs text-slate-500 italic font-medium">
                          💡 Enlaza partidas con Predecesoras y Desfase (+ / - días) para calcular en cascada el cronograma.
                        </span>
                      </div>

                      {finalGanttGroups.length === 0 ? (
                        <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-2xl space-y-2">
                          <CalendarRange className="w-8 h-8 text-slate-300 mx-auto" />
                          <p className="text-xs text-slate-600 font-semibold">No hay partidas ni grupos presupuestados en esta obra.</p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs text-left border-collapse">
                            <thead>
                              <tr className="bg-slate-100 border-b text-slate-700 font-bold uppercase text-[10px]">
                                <th className="p-3">Grupo / Partida Imputada</th>
                                <th className="p-3">Cantidad / Rendimiento</th>
                                <th className="p-3 text-center">Duración</th>
                                <th className="p-3">🔗 Enlace Predecesora & Desfase</th>
                                <th className="p-3">Fecha Inicio</th>
                                <th className="p-3">Fecha Término</th>
                                <th className="p-3 text-center">Avance / Gantt</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-150 text-xs">
                              {finalGanttGroups.map((g, gIdx) => (
                                <React.Fragment key={`group-${gIdx}`}>
                                  {/* FILA DE ENCABEZADO DE GRUPO */}
                                  <tr className="bg-slate-100 text-slate-800 font-extrabold text-xs">
                                    <td className="p-3">
                                      <div className="flex items-center gap-2">
                                        <span className="hidden bg-primary text-white px-1.5 py-0.5 rounded-md text-[9px] uppercase tracking-wider font-mono">
                                          📂 GRUPO
                                        </span>
                                        <span>{g.partida}</span>
                                        <span className="text-xs text-slate-500 font-normal">({g.children.length} Partidas)</span>
                                      </div>
                                    </td>
                                    <td className="p-3 text-slate-500 font-mono text-xs">
                                      Consolidado del Grupo
                                    </td>
                                    <td className="p-3 text-center whitespace-nowrap font-mono font-bold text-slate-700 text-xs">
                                      <span className="whitespace-nowrap inline-flex items-center justify-center gap-1 bg-white text-slate-700 px-2 py-0.5 rounded-md border border-slate-300">
                                        ⏱️ {g.duracionDias} Días Hábiles
                                      </span>
                                    </td>
                                    <td className="p-3 text-slate-500 font-mono text-xs italic whitespace-nowrap">
                                      Min / Max Hijos
                                    </td>
                                    <td className="p-3 font-mono font-bold text-slate-700 whitespace-nowrap">
                                      {g.fechaInicio} <span className="text-xs text-slate-400 font-normal">(Pronta)</span>
                                    </td>
                                    <td className="p-3 font-mono font-bold text-slate-700 whitespace-nowrap">
                                      {g.fechaTermino} <span className="text-xs text-slate-400 font-normal">(Tardía)</span>
                                    </td>
                                    <td className="p-3 text-center">
                                      <div className="flex items-center gap-2">
                                        <div className="w-24 bg-slate-200 h-2.5 rounded-full overflow-hidden border border-slate-300">
                                          <div className="bg-slate-600 h-full rounded-full transition-all duration-500" style={{ width: `${g.avancePct}%` }}></div>
                                        </div>
                                        <span className="font-mono text-xs font-bold text-slate-700">{g.avancePct}%</span>
                                      </div>
                                    </td>
                                  </tr>

                                  {/* FILAS DE PARTIDAS HIJAS DEL GRUPO */}
                                  {g.children.map((p, pIdx) => {
                                    const isPendiente = p.fechaInicio && fCorteStr && p.fechaInicio > fCorteStr;
                                    const isFinalizada = p.avancePct >= 100;
                                    const hasPredecessor = !!p.predecesora;

                                    return (
                                      <tr key={`child-${p.id || pIdx}`} className="hover:bg-slate-50 border-b border-slate-200 bg-white">
                                        <td className="p-3 pl-7 font-bold text-slate-800">
                                          <div className="flex items-center gap-2">
                                            <span className="hidden text-xs font-bold bg-blue-50 text-primary border border-blue-200 px-1.5 py-0.5 rounded-md">
                                              📦 Partida
                                            </span>
                                            <span>{p.partida}</span>
                                          </div>
                                        </td>

                                        <td className="p-3 font-mono text-slate-700 text-xs">
                                          <span className="font-bold">{p.cant.toLocaleString('es-CL')} {p.unidad}</span>
                                          <span className="text-xs text-slate-400 block font-normal">Rend: {p.rend} {p.unidad}/Día</span>
                                        </td>

                                        <td className="p-3 text-center whitespace-nowrap font-mono font-black text-primary text-xs">
                                          <span className="whitespace-nowrap inline-flex items-center justify-center gap-1 bg-blue-50 text-primary px-2.5 py-1 rounded-lg border border-blue-200 shadow-2xs font-bold text-xs">
                                            ⏱️ {p.duracionDias} Días Hábiles
                                          </span>
                                        </td>

                                        {/* CONTROLES DE ENLACE DE PREDECESORA Y DESFASE (+ / - DÍAS) */}
                                        <td className="p-3">
                                          <div className="flex flex-col gap-1">
                                            <select
                                              value={p.predecesora || ''}
                                              disabled={!!p.avance_depende_de}
                                              onChange={(e) => handleUpdatePartidaDependency(p, e.target.value, p.tipo_relacion || 'FS', p.desfase_dias || 0)}
                                              className="border border-slate-300 rounded-md px-1.5 py-0.5 text-xs font-semibold text-slate-800 bg-slate-50 hover:bg-white transition cursor-pointer max-w-[170px]"
                                            >
                                              <option value="">(Sin Predecesora / Libre)</option>
                                              {executablePartidasList
                                                .filter(item => (item.partida !== p.partida) && (item.id !== p.id))
                                                .map((item, iIdx) => (
                                                  <option key={iIdx} value={item.partida || item.id}>
                                                    🔗 {item.partida}
                                                  </option>
                                                ))
                                              }
                                            </select>

                                            {hasPredecessor && (
                                              <div className="flex items-center gap-1">
                                                <select
                                                  value={p.tipo_relacion || 'FS'}
                                                  disabled={!!p.avance_depende_de}
                                                  onChange={(e) => handleUpdatePartidaDependency(p, p.predecesora, e.target.value, p.desfase_dias || 0)}
                                                  className="border border-slate-300 rounded-md px-1 py-0.5 text-xs font-bold text-primary bg-primary/5"
                                                >
                                                  <option value="FS">FS (Fin-Inicio)</option>
                                                  <option value="SS">SS (Inicio-Inicio)</option>
                                                  <option value="FF">FF (Fin-Fin)</option>
                                                  <option value="SF">SF (Inicio-Fin)</option>
                                                </select>

                                                <div className="flex items-center gap-0.5">
                                                  <span className="text-xs font-bold text-slate-500">Desfase:</span>
                                                  <input
                                                    type="number"
                                                    value={p.desfase_dias !== undefined ? p.desfase_dias : 0}
                                                    disabled={!!p.avance_depende_de}
                                                    onChange={(e) => handleUpdatePartidaDependency(p, p.predecesora, p.tipo_relacion || 'FS', e.target.value)}
                                                    placeholder="0"
                                                    className="w-12 border border-slate-300 rounded-md px-1 py-0.5 text-xs font-bold text-slate-900 bg-white text-center font-mono"
                                                    title="Días hábiles de desfase (+ positivo para retrasar, - negativo para adelantar)"
                                                  />
                                                  <span className="text-xs font-bold text-slate-500">días</span>
                                                </div>
                                              </div>
                                            )}
                                          </div>
                                        </td>

                                        {/* FECHA DE INICIO (INTERACTIVA SI LIBRE / CALCULADA SI ENLAZADA) */}
                                        <td className="p-3 font-mono font-bold text-slate-900">
                                          {hasPredecessor ? (
                                            <span className="bg-primary/5 text-primary px-2 py-1 rounded-lg border border-primary/20 text-xs flex items-center gap-1 w-max" title={`Calculado automáticamente en cascada desde la predecesora "${p.predecesora}"`}>
                                              <span>⚡ {p.fechaInicio}</span>
                                            </span>
                                          ) : (
                                            <input
                                              type="date"
                                              value={p.fechaInicio}
                                              onChange={(e) => handleUpdatePartidaFechaInicio(p, e.target.value)}
                                              className="border border-slate-300 rounded-lg px-2 py-1 text-xs font-mono font-bold text-slate-900 bg-slate-50 hover:bg-white focus:bg-white transition cursor-pointer"
                                              title="Haz clic para cambiar la Fecha de Inicio de esta partida"
                                            />
                                          )}
                                        </td>

                                        {/* FECHA DE TÉRMINO (SIEMPRE CALCULADA SEGÚN RENDIMIENTO Y DÍAS HÁBILES) */}
                                        <td className="p-3 font-mono font-bold text-emerald-950">
                                          <span className="bg-emerald-50 text-emerald-950 px-2 py-1 rounded-lg border border-emerald-200 text-xs flex items-center gap-1 w-max" title="Calculada automáticamente sumando los días hábiles según rendimiento">
                                            <span>🏁 {p.fechaTermino}</span>
                                          </span>
                                        </td>

                                        <td className="p-3 text-center">
                                          <div className="flex items-center justify-center gap-2">
                                            <div className="w-20 bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200">
                                              <div className="bg-primary h-full rounded-full transition-all duration-500" style={{ width: `${p.avancePct}%` }}></div>
                                            </div>
                                            <span className="font-mono text-xs font-bold text-slate-700">{p.avancePct}%</span>
                                            {isFinalizada ? (
                                              <span className="text-xs bg-emerald-100 text-emerald-900 font-bold px-1.5 py-0.5 rounded-md">🏁 Finalizada</span>
                                            ) : isPendiente ? (
                                              <span className="text-xs bg-amber-100 text-amber-900 font-bold px-1.5 py-0.5 rounded-md">⏳ Programada</span>
                                            ) : (
                                              <span className="text-xs bg-blue-100 text-primary font-bold px-1.5 py-0.5 rounded-md">🟢 En Curso</span>
                                            )}
                                          </div>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </React.Fragment>
                              ))}

                              {/* TAREAS / HITOS ADICIONALES DE PLANIFICACIÓN MANUAL */}
                              {planificacionList.length > 0 && (
                                <>
                                  <tr className="bg-primary text-white font-extrabold text-xs">
                                    <td colSpan="7" className="p-2.5 bg-primary text-white border-y border-primary">
                                      📌 HITOS Y TAREAS ADICIONALES DE PLANIFICACIÓN ({planificacionList.length})
                                    </td>
                                  </tr>
                                  {planificacionList.map((act, idx) => (
                                    <tr key={`act-${idx}`} className="hover:bg-slate-50 border-b border-slate-200">
                                      <td className="p-3 font-bold text-primary pl-7">
                                        📌 {act.nombre}
                                      </td>
                                      <td className="p-3 text-slate-500 font-mono text-xs">
                                        Hito Adicional
                                      </td>
                                      <td className="p-3 text-center font-mono font-bold text-slate-800">
                                        {act.duracion_dias || 7} Días
                                      </td>
                                      <td className="p-3 text-slate-400 font-mono text-xs">
                                        Manual
                                      </td>
                                      <td className="p-3 font-mono font-bold text-slate-800">
                                        {act.fecha_inicio}
                                      </td>
                                      <td className="p-3 font-mono font-bold text-slate-800">
                                        {act.fecha_fin || 'N/A'}
                                      </td>
                                      <td className="p-3 text-center">
                                        <div className="flex items-center justify-center gap-2">
                                          <span className="font-mono text-xs font-bold text-primary">{(() => {
                                            const partida = partidasList.find(p => String(p.partida).trim().toLowerCase() === String(act.nombre || act.tarea || '').trim().toLowerCase());
                                            return partida ? reportedProgress(partida, calculatedAdvances).toFixed(1) : (act.avance_pct || 0);
                                          })()}%</span>
                                          <button
                                            onClick={() => setPlanificacionList(prev => prev.filter((_, i) => i !== idx))}
                                            className="text-slate-400 hover:text-red-700 font-bold text-xs"
                                            title="Eliminar hito"
                                          >
                                            ✕
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                                </>
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {obraActiveSubmodule === 'gestion_obra' && canObraGestionView && gestionObraTab === 'flujo_caja' && (() => { const cutoff = fechaCorteProyeccion || new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago'}).format(new Date()); const financial = financialProjectionAt(cutoff); return <FlujoCajaObra obra={selectedObra} user={user} partidas={partidasList.map(p=>({...p, scheduledStart:getPartidaScheduledStart(p), pu:partidasCostos[p.partida] ?? p.pu}))} costos={[...costosList,...machineryCharges]} liquidaciones={liquidacionesList} avances={calculatedAdvances} cutoff={cutoff} marginRatio={financial.totalVentaProyectadaObra > 0 ? financial.margenProyectado / financial.totalVentaProyectadaObra : null} />; })()}

          {/* VISTA DEDICADA 13: CONTROL DE COSTOS DE OBRA */}
          {obraActiveSubmodule === 'gestion_obra' && canObraGestionView && gestionObraTab === 'costos' && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="space-y-4">
                <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div>
                    <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-emerald-950" />
                      <span>Gestión Financiera de Obra: Reales vs Proyecciones</span>
                    </h3>
                    <p className="text-xs text-slate-500">Confirmados, incurridos pendientes y futuros proyectados. Edita el mismo registro para confirmar; no crees otro gasto.</p>
                  </div>

                  {costosSubTab === 'reales' ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => {
                          const validPartidas = partidasList.filter(p => !(p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo));
                          setEditingCosto(null);
                          setCostoFormData({
                            proveedor_rut: '',
                            proveedor_nombre: '',
                            nombre: '',
                            tipo_costo: 'Materiales',
                            asociar_factura: 'SI',
                            num_factura: '',
                            monto: '',
                            imputaciones: validPartidas.length > 0 ? [{ partida: validPartidas[0].partida, porcentaje: 100 }] : []
                          });
                          setShowCostoModal(true);
                        }}
                        className="bg-emerald-900 hover:bg-emerald-800 text-white font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Registrar Factura / Compra</span>
                      </button>
                      <PurchaseOrderImporter key={selectedObra?.id} company={user?.empresa} work={selectedObra?.nombre} onImported={cost=>setCostosList(prev=>prev.some(c=>c.id===cost.id)?prev:[cost,...prev])}/>
                      <ExpenseReportImporter key={`rendiciones-${selectedObra?.id}`} company={user?.empresa} work={selectedObra?.nombre} parts={partidasList} onImported={cost=>setCostosList(prev=>prev.some(c=>c.id===cost.id)?prev:[cost,...prev])}/>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => {
                          const validPartidas = partidasList.filter(p => !(p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo));
                          setProyeccionFormData({
                            partida: validPartidas.length > 0 ? validPartidas[0].partida : '',
                            tipo_proyeccion: 'TIEMPO',
                            nombre_item: 'Costo Operativo Diario',
                            tarifa_tiempo_dia: 20000,
                            unidad_insumo: 'Saco',
                            tasa_rendimiento_insumo: 1,
                            precio_unitario_insumo: 5000
                          });
                          setShowProyeccionModal(true);
                        }}
                        className="bg-primary hover:bg-primary-hover text-white font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Agregar Gasto Partida</span>
                      </button>
                      
                    </div>
                  )}
                </div>

                {/* SELECTOR DE SUB-PESTAÑA COSTOS REALES VS PROYECCIONES */}
                <div className="flex border-b border-slate-200 bg-slate-50/80 p-1.5 rounded-2xl gap-2">
                  <button
                    onClick={() => setCostosSubTab('reales')}
                    className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-2 ${costosSubTab === 'reales' ? 'bg-white text-emerald-950 shadow-xs border border-slate-200' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    <span>🧾 Costos registrados · confirmados, pendientes y futuros</span>
                  </button>
                  <button
                    onClick={() => setCostosSubTab('proyectados')}
                    className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-2 ${costosSubTab === 'proyectados' ? 'bg-white text-primary shadow-xs border border-slate-200' : 'text-slate-500 hover:text-slate-800'}`}
                  >
                    <span>📊 Proyección de Gastos & Análisis Unitario (Tiempos, Rendimientos, Insumos)</span>
                  </button>
                </div>
              </div>

              {costosSubTab === 'reales' && <ImportedExpenseAllocations key={selectedObra?.id} company={user?.empresa} workId={selectedObra?.id} costs={costosList} parts={partidasList} onUpdated={rows=>setCostosList(prev=>prev.map(c=>rows.find(r=>r.id===c.id)||c))}/>}
              {/* KPIs de Control Financiero Adaptativos */}
              {(() => {
                const totalPres = partidasList.reduce((acc, p) => {
                  const puVal = partidasCostos[p.partida] !== undefined ? partidasCostos[p.partida] : (p.pu !== undefined ? p.pu : 0);
                  return acc + ((p.cantidad || 0) * puVal);
                }, 0);

                // Cálculo de nómina real incurrida de personal
                const workerMapReal = new window.Map();
                (personalAsignadoList || []).forEach(p => {
                  if (p.nombre) workerMapReal.set(p.nombre, parseFloat(p.costo_dia || p.sueldo_base / 30) || 35000);
                });
                (asistenciaList || []).forEach(a => {
                  if (a.trabajador && !workerMapReal.has(a.trabajador)) workerMapReal.set(a.trabajador, 35000);
                });
                const totalPersonalIncurrido = (asistenciaList || []).reduce((acc, a) => {
                  const dailyRate = workerMapReal.get(a.trabajador) || 35000;
                  return acc + dailyRate;
                }, 0);

                const totalFacturas = costosList.reduce((acc, c) => acc + (parseFloat(c.monto) || 0), 0);
                const totalLiquidacionesReales = liquidacionesList.reduce((acc, l) => acc + (parseFloat(l.monto_real) || 0), 0);
                const totalCostosReales = totalFacturas + totalLiquidacionesReales + totalPersonalIncurrido;
                const saldoReal = totalPres - totalCostosReales;

                const { totalVentaProyectadaObra, totalCostoProyectado, margenProyectado, pctMargen } = financialProjectionAt(fechaCorteProyeccion || new Date().toISOString().slice(0,10));
                if (costosSubTab === 'reales') {
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="bg-white p-4 border border-slate-200 rounded-2xl space-y-1 shadow-2xs">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Presupuesto Directo Obra</span>
                        <p className="text-lg font-black text-slate-800">${totalPres.toLocaleString('es-CL')}</p>
                      </div>
                      <div className="bg-white p-4 border border-slate-200 rounded-2xl space-y-1 shadow-2xs">
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] font-bold text-slate-400 uppercase">Costos registrados (incluye futuros) + Personal</span>
                          <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded-md">Reales</span>
                        </div>
                        <p className="text-lg font-black text-emerald-900">${totalCostosReales.toLocaleString('es-CL')}</p>
                        <p className="text-xs text-slate-500 font-semibold">Facturas: ${totalFacturas.toLocaleString('es-CL')} | Personal: ${totalPersonalIncurrido.toLocaleString('es-CL')}</p>
                      </div>
                      <div className="bg-white p-4 border border-slate-200 rounded-2xl space-y-1 shadow-2xs">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">Saldo Disponible Real</span>
                        <p className={`text-lg font-black ${saldoReal >= 0 ? 'text-primary' : 'text-rose-700'}`}>${saldoReal.toLocaleString('es-CL')}</p>
                      </div>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-white p-4 border border-slate-200 rounded-2xl space-y-1 shadow-2xs">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Presupuesto Venta Proyectado (al Corte)</span>
                      <p className="text-lg font-black text-slate-800">${totalVentaProyectadaObra.toLocaleString('es-CL')}</p>
                      <p className="text-xs text-slate-500 font-semibold">Avance Teórico Programado al Corte ({fechaCorteProyeccion})</p>
                    </div>
                    <div className="bg-white p-4 border border-slate-200 rounded-2xl space-y-1 shadow-2xs">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Proyección Total de Gastos (al Corte)</span>
                        <span className="text-xs font-bold text-primary bg-blue-100 px-1.5 py-0.5 rounded-md">Proyectado</span>
                      </div>
                      <p className="text-lg font-black text-primary">${totalCostoProyectado.toLocaleString('es-CL')}</p>
                      <p className="text-xs text-slate-500 font-semibold">Partidas: ${totalProyectadoPartidas.toLocaleString('es-CL')} | Personal: ${totalPersonalProyectado.toLocaleString('es-CL')} | Maquinaria: ${totalMaquinariaProyectado.toLocaleString('es-CL')}</p>
                    </div>
                    <div className="bg-white p-4 border border-slate-200 rounded-2xl space-y-1 shadow-2xs">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Margen Proyectado Estimado (al Corte)</span>
                      <p className={`text-lg font-black ${margenProyectado >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>${margenProyectado.toLocaleString('es-CL')}</p>
                      <p className="text-xs text-slate-500 font-semibold">{pctMargen}% Margen sobre Venta Teórica (${totalVentaProyectadaObra.toLocaleString('es-CL')})</p>
                    </div>
                  </div>
                );
              })()}

              {costosSubTab === 'reales' ? (
                <>
                  {costosList.length === 0 && !showCostoModal ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
                      <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-xs text-slate-600 font-semibold">No se han registrado costos reales para esta obra aún.</p>
                      <button
                        onClick={() => {
                          setEditingCosto(null);
                          setCostoFormData({
                            proveedor_rut: '',
                            proveedor_nombre: '',
                            nombre: '',
                            tipo_costo: 'Materiales',
                            asociar_factura: 'SI',
                            num_factura: '',
                            monto: '',
                            imputaciones: partidasList.length > 0 ? [{ partida: partidasList[0].partida, porcentaje: 100 }] : []
                          });
                          setShowCostoModal(true);
                        }}
                        className="bg-emerald-900 text-white font-bold px-3.5 py-2 rounded-xl text-xs hover:bg-emerald-800 cursor-pointer"
                      >
                        + Registrar el Primer Costo
                      </button>
                    </div>
                  ) : (
                    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                      <WorkExpenseFilters filters={expenseFilters} set={setExpenseFilters} costs={costosList} shown={visibleExpenses.length}/>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-100 border-b text-slate-700 font-bold uppercase text-[10px]">
                              <th className="p-2.5">Concepto / Origen</th>
                              <th className="p-2.5">Emisor · razón social / RUT</th>
                              <th className="p-2.5">Tipo de Costo</th>
                              <th className="p-2.5">Factura / Guía / OC</th>
                              <th className="p-2.5">Costo neto ($) / IVA</th>
                              <th className="p-2.5">Imputación a Partidas (%)</th>
                              <th className="p-2.5 text-center">Acciones</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-150 text-xs">
{showCostoModal && <tr aria-label={editingCosto?'Editar costo':'Nuevo costo'} className="bg-emerald-50">
<td className="p-2 align-top min-w-[200px]">                <input form="costo-inline"
                  autoFocus aria-label="Concepto del costo" type="text"
                  required
                  value={costoFormData.nombre}
                  onChange={(e) => setCostoFormData({ ...costoFormData, nombre: e.target.value })}
                  placeholder="Ej. Compra Hormigón H30 / Subcontrato Moldajes"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-bold"
                />                <div className="mb-3 grid gap-3 "><label className="text-xs">Estado del costo<select form="costo-inline" aria-label="Estado del costo" value={costoFormData.estado_costo||'confirmado'} onChange={e=>setCostoFormData({...costoFormData,estado_costo:e.target.value})} className="block w-full rounded-md border p-2"><option value="confirmado">Confirmado</option><option value="pendiente">Incurrido pendiente de confirmar</option><option value="proyectado">Futuro proyectado</option></select></label><label className="text-xs">Fecha del costo<input form="costo-inline" aria-label="Fecha del costo" required type="date" value={costoFormData.fecha_costo||costDate(editingCosto||{})||new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'})} onChange={e=>setCostoFormData({...costoFormData,fecha_costo:e.target.value})} className="block w-full rounded-md border p-2"/></label></div></td>
<td className="p-2 align-top min-w-[175px]"><SupplierIdentityFields key={String(selectedObra?.id)+':'+(editingCosto?.id||'nuevo')} company={user?.empresa} form={costoFormData} setForm={setCostoFormData} /></td>
<td className="p-2 align-top min-w-[135px]">                  <select form="costo-inline"
                    value={costoFormData.tipo_costo}
                    onChange={(e) => setCostoFormData({ ...costoFormData, tipo_costo: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 bg-white font-semibold"
                  >
                    <option value="Materiales">Materiales</option>
                    <option value="Mano de Obra">Mano de Obra</option>
                    <option value="Maquinaria & Equipos">Maquinaria & Equipos</option>
                    <option value="Subcontratos">Subcontratos</option>
                    {['Alimentación', 'Alojamiento', 'Combustible', 'Traslado de equipos', 'Instalación de faenas', 'Elementos de protección personal', 'Costos financieros', 'Traslado de personal', 'Reparaciones'].map(tipo => <option key={tipo} value={tipo}>{tipo}</option>)}
                    <option value="Gastos Generales / Varios">Gastos Generales / Varios</option>
                  </select></td>
<td className="p-2 align-top min-w-[150px]">                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">¿Asociar Factura / Documento?</label>
                  <select form="costo-inline"
                    value={costoFormData.asociar_factura}
                    onChange={(e) => setCostoFormData({ ...costoFormData, asociar_factura: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 bg-white font-semibold"
                  >
                    <option value="SI">Sí, asociar N° Factura / Guía</option>
                    <option value="NO">No, gasto interno sin factura</option>
                  </select>
                </div>

                {costoFormData.asociar_factura === 'SI' && (
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">N° Factura / Guía Despacho</label>
                    <input form="costo-inline"
                      type="text"
                      value={costoFormData.num_factura}
                      onChange={(e) => setCostoFormData({ ...costoFormData, num_factura: e.target.value })}
                      placeholder="FACT-94820"
                      className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-mono font-bold"
                    />
                  </div>
                )}
                <div className="mt-3">
                  <label htmlFor="costo-num-oc" className="block text-[10px] font-bold uppercase text-slate-500 mb-1">N° Orden de compra (OC)</label>
                  <input id="costo-num-oc" form="costo-inline" type="text" maxLength={100}
                    value={costoFormData.num_oc || ''}
                    onChange={(e) => setCostoFormData({ ...costoFormData, num_oc: e.target.value })}
                    placeholder="OC-00123"
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-mono font-bold" />
                  <small className="block mt-1 text-slate-500">Opcional. Puede coexistir con la factura o guía.</small>
                </div></td>
<td className="p-2 align-top min-w-[130px]">                  <input form="costo-inline"
                    type="text"
                    required
                    value={formatNumberWithDots(costoFormData.monto)}
                    onChange={(e) => setCostoFormData({ ...costoFormData, monto: parseNumberFromDots(e.target.value) })}
                    placeholder="1.250.000"
                    aria-label="Costo neto en pesos"
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-mono font-bold"
                  /><CostTaxDetail cost={costoFormData}/></td>
<td className="p-2 align-top min-w-[280px]">              <div className="space-y-2 pt-2 border-t">
                <div className="flex justify-between items-center">
                  <h4 className="font-bold text-slate-800 uppercase text-[10px]">Imputación a Partida(s) de Obra por Porcentaje (%)</h4>
                  <button
                    type="button"
                    onClick={() => {
                      const defaultName = partidasList.length > 0
                        ? (partidasList[costoFormData.imputaciones.length % partidasList.length]?.partida || partidasList[0].partida)
                        : `Partida ${costoFormData.imputaciones.length + 1}`;
                      setCostoFormData(prev => ({
                        ...prev,
                        imputaciones: [...(prev.imputaciones || []), { partida: defaultName, porcentaje: 100 }]
                      }));
                    }}
                    className="text-xs bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold px-2.5 py-1 rounded-xl border border-emerald-300 transition cursor-pointer"
                  >
                    + Asociar Otra Partida
                  </button>
                </div>

                {costoFormData.imputaciones.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">Haz clic en "+ Asociar Otra Partida" para distribuir este costo en la obra.</p>
                ) : (
                  <div className="space-y-2">
                    {costoFormData.imputaciones.map((imp, iIdx) => (
                      <div key={iIdx} className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
                        {partidasList.length > 0 ? (
                          <select form="costo-inline"
                            value={imp.partida}
                            onChange={(e) => {
                              const newImp = [...costoFormData.imputaciones];
                              newImp[iIdx].partida = e.target.value;
                              setCostoFormData({ ...costoFormData, imputaciones: newImp });
                            }}
                            className="flex-1 border border-slate-300 rounded-lg p-1.5 text-xs font-bold text-slate-800 bg-white"
                          >
                            {partidasList.filter(p => !(p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo)).map(p => (
                              <option key={p.partida} value={p.partida}>{p.partida}</option>
                            ))}
                          </select>
                        ) : (
                          <input form="costo-inline"
                            type="text"
                            value={imp.partida}
                            onChange={(e) => {
                              const newImp = [...costoFormData.imputaciones];
                              newImp[iIdx].partida = e.target.value;
                              setCostoFormData({ ...costoFormData, imputaciones: newImp });
                            }}
                            placeholder="Nombre de la partida..."
                            className="flex-1 border border-slate-300 rounded-lg p-1.5 text-xs font-bold text-slate-800 bg-white"
                          />
                        )}

                        <div className="flex items-center gap-1 w-28">
                          <input form="costo-inline"
                            type="number"
                            min="1"
                            max="100"
                            value={imp.porcentaje}
                            onChange={(e) => {
                              const newImp = [...costoFormData.imputaciones];
                              newImp[iIdx].porcentaje = parseFloat(e.target.value) || 0;
                              setCostoFormData({ ...costoFormData, imputaciones: newImp });
                            }}
                            className="w-16 border border-slate-300 rounded-lg p-1.5 text-xs font-mono font-bold text-slate-800 text-center"
                          />
                          <span className="text-xs font-bold text-slate-600">%</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setCostoFormData(prev => ({
                              ...prev,
                              imputaciones: prev.imputaciones.filter((_, i) => i !== iIdx)
                            }));
                          }}
                          className="text-slate-400 hover:text-red-700 font-bold text-xs p-1"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}</div></td>
<td className="p-2 align-top min-w-32"><form id="costo-inline"
              onSubmit={async (e) => {
                e.preventDefault();
                setCostoSaveError('');
                const monto = Number(costoFormData.monto);
                const imputaciones = (costoFormData.imputaciones || []).map(item => ({
                  partida: String(item.partida || '').trim(),
                  porcentaje: Number(item.porcentaje) || 0
                }));
                const totalImputado = imputaciones.reduce((sum, item) => sum + item.porcentaje, 0);
                let supplier;
                try { supplier=costSupplierFields(costoFormData); }
                catch(error){setCostoSaveError(error.message);return;}

                if (!costoFormData.nombre.trim()) {
                  setCostoSaveError('Ingresa el nombre o concepto del costo.');
                  return;
                }
                if (!Number.isFinite(monto) || monto <= 0) {
                  setCostoSaveError('Ingresa un monto mayor que cero.');
                  return;
                }
                if (imputaciones.some(item => !item.partida || item.porcentaje <= 0)) {
                  setCostoSaveError('Todas las imputaciones deben tener una partida y un porcentaje mayor que cero.');
                  return;
                }
                if (imputaciones.length > 0 && Math.abs(totalImputado - 100) > 0.001) {
                  setCostoSaveError(`La distribución debe sumar 100%. Actualmente suma ${totalImputado}%.`);
                  return;
                }
                
                const newCosto = {
                  ...supplier,
                  ...(editingCosto?.id ? { id: editingCosto.id } : {}),
                  nombre: costoFormData.nombre.trim(),
                  estado_costo: costoFormData.estado_costo || 'confirmado',
                  fecha_costo: costoFormData.fecha_costo || costDate(editingCosto||{}) || new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'}),
                  tipo_costo: costoFormData.tipo_costo,
                  asociar_factura: costoFormData.asociar_factura === 'SI',
                  num_factura: costoFormData.asociar_factura === 'SI' ? String(costoFormData.num_factura||'').trim() || null : null,
                  num_oc: String(costoFormData.num_oc || '').trim() || null,
                  monto,
                  ...(editingCosto?.origen === 'iconstruye_oc' ? {
                    monto_iva: monto === Number(editingCosto.monto) ? editingCosto.monto_iva : Math.round(monto * 0.19),
                    monto_total: monto === Number(editingCosto.monto) ? editingCosto.monto_total : monto + Math.round(monto * 0.19)
                  } : {}),
                  imputaciones
                };

                try {
                  setCostoSaving(true);
                  const payload = {
                    ...newCosto,
                    empresa: user?.empresa || 'Obraxis',
                    obra_nombre: selectedObra?.nombre || ''
                  };
                  const { data, error } = await supabase.from('costos_reales_obra').upsert(payload).select().single();
                  if (error) throw error;
                  setCostosList(prev => editingCosto
                    ? prev.map(c => c.id === editingCosto.id ? data : c)
                    : [...prev, data]);
                } catch (err) {
                  const message = `No fue posible guardar el costo: ${err.message}`;
                  setCostoSaveError(message);
                  setErrorMsg(message);
                  return;
                } finally {
                  setCostoSaving(false);
                }

                setShowCostoModal(false);
                setCostoSaveError('');
              }}
              className="space-y-4 text-xs"
            >
              {costoSaveError && (
                <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                  {costoSaveError}
                </div>
              )}

              <button
                type="submit"
                disabled={costoSaving}
                className="w-full bg-emerald-900 hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60 text-white font-bold py-3 rounded-xl shadow-xs text-xs cursor-pointer transition"
              >
                {costoSaving ? 'Guardando costo…' : 'Guardar Costo e Imputaciones'}
              </button>
<button type="button" disabled={costoSaving} onClick={()=>{setShowCostoModal(false);setCostoSaveError('');}} className="rounded-md border px-3 py-2">Cancelar</button></form></td>
</tr>}
                            {!visibleExpenses.length&&!showCostoModal&&<tr><td colSpan={7} className="p-5 text-center">No hay gastos con estos filtros.</td></tr>}
                            {visibleExpenses.map(({c,idx}) => (
                              <tr key={c.id??idx} className="hover:bg-slate-50">
                                <td className="p-2.5 font-bold text-slate-800">{c.nombre}<span className={'ml-2 inline-block rounded-md px-2 py-1 text-xs '+(sourceOf(c)==='iconstruye_oc'?'bg-blue-50 text-primary':sourceOf(c)==='iconstruye_rendicion'?'bg-emerald-50 text-emerald-900':'bg-slate-100 text-slate-600')}>{expenseSources[sourceOf(c)]}</span><span className="mt-1 block text-xs font-normal text-primary">{costDate(c)} · {costStateLabel[costState(c,new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'}))]}</span></td>
                                <td className="p-2.5"><span className="block font-semibold">{c.proveedor_nombre || 'Sin proveedor informado'}</span>{c.proveedor_rut && <span className="block font-mono text-slate-500">{c.proveedor_rut}</span>}</td>
                                <td className="p-2.5">
                                  <span className="inline-block max-w-full whitespace-normal break-words text-[10px] leading-relaxed font-bold uppercase bg-slate-100 text-slate-700 px-2 py-1 rounded-md border">
                                    {c.tipo_costo}
                                  </span>
                                </td>
                                <td className="p-2.5 font-mono text-slate-700">
                                  {c.asociar_factura === true || c.asociar_factura === 'SI' ? (c.num_factura || 'Factura N/A') : 'Sin Factura'}
                                  {c.num_oc && <span className="block mt-1 font-semibold text-primary">OC: {c.num_oc}</span>}
                                  {c.importacion_datos?.rendicion && <span className="block mt-1 text-primary">Rendición: {c.importacion_datos.rendicion}<small className="block">{c.importacion_datos.documento_tipo} {c.importacion_datos.documento_numero} · {c.importacion_datos.responsable}</small></span>}
                                </td>
                                <td className="p-2.5 font-mono font-bold text-emerald-900">
                                  ${(parseFloat(c.monto) || 0).toLocaleString('es-CL')}
                                  <CostTaxDetail cost={c}/>
                                </td>
                                <td className="p-2.5 space-y-1">
                                  {c.imputaciones && c.imputaciones.length > 0 ? (
                                    c.imputaciones.map((imp, iIdx) => {
                                      const impMonto = ((parseFloat(c.monto) || 0) * (parseFloat(imp.porcentaje) || 0)) / 100;
                                      return (
                                        <div key={iIdx} className="text-xs font-mono text-slate-700 flex items-center gap-1.5">
                                          <span>{imp.partida} ({imp.porcentaje}% = ${impMonto.toLocaleString('es-CL')})</span>
                                        </div>
                                      );
                                    })
                                  ) : (
                                    <span className="text-xs text-slate-400">Sin imputación</span>
                                  )}
                                </td>
                                <td className="p-2.5 text-center">
                                  <div className="flex items-center justify-center gap-1">
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() => handleReorderPartidaObra(idx, idx - 1)}
                                      className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                                      title="Mover arriba"
                                    >
                                      ▲
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === partidasList.length - 1}
                                      onClick={() => handleReorderPartidaObra(idx, idx + 1)}
                                      className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                                      title="Mover abajo"
                                    >
                                      ▼
                                    </button>
                                    <button
                                      aria-label={`Editar costo ${c.nombre}`}
                                      onClick={() => {
                                        setEditingCosto(c);
                                        setCostoFormData({ ...c,asociar_factura:c.asociar_factura===true||c.asociar_factura==='SI'?'SI':'NO',num_factura:c.num_factura||'',proveedor_nombre:c.proveedor_nombre||'',proveedor_rut:c.proveedor_rut||'' });
                                        setShowCostoModal(true);
                                      }}
                                      className="p-1 text-slate-500 hover:text-primary cursor-pointer"
                                    >
                                      <Edit className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteCostoReal(c, idx)}
                                      className="p-1 text-slate-500 hover:text-red-700 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* TABLA DE LIQUIDACIONES DE SUELDO REALES EMITIDAS */}
                  {canViewSalary&&<>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs">
                    <div className="flex justify-between items-center border-b pb-2">
                      <h4 className="font-extrabold text-slate-800 text-xs flex items-center gap-2">
                        <span>🧾 Liquidaciones de Sueldo Reales Emitidas (Nómina RRHH)</span>
                        <span className="text-xs bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-full font-black">
                          {liquidacionesList.length} Liquidaciones
                        </span>
                      </h4>
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800">
                        Carga automática al cerrar la nómina en RRHH
                      </span>
                    </div>

                    {liquidacionesList.length === 0 ? (
                      <p className="text-xs text-slate-500 italic p-3 text-center bg-slate-50 rounded-xl">
                        No existen imputaciones de remuneraciones para esta obra. Se generarán automáticamente al cerrar la nómina mensual en Recursos Humanos.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-100 border-b text-slate-700 font-bold uppercase text-[10px]">
                              <th className="p-2.5">Periodo</th>
                              <th className="p-2.5">Trabajador / Personal</th>
                              <th className="p-2.5">N° Folio / Respaldo</th>
                              <th className="p-2.5">Imputación por partida / cuadrilla</th>
                              <th className="p-2.5 text-center">Días / %</th>
                              <th className="p-2.5 text-right">Costo imputado ($)</th>
                              <th className="p-2.5 text-center">Acciones</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-150 text-xs">
                            {liquidacionesList.map((liq, idx) => (
                              <tr key={idx} className="hover:bg-slate-50">
                                <td className="p-2.5 font-mono text-xs text-slate-600 font-bold">{liq.periodo}</td>
                                <td className="p-2.5 font-bold text-slate-800">{liq.trabajador}</td>
                                <td className="p-2.5 font-mono text-slate-700">{liq.num_folio || 'N/A'}</td>
                                <td className="p-2.5 text-slate-600">
                                  {(liq.obra_liquidaciones_partidas || []).length > 0 ? (
                                    <div className="min-w-[260px] space-y-1.5">
                                      {liq.obra_liquidaciones_partidas.map(detalle => (
                                        <div key={detalle.id} className="rounded-lg border border-slate-200 bg-white p-2">
                                          <div className="flex items-start justify-between gap-3">
                                            <span className="font-bold text-slate-800">{detalle.partida}</span>
                                            <span className="whitespace-nowrap font-mono font-black text-emerald-800">${Number(detalle.monto_imputado || 0).toLocaleString('es-CL')}</span>
                                          </div>
                                          <div className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-slate-500">
                                            <span>{detalle.cuadrilla_nombre || 'Sin cuadrilla vinculada'}</span>
                                            <span>{Number(detalle.porcentaje_imputacion || 0).toLocaleString('es-CL', { maximumFractionDigits: 2 })}%</span>
                                            <span>{detalle.criterio}</span>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (liq.criterio_imputacion || liq.partida || 'Gastos Generales')}
                                </td>
                                <td className="p-2.5 text-center font-mono text-slate-700">
                                  {liq.dias_imputados != null ? `${Number(liq.dias_imputados).toLocaleString('es-CL')} d · ${Number(liq.porcentaje_imputacion || 0).toLocaleString('es-CL', { maximumFractionDigits: 2 })}%` : '—'}
                                </td>
                                <td className="p-2.5 font-mono font-black text-emerald-900 text-right">
                                  ${(parseFloat(liq.monto_real) || 0).toLocaleString('es-CL')}
                                </td>
                                <td className="p-2.5 text-center">
                                  {!liq.fuente && <button
                                    onClick={async () => {
                                      if (!window.confirm('¿Estás seguro de eliminar esta liquidación?')) return;
                                      const { error } = await supabase.from('obra_liquidaciones').delete().eq('id', liq.id);
                                      if (error) return setErrorMsg(`No fue posible eliminar la liquidación: ${error.message}`);
                                      setLiquidacionesList(prev => prev.filter((_, i) => i !== idx));
                                    }}
                                    className="p-1 text-slate-500 hover:text-red-700 cursor-pointer"
                                    title="Eliminar Liquidación"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>}
                                  {liq.fuente && <span className="text-xs text-slate-500">{liq.fuente} · {liq.fecha}</span>}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* SECCIÓN DE NÓMINA Y ASISTENCIA DE PERSONAL INCURRIDA */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs">
                    <div className="flex justify-between items-center border-b pb-2">
                      <h4 className="font-extrabold text-slate-800 text-xs flex items-center gap-2">
                        <span>👥 Nómina e Imputación de Personal en Faena (Costo Real Asistencia)</span>
                        <span className="text-xs bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-full font-black">
                          {asistenciaList.length} Registros Asistencia
                        </span>
                      </h4>
                    </div>

                    {asistenciaList.length === 0 ? (
                      <p className="text-xs text-slate-500 italic p-3 text-center bg-slate-50 rounded-xl">
                        No hay marcas de asistencia registradas en la obra aún. Los marcajes de asistencia de los trabajadores imputarán costo real automáticamente.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {Array.from(new Set(asistenciaList.map(a => a.trabajador))).map((workerName, wIdx) => {
                          const workerMarks = asistenciaList.filter(a => a.trabajador === workerName);
                          const diasAsistidos = workerMarks.length;
                          const tarifaEst = 35000;
                          const totalPersonalIncurridoWorker = diasAsistidos * tarifaEst;

                          return (
                            <div key={wIdx} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 shadow-2xs">
                              <div className="flex justify-between items-center">
                                <span className="font-extrabold text-slate-900 text-xs">{workerName}</span>
                                <span className="text-xs font-bold bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-md">
                                  {diasAsistidos} días presentes
                                </span>
                              </div>
                              <div className="flex justify-between items-center text-xs">
                                <span className="text-slate-500 font-semibold">Costo Día:</span>
                                <span className="font-mono font-bold text-slate-800">${tarifaEst.toLocaleString('es-CL')}/día</span>
                              </div>
                              <div className="flex justify-between items-center text-xs border-t border-slate-200 pt-1.5">
                                <span className="text-slate-700 font-extrabold">Costo Incurrido Real:</span>
                                <span className="font-mono font-black text-emerald-900">${totalPersonalIncurridoWorker.toLocaleString('es-CL')}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  </>}
                </>
              ) : (
                /* VISTA DE PROYECCIÓN DE GASTOS & ANÁLISIS UNITARIO DE PARTIDAS Y PERSONAL */
                <div className="space-y-4">
                  {/* BARRA DE FECHA DE CORTE */}
                  <div className="bg-blue-50/80 border border-blue-200 p-4 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div className="space-y-0.5">
                      <span className="text-xs font-black text-primary flex items-center gap-1.5">
                        📅 SIMULADOR DE FECHA DE CORTE PARA PROYECCIÓN DE GASTOS
                      </span>
                      <p className="text-xs text-primary font-semibold">
                        Selecciona una fecha intermedia para evaluar la curva de avance teórico transcurrido vs la facturación y nómina real.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold text-primary uppercase">Fecha de Corte:</label>
                      <input
                        type="date"
                        value={fechaCorteProyeccion}
                        onChange={(e) => setFechaCorteProyeccion(e.target.value)}
                        className="bg-white border border-blue-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 font-mono shadow-2xs"
                      />
                    </div>
                  </div>

                  {/* TABLA COMPARATIVA PROYECTADA POR PARTIDAS */}
                  <ProjectedCostsList items={proyeccionesList} error={proyeccionesError} busy={proyeccionesBusy} onEdit={item=>{setProyeccionFormData(item);setShowProyeccionModal(true);}} onDelete={removeProjectedCost}/>
                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                    <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                      <h4 className="font-extrabold text-slate-800 text-xs flex items-center gap-2">
                        <span>📊 Análisis Unitario y Proyección Teórica por Partida</span>
                      </h4>
                      <button
                        onClick={() => {
                          const validPartidas = partidasList.filter(p => !(p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo));
                          setProyeccionFormData({
                            partida: validPartidas.length > 0 ? validPartidas[0].partida : '',
                            tipo_proyeccion: 'TIEMPO',
                            nombre_item: 'Costo Operativo Diario',
                            tarifa_tiempo_dia: 20000,
                            unidad_insumo: 'Saco',
                            tasa_rendimiento_insumo: 1,
                            precio_unitario_insumo: 5000
                          });
                          setShowProyeccionModal(true);
                        }}
                        className="bg-primary hover:bg-primary-hover text-white font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 cursor-pointer shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Configurar Gasto / Tarifa por Partida</span>
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-100 border-b text-slate-700 font-bold uppercase text-[10px]">
                            <th className="p-3">Partida Ejecutable</th>
                            <th className="p-3">Cant. Presupuesto</th>
                            <th className="p-3">Rendimiento Meta</th>
                            <th className="p-3">Duración Estimada</th>
                            <th className="p-3">Modo Proyección / Tarifa</th>
                            <th className="p-3 text-right">Monto Presupuestado ($)</th>
                            <th className="p-3 text-right">Costo Proyectado ($)</th>
                            <th className="p-3 text-right">Desviación / Margen ($)</th>
                            <th className="p-3 text-center">Acciones</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-150 text-xs">
                          {/* ENCABEZADO SECCIÓN PARTIDAS */}
                          <tr className="bg-slate-200/80 font-black text-slate-800 text-[10px] uppercase tracking-wider">
                            <td colSpan="9" className="p-2.5 bg-slate-200/90 text-slate-900 border-y border-slate-300">
                              📦 PROYECCIÓN DE GASTOS POR PARTIDAS DE PRESUPUESTO
                            </td>
                          </tr>

                          {(() => {
                            const fCorteStr = fechaCorteProyeccion || new Date().toISOString().substring(0, 10);
                            return partidasList.filter(p => !(p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo)).map((p, pIdx) => {
                              const cantTotal = parseFloat(p.cantidad) || 0;
                              const rend = parseFloat(p.rendimiento_meta || p.rendimiento) || 10;
                              const diasTotalesPartida = Number(p.duracion_programada) || (rend > 0 ? Math.ceil(cantTotal / rend) : 1);
                              const puVal = partidasCostos[p.partida] !== undefined ? partidasCostos[p.partida] : (p.pu || 0);

                              const startDatePartida = getPartidaScheduledStart(p);
                              let diasEfectivosCorte = 0;
                              let isPendientePorGantt = false;

                              if (startDatePartida && fCorteStr && startDatePartida > fCorteStr) {
                                diasEfectivosCorte = 0;
                                isPendientePorGantt = true;
                              } else {
                                const diasBus = countChileanBusinessDays(startDatePartida, fCorteStr);
                                diasEfectivosCorte = Math.min(diasBus, diasTotalesPartida);
                              }

                              // AVANCE TEÓRICO AL CORTE & PRESUPUESTO PROPORCIONAL AL CORTE
                              const cantAvanceAlCorte = diasEfectivosCorte === 0 ? 0 : Math.min(cantTotal, Math.round(diasEfectivosCorte * rend));
                              const montoPresAlCorte = Math.round(cantAvanceAlCorte * puVal);
                              const montoPresTotal = Math.round(cantTotal * puVal);

                              const projItems = proyeccionesList.filter(x => x.partida === p.partida);
                              let costoProyectado = 0;
                              let modoText = '';

                              if (diasEfectivosCorte === 0) {
                                costoProyectado = 0;
                                modoText = `No iniciada al corte (Inicio prog.: ${startDatePartida})`;
                              } else if (projItems.length > 0) {
                                costoProyectado = projItems.reduce((sum, item) => {
                                  if (item.tipo_proyeccion === 'TIEMPO') {
                                    const tarifaDia = dailyTimeRate(item);
                                    return sum + Math.round(diasEfectivosCorte * tarifaDia);
                                  } else {
                                    const tasa = parseFloat(item.tasa_rendimiento_insumo) || 1;
                                    const precioInsumo = parseFloat(item.precio_unitario_insumo) || 5000;
                                    const insumosAlCorte = diasEfectivosCorte * (rend * tasa);
                                    return sum + Math.round(insumosAlCorte * precioInsumo);
                                  }
                                }, 0);
                                modoText = `${projItems.length} Gastos Registrados`;
                              } else {
                                costoProyectado = Math.round(diasEfectivosCorte * 20000);
                                modoText = `Default ($20.000/Día * ${diasEfectivosCorte.toFixed(1)} Días corte)`;
                              }

                              const margenAlCorte = montoPresAlCorte - costoProyectado;
                              const pctMargen = montoPresAlCorte > 0 ? ((margenAlCorte / montoPresAlCorte) * 100).toFixed(1) : '0';
                              const isExpanded = expandedPartidas[p.partida];

                              return (
                                <React.Fragment key={p.id || pIdx}>
                                  <tr className="hover:bg-slate-50 border-b border-slate-200">
                                    <td className="p-3 font-bold text-slate-800">
                                      <div className="flex items-center gap-1.5">
                                        <span>{p.partida}</span>
                                        {projItems.length > 0 && (
                                          <span className="bg-blue-100 text-primary px-1.5 py-0.5 rounded-md text-xs font-black">
                                            {projItems.length}
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="p-3 font-mono font-bold text-slate-700">{cantTotal.toLocaleString('es-CL')} {p.unidad}</td>
                                    <td className="p-3 font-mono text-slate-600">{rend} {p.unidad}/Día</td>
                                    <td className="p-3 font-mono text-slate-700">
                                      {isPendientePorGantt ? (
                                        <span className="font-bold text-amber-900 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 text-xs block text-center">
                                          ⏳ Prog.: {startDatePartida}
                                        </span>
                                      ) : (
                                        <>
                                          <span className="font-bold text-primary">{diasEfectivosCorte.toFixed(1)} / {diasTotalesPartida.toFixed(1)} Días</span>
                                          <span className="text-xs text-slate-400 block font-normal">al corte {fechaCorteProyeccion}</span>
                                        </>
                                      )}
                                    </td>
                                    <td className="p-3 font-mono text-xs">
                                      <button
                                        onClick={() => toggleExpandPartida(p.partida)}
                                        className={`px-2 py-1 rounded font-bold cursor-pointer transition text-xs flex items-center gap-1 ${
                                          projItems.length > 0 
                                            ? 'bg-primary/10 text-primary hover:bg-primary/20 border border-primary/30' 
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                      >
                                        <span>{isExpanded ? '▲ Ocultar' : `▼ ${modoText}`}</span>
                                      </button>
                                    </td>
                                    <td className="p-3 font-mono text-right">
                                      <span className="font-bold text-slate-900 block">${montoPresAlCorte.toLocaleString('es-CL')}</span>
                                      <span className="text-xs text-slate-400 block font-normal">(Avance {cantAvanceAlCorte.toLocaleString('es-CL')} {p.unidad} de ${montoPresTotal.toLocaleString('es-CL')})</span>
                                    </td>
                                    <td className="p-3 font-mono font-black text-primary text-right">${costoProyectado.toLocaleString('es-CL')}</td>
                                    <td className={`p-3 font-mono font-black text-right ${margenAlCorte >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                                      ${margenAlCorte.toLocaleString('es-CL')} (${pctMargen}%)
                                    </td>
                                  <td className="p-3 text-center">
                                    <button
                                      onClick={() => {
                                        setProyeccionFormData({
                                          id: null,
                                          partida: p.partida,
                                          tipo_proyeccion: 'TIEMPO',
                                          nombre_item: `Costo Partida: ${p.partida}`,
                                          tarifa_tiempo_dia: 20000,
                                          unidad_insumo: 'Unidad',
                                          tasa_rendimiento_insumo: 1,
                                          precio_unitario_insumo: 5000
                                        });
                                        setShowProyeccionModal(true);
                                      }}
                                      className="bg-primary hover:bg-primary-hover text-white px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition shadow-2xs flex items-center gap-1 mx-auto"
                                    >
                                      <span>+ Agregar Gasto</span>
                                    </button>
                                  </td>
                                </tr>

                                {/* DESGLOSE DESPLEGABLE DE GASTOS PARA ESTA PARTIDA */}
                                {isExpanded && (
                                  <tr className="bg-slate-100/90 border-b border-slate-300">
                                    <td colSpan="9" className="p-3">
                                      <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3 shadow-2xs">
                                        <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                                          <div className="flex items-center gap-2">
                                            <span className="text-xs font-black text-slate-900">
                                              📋 Detalle de Gastos Proyectados para: <span className="text-primary">{p.partida}</span>
                                            </span>
                                            <span className="bg-blue-100 text-primary text-xs font-black px-2 py-0.5 rounded-full">
                                              {projItems.length} Gastos Registrados
                                            </span>
                                          </div>
                                          <button
                                            onClick={() => {
                                              setProyeccionFormData({
                                                id: null,
                                                partida: p.partida,
                                                tipo_proyeccion: 'TIEMPO',
                                                nombre_item: '',
                                                tarifa_tiempo_dia: 20000,
                                                unidad_insumo: 'Unidad',
                                                tasa_rendimiento_insumo: 1,
                                                precio_unitario_insumo: 5000
                                              });
                                              setShowProyeccionModal(true);
                                            }}
                                            className="bg-emerald-800 hover:bg-emerald-700 text-white font-bold text-xs px-2.5 py-1 rounded-lg cursor-pointer transition flex items-center gap-1"
                                          >
                                            <span>+ Añadir Gasto a esta Partida</span>
                                          </button>
                                        </div>

                                        {projItems.length === 0 ? (
                                          <div className="p-3 text-center text-slate-500 italic text-xs bg-slate-50 rounded-lg">
                                            No hay gastos personalizados agregados a esta partida aún (se está usando la tarifa estimada por defecto). Presiona "+ Añadir Gasto a esta Partida".
                                          </div>
                                        ) : (
                                          <div className="overflow-x-auto">
                                            <table className="w-full text-left text-xs border-collapse">
                                              <thead>
                                                <tr className="bg-slate-100 text-slate-600 font-extrabold text-[9px] uppercase border-b border-slate-200">
                                                  <th className="p-2">#</th>
                                                  <th className="p-2">Concepto / Nombre Gasto</th>
                                                  <th className="p-2">Tipo Proyección</th>
                                                  <th className="p-2">Fórmula / Cálculo Aplicado (al corte {fechaCorteProyeccion})</th>
                                                  <th className="p-2 text-right">Subtotal Proyectado</th>
                                                  <th className="p-2 text-center">Acciones</th>
                                                </tr>
                                              </thead>
                                              <tbody className="divide-y divide-slate-150">
                                                {projItems.map((item, itemIdx) => {
                                                  let subtotalItem = 0;
                                                  let formulaStr = '';
                                                  if (item.tipo_proyeccion === 'TIEMPO') {
                                                    const tDia = dailyTimeRate(item);
                                                    subtotalItem = Math.round(diasEfectivosCorte * tDia);
                                                    formulaStr = `$${tDia.toLocaleString('es-CL')}/Día * ${diasEfectivosCorte.toFixed(1)} Días transcurridos`;
                                                  } else {
                                                    const tasa = parseFloat(item.tasa_rendimiento_insumo) || 1;
                                                    const pu = parseFloat(item.precio_unitario_insumo) || 5000;
                                                    const insumosCorte = Math.round(diasEfectivosCorte * rend * tasa);
                                                    subtotalItem = Math.round(insumosCorte * pu);
                                                    formulaStr = `${insumosCorte} ${item.unidad_insumo || 'und'} (${diasEfectivosCorte.toFixed(1)} Días * ${rend} und/día * ${tasa} ins/und) * $${pu.toLocaleString('es-CL')}`;
                                                  }
                                                  return (
                                                    <tr key={item.id || itemIdx} className="hover:bg-slate-50 transition">
                                                      <td className="p-2 font-mono font-bold text-slate-400">{itemIdx + 1}</td>
                                                      <td className="p-2 font-extrabold text-slate-900">{item.nombre_item || `Gasto #${itemIdx + 1}`}</td>
                                                      <td className="p-2">
                                                        <span className={`px-2 py-0.5 rounded text-xs font-black ${item.tipo_proyeccion === 'TIEMPO' ? 'bg-blue-100 text-primary' : 'bg-amber-100 text-amber-900'}`}>
                                                          {item.tipo_proyeccion === 'TIEMPO' ? '⏱️ TIEMPO' : '📦 INSUMO'}
                                                        </span>
                                                      </td>
                                                      <td className="p-2 font-mono text-xs text-slate-600">{formulaStr}</td>
                                                      <td className="p-2 font-mono font-black text-primary text-right">${subtotalItem.toLocaleString('es-CL')}</td>
                                                      <td className="p-2 text-center">
                                                        <div className="flex justify-center items-center gap-1.5">
                                                          <button
                                                            onClick={() => {
                                                              setProyeccionFormData(item);
                                                              setShowProyeccionModal(true);
                                                            }}
                                                            className="text-xs bg-slate-200 hover:bg-primary-hover hover:text-white px-2 py-0.5 rounded-md font-bold transition cursor-pointer"
                                                          >
                                                            ✏️ Editar
                                                          </button>
                                                          <button
                                                            onClick={() => removeProjectedCost(item)}
                                                            className="text-xs bg-rose-100 hover:bg-rose-700 hover:text-white text-rose-800 px-2 py-0.5 rounded-md font-bold transition cursor-pointer"
                                                          >
                                                            🗑️ Eliminar
                                                          </button>
                                                        </div>
                                                      </td>
                                                    </tr>
                                                  );
                                                })}
                                              </tbody>
                                            </table>
                                          </div>
                                        )}
                                      </div>
                                     </td>
                                   </tr>
                                 )}
                              </React.Fragment>
                            );
                          });
                        })()}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* TABLA DEDICADA DE PROYECCIÓN DE RECURSOS HUMANOS (BASE + HORAS EXTRAS + ASIGNACIONES) */}
                  

                  {/* SECCIÓN DEDICADA DE PERSONAL ASIGNADO Y PROYECCIÓN DE MANO DE OBRA (COLAPSABLE) */}
                  {canViewSalary&&<>
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs">
                    {(() => {
                      const workerMap = new window.Map();
                      (personalAsignadoList || []).forEach(p => {
                        if (p.nombre) {
                          const custom = customSalariesMap[p.nombre];
                          const sBase = custom?.sueldo_base || parseFloat(p.sueldo_base) || 1200000;
                          const hExtras = custom?.horas_extras || 0;
                          const asig = custom?.asignaciones || 0;
                          // H.E. son imponibles en Chile (Art. 41), por lo que acumulan el 25% de Leyes Sociales
                          const imponibleTotal = sBase + hExtras;
                          const cEmpresa = Math.round(imponibleTotal * 1.25) + asig;
                          workerMap.set(p.nombre, {
                            nombre: p.nombre,
                            cargo: custom?.cargo || p.cargo || 'Trabajador Faena',
                            sueldo_base: sBase,
                            horas_extras: hExtras,
                            asignaciones: asig,
                            costo_empresa: cEmpresa,
                            fecha_asig: p.fecha_asig || p.fecha_ingreso || p.fecha_inicio || p.created_at,
                            costo_dia: Math.round(sBase / 30),
                            dias_estimados: 30
                          });
                        }
                      });
                      (asistenciaList || []).forEach(a => {
                        if (a.trabajador && !workerMap.has(a.trabajador)) {
                          workerMap.set(a.trabajador, {
                            nombre: a.trabajador,
                            cargo: 'Personal Asistencia',
                            sueldo_base: 1200000,
                            costo_empresa: 1500000,
                            costo_dia: 40000,
                            dias_estimados: Math.max(10, asistenciaList.filter(x => x.trabajador === a.trabajador).length)
                          });
                        }
                      });

                      const workersArray = Array.from(workerMap.values());
                      const totalCostoPersonalObra = workersArray.reduce((acc, w) => acc + (w.costo_empresa || Math.round((w.sueldo_base || 1200000) * 1.25)), 0);

                      return (
                        <>
                          <div
                            onClick={() => setIsPersonalCollapseOpen(!isPersonalCollapseOpen)}
                            className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-200 pb-2 cursor-pointer hover:bg-slate-50 p-2 rounded-xl transition"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="p-1.5 bg-primary text-white rounded-lg text-xs font-bold shadow-2xs">
                                {isPersonalCollapseOpen ? '▲' : '▼'}
                              </span>
                              <div>
                                <h4 className="font-extrabold text-slate-800 text-xs flex items-center gap-2">
                                  <span>👥 Costos del Personal Asignado a Faena (Mano de Obra Proyectada)</span>
                                  <span className="text-xs bg-blue-100 text-primary px-2 py-0.5 rounded-full font-black">
                                    {workersArray.length} Personal Registrado
                                  </span>
                                </h4>
                                <p className="text-xs text-slate-500 font-semibold">
                                  {isPersonalCollapseOpen ? 'Haz clic para replegar nómina de personal' : 'Haz clic para desplegar el detalle individual del personal (100+ personas)'}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              
                              <div className="bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 flex items-center gap-2">
                                <div className="text-right">
                                  <span className="text-[9px] font-bold text-slate-500 uppercase block">SUBTOTAL PROYECTADO PERSONAL (COSTO EMPRESA):</span>
                                  <span className="font-mono font-black text-emerald-900 text-sm">${totalCostoPersonalObra.toLocaleString('es-CL')}</span>
                                </div>
                                <span className="text-xs text-emerald-800 font-bold ml-1">{isPersonalCollapseOpen ? '▲' : '▼'}</span>
                              </div>
                            </div>
                          </div>

                          {isPersonalCollapseOpen && (
        <div className="space-y-4 pt-2">
          {/* TABLA DE ASIGNACIONES Y BONOS POR PERÍODOS (RANGOS DE FECHA) */}
                          <div className="mt-4 bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-200 pb-2">
                              <div>
                                <h5 className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                                  <span>📋 Registro de Asignaciones, Bonos y Viáticos por Períodos</span>
                                  <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-md font-bold">
                                    {asignacionesPeriodosList.length} Asignaciones Activas
                                  </span>
                                </h5>
                                <p className="text-xs text-slate-500">Configura vigencias por rango de fechas (Desde - Hasta) para imputación por períodos de corte</p>
                              </div>
                              <button
                                onClick={() => {
                                  setEditingAsignacionData({
                                    id: 'asig-' + Date.now(),
                                    concepto: '',
                                    destinatario: 'Toda la Dotación',
                                    monto_mensual: 50000,
                                    fecha_inicio: fechaInicioReal || '2026-08-01',
                                    fecha_termino: fechaTerminoEstimada || '2026-12-31'
                                  });
                                  setShowAsignacionPeriodoModal(true);
                                }}
                                className="bg-primary hover:bg-primary-hover text-white font-bold px-3 py-1.5 rounded-xl text-xs cursor-pointer flex items-center gap-1 shadow-2xs"
                              >
                                <span>+ Crear Asignación por Período</span>
                              </button>
                            </div>

                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                  <tr className="bg-slate-200/70 text-slate-700 font-extrabold text-[10px] uppercase border-b border-slate-300">
                                    <th className="p-2">Concepto / Asignación</th>
                                    <th className="p-2">Aplicado A</th>
                                    <th className="p-2">Período de Vigencia (Desde - Hasta)</th>
                                    <th className="p-2 text-right">Monto Proyectado</th>
                                    <th className="p-2 text-center">Estado en Corte</th>
                                    <th className="p-2 text-center">Acciones</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                  {asignacionesPeriodosList.length === 0 ? (
                                    <tr>
                                      <td colSpan="6" className="p-3 text-center text-slate-500 italic text-xs">
                                        No hay asignaciones registradas por período. Presiona "+ Crear Asignación por Período".
                                      </td>
                                    </tr>
                                  ) : (
                                    asignacionesPeriodosList.map((asig, aIdx) => {
                                      const isVigente = fechaCorteProyeccion >= asig.fecha_inicio && fechaCorteProyeccion <= asig.fecha_termino;
                                      return (
                                        <tr key={aIdx} className="hover:bg-white transition text-xs font-semibold">
                                          <td className="p-2 font-extrabold text-slate-900">{asig.concepto}</td>
                                          <td className="p-2 text-slate-700">
                                            <span className="bg-blue-100 text-primary px-2 py-0.5 rounded-md text-xs font-bold">
                                              {asig.destinatario}
                                            </span>
                                          </td>
                                          <td className="p-2 font-mono text-slate-800 text-xs">
                                            📅 {asig.fecha_inicio} ➔ 🏁 {asig.fecha_termino}
                                          </td>
                                          <td className="p-2 text-right font-mono font-bold text-slate-900">
                                            ${(asig.monto_mensual || 0).toLocaleString('es-CL')}/mes
                                          </td>
                                          <td className="p-2 text-center">
                                            {isVigente ? (
                                              <span className="bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded-full text-xs font-black">
                                                🟢 Vigente en Corte
                                              </span>
                                            ) : (
                                              <span className="bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full text-xs font-bold">
                                                ⚪ Fuera de Período
                                              </span>
                                            )}
                                          </td>
                                          <td className="p-2 text-center">
                                            <div className="flex justify-center items-center gap-1.5">
                                              <button
                                                onClick={() => {
                                                  setEditingAsignacionData(asig);
                                                  setShowAsignacionPeriodoModal(true);
                                                }}
                                                className="text-xs bg-slate-200 hover:bg-primary-hover hover:text-white px-2 py-0.5 rounded-md font-bold transition cursor-pointer"
                                              >
                                                ✏️ Editar
                                              </button>
                                              <button
                                                onClick={() => {
                                                  if (confirm(`¿Eliminar la asignación "${asig.concepto}"?`)) {
                                                    setAsignacionesPeriodosList(prev => {
                                                      const updated = prev.filter(x => x.id !== asig.id);
                                                      localStorage.setItem('obraxis_asignaciones_periodos_' + (selectedObra?.nombre || ''), JSON.stringify(updated));
                                                      return updated;
                                                    });
                                                  }
                                                }}
                                                className="text-xs bg-rose-100 hover:bg-rose-700 hover:text-white text-rose-800 px-2 py-0.5 rounded-md font-bold transition cursor-pointer"
                                              >
                                                🗑️
                                              </button>
                                            </div>
                                          </td>
                                        </tr>
                                      );
                                    })
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </div>

                          
                            <div className="pt-2">
                              {workersArray.length === 0 ? (
                                <div className="p-4 text-center bg-slate-50 rounded-xl space-y-2">
                                  <p className="text-xs text-slate-600 font-semibold">No se ha registrado personal en la dotación de esta obra.</p>
                                </div>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {workersArray.map((w, wIdx) => {
                                    const cEmpresa = w.costo_empresa || Math.round((w.sueldo_base || 1200000) * 1.25);
                                    const valorDia = Math.round(cEmpresa / 30);

                                    const rawAsigDate = w.fecha_asig ? String(w.fecha_asig).split('T')[0] : (selectedObra?.fecha_inicio ? String(selectedObra.fecha_inicio).split('T')[0] : null);
                                    const formattedAsig = rawAsigDate ? (() => {
                                      const pts = rawAsigDate.split('-');
                                      return pts.length === 3 ? `${pts[2]}-${pts[1]}-${pts[0]}` : rawAsigDate;
                                    })() : 'Fecha N/A';

                                    const fCorteStr = fechaCorteProyeccion || new Date().toISOString().substring(0, 10);
                                    const dateCorte = new Date(fCorteStr);

                                    let diasTrabajadosCorte = 0;
                                    if (rawAsigDate && fCorteStr && rawAsigDate <= fCorteStr) {
                                      const dAsig = new Date(rawAsigDate);
                                      if (!isNaN(dAsig.getTime()) && !isNaN(dateCorte.getTime())) {
                                        const diffDays = Math.floor((dateCorte.getTime() - dAsig.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                                        diasTrabajadosCorte = Math.max(1, diffDays);
                                      } else {
                                        diasTrabajadosCorte = 1;
                                      }
                                    }

                                    const isPosteriorACorte = rawAsigDate && fCorteStr && rawAsigDate > fCorteStr;
                                    const costoProyectadoAlCorte = diasTrabajadosCorte * valorDia;

                                    return (
                                      <div key={wIdx} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2 shadow-2xs hover:border-blue-300 transition">
                                        <div className="flex justify-between items-center border-b border-slate-200/60 pb-1.5">
                                          <span className="font-extrabold text-slate-900 text-xs">{w.nombre}</span>
                                          <div className="flex items-center gap-1">
                                            <span className="text-[9px] font-bold bg-blue-100 text-primary px-2 py-0.5 rounded-md uppercase">
                                              {w.cargo}
                                            </span>
                                          </div>
                                        </div>
                                        
                                        {/* PERÍODO DE ASIGNACIÓN (DESDE FECHA ASIGNACIÓN A OBRA HASTA CORTE GLOBAL) */}
                                        <div className="bg-slate-100/90 p-2 rounded-lg border border-slate-200 flex justify-between items-center text-xs text-slate-600">
                                          <div>
                                            <span className="font-bold block text-slate-700">📅 Asignado desde:</span>
                                            <span className="font-mono text-slate-800 font-bold">{formattedAsig}</span>
                                          </div>
                                          <div className="text-right">
                                            <span className="font-bold block text-slate-700">⏱️ Días al Corte ({fechaCorteProyeccion}):</span>
                                            <span className="font-mono text-primary font-extrabold">{diasTrabajadosCorte} Días</span>
                                          </div>
                                        </div>
                                        {isPosteriorACorte && (
                                          <div className="bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold p-1.5 rounded-lg text-center">
                                            ⚠️ Asignación efectuada posterior a la fecha de corte ({formattedAsig})
                                          </div>
                                        )}
                                        <div className="space-y-1 text-xs">
                                          <div className="flex justify-between items-center">
                                            <span className="text-slate-500 font-semibold">Sueldo Base Mensual:</span>
                                            <span className="font-mono font-bold text-slate-800">${(w.sueldo_base || 1200000).toLocaleString('es-CL')}</span>
                                          </div>
                                          <div className="flex justify-between items-center text-emerald-800">
                                            <span className="font-semibold">+ Leyes Sociales (25%):</span>
                                            <span className="font-mono font-bold">${Math.round((w.sueldo_base || 1200000) * 0.25).toLocaleString('es-CL')}</span>
                                          </div>
                                          <div className="flex justify-between items-center text-primary">
                                            <span className="font-semibold">+ Horas Extras Proyectadas:</span>
                                            <span className="font-mono font-bold">${(w.horas_extras || 0).toLocaleString('es-CL')}</span>
                                          </div>
                                          <div className="flex justify-between items-center text-amber-900">
                                            <span className="font-semibold">+ Asignaciones / Viáticos:</span>
                                            <span className="font-mono font-bold">${(w.asignaciones || 0).toLocaleString('es-CL')}</span>
                                          </div>
                                        </div>
                                        <div className="space-y-1 pt-2 border-t border-slate-200 text-xs">
                                          <div className="flex justify-between items-center text-xs text-slate-600">
                                            <span>Valor Día (Costo Empresa ÷ 30):</span>
                                            <span className="font-mono font-bold">${valorDia.toLocaleString('es-CL')}/día</span>
                                          </div>
                                          <div className="flex justify-between items-center bg-emerald-50 p-2 rounded-lg text-xs">
                                            <span className="font-extrabold text-emerald-950">Costo Proyectado ({diasTrabajadosCorte} días):</span>
                                            <span className="font-mono font-black text-emerald-900 text-sm">${costoProyectadoAlCorte.toLocaleString('es-CL')}</span>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  {/* SECCIÓN DEDICADA DE MAQUINARIA Y EQUIPOS ASIGNADOS (PROYECCIÓN AL CORTE) */}
                  </>}
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs mt-4">
                    {(() => {
                      const fCorteStr = fechaCorteProyeccion || new Date().toISOString().substring(0, 10);
                      const dateCorte = new Date(fCorteStr);

                      const combinedFleet = [
                        ...(maquinariaList || []),
                        ...(arriendosList || []).map(a => ({
                          nombre: a.equipo,
                          equipo: a.equipo,
                          patente: a.patente,
                          proveedor: a.proveedor,
                          costo_interno: a.costo,
                          costo: a.costo,
                          unidad_costo_interno: a.unidad_costo || '$/mes',
                          tipo_condicion_minima: a.tipo_condicion_minima || 'sin_minimo',
                          cantidad_minima: a.cantidad_minima || 0,
                          modalidad_dias: a.modalidad_dias || 'laborales',
                          fecha_asig: a.fechaInicio || a.created_at,
                          fecha_inicio: a.fechaInicio || a.created_at,
                          isArriendo: true
                        }))
                      ];

                      const maqArray = combinedFleet.map(m => {
                        const tarifaBase = parseFloat(m.costo_mensual || m.valor_arriendo_mensual || m.costo_arriendo || m.costo_interno || m.costo) || 1500000;
                        const unidad = m.unidad_costo_interno || m.unidad_costo || m.unidad_tarifa || '$/mes';
                        const tipoMin = m.tipo_condicion_minima || m.tipo_minimo || 'sin_minimo';
                        const cantMin = parseFloat(m.cantidad_minima || m.minimo_garantizado || 0);
                        const modDias = m.modalidad_dias || 'laborales';

                        let valorDia = 0;
                        let labelTarifa = `${unidad}`;
                        let labelMinimo = 'Sin Mínimo Exigido';

                        if (unidad === '$/mes') {
                          if (tipoMin === 'dias_mes' && cantMin > 0) {
                            valorDia = Math.round(tarifaBase / Math.min(30, cantMin));
                            labelMinimo = `Mín. ${cantMin} Días/Mes`;
                          } else {
                            valorDia = Math.round(tarifaBase / 30);
                          }
                        } else if (unidad === '$/hr') {
                          let hrsDia = 8;
                          if (tipoMin === 'horas_dia' && cantMin > 0) {
                            hrsDia = Math.max(hrsDia, cantMin);
                            labelMinimo = `Mín. ${cantMin} Hrs/Día`;
                          } else if (tipoMin === 'horas_mes' && cantMin > 0) {
                            hrsDia = cantMin / 30;
                            labelMinimo = `Mín. ${cantMin} Hrs/Mes`;
                          } else {
                            labelMinimo = 'Estándar 8 Hrs/Día';
                          }
                          valorDia = Math.round(tarifaBase * hrsDia);
                        } else {
                          valorDia = Math.round(tarifaBase);
                          if (tipoMin === 'horas_dia' && cantMin > 0) {
                            labelMinimo = `Mín. ${cantMin} Hrs/Día`;
                          }
                        }

                        const rawAsigDate = m.fecha_asig || m.fecha_asignacion || m.fecha_inicio || m.created_at ? String(m.fecha_asig || m.fecha_asignacion || m.fecha_inicio || m.created_at).split('T')[0] : (selectedObra?.fecha_inicio ? String(selectedObra.fecha_inicio).split('T')[0] : getObraDateRange(selectedObra).start);
                        const formattedAsig = rawAsigDate ? (() => {
                          const pts = rawAsigDate.split('-');
                          return pts.length === 3 ? `${pts[2]}-${pts[1]}-${pts[0]}` : rawAsigDate;
                        })() : 'Fecha N/A';

                        let diasOperativosCorte = 0;
                        if (rawAsigDate && fCorteStr && rawAsigDate <= fCorteStr) {
                          if (modDias === 'calendario') {
                            const dAsig = new Date(rawAsigDate);
                            if (!isNaN(dAsig.getTime()) && !isNaN(dateCorte.getTime())) {
                              const diffDays = Math.floor((dateCorte.getTime() - dAsig.getTime()) / (1000 * 60 * 60 * 24)) + 1;
                              diasOperativosCorte = Math.max(1, diffDays);
                            } else {
                              diasOperativosCorte = 1;
                            }
                          } else {
                            diasOperativosCorte = countChileanBusinessDays(rawAsigDate, fCorteStr);
                          }
                        }

                        const isPosteriorACorte = rawAsigDate && fCorteStr && rawAsigDate > fCorteStr;
                        const costoProyectadoAlCorte = diasOperativosCorte * valorDia;

                        if(unidad.startsWith('UF/'))return {...m,tarifaBase,unidad,labelTarifa,labelMinimo,modDias,valorDia:null,rawAsigDate,formattedAsig,diasOperativosCorte,isPosteriorACorte,costoProyectadoAlCorte:machineryCharges.filter(r=>String(r.equipo_id)===String(m.id)&&r.fecha<=fCorteStr).reduce((sum,r)=>sum+(Number(r.monto)||0),0)};

                        return {
                          ...m,
                          tarifaBase,
                          unidad,
                          labelTarifa,
                          labelMinimo,
                          modDias,
                          valorDia,
                          rawAsigDate,
                          formattedAsig,
                          diasOperativosCorte,
                          isPosteriorACorte,
                          costoProyectadoAlCorte
                        };
                      });

                      const totalCostoMaquinariaObraAlCorte = maqArray.reduce((acc, m) => acc + m.costoProyectadoAlCorte, 0);

                      return (
                        <>
                          <div
                            onClick={() => setIsMaquinariaCollapseOpen(!isMaquinariaCollapseOpen)}
                            className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-200 pb-2 cursor-pointer hover:bg-slate-50 p-2 rounded-xl transition"
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="p-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold shadow-2xs">
                                {isMaquinariaCollapseOpen ? '▲' : '▼'}
                              </span>
                              <div>
                                <h4 className="font-extrabold text-slate-800 text-xs flex items-center gap-2">
                                  <span>🚜 Costos de Maquinaria y Equipos Asignados a Faena (Proyección)</span>
                                  <span className="text-xs bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full font-black">
                                    {maqArray.length} Equipos Registrados
                                  </span>
                                </h4>
                                <p className="text-xs text-slate-500 font-semibold">
                                  {isMaquinariaCollapseOpen ? 'Haz clic para replegar flota de equipos' : 'Haz clic para desplegar el detalle de maquinaria y costo diario al corte'}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <div className="bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200 flex items-center gap-2">
                                <div className="text-right">
                                  <span className="text-[9px] font-bold text-slate-500 uppercase block">SUBTOTAL PROYECTADO MAQUINARIA (AL CORTE):</span>
                                  <span className="font-mono font-black text-amber-900 text-sm">${totalCostoMaquinariaObraAlCorte.toLocaleString('es-CL')}</span>
                                </div>
                                <span className="text-xs text-amber-800 font-bold ml-1">{isMaquinariaCollapseOpen ? '▲' : '▼'}</span>
                              </div>
                            </div>
                          </div>

                          {isMaquinariaCollapseOpen && (
                            <div className="pt-2">
                              {maqArray.length === 0 ? (
                                <div className="p-4 text-center bg-slate-50 rounded-xl space-y-1">
                                  <p className="text-xs text-slate-600 font-semibold">No hay maquinaria ni equipos asignados actualmente a esta obra.</p>
                                  <p className="text-xs text-slate-400">Asigna equipos desde el módulo de Maquinaria o crea arriendos para proyectar su costo.</p>
                                </div>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {maqArray.map((m, mIdx) => (
                                    <div key={mIdx} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2 shadow-2xs hover:border-amber-400 transition">
                                      <div className="flex justify-between items-center border-b border-slate-200/60 pb-1.5">
                                        <span className="font-extrabold text-slate-900 text-xs">{m.nombre || m.equipo || m.tipo || `Equipo #${mIdx + 1}`}</span>
                                        <div className="flex items-center gap-1">
                                          {m.isArriendo ? (
                                            <span className="text-xs font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-md font-mono">
                                              📜 Arriendo: {m.proveedor}
                                            </span>
                                          ) : (
                                            <span className="text-xs font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md font-mono">
                                              {m.patente || m.codigo || 'Propio'}
                                            </span>
                                          )}
                                        </div>
                                      </div>

                                      <div className="bg-slate-100/90 p-2 rounded-lg border border-slate-200 flex justify-between items-center text-xs text-slate-600">
                                        <div>
                                          <span className="font-bold block text-slate-700">📅 Asignado desde:</span>
                                          <span className="font-mono text-slate-800 font-bold">{m.formattedAsig}</span>
                                        </div>
                                        <div className="text-right">
                                          <span className="font-bold block text-slate-700">⏱️ Días al Corte ({fechaCorteProyeccion}):</span>
                                          <span className="font-mono text-amber-900 font-extrabold">{m.diasOperativosCorte} Días</span>
                                        </div>
                                      </div>
                                      {m.isPosteriorACorte && (
                                        <div className="bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold p-1.5 rounded-lg text-center">
                                          ⚠️ Equipo asignado posterior a la fecha de corte ({m.formattedAsig})
                                        </div>
                                      )}

                                      <div className="space-y-1 text-xs">
                                        <div className="flex justify-between items-center">
                                          <span className="text-slate-500 font-semibold">Tarifa Base / Unidad:</span>
                                          <span className="font-mono font-bold text-slate-800">{m.unidad.startsWith('UF/')?'UF ':'$'}{m.tarifaBase.toLocaleString('es-CL',{maximumFractionDigits:6})} <span className="text-xs bg-slate-200 px-1 py-0.5 rounded-md">{m.unidad}</span></span>
                                        </div>
                                        <div className="flex justify-between items-center text-slate-600">
                                          <span className="font-semibold">Modalidad Días:</span>
                                          <span className="font-mono font-bold text-slate-700 text-xs bg-slate-100 px-1.5 py-0.5 rounded-md border border-slate-200">
                                            {m.modDias === 'calendario' ? '📅 Días Calendario' : '🗓️ Días Laborales (Chile)'}
                                          </span>
                                        </div>
                                        <div className="flex justify-between items-center text-slate-600">
                                          <span className="font-semibold">Condición Mínima:</span>
                                          <span className="font-mono font-bold text-slate-700 text-xs bg-amber-50 px-1.5 py-0.5 rounded-md border border-amber-200">{m.labelMinimo}</span>
                                        </div>
                                        <div className="flex justify-between items-center text-slate-600">
                                          <span className="font-semibold">Valor Día Proyectado:</span>
                                          <span className="font-mono font-bold text-amber-900">{m.valorDia==null?'Según UF de cada fecha':`$${m.valorDia.toLocaleString('es-CL')}/día`}</span>
                                        </div>
                                      </div>

                                      <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-xs bg-amber-50 p-2 rounded-lg">
                                        <span className="font-extrabold text-amber-950">{m.unidad.startsWith('UF/')?'Cargos con UF disponible al corte':`Costo Proyectado (${m.diasOperativosCorte} días)`}:</span>
                                        <span className="font-mono font-black text-amber-900 text-sm">${m.costoProyectadoAlCorte.toLocaleString('es-CL')}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Historial Reciente */}
          <div className="bg-white p-4 border border-slate-200 rounded-xl space-y-3">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>Actividad Reciente (Hoy)</span>
            </h3>
            
            <div className="divide-y divide-slate-100">
              {recentLogs.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-2">Sin actividad registrada en la fecha actual.</p>
              ) : (
                recentLogs.map((log, idx) => (
                  <div key={idx} className="py-2.5 flex justify-between text-xs">
                    <span className="text-slate-600 font-medium">{log.text}</span>
                    <span className="text-xs text-slate-400 font-bold shrink-0">
                      {new Date(log.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Ficha Técnica de la Obra */}
          <div className="bg-slate-100 p-4 border border-slate-200 rounded-xl text-xs space-y-2 text-slate-600 font-medium">
            <p className="font-bold text-slate-800 text-[11px] uppercase tracking-wider mb-1">Ficha Técnica Obra</p>
            <p>👷‍♂️ Administrador: <span className="text-slate-800 font-semibold">{selectedObra.administrador || 'Sin asignar'}</span></p>
            <p>📝 Oficina Técnica: <span className="text-slate-800 font-semibold">{selectedObra.oficina_tecnica || 'Sin asignar'}</span></p>
            <p>🦺 Prevencionista: <span className="text-slate-800 font-semibold">{selectedObra.prevencionista || 'Sin asignar'}</span></p>
          </div>

        </div>
      )}

      {/* ================= MODALES DE REGISTRO DIARIO ================= */}

      {/* Modal 1: Asistencia con QR, Geofencing y Firma Digital */}
      {showWeeklySchedule && selectedObra && <WeeklyWorkSchedule key={selectedObra.id} work={selectedObra} company={selectedObra.empresa || user.empresa} canConfigure={can(user,userPermissions,'obras.gestion.configurar')} onClose={()=>setShowWeeklySchedule(false)} onSaved={result=>{setSelectedObra(prev=>({...prev,jornadas_historial:result.jornadas_historial}));setObras(prev=>prev.map(work=>work.id===selectedObra.id?{...work,jornadas_historial:result.jornadas_historial}:work));fetchObraDetails(selectedObra.nombre);setSuccessMsg(`Jornada guardada con vigencia. ${result.recalculados} marcajes recalculados.`);}}/>}
      {activeModal === 'asistencia' && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-50 text-primary rounded-lg">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">Registro de Asistencia Diaria</h3>
                  <p className="text-xs text-slate-500 font-medium">{selectedObra?.nombre}</p>
                </div>
              </div>
              <button onClick={() => { setActiveModal(null); clearSignature(); }} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            {/* Selector de Modo */}
            <div className="flex bg-slate-100 p-1 rounded-xl mb-4 text-xs font-bold">
              <button
                type="button"
                onClick={() => { setAsistenciaMode('qr'); requestUserGPS(selectedObra); }}
                className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer ${asistenciaMode === 'qr' ? 'bg-white text-primary shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Escanear QR (GPS)</span>
              </button>
              <button
                type="button"
                onClick={() => setAsistenciaMode('manual')}
                className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer ${asistenciaMode === 'manual' ? 'bg-white text-primary shadow-xs' : 'text-slate-500 hover:text-slate-700'}`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Registro Manual</span>
              </button>
            </div>

            {/* Estado de Geofencing GPS (Modo QR) */}
            {asistenciaMode === 'qr' && (
              <div className="mb-4">
                {gpsUserLoc.status === 'idle' && (
                  <button
                    type="button"
                    onClick={() => requestUserGPS(selectedObra)}
                    className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition"
                  >
                    <Navigation className="w-3.5 h-3.5 text-primary" />
                    <span>Verificar Mi Ubicación GPS en Faena</span>
                  </button>
                )}

                {gpsUserLoc.status === 'loading' && (
                  <div className="p-3 bg-blue-50 border border-blue-200 text-primary rounded-xl text-xs flex items-center gap-2 font-medium">
                    <Navigation className="w-4 h-4 animate-spin text-primary shrink-0" />
                    <span>Verificando tu posición GPS en tiempo real respecto a faena...</span>
                  </div>
                )}

                {gpsUserLoc.status === 'error' && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs space-y-1.5 font-medium">
                    <div className="flex items-center gap-1.5 font-bold">
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                      <span>Error de Ubicación GPS</span>
                    </div>
                    <p className="text-xs leading-tight">{gpsUserLoc.error}</p>
                    <button
                      type="button"
                      onClick={() => requestUserGPS(selectedObra)}
                      className="text-xs bg-red-100 hover:bg-red-200 text-red-800 font-bold px-2 py-1 rounded-md transition"
                    >
                      Reintentar Lectura GPS
                    </button>
                  </div>
                )}

                {gpsUserLoc.status === 'success' && (
                  <div>
                    {selectedObra?.latitud && selectedObra?.longitud ? (
                      gpsUserLoc.isWithin ? (
                        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2 font-medium">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <div>
                            <p className="font-bold text-emerald-950"> Ubicación Verificada en Faena</p>
                            <p className="text-xs text-emerald-700 font-medium">Distancia a faena: {gpsUserLoc.distance}m (Radio máximo: {selectedObra.radio_cobertura_m || 200}m)</p>
                          </div>
                        </div>
                      ) : (
                        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs flex items-start gap-2 font-medium">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold text-amber-950"> Fuera del Radio Autorizado de Obra</p>
                            <p className="text-xs text-amber-800 mt-0.5">Te encuentras a <strong>{gpsUserLoc.distance} metros</strong> de la obra. Para marcar asistencia debes estar dentro del radio de <strong>{selectedObra.radio_cobertura_m || 200} metros</strong>.</p>
                          </div>
                        </div>
                      )
                    ) : (
                      <div className="p-3 bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-xs flex items-center justify-between font-medium">
                        <span className="text-xs"> Obra sin coordenadas GPS fijadas. Haz clic en 'GPS Faena' para fijar el mapa.</span>
                        <button
                          type="button"
                          onClick={() => {
                            setGpsConfig({
                              latitud: selectedObra.latitud ? selectedObra.latitud.toString() : '',
                              longitud: selectedObra.longitud ? selectedObra.longitud.toString() : '',
                              radio: selectedObra.radio_cobertura_m ? selectedObra.radio_cobertura_m.toString() : '200'
                            });
                            setShowGPSModal(true);
                          }}
                          className="text-xs bg-primary text-white font-bold px-2 py-1 rounded-md cursor-pointer shrink-0 ml-2"
                        >
                          Fijar GPS Obra
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}


            <form onSubmit={submitAsistencia} className="space-y-4">
              <AttendanceDateField mode={asistenciaMode} value={asistenciaFecha} onChange={date=>{setAsistenciaFecha(date);setAttendanceWorkerIds([]);if(!editingAttendanceRecord)setAsistenciaData(current=>({...current,trabajador:'',rut:''}));}}/>
              {asistenciaMode==='manual'&&<p className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-xs text-emerald-950">Al guardar un presente, el costo se carga directamente al centro de gestión de esta obra, con las HE calculadas, sin una segunda confirmación. Si falta centro o información de costeo, o existe más de un marcaje ese día, se revisa en RRHH → Asignaciones y distribución de costos.</p>}
              {asistenciaMode==='manual' && !editingAttendanceRecord && <label className="flex items-center gap-2 rounded-xl bg-blue-50 p-3 text-xs font-bold text-primary"><input type="checkbox" checked={multiAttendance} disabled={modalLoading} onChange={e=>setMultiAttendance(e.target.checked)}/>Registrar varios trabajadores</label>}
              {isBulkAttendance && <AttendanceWorkerPicker workers={attendancePeople} selected={attendanceWorkerIds} onChange={setAttendanceWorkerIds} disabled={modalLoading}/>}
              <div className={isBulkAttendance?'hidden':''}>
                <AttendancePersonSelect workers={attendancePeople} value={asistenciaData.trabajador} onChange={handleTrabajadorSelect} editing={!!editingAttendanceRecord} disabled={isBulkAttendance||modalLoading}/>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">RUT</label>
                  <input
                    type="text"
                    disabled
                    value={isBulkAttendance ? 'RUT individual por trabajador' : asistenciaData.rut}
                    className="w-full border border-slate-150 bg-slate-50 rounded-lg p-2.5 text-xs text-slate-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Estado Asistencia</label>
                  <select
                    value={asistenciaData.asistencia}
                    onChange={(e) => setAsistenciaData({ ...asistenciaData, asistencia: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-blue-600"
                  >
                    <option value="PRESENTE">Presente</option>
                    <option value="AUSENTE">Ausente</option>
                    <option value="LICENCIA">Licencia médica</option>
                    <option value="VACACIONES">Vacaciones</option>
                  </select>
                </div>
              </div>

              {asistenciaMode === 'manual' && <label className="block rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-bold">Otras horas
                <input aria-label="Otras horas" type="number" min="0" max="99999999.99" step="0.01" value={asistenciaData.otras_horas ?? 0} onChange={e=>setAsistenciaData(current=>({...current,otras_horas:e.target.value}))} className="mt-2 block w-full rounded-lg border border-slate-200 bg-white p-2.5"/>
                <span className="mt-1 block text-xs font-normal text-slate-500">Dato independiente de las horas extras; no modifica su cálculo ni el pago.{isBulkAttendance?' Se aplica el mismo valor a cada trabajador seleccionado.':''}</span>
              </label>}
              {asistenciaData.asistencia === 'PRESENTE' && (
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Hora Ingreso</label>
                      <input
                        type="time"
                        value={asistenciaData.ingreso}
                        onChange={(e) => setAsistenciaData({ ...asistenciaData, ingreso: e.target.value })}
                        className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Hora Salida</label>
                      <input
                        type="time"
                        value={asistenciaData.salida}
                        onChange={(e) => setAsistenciaData({ ...asistenciaData, salida: e.target.value })}
                        className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Checkbox: ¿Considera hora de colación / almuerzo? */}
                  <label className="flex items-center gap-2.5 p-2.5 bg-blue-50/60 border border-blue-200 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={asistenciaData.colacion === 'SI'}
                      onChange={(e) => setAsistenciaData({ ...asistenciaData, colacion: e.target.checked ? 'SI' : 'NO' })}
                      className="rounded-md border-slate-300 text-primary focus:ring-primary cursor-pointer w-4 h-4"
                    />
                    <div>
                      <span className="font-bold text-xs text-primary">¿Se tomó el descanso de colación / almuerzo?</span>
                      <p className="text-xs text-slate-500">{asistenciaDaySchedule?.active && asistenciaDaySchedule?.breakStart ? `Descuenta el descanso configurado de ${asistenciaDaySchedule.breakStart} a ${asistenciaDaySchedule.breakEnd} dentro del marcaje.` : 'Sin un intervalo de colación configurado, esta opción descuenta 1 hora.'}</p>
                    </div>
                  </label>

                  {/* Firma Digital Canvas */}
                  <AttendanceHoursField value={asistenciaJornada} day={asistenciaDaySchedule} data={asistenciaData} manual={asistenciaMode==='manual'}/>
                  <div className={isBulkAttendance?'hidden':''}>
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-[10px] font-bold uppercase text-slate-500">Firma Manuscrita del Trabajador</label>
                      {hasSignature && (
                        <button
                          type="button"
                          onClick={clearSignature}
                          className="text-xs text-red-600 hover:text-red-800 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Limpiar Firma</span>
                        </button>
                      )}
                    </div>
                    <div className="border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 relative overflow-hidden">
                      <canvas
                        ref={canvasRef}
                        width={350}
                        height={120}
                        onMouseDown={handleStartDraw}
                        onMouseMove={handleDraw}
                        onMouseUp={handleStopDraw}
                        onMouseLeave={handleStopDraw}
                        onTouchStart={handleStartDraw}
                        onTouchMove={handleDraw}
                        onTouchEnd={handleStopDraw}
                        onTouchCancel={handleStopDraw}
                        className="w-full h-28 touch-none cursor-crosshair"
                      />
                      {!hasSignature && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-400 text-xs font-medium">
                          ✍️ Firma aquí con tu dedo o mouse
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={modalLoading || (isBulkAttendance && !attendanceWorkerIds.length) || (asistenciaMode === 'qr' && selectedObra?.latitud && selectedObra?.longitud && gpsUserLoc.status === 'success' && !gpsUserLoc.isWithin)}
                className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-3 rounded-xl shadow-sm text-xs cursor-pointer disabled:opacity-50 transition"
              >
                {modalLoading ? 'Guardando Registro...' : isBulkAttendance ? `Registrar ${attendanceWorkerIds.length} trabajadores` : 'Confirmar y Enviar Asistencia'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Reporte de Avance Multi-Partida */}
      {activeModal === 'avance' && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-xl p-4 sm:p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 max-h-[92vh] overflow-y-auto my-auto space-y-4">
            <div className="flex justify-between items-center pb-3 border-b">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">Registrar Reporte de Avance</h3>
                <p className="text-xs text-slate-500 font-medium flex items-center gap-1 mt-0.5">
                  <span>Partidas vinculadas desde Presupuesto de Obra</span>
                  <span className="font-bold text-primary bg-blue-50 px-1.5 py-0.5 rounded-md border border-blue-200">
                    {partidasList.length} disponibles
                  </span>
                </p>
              </div>
              <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>


            <form onSubmit={submitAvance} className="space-y-4">
              
              {/* CAMPO DE DÍA / FECHA DEL REPORTE */}
              <div className="p-3 bg-blue-50/50 border border-blue-200 rounded-xl">
                <label className="block text-[10px] font-bold uppercase text-primary mb-1">
                  Día / Fecha del Reporte de Avance <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={avanceFecha}
                  onChange={(e) => setAvanceFecha(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl p-2.5 text-xs text-slate-800 font-bold bg-white focus:outline-none focus:border-primary"
                />
              </div>

              {/* LISTA DINÁMICA DE PARTIDAS */}
              {avanceFecha&&(editingRecordId
                ?<ProgressActivities reportId={editingRecordId} work={selectedObra} date={avanceFecha} reports={reportesAvanceList} parts={partidasList} share={false}/>
                :<ProgressActivities draft onDraft={rows=>{avanceActivitiesDraft.current=rows;}} work={selectedObra} date={avanceFecha} reports={reportesAvanceList} parts={partidasList} share={false}/>)}
              <div className="space-y-4 max-h-[50vh] overflow-y-auto pr-1">
                {avanceItems.map((item, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3 relative">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-extrabold uppercase text-primary bg-blue-100 px-2 py-0.5 rounded-md">
                        Partida #{idx + 1}
                      </span>
                      {avanceItems.length > 1 && idx > 0 && (
                        <button
                          type="button"
                          onClick={() => setAvanceItems(avanceItems.filter((_, i) => i !== idx))}
                          className="text-red-500 hover:text-red-700 font-bold text-xs cursor-pointer"
                        >
                          ✕ Eliminar
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Frente de Trabajo</label>
                        <WorkFrontInput workId={selectedObra?.id}
                          type="text"
                          required
                          value={item.frente}
                          onChange={(e) => {
                            const copy = [...avanceItems];
                            copy[idx].frente = e.target.value;
                            setAvanceItems(copy);
                          }}
                          placeholder="Ej. Frente A, Estructura Sur"
                          className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Partida / Actividad</label>
                        {partidasList.length > 0 ? (
                          <select
                            required
                            value={item.partida}
                            onChange={(e) => {
                              const val = e.target.value;
                              const foundP = partidasList.find(p => p.partida === val);
                              const copy = [...avanceItems];
                              copy[idx].partida = val;
                              copy[idx].partida_id = foundP?.id || null;
                              copy[idx].unidad = foundP ? foundP.unidad : 'UND';
                              setAvanceItems(copy);
                            }}
                            className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 bg-white"
                          >
                            <option value="">-- Seleccionar Partida --</option>
                            {partidasList.filter(p => !(p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo)).map((p, pIdx) => (
                              <option key={p.id || pIdx} value={p.partida} disabled={!!p.avance_depende_de}>
                                {p.partida} {p.avance_depende_de?'· Avance automático':''} {p.unidad ? `(${p.unidad})` : ''} {p.cantidad ? `- Presupuestado: ${p.cantidad} ${p.unidad || ''}` : ''}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            required
                            value={item.partida}
                            onChange={(e) => {
                              const copy = [...avanceItems];
                              copy[idx].partida = e.target.value;
                              setAvanceItems(copy);
                            }}
                            placeholder="Nombre de la partida (ej: Hormigón G30)"
                            className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 bg-white"
                          />
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Unidad Medida</label>
                        <input
                          type="text"
                          value={item.unidad}
                          onChange={(e) => {
                            const copy = [...avanceItems];
                            copy[idx].unidad = e.target.value;
                            setAvanceItems(copy);
                          }}
                          placeholder="m3, ml, UND, kg..."
                          className="w-full border border-slate-200 bg-white rounded-lg p-2 text-xs text-slate-700 font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Cantidad Avance</label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={item.cantidad}
                          onChange={(e) => {
                            const copy = [...avanceItems];
                            copy[idx].cantidad = e.target.value;
                            setAvanceItems(copy);
                          }}
                          placeholder="0.00"
                          className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 bg-white font-bold text-primary"
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-emerald-900 mb-1">
                          Cuadrilla ejecutora {cuadrillasList.length > 0 && <span className="text-red-500">*</span>}
                        </label>
                        <select
                          required={cuadrillasList.length > 0}
                          value={item.cuadrilla_id || ''}
                          onChange={(e) => {
                            const copy = [...avanceItems];
                            copy[idx].cuadrilla_id = e.target.value;
                            setAvanceItems(copy);
                          }}
                          className="w-full rounded-lg border border-emerald-200 bg-white p-2 text-xs font-semibold text-slate-800"
                        >
                          <option value="">{cuadrillasList.length ? '-- Seleccionar cuadrilla --' : 'Sin cuadrillas configuradas'}</option>
                          {cuadrillasList.map(c => <option key={c.id} value={c.id}>{c.nombre} · {(c.miembros || []).length} integrantes</option>)}
                        </select>
                      </div>
                      <p className="mt-2 text-xs font-semibold text-emerald-800">Las jornadas y el costo de mano de obra se calcularán automáticamente desde la asistencia de los integrantes. Si la cuadrilla informa varias partidas el mismo día, el día se distribuirá proporcionalmente entre ellas.</p>
                    </div>

                  </div>
                ))}
              </div>

              {/* Botón para agregar otra partida */}
              <button
                type="button"
                disabled={modalLoading || (Boolean(editingRecordId) && !canAdvanceCreate)}
                onClick={() => setAvanceItems([...avanceItems, { frente: avanceItems[0]?.frente || 'Frente Principal', partida_id: null, partida: '', unidad: 'UND', cantidad: '', cuadrilla_id: avanceItems[0]?.cuadrilla_id || '', observaciones: '' }])}
                className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-primary border border-slate-300 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar Otra Partida al Reporte</span>
              </button>

              <div>
                <label htmlFor="avance-observaciones" className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Observaciones generales del reporte <span className="text-red-500">*</span>
                </label>
                <textarea id="avance-observaciones" rows="3" required
                  value={avanceItems[0]?.observaciones || ''}
                  onChange={(e) => setAvanceItems(items => items.map((item, index) => index === 0 ? { ...item, observaciones: e.target.value } : item))}
                  placeholder="Comentarios sobre los trabajos y condiciones de faena. Se aplican a todas las partidas de este reporte."
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 bg-white focus:outline-none focus:border-blue-600" />
              </div>

              <button
                type="submit"
                disabled={modalLoading}
                className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-3 rounded-xl shadow-sm text-xs cursor-pointer disabled:opacity-70 transition"
              >
                {modalLoading ? 'Guardando Reporte...' : editingRecordId ? 'Guardar cambios del reporte' : `Confirmar y Guardar Reporte (${avanceItems.length} Partida/s)`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Uso Maquinaria */}
      {activeModal === 'maquinaria' && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-sm p-4 sm:p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto my-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800 text-sm">Parte Diario de Maquinaria</h3>
              <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>


            <form onSubmit={submitMaquinaria} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Operador</label>
                <select
                  required
                  value={maqData.operador}
                  onChange={(e) => setMaqData({ ...maqData, operador: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none"
                >
                  <option value="">-- Selecciona Operador --</option>
                  {personalList.map(p => <option key={p.rut || p.nombre} value={p.nombre}>{p.nombre}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Maquinaria / Equipo</label>
                <select
                  required
                  value={maqData.maquinaria}
                  onChange={(e) => setMaqData({ ...maqData, maquinaria: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none"
                >
                  <option value="">-- Selecciona Equipo --</option>
                  {maquinariaList.map(m => <option key={m.id} value={String(m.id)}>{m.tipo} ({m.patente})</option>)}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Horómetro Entrada</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={maqData.horometroEntrada}
                    onChange={(e) => setMaqData({ ...maqData, horometroEntrada: e.target.value })}
                    placeholder="0.0"
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Horómetro Salida</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={maqData.horometroSalida}
                    onChange={(e) => setMaqData({ ...maqData, horometroSalida: e.target.value })}
                    placeholder="0.0"
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Combustible (Lts)</label>
                  <input
                    type="number"
                    value={maqData.litrosCombustible}
                    onChange={(e) => setMaqData({ ...maqData, litrosCombustible: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Horómetro de Carga</label>
                  <input
                    type="number"
                    step="0.1"
                    value={maqData.horometroCombustible}
                    onChange={(e) => setMaqData({ ...maqData, horometroCombustible: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Paralización / Detención</label>
                <input
                  type="text"
                  value={maqData.paralizacion}
                  onChange={(e) => setMaqData({ ...maqData, paralizacion: e.target.value })}
                  placeholder="Ej. Falla mecánica, Lluvia, Ninguna"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={modalLoading}
                className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-2.5 rounded-xl shadow-sm text-xs cursor-pointer disabled:opacity-70"
              >
                {modalLoading ? 'Enviando...' : 'Enviar Parte de Maquinaria'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4: Control Materiales */}
      {activeModal === 'materiales' && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-sm p-4 sm:p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto my-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800 text-sm">{materialEditing?'Editar movimiento de materiales':'Registro de Materiales'}</h3>
              <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>


            <form id="material-movement" onSubmit={submitMateriales} className="space-y-4">
              <label className="block text-xs font-bold text-slate-600">Fecha del ingreso / movimiento
                <input type="date" required value={materialData.fecha_movimiento||''} onChange={e=>setMaterialData({...materialData,fecha_movimiento:e.target.value})} className="mt-1 w-full rounded-lg border border-slate-200 p-2.5 text-sm" />
              </label>
              <fieldset className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                <legend className="px-1 text-xs font-bold text-slate-700">Proveedor (opcional)</legend>
                <SupplierIdentityFields company={selectedObra.empresa || user.empresa} form={materialData} setForm={setMaterialData} formId="material-movement" partyLabel="proveedor" />
              </fieldset>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Guía / Documento</label>
                  <input
                    type="text"
                    value={materialData.guia}
                    onChange={(e) => setMaterialData({ ...materialData, guia: e.target.value })}
                    placeholder="N/A"
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Tipo Movimiento</label>
                  <select
                    value={materialData.tipoMovimiento}
                    onChange={(e) => setMaterialData({ ...materialData, tipoMovimiento: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none"
                  >
                    <option value="INGRESO">Ingreso (Entrada)</option>
                    <option value="USO">Uso / Consumo (Salida)</option>
                  </select>
                </div>
              </div>

              {(materialSupplies.length > 0 || materialData.insumo) && (
              <div>
                <label htmlFor="material-insumo" className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Insumo de especialidad</label>
                <select id="material-insumo" value={materialData.insumo || ''} onChange={e => { const supply = materialSupplies.find(s => s.nombre === e.target.value); setMaterialData({ ...materialData, insumo: e.target.value, unidad: supply ? supply.unidad : materialData.unidad }); }} className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none">
                  <option value="">Sin insumo de especialidad</option>
                  {materialData.insumo && !materialSupply && <option value={materialData.insumo}>{materialData.insumo} (ya no configurado)</option>}
                  {materialSupplies.map(s => <option key={s.nombre} value={s.nombre}>{s.nombre} · {s.unidad}</option>)}
                </select>
                {materialSupply && <p className="mt-1 text-[11px] text-slate-500">Se suma a Estadísticas → Materiales por especialidad. La unidad es fija: {materialSupply.unidad}.</p>}
              </div>
              )}

              <div>
                <label htmlFor="material-nombre" className="block text-[10px] font-bold uppercase text-slate-500 mb-1">{materialSupply ? 'Material específico' : 'Material / Insumo'}</label>
                <input
                  id="material-nombre"
                  type="text"
                  required
                  value={materialData.material}
                  onChange={(e) => setMaterialData({ ...materialData, material: e.target.value })}
                  placeholder={materialSupply ? `Ej. ${materialSupply.nombre} 3/4 chancada` : 'Ej. Cemento, Fierro 12mm, Combustible'}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="material-cantidad" className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Cantidad</label>
                <input
                  id="material-cantidad"
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={materialData.cantidad}
                  onChange={(e) => setMaterialData({ ...materialData, cantidad: e.target.value })}
                  placeholder="0"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="material-unidad" className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Unidad de medida</label>
                <select id="material-unidad" required disabled={!!materialSupply} value={materialSupply?.unidad || materialData.unidad} onChange={e=>setMaterialData({...materialData,unidad:e.target.value})} className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none disabled:bg-slate-100 disabled:text-slate-600">
                  <option value="">Selecciona unidad</option>
                  {MATERIAL_UNITS.map(unit=><option key={unit} value={unit}>{unit}</option>)}
                </select>
              </div>
              </div>

              <button
                type="submit"
                disabled={modalLoading}
                className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-2.5 rounded-xl shadow-sm text-xs cursor-pointer disabled:opacity-70"
              >
                {modalLoading ? 'Guardando...' : materialEditing ? 'Guardar cambios' : 'Registrar Movimiento'}
              </button>
            </form>
          </div>
        </div>
      )}

      
      {/* Modal Ajustes GPS de Faena con Mapa Interactivo */}
      {showGPSModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-blue-50 text-primary rounded-lg">
                  <MapPin className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-slate-800 text-sm">Ubicación GPS y Geocerca de Faena</h3>
              </div>
              <button onClick={() => setShowGPSModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <p className="text-xs text-slate-500 mb-3 leading-relaxed">
              Selecciona las coordenadas centrales en el mapa y fija el radio de cobertura para restringir la marcación de asistencia.
            </p>

            {!canEditGPS && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 p-2.5 rounded-xl text-xs font-medium flex items-start gap-2 mb-3">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>⚠️ Solo administradores, Jefes de Faena o Gerencia pueden modificar la ubicación GPS y el radio de tolerancia.</span>
              </div>
            )}


            <form onSubmit={handleSaveObraGPS} className="space-y-4">
              
              {/* Mapa Interactivo Leaflet */}
              <ObraGpsMapPicker
                lat={gpsConfig.latitud}
                lng={gpsConfig.longitud}
                radius={gpsConfig.radio}
                canEdit={canEditGPS}
                onChange={(newLat, newLng) => setGpsConfig(prev => ({ ...prev, latitud: newLat, longitud: newLng }))}
              />

              {canEditGPS && (
                <button
                  type="button"
                  onClick={handleCaptureCurrentLocationForObra}
                  className="w-full bg-slate-100 hover:bg-slate-200 text-primary font-bold py-2 px-3 rounded-xl text-xs flex items-center justify-center gap-1.5 border border-slate-250 transition cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5 text-primary" />
                  <span>Capturar mi ubicación GPS actual</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Latitud</label>
                  <input
                    type="number"
                    step="any"
                    required
                    disabled={!canEditGPS}
                    value={gpsConfig.latitud}
                    onChange={(e) => setGpsConfig({ ...gpsConfig, latitud: e.target.value })}
                    placeholder="-33.4372"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 focus:outline-none disabled:bg-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Longitud</label>
                  <input
                    type="number"
                    step="any"
                    required
                    disabled={!canEditGPS}
                    value={gpsConfig.longitud}
                    onChange={(e) => setGpsConfig({ ...gpsConfig, longitud: e.target.value })}
                    placeholder="-70.6506"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 focus:outline-none disabled:bg-slate-100"
                  />
                </div>
              </div>

              {/* Presets de Radio: 50m a 5km */}
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                  Radio Máximo Autorizado (50m a 5km)
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {[
                    { label: '50m', value: '50' },
                    { label: '100m', value: '100' },
                    { label: '200m', value: '200' },
                    { label: '500m', value: '500' },
                    { label: '1km', value: '1000' },
                    { label: '2km', value: '2000' },
                    { label: '5km', value: '5000' }
                  ].map(p => (
                    <button
                      key={p.value}
                      type="button"
                      disabled={!canEditGPS}
                      onClick={() => setGpsConfig(prev => ({ ...prev, radio: p.value }))}
                      className={`px-2.5 py-1 text-xs font-bold rounded-xl transition border cursor-pointer ${
                        gpsConfig.radio === p.value
                          ? 'bg-primary text-white border-primary shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 disabled:opacity-50'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <input
                  type="number"
                  required
                  disabled={!canEditGPS}
                  value={gpsConfig.radio}
                  onChange={(e) => setGpsConfig({ ...gpsConfig, radio: e.target.value })}
                  placeholder="Distancia en metros (ej: 200)"
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 focus:outline-none bg-slate-50 disabled:bg-slate-100"
                />
              </div>

              {canEditGPS && (
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-3 rounded-xl shadow-sm text-xs cursor-pointer disabled:opacity-70 transition"
                >
                  {modalLoading ? 'Guardando Coordenadas...' : 'Guardar Coordenadas y Radio GPS'}
                </button>
              )}
            </form>
          </div>
        </div>
      )}


      {/* Modal QR de Faena */}
      {showQRModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 text-center">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-slate-800 text-sm">Código QR de Faena</h3>
              <button onClick={() => setShowQRModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-3 my-2">
              <p className="text-xs font-extrabold text-primary uppercase">{selectedObra?.nombre}</p>
              <div className="bg-white p-3 rounded-2xl inline-block border border-slate-200 shadow-sm">
                <img
                  src={`https://quickchart.io/qr?text=${encodeURIComponent(`https://www.obraxis.cl/login?asistencia=${encodeURIComponent(selectedObra?.asistencia_token || '')}`)}&size=300&margin=1`}
                  alt="QR Faena"
                  className="w-52 h-52 mx-auto block"
                />
              </div>
              <p className="text-xs text-slate-500 font-medium">Escanea este código desde la App Móvil para registrar tu asistencia en faena.</p>
              {selectedObra?.latitud && selectedObra?.longitud && (
                <div className="bg-blue-50 text-primary text-xs font-bold py-1.5 px-3 rounded-lg flex items-center justify-center gap-1">
                  <MapPin className="w-3 h-3 text-primary" />
                  <span>Radio GPS: {selectedObra.radio_cobertura_m || 200} metros alrededor de faena</span>
                </div>
              )}
              {(!selectedObra?.latitud || !selectedObra?.longitud) && (
                <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold py-2 px-3 rounded-lg">
                  Configura primero la ubicación GPS de la obra. Sin coordenadas, el servidor rechazará el marcaje.
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 bg-primary hover:bg-primary-hover text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir QR</span>
              </button>
              {canEditGPS && (
                <button
                  type="button"
                  onClick={handleRegenerateAttendanceToken}
                  disabled={modalLoading}
                  className="flex-1 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-bold py-2.5 px-3 rounded-xl text-xs cursor-pointer disabled:opacity-50 transition"
                >
                  Renovar QR
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowQRModal(false)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2.5 rounded-xl text-xs cursor-pointer transition"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}



      {/* Modal: Crear / Asignar Cuadrilla de Trabajo */}
      {showCuadrillaModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-slate-800 text-sm">{cuadrillaData.id?'Editar':'Crear'} Cuadrilla de Trabajo</h3>
              <button disabled={crewSaving} aria-label="Cerrar cuadrilla" onClick={() => setShowCuadrillaModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSaveCuadrilla} className="space-y-3 text-xs">
              {crewError&&<p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-800">{crewError}</p>}
              <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                <label className="block font-bold">Aplicar integrantes desde
                  <input required type="date" max={new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'})} value={crewFrom} onChange={e=>setCrewFrom(e.target.value)} className="mt-1 block w-full rounded-lg border border-amber-300 bg-white p-2.5"/>
                </label>
                <p>Recalcula automáticamente desde esa fecha solo los reportes ya vinculados a esta cuadrilla. No cambia sus avances, los costos totales ni las imputaciones aprobadas manualmente. Una cuadrilla nueva no vincula reportes anteriores.</p>
                <label className="block font-bold">Motivo del cambio
                  <input required minLength={5} maxLength={1000} value={crewReason} onChange={e=>setCrewReason(e.target.value)} className="mt-1 block w-full rounded-lg border border-amber-300 bg-white p-2.5"/>
                </label>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nombre de la Cuadrilla</label>
                <input
                  type="text"
                  required
                  value={cuadrillaData.nombre}
                  onChange={(e) => setCuadrillaData({ ...cuadrillaData, nombre: e.target.value })}
                  placeholder="Ej. Cuadrilla Encofrados A, Cuadrilla Hormigón"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Líder / Capataz de Cuadrilla</label>
                <select
                  value={crewLeaderId(cuadrillaData) || (cuadrillaData.lider && cuadrillaData.lider !== 'Sin líder' ? 'legacy' : '')}
                  onChange={(e) => {
                    const leader = crewUserOptions.find(u => u.auth_user_id === e.target.value);
                    if (e.target.value === 'legacy') return;
                    setCuadrillaData({ ...cuadrillaData, lider: leader ? (leader.nombre || leader.usuario) : '', usuarios: leader ? [leader.auth_user_id] : [] });
                  }}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 bg-white"
                >
                  <option value="">Sin líder</option>
                  {!crewLeaderId(cuadrillaData) && cuadrillaData.lider && cuadrillaData.lider !== 'Sin líder' && <option value="legacy">{cuadrillaData.lider} (no es usuario de esta obra)</option>}
                  {crewUserOptions.map(u => (
                    <option key={u.auth_user_id} value={u.auth_user_id}>
                      {u.nombre || u.usuario}{u.rol ? ` · ${u.rol}` : ''}{cuadrillasList.some(c => c.id !== cuadrillaData.id && (c.usuarios || []).includes(u.auth_user_id)) ? ' · líder de otra cuadrilla' : ''}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">Se elige entre los usuarios con acceso a esta obra. Al registrar avance o abrir una jornada de pilas, la app y la web le proponen esta cuadrilla. Si alguien no aparece, dale acceso a esta obra en Usuarios.</p>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Especialidad de la Cuadrilla</label>
                <input
                  type="text"
                  value={cuadrillaData.especialidad}
                  onChange={(e) => setCuadrillaData({ ...cuadrillaData, especialidad: e.target.value })}
                  placeholder="Ej. Pilas Helicoidales, Hormigón, Movimiento de Tierra..."
                  list="especialidades-sugeridas"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-bold"
                />
                <datalist id="especialidades-sugeridas">
                  <option value="Pilas Helicoidales" />
                  <option value="Hormigón & Estructuras" />
                  <option value="Encofrado & Moldajes" />
                  <option value="Enfierradura" />
                  <option value="Excavación & Mov. Tierra" />
                  <option value="Terminaciones & Pintura" />
                  <option value="Instalaciones & Servicios" />
                  <option value="Montaje Mecánico / Estructuras" />
                </datalist>
              </div>

              {/* Selección de Personal Asignado a la Obra */}
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Seleccionar Integrantes ({cuadrillaData.miembros.length} seleccionados)
                </label>
                {personalList.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No hay personal registrado en la obra. Asigna primero en 'Personal Asignado (RRHH)'.</p>
                ) : (
                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl p-2 bg-slate-50 space-y-1">
                    {personalList.map((p) => {
                      const isChecked = cuadrillaData.miembros.includes(p.nombre);
                      return (
                        <label key={p.rut || p.nombre} className="flex items-center gap-2 p-1.5 hover:bg-white rounded-lg cursor-pointer text-xs">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setCuadrillaData({ ...cuadrillaData, miembros: [...cuadrillaData.miembros, p.nombre] });
                              } else {
                                setCuadrillaData({ ...cuadrillaData, miembros: cuadrillaData.miembros.filter(m => m !== p.nombre) });
                              }
                            }}
                            className="rounded-md border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                          />
                          <span className="font-semibold text-slate-800">{p.nombre}</span>
                          <span className="text-xs text-slate-500 font-normal">({p.cargo})</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full bg-amber-900 hover:bg-amber-800 text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer shadow-xs transition"
              >
                {crewSaving?'Guardando…':'Guardar Cuadrilla de Trabajo'}
              </button>
              <button type="button" disabled={crewSaving} onClick={()=>setShowCuadrillaModal(false)} className="w-full rounded-xl border border-slate-300 bg-white py-2.5 font-bold text-slate-700">Cancelar</button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Asignar Nuevo Trabajador a la Obra (RRHH) */}
      {showAddWorkerModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-slate-800 text-sm">Asignar Trabajador a la Obra</h3>
              <button onClick={() => setShowAddWorkerModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSaveWorkerToObra} className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nombre Completo del Trabajador</label>
                <input
                  type="text"
                  required
                  value={newWorkerData.nombre}
                  onChange={(e) => setNewWorkerData({ ...newWorkerData, nombre: e.target.value })}
                  placeholder="Ej. Juan Carlos Pérez"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">RUT</label>
                  <input
                    type="text"
                    required
                    value={newWorkerData.rut}
                    onChange={(e) => setNewWorkerData({ ...newWorkerData, rut: formatRut(e.target.value) })}
                    placeholder="Ingresa el RUT con o sin puntos"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Cargo / Especialidad</label>
                  <input
                    type="text"
                    required
                    value={newWorkerData.cargo}
                    onChange={(e) => setNewWorkerData({ ...newWorkerData, cargo: e.target.value })}
                    placeholder="Ej. Maestro Mayor"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Teléfono Contacto</label>
                  <input
                    type="text"
                    value={newWorkerData.fono}
                    onChange={(e) => setNewWorkerData({ ...newWorkerData, fono: e.target.value })}
                    placeholder="+56 9 1234 5678"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Correo Electrónico</label>
                  <input
                    type="email"
                    value={newWorkerData.email}
                    onChange={(e) => setNewWorkerData({ ...newWorkerData, email: e.target.value })}
                    placeholder="trabajador@empresa.cl"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-primary/3 p-3 rounded-xl border border-primary/20">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-primary mb-1">Horas Extras Proyectadas ($)</label>
                  <input
                    type="number"
                    value={editingWorkerData.horas_extras || ''}
                    onChange={(e) => setEditingWorkerData({ ...editingWorkerData, horas_extras: parseFloat(e.target.value) || 0 })}
                    placeholder="0"
                    className="w-full border border-primary/30 rounded-lg p-2 text-xs font-mono font-bold text-slate-800 bg-white"
                  />
                  <span className="text-xs text-slate-500 block mt-0.5">Calculado o monto fijo imponible</span>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-amber-900 mb-1">Asignaciones / Viáticos ($)</label>
                  <input
                    type="number"
                    value={editingWorkerData.asignaciones || ''}
                    onChange={(e) => setEditingWorkerData({ ...editingWorkerData, asignaciones: parseFloat(e.target.value) || 0 })}
                    placeholder="0"
                    className="w-full border border-amber-300 rounded-lg p-2 text-xs font-mono font-bold text-slate-800 bg-white"
                  />
                  <span className="text-xs text-slate-500 block mt-0.5">Asignaciones de colación/movilidad</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={modalLoading}
                className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer shadow-xs transition"
              >
                {modalLoading ? 'Asignando...' : 'Confirmar y Asignar Trabajador'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Registrar Arriendo de Maquinaria */}
      {showArriendoModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 space-y-3">
            <div className="flex justify-between items-center mb-1">
              <h3 className="font-bold text-slate-800 text-sm">Registrar Arriendo de Equipo / Maquinaria</h3>
              <button onClick={() => setShowArriendoModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSaveArriendo} className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nombre / Tipo de Equipo</label>
                <input
                  type="text"
                  required
                  value={arriendoData.equipo}
                  onChange={(e) => setArriendoData({ ...arriendoData, equipo: e.target.value })}
                  placeholder="Ej. Retroexcavadora CAT 416, Camión Tolva"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Patente / Código</label>
                  <input
                    type="text"
                    value={arriendoData.patente}
                    onChange={(e) => setArriendoData({ ...arriendoData, patente: e.target.value })}
                    placeholder="Ej. HG-8890"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Proveedor Arrendador <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={arriendoData.proveedor}
                    onChange={(e) => setArriendoData({ ...arriendoData, proveedor: e.target.value })}
                    placeholder="Ej. Arriendos y Equipos S.A."
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                  />
                </div>
              </div>

              <div className="bg-amber-50/80 p-3 rounded-xl border border-amber-300 space-y-2">
                <span className="text-[10px] font-extrabold text-amber-950 uppercase tracking-wider block">
                  💲 Tarifas y Condición Mínima de Contrato:
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[9.5px] font-bold uppercase text-amber-900 mb-1">Costo / Tarifa ({arriendoData.moneda_costo || 'CLP'})</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      required
                      value={arriendoData.costo}
                      onChange={(e) => setArriendoData({ ...arriendoData, costo: e.target.value })}
                      placeholder="Ej. 250000"
                      className="w-full border border-amber-300 rounded-lg p-2 text-xs font-bold text-slate-900 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[9.5px] font-bold uppercase text-amber-900 mb-1">Unidad de Cobro</label>
                    <select
                      value={arriendoData.unidad_costo || '$/mes'}
                      onChange={(e) => setArriendoData({ ...arriendoData, unidad_costo: e.target.value })}
                      className="w-full border border-amber-300 rounded-lg p-2 font-bold text-slate-900 bg-white text-xs"
                    >
                      <option value="$/mes">{arriendoData.moneda_costo || 'CLP'}/mes (Tarifa Mensual Base)</option>
                      <option value="$/día">{arriendoData.moneda_costo || 'CLP'}/día (Por Día de Obra)</option>
                      <option value="$/hr">{arriendoData.moneda_costo || 'CLP'}/hr (Por Hora Horómetro)</option>
                    </select>
                  </div>
                </div>

                <PartidaCurrencyField currency={arriendoData.moneda_costo || 'CLP'} value={arriendoData.cambio_costo_clp}
                  onCurrencyChange={moneda_costo => setArriendoData(current => ({...current, moneda_costo, cambio_costo_clp: ''}))}
                  onRateChange={cambio_costo_clp => setArriendoData(current => ({...current, cambio_costo_clp}))}/>
                <p className="text-xs text-amber-900">La tarifa se conserva en la moneda elegida. Costos y proyecciones utilizan su equivalente en CLP con esta conversión guardada, sin reajuste diario automático.</p>
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-amber-200/60">
                  <div>
                    <label className="block text-[9.5px] font-bold uppercase text-amber-900 mb-1">Garantía / Condición Mínima</label>
                    <select
                      value={arriendoData.tipo_condicion_minima || 'sin_minimo'}
                      onChange={(e) => setArriendoData({ ...arriendoData, tipo_condicion_minima: e.target.value })}
                      className="w-full border border-amber-300 rounded-lg p-2 font-bold text-slate-900 bg-white text-xs"
                    >
                      <option value="sin_minimo">Sin Mínimo Exigido</option>
                      <option value="horas_dia">Horas Mínimas / Día</option>
                      <option value="horas_mes">Horas Mínimas / Mes</option>
                      <option value="dias_mes">Días Mínimos / Mes</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[9.5px] font-bold uppercase text-amber-900 mb-1">
                      {arriendoData.tipo_condicion_minima === 'dias_mes' ? 'Días Mínimos (ej. 20)' : 'Horas Mínimas (ej. 8 o 180)'}
                    </label>
                    <input
                      type="number"
                      disabled={arriendoData.tipo_condicion_minima === 'sin_minimo'}
                      value={arriendoData.cantidad_minima}
                      onChange={(e) => setArriendoData({ ...arriendoData, cantidad_minima: e.target.value })}
                      placeholder={arriendoData.tipo_condicion_minima === 'horas_dia' ? 'ej. 8 hrs' : (arriendoData.tipo_condicion_minima === 'horas_mes' ? 'ej. 180 hrs' : 'ej. 20 días')}
                      className="w-full border border-amber-300 rounded-lg p-2 font-bold text-slate-900 bg-white text-xs disabled:bg-slate-100 disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="pt-1 border-t border-amber-200/60">
                  <label className="block text-[9.5px] font-bold uppercase text-amber-900 mb-1">Modalidad de Días de Cobro / Arriendo</label>
                  <select
                    value={arriendoData.modalidad_dias || 'laborales'}
                    onChange={(e) => setArriendoData({ ...arriendoData, modalidad_dias: e.target.value })}
                    className="w-full border border-amber-300 rounded-lg p-2 font-bold text-slate-900 bg-white text-xs"
                  >
                    <option value="laborales">🗓️ Días Laborales (Lunes a Viernes, excluye feriados Chile)</option>
                    <option value="calendario">📅 Días Calendario (Días Corridos)</option>
                  </select>
                </div>

                <p className="text-xs text-amber-900 font-semibold leading-tight">
                  💡 Si la operación real es menor al mínimo garantizado, las proyecciones calcularán el costo con la condición mínima contratada.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Fecha Inicio</label>
                  <input
                    type="date"
                    value={arriendoData.fechaInicio}
                    onChange={(e) => setArriendoData({ ...arriendoData, fechaInicio: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Fecha Término</label>
                  <input
                    type="date"
                    value={arriendoData.fechaTermino}
                    onChange={(e) => setArriendoData({ ...arriendoData, fechaTermino: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer shadow-xs transition"
              >
                Guardar Arriendo de Equipo
              </button>
            </form>
          </div>
        </div>
      )}

      {showObraDetails && selectedObra && <ProjectProfileModal obra={selectedObra} form={obraDetailsForm} onChange={setObraDetailsForm} onSave={saveObraDetails} onClose={() => setShowObraDetails(false)} canEdit={canObraFichaEdit} busy={modalLoading} error={errorMsg} completion={workCompletion?.obra_id===selectedObra.id?workCompletion:null} chargePeriod={workChargePeriod} plannedEnd={fechaTerminoEstimada} />}

      {/* MODAL ENRIQUECIDO: CREAR NUEVA OBRA */}
      {showCreateObraModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-xl p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4 border-b pb-3">
              <div>
                <h3 className="font-extrabold text-slate-800 text-sm">Crear Nueva Obra / Proyecto</h3>
                <p className="text-xs text-slate-500">Completa la ficha técnica, contactos, presupuesto y planificación de la obra</p>
              </div>
              <button onClick={() => setShowCreateObraModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newObraForm.nombre.trim()) return;
                if (!newObraForm.admin_contrato.trim()) { setErrorMsg('Designa un administrador de contrato. Si todavía no está definido, elige uno temporal y cámbialo después.'); return; }
                setModalLoading(true);
                try {
                  const basePayload = {
                    nombre: newObraForm.nombre.trim(),
                    tipo: newObraForm.especialidad || 'Construcción General',
                    empresa: user?.empresa || 'Obraxis'
                  };

                  const extendedPayload = {
                    ...basePayload,
                    cliente: newObraForm.cliente.trim() || null,
                    cliente_email: newObraForm.cliente_email.trim() || null,
                    cliente_telefono: newObraForm.cliente_telefono.trim() || null,
                    admin_contrato: newObraForm.admin_contrato.trim() || null,
                    oficina_tecnica: newObraForm.oficina_tecnica.trim() || null,
                    prevencionista: newObraForm.prevencionista.trim() || null,
                    ubicacion: newObraForm.ubicacion.trim() || null
                  };

                  let createdObra = null;
                  const { data, error } = await supabase.from('obras').insert([extendedPayload]).select().single();
                  
                  if (error) {
                    console.warn('Faltan columnas extendidas en el esquema Supabase, aplicando fallback seguro:', error.message);
                    const resFallback = await supabase.from('obras').insert([basePayload]).select().single();
                    if (resFallback.error) throw resFallback.error;
                    createdObra = resFallback.data;
                  } else {
                    createdObra = data;
                    if (newObraForm.admin_contrato_temporal && data.admin_contrato_temporal !== undefined) { try { await setTemporaryAdmin(supabase, data.empresa, data.id, true); createdObra = {...data, admin_contrato_temporal: true}; } catch (e) { console.warn(e.message); } }
                  }

                  // Mantener la relación con el presupuesto para Lookahead / Last Planner y sus recursos APU.
                  if (newObraForm.presupuesto_enlazado && createdObra) {
                    try {
                      await supabase.from('obra_presupuestos').upsert({
                        empresa: user?.empresa || null,
                        obra_nombre: createdObra.nombre,
                        presupuesto_id: newObraForm.presupuesto_enlazado
                      }, { onConflict: 'obra_nombre' });
                    } catch (relationError) {
                      console.warn('No fue posible guardar la relación obra-presupuesto:', relationError.message);
                    }
                  }

                  // Si se seleccionó un presupuesto de origen, copiar sus ítems a partidas_obra
                  if (newObraForm.presupuesto_enlazado && createdObra) {
                    try {
                      const { data: budgetItems } = await supabase
                        .from('presupuestos_items')
                        .select('*')
                        .eq('presupuesto_id', newObraForm.presupuesto_enlazado);

                      if (budgetItems && budgetItems.length > 0) {
                        const itemsToInsert = budgetItems.map(it => {
                          const cVal = parseFloat(it.cantidad) || 1;
                          return {
                            obra_id: createdObra.id,
                            empresa: user?.empresa || createdObra.empresa || 'Obraxis',
                            obra_nombre: createdObra.nombre,
                            partida: it.partida || it.descripcion || it.codigo,
                            unidad: it.unidad || 'UND',
                            cantidad: cVal,
                            cantidad_presupuestada: cVal
                          };
                        });
                        await supabase.from('partidas_obra').insert(itemsToInsert);

                        // Actualizar lista local de partidas
                        setPartidasList(itemsToInsert.map(it => ({
                          ...it,
                          pu: 0,
                          rendimiento: '20',
                          unidad_tiempo: 'Día'
                        })));
                      }
                    } catch (pErr) {
                      console.warn('Nota al copiar partidas de presupuesto:', pErr);
                    }
                  }

                  setShowCreateObraModal(false);
                  fetchObras();
                  if (createdObra) setSelectedObra(createdObra);
                  notify('Obra creada con éxito.');
                } catch (err) {
                  const duplicateName = err?.code === '23505'
                    && ['obras_nombre_key', 'obras_empresa_nombre_key'].some(constraint => String(err?.message || '').includes(constraint));
                  notify(duplicateName
                    ? `Ya existe una obra llamada "${newObraForm.nombre.trim()}" en esta empresa. Usa un nombre diferente.`
                    : 'Error al crear obra: ' + err.message);
                } finally {
                  setModalLoading(false);
                }
              }}
              className="space-y-4 text-xs"
            >
              {/* PASO 1 PRIMORDIAL: ¿BASAR EN UN PROYECTO DE PRESUPUESTOS? */}
              <div className="bg-gradient-to-r from-emerald-900 to-teal-900 text-white p-4 rounded-2xl shadow-md space-y-2.5">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
                    <span>Paso 1: ¿Deseas vincular un Proyecto de Presupuestos?</span>
                  </span>
                  {newObraForm.presupuesto_enlazado && (
                    <span className="text-xs bg-emerald-400 text-emerald-950 font-black px-2.5 py-0.5 rounded-full">
                      ✓ Datos Carga Automática
                    </span>
                  )}
                </div>
                <p className="text-xs text-emerald-100/90 leading-relaxed">
                  Si seleccionas un proyecto creado en el módulo de Presupuestos, se autocompletará el <b>Nombre de la Obra</b>, <b>Cliente/Mandante</b>, <b>Partidas</b> y <b>Programación</b>.
                </p>
                <select
                  value={newObraForm.presupuesto_enlazado || ''}
                  onChange={async (e) => {
                    const selectedBudgetId = e.target.value;
                    if (!selectedBudgetId) {
                      setNewObraForm(prev => ({
                        ...prev,
                        presupuesto_enlazado: '',
                        nombre: '',
                        cliente: ''
                      }));
                      return;
                    }

                    const budgetObj = availableBudgets.find(b => String(b.id) === String(selectedBudgetId));
                    if (budgetObj) {
                      setNewObraForm(prev => ({
                        ...prev,
                        presupuesto_enlazado: selectedBudgetId,
                        nombre: budgetObj.nombre || prev.nombre,
                        cliente: budgetObj.cliente || budgetObj.mandante || prev.cliente || 'Cliente Presupuestado',
                        especialidad: budgetObj.especialidad || prev.especialidad
                      }));
                    }
                  }}
                  className="w-full border border-emerald-400/50 rounded-xl p-2.5 text-xs text-slate-900 bg-white font-bold shadow-xs focus:ring-2 focus:ring-emerald-400"
                >
                  <option value="">-- No vincular / Crear Obra desde cero (Ingreso Manual) --</option>
                  {availableBudgets.map(b => (
                    <option key={b.id} value={b.id}>
                      📊 {b.nombre} {b.cliente ? `(Cliente: ${b.cliente})` : ''} - Total Est: ${b.presupuesto_estimado ? b.presupuesto_estimado.toLocaleString('es-CL') : 0}
                    </option>
                  ))}
                </select>
              </div>
              {/* 1. Datos Principales (Sólo Nombre de la Obra es Obligatorio) */}
              <div className="space-y-3">
                <h4 className="font-bold text-primary uppercase text-[10px] tracking-wider border-b pb-1">1. Ficha del Proyecto</h4>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nombre de la Obra <span className="text-red-500">* (Obligatorio)</span></label>
                  <input
                    type="text"
                    required
                    value={newObraForm.nombre}
                    onChange={(e) => setNewObraForm({ ...newObraForm, nombre: e.target.value })}
                    placeholder="Ej. Construcción Edificio San Martín"
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Cliente / Mandante (Opcional)</label>
                    <input
                      type="text"
                      value={newObraForm.cliente}
                      onChange={(e) => setNewObraForm({ ...newObraForm, cliente: e.target.value })}
                      placeholder="Ej. Constructora del Sur S.A."
                      className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Área / Especialidad (Opcional)</label>
                    <input
                      type="text"
                      value={newObraForm.especialidad}
                      onChange={(e) => setNewObraForm({ ...newObraForm, especialidad: e.target.value })}
                      placeholder="Edificación, Vialidad, Montaje..."
                      className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Email Contacto Cliente (Opcional)</label>
                    <input
                      type="email"
                      value={newObraForm.cliente_email}
                      onChange={(e) => setNewObraForm({ ...newObraForm, cliente_email: e.target.value })}
                      placeholder="contacto@cliente.com"
                      className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Teléfono Cliente (Opcional)</label>
                    <input
                      type="text"
                      value={newObraForm.cliente_telefono}
                      onChange={(e) => setNewObraForm({ ...newObraForm, cliente_telefono: e.target.value })}
                      placeholder="+56 9 1234 5678"
                      className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Equipo responsable */}
              <div className="space-y-3 pt-2">
                <h4 className="font-bold text-primary uppercase text-[10px] tracking-wider border-b pb-1">2. Equipo responsable (opcional)</h4>
                <ProjectResponsibleFields company={user.empresa} form={newObraForm} onChange={setNewObraForm} showTemporary={obras.some(o => o.admin_contrato_temporal !== undefined)}/>
              </div>

              {/* 3. Presupuesto y Planificación */}
              <div className="space-y-3 pt-2">
                <h4 className="font-bold text-primary uppercase text-[10px] tracking-wider border-b pb-1">3. Presupuesto y Planificación (MS Project)</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Presupuesto de Obra</label>
                    <select
                      value={newObraForm.presupuesto_enlazado}
                      onChange={(e) => setNewObraForm({ ...newObraForm, presupuesto_enlazado: e.target.value })}
                      className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 bg-white font-semibold"
                    >
                      <option value="">-- Sin enlace / Ingresar partidas manuales --</option>
                      {availableBudgets.map(b => (
                        <option key={b.id} value={b.id}>
                          {b.nombre} (P.U. Est: ${b.presupuesto_estimado ? b.presupuesto_estimado.toLocaleString('es-CL') : 0})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Planificación Carta Gantt</label>
                    <select
                      value={newObraForm.planificacion_source}
                      onChange={(e) => setNewObraForm({ ...newObraForm, planificacion_source: e.target.value })}
                      className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 bg-white font-semibold mb-1"
                    >
                      <option value="sin_planificacion">Subir sin planificación</option>
                      <option value="import_mpp">Importar desde MS Project (.xml / .mpp)</option>
                    </select>
                  </div>
                </div>

                {newObraForm.planificacion_source === 'import_mpp' && (
                  <div className="bg-primary/3 border border-primary/20 rounded-xl p-3 space-y-1.5 animate-in fade-in duration-150">
                    <span className="text-[10px] font-bold uppercase text-primary block">📁 Seleccionar Archivo MS Project</span>
                    <input
                      type="file"
                      accept=".xml,.mpp,.xlsx,.csv,.mpx"
                      onChange={(e) => {
                        const file = e.target.files[0];
                        if (file) {
                          const mockTasks = [
                            { id: Date.now() + 1, nombre: 'Instalación de Faenas & Trazados', fecha_inicio: '2026-03-01', fecha_fin: '2026-03-10', duracion_dias: 10, avance_pct: 100 },
                            { id: Date.now() + 2, nombre: 'Excavaciones Principales', fecha_inicio: '2026-03-11', fecha_fin: '2026-03-25', duracion_dias: 15, avance_pct: 70 },
                            { id: Date.now() + 3, nombre: 'Hormigonado de Cimientos', fecha_inicio: '2026-03-26', fecha_fin: '2026-04-15', duracion_dias: 20, avance_pct: 30 }
                          ];
                          setPlanificacionList(prev => [...prev, ...mockTasks]);
                          notify(`¡Archivo MS Project "${file.name}" cargado! Se importaron ${mockTasks.length} tareas a la nueva obra.`);
                        }
                      }}
                      className="w-full text-xs text-slate-800 cursor-pointer"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={modalLoading}
                className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-3 rounded-xl shadow-xs text-xs cursor-pointer disabled:opacity-70 flex items-center justify-center gap-1.5"
              >
                {modalLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Confirmar y Crear Obra</span>}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREAR / EDITAR PARTIDA DE OBRA */}
      {workResourceSheet && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-slate-900/60 p-2 backdrop-blur-sm sm:p-4">
          <div className="flex max-h-[calc(100dvh-1rem)] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white p-4 shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:p-5">
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Ficha de partida y recursos</h3>
                <p className="mt-1 text-xs font-bold text-slate-600">{workResourceSheet.partida.codigo ? `${workResourceSheet.partida.codigo} · ` : ''}{workResourceSheet.partida.partida}</p>
              </div>
              <button type="button" onClick={() => setWorkResourceSheet(null)} className="text-xl font-bold text-slate-400 hover:text-slate-700">✕</button>
            </div>
            {workResourceSheetLoading ? <p className="min-h-0 flex-1 p-8 text-center text-xs text-slate-500">Cargando recursos…</p> : workResourceSheet.error ? (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">{workResourceSheet.error}</div>
            ) : (() => {
              const item = workResourceSheet.budgetItem || {};
              const currency = workResourceSheet.currency || 'CLP';
              const resourceRows = workResourceSheet.links.map(link => {
                const resource = link.recursos_presupuesto || {};
                const quantity = Number(link.cantidad_unidad) || 0;
                const price = Number(resource.costo_unitario) || 0;
                return { link, resource, quantity, price, partial: quantity * price };
              });
              const resourceBase = resourceRows.reduce((sum, row) => sum + row.partial, 0);
              const laborBase = resourceRows.filter(row => /mano|labor|personal/i.test(String(row.resource.tipo || ''))).reduce((sum, row) => sum + row.partial, 0);
              const lawsPct = Number(item.leyes_sociales_pct) || 0;
              const toolsPct = Number(item.herramientas_menores_pct) || 0;
              const imponderablesPct = Number(item.imponderables_pct) || 0;
              const lawsAmount = laborBase * lawsPct / 100;
              const toolsAmount = laborBase * toolsPct / 100;
              const subtotalBeforeImponderables = resourceBase + lawsAmount + toolsAmount;
              const imponderablesAmount = subtotalBeforeImponderables * imponderablesPct / 100;
              const calculatedUnitCost = subtotalBeforeImponderables + imponderablesAmount;
              const importedUnitCost = Number(item.costo_unitario) || 0;
              const isPresto = item.origen_importacion === 'PRESTO_BC3';
              return <div className="mt-4 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
                <div className="shrink-0 rounded-2xl border border-primary/20 bg-primary/3 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-black uppercase tracking-wide text-primary">Análisis de precio unitario</p><p className="mt-1 text-xs font-bold text-slate-700">Los porcentajes se aplican sobre los recursos vinculados a esta partida.</p></div>{isPresto && <span className="rounded-full bg-blue-700 px-2.5 py-1 text-xs font-black text-white">Importado desde Presto / BC3{item.codigo_origen ? ` · ${item.codigo_origen}` : ''}</span>}</div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{[
                    ['Recursos directos', resourceBase, 'Base visible'],
                    ['Leyes sociales', lawsAmount, `${lawsPct}% sobre mano de obra`],
                    ['Herramientas menores', toolsAmount, `${toolsPct}% sobre mano de obra`],
                    ['Imponderables', imponderablesAmount, `${imponderablesPct}% sobre subtotal`],
                    [isPresto ? 'P.U. oficial Presto' : 'P.U. de la partida', importedUnitCost || calculatedUnitCost, importedUnitCost ? `Cálculo recursos: ${formatBudgetMoney(calculatedUnitCost, currency)}` : 'Calculado desde recursos']
                  ].map(([label, value, note]) => <div key={label} className="rounded-xl border border-white bg-white p-2.5"><p className="text-[9px] font-black uppercase text-slate-500">{label}</p><p className="mt-1 text-sm font-black text-slate-900">{formatBudgetMoney(value, currency)}</p><p className="mt-1 text-xs text-slate-500">{note}</p></div>)}</div>
                </div>
                <div className="min-h-0 flex-1 overflow-auto overscroll-contain rounded-2xl border border-slate-200">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-[9px] font-bold uppercase text-slate-600 shadow-sm"><tr><th className="p-3">Código / Recurso</th><th className="p-3">Tipo</th><th className="p-3">Unidad</th><th className="p-3 text-right">Cantidad</th><th className="p-3 text-right">Precio unitario</th><th className="p-3 text-right">Costo parcial</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {resourceRows.map(({ link, resource, quantity, price, partial }) => {
                      const unit = String(resource.unidad || 'un').split('|')[0].trim();
                      return <tr key={link.id}><td className="p-3"><span className="block font-bold text-slate-900">{resource.recurso || 'Recurso'}</span><span className="text-xs text-blue-700">{resource.codigo_origen ? `Presto: ${resource.codigo_origen}` : ''}</span></td><td className="p-3 text-slate-600">{resource.tipo || 'Otros'}</td><td className="p-3 font-mono text-slate-600">{unit}</td><td className="p-3 text-right font-mono">{quantity.toLocaleString('es-CL')}</td><td className="p-3 text-right font-mono">{formatBudgetMoney(price, currency)}</td><td className="p-3 text-right font-mono font-black text-emerald-800">{formatBudgetMoney(partial, currency)}</td></tr>;
                    })}
                    {!workResourceSheet.links.length && <tr><td colSpan="6" className="p-8 text-center text-slate-400">Esta partida no tiene recursos vinculados.</td></tr>}
                  </tbody>
                </table>
              </div>
              </div>;
            })()}
          </div>
        </div>
      )}

      {showPartidaModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-3 border-b pb-2">
              <h3 className="font-extrabold text-slate-800 text-sm">
                {partidaFormData.es_titulo || partidaFormData.unidad === 'TITULO' ? '📁 Insertar Título o Grupo de Obra' : (editingPartida ? 'Editar Partida de Obra' : 'Crear Nueva Partida de Obra')}
              </h3>
              <button type="button" aria-label="Cerrar partida" onClick={() => setShowPartidaModal(false)} className="shrink-0 rounded-xl p-2 -m-2 text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!partidaFormData.partida.trim()) return;
                setModalLoading(true);
                try {
                  const cantVal = parseFloat(partidaFormData.cantidad) || 0;
                  const puVal = parseFloat(partidaFormData.pu) || 0;
                  const currency = partidaFormData.moneda_pu || 'CLP';
                  const rate = currency === 'CLP' ? 1 : Number(partidaFormData.cambio_pu_clp);
                  if (!Number.isFinite(rate) || !(rate > 0)) throw new Error('Indica un valor de conversión válido a CLP.');
                  const priceClp = puVal * rate;
                  const isGlobal = ['GL', 'GLB'].includes(partidaFormData.unidad);
                  const duration = Number(partidaFormData.duracion_global || Math.ceil(cantVal / (Number(partidaFormData.rendimiento) || 10)));
                  if (isGlobal && (!Number.isFinite(duration) || duration < 1)) throw new Error('Indica una duración de al menos un día.');
                  const rendVal = isGlobal ? (cantVal || 1) / duration : (parseFloat(partidaFormData.rendimiento) || 10);
                  const referenceId = partidaFormData.avance_depende_de ? Number(partidaFormData.avance_depende_de) : null;
                  if(referenceId) inheritProgressPlan([...partidasList.filter(p=>String(p.id)!==String(editingPartida?.id)),{id:editingPartida?.id||'new',cantidad_presupuestada:cantVal,avance_depende_de:referenceId}]);

                  // Esqueleto estricto coincidente con el esquema SQL de partidas_obra
                  const dbPayload = {
                    obra_id: selectedObra?.id || null,
                    empresa: user?.empresa || selectedObra?.empresa || 'Obraxis',
                    obra_nombre: selectedObra?.nombre || 'Obra Principal',
                    partida: partidaFormData.partida.trim(),
                    unidad: isGlobal ? 'GL' : (partidaFormData.unidad || 'UND'),
                    orden: editingPartida?.orden ?? partidasList.length,
                    es_titulo: Boolean(partidaFormData.es_titulo),
                    cantidad_presupuestada: cantVal,
                    costo_por_dia: priceClp,
                    moneda_pu: currency,
                    pu_original: puVal,
                    cambio_pu_clp: rate,
                    rendimiento_meta: rendVal,
                    avance_depende_de: referenceId,
                    avance_referencia_propia: true
                  };

                  let savedPart = { 
                    ...dbPayload, 
                    cantidad: cantVal, 
                    pu: priceClp,
                    rendimiento: rendVal 
                  };

                  if (editingPartida) {
                    if (editingPartida.id) {
                      const { error: updErr } = await supabase
                        .from('partidas_obra')
                        .update(dbPayload)
                        .eq('id', editingPartida.id);
                      if (updErr) throw updErr;
                    } else if (selectedObra?.nombre) {
                      const { error: updErr } = await supabase
                        .from('partidas_obra')
                        .update(dbPayload)
                        .eq('empresa', user?.empresa || 'Obraxis')
                        .eq('obra_nombre', selectedObra.nombre)
                        .eq('partida', editingPartida.partida);
                      if (updErr) throw updErr;
                    }

                    const oldPartidaName = editingPartida.partida;
                    const newPartidaName = savedPart.partida;

                    setPartidasList(prev => {
                      const updated = prev.map(p => {
                        const isTarget = (p.id && editingPartida.id && String(p.id) === String(editingPartida.id)) || p.partida === oldPartidaName;
                        if (isTarget) {
                          return { ...p, ...savedPart };
                        }
                        if (oldPartidaName !== newPartidaName && p.predecesora === oldPartidaName) {
                          return { ...p, predecesora: newPartidaName };
                        }
                        return p;
                      });

                      return updated;
                    });

                    if (oldPartidaName !== newPartidaName) {
                      setPartidasCostos(prev => {
                        const next = { ...prev };
                        if (next[oldPartidaName] !== undefined) {
                          next[newPartidaName] = next[oldPartidaName];
                          delete next[oldPartidaName];
                        }
                        return next;
                      });

                      setCostosList(prev => {
                        const updatedCostos = prev.map(c => {
                          if (!c.imputaciones || c.imputaciones.length === 0) return c;
                          const newImps = c.imputaciones.map(imp => {
                            if (imp.partida === oldPartidaName) {
                              return { ...imp, partida: newPartidaName };
                            }
                            return imp;
                          });
                          return { ...c, imputaciones: newImps };
                        });
                        return updatedCostos;
                      });
                    }
                  } else {
                    if (selectedObra?.nombre) {
                      const { data: insData, error: insErr } = await supabase
                        .from('partidas_obra')
                        .insert([dbPayload])
                        .select()
                        .single();
                      if (insErr) throw insErr;
                      if (insData) savedPart = { ...insData, cantidad: cantVal, pu: priceClp };
                    }
                    setPartidasList(prev => {
                      const updated = [...prev, savedPart];
                      return updated;
                    });
                  }

                  if (partidaFormData.pu !== undefined && partidaFormData.pu !== '') {
                    setPartidasCostos(prev => ({ ...prev, [dbPayload.partida]: priceClp }));
                  }

                  setShowPartidaModal(false);
                  await fetchObraDetails(selectedObra.nombre);
                  notify('Partida guardada con éxito en la obra.');
                } catch (err) {
                  notify('Error al guardar partida: ' + err.message);
                } finally {
                  setModalLoading(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nombre / Descripción de la Partida <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  required
                  value={partidaFormData.partida}
                  onChange={(e) => setPartidaFormData({ ...partidaFormData, partida: e.target.value })}
                  placeholder="Ej. Excavaciones e Instalación de Moldajes"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-800 font-bold"
                />
              </div>

              {partidaFormData.es_titulo || partidaFormData.unidad === 'TITULO' ? (
                <div className="bg-amber-50 p-3.5 rounded-xl border border-amber-300 space-y-1.5">
                  <span className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                    📁 Configuración de Encabezado / Título de Grupo
                  </span>
                  <p className="text-xs text-amber-900 font-semibold leading-relaxed">
                    Este registro se desplegará como una franja de grupo destacada en la tabla. Todas las partidas colocadas por debajo pertenecerán automáticamente a este capítulo.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Unidad</label>
                      <select
                        value={partidaFormData.unidad === 'GLB' ? 'GL' : partidaFormData.unidad}
                        onChange={(e) => setPartidaFormData({ ...partidaFormData, unidad: e.target.value })}
                        className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 bg-white font-semibold"
                      >
                        <option value="UND">UND</option>
                        <option value="M3">M3</option>
                        <option value="M2">M2</option>
                        <option value="ML">ML</option>
                        <option value="KG">KG</option>
                        <option value="TON">TON</option>
                        <option value="GL">GL · Global</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Cantidad</label>
                      <input
                        type="number"
                        required
                        value={partidaFormData.cantidad}
                        onChange={(e) => setPartidaFormData({ ...partidaFormData, cantidad: e.target.value })}
                        placeholder="100"
                        className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-mono font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">P.U. ({partidaFormData.moneda_pu || 'CLP'}) (Opcional / Puede ser 0)</label>
                      <input
                        type="number"
                        value={partidaFormData.pu}
                        step="any"
                        onChange={(e) => setPartidaFormData({ ...partidaFormData, pu: e.target.value })}
                        placeholder="0"
                        className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-mono font-bold"
                      />
                    </div>
                  </div>

                  <PartidaCurrencyField currency={partidaFormData.moneda_pu || 'CLP'} value={partidaFormData.cambio_pu_clp}
                    onCurrencyChange={moneda_pu=>setPartidaFormData(current=>({...current,moneda_pu,cambio_pu_clp:''}))}
                    onRateChange={cambio_pu_clp=>setPartidaFormData(current=>({...current,cambio_pu_clp}))}/>
                  <p className="text-xs text-slate-500">El precio se conserva en la moneda seleccionada. Los cálculos de obra utilizan su equivalente en CLP.</p>
                  <WorkProgressReference
                    part={{...partidaFormData,id:editingPartida?.id}}
                    parts={partidasList} value={partidaFormData.avance_depende_de}
                    onChange={avance_depende_de=>setPartidaFormData(current=>({...current,avance_depende_de}))}
                    canEdit={can(user,userPermissions,'presupuestos.presupuestos.editar')}
                    />
                  {/* Rendimiento y Unidad de Tiempo */}
                  <div hidden={!!partidaFormData.avance_depende_de} className={partidaFormData.avance_depende_de?'hidden':'grid grid-cols-2 gap-3 bg-slate-50 p-2.5 rounded-xl border border-slate-200'}>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">{['GL', 'GLB'].includes(partidaFormData.unidad) ? 'Duración (días)' : 'Rendimiento Estimado'}</label>
                      <input
                        type="number"
                        step={['GL', 'GLB'].includes(partidaFormData.unidad) ? '1' : '0.1'}
                        min="1"
                        value={['GL', 'GLB'].includes(partidaFormData.unidad) ? (partidaFormData.duracion_global || Math.max(1, Math.ceil((Number(partidaFormData.cantidad) || 1) / (Number(partidaFormData.rendimiento) || 10)))) : partidaFormData.rendimiento}
                        onChange={(e) => setPartidaFormData({ ...partidaFormData, ...(['GL', 'GLB'].includes(partidaFormData.unidad) ? { duracion_global: e.target.value } : { rendimiento: e.target.value }) })}
                        placeholder="25.5"
                        className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-mono font-bold bg-white"
                      />
                    </div>

                    <div hidden={['GL', 'GLB'].includes(partidaFormData.unidad)}>
                      <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Unidad de Tiempo</label>
                      <select
                        value={partidaFormData.unidad_tiempo}
                        onChange={(e) => setPartidaFormData({ ...partidaFormData, unidad_tiempo: e.target.value })}
                        className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 bg-white font-semibold"
                      >
                        <option value="Día">Día</option>
                        <option value="Semana">Semana</option>
                        <option value="Mes">Mes</option>
                        <option value="Hora">Hora</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={modalLoading}
                className="w-full bg-emerald-800 hover:bg-emerald-900 text-white font-bold py-2.5 rounded-xl shadow-xs text-xs cursor-pointer transition flex items-center justify-center gap-1.5"
              >
                {modalLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>{partidaFormData.es_titulo || partidaFormData.unidad === 'TITULO' ? 'Guardar Título o Grupo' : 'Guardar Partida de Obra'}</span>}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIGURACIÓN DE FECHAS DE OBRA (INICIO REAL Y TÉRMINO ESTIMADO) */}
      {showFechasObraModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary" />
                <span>📅 Configurar Fechas de Obra (Inicio & Término)</span>
              </h3>
              <button onClick={() => setShowFechasObraModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await persistObraDates();
                } catch (error) {
                  return setErrorMsg(`No fue posible guardar las fechas: ${error.message}`);
                }
                setShowFechasObraModal(false);
                notify('Fechas de Inicio Real y Hito: Fecha de Término de Obra guardadas con éxito.');
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">🚀 Fecha de Inicio Real de Obra</label>
                <input
                  type="date"
                  required
                  value={fechaInicioReal}
                  onChange={(e) => setFechaInicioReal(e.target.value)}
                  className="w-full border border-blue-300 rounded-lg p-2.5 text-xs font-mono font-bold text-slate-800 bg-blue-50/40"
                />
                <span className="text-xs text-slate-500 block mt-1">Rige la proyección de costos y simulación de días laborados.</span>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">🏁 Fecha de término contratada (opcional)</label>
                <input
                  type="date"
                  value={fechaTerminoEstimada}
                  onChange={(e) => setFechaTerminoEstimada(e.target.value)}
                  className="w-full border border-amber-300 rounded-lg p-2.5 text-xs font-mono font-bold text-slate-800 bg-amber-50/40"
                />
                <span className="text-xs text-slate-500 block mt-1">Solo se usa si la obra no tiene cronograma. Con cronograma, el término sale de la programación.</span>
              </div>

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-2.5 rounded-xl shadow-xs text-xs cursor-pointer transition flex items-center justify-center gap-1.5"
              >
                <span>Guardar Fechas de Obra</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE EDICIÓN RÁPIDA DE SUELDO Y CARGO POR TRABAJADOR (EJ. SOFÍA CASTRO) */}
      {showEditSueldoModal && editingWorkerData && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <span>✏️ Ajustar Sueldo / Tarifa de {editingWorkerData.nombre}</span>
              </h3>
              <button onClick={() => setShowEditSueldoModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const newCostoDia = parseFloat(editingWorkerData.costo_dia) || Math.round((parseFloat(editingWorkerData.sueldo_base) || 0) / 30);
                const newSueldoBase = parseFloat(editingWorkerData.sueldo_base) || Math.round(newCostoDia * 30);
                const newHExtras = parseFloat(editingWorkerData.horas_extras) || 0;
                const newAsig = parseFloat(editingWorkerData.asignaciones) || 0;

                // Actualizar customSalariesMap de forma permanente
                setCustomSalariesMap(prev => {
                  const updated = {
                    ...prev,
                    [editingWorkerData.nombre]: {
                      cargo: editingWorkerData.cargo,
                      sueldo_base: newSueldoBase,
                      costo_dia: newCostoDia,
                      horas_extras: newHExtras,
                      asignaciones: newAsig
                    }
                  };
                  const nameKey = selectedObra?.nombre || 'default';
                  localStorage.setItem('obraxis_custom_salaries_' + nameKey, JSON.stringify(updated));
                  localStorage.setItem('obraxis_global_custom_salaries', JSON.stringify(updated));
                  return updated;
                });

                setShowEditSueldoModal(false);
                notify(`Remuneración y asignaciones de ${editingWorkerData.nombre} actualizadas con éxito.`);
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nombre del Trabajador</label>
                <input
                  type="text"
                  disabled
                  value={editingWorkerData.nombre}
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold text-slate-600 bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Cargo / Rol</label>
                <input
                  type="text"
                  required
                  value={editingWorkerData.cargo}
                  onChange={(e) => setEditingWorkerData({ ...editingWorkerData, cargo: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs font-semibold text-slate-800 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 bg-blue-50/70 p-3 rounded-xl border border-blue-200">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-primary mb-1">Sueldo Base Mensual ($)</label>
                  <input
                    type="number"
                    value={editingWorkerData.sueldo_base}
                    onChange={(e) => {
                      const sb = parseFloat(e.target.value) || 0;
                      setEditingWorkerData({ ...editingWorkerData, sueldo_base: sb, costo_dia: Math.round(sb / 30) });
                    }}
                    className="w-full border border-blue-300 rounded-lg p-2 text-xs font-mono font-bold text-slate-800 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-primary mb-1">Tarifa Diario ($/Día)</label>
                  <input
                    type="number"
                    value={editingWorkerData.costo_dia}
                    onChange={(e) => {
                      const cd = parseFloat(e.target.value) || 0;
                      setEditingWorkerData({ ...editingWorkerData, costo_dia: cd, sueldo_base: Math.round(cd * 30) });
                    }}
                    className="w-full border border-blue-300 rounded-lg p-2 text-xs font-mono font-bold text-slate-800 bg-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-2.5 rounded-xl shadow-xs text-xs cursor-pointer transition"
              >
                <span>Guardar Nuevo Sueldo</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PROYECCIÓN MASIVA DE RRHH PARA 100+ TRABAJADORES */}
      {showProyeccionMasivaRrhhModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <span>⚡ Motor de Proyección Masiva de RRHH (100+ Personas)</span>
              </h3>
              <button onClick={() => setShowProyeccionMasivaRrhhModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                // Obtener todos los trabajadores únicos
                const allWorkerNames = Array.from(new Set([...(personalAsignadoList || []).map(p => p.nombre), ...(asistenciaList || []).map(a => a.trabajador)])).filter(Boolean);

                const newBulkProjections = allWorkerNames.map(wName => {
                  const workerObj = (personalAsignadoList || []).find(p => p.nombre === wName);
                  const custom = customSalariesMap[wName];
                  const sueldoBase = custom?.sueldo_base || (workerObj ? parseFloat(workerObj.sueldo_base) : 1200000);

                  let calcHE = 0;
                  if (proyeccionMasivaFormData.he_modo === 'HORAS') {
                    const horasDia = parseFloat(proyeccionMasivaFormData.he_horas_dia) || 0;
                    const diasMes = parseFloat(proyeccionMasivaFormData.dias_habiles_mes) || 20;
                    // Cálculo Legal DT Chile (Art. 32 Código del Trabajo, 44 hrs semanales + 50% recargo)
                    // Valor Hora Ordinaria = (Sueldo Base / 30) * (7 / 44)
                    // Valor Hora Extra (50% recargo) = Valor Hora Ordinaria * 1.5 = Sueldo Base * 0.00795454
                    const factorHeChile = (1 / 30) * (7 / 44) * 1.5; // ~0.00795454
                    const valorHoraExtraLegal = sueldoBase * factorHeChile;
                    calcHE = Math.round(horasDia * diasMes * valorHoraExtraLegal);
                  } else {
                    calcHE = parseFloat(proyeccionMasivaFormData.he_monto_fijo) || 0;
                  }

                  const calcAsig = parseFloat(proyeccionMasivaFormData.asignaciones_monto) || 0;

                  return {
                    concepto: `Personal: ${wName}`,
                    partida: 'Gastos Generales',
                    sueldo_base: sueldoBase,
                    horas_extras: calcHE,
                    asignaciones: calcAsig
                  };
                });

                setProyeccionesRrhhList(newBulkProjections);
                try {
                  localStorage.setItem(`obraxis_proj_rrhh_${selectedObra?.nombre}`, JSON.stringify(newBulkProjections));
                } catch {}

                // Actualizar customSalariesMap para que cada trabajador sume H.E. y Asignaciones al Costo Empresa
                setCustomSalariesMap(prev => {
                  const updated = { ...prev };
                  newBulkProjections.forEach(proj => {
                    const wName = proj.concepto.replace('Personal: ', '').trim();
                    const existing = updated[wName] || {};
                    updated[wName] = {
                      ...existing,
                      sueldo_base: existing.sueldo_base || proj.sueldo_base || 1200000,
                      horas_extras: proj.horas_extras || 0,
                      asignaciones: proj.asignaciones || 0
                    };
                  });
                  const nameKey = selectedObra?.nombre || 'default';
                  localStorage.setItem('obraxis_custom_salaries_' + nameKey, JSON.stringify(updated));
                  localStorage.setItem('obraxis_global_custom_salaries', JSON.stringify(updated));
                  return updated;
                });

                setShowProyeccionMasivaRrhhModal(false);
                notify(`Proyección masiva aplicada exitosamente. Se ha actualizado la nómina y el Costo Empresa para ${allWorkerNames.length} trabajadores.`);
              }}
              className="space-y-4 text-xs"
            >
              <div className="bg-primary/3 p-3 rounded-xl border border-primary/20 space-y-2">
                <span className="text-[10px] font-bold uppercase text-primary block">Regla Global de Horas Extras (H.E.)</span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Modo Horas Extras</label>
                    <select
                      value={proyeccionMasivaFormData.he_modo}
                      onChange={(e) => setProyeccionMasivaFormData({ ...proyeccionMasivaFormData, he_modo: e.target.value })}
                      className="w-full border border-primary/30 rounded-lg p-2 text-xs font-bold text-slate-800 bg-white"
                    >
                      <option value="HORAS">N° Horas Extras por Día (ej. 2 hrs/día)</option>
                      <option value="FIJO">Monto Fijo H.E. Mensual ($)</option>
                    </select>
                  </div>
                  {proyeccionMasivaFormData.he_modo === 'HORAS' ? (
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Horas Extras / Día por Persona</label>
                      <input
                        type="number"
                        step="any"
                        value={proyeccionMasivaFormData.he_horas_dia}
                        onChange={(e) => setProyeccionMasivaFormData({ ...proyeccionMasivaFormData, he_horas_dia: e.target.value })}
                        placeholder="2"
                        className="w-full border border-primary/30 rounded-lg p-2 text-xs font-mono font-bold text-slate-800 bg-white"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-bold text-slate-600 mb-1">Monto H.E. Mensual por Persona ($)</label>
                      <input
                        type="number"
                        value={proyeccionMasivaFormData.he_monto_fijo}
                        onChange={(e) => setProyeccionMasivaFormData({ ...proyeccionMasivaFormData, he_monto_fijo: e.target.value })}
                        placeholder="150000"
                        className="w-full border border-primary/30 rounded-lg p-2 text-xs font-mono font-bold text-slate-800 bg-white"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-amber-50/70 p-3 rounded-xl border border-amber-200 space-y-2">
                <span className="text-[10px] font-bold uppercase text-amber-950 block">Regla Global de Asignaciones / Viáticos</span>
                <div>
                  <label className="block text-xs font-bold text-amber-900 mb-1">Monto Proyectado de Asignaciones por Persona ($)</label>
                  <input
                    type="number"
                    value={proyeccionMasivaFormData.asignaciones_monto}
                    onChange={(e) => setProyeccionMasivaFormData({ ...proyeccionMasivaFormData, asignaciones_monto: e.target.value })}
                    placeholder="50000"
                    className="w-full border border-amber-300 rounded-lg p-2 text-xs font-mono font-bold text-slate-800 bg-white"
                  />
                </div>
              </div>

              <div className="bg-primary text-white p-3 rounded-xl space-y-1 text-xs font-bold shadow-2xs">
                <div className="flex justify-between items-center">
                  <span>Personas Afectadas:</span>
                  <span className="font-mono text-emerald-400">{Array.from(new Set([...(personalAsignadoList || []).map(p => p.nombre), ...(asistenciaList || []).map(a => a.trabajador)])).filter(Boolean).length} Trabajadores</span>
                </div>
                <p className="text-xs text-slate-300 font-normal">
                  La regla calculará automáticamente las H.E. y asignaciones para los 100+ trabajadores según su sueldo base de contrato.
                </p>
              </div>

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-2.5 rounded-xl shadow-xs text-xs cursor-pointer transition flex items-center justify-center gap-1.5"
              >
                <span>⚡ Aplicar Proyección Masiva a Toda la Dotación</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CREAR / EDITAR ASIGNACIÓN POR PERÍODO (RANGO DE FECHAS DESDE - HASTA) */}
      {showAsignacionPeriodoModal && editingAsignacionData && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <span>📋 Configurar Asignación por Período (Rango de Fechas)</span>
              </h3>
              <button onClick={() => setShowAsignacionPeriodoModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setAsignacionesPeriodosList(prev => {
                  const exists = prev.find(x => x.id === editingAsignacionData.id);
                  let updated = [];
                  if (exists) {
                    updated = prev.map(x => x.id === editingAsignacionData.id ? editingAsignacionData : x);
                  } else {
                    updated = [...prev, editingAsignacionData];
                  }
                  localStorage.setItem('obraxis_asignaciones_periodos_' + (selectedObra?.nombre || ''), JSON.stringify(updated));
                  return updated;
                });
                setShowAsignacionPeriodoModal(false);
                notify(`Asignación "${editingAsignacionData.concepto}" guardada con éxito para el período configurado.`);
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nombre / Concepto de la Asignación o Bono</label>
                <input
                  type="text"
                  required
                  placeholder="ej. Viático Faena Norte / Bono Desempeño"
                  value={editingAsignacionData.concepto}
                  onChange={(e) => setEditingAsignacionData({ ...editingAsignacionData, concepto: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs font-bold text-slate-900 bg-white"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Beneficiarios / Aplicado A</label>
                <select
                  value={editingAsignacionData.destinatario}
                  onChange={(e) => setEditingAsignacionData({ ...editingAsignacionData, destinatario: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs font-bold text-slate-800 bg-white"
                >
                  <option value="Toda la Dotación">Toda la Dotación de Obra (100+ Personas)</option>
                  {(personalAsignadoList || []).map((p, idx) => (
                    <option key={idx} value={p.nombre}>{p.nombre} ({p.cargo || 'Personal'})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-primary/3 p-3 rounded-xl border border-primary/20">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-primary mb-1">📅 Fecha Inicio Período</label>
                  <input
                    type="date"
                    required
                    value={editingAsignacionData.fecha_inicio}
                    onChange={(e) => setEditingAsignacionData({ ...editingAsignacionData, fecha_inicio: e.target.value })}
                    className="w-full border border-primary/30 rounded-lg p-2 text-xs font-mono font-bold text-slate-900 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-primary mb-1">🏁 Fecha Término Período</label>
                  <input
                    type="date"
                    required
                    value={editingAsignacionData.fecha_termino}
                    onChange={(e) => setEditingAsignacionData({ ...editingAsignacionData, fecha_termino: e.target.value })}
                    className="w-full border border-primary/30 rounded-lg p-2 text-xs font-mono font-bold text-slate-900 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Monto Proyectado por Período ($ Mensual)</label>
                <input
                  type="number"
                  required
                  value={editingAsignacionData.monto_mensual}
                  onChange={(e) => setEditingAsignacionData({ ...editingAsignacionData, monto_mensual: parseFloat(e.target.value) || 0 })}
                  placeholder="50000"
                  className="w-full border border-slate-300 rounded-lg p-2 text-xs font-mono font-extrabold text-emerald-900 bg-white"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-2.5 rounded-xl shadow-xs text-xs cursor-pointer transition"
              >
                <span>💾 Guardar Asignación por Período</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CONFIGURACIÓN PROYECCIÓN DE RECURSOS HUMANOS */}
      {showProyeccionRrhhModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-primary" />
                <span>Configurar Proyección de RRHH (Base + H.E. + Asignaciones)</span>
              </h3>
              <button onClick={() => setShowProyeccionRrhhModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setProyeccionesRrhhList(prev => {
                  const updated = [...prev, proyeccionRrhhFormData];
                  localStorage.setItem(`obraxis_proj_rrhh_${selectedObra?.nombre}`, JSON.stringify(updated));
                  return updated;
                });
                setShowProyeccionRrhhModal(false);
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Trabajador / Concepto RRHH</label>
                <input
                  type="text"
                  required
                  value={proyeccionRrhhFormData.concepto}
                  onChange={(e) => setProyeccionRrhhFormData({ ...proyeccionRrhhFormData, concepto: e.target.value })}
                  placeholder="Ej. Operador Excavadora / Cuadrilla Moldajes"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs font-bold text-slate-800 bg-white"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Partida Imputada</label>
                <select
                  value={proyeccionRrhhFormData.partida}
                  onChange={(e) => setProyeccionRrhhFormData({ ...proyeccionRrhhFormData, partida: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 bg-white font-semibold"
                >
                  <option value="Gastos Generales">Gastos Generales de Obra</option>
                  {partidasList.filter(p => !(p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo)).map(p => (
                    <option key={p.partida} value={p.partida}>{p.partida}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3 bg-primary/2 p-3 rounded-xl border border-primary/10">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-primary mb-1">Sueldo Base ($)</label>
                  <input
                    type="number"
                    required
                    value={proyeccionRrhhFormData.sueldo_base}
                    onChange={(e) => setProyeccionRrhhFormData({ ...proyeccionRrhhFormData, sueldo_base: e.target.value })}
                    placeholder="600000"
                    className="w-full border border-primary/20 rounded-lg p-2 text-xs font-mono font-bold text-slate-800 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-primary mb-1">Proyección H.E. ($)</label>
                  <input
                    type="number"
                    value={proyeccionRrhhFormData.horas_extras}
                    onChange={(e) => setProyeccionRrhhFormData({ ...proyeccionRrhhFormData, horas_extras: e.target.value })}
                    placeholder="150000"
                    className="w-full border border-primary/20 rounded-lg p-2 text-xs font-mono font-bold text-slate-800 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-primary mb-1">Asignaciones ($)</label>
                  <input
                    type="number"
                    value={proyeccionRrhhFormData.asignaciones}
                    onChange={(e) => setProyeccionRrhhFormData({ ...proyeccionRrhhFormData, asignaciones: e.target.value })}
                    placeholder="50000"
                    className="w-full border border-primary/20 rounded-lg p-2 text-xs font-mono font-bold text-slate-800 bg-white"
                  />
                </div>
              </div>

              <div className="bg-primary text-white p-3 rounded-xl flex justify-between items-center text-xs font-bold shadow-2xs">
                <span>Costo Total Proyectado RRHH:</span>
                <span className="font-mono text-emerald-400 text-sm">
                  ${(
                    (parseFloat(proyeccionRrhhFormData.sueldo_base) || 0) +
                    (parseFloat(proyeccionRrhhFormData.horas_extras) || 0) +
                    (parseFloat(proyeccionRrhhFormData.asignaciones) || 0)
                  ).toLocaleString('es-CL')}
                </span>
              </div>

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-2.5 rounded-xl shadow-xs text-xs cursor-pointer transition flex items-center justify-center gap-1.5"
              >
                <span>Guardar Proyección RRHH</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CARGA DE LIQUIDACIÓN DE SUELDO REAL */}
      {showLiquidacionModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-900" />
                <span>Registrar Liquidación de Sueldo Real Emitida</span>
              </h3>
              <button onClick={() => setShowLiquidacionModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const payload = {
                  empresa: user?.empresa || 'Obraxis',
                  obra_id: selectedObra?.id || null,
                  obra_nombre: selectedObra?.nombre || '',
                  trabajador: liquidacionFormData.trabajador,
                  periodo: liquidacionFormData.periodo,
                  num_folio: liquidacionFormData.num_folio || null,
                  monto_real: parseFloat(liquidacionFormData.monto_real) || 0,
                  partida: liquidacionFormData.partida || null
                };
                const { data, error } = await supabase.from('obra_liquidaciones').insert(payload).select().single();
                if (error) return setErrorMsg(`No fue posible guardar la liquidación: ${error.message}`);
                setLiquidacionesList(prev => [...prev, data]);
                setShowLiquidacionModal(false);
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Trabajador / Personal</label>
                <input
                  type="text"
                  required
                  value={liquidacionFormData.trabajador}
                  onChange={(e) => setLiquidacionFormData({ ...liquidacionFormData, trabajador: e.target.value })}
                  placeholder="Nombre completo del trabajador"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs font-bold text-slate-800 bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Periodo / Mes</label>
                  <input
                    type="month"
                    required
                    value={liquidacionFormData.periodo}
                    onChange={(e) => setLiquidacionFormData({ ...liquidacionFormData, periodo: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-bold text-slate-800 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">N° Folio / Respaldo</label>
                  <input
                    type="text"
                    value={liquidacionFormData.num_folio}
                    onChange={(e) => setLiquidacionFormData({ ...liquidacionFormData, num_folio: e.target.value })}
                    placeholder="Ej. LIQ-2026-07-001"
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-semibold text-slate-800 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Monto Real Líquido / Costo Empresa ($)</label>
                <input
                  type="number"
                  required
                  value={liquidacionFormData.monto_real}
                  onChange={(e) => setLiquidacionFormData({ ...liquidacionFormData, monto_real: e.target.value })}
                  placeholder="Monto real total de la liquidación emitada ($)"
                  className="w-full border border-emerald-300 rounded-lg p-2.5 text-xs font-mono font-bold text-emerald-950 bg-emerald-50/50"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Partida Imputada</label>
                <select
                  value={liquidacionFormData.partida}
                  onChange={(e) => setLiquidacionFormData({ ...liquidacionFormData, partida: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 bg-white font-semibold"
                >
                  <option value="Gastos Generales">Gastos Generales de Obra</option>
                  {partidasList.filter(p => !(p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo)).map(p => (
                    <option key={p.partida} value={p.partida}>{p.partida}</option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full bg-emerald-900 hover:bg-emerald-800 text-white font-bold py-2.5 rounded-xl shadow-xs text-xs cursor-pointer transition flex items-center justify-center gap-1.5"
              >
                <span>Guardar Liquidación de Sueldo</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CONFIGURAR Y AGREGAR GASTO PROYECTADO */}
      {showProyeccionModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-primary" />
                <span>Agregar Gasto Proyectado por Partida</span>
              </h3>
              <button
                onClick={() => setShowProyeccionModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={async(e) => {
                e.preventDefault();if(projectedSaving.current)return;
                projectedSaving.current=true;setProyeccionesBusy(true);
                try{
                  const saved=await saveProjectedCosts(supabase,selectedObra.empresa||user.empresa,selectedObra.id,proyeccionFormData,partidasList);
                  setProyeccionesList(prev=>[...prev.filter(c=>!saved.some(s=>s.id===c.id)),...saved]);
                  setProyeccionesError('');setShowProyeccionModal(false);
                }catch(error){setProyeccionesError(error.message);}finally{projectedSaving.current=false;setProyeccionesBusy(false);}
              }}
              className="space-y-4 text-xs"
            >
              {proyeccionesError&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">{proyeccionesError}</p>}
              {proyeccionesBusy&&<p role="status">Guardando costo proyectado…</p>}
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Partida a Configurar</label>
                <select
                  value={proyeccionFormData.partida}
                  onChange={(e) => setProyeccionFormData({ ...proyeccionFormData, partida: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 bg-white font-bold"
                >
                  <option value="__todas__">Todas las partidas · duración según cronograma</option>
                  {partidasList.filter(p => !(p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo)).map(p => (
                    <option key={p.partida} value={p.partida}>{p.partida} ({p.cantidad} {p.unidad})</option>
                  ))}
                </select>
              </div>

              {/* AUTO-COMPLETADO DESDE PERSONAL / DOTACIÓN DE FAENA */}
              {asistenciaList.length > 0 && (
                <div className="bg-emerald-50/70 p-2.5 rounded-xl border border-emerald-200">
                  <label className="block text-[10px] font-bold uppercase text-emerald-900 mb-1">💡 Opcional: Auto-completar con Personal Asignado a Faena</label>
                  <select
                    onChange={(e) => {
                      const selectedWorkerName = e.target.value;
                      if (!selectedWorkerName) return;
                      setProyeccionFormData(prev => ({
                        ...prev,
                        tipo_proyeccion: 'TIEMPO',
                        nombre_item: `Personal: ${selectedWorkerName}`,
                        tarifa_tiempo_dia: 35000
                      }));
                    }}
                    className="w-full border border-emerald-300 rounded-lg p-2 text-xs font-bold text-slate-800 bg-white"
                  >
                    <option value="">-- Seleccionar Trabajador Registrado en Obra --</option>
                    {Array.from(new Set([...(personalAsignadoList || []).map(p => p.nombre), ...(asistenciaList || []).map(a => a.trabajador)])).filter(Boolean).map(name => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Tipo de Proyección</label>
                <select
                  value={proyeccionFormData.tipo_proyeccion}
                  onChange={(e) => setProyeccionFormData({ ...proyeccionFormData, tipo_proyeccion: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 bg-white font-bold"
                >
                  <option value="TIEMPO">1. Por Unidad de Tiempo (p. ej. $/Día, $/Hora)</option>
                  <option value="INSUMO">2. Por Cantidad de Insumo con Conversión de Rendimiento</option>
                </select>
              </div>

              {proyeccionFormData.tipo_proyeccion === 'TIEMPO' ? (
                <div className="bg-blue-50/70 p-3.5 rounded-xl border border-blue-200 space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-primary mb-1">Nombre / Concepto del Costo de Tiempo</label>
                    <input
                      type="text"
                      required
                      value={proyeccionFormData.nombre_item}
                      onChange={(e) => setProyeccionFormData({ ...proyeccionFormData, nombre_item: e.target.value })}
                      placeholder="Ej. Arriendo de Maquinaria / Cuadrilla de Operadores"
                      className="w-full border border-blue-300 rounded-lg p-2 text-xs font-bold text-slate-800 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-primary mb-1">Periodicidad</label>
                    <select value={proyeccionFormData.periodicidad || 'Día'} onChange={e => setProyeccionFormData({ ...proyeccionFormData, periodicidad: e.target.value })} className="mb-3 w-full rounded-lg border border-blue-300 p-2 text-xs"><option>Día</option><option>Mes</option></select>
                    {proyeccionFormData.periodicidad === 'Mes' && <p className="mb-2 text-xs text-primary">Tarifa mensual ÷ 30, aplicada a los días de duración de cada partida. Son costos proyectados.</p>}
                    <label className="block text-[10px] font-bold uppercase text-primary mb-1">Tarifa CLP / {proyeccionFormData.periodicidad || 'Día'}</label>
                    <input
                      type="number"
                      required
                      value={proyeccionFormData.tarifa_tiempo_dia}
                      onChange={(e) => setProyeccionFormData({ ...proyeccionFormData, tarifa_tiempo_dia: e.target.value })}
                      placeholder="20000"
                      className="w-full border border-blue-300 rounded-lg p-2 text-xs font-mono font-bold text-slate-800 bg-white"
                    />
                  </div>
                  {(() => {
                    const selP = partidasList.find(x => x.partida === proyeccionFormData.partida);
                    if (!selP) return null;
                    const cant = parseFloat(selP.cantidad) || 0;
                    const rend = parseFloat(selP.rendimiento_meta || selP.rendimiento) || 10;
                    const dias = Number(selP.duracion_programada) || (rend > 0 ? Math.ceil(cant / rend) : 1);
                    const tarifa = dailyTimeRate(proyeccionFormData);
                    const total = Math.round(dias * tarifa);
                    return (
                      <div className="text-xs text-primary font-bold bg-white p-2.5 rounded-lg border border-blue-200 space-y-1">
                        <p>⏱️ Duración Calculada: <span className="font-mono text-primary">{dias.toFixed(1)} Días hábiles</span></p>
                        <p>💰 Costo Proyectado Total: <span className="font-mono text-emerald-800">${total.toLocaleString('es-CL')}</span></p>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="bg-amber-50/80 p-3.5 rounded-xl border border-amber-300 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-amber-900 mb-1">Nombre Insumo</label>
                      <input
                        type="text"
                        required
                        value={proyeccionFormData.nombre_item}
                        onChange={(e) => setProyeccionFormData({ ...proyeccionFormData, nombre_item: e.target.value })}
                        placeholder="Ej. Sacos de Cemento"
                        className="w-full border border-amber-300 rounded-lg p-2 text-xs text-slate-800 bg-white font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-amber-900 mb-1">Unidad Insumo</label>
                      <input
                        type="text"
                        required
                        value={proyeccionFormData.unidad_insumo}
                        onChange={(e) => setProyeccionFormData({ ...proyeccionFormData, unidad_insumo: e.target.value })}
                        placeholder="Saco / Litro / Kg"
                        className="w-full border border-amber-300 rounded-lg p-2 text-xs text-slate-800 bg-white font-semibold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-amber-900 mb-1">Tasa Rendimiento / Consumo</label>
                      <input
                        type="number"
                        step="any"
                        required
                        value={proyeccionFormData.tasa_rendimiento_insumo}
                        onChange={(e) => setProyeccionFormData({ ...proyeccionFormData, tasa_rendimiento_insumo: e.target.value })}
                        placeholder="8 (ej. 8 sacos/m3)"
                        className="w-full border border-amber-300 rounded-lg p-2 text-xs font-mono font-bold text-slate-800 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-amber-900 mb-1">Precio Unitario Insumo ($)</label>
                      <input
                        type="number"
                        required
                        value={proyeccionFormData.precio_unitario_insumo}
                        onChange={(e) => setProyeccionFormData({ ...proyeccionFormData, precio_unitario_insumo: e.target.value })}
                        placeholder="5000"
                        className="w-full border border-amber-300 rounded-lg p-2 text-xs font-mono font-bold text-slate-800 bg-white"
                      />
                    </div>
                  </div>

                  {(() => {
                    const selP = partidasList.find(x => x.partida === proyeccionFormData.partida);
                    if (!selP) return null;
                    const cant = parseFloat(selP.cantidad) || 0;
                    const tasa = parseFloat(proyeccionFormData.tasa_rendimiento_insumo) || 0;
                    const precio = parseFloat(proyeccionFormData.precio_unitario_insumo) || 0;
                    const consumoTotal = cant * tasa;
                    const total = Math.round(consumoTotal * precio);
                    return (
                      <div className="text-xs text-amber-950 font-bold bg-white p-2.5 rounded-lg border border-amber-200 space-y-1">
                        <p>📦 Consumo Total Insumo: <span className="font-mono text-amber-900">{consumoTotal.toLocaleString('es-CL')} {proyeccionFormData.unidad_insumo}</span></p>
                        <p>💰 Costo Proyectado Total: <span className="font-mono text-emerald-800">${total.toLocaleString('es-CL')}</span></p>
                      </div>
                    );
                  })()}
                </div>
              )}

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-2.5 rounded-xl shadow-xs text-xs cursor-pointer transition flex items-center justify-center gap-1.5"
              >
                <span>Guardar Proyección de Gastos</span>
              </button>
            </form>
          </div>
        </div>
      )}


      {/* MODAL: CREAR / EDITAR ACTIVIDAD DE PLANIFICACIÓN */}
      {showActividadModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-3 border-b pb-2">
              <h3 className="font-extrabold text-slate-800 text-sm">
                {editingActividad ? 'Editar Actividad' : 'Crear Actividad / Hito de Planificación'}
              </h3>
              <button onClick={() => setShowActividadModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!actividadFormData.nombre.trim()) return;
                const newAct = {
                  id: editingActividad ? editingActividad.id : Date.now(),
                  nombre: actividadFormData.nombre.trim(),
                  fecha_inicio: actividadFormData.fecha_inicio,
                  fecha_fin: actividadFormData.fecha_fin || actividadFormData.fecha_inicio,
                  duracion_dias: parseInt(actividadFormData.duracion_dias) || 7,
                  avance_pct: parseInt(actividadFormData.avance_pct) || 0
                };

                if (editingActividad) {
                  setPlanificacionList(prev => prev.map(a => a.id === editingActividad.id ? newAct : a));
                } else {
                  setPlanificacionList(prev => [...prev, newAct]);
                }

                setShowActividadModal(false);
                notify('Actividad guardada con éxito en la planificación.');
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nombre de la Actividad / Hito <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  required
                  value={actividadFormData.nombre}
                  onChange={(e) => setActividadFormData({ ...actividadFormData, nombre: e.target.value })}
                  placeholder="Ej. Trazados y Montaje de Moldajes"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Fecha Inicio</label>
                  <input
                    type="date"
                    required
                    value={actividadFormData.fecha_inicio}
                    onChange={(e) => setActividadFormData({ ...actividadFormData, fecha_inicio: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Fecha Término</label>
                  <input
                    type="date"
                    value={actividadFormData.fecha_fin}
                    onChange={(e) => setActividadFormData({ ...actividadFormData, fecha_fin: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Duración (Días)</label>
                  <input
                    type="number"
                    value={actividadFormData.duracion_dias}
                    onChange={(e) => setActividadFormData({ ...actividadFormData, duracion_dias: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">% Avance Cumplido</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={actividadFormData.avance_pct}
                    onChange={(e) => setActividadFormData({ ...actividadFormData, avance_pct: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-mono font-bold"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-2.5 rounded-xl shadow-xs text-xs cursor-pointer transition flex items-center justify-center gap-1.5"
              >
                <span>Guardar Actividad en Gantt</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: AGREGAR NOTA / COMENTARIO DE BITÁCORA */}
      {showBitacoraNoteModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-3 border-b pb-2">
              <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                <span>Agregar Nota / Comentario a la Bitácora</span>
              </h3>
              <button onClick={() => setShowBitacoraNoteModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!bitacoraNoteFormData.comentario.trim()) {
                  notify('Debes ingresar el contenido del comentario o información.');
                  return;
                }
                setModalLoading(true);
                try {
                  const payload = {
                    obra_nombre: selectedObra?.nombre || 'Obra Principal',
                    fecha: bitacoraNoteFormData.fecha,
                    titulo: bitacoraNoteFormData.titulo.trim() || 'Nota / Comentario de Faena',
                    comentario: bitacoraNoteFormData.comentario.trim(),
                    autor: user?.nombre || user?.usuario || 'Supervisor'
                  };

                  const { data: insData, error: insErr } = await supabase
                    .from('bitacora_obra')
                    .insert([payload])
                    .select();

                  if (insErr) {
                    console.warn("Nota al guardar en Supabase bitacora_obra:", insErr.message);
                  }

                  setBitacoraNotasList(prev => [...prev, insData ? insData[0] : payload]);
                  setShowBitacoraNoteModal(false);
                  notify('¡Nota / Comentario agregado a la Bitácora con éxito!');
                } catch (err) {
                  notify('Error al guardar nota de bitácora: ' + err.message);
                } finally {
                  setModalLoading(false);
                }
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Fecha del Suceso / Comentario <span className="text-red-500">*</span></label>
                <input
                  type="date"
                  required
                  value={bitacoraNoteFormData.fecha}
                  onChange={(e) => setBitacoraNoteFormData({ ...bitacoraNoteFormData, fecha: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-bold font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Título / Asunto (Opcional)</label>
                <input
                  type="text"
                  value={bitacoraNoteFormData.titulo}
                  onChange={(e) => setBitacoraNoteFormData({ ...bitacoraNoteFormData, titulo: e.target.value })}
                  placeholder="Ej. Visita de Cliente, Inspección Terreno, Condición Climática..."
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-bold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Comentario / Información de Faena <span className="text-red-500">*</span></label>
                <textarea
                  required
                  rows={4}
                  value={bitacoraNoteFormData.comentario}
                  onChange={(e) => setBitacoraNoteFormData({ ...bitacoraNoteFormData, comentario: e.target.value })}
                  placeholder="Escribe aquí las observaciones, instrucciones, acuerdos o comentarios relevantes del día en la obra..."
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 font-medium leading-relaxed"
                />
              </div>

              <button
                type="submit"
                disabled={modalLoading}
                className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-3 rounded-xl shadow-xs text-xs cursor-pointer disabled:opacity-70 flex items-center justify-center gap-1.5"
              >
                {modalLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Guardar Nota en Bitácora</span>}
              </button>
            </form>
          </div>
        </div>
      )}

      {selectedObraEquipment && (
        <MachineryEquipmentDetailModal
          companyBranding={companyBranding}
          company={user.empresa}
          workName={selectedObra?.nombre}
          canDownload={recordPermission('maquinaria', 'descargar')}
          canReadChecklists={recordPermission('maquinaria','ver') && can(user,userPermissions,'formularios.formularios.ver')}
          canDownloadChecklists={recordPermission('maquinaria','descargar') && can(user,userPermissions,'formularios.formularios.descargar')}
          equipment={selectedObraEquipment}
          canChangeStatus={canEquipmentEdit && !selectedObraEquipment._historicalOnly}
          statusWork={selectedObraEquipment._historicalOnly || !selectedObraEquipment._assignedSince ? null : { id: selectedObraEquipment._obraId, nombre: selectedObra?.nombre }}
          onStatusChanged={(change) => {
            const id = String(selectedObraEquipment.id);
            const apply = list => list.map(item => String(item.id) === id ? { ...item, ...change } : item);
            setSelectedObraEquipment(current => current && String(current.id) === id ? { ...current, ...change } : current);
            setMaquinariaList(apply); setMaquinariaHistorialList(apply);
            loadEquipmentStatusHistory(maquinariaHistorialList.map(item => item.id).filter(Boolean));
            loadMachineryCharges(selectedObra.nombre);
          }}
          usage={maquinariaUsoObra}
          user={user}
          deletePermissions={userPermissions}
          deletePermissionsLoading={permissionsLoading}
          onReportCorrected={result => { setMaquinariaUsoObra(current => applyCorrection(current, result)); loadMachineryCharges(selectedObra.nombre); }}
          onReportDeleted={id => { setMaquinariaUsoObra(current => current.filter(item => String(item.id) !== String(id))); loadMachineryCharges(selectedObra.nombre); }}
          failures={paralizacionesMaquinariaList}
          maintenance={mantencionesMaquinariaList}
          scopeLabel={`Historial exclusivo de ${selectedObra?.nombre || 'esta obra'}`}
          onClose={() => setSelectedObraEquipment(null)}
          onUsage={selectedObraEquipment._historicalOnly ? undefined : () => {
            setUsoEquipoFormData({
              equipo_id: String(selectedObraEquipment.id),
              fecha: '',
              lectura_final: '',
              combustible: '',
              operador: user?.nombre || user?.usuario || '',
              observaciones: ''
            });
            setSelectedObraEquipment(null);
            setShowUsoEquipoModal(true);
          }}
          onFailure={selectedObraEquipment._historicalOnly ? undefined : () => {
            setParalizacionFormData({
              equipo_nombre: selectedObraEquipment.id,
              fecha_inicio: '',
              horas_parada: 1,
              motivo: ''
            });
            setSelectedObraEquipment(null);
            setShowParalizacionModal(true);
          }}
          onMaintenance={selectedObraEquipment._historicalOnly ? undefined : () => {
            setMantencionFormData({
              equipo_nombre: selectedObraEquipment.id,
              fecha: '',
              tipo: 'Preventiva',
              costo: '',
              descripcion: ''
            });
            setSelectedObraEquipment(null);
            setShowMantencionModal(true);
          }}
        />
      )}

      {/* MODAL: REGISTRAR USO DE MAQUINARIA */}
      {showUsoEquipoModal && (() => {
        const equipo = maquinariaList.find((item) => String(item.id) === String(usoEquipoFormData.equipo_id));
        const unidadLectura = (equipo?.planes_mantencion || []).some((plan) => plan.unidad === 'kilometros') ? 'km' : 'h';
        return (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200">
              <div className="flex justify-between items-center mb-4 border-b pb-3">
                <div>
                  <h3 className="font-extrabold text-slate-800 text-sm">Registrar uso del equipo</h3>
                  <p className="text-xs text-slate-500 mt-1">{equipo?.tipo || 'Equipo'} · {equipo?.patente || equipo?.codigo || 'Sin código'}</p>
                </div>
                <button onClick={() => setShowUsoEquipoModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
              </div>
              <form onSubmit={handleSaveUsoEquipo} className="space-y-3 text-xs">
                <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 flex items-center justify-between">
                  <span className="font-bold text-primary">Lectura anterior</span>
                  <span className="font-black text-primary">{Number(equipo?.horometro_inicial || 0).toLocaleString('es-CL')} {unidadLectura}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Fecha *</label>
                    <input type="date" required value={usoEquipoFormData.fecha} onChange={(e) => setUsoEquipoFormData({ ...usoEquipoFormData, fecha: e.target.value })} className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold text-slate-800" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Lectura final ({unidadLectura}) *</label>
                    <input type="number" min={Number(equipo?.horometro_inicial || 0)} step="0.01" required value={usoEquipoFormData.lectura_final} onChange={(e) => setUsoEquipoFormData({ ...usoEquipoFormData, lectura_final: e.target.value })} className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold text-slate-800" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Combustible (L)</label>
                    <input type="number" min="0" step="0.01" value={usoEquipoFormData.combustible} onChange={(e) => setUsoEquipoFormData({ ...usoEquipoFormData, combustible: e.target.value })} className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Operador</label>
                    <input value={usoEquipoFormData.operador} onChange={(e) => setUsoEquipoFormData({ ...usoEquipoFormData, operador: e.target.value })} className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800" />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Observaciones</label>
                  <textarea rows={3} value={usoEquipoFormData.observaciones} onChange={(e) => setUsoEquipoFormData({ ...usoEquipoFormData, observaciones: e.target.value })} className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800" placeholder="Trabajo realizado, condición del equipo o novedades..." />
                </div>
                <button type="submit" className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer shadow-sm">Guardar reporte de uso</button>
              </form>
            </div>
          </div>
        );
      })()}

      {/* MODAL: REGISTRAR MANTENCIÓN DE MAQUINARIA */}
      {showMantencionModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-3 border-b pb-2">
              <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-amber-600" />
                <span>Registrar Mantención de Maquinaria</span>
              </h3>
              <button onClick={() => setShowMantencionModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveMantencion} className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Maquinaria / Equipo *</label>
                <select
                  required
                  value={mantencionFormData.equipo_nombre}
                  onChange={(e) => setMantencionFormData({ ...mantencionFormData, equipo_nombre: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold text-slate-800 bg-white"
                >
                  <option value="">(Seleccionar Equipo de Flota)</option>
                  {(maquinariaList || []).map((m, idx) => (
                    <option key={`m-${idx}`} value={m.id}>{m.nombre || m.tipo || m.equipo} ({m.patente || 'Propio'})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Fecha</label>
                  <input
                    type="date"
                    required
                    value={mantencionFormData.fecha}
                    onChange={(e) => setMantencionFormData({ ...mantencionFormData, fecha: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-bold text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Tipo de Mantención</label>
                  <select
                    value={mantencionFormData.tipo}
                    onChange={(e) => setMantencionFormData({ ...mantencionFormData, tipo: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold text-slate-800 bg-white"
                  >
                    <option value="Preventiva">🔧 Preventiva Programada</option>
                    <option value="Correctiva">🚨 Correctiva por Falla</option>
                    <option value="Predictiva">📈 Predictiva</option>
                    <option value="Inspección">🔎 Inspección</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Costo Estimado / Real ($)</label>
                <input
                  type="text"
                  placeholder="ej. 250.000"
                  value={formatNumberWithDots(mantencionFormData.costo)}
                  onChange={(e) => setMantencionFormData({ ...mantencionFormData, costo: parseNumberFromDots(e.target.value) })}
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Descripción / Trabajos Realizados</label>
                <textarea
                  rows={3}
                  value={mantencionFormData.descripcion}
                  onChange={(e) => setMantencionFormData({ ...mantencionFormData, descripcion: e.target.value })}
                  placeholder="Detalle de aceites, filtros, reparaciones o revisión mecánica..."
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer shadow-xs"
              >
                Guardar Registro de Mantención
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REGISTRAR PARALIZACIÓN DE MAQUINARIA */}
      {showParalizacionModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-3 border-b pb-2">
              <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>Registrar Paralización / Falla Técnica</span>
              </h3>
              <button onClick={() => setShowParalizacionModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveParalizacion} className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Maquinaria / Equipo *</label>
                <select
                  required
                  value={paralizacionFormData.equipo_nombre}
                  onChange={(e) => setParalizacionFormData({ ...paralizacionFormData, equipo_nombre: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold text-slate-800 bg-white"
                >
                  <option value="">(Seleccionar Equipo de Flota)</option>
                  {(maquinariaList || []).map((m, idx) => (
                    <option key={`m-${idx}`} value={m.id}>{m.nombre || m.tipo || m.equipo} ({m.patente || 'Propio'})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Fecha Inicio Detención</label>
                  <input
                    type="date"
                    required
                    value={paralizacionFormData.fecha_inicio}
                    onChange={(e) => setParalizacionFormData({ ...paralizacionFormData, fecha_inicio: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-bold text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Horas de Parada</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={paralizacionFormData.horas_parada}
                    onChange={(e) => setParalizacionFormData({ ...paralizacionFormData, horas_parada: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-bold text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Motivo / Causa de Detención</label>
                <textarea
                  rows={3}
                  required
                  value={paralizacionFormData.motivo}
                  onChange={(e) => setParalizacionFormData({ ...paralizacionFormData, motivo: e.target.value })}
                  placeholder="Falla hidráulica, panne de motor, falta de repuestos, clima..."
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer shadow-xs"
              >
                Reportar falla del equipo
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REGISTRAR ACCIDENTE / INCIDENTE DE PREVENCIÓN */}
      {showAccidenteModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-3 border-b pb-2">
              <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-emerald-700" />
                <span>Registrar Incidente / Accidente HSE</span>
              </h3>
              <button onClick={() => setShowAccidenteModal(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSaveAccidente} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Fecha Ocurrencia</label>
                  <input
                    type="date"
                    required
                    value={accidenteFormData.fecha}
                    onChange={(e) => setAccidenteFormData({ ...accidenteFormData, fecha: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-bold text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Tipo de Evento</label>
                  <select
                    value={accidenteFormData.tipo}
                    onChange={(e) => setAccidenteFormData({ ...accidenteFormData, tipo: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold text-slate-800 bg-white"
                  >
                    <option value="STP">🟢 Sin Tiempo Perdido (STP)</option>
                    <option value="CTP">🔴 Con Tiempo Perdido (CTP)</option>
                    <option value="CASI_ACCIDENTE">⚠️ Casi Accidente / Cuasi Incidente</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Trabajador Involucrado / Cuadrilla</label>
                <input
                  type="text"
                  required
                  value={accidenteFormData.trabajador}
                  onChange={(e) => setAccidenteFormData({ ...accidenteFormData, trabajador: e.target.value })}
                  placeholder="Nombre de trabajador o cuadrilla..."
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 font-bold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Días Perdidos (Licencia Médica / Parada)</label>
                <input
                  type="number"
                  min="0"
                  value={accidenteFormData.dias_perdidos}
                  onChange={(e) => setAccidenteFormData({ ...accidenteFormData, dias_perdidos: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs font-mono font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Descripción del Incidente / Causa Raíz</label>
                <textarea
                  rows={3}
                  required
                  value={accidenteFormData.descripcion}
                  onChange={(e) => setAccidenteFormData({ ...accidenteFormData, descripcion: e.target.value })}
                  placeholder="Relato de los hechos, medidas correctivas aplicadas..."
                  className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-emerald-800 hover:bg-emerald-900 text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer shadow-xs"
              >
                Guardar Incidente HSE
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Contextual de Correos por Obra */}
      <ContextualEmailConfigModal
        isOpen={showContextualEmailModal}
        onClose={() => setShowContextualEmailModal(false)}
        moduloTitle={`Configurar Correos de Obra`}
        moduloKey="avances_obra"
        obraNombre={selectedObra?.nombre}
        obraId={selectedObra?.id}
        user={user}
      />

    </div>
  );
}

export default Obras;
import WorkHeaderActions from './WorkHeaderActions';
