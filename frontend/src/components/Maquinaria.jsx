import EnexFuel from './EnexFuel';
import {isUfTariff, parseUfInput, ufCost} from '../utils/equipmentUf';
import { equipmentLocationFields } from '../utils/equipmentLocation.mjs';
import React, { useState, useEffect } from 'react';
import { useHistoryState } from '../utils/moduleHistory';
import { supabase } from '../supabaseClient';
import {useMachineryCharge} from '../utils/useMachineryCharge';
import {useReportDateConfirmation} from '../utils/useReportDateConfirmation';
import ModuleHeader from './ModuleHeader';
import CornerNotice from './CornerNotice';
import { isSuccessNotice } from '../utils/noticeTone';
const MACHINERY_SECTION_TITLES={inventario:'Maquinarias y Equipos',estadisticas:'Estadísticas y confiabilidad',asignaciones:'Asignación de Equipos',cargos:'Cargo a Obra',uso:'Uso de Equipos',reservas:'Reserva y Disponibilidad',arriendos:'Arriendos a Terceros',detenciones:'Detenciones de Arrendados',enex:'Combustible Enex'};
import { 
  Truck, Search, Plus, Edit, Trash2, QrCode,
  Building2, Eye, Calendar, Clock, Gauge, Fuel, CheckCircle2,
  ChevronRight, Wrench, CalendarDays, Send, Handshake, DollarSign,
  List, Grid, AlertTriangle, ChevronLeft, ChevronDown, BarChart3, Activity
} from 'lucide-react';
import { formatRut, formatNumberWithDots, parseNumberFromDots } from '../utils/rutUtils';
import useUserPermissions from '../utils/useUserPermissions';
import { can } from '../utils/permissionsCatalog';
import {machineryPermission} from '../utils/machineryPermissions.js';
import MachineryMeterAI from './MachineryMeterAI';
import MachineryEquipmentDetailModal from './MachineryEquipmentDetailModal';
import MachineryDownload from './MachineryDownload';
import { applyCorrection } from '../utils/machineryReportCorrection';
import MachineryReportDelete from './MachineryReportDelete';
import MachineryUsageRegister from './MachineryUsageRegister';
import MachineryOperators, { OperatorSelect } from './MachineryOperators';
import EquipmentQrImage from './EquipmentQrImage';
import EquipmentBulkImport from './EquipmentBulkImport';
import EquipmentAssignments from './EquipmentAssignments';
import EquipmentWorkCharge from './EquipmentWorkCharge';
import EquipmentInventory from './EquipmentInventory';
import EquipmentGroups from './EquipmentGroups';
import EquipmentCategories from './EquipmentCategories';
import EquipmentObligationsFields from './EquipmentObligationsFields';
import EquipmentRequirements from './EquipmentRequirements';
import RentalStoppages from './RentalStoppages';
import {withParentMeters} from '../utils/equipmentParentMeter';
import { hasAssignedWork } from '../utils/equipmentAssignments';
import { worksForEquipmentOnDate } from '../utils/machineryWorkOnDate';
const USO_BODEGA = 'Bodega / Sin asignar';


// Listado de feriados nacionales en Chile (MM-DD)
const feriadosChile = [
  '01-01', '05-01', '05-21', '06-20', '06-29', '07-16', '08-15',
  '09-18', '09-19', '09-20', '10-12', '10-31', '11-01', '12-08', '12-25'
];

const esDiaNoLaboral = (fechaObj) => {
  const dayOfWeek = fechaObj.getDay(); // 0 = Domingo, 6 = Sábado
  if (dayOfWeek === 0 || dayOfWeek === 6) return true;
  const monthDay = fechaObj.toISOString().slice(5, 10);
  return feriadosChile.includes(monthDay);
};

const calcularDiasLaborablesArriendo = (fDesdeStr, fHastaStr, logsContrato) => {
  if (!fDesdeStr || !fHastaStr) return { diasLaborables: 0, diasNoLaborablesUso: 0, diasCobrados: 0, diasTotales: 0 };

  const start = new Date(fDesdeStr + 'T00:00:00');
  const end = new Date(fHastaStr + 'T00:00:00');

  let diasLaborables = 0;
  let diasNoLaborablesSinUso = 0;
  let diasNoLaborablesConUso = 0;
  let diasTotales = 0;

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    diasTotales++;
    const fechaISO = d.toISOString().split('T')[0];
    const noLaboral = esDiaNoLaboral(d);
    
    const usoEnFecha = logsContrato.filter(l => l.fecha === fechaISO);
    const hrsEnFecha = usoEnFecha.reduce((acc, curr) => acc + (parseFloat(curr.horas_trabajadas) || 0), 0);

    if (!noLaboral) {
      diasLaborables++;
    } else {
      if (hrsEnFecha > 0) {
        diasNoLaborablesConUso++;
      } else {
        diasNoLaborablesSinUso++;
      }
    }
  }

  return {
    diasTotales,
    diasLaborables,
    diasNoLaborablesSinUso,
    diasNoLaborablesConUso,
    diasCobrados: diasLaborables + diasNoLaborablesConUso
  };
};

const EQUIPMENT_COLORS = ['#2563EB', '#7C3AED', '#DC2626', '#EA580C', '#059669', '#0891B2', '#DB2777', '#4F46E5', '#65A30D', '#D97706'];
const dateToISO = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const colorForEquipment = (equipment, index = 0) => equipment?.color_calendario || EQUIPMENT_COLORS[index % EQUIPMENT_COLORS.length];

export default function Maquinaria({ companyBranding, user, onBack }) {
  const machineryCharge=useMachineryCharge();
  const reportDateConfirmation=useReportDateConfirmation();
  const { permissions, loading: permissionsLoading } = useUserPermissions(user);
  const allowed = (section,action) => machineryPermission(user,permissions,section,action,permissionsLoading);
  const canView = ['inventario','uso','reservas','asignaciones','estadisticas','arriendos','enex'].some(section=>allowed(section,'ver'));
  const canCreate = allowed('inventario','crear');
  const canEdit = allowed('inventario','editar');
  // Cargo a obra: los mismos permisos que tenía su botón dentro de Asignación de equipos.
  const canSeeWorkCharge = allowed('asignaciones','ver') && allowed('uso','descargar') && allowed('fallas','descargar');
  const canSeeStoppages = allowed('inventario','ver') || allowed('fallas','ver') || allowed('estadisticas','ver');
  const canNegotiateStoppages = allowed('inventario','editar') || allowed('fallas','editar') || allowed('fallas','revisar');
  const canDelete = allowed('inventario','eliminar');
  const canConfigure = allowed('inventario','configurar');
  const [categories,setCategories]=useState([]);
  const [categoriesOpen,setCategoriesOpen]=useState(false);
  const [inventoryView,setInventoryView]=useState('list');
  const [activeSection, setActiveSection] = useHistoryState('maquinaria', 'seccion', ''); // '', 'inventario', 'asignaciones', 'uso', 'reservas', 'arriendos'
  const [maquinaria, setMaquinaria] = useState([]);
  const [ufValues,setUfValues]=useState([]);
  const [obras, setObras] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedObraFilter, setSelectedObraFilter] = useState('');
  const [selectedTipoFilter, setSelectedTipoFilter] = useState('');
  const [selectedEstadoFilter, setSelectedEstadoFilter] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const notify = (message) => { const ok = isSuccessNotice(message); setSuccessMsg(ok ? String(message) : ''); setErrorMsg(ok ? '' : String(message ?? '')); };
  const [machineryAIEnabled, setMachineryAIEnabled] = useState(false);

  // 1. Estados Modal Registro / Edición Equipo
  const [modalOpen, setModalOpen] = useState(false);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [editingEquip, setEditingEquip] = useState(null);
  const [viewingEquip, setViewingEquip] = useState(null);

  const [formData, setFormData] = useState({
    tipo: '',
    categoria_id:'',
    patente: '',
    marca: '',
    obra_nombre: '',
    horometro_inicial: '0',
    planes_mantencion: [],
    tipo_activo: 'Propio',
    proveedor_nombre: '',
    estado_equipo: 'Operativo',
    foto_frontal: '',
    foto_izquierda: '',
    foto_derecha: '',
    foto_posterior: ''
    ,color_calendario: EQUIPMENT_COLORS[0]
  });
  const [maintenanceDraft, setMaintenanceDraft] = useState({ nombre: '', intervalo: '', unidad: 'horas', ultima_lectura: '', ultima_fecha: '' });


  // 3. Estados Registro de Uso y Horómetros
  const [usoList, setUsoList] = useState([]);
  const [usoModalOpen, setUsoModalOpen] = useState(false);
  // Works the equipment was assigned to on the report date ("dónde se usó"), as the QR report does.
  const [usoWorks, setUsoWorks] = useState({ loading: false, list: [], error: '' });
  const [usoForm, setUsoForm] = useState({
    equipo_id: '',
    equipo_patente: '',
    obra_nombre: '',
    fecha: '',
    horometro_inicial: '',
    horometro_final: '',
    combustible_cargado: '0',
    operador: '',
    observaciones: ''
  });
  useEffect(() => {
    if (!usoModalOpen || !usoForm.equipo_id || !usoForm.fecha) { setUsoWorks({ loading: false, list: [], error: '' }); return undefined; }
    let active = true;
    const equipment = maquinaria.find(m => String(m.id) === String(usoForm.equipo_id));
    setUsoWorks({ loading: true, list: [], error: '' });
    supabase.from('maquinaria_periodos_costo').select('equipo_id,obra_id,desde,hasta').eq('empresa', user?.empresa).eq('equipo_id', usoForm.equipo_id)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) { setUsoWorks({ loading: false, list: [], error: 'No se pudieron consultar las asignaciones del equipo.' }); return; }
        const list = worksForEquipmentOnDate({ equipment, periods: data || [], works: obras, date: usoForm.fecha });
        setUsoWorks({ loading: false, list, error: '' });
        // Suggest the single assigned work; the user can still choose another work or the warehouse.
        if (list.length === 1) setUsoForm(prev => ({ ...prev, obra_nombre: list[0].nombre }));
      });
    return () => { active = false; };
  }, [usoModalOpen, usoForm.equipo_id, usoForm.fecha, maquinaria, obras, user?.empresa]);

  // 4. Estados Reserva y Disponibilidad Futura (con Edición y Detalles)
  const [reservasList, setReservasList] = useState([]);
  const [reservaModalOpen, setReservaModalOpen] = useState(false);
  const [editingReserva, setEditingReserva] = useState(null);
  const [reservaViewMode, setReservaViewMode] = useState('calendario'); // calendario, tabla o matriz
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [calendarSelectionStart, setCalendarSelectionStart] = useState(null);
  const [calendarLegendOpen, setCalendarLegendOpen] = useState(true);
  const [reservaForm, setReservaForm] = useState({
    equipo_id: '',
    obra_destino_custom: '',
    fecha_inicio: new Date().toISOString().split('T')[0],
    fecha_fin: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    solicitante: user?.nombre || user?.usuario || 'Administrador Obraxis',
    proposito: ''
  });

  // 4.b Confiabilidad: fallas y mantenciones efectivamente ejecutadas.
  const [fallasList, setFallasList] = useState([]);
  const [mantencionesList, setMantencionesList] = useState([]);
  const [fallaModalOpen, setFallaModalOpen] = useState(false);
  const [mantencionModalOpen, setMantencionModalOpen] = useState(false);
  const [statsEquipmentFilter, setStatsEquipmentFilter] = useState('');
  const [fallaForm, setFallaForm] = useState({ equipo_id: '', fecha: '', severidad: 'Media', detuvo_equipo: true, horas_fuera_servicio: '', descripcion: '', causa: '', solucion: '', responsable: '' });
  const [mantencionForm, setMantencionForm] = useState({ equipo_id: '', fecha: '', tipo: 'Preventiva', horometro: '', descripcion: '', costo: '', proveedor: '', responsable: '' });

  // 5. Estados Arriendos a Terceros
  const [arriendosList, setArriendosList] = useState([]);
  const [arriendoModalOpen, setArriendoModalOpen] = useState(false);
  const [editingArriendo, setEditingArriendo] = useState(null);
  const [estadoPagoModalOpen, setEstadoPagoModalOpen] = useState(false);
  const [viewingBitacoraArriendo, setViewingBitacoraArriendo] = useState(null);
  const [qrModalArriendo, setQrModalArriendo] = useState(null);
  const [selectedArriendoEstadoPago, setSelectedArriendoEstadoPago] = useState(null);
  const [corteDesde, setCorteDesde] = useState('');
  const [corteHasta, setCorteHasta] = useState('');
  const [numEstadoPago, setNumEstadoPago] = useState('1');
  const [extenderModalOpen, setExtenderModalOpen] = useState(false);
  const [extenderArriendo, setExtenderArriendo] = useState(null);
  const [nuevaFechaFin, setNuevaFechaFin] = useState('');
  const [arriendoForm, setArriendoForm] = useState({
    equipo_id: '',
    empresa_arrendataria: '',
    rut_empresa: '',
    obra_cliente: '',
    direccion_obra: '',
    contacto_nombre: '',
    contacto_telefono: '',
    contacto_email: '',
    tarifa_diaria: '0',
    tarifa_monto: '150000',
    unidad_tarifa: '$/día',
    aplica_tarifa_minima: false,
    unidad_tarifa_minima: 'hrs/día',
    monto_tarifa_minima: '5',
    fecha_inicio: new Date().toISOString().split('T')[0],
    fecha_fin: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    observaciones: ''
  });

  const initializeMachinery = React.useEffectEvent(() => {
    fetchData();
    fetchUsoLogs();
    fetchReservasLogs();
    fetchArriendosLogs();
    fetchReliabilityLogs();
    fetchAIConfiguration();
  });
  useEffect(() => { initializeMachinery(); }, []);

  const fetchAIConfiguration = async () => {
    const { data } = await supabase.from('ia_config_empresas').select('habilitada,funciones').eq('empresa', user?.empresa).maybeSingle();
    setMachineryAIEnabled(Boolean(data?.habilitada && data?.funciones?.maquinaria));
  };

  const fetchReliabilityLogs = async () => {
    const [{ data: fallas }, { data: mantenciones }] = await Promise.all([
      supabase.from('maquinaria_fallas').select('*').eq('empresa', user.empresa).order('fecha', { ascending: false }),
      supabase.from('maquinaria_mantenciones').select('*').eq('empresa', user.empresa).order('fecha', { ascending: false })
    ]);
    setFallasList(fallas || []);
    setMantencionesList(mantenciones || []);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const dataMaq=[],categoryRows=[];
      for(let offset=0;;offset+=1000){
        const result=await supabase.from('inventario_maquinaria').select('*').eq('empresa',user.empresa).order('id').range(offset,offset+999);
        if(result.error)throw result.error;dataMaq.push(...result.data);if(result.data.length<1000)break;
      }
      for(let offset=0;;offset+=1000){
        const result=await supabase.from('maquinaria_categorias').select('id,nombre').eq('empresa',user.empresa).order('nombre').order('id').range(offset,offset+999);
        if(result.error)throw result.error;categoryRows.push(...result.data);if(result.data.length<1000)break;
      }
      setCategories(categoryRows);
      const isReal = (n) => n && typeof n === 'string' && n.trim() !== '' && !n.toLowerCase().includes('bodega') && n.toLowerCase() !== 'libre';
      const mergedData = (dataMaq || []).map(remoteItem => {
        const finalObraNombre = isReal(remoteItem.obra_nombre) 
          ? remoteItem.obra_nombre.trim() 
          : (remoteItem.obra_nombre || 'Bodega Central / Libre');

        const rCosto = parseFloat(remoteItem.costo_interno !== undefined && remoteItem.costo_interno !== null ? remoteItem.costo_interno : remoteItem.costo);
        const finalCosto = (Number.isFinite(rCosto) && rCosto >= 0) ? rCosto : null;

        return {
          ...remoteItem,
          obra_nombre: finalObraNombre,
          costo_interno: finalCosto,
          unidad_costo_interno: remoteItem.unidad_costo_interno || remoteItem.unidad_tarifa || '$/día'
        };
      });

      setMaquinaria(withParentMeters(mergedData));
      const quotes=[];
      for(let offset=0;;offset+=1000){const result=await supabase.from('maquinaria_uf_valores').select('fecha,valor').order('fecha').range(offset,offset+999);if(result.error)break;quotes.push(...result.data);if(result.data.length<1000)break;}
      setUfValues(quotes);

      const { data: dataObras, error: errObras } = await supabase
        .from('obras')
        .select('id,nombre')
        .eq('empresa', user.empresa)
        .order('nombre', { ascending: true });
      if (errObras) throw errObras;
      setObras(dataObras || []);
      return true;
    } catch (err) {
      setErrorMsg(`No fue posible cargar el inventario de maquinaria: ${err.message}`);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const fetchUsoLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('maquinaria_uso_diario')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setUsoList(data || []);
    } catch (error) {
      setErrorMsg(`No fue posible cargar los registros de uso: ${error.message}`);
    }
  };

  const fetchReservasLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('maquinaria_reservas')
        .select('*')
        .order('fecha_inicio', { ascending: true });

      if (error) throw error;
      setReservasList(data || []);
    } catch (error) {
      setErrorMsg(`No fue posible cargar las reservas: ${error.message}`);
    }
  };

  const fetchArriendosLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('maquinaria_arriendos')
        .select('*')
        .eq('empresa', user?.empresa)
        .order('fecha_inicio', { ascending: false });

      if (error) throw error;
      setArriendosList(data || []);
    } catch (error) {
      setErrorMsg(`No fue posible cargar los arriendos: ${error.message}`);
    }
  };

  // 1. Handlers Formulario Inventario Equipo
  const handleOpenAddModal = () => {
    if (!canCreate) return;
    setEditingEquip(null);
    setMaintenanceDraft({ nombre: '', intervalo: '', unidad: 'horas', ultima_lectura: '', ultima_fecha: '' });
    setFormData({
      tipo: '',
      reporte_obligatorio:false,checklist_obligatorio:false,obligaciones_desde:new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'}),equipo_principal_id:'',
      categoria_id:'',
      patente: '',
      marca: '',
      obra_nombre: obras[0]?.nombre || '',
      fecha_asig: new Date().toLocaleDateString('en-CA'),
      horometro_inicial: '0',
      planes_mantencion: [],
      costo_interno: '',
      unidad_costo_interno: '$/día',
      tipo_condicion_minima: 'sin_minimo',
      cantidad_minima: '',
      modalidad_dias: 'laborales',
      tipo_activo: 'Propio',
      proveedor_nombre: '',
      estado_equipo: 'Operativo',
      foto_frontal: '',
      foto_izquierda: '',
      foto_derecha: '',
      foto_posterior: ''
      ,color_calendario: EQUIPMENT_COLORS[maquinaria.length % EQUIPMENT_COLORS.length]
    });
    setSuccessMsg('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleOpenEditModal = (equip) => {
    if (!canEdit) return;
    setEditingEquip(equip);
    setMaintenanceDraft({ nombre: '', intervalo: '', unidad: 'horas', ultima_lectura: '', ultima_fecha: '' });
    setFormData({
      tipo: equip.tipo || '',
      reporte_obligatorio:equip.reporte_obligatorio===true,checklist_obligatorio:equip.checklist_obligatorio===true,obligaciones_desde:equip.obligaciones_desde||new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'}),equipo_principal_id:equip.equipo_principal_id||'',
      categoria_id:equip.categoria_id||'',
      patente: equip.patente || '',
      marca: equip.marca || '',
      obra_nombre: equip.obra_nombre || '',
      fecha_asig: equip.fecha_asig || '',
      horometro_inicial: String(equip.horometro_propio??equip.horometro_inicial??0),
      planes_mantencion: Array.isArray(equip.planes_mantencion) ? equip.planes_mantencion : (equip.mantenimiento_intervalo ? [{ nombre: equip.mantenimiento_descripcion || 'Mantención preventiva', intervalo: equip.mantenimiento_intervalo, unidad: equip.mantenimiento_unidad || 'horas', ultima_lectura: equip.mantenimiento_ultima_lectura || '', ultima_fecha: equip.mantenimiento_ultima_fecha || '' }] : []),
      costo_interno: (equip.costo_interno !== undefined && equip.costo_interno !== null && equip.costo_interno !== 0) ? equip.costo_interno.toString() : '',
      unidad_costo_interno: equip.unidad_costo_interno || '$/día',
      tipo_condicion_minima: equip.tipo_condicion_minima || 'sin_minimo',
      cantidad_minima: equip.cantidad_minima ? equip.cantidad_minima.toString() : '',
      modalidad_dias: equip.modalidad_dias || 'laborales',
      tipo_activo: equip.tipo_activo || 'Propio',
      proveedor_nombre: equip.proveedor_nombre || '',
      estado_equipo: equip.estado_equipo || 'Operativo',
      foto_frontal: equip.foto_frontal || '',
      foto_izquierda: equip.foto_izquierda || '',
      foto_derecha: equip.foto_derecha || '',
      foto_posterior: equip.foto_posterior || ''
      ,color_calendario: equip.color_calendario || colorForEquipment(equip, maquinaria.findIndex(m => m.id === equip.id))
    });
    setSuccessMsg('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleDeleteEquip = async (equip) => {
    if (!canDelete) { setErrorMsg('Tu perfil no está autorizado para eliminar equipos.'); return; }
    if (!window.confirm(`¿Estás seguro de eliminar el equipo ${equip.tipo} (${equip.patente})?`)) return;

    try {
      const { error } = await supabase.from('inventario_maquinaria').delete().eq('id', equip.id).eq('empresa',user.empresa);
      if (error) throw error;
      setSuccessMsg('Equipo eliminado.');
      fetchData();
    } catch (err) {
      notify(`Error al eliminar: ${err.message}`);
    }
  };

  const addMaintenancePlan = () => {
    if (!maintenanceDraft.nombre.trim() || !maintenanceDraft.intervalo) return;
    setFormData(prev => ({ ...prev, planes_mantencion: [...(prev.planes_mantencion || []), { ...maintenanceDraft, id: `${Date.now()}` }] }));
    setMaintenanceDraft({ nombre: '', intervalo: '', unidad: 'horas', ultima_lectura: '', ultima_fecha: '' });
  };
  const removeMaintenancePlan = (id) => setFormData(prev => ({ ...prev, planes_mantencion: (prev.planes_mantencion || []).filter(plan => plan.id !== id) }));

  const handleSubmitEquip = async (e) => {
    e.preventDefault();
    if (editingEquip ? !canEdit : !canCreate) { setErrorMsg('Tu perfil no está autorizado para guardar equipos.'); return; }
    if((formData.reporte_obligatorio||formData.checklist_obligatorio)&&!formData.obligaciones_desde){setErrorMsg('Indica desde qué fecha exigir los registros.');return;}
    if(formData.tipo_activo==='Arrendado'&&!formData.proveedor_nombre?.trim()){setErrorMsg('Indica el nombre del proveedor del equipo arrendado.');return;}
    if(isUfTariff(formData)&&(!Number.isFinite(Number(formData.costo_interno))||Number(formData.costo_interno)<0)){setErrorMsg('Indica una tarifa válida en UF.');return;}
    setModalLoading(true);
    setSuccessMsg('');
    setErrorMsg('');


    const dataToSave = {
      reporte_obligatorio:!!formData.reporte_obligatorio,checklist_obligatorio:!!formData.checklist_obligatorio,
      obligaciones_desde:(formData.reporte_obligatorio||formData.checklist_obligatorio)?formData.obligaciones_desde:null,
      equipo_principal_id:formData.equipo_principal_id?Number(formData.equipo_principal_id):null,
      tipo: formData.tipo.trim(),
      categoria_id:formData.categoria_id?Number(formData.categoria_id):null,
      patente: formData.patente.toUpperCase().trim(),
      marca: formData.marca.trim(),
      ...(allowed('asignaciones','editar') ? equipmentLocationFields(editingEquip, formData) : {}),
      ...(!editingEquip ? {horometro_inicial: parseFloat(formData.horometro_inicial) || 0} : {}),
      planes_mantencion: formData.planes_mantencion || [],
      costo_interno: parseFloat(formData.costo_interno) || 0,
      unidad_costo_interno: formData.unidad_costo_interno || '$/día',
      tipo_condicion_minima: formData.tipo_condicion_minima || 'sin_minimo',
      cantidad_minima: parseFloat(formData.cantidad_minima) || 0,
      modalidad_dias: formData.modalidad_dias || 'laborales',
      tipo_activo: formData.tipo_activo,
      proveedor_nombre: formData.tipo_activo==='Arrendado'?formData.proveedor_nombre.trim():null,
      estado_equipo: formData.estado_equipo,
      foto_frontal: formData.foto_frontal || null,
      foto_izquierda: formData.foto_izquierda || null,
      foto_derecha: formData.foto_derecha || null,
      foto_posterior: formData.foto_posterior || null,
      color_calendario: formData.color_calendario || EQUIPMENT_COLORS[0],
      registrado_por: user.usuario,
      empresa: user.empresa
    };

    try {
      let payload = { ...dataToSave };
      let attempts = 0;
      let success = false;
      let lastError = null;

      while (attempts < 10 && !success) {
        attempts++;
        const res = editingEquip
          ? await supabase.from("inventario_maquinaria").update(payload).eq("id", editingEquip.id).eq('empresa',user.empresa)
          : await supabase.from("inventario_maquinaria").insert([payload]);

        if (!res.error) {
          success = true;
          break;
        }

        lastError = res.error;
        const msg = res.error.message || "";
        if(res.error.code==='P0001'||/proveedor_nombre/i.test(msg))break;

        const match = msg.match(/Could not find the '([^']+)' column/i) || msg.match(/column "([^"]+)"/i);
        if (match && match[1] && payload[match[1]] !== undefined) {
          if(['categoria_id','reporte_obligatorio','checklist_obligatorio','obligaciones_desde','equipo_principal_id'].includes(match[1]))break;
          delete payload[match[1]];
        } else {
          if (payload.registrado_por !== undefined) delete payload.registrado_por;
          else if (payload.tipo_activo !== undefined) delete payload.tipo_activo;
          else if (payload.estado_equipo !== undefined) delete payload.estado_equipo;
          else if (payload.foto_frontal !== undefined) delete payload.foto_frontal;
          else if (payload.foto_izquierda !== undefined) delete payload.foto_izquierda;
          else if (payload.foto_derecha !== undefined) delete payload.foto_derecha;
          else if (payload.foto_posterior !== undefined) delete payload.foto_posterior;
          else break;
        }
      }

      if (!success) throw lastError || new Error('No fue posible guardar el equipo en Supabase.');
      
      setSuccessMsg(editingEquip ? "Ficha de equipo actualizada." : "Equipo registrado exitosamente.");
      fetchData();
      setTimeout(() => setModalOpen(false), 1200);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setModalLoading(false);
    }
  };


  // 3. Handler Registro de Uso y Horómetros
  const handleUsoSubmit = async (e) => {
    e.preventDefault();
    if (!allowed('uso','crear')) { setErrorMsg('Tu perfil no está autorizado para registrar uso de equipos.'); return; }
    if (!usoForm.equipo_id) {
      notify('Seleccione un equipo.');
      return;
    }

    const hIni = parseFloat(usoForm.horometro_inicial) || 0;
    const hFin = parseFloat(usoForm.horometro_final) || 0;
    if (hFin < hIni) { setErrorMsg('La lectura final no puede ser inferior a la lectura inicial registrada.'); return; }
    if (!usoForm.fecha) { setErrorMsg('Selecciona la fecha del reporte.'); return; }
    if (!usoForm.obra_nombre) { setErrorMsg('Selecciona el lugar de uso del equipo.'); return; }
    const hrsTrabajadas = Math.max(0, hFin - hIni);

    const eq = maquinaria.find(m => m.id.toString() === usoForm.equipo_id.toString());

    const newLog = {
      equipo_id: usoForm.equipo_id,
      equipo_tipo: eq ? eq.tipo : 'Equipo',
      equipo_patente: eq ? eq.patente : usoForm.equipo_patente,
      obra_nombre: usoForm.obra_nombre,
      fecha: usoForm.fecha,
      horometro_inicial: hIni,
      horometro_final: hFin,
      horas_trabajadas: hrsTrabajadas,
      combustible_cargado: parseFloat(usoForm.combustible_cargado) || 0,
      operador: usoForm.operador,
      operador_id: usoForm.operador_id,
      observaciones: usoForm.observaciones,
      empresa: user?.empresa || 'OBRAXIS',
      created_at: new Date().toISOString()
    };

    if(!await reportDateConfirmation.confirm({date:newLog.fecha,equipment:newLog.equipo_patente,equipmentId:newLog.equipo_id,company:newLog.empresa}))return;
    try {
      const result = await machineryCharge.save(choice=>supabase.from('maquinaria_uso_diario').insert([{...newLog,obra_cargo_diario:choice}]));
      if(!result)return;
      const { error } = result;
      if (error) throw error;
      await supabase.from('inventario_maquinaria').update({ horometro_inicial: hFin }).eq('id', usoForm.equipo_id).eq('empresa', user?.empresa);
      setSuccessMsg('Registro de uso y horómetro guardado.');
      fetchUsoLogs();
    } catch (error) {
      setErrorMsg(`No fue posible guardar el registro de uso: ${error.message}`);
    } finally {
      setUsoModalOpen(false);
      setTimeout(() => setSuccessMsg(''), 3000);
    }
  };

  // 4. Handler Reserva de Equipo Futuro (Con Soporte para Edición y Eliminación)
  const handleReservaSubmit = async (e) => {
    e.preventDefault();
    if (!allowed('reservas',editingReserva?'editar':'crear')) { setErrorMsg('Tu perfil no está autorizado para guardar reservas.'); return; }
    if (!reservaForm.equipo_id || !reservaForm.obra_destino_custom.trim()) {
      notify('Por favor especifique la obra futura o proyecto en licitación.');
      return;
    }
    if (!reservaForm.fecha_inicio || !reservaForm.fecha_fin || reservaForm.fecha_fin < reservaForm.fecha_inicio) {
      setErrorMsg('La fecha de término debe ser igual o posterior a la fecha de inicio.');
      return;
    }

    const overlap = reservasList.find(r => String(r.equipo_id) === String(reservaForm.equipo_id)
      && (!editingReserva || r.id !== editingReserva.id)
      && r.fecha_inicio <= reservaForm.fecha_fin && r.fecha_fin >= reservaForm.fecha_inicio);
    if (overlap) {
      setErrorMsg(`El equipo ya está reservado para ${overlap.obra_destino}, entre ${overlap.fecha_inicio} y ${overlap.fecha_fin}.`);
      return;
    }

    const eq = maquinaria.find(m => m.id.toString() === reservaForm.equipo_id.toString());

    const payloadReserva = {
      equipo_id: reservaForm.equipo_id,
      equipo_tipo: eq ? eq.tipo : 'Equipo',
      equipo_patente: eq ? eq.patente : 'N/A',
      obra_destino: reservaForm.obra_destino_custom.trim(),
      fecha_inicio: reservaForm.fecha_inicio,
      fecha_fin: reservaForm.fecha_fin,
      solicitante: reservaForm.solicitante,
      proposito: reservaForm.proposito,
      estado: 'Confirmada',
      empresa: user?.empresa || 'OBRAXIS',
      created_at: new Date().toISOString()
    };

    try {
      if (editingReserva) {
        const { error } = await supabase.from('maquinaria_reservas').update(payloadReserva).eq('id', editingReserva.id);
        if (error) throw error;
        setSuccessMsg('Reserva actualizada exitosamente.');
      } else {
        const { error } = await supabase.from('maquinaria_reservas').insert([payloadReserva]);
        if (error) throw error;
        setSuccessMsg('Reserva agendada exitosamente.');
      }
      fetchReservasLogs();
    } catch (error) {
      setErrorMsg(`No fue posible guardar la reserva: ${error.message}`);
    } finally {
      setEditingReserva(null);
      setReservaModalOpen(false);
      setTimeout(() => setSuccessMsg(''), 3000);
    }
  };

  const handleDeleteReserva = async (res) => {
    if (!allowed('reservas','eliminar')) { setErrorMsg('Tu perfil no está autorizado para eliminar reservas.'); return; }
    if (!window.confirm(`¿Deseas cancelar y eliminar la reserva para ${res.equipo_tipo} (${res.equipo_patente})?`)) return;

    try {
      if (res.id) {
        const { error } = await supabase.from('maquinaria_reservas').delete().eq('id', res.id);
        if (error) throw error;
      }
      const updated = reservasList.filter(r => r !== res && r.id !== res.id);
      setReservasList(updated);
      setSuccessMsg('Reserva eliminada.');
    } catch (e) {
      notify('Error al eliminar reserva: ' + e.message);
    }
  };

  const handleEquipmentColorChange = async (equipment, color) => {
    if (!canEdit) { setErrorMsg('Tu perfil no está autorizado para modificar equipos.'); return; }
    setMaquinaria(prev => prev.map(item => item.id === equipment.id ? { ...item, color_calendario: color } : item));
    try {
      const { error } = await supabase.from('inventario_maquinaria').update({ color_calendario: color }).eq('id', equipment.id);
      if (error) throw error;
      setSuccessMsg(`Color de ${equipment.patente} actualizado.`);
    } catch {
      setErrorMsg('No fue posible guardar el color del equipo. Verifica que la actualización de Supabase esté aplicada.');
    }
  };

  const handleFallaSubmit = async (e) => {
    e.preventDefault();
    if (!allowed('fallas','crear')) { setErrorMsg('Tu perfil no está autorizado para registrar fallas.'); return; }
    const equipment = maquinaria.find(m => String(m.id) === String(fallaForm.equipo_id));
    const payload = { ...fallaForm, horas_fuera_servicio: Number(fallaForm.horas_fuera_servicio) || 0, equipo_patente: equipment?.patente || '', equipo_tipo: equipment?.tipo || '', obra_nombre: equipment?.obra_nombre || 'Bodega / Sin asignar', empresa: user.empresa, registrado_por: user?.nombre || user?.usuario || '' };
    const { error } = await supabase.from('maquinaria_fallas').insert([payload]);
    if (error) { setErrorMsg(`No fue posible registrar la falla: ${error.message}`); return; }
    setFallaModalOpen(false); setSuccessMsg('Falla registrada y considerada en los indicadores.'); fetchReliabilityLogs();
  };

  const handleMantencionSubmit = async (e) => {
    e.preventDefault();
    if (!allowed('mantenimiento','crear')) { setErrorMsg('Tu perfil no está autorizado para registrar mantenciones.'); return; }
    const equipment = maquinaria.find(m => String(m.id) === String(mantencionForm.equipo_id));
    const payload = { ...mantencionForm, horometro: Number(mantencionForm.horometro) || null, costo: Number(mantencionForm.costo) || 0, equipo_patente: equipment?.patente || '', equipo_tipo: equipment?.tipo || '', obra_nombre: equipment?.obra_nombre || 'Bodega / Sin asignar', empresa: user.empresa, registrado_por: user?.nombre || user?.usuario || '' };
    const { error } = await supabase.from('maquinaria_mantenciones').insert([payload]);
    if (error) { setErrorMsg(`No fue posible registrar la mantención: ${error.message}`); return; }
    setMantencionModalOpen(false); setSuccessMsg('Mantención incorporada al historial del equipo.'); fetchReliabilityLogs();
  };

  const calendarDays = (() => {
    const first = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
    const mondayOffset = (first.getDay() + 6) % 7;
    const gridStart = new Date(first);
    gridStart.setDate(first.getDate() - mondayOffset);
    return Array.from({ length: 42 }, (_, index) => {
      const day = new Date(gridStart);
      day.setDate(gridStart.getDate() + index);
      return day;
    });
  })();

  const selectCalendarDate = (day) => {
    const iso = dateToISO(day);
    if (!calendarSelectionStart || iso < calendarSelectionStart) {
      setCalendarSelectionStart(iso);
      setReservaForm(prev => ({ ...prev, fecha_inicio: iso, fecha_fin: iso }));
      return;
    }
    setReservaForm(prev => ({ ...prev, fecha_inicio: calendarSelectionStart, fecha_fin: iso }));
    setCalendarSelectionStart(null);
    if (!allowed('reservas','crear')) return;
    setEditingReserva(null);
    setReservaModalOpen(true);
  };

  // 5. Handler Arriendos a Terceros
  const handleArriendoSubmit = async (e) => {
    e.preventDefault();
    if (!allowed('arriendos',editingArriendo?'editar':'crear')) { setErrorMsg('Tu perfil no está autorizado para guardar arriendos.'); return; }
    if (!arriendoForm.equipo_id || !arriendoForm.empresa_arrendataria.trim()) {
      notify('Por favor complete los campos obligatorios del contrato de arriendo.');
      return;
    }

    const eq = maquinaria.find(m => m.id.toString() === arriendoForm.equipo_id.toString());
    if (!eq) {
      notify('Equipo no encontrado.');
      return;
    }

    const aInicio = new Date(arriendoForm.fecha_inicio);
    const aFin = new Date(arriendoForm.fecha_fin);

    if (aFin < aInicio) {
      notify('La fecha de término del arriendo no puede ser anterior a la fecha de inicio.');
      return;
    }

    // VERIFICACIÓN 1: ¿Está actualmente asignado en faena?
    if (eq.obra_nombre && eq.obra_nombre.trim() !== '') {
      const hastaEst = eq.fecha_hasta_estimada ? new Date(eq.fecha_hasta_estimada) : null;
      if (!hastaEst || hastaEst >= aInicio) {
        notify(`❌ NO DISPONIBLE: El equipo ${eq.tipo} (${eq.patente}) está actualmente ASIGNADO a la obra "${eq.obra_nombre}"${eq.fecha_hasta_estimada ? ` hasta el ${eq.fecha_hasta_estimada}` : ''}. Debes desasignarlo o modificar las fechas del arriendo.`);
        return;
      }
    }

    // VERIFICACIÓN 2: ¿Tiene alguna reserva agendada en ese rango de fechas?
    const conflictoReserva = reservasList.find(r => {
      if (r.equipo_id.toString() !== eq.id.toString()) return false;
      const rIni = new Date(r.fecha_inicio);
      const rFin = new Date(r.fecha_fin);
      return (rIni <= aFin && rFin >= aInicio);
    });

    if (conflictoReserva) {
      notify(`❌ SOLAPAMIENTO DE RESERVA: El equipo ${eq.tipo} (${eq.patente}) ya posee una RESERVA AGENDADA para la obra "${conflictoReserva.obra_destino}" desde el ${conflictoReserva.fecha_inicio} hasta el ${conflictoReserva.fecha_fin}.`);
      return;
    }

    // VERIFICACIÓN 3: ¿Tiene otro contrato de arriendo activo en las mismas fechas?
    const conflictoArriendo = arriendosList.find(a => {
      if (a.equipo_id.toString() !== eq.id.toString() || a.estado !== 'Activo') return false;
      const arrIni = new Date(a.fecha_inicio);
      const arrFin = new Date(a.fecha_fin);
      return (arrIni <= aFin && arrFin >= aInicio);
    });

    if (conflictoArriendo) {
      notify(`❌ SOLAPAMIENTO DE ARRIENDO: El equipo ya posee un contrato de arriendo activo con "${conflictoArriendo.empresa_arrendataria}" entre el ${conflictoArriendo.fecha_inicio} y el ${conflictoArriendo.fecha_fin}.`);
      return;
    }

    const tMonto = parseFloat(arriendoForm.tarifa_monto) || parseFloat(arriendoForm.tarifa_diaria) || 0;
    const newArriendo = {
      equipo_id: arriendoForm.equipo_id,
      equipo_tipo: eq.tipo,
      equipo_patente: eq.patente,
      empresa_arrendataria: arriendoForm.empresa_arrendataria.trim(),
      rut_empresa: arriendoForm.rut_empresa.trim(),
      obra_cliente: arriendoForm.obra_cliente.trim(),
      direccion_obra: arriendoForm.direccion_obra.trim(),
      contacto_nombre: arriendoForm.contacto_nombre.trim(),
      contacto_telefono: arriendoForm.contacto_telefono.trim(),
      contacto_email: arriendoForm.contacto_email.trim(),
      tarifa_diaria: tMonto,
      tarifa_monto: tMonto,
      unidad_tarifa: arriendoForm.unidad_tarifa || '$/día',
      aplica_tarifa_minima: Boolean(arriendoForm.aplica_tarifa_minima),
      unidad_tarifa_minima: arriendoForm.unidad_tarifa_minima || 'hrs/día',
      monto_tarifa_minima: parseFloat(arriendoForm.monto_tarifa_minima) || 0,
      fecha_inicio: arriendoForm.fecha_inicio,
      fecha_fin: arriendoForm.fecha_fin,
      observaciones: arriendoForm.observaciones,
      estado: 'Activo',
      empresa: user?.empresa || 'OBRAXIS',
      created_at: new Date().toISOString()
    };

    try {
      if (editingArriendo && editingArriendo.id) {
        const { error } = await supabase.from('maquinaria_arriendos').update(newArriendo).eq('id', editingArriendo.id).eq('empresa', user?.empresa);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('maquinaria_arriendos').insert([newArriendo]);
        if (error) throw error;
      }
      setSuccessMsg(editingArriendo ? 'Contrato de arriendo actualizado.' : 'Contrato de arriendo registrado con éxito.');
      await fetchArriendosLogs();
    } catch (err) {
      setErrorMsg(`No fue posible guardar el contrato de arriendo: ${err.message}`);
    } finally {
      setEditingArriendo(null);
      setArriendoModalOpen(false);
      setTimeout(() => setSuccessMsg(''), 3000);
    }
  };

  // Handler Extender Contrato con Verificación
  const handleExtenderSubmit = async (e) => {
    e.preventDefault();
    if (!allowed('arriendos','editar')) { setErrorMsg('Tu perfil no está autorizado para extender arriendos.'); return; }
    if (!extenderArriendo || !nuevaFechaFin) return;

    const nFin = new Date(nuevaFechaFin);
    const iniArr = new Date(extenderArriendo.fecha_inicio);

    if (nFin <= iniArr) {
      notify('La nueva fecha de término debe ser posterior a la fecha de inicio del arriendo.');
      return;
    }

    // Verificar si en la extensión existe conflicto con reservas futuras
    const conflictoRes = reservasList.find(r => {
      if (r.equipo_id.toString() !== extenderArriendo.equipo_id.toString()) return false;
      const rIni = new Date(r.fecha_inicio);
      return rIni <= nFin;
    });

    if (conflictoRes) {
      if (!window.confirm(`⚠️ ADVERTENCIA DE SOLAPAMIENTO: El equipo ya posee una reserva agendada para "${conflictoRes.obra_destino}" a partir del ${conflictoRes.fecha_inicio}. ¿Deseas extender la fecha de todas formas?`)) {
        return;
      }
    }

    try {
      if (extenderArriendo.id) {
        const { error } = await supabase
          .from('maquinaria_arriendos')
          .update({ fecha_fin: nuevaFechaFin })
          .eq('id', extenderArriendo.id)
          .eq('empresa', user?.empresa);
        if (error) throw error;
      }
      const updated = arriendosList.map(a => a === extenderArriendo || a.id === extenderArriendo.id ? { ...a, fecha_fin: nuevaFechaFin } : a);
      setArriendosList(updated);
      setSuccessMsg(`Contrato de ${extenderArriendo.empresa_arrendataria} extendido hasta el ${nuevaFechaFin}.`);
      fetchArriendosLogs();
    } catch (err) {
      notify('Error al extender contrato: ' + err.message);
    } finally {
      setExtenderModalOpen(false);
      setExtenderArriendo(null);
      setTimeout(() => setSuccessMsg(''), 3000);
    }
  };

  // Helper para determinar el estado de disponibilidad real del equipo
  const getEquipoEstadoDetallado = (equip) => {
    const isEnUso = hasAssignedWork(equip.obra_nombre);
    const isReservado = reservasList.some(r => r.equipo_id.toString() === equip.id.toString());
    const isArrendado = arriendosList.some(a => a.equipo_id.toString() === equip.id.toString() && a.estado === 'Activo');

    if (isArrendado) {
      return { code: 'arrendado', label: 'Arrendado a Tercero', badgeClass: 'bg-purple-100 text-purple-900 border-purple-200' };
    }
    if (isEnUso && isReservado) {
      return { code: 'en_uso', label: `En Uso (${equip.obra_nombre}) + Reservado`, badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-200' };
    }
    if (isEnUso) {
      return { code: 'en_uso', label: `En Uso (${equip.obra_nombre})`, badgeClass: 'bg-amber-100 text-amber-900 border-amber-200' };
    }
    if (isReservado) {
      return { code: 'reservado', label: 'Reservado (Futuro)', badgeClass: 'bg-blue-100 text-blue-900 border-blue-200' };
    }
    return { code: 'libre', label: 'Disponible / Sin Reserva', badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-200' };
  };

  // Filtrado Multicriterio de Flota
  const filteredMaquinaria = maquinaria.filter(m => {
    const matchesSearch = 
      (m.tipo && m.tipo.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (m.patente && m.patente.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (m.marca && m.marca.toLowerCase().includes(searchQuery.toLowerCase()));
      
    const matchesObra = 
      selectedObraFilter === '' || 
      (m.obra_nombre && m.obra_nombre.toLowerCase() === selectedObraFilter.toLowerCase());

    const matchesTipo = 
      selectedTipoFilter === '' || 
      (m.tipo && m.tipo.toLowerCase() === selectedTipoFilter.toLowerCase());

    const isEnUso = hasAssignedWork(m.obra_nombre);
    const isReservado = reservasList.some(r => r.equipo_id.toString() === m.id.toString());
    const isArrendado = arriendosList.some(a => a.equipo_id.toString() === m.id.toString() && a.estado === 'Activo');
    const isLibre = !isEnUso && !isReservado && !isArrendado;

    let matchesEstado = true;
    if (selectedEstadoFilter === 'en_uso') matchesEstado = isEnUso;
    else if (selectedEstadoFilter === 'reservado') matchesEstado = isReservado;
    else if (selectedEstadoFilter === 'libre') matchesEstado = isLibre;
    else if (selectedEstadoFilter === 'arrendado') matchesEstado = isArrendado;

    return matchesSearch && matchesObra && matchesTipo && matchesEstado;
  });


  if (permissionsLoading) return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Cargando permisos…</div>;
  if (!canView) return <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center text-sm font-bold text-amber-900">Tu perfil no tiene permiso para ver Maquinaria y Equipos.</div>;
  const filteredStatsEquipment = statsEquipmentFilter ? maquinaria.filter(m => String(m.id) === statsEquipmentFilter) : maquinaria;
  const filteredEquipmentIds = new Set(filteredStatsEquipment.map(m => String(m.id)));
  const statsUso = usoList.filter(log => filteredEquipmentIds.has(String(log.equipo_id)));
  const statsFallas = fallasList.filter(log => filteredEquipmentIds.has(String(log.equipo_id)));
  const statsMantenciones = mantencionesList.filter(log => filteredEquipmentIds.has(String(log.equipo_id)));
  const totalHours = statsUso.reduce((sum, log) => sum + (Number(log.horas_trabajadas) || Math.max(0, (Number(log.horometro_final) || 0) - (Number(log.horometro_inicial) || 0))), 0);
  const totalFuel = statsUso.reduce((sum, log) => sum + (Number(log.combustible_cargado) || 0), 0);
  const downtimeHours = statsFallas.reduce((sum, item) => sum + (Number(item.horas_fuera_servicio) || 0), 0);
  const failureRate = totalHours > 0 ? (statsFallas.length / totalHours) * 1000 : 0;
  const mtbf = statsFallas.length > 0 ? totalHours / statsFallas.length : totalHours;
  const maintenanceCost = statsMantenciones.reduce((sum, item) => sum + (Number(item.costo) || 0), 0);
  const distinctUsageDays = new Set(statsUso.map(log => `${log.equipo_id}-${log.fecha || String(log.created_at || '').slice(0, 10)}`)).size;
  const availableHours = totalHours + downtimeHours;
  const operationalAvailability = availableHours > 0 ? (totalHours / availableHours) * 100 : 100;
  const utilizationCapacity = Math.max(1, distinctUsageDays * 8);
  const utilizationRate = Math.min(100, (totalHours / utilizationCapacity) * 100);
  const operatingCost = filteredStatsEquipment.reduce((sum, equipment) => {
    const equipmentLogs = statsUso.filter(log => String(log.equipo_id) === String(equipment.id));
    if(isUfTariff(equipment)||equipmentLogs.some(log=>log.tarifa_uf)) {
      const latest=new Map();
      for(const log of [...equipmentLogs].sort((a,b)=>String(a.cargo_decidido_at||a.created_at).localeCompare(String(b.cargo_decidido_at||b.created_at))))latest.set(log.fecha,log);
      const values=new Map(ufValues.map(r=>[r.fecha,r]));
      return sum+[...latest.values()].reduce((total,log)=>total+(Number(log.tarifa_diaria_aplicada??ufCost(log.tarifa_uf,log.fecha,values,log.tarifa_uf?.horas))||0),0);
    }
    const hours = equipmentLogs.reduce((acc, log) => acc + (Number(log.horas_trabajadas) || Math.max(0, Number(log.horometro_final) - Number(log.horometro_inicial))), 0);
    const days = new Set(equipmentLogs.map(log => log.fecha || String(log.created_at || '').slice(0, 10))).size;
    const rate = Number(equipment.costo_interno) || 0;
    if (equipment.unidad_costo_interno === '$/hr') return sum + rate * hours;
    if (equipment.unidad_costo_interno === '$/mes') return sum + rate * (days / 30);
    return sum + rate * days;
  }, 0);
  const totalFleetCost = operatingCost + maintenanceCost;
  const costPerHour = totalHours > 0 ? totalFleetCost / totalHours : 0;
  const readingAnomalies = filteredStatsEquipment.flatMap(equipment => {
    const isMileage = (equipment.planes_mantencion || []).some(plan => plan.unidad === 'kilometros');
    const logs = statsUso.filter(log => String(log.equipo_id) === String(equipment.id)).sort((a, b) => `${a.fecha || ''}${a.created_at || ''}`.localeCompare(`${b.fecha || ''}${b.created_at || ''}`));
    return logs.flatMap((log, index) => {
      const initial = Number(log.horometro_inicial) || 0;
      const final = Number(log.horometro_final) || 0;
      const delta = final - initial;
      const previousFinal = index > 0 ? Number(logs[index - 1].horometro_final) : null;
      const reasons = [];
      if (final < initial) reasons.push('Lectura final inferior a la inicial');
      if (previousFinal !== null && Math.abs(initial - previousFinal) > 0.1) reasons.push(`Discontinuidad respecto de ${previousFinal.toLocaleString('es-CL')}`);
      if ((!isMileage && delta > 24) || (isMileage && delta > 1000)) reasons.push(`Variación diaria inusual: ${delta.toLocaleString('es-CL')} ${isMileage ? 'km' : 'h'}`);
      if ((Number(log.combustible_cargado) || 0) > 0 && delta === 0) reasons.push('Combustible informado sin uso registrado');
      return reasons.length ? [{ equipment, log, reasons }] : [];
    });
  });
  const maintenanceForecast = filteredStatsEquipment.flatMap(equipment => (equipment.planes_mantencion || []).map(plan => {
    const interval = Number(plan.intervalo) || 0;
    const currentReading = Number(equipment.horometro_inicial) || 0;
    const lastExecuted = statsMantenciones.find(item => String(item.equipo_id) === String(equipment.id) && (!plan.nombre || String(item.descripcion || '').toLowerCase().includes(String(plan.nombre).toLowerCase())));
    if (plan.unidad === 'dias') {
      const origin = new Date(lastExecuted?.fecha || plan.ultima_fecha || equipment.created_at || Date.now());
      const due = new Date(origin); due.setDate(due.getDate() + interval);
      const remaining = Math.ceil((due - new Date()) / 86400000);
      return { equipment, plan, dueLabel: due.toLocaleDateString('es-CL'), remaining, status: remaining < 0 ? 'Vencida' : remaining <= 15 ? 'Próxima' : 'Programada' };
    }
    const baseReading = Number(lastExecuted?.horometro ?? plan.ultima_lectura ?? 0);
    const dueReading = baseReading + interval;
    const remaining = dueReading - currentReading;
    return { equipment, plan, dueLabel: `${dueReading.toLocaleString('es-CL')} ${plan.unidad === 'kilometros' ? 'km' : plan.unidad}`, remaining, status: remaining <= 0 ? 'Vencida' : remaining <= interval * 0.15 ? 'Próxima' : 'Programada' };
  })).sort((a, b) => a.remaining - b.remaining);
  const urgentMaintenance = maintenanceForecast.filter(item => item.status !== 'Programada');
  const usageByEquipment = filteredStatsEquipment.map((equipment, index) => ({
    equipment,
    color: colorForEquipment(equipment, index),
    hours: statsUso.filter(log => String(log.equipo_id) === String(equipment.id)).reduce((sum, log) => sum + (Number(log.horas_trabajadas) || Math.max(0, (Number(log.horometro_final) || 0) - (Number(log.horometro_inicial) || 0))), 0),
    failures: statsFallas.filter(log => String(log.equipo_id) === String(equipment.id)).length
  })).sort((a, b) => b.hours - a.hours);
  const maxUsageHours = Math.max(1, ...usageByEquipment.map(item => item.hours));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-4 sm:p-6 font-sans">
      {machineryCharge.dialog}
      {reportDateConfirmation.dialog}
      
      {/* 1. Encabezado Oficial Estándar Obraxis */}
      <ModuleHeader className="mb-6" title={MACHINERY_SECTION_TITLES[activeSection]||"Gestión de Maquinaria y Equipos"} subtitle={activeSection?"Gestión de Maquinaria y Equipos":"Inventario, asignaciones en faena, horómetros, reservas de obras futuras y arriendos a terceros."} Icon={Truck} onBack={() => { if (activeSection !== '') { setActiveSection(''); setSuccessMsg(''); setErrorMsg(''); } else { onBack(); } }} />

      {activeSection === 'enex' && <EnexFuel key={user.empresa} user={user} />}
      {activeSection === 'detenciones' && canSeeStoppages && <RentalStoppages key={user.empresa} company={user.empresa} userName={user?.nombre || user?.usuario || ''} equipment={maquinaria} canEdit={canNegotiateStoppages} />}
      {/* Alertas Globales */}
      <CornerNotice success={successMsg} error={errorMsg} onDismissSuccess={() => setSuccessMsg('')} onDismissError={() => setErrorMsg('')} />

      {/* 2. MENÚ PRINCIPAL DE SUBMÓDULOS DE MAQUINARIA (5 TARJETAS) */}
      {activeSection === '' && (
        <>
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">
            SUBMÓDULOS DE MAQUINARIA Y EQUIPOS
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-in fade-in duration-200">
            
            {/* Tarjeta 1: Maquinarias y Equipos */}
            <div 
              onClick={() => allowed('inventario','ver') && setActiveSection('inventario')} aria-disabled={!allowed('inventario','ver')}
              className="group bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-primary hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[190px]"
            >
              <div className="flex items-start justify-between">
                <div className="p-3.5 bg-primary/10 text-primary rounded-2xl group-hover:bg-primary group-hover:text-white transition-all duration-300">
                  <Truck className="w-5 h-5" />
                </div>
                <span className="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary uppercase">{maquinaria.length} Flota</span>
              </div>
              <div className="space-y-1 mt-3">
                <h3 className="font-extrabold text-slate-850 text-xs uppercase tracking-wider group-hover:text-primary transition">
                  Maquinarias y Equipos
                </h3>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Catálogo e inventario de flota propia y arrendada con fichas técnicas.
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-extrabold text-primary group-hover:text-primary-hover">
                <span>Ver Inventario</span>
                <ChevronRight className="w-3.5 h-3.5 text-primary group-hover:translate-x-1 transition-transform shrink-0" />
              </div>
            </div>

            <div onClick={() => allowed('estadisticas','ver') && setActiveSection('estadisticas')} aria-disabled={!allowed('estadisticas','ver')} className="group bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-cyan-600 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[190px]">
              <div className="flex items-start justify-between"><div className="p-3.5 bg-cyan-50 text-cyan-700 rounded-2xl group-hover:bg-cyan-700 group-hover:text-white transition"><BarChart3 className="w-5 h-5" /></div><span className="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 uppercase">{fallasList.length} fallas</span></div>
              <div className="space-y-1 mt-3"><h3 className="font-extrabold text-slate-850 text-xs uppercase tracking-wider group-hover:text-cyan-700">Estadísticas y confiabilidad</h3><p className="text-[11px] text-slate-500 leading-snug">Utilización, consumo, mantenciones, fallas, detenciones y desempeño por equipo.</p></div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-extrabold text-cyan-700"><span>Analizar Flota</span><ChevronRight className="w-3.5 h-3.5" /></div>
            </div>

            {/* Tarjeta 2: Asignación de Equipos */}
            <div 
              onClick={() => allowed('asignaciones','ver') && setActiveSection('asignaciones')} aria-disabled={!allowed('asignaciones','ver')}
              className="group bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-blue-600 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[190px]"
            >
              <div className="flex items-start justify-between">
                <div className="p-3.5 bg-blue-50 text-blue-600 rounded-2xl group-hover:bg-blue-600 group-hover:text-white transition-all duration-300">
                  <Building2 className="w-5 h-5" />
                </div>
                <span className="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full bg-blue-100 text-primary uppercase">Faenas</span>
              </div>
              <div className="space-y-1 mt-3">
                <h3 className="font-extrabold text-slate-850 text-xs uppercase tracking-wider group-hover:text-blue-600 transition">
                  Asignación de Equipos
                </h3>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Asignación directa y traslados a obras con fecha hasta estimada.
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-extrabold text-blue-600 group-hover:text-blue-700">
                <span>Gestionar Asignación</span>
                <ChevronRight className="w-3.5 h-3.5 text-blue-600 group-hover:translate-x-1 transition-transform shrink-0" />
              </div>
            </div>

            {/* Tarjeta 3: Uso de Equipos */}
            <div 
              onClick={() => allowed('uso','ver') && setActiveSection('uso')} aria-disabled={!allowed('uso','ver')}
              className="group bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-emerald-600 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[190px]"
            >
              <div className="flex items-start justify-between">
                <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-2xl group-hover:bg-emerald-600 group-hover:text-white transition-all duration-300">
                  <Gauge className="w-5 h-5" />
                </div>
                <span className="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 uppercase">{usoList.length} Registros</span>
              </div>
              <div className="space-y-1 mt-3">
                <h3 className="font-extrabold text-slate-850 text-xs uppercase tracking-wider group-hover:text-emerald-600 transition">
                  Uso de Equipos
                </h3>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Horómetros diarios, horas trabajadas y consumo de combustible.
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-extrabold text-emerald-600 group-hover:text-emerald-700">
                <span>Registrar Horómetro</span>
                <ChevronRight className="w-3.5 h-3.5 text-emerald-600 group-hover:translate-x-1 transition-transform shrink-0" />
              </div>
            </div>

            {/* Tarjeta 4: Reserva y Disponibilidad */}
            <div 
              onClick={() => allowed('reservas','ver') && setActiveSection('reservas')} aria-disabled={!allowed('reservas','ver')}
              className="group bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-primary hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[190px]"
            >
              <div className="flex items-start justify-between">
                <div className="p-3.5 bg-primary/5 text-primary rounded-2xl group-hover:bg-primary-hover group-hover:text-white transition-all duration-300">
                  <CalendarDays className="w-5 h-5" />
                </div>
                <span className="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary uppercase">{reservasList.length} Reservas</span>
              </div>
              <div className="space-y-1 mt-3">
                <h3 className="font-extrabold text-slate-850 text-xs uppercase tracking-wider group-hover:text-primary transition">
                  Reserva y Disponibilidad
                </h3>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Agenda de obras futuras, edición de reservas y tabla consolidada de flota.
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-extrabold text-primary group-hover:text-primary">
                <span>Agenda Futura</span>
                <ChevronRight className="w-3.5 h-3.5 text-primary group-hover:translate-x-1 transition-transform shrink-0" />
              </div>
            </div>

            {/* Tarjeta 5: Arriendos a Terceros */}
            <div 
              onClick={() => allowed('arriendos','ver') && setActiveSection('arriendos')} aria-disabled={!allowed('arriendos','ver')}
              className="group bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-amber-600 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[190px]"
            >
              <div className="flex items-start justify-between">
                <div className="p-3.5 bg-amber-50 text-amber-600 rounded-2xl group-hover:bg-amber-600 group-hover:text-white transition-all duration-300">
                  <Handshake className="w-5 h-5" />
                </div>
                <span className="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 uppercase">{arriendosList.length} Contratos</span>
              </div>
              <div className="space-y-1 mt-3">
                <h3 className="font-extrabold text-slate-850 text-xs uppercase tracking-wider group-hover:text-amber-600 transition">
                  Arriendos a Terceros
                </h3>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Gestión de equipos prestados o arrendados a otras empresas y subcontratos.
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-extrabold text-amber-600 group-hover:text-amber-700">
                <span>Ver Arriendos</span>
                <ChevronRight className="w-3.5 h-3.5 text-amber-600 group-hover:translate-x-1 transition-transform shrink-0" />
              </div>
            </div>
            <button type="button" onClick={() => canSeeWorkCharge && setActiveSection('cargos')} aria-disabled={!canSeeWorkCharge} className="group text-left bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-emerald-600 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-emerald-600 transition-all duration-300 flex flex-col justify-between min-h-[190px]">
              <div className="flex items-start justify-between"><div className="p-3.5 bg-emerald-50 text-emerald-700 rounded-2xl group-hover:bg-emerald-700 group-hover:text-white transition"><DollarSign className="w-5 h-5" /></div><span className="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 uppercase">Equipos propios</span></div>
              <div className="space-y-1 mt-3"><h3 className="font-extrabold text-slate-850 text-xs uppercase tracking-wider group-hover:text-emerald-700">Cargo a obra</h3><p className="text-[11px] text-slate-500 leading-snug">Tarifario mensual de equipos propios por obra: emitir, revisar, editar y descargar los cargos.</p></div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-extrabold text-emerald-700"><span>Ver Cargos</span><ChevronRight className="w-3.5 h-3.5" /></div>
            </button>
            <button type="button" onClick={() => canSeeStoppages && setActiveSection('detenciones')} aria-disabled={!canSeeStoppages} className="group text-left bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-rose-600 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-rose-600 transition-all duration-300 flex flex-col justify-between min-h-[190px]">
              <div className="flex items-start justify-between"><div className="p-3.5 bg-rose-50 text-rose-700 rounded-2xl group-hover:bg-rose-700 group-hover:text-white transition"><AlertTriangle className="w-5 h-5" /></div><span className="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 uppercase">{maquinaria.filter(m => m.tipo_activo === 'Arrendado').length} arrendados</span></div>
              <div className="space-y-1 mt-3"><h3 className="font-extrabold text-slate-850 text-xs uppercase tracking-wider group-hover:text-rose-700">Detenciones de arrendados</h3><p className="text-[11px] text-slate-500 leading-snug">Horas detenidas por falla o mantención de equipos arrendados, para negociar descuentos con el proveedor.</p></div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-extrabold text-rose-700"><span>Ver Detenciones</span><ChevronRight className="w-3.5 h-3.5" /></div>
            </button>
            {permissions['maquinaria.enex.ver'] === true && <button type="button" onClick={() => setActiveSection('enex')} className="group text-left bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-primary hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-primary transition-all duration-300 flex flex-col justify-between min-h-[190px]">
              <div className="flex items-start justify-between"><div className="p-3.5 bg-primary/5 text-primary rounded-2xl group-hover:bg-primary group-hover:text-white transition"><Fuel className="w-5 h-5" /></div><span className="text-[9px] font-extrabold px-2.5 py-0.5 rounded-full bg-primary/5 text-primary uppercase">Enex</span></div>
              <div className="space-y-1 mt-3"><h3 className="font-extrabold text-slate-850 text-xs uppercase tracking-wider group-hover:text-primary">Combustible Enex</h3><p className="text-[11px] text-slate-500 leading-snug">Cargas, consumo y asignaciones a obras o centros de gestión.</p></div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-extrabold text-primary"><span>Gestionar combustible</span><ChevronRight className="w-3.5 h-3.5" /></div>
            </button>}

          </div>
        </>
      )}

      {/* 3. SUBMÓDULO 1: INVENTARIO DE MAQUINARIAS Y EQUIPOS */}
      {bulkImportOpen && canCreate && <EquipmentBulkImport company={user.empresa} categories={categories} onClose={() => setBulkImportOpen(false)} onImported={fetchData} />}
      {categoriesOpen && canConfigure && <EquipmentCategories company={user.empresa} categories={categories} equipment={maquinaria} onClose={()=>setCategoriesOpen(false)} onChanged={async()=>{if(!await fetchData())throw new Error('El cambio se guardó, pero no se pudo recargar el inventario. Actualiza la pantalla.');}}/>}
{activeSection === 'inventario' && allowed('inventario','ver')&&<div className="flex flex-wrap gap-2" aria-label="Vistas del inventario"><button type="button" aria-pressed={inventoryView==='list'} onClick={()=>setInventoryView('list')} className={`rounded-xl border px-4 py-3 text-xs font-bold ${inventoryView==='list'?'bg-primary text-white':'bg-white'}`}>Listado de equipos</button><button type="button" aria-pressed={inventoryView==='groups'} onClick={()=>setInventoryView('groups')} className={`rounded-xl border px-4 py-3 text-xs font-bold ${inventoryView==='groups'?'bg-primary text-white':'bg-white'}`}>Grupos de equipos</button><button type="button" aria-pressed={inventoryView==='requirements'} onClick={()=>setInventoryView('requirements')} className={`rounded-xl border px-4 py-3 text-xs font-bold ${inventoryView==='requirements'?'bg-primary text-white':'bg-white'}`}>Reporte y checklist obligatorios</button><button type="button" onClick={()=>setInventoryView('operators')} className="rounded-xl border px-4 py-3 text-xs font-bold">Operadores</button></div>}
      {activeSection === 'inventario' && allowed('inventario','ver')&&inventoryView==='requirements'&&<EquipmentRequirements key={user.empresa} company={user.empresa} equipment={maquinaria} canEdit={canEdit} onSaved={fetchData}/>}
      {activeSection==='inventario'&&inventoryView==='operators'&&<MachineryOperators company={user.empresa}/>}
      {activeSection === 'inventario' && allowed('inventario','ver')&&inventoryView==='groups'&&<EquipmentGroups key={user.empresa} company={user.empresa} equipment={maquinaria} works={obras} reservations={reservasList} rentals={arriendosList} canEdit={canEdit} onSaved={fetchData} onView={setViewingEquip}/>}
      {activeSection === 'inventario' && allowed('inventario','ver')&&inventoryView==='list' && <EquipmentInventory equipment={maquinaria} categories={categories} works={obras} bookings={reservasList} rentals={arriendosList} loading={loading}
        canCreate={canCreate} canEdit={canEdit} canDelete={canDelete} canConfigure={canConfigure}
        onCreate={handleOpenAddModal} onImport={()=>setBulkImportOpen(true)} onCategories={()=>setCategoriesOpen(true)}
        onView={setViewingEquip} onEdit={handleOpenEditModal} onDelete={handleDeleteEquip}/>}

      {/* 4. SUBMÓDULO 2: ASIGNACIÓN DE EQUIPOS CON FECHA HASTA ESTIMADA */}
      {activeSection === 'asignaciones' && allowed('asignaciones','ver') && (
        <EquipmentAssignments equipment={maquinaria} works={obras} reservations={reservasList} rentals={arriendosList} company={user.empresa} canEdit={allowed('asignaciones','editar')} onSaved={fetchData} />
      )}

      {/* CARGO A OBRA: sección propia, al mismo nivel que Asignación de equipos */}
      {activeSection === 'cargos' && canSeeWorkCharge && (
        <EquipmentWorkCharge company={user.empresa} works={obras} equipment={maquinaria} onClose={() => setActiveSection('')} />
      )}

      {/* 5. SUBMÓDULO 3: USO DE EQUIPOS */}
      {activeSection === 'uso' && allowed('uso','ver') && (
        <MachineryUsageRegister
          company={user.empresa}
          equipment={maquinaria}
          reports={usoList}
          companyBranding={companyBranding}
          canReadChecklists={!permissionsLoading && can(user,permissions,'formularios.formularios.ver')}
          canDownloadChecklists={!permissionsLoading && can(user,permissions,'formularios.formularios.descargar')}
          canCreateReport={allowed('uso','crear')}
          onCreateReport={() => {
            if (!allowed('uso','crear')) return;
            setUsoForm({
              equipo_id: maquinaria[0] ? maquinaria[0].id.toString() : '',
              equipo_patente: maquinaria[0] ? maquinaria[0].patente : '',
              obra_nombre: '',
              fecha: '',
              horometro_inicial: maquinaria[0] ? (maquinaria[0].horometro_inicial || 0).toString() : '0',
              horometro_final: '',
              combustible_cargado: '0',
              operador: '', operador_id: '',
              observaciones: ''
            });
            setUsoModalOpen(true);
          }}
          renderReportActions={log => <div className="flex items-center gap-2"><MachineryDownload companyBranding={companyBranding} company={user.empresa} equipmentId={log.equipo_id} reportId={log.id} allowed={!permissionsLoading && can(user, permissions, 'maquinaria.uso.descargar')} /><MachineryReportDelete permissions={permissions} permissionsLoading={permissionsLoading} user={user} report={log} onDeleted={id => setUsoList(current => current.filter(item => String(item.id) !== String(id)))} /></div>}
        />
      )}

      {activeSection === 'estadisticas' && allowed('estadisticas','ver') && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div><h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">Estadísticas y confiabilidad de flota</h3><p className="text-xs text-slate-500">Indicadores de uso, consumo, mantenibilidad y disponibilidad operacional.</p></div>
              <div className="flex flex-wrap gap-2">
                <select value={statsEquipmentFilter} onChange={e => setStatsEquipmentFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"><option value="">Toda la flota</option>{maquinaria.map(m => <option key={m.id} value={m.id}>{m.tipo} · {m.patente}</option>)}</select>
                <button disabled={!allowed('fallas','crear')} onClick={() => { setFallaForm({ equipo_id: statsEquipmentFilter || (maquinaria[0]?.id ?? ''), fecha: '', severidad: 'Media', detuvo_equipo: true, horas_fuera_servicio: '', descripcion: '', causa: '', solucion: '', responsable: user?.nombre || '' }); setFallaModalOpen(true); }} className="rounded-xl bg-rose-700 px-4 py-2 text-xs font-black text-white flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> Reportar falla</button>
                <button disabled={!allowed('mantenimiento','crear')} onClick={() => { setMantencionForm({ equipo_id: statsEquipmentFilter || (maquinaria[0]?.id ?? ''), fecha: '', tipo: 'Preventiva', horometro: '', descripcion: '', costo: '', proveedor: '', responsable: user?.nombre || '' }); setMantencionModalOpen(true); }} className="rounded-xl bg-primary px-4 py-2 text-xs font-black text-white flex items-center gap-1.5"><Wrench className="w-4 h-4" /> Registrar mantención</button>
              </div>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
              {[['Horas de uso', `${totalHours.toLocaleString('es-CL')} h`, Gauge, 'text-emerald-700 bg-emerald-50'], ['Utilización', `${utilizationRate.toFixed(1)}%`, BarChart3, 'text-blue-700 bg-blue-50'], ['Disponibilidad', `${operationalAvailability.toFixed(1)}%`, Activity, 'text-cyan-700 bg-cyan-50'], ['Consumo', `${totalFuel.toLocaleString('es-CL')} L`, Fuel, 'text-amber-700 bg-amber-50'], ['Índice de fallas', `${failureRate.toFixed(2)} / 1.000 h`, AlertTriangle, 'text-rose-700 bg-rose-50'], ['MTBF', `${mtbf.toFixed(1)} h`, Activity, 'text-cyan-700 bg-cyan-50'], ['Costo por hora', `$${Math.round(costPerHour).toLocaleString('es-CL')}`, DollarSign, 'text-primary bg-primary/5'], ['Horas detenidas', `${downtimeHours.toLocaleString('es-CL')} h`, Clock, 'text-primary bg-primary/5']].map(([label,value,Icon,style]) => <div key={label} className="rounded-2xl border border-slate-200 p-4"><div className={`inline-flex p-2 rounded-xl ${style}`}><Icon className="w-4 h-4" /></div><p className="mt-3 text-[10px] font-black uppercase text-slate-500">{label}</p><p className="text-lg font-black text-slate-900">{value}</p></div>)}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {statsUso.some(log=>log.tarifa_uf&&log.tarifa_diaria_aplicada==null&&!ufValues.some(q=>q.fecha===log.fecha))&&<p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 xl:col-span-2">Costo parcial: hay reportes en UF pendientes de la cotización exacta de su fecha. No se han incluido en los totales.</p>}
            <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-start justify-between gap-3"><div><h4 className="text-xs font-black uppercase text-slate-900">Plan preventivo</h4><p className="mt-1 text-[10px] text-slate-500">Próximas mantenciones calculadas desde el plan y la última lectura disponible.</p></div><span className={`rounded-lg px-2 py-1 text-[10px] font-black ${urgentMaintenance.length ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'}`}>{urgentMaintenance.length} requieren atención</span></div><div className="mt-4 space-y-2">{maintenanceForecast.length ? maintenanceForecast.slice(0, 10).map((item, index) => <div key={`${item.equipment.id}-${item.plan.id || index}`} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3"><div><p className="text-xs font-bold text-slate-800">{item.equipment.patente} · {item.plan.nombre}</p><p className="mt-0.5 text-[10px] text-slate-500">Próxima referencia: {item.dueLabel}</p></div><span className={`rounded-lg px-2 py-1 text-[10px] font-black ${item.status === 'Vencida' ? 'bg-rose-100 text-rose-800' : item.status === 'Próxima' ? 'bg-amber-100 text-amber-900' : 'bg-blue-50 text-blue-700'}`}>{item.status}</span></div>) : <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">No hay planes de mantención configurados para este alcance.</p>}</div></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-start justify-between gap-3"><div><h4 className="text-xs font-black uppercase text-slate-900">Control de lecturas</h4><p className="mt-1 text-[10px] text-slate-500">Discontinuidades y variaciones atípicas detectadas en los registros.</p></div><span className={`rounded-lg px-2 py-1 text-[10px] font-black ${readingAnomalies.length ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}`}>{readingAnomalies.length} alertas</span></div><div className="mt-4 space-y-2">{readingAnomalies.length ? readingAnomalies.slice(0, 10).map((item, index) => <div key={`${item.equipment.id}-${item.log.id || index}`} className="rounded-xl border border-rose-100 bg-rose-50/60 p-3"><p className="text-xs font-bold text-slate-800">{item.equipment.patente} · {item.log.fecha || 'Sin fecha'}</p>{item.reasons.map(reason => <p key={reason} className="mt-1 text-[10px] text-rose-800">• {reason}</p>)}</div>) : <p className="rounded-xl bg-emerald-50 p-4 text-center text-xs font-semibold text-emerald-800">Las lecturas del alcance mantienen continuidad.</p>}</div></div>
          </div>

          <div className="rounded-2xl border border-primary/20 bg-primary/3 p-5"><h4 className="text-xs font-black uppercase text-primary">Lectura económica de la flota</h4><div className="mt-3 grid gap-3 sm:grid-cols-3"><div className="rounded-2xl bg-white p-4"><p className="text-[10px] font-black uppercase text-slate-500">Costo operacional imputable</p><p className="mt-1 text-lg font-black text-slate-900">${Math.round(operatingCost).toLocaleString('es-CL')}</p></div><div className="rounded-2xl bg-white p-4"><p className="text-[10px] font-black uppercase text-slate-500">Mantenciones ejecutadas</p><p className="mt-1 text-lg font-black text-slate-900">${Math.round(maintenanceCost).toLocaleString('es-CL')}</p></div><div className="rounded-2xl bg-white p-4"><p className="text-[10px] font-black uppercase text-slate-500">Costo total / hora</p><p className="mt-1 text-lg font-black text-primary">${Math.round(costPerHour).toLocaleString('es-CL')}</p></div></div><p className="mt-3 text-[10px] text-primary">El costo operacional utiliza la tarifa interna configurada por equipo y los días u horas efectivamente registrados. No incluye combustible mientras no exista un precio unitario validado.</p></div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <div className="bg-white p-5 rounded-2xl border border-slate-200"><h4 className="text-xs font-black uppercase text-slate-900">Uso acumulado por equipo</h4><p className="text-[10px] text-slate-500 mb-4">Horas registradas en terreno.</p><div className="space-y-3 max-h-[390px] overflow-y-auto">{usageByEquipment.map(item => <div key={item.equipment.id}><div className="flex justify-between text-[10px] font-bold mb-1"><span>{item.equipment.tipo} · {item.equipment.patente}</span><span>{item.hours.toLocaleString('es-CL')} h</span></div><div className="h-3 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${Math.max(item.hours > 0 ? 3 : 0, (item.hours / maxUsageHours) * 100)}%`, backgroundColor: item.color }} /></div></div>)}</div></div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200"><h4 className="text-xs font-black uppercase text-slate-900">Confiabilidad por equipo</h4><p className="text-[10px] text-slate-500 mb-4">Cantidad de fallas registradas y horas de operación.</p><div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr className="text-left uppercase text-[9px] text-slate-500 border-b"><th className="py-2">Equipo</th><th>Uso</th><th>Fallas</th><th>Índice / 1.000 h</th></tr></thead><tbody>{usageByEquipment.map(item => <tr key={item.equipment.id} className="border-b border-slate-100"><td className="py-3 font-bold">{item.equipment.patente}</td><td>{item.hours.toFixed(1)} h</td><td className={item.failures ? 'font-black text-rose-700' : 'text-emerald-700'}>{item.failures}</td><td>{item.hours ? ((item.failures / item.hours) * 1000).toFixed(2) : '—'}</td></tr>)}</tbody></table></div></div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <div className="bg-white p-5 rounded-2xl border border-slate-200"><h4 className="text-xs font-black uppercase text-slate-900 mb-3">Historial de mantenciones</h4>{statsMantenciones.length === 0 ? <p className="text-xs text-slate-400 py-6">Aún no existen mantenciones ejecutadas.</p> : <div className="space-y-2">{statsMantenciones.map(item => <div key={item.id} className="rounded-xl bg-slate-50 border border-slate-200 p-3"><div className="flex justify-between"><b className="text-xs">{item.equipo_tipo} · {item.equipo_patente}</b><span className="text-[10px] font-bold text-primary">{item.tipo}</span></div><p className="text-[11px] text-slate-600 mt-1">{item.fecha} · {item.descripcion}</p><p className="text-[10px] text-slate-400">{item.horometro ? `${item.horometro} h · ` : ''}{item.proveedor || item.responsable || 'Sin responsable informado'}</p></div>)}</div>}</div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200"><h4 className="text-xs font-black uppercase text-slate-900 mb-3">Historial de fallas</h4>{statsFallas.length === 0 ? <p className="text-xs text-slate-400 py-6">No hay fallas registradas en el alcance.</p> : <div className="space-y-2">{statsFallas.map(item => <div key={item.id} className="rounded-xl bg-rose-50/60 border border-rose-200 p-3"><div className="flex justify-between"><b className="text-xs">{item.equipo_tipo} · {item.equipo_patente}</b><span className="text-[10px] font-black text-rose-700">{item.severidad}</span></div><p className="text-[11px] text-slate-700 mt-1">{item.fecha} · {item.descripcion}</p><p className="text-[10px] text-slate-500">{item.horas_fuera_servicio || 0} h fuera de servicio · {item.detuvo_equipo ? 'Con detención' : 'Sin detención'}</p>{item.causa && <p className="text-[10px] text-slate-500 mt-1">Causa: {item.causa}</p>}</div>)}</div>}</div>
          </div>
        </div>
      )}

      {/* 6. SUBMÓDULO 4: RESERVA Y DISPONIBILIDAD (TABLA Y MATRIZ ESCALABLE PARA GRANDES VOLÚMENES) */}
      {activeSection === 'reservas' && allowed('reservas','ver') && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in duration-200 space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-850 uppercase tracking-wider">Agenda de Reservas y Disponibilidad de Flota</h3>
              <p className="text-xs text-slate-500">Control de disponibilidad operacional para grandes flotas de equipos.</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="bg-slate-100 p-1 rounded-xl flex text-xs font-bold border border-slate-200">
                <button
                  onClick={() => setReservaViewMode('calendario')}
                  className={`px-3 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1 ${reservaViewMode === 'calendario' ? 'bg-white text-primary shadow-2xs font-extrabold' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  <span>Calendario</span>
                </button>
                <button
                  onClick={() => setReservaViewMode('tabla')}
                  className={`px-3 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1 ${reservaViewMode === 'tabla' ? 'bg-white text-primary shadow-2xs font-extrabold' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>Tabla Consolidada</span>
                </button>
                <button
                  onClick={() => setReservaViewMode('matriz')}
                  className={`px-3 py-1.5 rounded-xl transition cursor-pointer flex items-center gap-1 ${reservaViewMode === 'matriz' ? 'bg-white text-primary shadow-2xs font-extrabold' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  <Grid className="w-3.5 h-3.5" />
                  <span>Matriz de Estados</span>
                </button>
              </div>

              <button disabled={!allowed('reservas','crear')}
                onClick={() => {
    if (!allowed('reservas','crear')) return;
                  setEditingReserva(null);
                  setReservaForm({
                    equipo_id: maquinaria[0] ? maquinaria[0].id.toString() : '',
                    obra_destino_custom: '',
                    fecha_inicio: new Date().toISOString().split('T')[0],
                    fecha_fin: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
                    solicitante: user?.nombre || user?.usuario || 'Administrador Obraxis',
                    proposito: ''
                  });
                  setReservaModalOpen(true);
                }}
                className="bg-primary hover:bg-primary-hover text-white text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Calendar className="w-4 h-4" />
                <span>Nueva Reserva Futura</span>
              </button>
            </div>
          </div>

          {reservaViewMode === 'calendario' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_280px] gap-4">
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50">
                    <div className="flex items-center gap-2">
                      <button onClick={() => setCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))} className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100" title="Mes anterior"><ChevronLeft className="w-4 h-4" /></button>
                      <button onClick={() => setCalendarMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))} className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-[11px] font-black">Hoy</button>
                      <button onClick={() => setCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))} className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100" title="Mes siguiente"><ChevronRight className="w-4 h-4" /></button>
                    </div>
                    <h4 className="text-sm font-black text-slate-900 capitalize">{calendarMonth.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' })}</h4>
                    <p className="text-[10px] font-semibold text-slate-500">Haz clic en inicio y término para crear una reserva</p>
                  </div>
                  <div className="grid grid-cols-7 bg-slate-100 border-b border-slate-200">
                    {['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(day => <div key={day} className="px-2 py-2 text-center text-[10px] font-black uppercase text-slate-500">{day}</div>)}
                  </div>
                  <div className="grid grid-cols-7">
                    {calendarDays.map(day => {
                      const iso = dateToISO(day);
                      const dayReservations = reservasList.filter(res => res.fecha_inicio <= iso && res.fecha_fin >= iso);
                      const inCurrentMonth = day.getMonth() === calendarMonth.getMonth();
                      const isToday = iso === dateToISO(new Date());
                      const isDraft = calendarSelectionStart && iso === calendarSelectionStart;
                      return (
                        <button type="button" key={iso} onClick={() => selectCalendarDate(day)} className={`min-h-[112px] p-1.5 border-r border-b border-slate-100 text-left align-top hover:bg-primary/5 transition ${inCurrentMonth ? 'bg-white' : 'bg-slate-50/70'} ${isDraft ? 'ring-2 ring-inset ring-primary/80' : ''}`}>
                          <span className={`inline-flex w-6 h-6 items-center justify-center rounded-full text-[10px] font-black ${isToday ? 'bg-primary text-white' : inCurrentMonth ? 'text-slate-800' : 'text-slate-400'}`}>{day.getDate()}</span>
                          <div className="space-y-1 mt-1">
                            {dayReservations.slice(0, 3).map((res, index) => {
                              const equipmentIndex = maquinaria.findIndex(m => String(m.id) === String(res.equipo_id));
                              const equipment = maquinaria[equipmentIndex];
                              const color = colorForEquipment(equipment, equipmentIndex < 0 ? index : equipmentIndex);
                              return <div key={`${res.id || res.created_at}-${iso}`} className="rounded-md px-1.5 py-1 text-[9px] leading-tight font-extrabold text-white truncate shadow-xs" style={{ backgroundColor: color }} title={`${res.equipo_tipo} ${res.equipo_patente} · ${res.obra_destino} · ${res.fecha_inicio} al ${res.fecha_fin}`}>{res.equipo_patente} · {res.obra_destino}</div>;
                            })}
                            {dayReservations.length > 3 && <span className="block text-[9px] font-bold text-slate-500 px-1">+{dayReservations.length - 3} reservas</span>}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <aside className="rounded-2xl border border-slate-200 bg-slate-50 p-4 h-fit">
                  <button type="button" onClick={() => setCalendarLegendOpen(prev => !prev)} className="w-full flex items-center justify-between text-left">
                    <span><b className="block text-xs text-slate-900 uppercase">Colores por equipo</b><span className="text-[10px] text-slate-500">Se conservan en todas sus reservas</span></span>
                    <ChevronDown className={`w-4 h-4 transition ${calendarLegendOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {calendarLegendOpen && <div className="mt-3 space-y-2 max-h-[510px] overflow-y-auto pr-1">
                    {maquinaria.map((equipment, index) => {
                      const color = colorForEquipment(equipment, index);
                      return <div key={equipment.id} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2">
                        <input type="color" disabled={!canEdit} value={color} onChange={e => handleEquipmentColorChange(equipment, e.target.value.toUpperCase())} className="w-8 h-8 rounded-lg cursor-pointer border-0 bg-transparent p-0" title="Elegir color" />
                        <div className="min-w-0"><p className="text-[10px] font-black text-slate-900 truncate">{equipment.tipo}</p><p className="text-[9px] font-semibold text-slate-500 truncate">{equipment.patente} · {equipment.marca || 'Sin modelo'}</p></div>
                      </div>;
                    })}
                  </div>}
                </aside>
              </div>
              {calendarSelectionStart && <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-2 text-xs font-bold text-primary">Inicio seleccionado: {calendarSelectionStart}. Ahora selecciona la fecha de término.</div>}
            </div>
          )}

          {/* VISTA 1: TABLA CONSOLIDADA PARA GRANDES FLOTAS */}
          {reservaViewMode === 'tabla' && (
            <div className="space-y-4">
              {/* Filtro rápido por estado */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                  <button
                    onClick={() => setSelectedEstadoFilter('')}
                    className={`px-3 py-1.5 rounded-xl transition ${selectedEstadoFilter === '' ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 border border-slate-200'}`}
                  >
                    Todos ({maquinaria.length})
                  </button>
                  <button
                    onClick={() => setSelectedEstadoFilter('en_uso')}
                    className={`px-3 py-1.5 rounded-xl transition ${selectedEstadoFilter === 'en_uso' ? 'bg-amber-600 text-white' : 'bg-white text-amber-800 border border-amber-200'}`}
                  >
                    En Uso ({maquinaria.filter(m => Boolean(m.obra_nombre && m.obra_nombre.trim() !== '')).length})
                  </button>
                  <button
                    onClick={() => setSelectedEstadoFilter('reservado')}
                    className={`px-3 py-1.5 rounded-xl transition ${selectedEstadoFilter === 'reservado' ? 'bg-blue-600 text-white' : 'bg-white text-blue-800 border border-blue-200'}`}
                  >
                    Reservados ({reservasList.length})
                  </button>
                  <button
                    onClick={() => setSelectedEstadoFilter('libre')}
                    className={`px-3 py-1.5 rounded-xl transition ${selectedEstadoFilter === 'libre' ? 'bg-emerald-600 text-white' : 'bg-white text-emerald-800 border border-emerald-200'}`}
                  >
                    Disponibles / Libres ({maquinaria.filter(m => (!m.obra_nombre || m.obra_nombre.trim() === '') && !reservasList.some(r => r.equipo_id.toString() === m.id.toString())).length})
                  </button>
                </div>

                <div className="relative w-full sm:w-64">
                  <input
                    type="text"
                    placeholder="Buscar máquina o reserva..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 text-xs font-semibold py-1.5 px-3 border border-slate-200 rounded-xl bg-white"
                  />
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                </div>
              </div>

              {/* Tabla Principal */}
              <div className="overflow-x-auto border border-slate-200 rounded-2xl shadow-xs">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-extrabold uppercase border-b border-slate-200">
                      <th className="p-3">Equipo / Patente</th>
                      <th className="p-3">Estado Actual</th>
                      <th className="p-3">Obra / Ubicación Actual</th>
                      <th className="p-3">Asignado Hasta</th>
                      <th className="p-3">Reserva Agendada (Obra Futura)</th>
                      <th className="p-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMaquinaria.map(m => {
                      const est = getEquipoEstadoDetallado(m);
                      const res = reservasList.find(r => r.equipo_id.toString() === m.id.toString());
                      return (
                        <tr key={m.id} className="hover:bg-slate-50 font-medium text-slate-800">
                          <td className="p-3 font-bold text-slate-900">
                            {m.tipo} <span className="text-slate-500 font-semibold">({m.patente})</span>
                          </td>
                          <td className="p-3">
                            <span className={`text-[9.5px] font-black px-2.5 py-0.5 rounded-full border uppercase ${est.badgeClass}`}>
                              {est.label}
                            </span>
                          </td>
                          <td className="p-3 text-slate-700 font-semibold">
                            {m.obra_nombre || 'Bodega Central / Libre'}
                          </td>
                          <td className="p-3 text-slate-600">
                            {m.fecha_hasta_estimada ? <span className="font-bold text-amber-800">{m.fecha_hasta_estimada}</span> : '-'}
                          </td>
                          <td className="p-3">
                            {res ? (
                              <div>
                                <p className="font-extrabold text-primary uppercase text-[11px]">{res.obra_destino}</p>
                                <p className="text-[10px] text-slate-500">{res.fecha_inicio} al {res.fecha_fin} ({res.solicitante})</p>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic">Sin reserva agendada</span>
                            )}
                          </td>
                          <td className="p-3 text-right space-x-1">
                            {res && (
                              <>
                                <button disabled={!allowed('reservas','editar')}
                                  onClick={() => {
                                    if (!allowed('reservas','editar')) return;
                                    setEditingReserva(res);
                                    setReservaForm({
                                      equipo_id: res.equipo_id,
                                      obra_destino_custom: res.obra_destino,
                                      fecha_inicio: res.fecha_inicio,
                                      fecha_fin: res.fecha_fin,
                                      solicitante: res.solicitante || '',
                                      proposito: res.proposito || ''
                                    });
                                    setReservaModalOpen(true);
                                  }}
                                  className="px-2 py-1 rounded-md bg-slate-200 hover:bg-slate-300 font-bold text-[10px] text-slate-700 transition"
                                  title="Editar Reserva"
                                >
                                  ✏️ Editar
                                </button>
                                <button disabled={!allowed('reservas','eliminar')}
                                  onClick={() => handleDeleteReserva(res)}
                                  className="px-2 py-1 rounded-md bg-red-100 hover:bg-red-200 font-bold text-[10px] text-red-700 transition"
                                  title="Cancelar Reserva"
                                >
                                  🗑️ Cancelar
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* VISTA 2: MATRIZ POR ESTADOS */}
          {reservaViewMode === 'matriz' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              
              {/* ESTADO 1: EN USO */}
              <div className="bg-amber-50/50 border border-amber-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-amber-200/60 pb-2">
                  <span className="text-xs font-black text-amber-900 uppercase flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-amber-700" />
                    <span>En Uso en Faena</span>
                  </span>
                  <span className="text-[10px] font-black bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full">
                    {maquinaria.filter(m => Boolean(m.obra_nombre && m.obra_nombre.trim() !== '')).length}
                  </span>
                </div>
                
                <div className="space-y-2 max-h-[350px] overflow-y-auto">
                  {maquinaria.filter(m => Boolean(m.obra_nombre && m.obra_nombre.trim() !== '')).map(m => (
                    <div key={m.id} className="bg-white p-3.5 rounded-2xl border border-amber-200/80 shadow-2xs space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-extrabold text-xs text-slate-850 uppercase">{m.tipo} ({m.patente})</span>
                        <span className="text-[9px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">EN FAENA</span>
                      </div>
                      <p className="text-[11px] text-amber-900 font-bold">Obra: {m.obra_nombre}</p>
                      {m.fecha_hasta_estimada && <p className="text-[10px] text-slate-500">Hasta: {m.fecha_hasta_estimada}</p>}
                    </div>
                  ))}
                </div>
              </div>

              {/* ESTADO 2: RESERVADO */}
              <div className="bg-blue-50/50 border border-blue-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-blue-200/60 pb-2">
                  <span className="text-xs font-black text-primary uppercase flex items-center gap-1.5">
                    <CalendarDays className="w-4 h-4 text-blue-700" />
                    <span>Reservados (Futuro)</span>
                  </span>
                  <span className="text-[10px] font-black bg-blue-200 text-primary px-2 py-0.5 rounded-full">
                    {reservasList.length}
                  </span>
                </div>

                <div className="space-y-2 max-h-[350px] overflow-y-auto">
                  {reservasList.map((res, idx) => (
                    <div key={idx} className="bg-white p-3.5 rounded-2xl border border-blue-200/80 shadow-2xs space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-extrabold text-xs text-slate-850 uppercase">{res.equipo_tipo} ({res.equipo_patente})</span>
                        <div className="space-x-1">
                          <button disabled={!allowed('reservas','editar')} onClick={() => {
                            if (!allowed('reservas','editar')) return;
                            setEditingReserva(res);
                            setReservaForm({
                              equipo_id: res.equipo_id,
                              obra_destino_custom: res.obra_destino,
                              fecha_inicio: res.fecha_inicio,
                              fecha_fin: res.fecha_fin,
                              solicitante: res.solicitante || '',
                              proposito: res.proposito || ''
                            });
                            setReservaModalOpen(true);
                          }} className="text-[10px]">✏️</button>
                          <button disabled={!allowed('reservas','eliminar')} onClick={() => handleDeleteReserva(res)} className="text-[10px]">🗑️</button>
                        </div>
                      </div>
                      <p className="text-[11px] text-primary font-bold">Obra Futura: {res.obra_destino}</p>
                      <p className="text-[10px] text-slate-500">{res.fecha_inicio} al {res.fecha_fin}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* ESTADO 3: DISPONIBLE / SIN RESERVA */}
              <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-emerald-200/60 pb-2">
                  <span className="text-xs font-black text-emerald-900 uppercase flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    <span>Disponible / Sin Reserva</span>
                  </span>
                  <span className="text-[10px] font-black bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded-full">
                    {maquinaria.filter(m => (!m.obra_nombre || m.obra_nombre.trim() === '') && !reservasList.some(r => r.equipo_id.toString() === m.id.toString())).length}
                  </span>
                </div>

                <div className="space-y-2 max-h-[350px] overflow-y-auto">
                  {maquinaria
                    .filter(m => (!m.obra_nombre || m.obra_nombre.trim() === '') && !reservasList.some(r => r.equipo_id.toString() === m.id.toString()))
                    .map(m => (
                      <div key={m.id} className="bg-white p-3.5 rounded-2xl border border-emerald-200/80 shadow-2xs space-y-1">
                        <div className="flex justify-between items-center">
                          <span className="font-extrabold text-xs text-slate-850 uppercase">{m.tipo} ({m.patente})</span>
                          <span className="text-[9px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md">LIBRE</span>
                        </div>
                        <p className="text-[10px] text-slate-500">Ubicación: Bodega Central</p>
                      </div>
                    ))}
                </div>
              </div>

            </div>
          )}
        </div>
      )}

      {/* 7. SUBMÓDULO 5: ARRIENDOS A TERCEROS */}
      {activeSection === 'arriendos' && allowed('arriendos','ver') && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm animate-in fade-in duration-200 space-y-6">
          <div className="flex justify-between items-center border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-850 uppercase tracking-wider">Gestión de Arriendos a Terceros y Subcontratos</h3>
              <p className="text-xs text-slate-500">Registro de equipos arrendados a empresas externas con cobro de tarifas y plazos.</p>
            </div>
            <button disabled={!allowed('arriendos','crear')}
              onClick={() => {
                setArriendoForm({
                  equipo_id: maquinaria[0] ? maquinaria[0].id.toString() : '',
                  empresa_arrendataria: '',
                  rut_empresa: '',
                  obra_cliente: '',
                  direccion_obra: '',
                  contacto_nombre: '',
                  contacto_telefono: '',
                  contacto_email: '',
                  tarifa_diaria: '0',
                  tarifa_monto: '150000',
                  unidad_tarifa: '$/día',
                  aplica_tarifa_minima: false,
                  unidad_tarifa_minima: 'hrs/día',
                  monto_tarifa_minima: '5',
                  fecha_inicio: new Date().toISOString().split('T')[0],
                  fecha_fin: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
                  observaciones: ''
                });
                if (!allowed('arriendos','crear')) return;
                setArriendoModalOpen(true);
              }}
              className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Handshake className="w-4 h-4" />
              <span>Nuevo Contrato de Arriendo</span>
            </button>
          </div>

          {arriendosList.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <Handshake className="w-12 h-12 mx-auto mb-2 opacity-40" />
              <p className="text-xs font-bold">No hay contratos de arriendo registrados a terceros.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {arriendosList.map((arr, idx) => (
                <div key={idx} className="p-5 rounded-2xl border border-amber-200 bg-amber-50/30 space-y-3 shadow-xs flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9.5px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 uppercase">
                        {arr.equipo_tipo} ({arr.equipo_patente})
                      </span>
                      <span className="text-[10px] font-bold text-amber-900 bg-amber-100/80 px-2 py-0.5 rounded-lg">{arr.fecha_inicio} al {arr.fecha_fin}</span>
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-slate-850 uppercase">{arr.empresa_arrendataria} {arr.rut_empresa ? `(${arr.rut_empresa})` : ''}</h4>
                      <p className="text-[11px] text-amber-900 font-bold">Obra Cliente: {arr.obra_cliente || 'N/A'}</p>
                      {arr.direccion_obra && <p className="text-[10px] text-slate-500">Dirección: {arr.direccion_obra}</p>}
                    </div>
                    <div className="pt-2 border-t border-amber-200/60 flex justify-between items-center text-[11px]">
                      <div>
                        <p className="text-slate-700 font-semibold">Responsable: <b>{arr.contacto_nombre || arr.contacto_responsable || 'S/I'}</b></p>
                        {arr.contacto_telefono && <p className="text-[10px] text-slate-500">Tel: {arr.contacto_telefono} {arr.contacto_email ? `| ${arr.contacto_email}` : ''}</p>}
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-black text-amber-800 bg-white px-2.5 py-1 rounded-xl border border-amber-300 block">
                          ${parseFloat(arr.tarifa_monto || arr.tarifa_diaria || 0).toLocaleString('es-CL')} ${arr.unidad_tarifa || '$/día'}
                        </span>
                        {arr.aplica_tarifa_minima && (
                          <span className="text-[9px] font-extrabold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-md mt-1 inline-block">
                            Mín: ${arr.monto_tarifa_minima} ${arr.unidad_tarifa_minima}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Acciones del Contrato */}
                  <div className="pt-3 border-t border-amber-200/80 flex flex-wrap gap-2 justify-end text-xs">
                    <button disabled={!allowed('arriendos','descargar')}
                      onClick={() => setQrModalArriendo(arr)}
                      className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-primary font-bold border border-blue-200 transition cursor-pointer flex items-center gap-1"
                      title="Generar e imprimir Código QR para cabina del equipo"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>📱 QR Terreno</span>
                    </button>

                    <button disabled={!allowed('uso','ver')}
                      onClick={() => setViewingBitacoraArriendo(arr)}
                      className="px-3 py-1.5 rounded-xl bg-primary/5 hover:bg-primary/10 text-primary font-bold border border-primary/20 transition cursor-pointer flex items-center gap-1"
                    >
                      <span>📋 Bitácora Uso</span>
                    </button>

                    <button disabled={!allowed('arriendos','editar')}
                      onClick={() => {
                        if (!allowed('arriendos','editar')) return;
                        setEditingArriendo(arr);
                        setArriendoForm({
                          equipo_id: arr.equipo_id,
                          empresa_arrendataria: arr.empresa_arrendataria || '',
                          rut_empresa: arr.rut_empresa || '',
                          obra_cliente: arr.obra_cliente || '',
                          direccion_obra: arr.direccion_obra || '',
                          contacto_nombre: arr.contacto_nombre || arr.contacto_responsable || '',
                          contacto_telefono: arr.contacto_telefono || '',
                          contacto_email: arr.contacto_email || '',
                          tarifa_diaria: arr.tarifa_diaria ? arr.tarifa_diaria.toString() : '0',
                          tarifa_monto: (arr.tarifa_monto || arr.tarifa_diaria || 0).toString(),
                          unidad_tarifa: arr.unidad_tarifa || '$/día',
                          aplica_tarifa_minima: Boolean(arr.aplica_tarifa_minima),
                          unidad_tarifa_minima: arr.unidad_tarifa_minima || 'hrs/día',
                          monto_tarifa_minima: (arr.monto_tarifa_minima || 5).toString(),
                          fecha_inicio: arr.fecha_inicio,
                          fecha_fin: arr.fecha_fin,
                          observaciones: arr.observaciones || ''
                        });
                        setArriendoModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 font-bold border border-slate-200 transition cursor-pointer flex items-center gap-1"
                    >
                      <span>✏️ Editar Info</span>
                    </button>

                    <button disabled={!allowed('arriendos','editar')}
                      onClick={() => {
                        setExtenderArriendo(arr);
                        setNuevaFechaFin(arr.fecha_fin || '');
                        if (!allowed('arriendos','editar')) return;
                        setExtenderModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold border border-amber-300 transition cursor-pointer flex items-center gap-1"
                    >
                      <span>📅 Extender Termino</span>
                    </button>

                    <button
                      onClick={() => {
                        setSelectedArriendoEstadoPago(arr);
                        setCorteDesde(arr.fecha_inicio || new Date().toISOString().split('T')[0]);
                        setCorteHasta(arr.fecha_fin || new Date().toISOString().split('T')[0]);
                        setEstadoPagoModalOpen(true);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold shadow-2xs transition cursor-pointer flex items-center gap-1.5"
                    >
                      <DollarSign className="w-3.5 h-3.5" />
                      <span>Estado de Pago</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      
      {/* MODAL EXTENDER CONTRATO */}
      {extenderModalOpen && extenderArriendo && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-md w-full space-y-4 shadow-xl">
            <h3 className="text-sm font-extrabold text-slate-850 uppercase tracking-wider flex items-center gap-2">
              <Calendar className="w-5 h-5 text-amber-600" />
              <span>Extender Contrato de Arriendo</span>
            </h3>

            <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-xs space-y-1">
              <p className="font-bold text-amber-950">{extenderArriendo.empresa_arrendataria} ({extenderArriendo.equipo_tipo} {extenderArriendo.equipo_patente})</p>
              <p className="text-amber-800">Fecha Término Actual: <b>{extenderArriendo.fecha_fin}</b></p>
            </div>

            <form onSubmit={handleExtenderSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Nueva Fecha de Término *</label>
                <input
                  type="date"
                  value={nuevaFechaFin}
                  onChange={(e) => setNuevaFechaFin(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setExtenderModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-100 font-bold">Cancelar</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-amber-600 text-white font-bold shadow-sm">Confirmar Extensión</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DOCUMENTO ESTADO DE PAGO / VALUACIÓN DE ARRIENDO */}
      {estadoPagoModalOpen && selectedArriendoEstadoPago && (() => {
        const arr = selectedArriendoEstadoPago;
        const fDesde = corteDesde || arr.fecha_inicio;
        const fHasta = corteHasta || arr.fecha_fin;

        // Filtrar reportes de uso reales en el periodo
        const logsContrato = usoList.filter(u => 
          u.equipo_id.toString() === arr.equipo_id.toString() &&
          u.fecha >= fDesde && u.fecha <= fHasta
        );

        // Calcular auto-calendario de días hábiles y días no laborales con uso
        const cal = calcularDiasLaborablesArriendo(fDesde, fHasta, logsContrato);
        const diasPactados = cal.diasCobrados;

        const hrsRealesTrabajadas = logsContrato.reduce((acc, curr) => acc + (parseFloat(curr.horas_trabajadas) || 0), 0);

        const tarifaMonto = parseFloat(arr.tarifa_monto || arr.tarifa_diaria || 0);
        const unidadTarifa = arr.unidad_tarifa || '$/día';
        const aplicaMinimo = Boolean(arr.aplica_tarifa_minima);
        const unidadMinimo = arr.unidad_tarifa_minima || 'hrs/día';
        const valorMinimo = parseFloat(arr.monto_tarifa_minima || 0);

        let cantidadCobro = 0;
        let unidadCobroLabel = 'Días';
        let reglaMinimoAplicada = false;

        if (unidadTarifa === '$/hr') {
          unidadCobroLabel = 'Horas';
          let minimoTotalHoras = 0;
          if (aplicaMinimo) {
            if (unidadMinimo === 'hrs/día') minimoTotalHoras = diasPactados * valorMinimo;
            else if (unidadMinimo === 'hrs/mes') minimoTotalHoras = valorMinimo;
            else minimoTotalHoras = valorMinimo;
          }

          if (aplicaMinimo && hrsRealesTrabajadas < minimoTotalHoras) {
            cantidadCobro = minimoTotalHoras;
            reglaMinimoAplicada = true;
          } else {
            cantidadCobro = hrsRealesTrabajadas > 0 ? hrsRealesTrabajadas : diasPactados * 8;
          }
        } else if (unidadTarifa === '$/mes') {
          unidadCobroLabel = 'Meses';
          cantidadCobro = Math.max(1, Math.round((diasPactados / 30) * 10) / 10);
        } else {
          unidadCobroLabel = 'Días';
          let minimoTotalDias = 0;
          if (aplicaMinimo && unidadMinimo === 'días/mes') minimoTotalDias = valorMinimo;

          if (aplicaMinimo && diasPactados < minimoTotalDias) {
            cantidadCobro = minimoTotalDias;
            reglaMinimoAplicada = true;
          } else {
            cantidadCobro = diasPactados;
          }
        }

        const subtotal = cantidadCobro * tarifaMonto;
        const iva = Math.round(subtotal * 0.19);
        const total = subtotal + iva;

        return (
          <div className="printable-modal-overlay fixed inset-0 bg-slate-900/70 flex items-center justify-center p-2 sm:p-4 z-50 animate-in fade-in overflow-y-auto font-sans">
            <div className="printable-pdf-document bg-white rounded-3xl border border-slate-200 p-6 md:p-8 max-w-3xl w-full space-y-6 shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
              
              {/* BARRA SUPERIOR DE ACCIONES (NO IMPRIMIBLE) */}
              <div className="no-print flex flex-wrap justify-between items-center gap-3 border-b border-slate-200 pb-4 bg-slate-50 p-3.5 rounded-2xl">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-slate-700">N° ESTADO DE PAGO:</span>
                  <input
                    type="number"
                    min="1"
                    value={numEstadoPago}
                    onChange={(e) => setNumEstadoPago(e.target.value)}
                    className="w-20 px-2 py-1 border border-slate-300 rounded-xl text-xs font-black text-slate-900 text-center bg-amber-50 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      notify(`📧 ESTADO DE PAGO N° ${numEstadoPago} ENVIADO: Se ha despachado la valuación por $${total.toLocaleString('es-CL')} (Periodo del ${fDesde} al ${fHasta}) al correo "${arr.contacto_email || arr.contacto_telefono || 'contacto@empresa.cl'}" para facturación.`);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-sm"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Enviar Correo</span>
                  </button>

                  <button
                    type="button"
                    disabled={!allowed('arriendos','descargar')} onClick={() => allowed('arriendos','descargar') && window.print()}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs transition cursor-pointer shadow-sm flex items-center gap-1.5 uppercase tracking-wider"
                  >
                    🖨️ Imprimir / PDF
                  </button>

                  <button onClick={() => setEstadoPagoModalOpen(false)} className="p-2 rounded-xl bg-slate-200 font-bold text-xs text-slate-700 hover:bg-slate-300 cursor-pointer">
                    ✕
                  </button>
                </div>
              </div>

              {/* ENCABEZADO CORPORATIVO OFICIAL CON MEMBRETE */}
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b-2 border-slate-900 pb-2">
                <div className="flex items-center gap-4">
                  <img src="/brand/obraxis-primary.png" alt="Obraxis Logo" className="h-9 object-contain" />
                  <div>
                    <h1 className="text-lg font-black text-slate-900 tracking-tight uppercase">OBRAXIS SPA</h1>
                    <p className="text-[10.5px] font-bold text-slate-600 uppercase">SISTEMAS Y GESTIÓN DE MAQUINARIA EN FAENA</p>
                    <p className="text-[10px] text-slate-500 font-medium">RUT: 76.123.456-7 | Las Condes, Santiago | contacto@obraxis.cl</p>
                  </div>
                </div>

                <div className="text-left sm:text-right border-l-4 sm:border-l-0 pl-3 sm:pl-0 border-amber-600">
                  <div className="bg-slate-900 text-white text-xs font-black px-4 py-1.5 rounded-lg uppercase tracking-wider inline-block">
                    ESTADO DE PAGO N° {numEstadoPago || '1'}
                  </div>
                  <p className="text-[11px] font-bold text-slate-700 mt-1.5">Fecha Emisión: <b>{new Date().toLocaleDateString('es-CL')}</b></p>
                </div>
              </div>

              {/* PERIODO LIQUIDADO EN ESTE DOCUMENTO */}
              <div className="bg-slate-100 p-2 rounded-lg border border-slate-300">
                <div className="no-print mb-2 pb-2 border-b border-slate-200">
                  <span className="text-[10.5px] font-extrabold text-amber-950 uppercase tracking-wider block mb-1">
                    🗓️ Seleccionar Periodo a Cobrar en este Estado de Pago:
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[9.5px] font-bold uppercase text-amber-900 mb-1">Fecha Desde *</label>
                      <input
                        type="date"
                        value={corteDesde}
                        onChange={(e) => setCorteDesde(e.target.value)}
                        className="w-full border border-amber-300 rounded-xl p-2 font-bold text-slate-800 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[9.5px] font-bold uppercase text-amber-900 mb-1">Fecha Hasta *</label>
                      <input
                        type="date"
                        value={corteHasta}
                        onChange={(e) => setCorteHasta(e.target.value)}
                        className="w-full border border-amber-300 rounded-xl p-2 font-bold text-slate-800 bg-white text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="text-center font-black text-xs uppercase tracking-wider text-slate-900">
                  PERIODO DE COBRO LIQUIDADO: <span className="bg-amber-200 text-amber-950 px-3 py-1 rounded-md text-xs">{fDesde} AL {fHasta}</span>
                </div>
              </div>

              {/* SECCIÓN 1 Y 2: IDENTIFICACIÓN DE ARRENDATARIO, OBRA Y EQUIPO */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                
                {/* 1. INFORMACIÓN DE LA EMPRESA ARRENDATARIA */}
                <div className="border border-slate-300 rounded-xl overflow-hidden bg-white">
                  <div className="bg-slate-800 text-white p-2 font-black text-[10.5px] uppercase tracking-wider">
                    1. DATOS DEL CLIENTE ARRENDATARIO
                  </div>
                  <div className="p-2 space-y-1 text-slate-800 font-medium">
                    <p className="font-extrabold text-slate-900 uppercase text-xs">{arr.empresa_arrendataria}</p>
                    <p className="text-slate-600">RUT: <b className="text-slate-900">{arr.rut_empresa || 'S/I'}</b></p>
                    <p className="text-[11px] text-slate-600 pt-1 border-t border-slate-100">Contacto: <b>{arr.contacto_nombre || arr.contacto_responsable || 'S/I'}</b></p>
                    <p className="text-[11px] text-slate-600">Teléfono: <b>{arr.contacto_telefono || 'S/I'}</b></p>
                    <p className="text-[11px] text-slate-600">Correo: <b>{arr.contacto_email || 'S/I'}</b></p>
                  </div>
                </div>

                {/* 2. DATOS DE LA OBRA Y EQUIPO */}
                <div className="border border-slate-300 rounded-xl overflow-hidden bg-white">
                  <div className="bg-slate-800 text-white p-2 font-black text-[10.5px] uppercase tracking-wider">
                    2. DATOS DE LA OBRA Y EQUIPO
                  </div>
                  <div className="p-2 space-y-1 text-slate-800 font-medium">
                    <p className="font-extrabold text-amber-900 uppercase text-xs">Obra: {arr.obra_cliente || 'N/A'}</p>
                    <p className="text-slate-600 text-[11px]">Dirección: {arr.direccion_obra || 'Sin Dirección Registrada'}</p>
                    <p className="text-[11px] text-slate-800 pt-1 border-t border-slate-100 font-bold">
                      Equipo: <span className="uppercase text-slate-900">{arr.equipo_tipo}</span> ({arr.equipo_patente})
                    </p>
                    <p className="text-[10.5px] text-slate-500">Contrato Vigente: {arr.fecha_inicio} al {arr.fecha_fin}</p>
                  </div>
                </div>

              </div>

              {/* SECCIÓN 3: RESUMEN DE LIQUIDACIÓN DE VALORES */}
              <div className="border border-slate-300 rounded-xl overflow-hidden bg-white text-xs">
                <div className="bg-slate-800 text-white p-2 font-black text-[10.5px] uppercase tracking-wider flex justify-between">
                  <span>3. RESUMEN DE LIQUIDACIÓN DE VALORES</span>
                  <span>UNIDAD TARIFA: {unidadTarifa}</span>
                </div>

                <div className="p-2.5 space-y-1.5">
                  <div className="bg-slate-50 p-1.5 rounded-lg border border-slate-200 text-[11px] space-y-1 text-slate-700">
                    <div className="flex justify-between">
                      <span>Días Corridos del Periodo:</span>
                      <b>{cal.diasTotales} días</b>
                    </div>
                    <div className="flex justify-between font-bold text-slate-900">
                      <span>Días Hábiles / Laborales (Lun-Vie):</span>
                      <span>+{cal.diasLaborables} días cobrables</span>
                    </div>
                    {cal.diasNoLaborablesConUso > 0 && (
                      <div className="flex justify-between font-bold text-primary">
                        <span>Feriados / Fines de Semana con Uso Efectivo:</span>
                        <span>+{cal.diasNoLaborablesConUso} días cobrables</span>
                      </div>
                    )}
                    {cal.diasNoLaborablesSinUso > 0 && (
                      <div className="flex justify-between text-slate-400">
                        <span>Fines de Semana / Feriados Sin Uso:</span>
                        <span>{cal.diasNoLaborablesSinUso} días (Excluidos $0)</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5 font-medium text-slate-800 pt-1">
                    <div className="flex justify-between items-center">
                      <span>Horas Trabajadas Reales en Faena (Bitácora):</span>
                      <b className="text-primary text-sm">{hrsRealesTrabajadas} hrs</b>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Total Unidades a Cobrar ({unidadCobroLabel}):</span>
                      <b className="text-slate-900 text-sm">{cantidadCobro} {unidadCobroLabel.toLowerCase()}</b>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Tarifa Convenida:</span>
                      <b>${tarifaMonto.toLocaleString('es-CL')} {unidadTarifa}</b>
                    </div>

                    {reglaMinimoAplicada && (
                      <div className="p-2 bg-amber-100 text-amber-950 font-bold text-[10.5px] rounded-md border border-amber-300">
                        ⚠️ TARIFA MÍNIMA APLICADA: Se cobró el mínimo convenido de {cantidadCobro} {unidadCobroLabel.toLowerCase()} ({arr.monto_tarifa_minima} {arr.unidad_tarifa_minima}).
                      </div>
                    )}

                    <div className="border-t-2 border-slate-200 pt-2 space-y-1">
                      <div className="flex justify-between items-center font-bold text-slate-900 text-xs">
                        <span>SUBTOTAL NETO:</span>
                        <span>${subtotal.toLocaleString('es-CL')}</span>
                      </div>
                      <div className="flex justify-between items-center text-slate-600 text-xs">
                        <span>IVA (19%):</span>
                        <span>${iva.toLocaleString('es-CL')}</span>
                      </div>
                      <div className="flex justify-between items-center text-base font-black bg-slate-900 text-white p-1.5 rounded-lg mt-1">
                        <span>TOTAL A PAGAR:</span>
                        <span className="text-lg text-amber-400">${total.toLocaleString('es-CL')}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* SECCIÓN 4: ANEXO REGISTRO DIARIO DE HORÓMETROS (BITÁCORA EN FAENA) */}
              <div className="border border-slate-300 rounded-xl overflow-hidden bg-white text-xs">
                <div className="bg-slate-800 text-white p-2 font-black text-[10.5px] uppercase tracking-wider">
                  4. ANEXO: DETALLE REGISTRO DIARIO DE HORÓMETROS (${logsContrato.length} partes diarios)
                </div>

                {logsContrato.length === 0 ? (
                  <div className="p-4 text-center text-slate-400 font-medium text-xs">
                    No se registran partes diarios individuales para el periodo seleccionado.
                  </div>
                ) : (
                  <table className="w-full text-left text-[10px] border-collapse">
                    <thead>
                      <tr className="bg-slate-200 text-slate-900 font-black uppercase border-b border-slate-300">
                        <th className="py-1 px-1.5 border-r border-slate-300">Fecha</th>
                        <th className="py-1 px-1.5 border-r border-slate-300">H. Inicial</th>
                        <th className="py-1 px-1.5 border-r border-slate-300">H. Final</th>
                        <th className="py-1 px-1.5 border-r border-slate-300">Hrs Trabajadas</th>
                        <th className="py-1 px-1.5 border-r border-slate-300">Combustible</th>
                        <th className="py-1 px-1.5 border-r border-slate-300">Operador</th>
                        <th className="py-1 px-1.5">Observaciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {logsContrato.map((log, i) => (
                        <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                          <td className="py-1 px-1.5 font-bold text-slate-900 border-r border-slate-200">{log.fecha}</td>
                          <td className="py-1 px-1.5 border-r border-slate-200">{log.horometro_inicial} hrs</td>
                          <td className="py-1 px-1.5 border-r border-slate-200">{log.horometro_final} hrs</td>
                          <td className="py-1 px-1.5 font-black text-slate-900 border-r border-slate-200">+{log.horas_trabajadas} hrs</td>
                          <td className="py-1 px-1.5 border-r border-slate-200">{log.combustible_cargado || 0} Lts</td>
                          <td className="py-1 px-1.5 border-r border-slate-200 text-slate-700">{log.operador}</td>
                          <td className="py-1 px-1.5 text-slate-600 italic">{log.observaciones || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {/* SECCIÓN 5: FIRMAS Y CONFORMIDAD DE LAS PARTES */}
              <div className="pt-3 pb-1">
                <div className="grid grid-cols-2 gap-8 text-center text-xs">
                  <div className="space-y-4">
                    <div className="border-b-2 border-slate-800 w-3/4 mx-auto"></div>
                    <div>
                      <p className="font-black text-slate-900 uppercase">OBRAXIS SPA</p>
                      <p className="text-[10px] text-slate-500 font-bold uppercase">Entregado por / Administración Maquinaria</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="border-b-2 border-slate-800 w-3/4 mx-auto"></div>
                    <div>
                      <p className="font-black text-slate-900 uppercase">{arr.empresa_arrendataria}</p>
                      <p className="text-[10px] text-slate-500 font-bold uppercase">Conforme Cliente Arrendatario / Receptor Faena</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* PIE DE PÁGINA DOCUMENTO OFICIAL */}
              <div className="pt-2 border-t border-slate-300 flex justify-between items-center text-[9px] text-slate-500 font-bold uppercase">
                <span>© Obraxis SpA — www.obraxis.cl | Todos los derechos reservados.</span>
                <span>Documento Oficial de Estado de Pago</span>
              </div>

            </div>
          </div>
        );
      })()}

      {/* MODAL BITÁCORA / REPORTES DE USO DEL CONTRATO */}
      {viewingBitacoraArriendo && (() => {
        const arr = viewingBitacoraArriendo;
        const logs = usoList.filter(u => 
          u.equipo_id.toString() === arr.equipo_id.toString() &&
          u.fecha >= arr.fecha_inicio && u.fecha <= arr.fecha_fin
        );

        return (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-2xl w-full space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-850 uppercase tracking-wider flex items-center gap-2">
                    <Gauge className="w-5 h-5 text-primary" />
                    <span>Bitácora y Reportes de Uso del Contrato</span>
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {arr.empresa_arrendataria} | Equipo: {arr.equipo_tipo} ({arr.equipo_patente})
                  </p>
                </div>
                <button onClick={() => setViewingBitacoraArriendo(null)} className="p-1.5 bg-slate-100 rounded-xl font-bold text-xs">✕</button>
              </div>

              {logs.length === 0 ? (
                <div className="text-center py-10 text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">
                  <Gauge className="w-10 h-10 mx-auto mb-2 opacity-40" />
                  <p className="text-xs font-bold">No se han registrado horómetros ni reportes de uso para este equipo en el periodo del contrato ({arr.fecha_inicio} al {arr.fecha_fin}).</p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 font-extrabold uppercase border-b border-slate-200">
                        <th className="p-3">Fecha</th>
                        <th className="p-3">H. Inicial</th>
                        <th className="p-3">H. Final</th>
                        <th className="p-3">Hrs Trab.</th>
                        <th className="p-3">Combustible</th>
                        <th className="p-3">Operador</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {logs.map((l, i) => (
                        <tr key={i} className="hover:bg-slate-50 font-medium text-slate-800">
                          <td className="p-3 font-bold text-slate-700">{l.fecha}</td>
                          <td className="p-3">{l.horometro_inicial} hrs</td>
                          <td className="p-3">{l.horometro_final} hrs</td>
                          <td className="p-3 font-black text-primary">+{l.horas_trabajadas} hrs</td>
                          <td className="p-3">{l.combustible_cargado || 0} Lts</td>
                          <td className="p-3 text-slate-600">{l.operador}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button onClick={() => setViewingBitacoraArriendo(null)} className="px-5 py-2.5 rounded-xl bg-primary text-white font-bold text-xs shadow-sm">
                  Cerrar Bitácora
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      
      {/* MODAL IMPRESIÓN / GENERACIÓN DE CÓDIGO QR DEL EQUIPO */}
      {qrModalArriendo && (() => {
        const arr = qrModalArriendo;
        const equipment = maquinaria.find(item => String(item.id) === String(arr.equipo_id));
        const baseUrl = window.location.origin;
        const qrTargetUrl = `${baseUrl}/?maquinaria_token=${encodeURIComponent(equipment?.publico_token || '')}`;

        return (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-sm w-full space-y-4 shadow-2xl text-center">
              <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                <h3 className="text-sm font-extrabold text-slate-850 uppercase tracking-wider flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-blue-600" />
                  <span>Código QR para Cabina del Equipo</span>
                </h3>
                <button onClick={() => setQrModalArriendo(null)} className="p-1.5 rounded-xl bg-slate-100 font-bold text-xs text-slate-600 hover:bg-slate-200">✕</button>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div>
                  <p className="font-black text-slate-900 text-sm uppercase">{arr.equipo_tipo}</p>
                  <p className="font-extrabold text-primary text-xs">Patente: {arr.equipo_patente}</p>
                  <p className="text-[11px] text-slate-500 font-semibold mt-0.5">{arr.empresa_arrendataria} | Obra: {arr.obra_cliente || 'N/A'}</p>
                </div>

                <div className="w-56 h-56 bg-white border border-slate-300 rounded-2xl p-2 mx-auto flex items-center justify-center shadow-inner">
                  <EquipmentQrImage value={qrTargetUrl} label={`QR ${arr.equipo_patente}`} />
                </div>

                <p className="text-[10px] text-slate-500 font-medium leading-tight">
                  Escanea este código QR con cualquier smartphone para ingresar el **Reporte Diario de Uso u Horómetros** del equipo en faena.
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(qrTargetUrl);
                    notify('📋 ¡Enlace del formulario público de reporte diario copiado al portapapeles!');
                  }}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 transition cursor-pointer"
                >
                  📋 Copiar Enlace Directo
                </button>
                <button
                  type="button"
                  disabled={!allowed('arriendos','descargar')} onClick={() => allowed('arriendos','descargar') && window.print()}
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black transition shadow-sm uppercase tracking-wider cursor-pointer"
                >
                  🖨️ Imprimir Cartel / Adhesivo QR
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL RESERVA DE EQUIPO FUTURO (CON CREACIÓN Y EDICIÓN) */}
      {fallaModalOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"><div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl"><h3 className="flex items-center gap-2 text-sm font-black uppercase text-rose-800"><AlertTriangle className="w-5 h-5" /> Reportar falla de equipo</h3><form onSubmit={handleFallaSubmit} className="mt-4 space-y-3 text-xs"><div className="grid grid-cols-2 gap-3"><select required value={fallaForm.equipo_id} onChange={e=>setFallaForm(p=>({...p,equipo_id:e.target.value}))} className="rounded-xl border p-2.5 font-bold"><option value="">Seleccionar equipo</option>{maquinaria.map(m=><option key={m.id} value={m.id}>{m.tipo} · {m.patente}</option>)}</select><input required type="date" value={fallaForm.fecha} onChange={e=>setFallaForm(p=>({...p,fecha:e.target.value}))} className="rounded-xl border p-2.5 font-bold"/><select value={fallaForm.severidad} onChange={e=>setFallaForm(p=>({...p,severidad:e.target.value}))} className="rounded-xl border p-2.5 font-bold"><option>Baja</option><option>Media</option><option>Alta</option><option>Crítica</option></select><input type="number" min="0" step="0.5" placeholder="Horas fuera de servicio" value={fallaForm.horas_fuera_servicio} onChange={e=>setFallaForm(p=>({...p,horas_fuera_servicio:e.target.value}))} className="rounded-xl border p-2.5"/></div><label className="flex items-center gap-2 rounded-xl bg-rose-50 p-3 font-bold"><input type="checkbox" checked={fallaForm.detuvo_equipo} onChange={e=>setFallaForm(p=>({...p,detuvo_equipo:e.target.checked}))}/> La falla detuvo el equipo</label><textarea required placeholder="Descripción de la falla *" value={fallaForm.descripcion} onChange={e=>setFallaForm(p=>({...p,descripcion:e.target.value}))} className="w-full rounded-xl border p-2.5"/><input placeholder="Causa identificada o probable" value={fallaForm.causa} onChange={e=>setFallaForm(p=>({...p,causa:e.target.value}))} className="w-full rounded-xl border p-2.5"/><input placeholder="Solución o acción correctiva" value={fallaForm.solucion} onChange={e=>setFallaForm(p=>({...p,solucion:e.target.value}))} className="w-full rounded-xl border p-2.5"/><input placeholder="Responsable" value={fallaForm.responsable} onChange={e=>setFallaForm(p=>({...p,responsable:e.target.value}))} className="w-full rounded-xl border p-2.5"/><div className="flex justify-end gap-2"><button type="button" onClick={()=>setFallaModalOpen(false)} className="rounded-xl bg-slate-100 px-4 py-2 font-bold">Cancelar</button><button className="rounded-xl bg-rose-700 px-4 py-2 font-black text-white">Registrar falla</button></div></form></div></div>}

      {mantencionModalOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"><div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl"><h3 className="flex items-center gap-2 text-sm font-black uppercase text-primary"><Wrench className="w-5 h-5" /> Registrar mantención ejecutada</h3><form onSubmit={handleMantencionSubmit} className="mt-4 space-y-3 text-xs"><div className="grid grid-cols-2 gap-3"><select required value={mantencionForm.equipo_id} onChange={e=>setMantencionForm(p=>({...p,equipo_id:e.target.value}))} className="rounded-xl border p-2.5 font-bold"><option value="">Seleccionar equipo</option>{maquinaria.map(m=><option key={m.id} value={m.id}>{m.tipo} · {m.patente}</option>)}</select><input required type="date" value={mantencionForm.fecha} onChange={e=>setMantencionForm(p=>({...p,fecha:e.target.value}))} className="rounded-xl border p-2.5 font-bold"/><select value={mantencionForm.tipo} onChange={e=>setMantencionForm(p=>({...p,tipo:e.target.value}))} className="rounded-xl border p-2.5 font-bold"><option>Preventiva</option><option>Correctiva</option><option>Predictiva</option><option>Inspección</option></select><input type="number" min="0" step="0.1" placeholder="Horómetro al ejecutar" value={mantencionForm.horometro} onChange={e=>setMantencionForm(p=>({...p,horometro:e.target.value}))} className="rounded-xl border p-2.5"/></div><textarea required placeholder="Trabajo realizado *" value={mantencionForm.descripcion} onChange={e=>setMantencionForm(p=>({...p,descripcion:e.target.value}))} className="w-full rounded-xl border p-2.5"/><div className="grid grid-cols-2 gap-3"><input type="number" min="0" placeholder="Costo ($)" value={mantencionForm.costo} onChange={e=>setMantencionForm(p=>({...p,costo:e.target.value}))} className="rounded-xl border p-2.5"/><input placeholder="Proveedor / taller" value={mantencionForm.proveedor} onChange={e=>setMantencionForm(p=>({...p,proveedor:e.target.value}))} className="rounded-xl border p-2.5"/></div><input placeholder="Responsable" value={mantencionForm.responsable} onChange={e=>setMantencionForm(p=>({...p,responsable:e.target.value}))} className="w-full rounded-xl border p-2.5"/><div className="flex justify-end gap-2"><button type="button" onClick={()=>setMantencionModalOpen(false)} className="rounded-xl bg-slate-100 px-4 py-2 font-bold">Cancelar</button><button className="rounded-xl bg-primary px-4 py-2 font-black text-white">Guardar mantención</button></div></form></div></div>}

      {reservaModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-md w-full space-y-4 shadow-xl">
            <h3 className="text-sm font-extrabold text-slate-850 uppercase tracking-wider flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-primary" />
              <span>{editingReserva ? 'Editar Reserva de Obra Futura' : 'Agendar Reserva de Obra Futura'}</span>
            </h3>

            <form onSubmit={handleReservaSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Seleccionar Equipo *</label>
                <select
                  value={reservaForm.equipo_id}
                  onChange={(e) => setReservaForm(prev => ({ ...prev, equipo_id: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800"
                  required
                >
                  {maquinaria.map(m => (
                    <option key={m.id} value={m.id}>{m.tipo} ({m.patente}) - {m.obra_nombre ? `En Uso: ${m.obra_nombre}` : 'En Bodega'}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Nombre Obra Futura / Licitación *</label>
                <input
                  type="text"
                  placeholder="ej: Licitación Puente Chacao / Obra Futura Rancagua"
                  value={reservaForm.obra_destino_custom}
                  onChange={(e) => setReservaForm(prev => ({ ...prev, obra_destino_custom: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Desde *</label>
                  <input
                    type="date"
                    value={reservaForm.fecha_inicio}
                    onChange={(e) => setReservaForm(prev => ({ ...prev, fecha_inicio: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Hasta *</label>
                  <input
                    type="date"
                    value={reservaForm.fecha_fin}
                    onChange={(e) => setReservaForm(prev => ({ ...prev, fecha_fin: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setReservaModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-100 font-bold">Cancelar</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-primary text-white font-bold">{editingReserva ? 'Guardar Cambios' : 'Confirmar Reserva'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL ARRIENDOS A TERCEROS CON CAMPOS COMPLETOS Y VALIDACIÓN DE DISPONIBILIDAD */}
      {arriendoModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-lg w-full space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-sm font-extrabold text-slate-850 uppercase tracking-wider flex items-center gap-2">
              <Handshake className="w-5 h-5 text-amber-600" />
              <span>Registrar Contrato de Arriendo a Tercero</span>
            </h3>

            <form onSubmit={handleArriendoSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Seleccionar Equipo *</label>
                <select
                  value={arriendoForm.equipo_id}
                  onChange={(e) => setArriendoForm(prev => ({ ...prev, equipo_id: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800"
                  required
                >
                  {maquinaria.map(m => (
                    <option key={m.id} value={m.id}>{m.tipo} ({m.patente}) - {m.obra_nombre ? `En Faena: ${m.obra_nombre}` : 'Bodega Central'}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Empresa Arrendataria *</label>
                  <input
                    type="text"
                    placeholder="ej: Constructora El Bosque SpA"
                    value={arriendoForm.empresa_arrendataria}
                    onChange={(e) => setArriendoForm(prev => ({ ...prev, empresa_arrendataria: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">RUT Empresa Cliente *</label>
                  <input
                    type="text"
                    placeholder="ej: 76.543.210-K"
                    value={formatRut(arriendoForm.rut_empresa)}
                    onChange={(e) => setArriendoForm(prev => ({ ...prev, rut_empresa: formatRut(e.target.value) }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800 font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Obra / Proyecto Destino *</label>
                  <input
                    type="text"
                    placeholder="ej: Proyecto Edificio Alto Las Condes"
                    value={arriendoForm.obra_cliente}
                    onChange={(e) => setArriendoForm(prev => ({ ...prev, obra_cliente: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Dirección de Faena</label>
                  <input
                    type="text"
                    placeholder="ej: Av. Vitacura #9900, Santiago"
                    value={arriendoForm.direccion_obra}
                    onChange={(e) => setArriendoForm(prev => ({ ...prev, direccion_obra: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Responsable *</label>
                  <input
                    type="text"
                    placeholder="ej: Carlos Mendoza"
                    value={arriendoForm.contacto_nombre}
                    onChange={(e) => setArriendoForm(prev => ({ ...prev, contacto_nombre: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2 font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Teléfono *</label>
                  <input
                    type="text"
                    placeholder="+56 9 8765 4321"
                    value={arriendoForm.contacto_telefono}
                    onChange={(e) => setArriendoForm(prev => ({ ...prev, contacto_telefono: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2 font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Correo Electrónico</label>
                  <input
                    type="email"
                    placeholder="contacto@empresa.cl"
                    value={arriendoForm.contacto_email}
                    onChange={(e) => setArriendoForm(prev => ({ ...prev, contacto_email: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Monto Tarifa ($) *</label>
                  <input
                    type="number"
                    placeholder="150000"
                    value={arriendoForm.tarifa_monto}
                    onChange={(e) => setArriendoForm(prev => ({ ...prev, tarifa_monto: e.target.value, tarifa_diaria: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2 font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Tipo Tarifa *</label>
                  <select
                    value={arriendoForm.unidad_tarifa}
                    onChange={(e) => setArriendoForm(prev => ({ ...prev, unidad_tarifa: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2 font-bold text-slate-800"
                  >
                    <option value="$/día">$/día</option>
                    <option value="$/hr">$/hr</option>
                    <option value="$/mes">$/mes</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Fecha Desde *</label>
                  <input
                    type="date"
                    value={arriendoForm.fecha_inicio}
                    onChange={(e) => setArriendoForm(prev => ({ ...prev, fecha_inicio: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2 font-bold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Fecha Hasta *</label>
                  <input
                    type="date"
                    value={arriendoForm.fecha_fin}
                    onChange={(e) => setArriendoForm(prev => ({ ...prev, fecha_fin: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2 font-bold"
                    required
                  />
                </div>
              </div>

              {/* SECCIÓN TARIFA MÍNIMA GARANTIZADA */}
              <div className="bg-amber-50/70 p-3.5 rounded-2xl border border-amber-200 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="chk_tarifa_minima"
                    checked={arriendoForm.aplica_tarifa_minima}
                    onChange={(e) => setArriendoForm(prev => ({ ...prev, aplica_tarifa_minima: e.target.checked }))}
                    className="w-4 h-4 text-amber-600 rounded-md focus:ring-amber-500 cursor-pointer"
                  />
                  <label htmlFor="chk_tarifa_minima" className="font-extrabold text-amber-950 text-xs cursor-pointer">
                    Considerar Tarifa Mínima Garantizada (Mínimo de Cobro)
                  </label>
                </div>

                {arriendoForm.aplica_tarifa_minima && (
                  <div className="grid grid-cols-2 gap-3 pt-1 animate-in fade-in">
                    <div>
                      <label className="block text-[9.5px] font-bold uppercase text-amber-900 mb-1">Unidad Mínimo</label>
                      <select
                        value={arriendoForm.unidad_tarifa_minima}
                        onChange={(e) => setArriendoForm(prev => ({ ...prev, unidad_tarifa_minima: e.target.value }))}
                        className="w-full border border-amber-200 rounded-xl p-2 font-bold text-slate-800 bg-white text-xs"
                      >
                        <option value="hrs/día">hrs/día</option>
                        <option value="hrs/mes">hrs/mes</option>
                        <option value="días/mes">días/mes</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[9.5px] font-bold uppercase text-amber-900 mb-1">Mínimo Exigido</label>
                      <input
                        type="number"
                        step="0.5"
                        placeholder="ej: 5"
                        value={arriendoForm.monto_tarifa_minima}
                        onChange={(e) => setArriendoForm(prev => ({ ...prev, monto_tarifa_minima: e.target.value }))}
                        className="w-full border border-amber-200 rounded-xl p-2 font-bold text-slate-800 bg-white text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Observaciones / Condiciones</label>
                <textarea
                  rows="2"
                  placeholder="Condiciones de despacho, operador incluido, póliza de seguro..."
                  value={arriendoForm.observaciones}
                  onChange={(e) => setArriendoForm(prev => ({ ...prev, observaciones: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl p-2 font-medium text-slate-800"
                ></textarea>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setArriendoModalOpen(false)} className="px-4 py-2.5 rounded-xl bg-slate-100 font-bold">Cancelar</button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-amber-600 text-white font-bold shadow-sm">Confirmar Contrato</button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* MODAL HORÓMETRO / USO */}
      {usoModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-md w-full space-y-4 shadow-xl">
            <h3 className="text-sm font-extrabold text-slate-850 uppercase tracking-wider flex items-center gap-2">
              <Gauge className="w-5 h-5 text-emerald-600" />
              <span>Registrar Horómetro y Uso</span>
            </h3>

            {machineryAIEnabled && <MachineryMeterAI
              empresa={user?.empresa}
              equipment={maquinaria.find(item => String(item.id) === String(usoForm.equipo_id))}
              previousValue={usoForm.horometro_inicial}
              expectedUnit={(maquinaria.find(item => String(item.id) === String(usoForm.equipo_id))?.planes_mantencion || []).some(plan => plan.unidad === 'kilometros') ? 'kilometros' : 'horas'}
              onRead={reading => {
                if (!reading.es_legible) { setErrorMsg('La fotografía no permite confirmar una lectura. Ingresa el valor manualmente o toma otra foto.'); return; }
                setUsoForm(previous => ({ ...previous, horometro_final: String(reading.lectura), observaciones: `${previous.observaciones || ''}${previous.observaciones ? ' · ' : ''}Lectura IA ${Math.round(Number(reading.confianza || 0) * 100)}%${reading.es_anomalia ? ' (requiere revisión)' : ''}` }));
                if (reading.es_anomalia) setErrorMsg(`Revisa la lectura antes de guardar: ${reading.observacion}`);
              }}
            />}

            <form onSubmit={handleUsoSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Seleccionar Equipo *</label>
                <select
                  value={usoForm.equipo_id}
                  onChange={(e) => {
                    const selected = maquinaria.find(m => m.id.toString() === e.target.value.toString());
                    setUsoForm(prev => ({
                      ...prev,
                      equipo_id: e.target.value,
                      equipo_patente: selected ? selected.patente : '',
                      obra_nombre: '',
                      horometro_inicial: selected ? (selected.horometro_inicial || 0).toString() : '0'
                    }));
                  }}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800"
                  required
                >
                  {maquinaria.map(m => (
                    <option key={m.id} value={m.id}>{m.tipo} - Patente: {m.patente} ({m.obra_nombre || 'Bodega Central'})</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="uso-fecha" className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Fecha del reporte *</label>
                <input
                  id="uso-fecha"
                  type="date"
                  value={usoForm.fecha}
                  onChange={(e) => setUsoForm(prev => ({ ...prev, fecha: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800"
                  required
                />
              </div>

              <div>
                <label htmlFor="uso-obra" className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Lugar de Uso de equipo *</label>
                <select id="uso-obra" required value={usoForm.obra_nombre || ''} onChange={(e) => setUsoForm(prev => ({ ...prev, obra_nombre: e.target.value }))} className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800">
                  <option value="">Seleccionar obra o bodega</option>
                  {usoWorks.list.length > 0 && <optgroup label="Asignadas al equipo en esa fecha">{usoWorks.list.map(w => <option key={`a-${w.id}`} value={w.nombre}>{w.nombre}</option>)}</optgroup>}
                  <optgroup label="Otras obras">{obras.filter(w => !usoWorks.list.some(a => a.id === w.id)).map(w => <option key={w.id} value={w.nombre}>{w.nombre}</option>)}</optgroup>
                  <option value={USO_BODEGA}>{USO_BODEGA}</option>
                </select>
                {!usoForm.fecha ? <p className="mt-1 text-[11px] text-slate-500">Con la fecha se sugiere la obra asignada ese día.</p>
                  : usoWorks.loading ? <p role="status" className="mt-1 text-[11px] text-slate-500">Consultando asignaciones…</p>
                  : usoWorks.error ? <p role="alert" className="mt-1 text-[11px] text-rose-700">{usoWorks.error} Elige la obra manualmente.</p>
                  : !usoWorks.list.length ? <p className="mt-1 text-[11px] text-slate-500">El equipo no tenía obra asignada en esa fecha.</p> : null}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">H. Inicial (hrs) *</label>
                  <input
                    type="number"
                    step="0.1"
                    value={usoForm.horometro_inicial}
                    onChange={(e) => setUsoForm(prev => ({ ...prev, horometro_inicial: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">H. Final (hrs) *</label>
                  <input
                    type="number"
                    step="0.1"
                    value={usoForm.horometro_final}
                    onChange={(e) => setUsoForm(prev => ({ ...prev, horometro_final: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Combustible (Lts)</label>
                  <input
                    type="number"
                    value={usoForm.combustible_cargado}
                    onChange={(e) => setUsoForm(prev => ({ ...prev, combustible_cargado: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Operador a Cargo</label>
                  <OperatorSelect company={user.empresa} value={usoForm.operador_id} onChange={row=>setUsoForm(prev=>({...prev,operador_id:row?.id||'',operador:row?.nombre||''}))}/>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button type="button" onClick={() => setUsoModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-100 font-bold">Cancelar</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold">Guardar Uso</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL REGISTRO / EDICIÓN EQUIPO */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 max-w-lg w-full space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-sm font-extrabold text-slate-850 uppercase tracking-wider flex items-center gap-2">
              <Truck className="w-5 h-5 text-primary" />
              <span>{editingEquip ? 'Editar Ficha de Equipo' : 'Ingresar Nuevo Equipo'}</span>
            </h3>

            <form onSubmit={handleSubmitEquip} className="space-y-4 text-xs">
              <label className="block text-xs font-bold text-slate-600">Categoría
                <select aria-label="Categoría del equipo" value={formData.categoria_id||''} onChange={event=>setFormData({...formData,categoria_id:event.target.value})} className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5">
                  <option value="">Sin categoría</option>{categories.map(category=><option key={category.id} value={category.id}>{category.nombre}</option>)}
                </select>
                <span className="mt-1 block text-[10px] font-normal">Las categorías se crean y administran en «Gestionar categorías» del inventario.</span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Nombre de equipo *</label>
                  <input
                    value={formData.tipo}
                    onChange={(e) => setFormData(prev => ({ ...prev, tipo: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800"
                    required
                    placeholder="Ej: Excavadora sobre orugas"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Código / Patente *</label>
                  <input
                    type="text"
                    placeholder="ej: BBBB-99"
                    value={formData.patente}
                    onChange={(e) => setFormData(prev => ({ ...prev, patente: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800 uppercase"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Marca / Modelo</label>
                  <input
                    type="text"
                    placeholder="ej: Caterpillar 416F"
                    value={formData.marca}
                    onChange={(e) => setFormData(prev => ({ ...prev, marca: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Tipo de Propiedad</label>
                  <select
                    value={formData.tipo_activo}
                    onChange={(e) => setFormData(prev => ({ ...prev, tipo_activo: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800"
                  >
                    <option value="Propio">Propio (Empresa)</option>
                    <option value="Arrendado">Arrendado / Proveedor</option>
                  </select>
                </div>
              </div>

              {formData.tipo_activo==='Arrendado'&&<label className="block rounded-2xl border border-blue-200 bg-blue-50/50 p-3 text-xs font-bold text-slate-700">Proveedor del equipo *<input required maxLength={200} value={formData.proveedor_nombre||''} onChange={e=>setFormData(prev=>({...prev,proveedor_nombre:e.target.value}))} placeholder="Nombre o razón social del proveedor" className="mt-2 block w-full rounded-xl border border-slate-300 bg-white p-3 text-slate-900 focus:border-blue-700 focus:outline-none"/><span className="mt-2 block text-xs font-normal text-slate-500">La tarifa de arriendo indicada abajo se utiliza como costo del equipo en la obra asignada, según la unidad y condiciones de cobro.</span></label>}
              <EquipmentObligationsFields value={formData} onChange={setFormData} equipment={maquinaria} equipmentId={editingEquip?.id}/>
              <div className="rounded-2xl border border-primary/20 bg-primary/3 p-3 flex items-center justify-between gap-4">
                <div>
                  <label className="block text-[10px] font-black uppercase text-primary">Color en calendario de reservas</label>
                  <p className="text-[10px] text-slate-500 mt-0.5">Identifica este equipo en toda la planificación.</p>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-white border border-primary/20 px-2 py-1.5">
                  <input type="color" value={formData.color_calendario || EQUIPMENT_COLORS[0]} onChange={(e) => setFormData(prev => ({ ...prev, color_calendario: e.target.value.toUpperCase() }))} className="w-9 h-9 border-0 p-0 bg-transparent cursor-pointer" />
                  <span className="text-[10px] font-mono font-bold text-slate-600">{formData.color_calendario || EQUIPMENT_COLORS[0]}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Horómetro actual</label>
                  <input
                    type="number"
                    value={formData.equipo_principal_id?(maquinaria.find(e=>String(e.id)===String(formData.equipo_principal_id))?.horometro_inicial??''):formData.horometro_inicial}
                    readOnly={!!editingEquip||!!formData.equipo_principal_id}
                    min="0"
                    step="any"
                    onChange={(e) => setFormData(prev => ({ ...prev, horometro_inicial: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800"
                  />
                  {editingEquip && <p className="mt-2 text-xs text-slate-500">Para fijar la lectura antes del primer reporte, abre la ficha del equipo y pulsa Configurar horómetro.</p>}
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">Obra Asignada</label>
                  <select disabled={!allowed('asignaciones','editar')}
                    value={formData.obra_nombre}
                    onChange={(e) => setFormData(prev => ({ ...prev, obra_nombre: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800"
                  >
                    <option value="">Bodega / sin asignar</option>
                    {obras.map(o => <option key={o.nombre} value={o.nombre}>{o.nombre}</option>)}
                  </select>
                  {formData.obra_nombre && <label className="mt-3 block"><span className="mb-1 block text-[10px] font-bold uppercase text-slate-600">Asignado desde *</span><input disabled={!allowed('asignaciones','editar')} required={allowed('asignaciones','editar') && (!editingEquip || editingEquip.obra_nombre !== formData.obra_nombre || Boolean(editingEquip.fecha_asig))} type="date" value={formData.fecha_asig || ''} onChange={e => setFormData(prev => ({ ...prev, fecha_asig: e.target.value }))} className="w-full rounded-xl border border-slate-200 p-2.5 font-bold text-slate-800"/></label>}
                </div>
              </div>

              {/* CAMPO DESTACADO DE COSTO INTERNO */}
              <div className="bg-amber-50/80 p-3.5 rounded-2xl border border-amber-300 space-y-2">
                <span className="text-[10.5px] font-extrabold text-amber-950 uppercase tracking-wider block flex items-center gap-1.5">
                  {formData.tipo_activo==='Arrendado'?'💲 Valor de arriendo a cargo de la obra':'💲 Costo interno de operación en obra'}
                </span>
                <div className="flex gap-2" role="group" aria-label="Moneda de la tarifa">
                  {['CLP','UF'].map(currency=><button key={currency} type="button" aria-pressed={isUfTariff(formData)===(currency==='UF')} onClick={()=>setFormData(prev=>({...prev,unidad_costo_interno:(currency==='UF'?'UF':'$')+'/'+(prev.unidad_costo_interno||'$/día').split('/')[1]}))} className={`rounded-xl border px-4 py-2 text-xs font-bold ${isUfTariff(formData)===(currency==='UF')?'bg-primary border-primary text-white':'bg-white border-amber-300 text-slate-700'}`}>{currency==='CLP'?'Pesos (CLP)':'UF'}</button>)}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="equipment-tariff" className="block text-[9.5px] font-bold uppercase text-amber-900 mb-1">{formData.tipo_activo==='Arrendado'?'Tarifa de arriendo':'Tarifa interna'} ({isUfTariff(formData)?'UF':'$'})</label>
                    <input
                      id="equipment-tariff" inputMode="decimal"
                      type="text"
                      placeholder={isUfTariff(formData)?'ej: 1,25':'ej: 50.000'}
                      value={isUfTariff(formData)?String(formData.costo_interno).replace('.',','):formatNumberWithDots(formData.costo_interno)}
                      onChange={(e) => {const value=isUfTariff(formData)?parseUfInput(e.target.value):parseNumberFromDots(e.target.value);if(value!==null)setFormData(prev => ({ ...prev, costo_interno:value }));}}
                      className="w-full border border-amber-300 rounded-xl p-2.5 font-bold text-slate-900 bg-white text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[9.5px] font-bold uppercase text-amber-900 mb-1">Unidad de Cobro</label>
                    <select
                      value={formData.unidad_costo_interno || '$/día'}
                      onChange={(e) => setFormData(prev => ({ ...prev, unidad_costo_interno: e.target.value }))}
                      className="w-full border border-amber-300 rounded-xl p-2.5 font-bold text-slate-900 bg-white text-xs"
                    >
                      <option value={`${isUfTariff(formData)?'UF':'$'}/día`}>{isUfTariff(formData)?'UF':'$'}/día (por día de obra)</option>
                      <option value={`${isUfTariff(formData)?'UF':'$'}/hr`}>{isUfTariff(formData)?'UF':'$'}/hr (por hora horómetro)</option>
                      <option value={`${isUfTariff(formData)?'UF':'$'}/mes`}>{isUfTariff(formData)?'UF':'$'}/mes (tarifa mensual)</option>
                    </select>
                  </div>
                </div>

                {isUfTariff(formData)&&<p className="text-xs text-amber-950">Se convierte a pesos con la UF de la fecha de cada cargo. Sin UF publicada, queda pendiente de valoración. La tarifa mensual se distribuye en 30 días (o los días mínimos contratados); por hora se utiliza el horómetro y el mínimo diario, o el mínimo mensual dividido en 30. Cambiar la moneda no convierte automáticamente el número ingresado.</p>}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-amber-200">
                  <div>
                    <label className="block text-[9.5px] font-bold uppercase text-amber-900 mb-1">Condición Mínima Garantizada</label>
                    <select
                      value={formData.tipo_condicion_minima || 'sin_minimo'}
                      onChange={(e) => setFormData(prev => ({ ...prev, tipo_condicion_minima: e.target.value }))}
                      className="w-full border border-amber-300 rounded-xl p-2.5 font-bold text-slate-900 bg-white text-xs"
                    >
                      <option value="sin_minimo">Sin Mínimo Exigido</option>
                      <option value="horas_dia">Horas Mínimas / Día (ej. 8 hrs)</option>
                      <option value="horas_mes">Horas Mínimas / Mes (ej. 180 hrs)</option>
                      <option value="dias_mes">Días Mínimos / Mes (ej. 20 días)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[9.5px] font-bold uppercase text-amber-900 mb-1">
                      {formData.tipo_condicion_minima === 'dias_mes' ? 'Días Mínimos Mes' : 'Horas Mínimas (Día / Mes)'}
                    </label>
                    <input
                      type="number"
                      disabled={formData.tipo_condicion_minima === 'sin_minimo'}
                      placeholder={formData.tipo_condicion_minima === 'horas_dia' ? 'ej. 8' : (formData.tipo_condicion_minima === 'horas_mes' ? 'ej. 180' : 'ej. 20')}
                      value={formData.cantidad_minima || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, cantidad_minima: e.target.value }))}
                      className="w-full border border-amber-300 rounded-xl p-2.5 font-bold text-slate-900 bg-white text-xs disabled:bg-slate-100 disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-amber-200">
                  <label className="block text-[9.5px] font-bold uppercase text-amber-900 mb-1">Modalidad Días de Operación / Arriendo</label>
                  <select
                    value={formData.modalidad_dias || 'laborales'}
                    onChange={(e) => setFormData(prev => ({ ...prev, modalidad_dias: e.target.value }))}
                    className="w-full border border-amber-300 rounded-xl p-2.5 font-bold text-slate-900 bg-white text-xs"
                  >
                    <option value="laborales">🗓️ Días Laborales (Lunes a Viernes, excluye feriados Chile)</option>
                    <option value="calendario">📅 Días Calendario (Días Corridos)</option>
                  </select>
                </div>

                <p className="text-[9.5px] font-medium text-amber-900 leading-tight">
                  💡 Este valor se imputará internamente como costo del equipo a la obra respetando la unidad de cobro, la modalidad de días y la condición mínima contratada.
                </p>
              </div>

              <details className="rounded-2xl border border-primary/20 bg-primary/3 p-3.5">
                <summary className="cursor-pointer text-[10.5px] font-extrabold uppercase tracking-wider text-primary">⚙️ Planes de mantención</summary>
                <div className="mt-3 space-y-2"><div className="grid grid-cols-2 gap-2"><input placeholder="Mantención (ej. cambio de aceite)" value={maintenanceDraft.nombre} onChange={e=>setMaintenanceDraft(prev=>({...prev,nombre:e.target.value}))} className="rounded-lg border border-primary/20 p-2 text-xs"/><input type="number" min="0" placeholder="Cada X" value={maintenanceDraft.intervalo} onChange={e=>setMaintenanceDraft(prev=>({...prev,intervalo:e.target.value}))} className="rounded-lg border border-primary/20 p-2 text-xs"/><select value={maintenanceDraft.unidad} onChange={e=>setMaintenanceDraft(prev=>({...prev,unidad:e.target.value}))} className="rounded-lg border border-primary/20 p-2 text-xs"><option value="horas">Horómetro</option><option value="dias">Días</option><option value="kilometros">Kilómetros</option><option value="ciclos">Ciclos</option></select><input type="date" value={maintenanceDraft.ultima_fecha} onChange={e=>setMaintenanceDraft(prev=>({...prev,ultima_fecha:e.target.value}))} className="rounded-lg border border-primary/20 p-2 text-xs"/></div><button type="button" onClick={addMaintenancePlan} className="rounded-xl bg-primary px-3 py-2 text-[11px] font-black text-white">+ Agregar plan</button>{(formData.planes_mantencion || []).map(plan=><div key={plan.id} className="flex items-center justify-between rounded-lg bg-white p-2 text-xs"><span><b>{plan.nombre}</b> · cada {plan.intervalo} {plan.unidad}</span><button type="button" onClick={()=>removeMaintenancePlan(plan.id)} className="font-black text-rose-700">Quitar</button></div>)}</div>
              </details>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-100 font-bold">Cancelar</button>
                <button type="submit" disabled={modalLoading} className="px-5 py-2 rounded-xl bg-primary text-white font-bold shadow-sm">
                  {modalLoading ? 'Guardando...' : 'Guardar Equipo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingEquip && <MachineryEquipmentDetailModal user={user} canEditForms={!user?._rolePreview && !permissionsLoading && can(user,permissions,'formularios.formularios.editar')} onChanged={fetchData}
        canConfigureMeter={!permissionsLoading && canEdit}
        onMeterSaved={reading=>{setViewingEquip(current=>current&&String(current.id)===String(viewingEquip.id)?{...current,horometro_inicial:reading}:current);setMaquinaria(current=>current.map(item=>String(item.id)===String(viewingEquip.id)?{...item,horometro_inicial:reading}:item));}}
        canConfigureDocuments={!permissionsLoading && canConfigure}
        canReadChecklists={!permissionsLoading && can(user,permissions,'formularios.formularios.ver')}
        canDownloadChecklists={!permissionsLoading && can(user,permissions,'formularios.formularios.descargar')}
        companyBranding={companyBranding}
        company={user.empresa}
        canDownload={!permissionsLoading && can(user, permissions, 'maquinaria.uso.descargar') && can(user, permissions, 'maquinaria.fallas.descargar') && can(user, permissions, 'maquinaria.mantenimiento.descargar')}
        equipment={viewingEquip}
        usage={usoList}
        deletePermissions={permissions}
          deletePermissionsLoading={permissionsLoading}
          onReportCorrected={result => setUsoList(current => applyCorrection(current, result))}
          onReportDeleted={id => setUsoList(current => current.filter(item => String(item.id) !== String(id)))}
        failures={fallasList}
        maintenance={mantencionesList}
        canChangeStatus={canEdit}
        statusWork={null}
        onStatusChanged={change=>{const id=String(viewingEquip.id);setViewingEquip(current=>current&&String(current.id)===id?{...current,...change}:current);setMaquinaria(current=>current.map(item=>String(item.id)===id?{...item,...change}:item));}}
        onClose={() => setViewingEquip(null)}
        onUsage={allowed('uso','crear') ? () => { setUsoForm({ equipo_id: String(viewingEquip.id), equipo_patente: viewingEquip.patente || '', obra_nombre: '', fecha: '', horometro_inicial: String(viewingEquip.horometro_inicial || 0), horometro_final: '', combustible_cargado: '0', operador: '', operador_id: '', observaciones: '' }); setViewingEquip(null); setUsoModalOpen(true); } : undefined}
        onFailure={allowed('fallas','crear') ? () => { setFallaForm({ equipo_id: String(viewingEquip.id), fecha: '', severidad: 'Media', detuvo_equipo: true, horas_fuera_servicio: '', descripcion: '', causa: '', solucion: '', responsable: user?.nombre || user?.usuario || '' }); setViewingEquip(null); setFallaModalOpen(true); } : undefined}
        onMaintenance={allowed('mantenimiento','crear') ? () => { setMantencionForm({ equipo_id: String(viewingEquip.id), fecha: '', tipo: 'Preventiva', horometro: '', descripcion: '', costo: '', proveedor: '', responsable: user?.nombre || user?.usuario || '' }); setViewingEquip(null); setMantencionModalOpen(true); } : undefined}
      />}

    </div>
  );
}
