import React, { useEffect, useMemo, useState } from 'react';
import { 
  LogOut, LayoutDashboard, Building2, Users, Truck, ShieldAlert, Settings, Info, Menu, X, Loader2,
  Layers, Handshake, Receipt, Coins, Boxes, BadgeCheck,
  Hammer, ChevronLeft, ChevronRight, Award, ClipboardList, Inbox, Landmark
} from 'lucide-react';
import { supabase,setRolePreviewReadOnly } from './supabaseClient';
import { getAuthenticatedProfile } from './utils/auth';
import { userDisplayName, userInitials } from './utils/notificationCenter';
import {renameWorkScope} from './utils/projectProfile';
import {prefetchEconomicIndicators} from './utils/economicIndicatorsCache';
import { recoverFromStaleChunk } from './utils/staleChunkRecovery';
import useUserPermissions from './utils/useUserPermissions';
import RoleExplorer from './components/RoleExplorer';
import HomeDashboard from './components/HomeDashboard';
import {readRecent, pushRecent} from './utils/recentActivity';
import {moduleHasViewAccess} from './utils/companyPermissions';
import {ENEX_PENDING_PATH, canOpenPersonalFuel} from './utils/enexNavigation';
import {moduleFromSearch, moduleUrl, moduleState, nextModuleEntry, isDashboardPath} from './utils/moduleHistory';
import { BRANDING_COLUMNS, companyLogoSrc, withLegacyLogo } from './utils/companyLogo';

// Cada módulo operativo se descarga solo cuando el usuario lo abre. Esto acelera el ingreso al portal y al dashboard.
// Si Vercel publica una versión nueva mientras el portal está abierto, los archivos con hash de la versión anterior pueden dejar de existir.
// Ante ese caso se recarga una sola vez para obtener los módulos vigentes.
const lazyWithRetry = (importModule, moduleName) => React.lazy(async () => {
  try {
    return await importModule();
  } catch (error) {
    if (recoverFromStaleChunk(error)) {
      return new Promise(() => {});
    }
    console.error(`No fue posible cargar el módulo ${moduleName}:`, error);
    throw error;
  }
});

const Login = lazyWithRetry(() => import('./components/Login'), 'login');
const LandingPage = lazyWithRetry(() => import('./components/LandingPage'), 'landing');
const Obras = lazyWithRetry(() => import('./components/Obras'), 'obras');
const Personal = lazyWithRetry(() => import('./components/Personal'), 'personal');
const Solicitudes = lazyWithRetry(() => import('./components/Solicitudes'), 'solicitudes');
const Maquinaria = lazyWithRetry(() => import('./components/Maquinaria'), 'maquinaria');
const ConfigCorreos = lazyWithRetry(() => import('./components/ConfigCorreos'), 'config-correos');
const PresupuestosPlanif = lazyWithRetry(() => import('./components/PresupuestosPlanif'), 'presupuestos');
const Prevencion = lazyWithRetry(() => import('./components/Prevencion'), 'prevencion');
const CalidadCentro = lazyWithRetry(() => import('./components/CalidadCentro'), 'calidad');
const Facturacion = lazyWithRetry(() => import('./components/FacturacionV2'), 'facturacion');
const BodegaEmpresa = lazyWithRetry(() => import('./components/BodegaEmpresa'), 'bodega');
const RendicionGastos = lazyWithRetry(() => import('./components/RendicionGastos'), 'gastos');
const Acreditaciones = lazyWithRetry(() => import('./components/Acreditaciones'), 'acreditaciones');
const FormulariosCapacitaciones = lazyWithRetry(() => import('./components/FormulariosCapacitaciones'), 'formularios');
const PublicFormFiller = lazyWithRetry(() => import('./components/PublicFormFiller'), 'formulario-publico');
const WorkFormsPortal = lazyWithRetry(() => import('./components/WorkFormsPortal'), 'formularios-obra');
const PublicTrainingFiller = lazyWithRetry(() => import('./components/PublicTrainingFiller'), 'capacitacion-publica');
const PublicSubcontractAcreditacion = lazyWithRetry(() => import('./components/PublicSubcontractAcreditacion'), 'subcontrato-publico');
const SubcontractOperationsPortal = lazyWithRetry(() => import('./components/SubcontractOperationsPortal'), 'operacion-subcontrato');
const PublicSupplierAcreditacion = lazyWithRetry(() => import('./components/PublicSupplierAcreditacion'), 'proveedor-publico');
const PublicReporteDiarioMaquinaria = lazyWithRetry(() => import('./components/MachineryPublicForm'), 'maquinaria-publica');
const PublicEstadoPago = lazyWithRetry(() => import('./components/PublicEstadoPago'), 'estado-pago-publico');
const PublicLibroObra = lazyWithRetry(() => import('./components/PublicLibroObra'), 'libro-obra-publico');
const ClientesPortal = lazyWithRetry(() => import('./components/ClientesPortal'), 'clientes');
const GestionMandante = lazyWithRetry(() => import('./components/GestionMandante'), 'mandante');
const PublicClientePortal = lazyWithRetry(() => import('./components/PublicClientePortal'), 'portal-cliente');
const PublicMandantePortal = lazyWithRetry(() => import('./components/PublicMandantePortal'), 'portal-mandante');
const FloatingOX = lazyWithRetry(() => import('./components/FloatingOX'), 'ox');
// Asistente flotante OX desactivado para todos los usuarios. Cambiar a true para volver a mostrarlo.
const OX_ASSISTANT_ENABLED = false;
const NotificationRecord = lazyWithRetry(() => import('./components/NotificationRecord'), 'notificacion-registro');
const PlatformNotificationCenter = lazyWithRetry(() => import('./components/PlatformNotificationCenter'), 'notificaciones-plataforma');

function ModuleLoader() {
  return (
    <div className="min-h-72 flex flex-col items-center justify-center gap-3 text-slate-500">
      <Loader2 className="w-7 h-7 text-primary animate-spin" />
      <span className="text-xs font-bold">Cargando módulo…</span>
    </div>
  );
}

const moduleGroups = [
  { label: 'Mi espacio', ids: ['solicitudes'] },
  { label: 'Proyectos', ids: ['obras', 'presupuestos'] },
  { label: 'Operación', ids: ['rrhh', 'maquinaria', 'bodega'] },
  { label: 'Control y cumplimiento', ids: ['prevencion', 'formularios_capacitaciones', 'acreditaciones', 'calidad'] },
  { label: 'Administración', ids: ['clientes', 'mandante', 'facturacion', 'gastos'] },
];

function GroupedModuleLinks({ modules, currentModule, onSelect }) {
  return moduleGroups.map(group => {
    const entries = modules.filter(module => group.ids.includes(module.id));
    if (!entries.length) return null;
    return <div key={group.label} className="space-y-1.5">
      <p className="px-3 pt-3 text-[9px] font-black uppercase tracking-[0.14em] text-slate-400">{group.label}</p>
      {entries.map(module => <button key={module.id} onClick={() => onSelect(module)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer text-left ${currentModule === module.id ? 'bg-primary text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}><span className="shrink-0">{module.sidebarIcon}</span><span className="leading-snug flex-1 min-w-0">{module.sidebarTitle || module.title}</span></button>)}
    </div>;
  });
}

function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [selectedCompanyOverride, setSelectedCompanyOverride] = useState(null);
  const [empresasList, setEmpresasList] = useState([]);
  const [path, setPath] = useState(window.location.pathname);

  const navigateTo = (newPath, {replace = false} = {}) => {
    const nextPath = newPath.split('?')[0];
    // Dentro del dashboard el historial lo registra el efecto de módulos,
    // así cada módulo abierto queda como una sola entrada para "Atrás".
    if (!replace && isDashboardPath(nextPath) && isDashboardPath(window.location.pathname)) {
      setPath(nextPath);
      return;
    }
    window.history[replace ? 'replaceState' : 'pushState']({}, '', newPath);
    setPath(nextPath);
  };

  const [currentModule, setCurrentModule] = useState(() => moduleFromSearch(window.location.search));
  const [notificationRequestId, setNotificationRequestId] = useState(null);
  const [companyBranding, setCompanyBranding] = useState(() => {
    try {
      const saved = localStorage.getItem('obraxis_company_branding');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.color_primario) {
          document.documentElement.style.setProperty('--primary-color', parsed.color_primario);
        }
        if (parsed?.color_secundario) {
          document.documentElement.style.setProperty('--primary-color-hover', parsed.color_secundario);
        }
        return parsed;
      }
    } catch {}
    return null;
  });
  const [sidebarOpen, setSidebarOpen] = useState(false); // Mobile drawer toggle
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true); // Desktop sidebar collapse toggle
  const [mobileLayout, setMobileLayout] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const update = () => setMobileLayout(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const [selectedObraName, setSelectedObraName] = useState(null);
  const [oxObra, setOxObra] = useState(null);
  const [oxDestination, setOxDestination] = useState(null);
  // Escuchar popstate: "Atrás" y "Adelante" vuelven al módulo de esa entrada.
  useEffect(() => {
    const handlePopState = () => {
      setPath(window.location.pathname);
      setSelectedObraName(null);
      setCurrentModule(moduleFromSearch(window.location.search));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  // Cada cambio de módulo dentro del dashboard queda en el historial del navegador.
  useEffect(() => {
    if (!user) return;
    const entry = nextModuleEntry(currentModule, window.location);
    if (entry) window.history.pushState(moduleState(currentModule), '', entry);
  }, [currentModule, path, user]);
  const [notificationDetail, setNotificationDetail] = useState(null);
  const [notificationRecord,setNotificationRecord]=useState(null);
  const [mobileNotice,setMobileNotice]=useState(()=>Number(new URLSearchParams(window.location.search).get('aviso_movil')));

  const baseUserContext = useMemo(() => user
    ? (selectedCompanyOverride ? { ...user, empresa: selectedCompanyOverride } : user)
    : null, [selectedCompanyOverride, user]);
  const [roleView,setRoleView]=useState(null);
  const preview=user&&roleView?.ownerId===user.id&&roleView?.role.empresa===user.empresa?roleView:null;
  const switchRole=value=>{setRolePreviewReadOnly(!!value);setRoleView(value?{...value,ownerId:user.id}:null);setCurrentModule('dashboard');setSelectedObraName(null);setModuleSearch('');};
  useEffect(()=>{setRolePreviewReadOnly(!!preview);return ()=>setRolePreviewReadOnly(false);},[!!preview]);
  const {permissions:actualPermissions,loading:modulePermissionsLoading,navigation}=useUserPermissions(baseUserContext);
  const modulePermissions=preview?.role.permisos|| (preview?{}:actualPermissions);
  const activeUserContext=useMemo(()=>!baseUserContext?null:preview?{...baseUserContext,rol:preview.role.nombre,rol_base:preview.role.rol_base||preview.role.nombre,permisos:preview.role.permisos||{},modulos:preview.nav.modulos.join(','),submenus:preview.nav.submenus.join(','),_hereda_accesos_rol:true,_rolePreview:true}:{...baseUserContext,...navigation},[baseUserContext,navigation,preview]);

  // Bandeja de avisos que comparte el centro de notificaciones con la pantalla de inicio.
  const [inboxItems, setInboxItems] = useState([]);
  const [recents, setRecents] = useState([]);
  // "Continuar donde quedaste": últimos módulos y obras abiertos en este navegador.
  useEffect(() => { setRecents(readRecent(user?.id)); }, [user?.id]);
  useEffect(() => {
    if (!user?.id || preview || ['dashboard', 'admin', 'combustibles'].includes(currentModule)) return;
    setRecents(pushRecent(user.id, { type: 'module', id: currentModule }));
  }, [currentModule, user?.id, preview]);
  useEffect(() => {
    if (!user?.id || preview || currentModule !== 'obras' || !oxObra?.nombre) return;
    setRecents(pushRecent(user.id, { type: 'obra', id: oxObra.nombre }));
  }, [oxObra?.nombre, currentModule, user?.id, preview]);

  // Favoritos guardados en localStorage
  const [favorites, setFavorites] = useState(() => {
    const saved = localStorage.getItem('obraxis_favorites');
    return saved ? JSON.parse(saved) : [];
  });
  const [moduleSearch, setModuleSearch] = useState('');
  const [runtimeConfig, setRuntimeConfig] = useState({ mantenimiento_activo: false, mensaje_mantenimiento: '' });

  useEffect(() => {
    let active = true;
    supabase.functions.invoke('runtime-config', { body: {} }).then(({ data }) => {
      if (active && data?.data) setRuntimeConfig(data.data);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  // Restaurar y validar la sesión administrada por Supabase Auth.
  useEffect(() => {
    let active = true;

    const clearLocalUser = () => {
      localStorage.removeItem('obraxis_user');
      if (active) {setRoleView(null);setUser(null);}
    };

    const restoreSession = async () => {
      try {
        // getUser validates the token with Supabase Auth before protected UI is shown.
        const { data, error } = await supabase.auth.getUser();
        if (error || !data.user) return clearLocalUser();
        const profile = await getAuthenticatedProfile(data.user);
        if (active) setUser(profile);
      } catch (error) {
        console.error('No se pudo restaurar la sesión:', error);
        clearLocalUser();
      } finally {
        if (active) setAuthLoading(false);
      }
    };

    restoreSession();
    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') clearLocalUser();
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Precargar los indicadores antes de abrir formularios; refresco sin bloquear la UI.
  useEffect(()=>{
    if(!user?.id)return;
    void prefetchEconomicIndicators();
    const timer=setInterval(()=>{void prefetchEconomicIndicators();},30*60*1000);
    return ()=>clearInterval(timer);
  },[user?.id]);

  // Cargar lista de empresas si el usuario es superusuario
  useEffect(() => {
    const rBase = (user?.rol_base || user?.rol || 'Inspector').toLowerCase();
    if (user && user.empresa === 'Obraxis' && rBase === 'superusuario') {
      async function fetchCompanies() {
        try {
          const { data } = await supabase.from('config_empresa').select('empresa');
          if (data) {
            setEmpresasList(data.map(d => d.empresa));
          }
        } catch (e) {
          console.error('Error al cargar empresas:', e);
        }
      }
      fetchCompanies();
    } else {
      setEmpresasList([]);
      setSelectedCompanyOverride(null);
    }
  }, [user]);

  // Cargar identidad visual de la empresa activa
  useEffect(() => {
    const company = activeUserContext?.empresa;
    if (!company) return;
    let active = true;
    async function fetchBranding() {
      try {
        // El logo se lee como URL de Storage; `logo_base64` sólo se consulta
        // mientras la empresa no tenga su logo trasladado.
        const { data: brandData, error: brandErr } = await supabase
          .from('config_empresa')
          .select(`${BRANDING_COLUMNS}, modulos_activos, submenus_activos`)
          .eq('empresa', company)
          .maybeSingle();
        if (brandErr) throw brandErr;
        const data = await withLegacyLogo(supabase, company, brandData);

        if (!active) return;
        if (data) {
          setCompanyBranding(data);
          try { localStorage.setItem('obraxis_company_branding', JSON.stringify(data)); } catch{}
          document.documentElement.style.setProperty('--primary-color', data.color_primario || '#1e3a8a');
          document.documentElement.style.setProperty('--primary-color-hover', data.color_secundario || '#1d4ed8');
        } else {
          setCompanyBranding(null);
          document.documentElement.style.setProperty('--primary-color', '#1e3a8a');
          document.documentElement.style.setProperty('--primary-color-hover', '#1d4ed8');
        }
      } catch (err) {
        console.error('Error al cargar branding en App:', err);
      }
    }
    fetchBranding();
    const refreshBranding = event => {
      if (!event.detail?.empresa || event.detail.empresa === company) void fetchBranding();
    };
    window.addEventListener('obraxis:permissions-updated', refreshBranding);
    return () => {
      active = false;
      window.removeEventListener('obraxis:permissions-updated', refreshBranding);
    };
  }, [activeUserContext?.empresa]);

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

  const handleLoginSuccess = (userData) => {
    const destination = moduleFromSearch(window.location.search);
    setUser(userData);
    localStorage.setItem('obraxis_user', JSON.stringify(userData));
    setCurrentModule(destination);
    setSelectedObraName(null);
    // Reemplaza la entrada del login para que "Atrás" no vuelva a esa pantalla.
    navigateTo(moduleUrl(destination), {replace: true});
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setRoleView(null);setUser(null);
    localStorage.removeItem('obraxis_user');
    setCurrentModule('dashboard');
    setSelectedObraName(null);
    navigateTo('/');
  };

  // Abrir un pendiente desde el inicio lo marca como leído, igual que desde la campana.
  const openAttentionItem = (notification) => {
    if (!notification.leida_at && activeUserContext?.id) {
      setInboxItems(items => items.map(item => item.id === notification.id ? { ...item, leida_at: new Date().toISOString() } : item));
      supabase.functions.invoke('notificaciones-moviles', { body: { action: 'read', perfil_id: activeUserContext.id, client_channel: 'web', entrega_id: notification.id } })
        .then(() => window.dispatchEvent(new Event('obraxis:notifications')))
        .catch(() => {});
    }
    openNotificationDestination(notification);
  };

  const openNotificationDestination = (notification) => {
    if(notification?.payload?.has_record){setNotificationRecord(notification);return;}
    if(notification?.evento_codigo==='enex_pendiente'){setCurrentModule('combustibles');navigateTo(ENEX_PENDING_PATH);return;}
    if(notification?.evento_codigo==='rrhh_imputacion_pendiente'){setCurrentModule('rrhh');navigateTo('/dashboard');return;}
    if(notification?.evento_codigo==='gastos_imputacion_pendiente'){setCurrentModule('gastos');navigateTo('/dashboard');return;}
    if(notification?.evento_codigo==='maquinaria_imputacion_pendiente'){setCurrentModule('maquinaria');navigateTo('/dashboard');return;}
    const code = String(notification?.evento_codigo || '').toLowerCase();
    // Mi propio cumplimiento pendiente se completa desde Inicio, tenga o no el módulo de Prevención.
    if (code === 'prevencion_cumplimiento_pendiente' && Number(notification?.payload?.usuario_id) === Number(activeUserContext?.id)) { setSelectedObraName(null); setCurrentModule('dashboard'); navigateTo('/dashboard'); return; }
    if (notification?.payload?.operational_event) {
      setSelectedObraName(notification.obra_nombre);
      setCurrentModule('obras');
      setNotificationDetail(notification);
      setOxDestination(notification.payload.sesion_id ? 'avance' : code.startsWith('obra_alerta_') ? 'estadisticas:costos' : code==='obra_reporte_maquinaria' ? 'maquinaria' : 'estadisticas:resumen');
      navigateTo('/dashboard'); return;
    }
    if(code==='maquinaria_termino_obra'){setSelectedObraName(notification.obra_nombre);setCurrentModule('obras');setOxDestination('maquinaria');navigateTo('/dashboard');return;}
    if (code.startsWith('solicitudes_')) { setNotificationRequestId(notification?.payload?.solicitud_id || null); setCurrentModule('solicitudes'); navigateTo('/dashboard'); return; }
    const module = code.startsWith('maquinaria_') || code.startsWith('mantenimiento_') ? 'maquinaria'
      : code.startsWith('rrhh_') || code.startsWith('personal_') ? 'rrhh'
      : code.startsWith('prevencion_') || code.startsWith('cumplimiento_') ? 'prevencion'
      : code.startsWith('calidad_') || code.startsWith('rdi_') || code.startsWith('nc_') ? 'calidad'
      : code.startsWith('acreditacion_') ? 'acreditaciones'
      : code.startsWith('bodega_') ? 'bodega'
      : code.startsWith('facturacion_') || code.startsWith('dte_') ? 'facturacion'
      : code.startsWith('gastos_') ? 'gastos'
      : 'obras';
    setSelectedObraName(notification?.obra_nombre || null);
    setCurrentModule(module);
    navigateTo('/dashboard');
  };

  useEffect(()=>{
    const delivery=mobileNotice;
    if(!activeUserContext?.id||preview||!Number.isSafeInteger(delivery)||delivery<=0)return;
    let active=true;
    supabase.functions.invoke('notificaciones-moviles',{body:{action:'detail',perfil_id:activeUserContext.id,client_channel:'mobile',entrega_id:delivery}}).then(({data,error})=>{
      if(!active)return;
      setMobileNotice(null);
      if(error||data?.error){setNotificationDetail({asunto:'No se pudo abrir el aviso',payload:{detalle:data?.error||'Comprueba que ingresaste con la empresa y el usuario destinatario.'}});return;}
      openNotificationDestination({...data.data,_channel:'mobile'});
    }).catch(()=>{if(active){setMobileNotice(null);setNotificationDetail({asunto:'No se pudo abrir el aviso',payload:{detalle:'No fue posible consultar el registro. Vuelve a abrir el aviso para reintentar.'}});}});
    return()=>{active=false;};
  },[activeUserContext?.id,activeUserContext?.empresa,preview,mobileNotice]);

  // Detectar si se está accediendo a un formulario o capacitación pública de prevención a través de la URL
  const urlParams = new URLSearchParams(window.location.search);
  const publicAsistenciaToken = urlParams.get('asistencia');
  const publicEquipoArriendo = urlParams.get('maquinaria_token') || urlParams.get('arriendo_qr') || urlParams.get('reporte_diario_equipo');
  const publicEstadoPagoToken = urlParams.get('estado_pago');
  const publicLibroObraToken = urlParams.get('libro_obra');
  const publicClienteToken = urlParams.get('cliente_portal');
  const publicMandanteToken = urlParams.get('mandante_portal');
  // Los QR antiguos apuntan a la raíz y los nuevos a /login. En ambos casos
  // se abre directamente el marcaje, nunca el landing comercial.
  if (publicAsistenciaToken) {
    return <React.Suspense fallback={<ModuleLoader />}><Login onLoginSuccess={handleLoginSuccess} onBackHome={() => navigateTo('/')} /></React.Suspense>;
  }
  if (publicMandanteToken) {
    return <React.Suspense fallback={<ModuleLoader />}><PublicMandantePortal token={publicMandanteToken} /></React.Suspense>;
  }
  if (publicClienteToken) {
    return <React.Suspense fallback={<ModuleLoader />}><PublicClientePortal token={publicClienteToken} /></React.Suspense>;
  }
  if (publicLibroObraToken) {
    return <React.Suspense fallback={<ModuleLoader />}><PublicLibroObra token={publicLibroObraToken} /></React.Suspense>;
  }
  if (publicEstadoPagoToken) {
    return <React.Suspense fallback={<ModuleLoader />}><PublicEstadoPago token={publicEstadoPagoToken} role={urlParams.get('rol_ep') === 'aprobacion' ? 'aprobacion' : 'revision'} /></React.Suspense>;
  }
  if (publicEquipoArriendo) {
    return <React.Suspense fallback={<ModuleLoader />}><PublicReporteDiarioMaquinaria token={publicEquipoArriendo} /></React.Suspense>;
  }

  const publicFormToken = urlParams.get('prevencion_form');
  if(urlParams.get('formularios_obra'))return <React.Suspense fallback={<ModuleLoader/>}><WorkFormsPortal token={urlParams.get('formularios_obra')}/></React.Suspense>;
  if (publicFormToken) {
    return <React.Suspense fallback={<ModuleLoader />}><PublicFormFiller formToken={publicFormToken} /></React.Suspense>;
  }
  const publicTrainingToken = urlParams.get('prevencion_capacitacion');
  if (publicTrainingToken) {
    return <React.Suspense fallback={<ModuleLoader />}><PublicTrainingFiller trainingToken={publicTrainingToken} /></React.Suspense>;
  }

  // Los enlaces de subcontratistas y de proveedores llevan el token en `token`.
  const publicSubcontractToken = urlParams.get('acreditacion_token') || (urlParams.get('acreditacion_subcontrato') || urlParams.get('acreditacion_proveedor') ? urlParams.get('token') : null);
  const publicSubcontractOperationToken = urlParams.get('subcontrato_operacion');
  const publicSubcontractEmpresa = urlParams.get('acreditacion_subcontrato');
  const publicSupplierEmpresa = urlParams.get('acreditacion_proveedor');

  if (publicSubcontractOperationToken) {
    return <React.Suspense fallback={<ModuleLoader/>}><SubcontractOperationsPortal token={publicSubcontractOperationToken}/></React.Suspense>;
  }
  if (publicSupplierEmpresa || (publicSubcontractToken && urlParams.get('type') === 'proveedor')) {
    return <React.Suspense fallback={<ModuleLoader />}><PublicSupplierAcreditacion token={publicSubcontractToken} companyNameParam={publicSupplierEmpresa} /></React.Suspense>;
  }
  if (publicSubcontractToken || publicSubcontractEmpresa) {
    return <React.Suspense fallback={<ModuleLoader />}><PublicSubcontractAcreditacion token={publicSubcontractToken} companyNameParam={publicSubcontractEmpresa} /></React.Suspense>;
  }

  // --- CONTROL DE RUTAS OFICIAL OBRAXIS ---
  const rawPath = (path || '').toLowerCase();
  const normalizedPath = rawPath.endsWith('/') && rawPath.length > 1 ? rawPath.slice(0, -1) : rawPath;

  if (authLoading) return <ModuleLoader />;

  // La portada y /login ofrecen el mismo acceso a la plataforma.
  if (['', '/', '/home', '/login'].includes(normalizedPath) || normalizedPath.endsWith('/index.html')) {
    return (
      <React.Suspense fallback={<ModuleLoader />}><Login
        onLoginSuccess={handleLoginSuccess}
        onBackHome={() => navigateTo('/landing')}
      /></React.Suspense>
    );
  }

  // La presentación comercial sigue disponible mediante /landing.
  if (normalizedPath === '/landing') {
    return (
      <React.Suspense fallback={<ModuleLoader />}><LandingPage
        user={user}
        onGoToLogin={() => navigateTo('/login')}
        onGoToDashboard={() => navigateTo('/dashboard')}
      /></React.Suspense>
    );
  }

  // 3. Ruta /dashboard o submódulos (Entorno de Trabajo de Proyectos)
  // Si el usuario intenta acceder al dashboard sin iniciar sesión, ir a /login
  if (!user) {
    return <React.Suspense fallback={<ModuleLoader />}><Login onLoginSuccess={handleLoginSuccess} onBackHome={() => navigateTo('/')} /></React.Suspense>;
  }

  const isGlobalObraxisAdmin = user.empresa === 'Obraxis' && ['superusuario', 'superadmin'].includes(String(user.rol_base || user.rol || '').toLowerCase());
  if (runtimeConfig.mantenimiento_activo && !isGlobalObraxisAdmin) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6"><div className="w-full max-w-lg rounded-3xl bg-white p-8 text-center shadow-2xl"><div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600"><Hammer className="h-8 w-8" /></div><h1 className="mt-5 text-2xl font-black text-slate-900">Mejoras programadas</h1><p className="mt-3 text-sm leading-relaxed text-slate-600">{runtimeConfig.mensaje_mantenimiento || 'Estamos realizando mejoras programadas. Intenta nuevamente en unos minutos.'}</p><p className="mt-5 text-xs text-slate-400">{runtimeConfig.correo_soporte ? `Soporte: ${runtimeConfig.correo_soporte}` : 'Equipo Obraxis'}</p><button type="button" onClick={handleLogout} className="mt-6 rounded-xl bg-slate-950 px-5 py-3 text-xs font-black text-white">Cerrar sesión</button></div></div>;
  }

  // Parsear módulos permitidos del usuario
  const modulosPermitidos = activeUserContext.modulos
    ? activeUserContext.modulos.split(',').map((m) => m.trim().toLowerCase())
    : [];

  // Módulos habilitados para la empresa actual (Obraxis siempre tiene todos los módulos habilitados)
  const modulosActivosEmpresa = (companyBranding && companyBranding.modulos_activos && user.empresa !== 'Obraxis')
    ? companyBranding.modulos_activos.split(',').map(m => m.trim().toLowerCase()).filter(Boolean)
    : null; // Si es nulo o es Obraxis, por defecto todos están habilitados para la empresa

  const allModulesList = [
    {
      id: 'obras',
      tone: 'blue',
      title: 'Proyectos y Obras Activas',
      description: 'Control diario de producción, asistencia, maquinaria e inventario en faena.',
      icon: <Building2 className="w-5 h-5" />,
      sidebarIcon: <Building2 className="w-4 h-4" />,
      action: () => { setSelectedObraName(null); setCurrentModule('obras'); }
    },
    {
      id: 'rrhh',
      tone: 'violet',
      title: 'Recursos Humanos',
      description: 'Control de personal, asignación de trabajadores a proyectos y fichas.',
      icon: <Users className="w-5 h-5" />,
      sidebarIcon: <Users className="w-4 h-4" />,
      action: () => { setSelectedObraName(null); setCurrentModule('rrhh'); }
    },
    {
      id: 'maquinaria',
      tone: 'amber',
      title: 'Gestión de Maquinaria',
      description: 'Alta de equipos, asignación directa, disponibilidad y requerimientos.',
      icon: <Truck className="w-5 h-5" />,
      sidebarIcon: <Truck className="w-4 h-4" />,
      action: () => { setSelectedObraName(null); setCurrentModule('maquinaria'); }
    },
    {
      id: 'prevencion',
      tone: 'rose',
      title: 'Prevención, Calidad y Medio Ambiente',
      description: 'Reportes de seguridad, observaciones en terreno y control de incidentes.',
      icon: <ShieldAlert className="w-5 h-5" />,
      sidebarIcon: <ShieldAlert className="w-4 h-4" />,
      action: () => { setSelectedObraName(null); setCurrentModule('prevencion'); }
    },
    {
      id: 'formularios_capacitaciones',
      tone: 'cyan',
      title: 'Formularios y Capacitaciones',
      sidebarTitle: 'Formularios y Capacitación',
      description: 'Gestor dinámico de formularios, listas de chequeo, charlas de seguridad y capacitaciones.',
      icon: <ClipboardList className="w-5 h-5" />,
      sidebarIcon: <ClipboardList className="w-4 h-4" />,
      action: () => { setSelectedObraName(null); setCurrentModule('formularios_capacitaciones'); }
    },
    {
      id: 'acreditaciones',
      tone: 'emerald',
      title: 'Acreditaciones',
      description: 'Gestión de acreditaciones de personal y maquinaria para ingreso a faenas.',
      icon: <BadgeCheck className="w-5 h-5" />,
      sidebarIcon: <BadgeCheck className="w-4 h-4" />,
      action: () => { setSelectedObraName(null); setCurrentModule('acreditaciones'); }
    },
    {
      id: 'calidad',
      tone: 'indigo',
      title: 'Calidad Global',
      description: 'Centro de calidad: estado de todas las obras, especialidades y su configuración.',
      icon: <Award className="w-5 h-5" />,
      sidebarIcon: <Award className="w-4 h-4" />,
      action: () => { setSelectedObraName(null); setCurrentModule('calidad'); }
    },
    {
      id: 'bodega',
      tone: 'orange',
      title: 'Bodega e Inventario',
      description: 'Control de inventario, stock mínimo, entradas y salidas de herramientas.',
      icon: <Boxes className="w-5 h-5" />,
      sidebarIcon: <Boxes className="w-4 h-4" />,
      action: () => { setSelectedObraName(null); setCurrentModule('bodega'); }
    },
    {
      id: 'presupuestos',
      tone: 'teal',
      title: 'Presupuestos',
      description: 'Gestión de estimaciones de costos, diagramas Gantt y recursos del proyecto.',
      icon: <Layers className="w-5 h-5" />,
      sidebarIcon: <Layers className="w-4 h-4" />,
      action: () => { setSelectedObraName(null); setCurrentModule('presupuestos'); }
    },
    {
      id: 'clientes',
      tone: 'sky',
      title: 'Gestión de Clientes',
      description: 'Seguimiento de relaciones comerciales, contactos y propuestas.',
      icon: <Handshake className="w-5 h-5" />,
      sidebarIcon: <Handshake className="w-4 h-4" />,
      action: () => { setSelectedObraName(null); setCurrentModule('clientes'); }
    },
    {
      id: 'mandante',
      tone: 'slate',
      title: 'Gestión del Mandante',
      description: 'Control contractual para mandantes y propietarios, con empresas conectadas, portales externos y acreditaciones.',
      icon: <Landmark className="w-5 h-5" />,
      sidebarIcon: <Landmark className="w-4 h-4" />,
      action: () => { setSelectedObraName(null); setCurrentModule('mandante'); }
    },
    {
      id: 'facturacion',
      tone: 'green',
      title: 'Facturación Electrónica',
      description: 'Emisión de facturas electrónicas, control tributario y cobros integrados.',
      icon: <Receipt className="w-5 h-5" />,
      sidebarIcon: <Receipt className="w-4 h-4" />,
      action: () => { setSelectedObraName(null); setCurrentModule('facturacion'); }
    },
    {
      id: 'gastos',
      tone: 'yellow',
      title: 'Rendición de Gastos',
      description: 'Control y aprobación de rendiciones, caja chica e informes de viáticos.',
      icon: <Coins className="w-5 h-5" />,
      sidebarIcon: <Coins className="w-4 h-4" />,
      action: () => { setSelectedObraName(null); setCurrentModule('gastos'); }
    }
  ];

  const visibleModules = allModulesList.filter(m => {
    if(!moduleHasViewAccess(activeUserContext,modulePermissions,m.id))return false;
    // 1. Filtrar por permisos del usuario
    const permitidoUsuario = modulosPermitidos.includes(m.id) || (user.rol_base || user.rol || 'Inspector').toLowerCase() === 'superusuario';
    if (!permitidoUsuario) return false;

    // 2. Si el rol es superusuario global de Obraxis, tiene acceso a todo de todas formas
    if ((user.rol_base || user.rol || 'Inspector').toLowerCase() === 'superusuario' && user.empresa === 'Obraxis') return true;

    // 3. Filtrar por módulos habilitados para la empresa (el módulo 'admin' siempre está activo para el Panel de Control)
    if (m.id === 'admin') return true;
    if (modulosActivosEmpresa) {
      return modulosActivosEmpresa.includes(m.id);
    }
    return true;
  });
  visibleModules.unshift({ id: 'solicitudes', tone: 'fuchsia', title: 'Mis solicitudes', description: 'Solicitar recursos, responder y consultar tu historial.', icon: <Inbox className="w-5 h-5"/>, sidebarIcon: <Inbox className="w-4 h-4"/>, action: () => setCurrentModule('solicitudes') });
  const canAccessAdmin=(modulosPermitidos.includes('admin') || (user.rol_base || user.rol || '').toLowerCase()==='superusuario') && moduleHasViewAccess(activeUserContext,modulePermissions,'admin');
  const personalFuelAccess = canOpenPersonalFuel(activeUserContext, Boolean(preview));
  const canAccessCurrentModule=currentModule==='dashboard' || (currentModule==='combustibles'?personalFuelAccess:currentModule==='admin'?canAccessAdmin:visibleModules.some(module=>module.id===currentModule));

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-800 font-sans">
      {notificationRecord && <React.Suspense fallback={null}><NotificationRecord user={activeUserContext} notification={notificationRecord} onClose={()=>setNotificationRecord(null)}/></React.Suspense>}
      {notificationDetail && <div role="dialog" aria-modal="true" aria-label="Detalle del aviso" className="fixed inset-0 z-[10001] bg-slate-950/50 flex items-center justify-center p-4" onClick={()=>setNotificationDetail(null)}><section className="bg-white rounded-2xl p-6 max-w-xl w-full shadow-xl" onClick={e=>e.stopPropagation()}><h2 className="font-bold text-lg">{notificationDetail.asunto}</h2><p className="text-sm text-slate-500 mt-2">{notificationDetail.obra_nombre} · {new Date(notificationDetail.created_at).toLocaleString('es-CL')}</p><p className="whitespace-pre-wrap text-sm leading-6 my-5">{String(notificationDetail.payload?.detalle||'')}</p><p className="text-xs text-slate-500 mb-4">Información al momento del aviso. En la obra puedes consultar el estado actualizado.</p><button autoFocus className="rounded-xl bg-indigo-900 text-white font-bold px-4 py-2" onClick={()=>setNotificationDetail(null)}>Ver obra</button></section></div>}
      
      {/* SIDEBAR NAVIGATION (Desktop) */}
      <aside className={`hidden md:flex flex-col bg-white border-r border-slate-200 fixed inset-y-0 left-0 z-40 transition-all duration-300 ${
        desktopSidebarOpen ? 'w-64' : 'w-0 overflow-hidden border-r-0'
      }`}>
        
        {/* Brand/Logo Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2 min-h-[73px]">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <img 
              src={companyLogoSrc(companyBranding) || '/brand/obraxis-primary.png'}
              className="w-10 h-10 object-contain shrink-0" 
              alt="Obraxis Icon" 
            />
            <div className="flex flex-col min-w-0">
              <span className="text-slate-800 font-extrabold text-[13px] tracking-wide uppercase leading-tight">Obraxis</span>
              <span className="text-slate-400 font-black text-[9px] uppercase tracking-wider truncate leading-none mt-0.5">
                {activeUserContext?.empresa || 'Obraxis'}
              </span>
            </div>
          </div>
          <button
            onClick={() => setDesktopSidebarOpen(false)}
            title="Ocultar menú lateral"
            className="p-1.5 hover:bg-slate-200 rounded-xl text-slate-400 hover:text-slate-600 transition cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Cambiador de Empresa para Superusuario Obraxis (Escritorio) */}
        {user && user.empresa === 'Obraxis' && (user.rol_base || user.rol || 'Inspector').toLowerCase() === 'superusuario' && empresasList.length > 0 && (
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 space-y-1.5 animate-in fade-in duration-200">
            <div className="flex items-center gap-1.5 text-[9px] font-extrabold text-slate-500 uppercase tracking-wider">
              <Building2 className="w-3.5 h-3.5 text-primary" />
              <span>Trabajar en Empresa</span>
            </div>
            <select
              value={selectedCompanyOverride || 'Obraxis'}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedCompanyOverride(val === 'Obraxis' ? null : val);
              }}
              className="w-full bg-white border border-slate-250 rounded-xl p-2 text-xs font-bold text-slate-800 focus:outline-none focus:border-primary cursor-pointer shadow-2xs"
            >
              <option value="Obraxis">Obraxis (Global)</option>
              {empresasList.filter(c => c !== 'Obraxis').map((c, idx) => (
                <option key={idx} value={c}>{c}</option>
              ))}
            </select>
          </div>
        )}

        {/* User Info Card */}
        <div className="p-4 border-b border-slate-100 flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-primary text-white flex items-center justify-center font-bold text-xs uppercase shadow-sm">
            {userInitials(user)}
          </div>
          <div className="flex-1 overflow-hidden">
            <h4 className="text-xs font-bold text-slate-800 truncate" title={userDisplayName(user)}>{userDisplayName(user)}</h4>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider truncate">{user.rol}</p>
          </div>
          {!preview&&!mobileLayout&&<React.Suspense fallback={null}><PlatformNotificationCenter user={activeUserContext} onNavigate={openNotificationDestination} onItems={setInboxItems}/></React.Suspense>}
        </div>

        {/* Menu Navigation Links */}
        {personalFuelAccess&&<button className="mx-4 my-2 rounded-xl border p-2 text-sm font-bold" onClick={()=>{setCurrentModule('combustibles');navigateTo(ENEX_PENDING_PATH);}}>Mis combustibles</button>}
        <RoleExplorer key={user.id+':'+user.empresa} user={user} name={preview?.role.nombre||''} onChange={switchRole}/>
        <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
          {/* Dashboard/Inicio */}
          <button
            onClick={() => {
              setSelectedObraName(null);
              setCurrentModule('dashboard');
            }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              currentModule === 'dashboard'
                ? 'bg-primary text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard</span>
          </button>

          <div className="border-t border-slate-150 my-2" />

          {/* Listado plano de módulos dinámicos */}
          <GroupedModuleLinks modules={visibleModules.filter(m => m.id !== 'admin')} currentModule={currentModule} onSelect={module => module.action()} />

          {/* Panel de Administración en la base si corresponde */}
          {canAccessAdmin && (
            <>
              <div className="border-t border-slate-150 my-2" />
              <button
                onClick={() => {
                  setSelectedObraName(null);
                  setCurrentModule('admin');
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  currentModule === 'admin'
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Settings className="w-4 h-4" />
                <span>Panel de Control</span>
              </button>
            </>
          )}
        </nav>

        {/* Logout at bottom */}
        <div className="p-4 border-t border-slate-100">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-red-650 hover:bg-red-50 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      {/* Floating button to restore desktop sidebar */}
      {!desktopSidebarOpen && (
        <button
          onClick={() => setDesktopSidebarOpen(true)}
          title="Mostrar menú lateral"
          className="hidden md:flex items-center justify-center w-10 h-10 bg-white border border-slate-200 rounded-r-xl shadow-md fixed bottom-6 left-0 z-50 text-slate-600 hover:text-slate-900 transition-all hover:pl-2 cursor-pointer border-l-0"
        >
          <ChevronRight className="w-5 h-5 text-primary" />
        </button>
      )}

      {/* MOBILE HEADER & DRAWER SIDEBAR */}
      <div className={`flex-1 flex flex-col min-h-screen transition-all duration-300 ${
        desktopSidebarOpen ? 'md:pl-64' : 'md:pl-0'
      }`}>
        <header className="md:hidden bg-primary text-white p-4 flex justify-between items-center shadow-md z-30 transition-all">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setSidebarOpen(true)}
              className="p-1 hover:bg-white/10 rounded-xl cursor-pointer transition"
            >
              <Menu className="w-6 h-6 text-white" />
            </button>
            <h1 className="text-sm font-bold text-white uppercase tracking-wider">Obraxis</h1>
          </div>
          <div className="flex items-center gap-2">
            {!preview&&mobileLayout&&<React.Suspense fallback={null}><PlatformNotificationCenter compact user={activeUserContext} onNavigate={openNotificationDestination} onItems={setInboxItems}/></React.Suspense>}
            <span className="text-[10px] font-bold bg-white/15 px-2.5 py-1 rounded-full uppercase">{activeUserContext?.empresa || 'Obraxis'}</span>
          </div>
        </header>

        {/* Mobile Slide-over Drawer */}
        {sidebarOpen && (
          <>
            {/* Backdrop */}
            <div 
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 md:hidden"
              onClick={() => setSidebarOpen(false)}
            />
            {/* Sidebar drawer content */}
            <aside className="fixed inset-y-0 left-0 w-64 bg-white z-50 flex flex-col shadow-2xl animate-in slide-in-from-left duration-200 md:hidden">
              <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img 
                    src={companyLogoSrc(companyBranding) || '/brand/obraxis-primary.png'}
                    className="w-8 h-8 object-contain shrink-0" 
                    alt="Obraxis Icon" 
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="text-slate-800 font-extrabold text-[12px] tracking-wide uppercase leading-tight">Obraxis</span>
                    <span className="text-slate-400 font-black text-[8px] uppercase tracking-wider truncate leading-none mt-0.5">
                      {activeUserContext?.empresa || 'Obraxis'}
                    </span>
                  </div>
                </div>
                <button onClick={() => setSidebarOpen(false)} className="p-1 hover:bg-slate-200 rounded-xl cursor-pointer">
                  <X className="w-5 h-5 text-slate-500" />
                </button>
              </div>

              {/* Cambiador de Empresa para Superusuario Obraxis (Móvil) */}
              {user && user.empresa === 'Obraxis' && (user.rol_base || user.rol || 'Inspector').toLowerCase() === 'superusuario' && empresasList.length > 0 && (
                <div className="p-4 border-b border-slate-100 bg-slate-50/50 space-y-1 animate-in fade-in duration-200">
                  <div className="flex items-center gap-1.5 text-[8.5px] font-extrabold text-slate-500 uppercase tracking-wider">
                    <Building2 className="w-3.5 h-3.5 text-primary" />
                    <span>Trabajar en Empresa</span>
                  </div>
                  <select
                    value={selectedCompanyOverride || 'Obraxis'}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedCompanyOverride(val === 'Obraxis' ? null : val);
                    }}
                    className="w-full bg-white border border-slate-200 rounded-xl p-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:border-primary cursor-pointer shadow-2xs"
                  >
                    <option value="Obraxis">Obraxis (Global)</option>
                    {empresasList.filter(c => c !== 'Obraxis').map((c, idx) => (
                      <option key={idx} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* User info */}
              <div className="p-4 border-b border-slate-100 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-primary text-white flex items-center justify-center font-bold text-xs uppercase">
                  {userInitials(user)}
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-slate-800 truncate">{userDisplayName(user)}</h4>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{user.rol}</p>
                </div>
              </div>

              {/* Navigation links */}
              <RoleExplorer key={user.id+':'+user.empresa} user={user} name={preview?.role.nombre||''} onChange={switchRole}/>
              <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
                <button
                  onClick={() => {
                    setSelectedObraName(null);
                    setCurrentModule('dashboard');
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    currentModule === 'dashboard'
                      ? 'bg-primary text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Dashboard</span>
                </button>

                <div className="border-t border-slate-150 my-2" />

                {/* Módulos en formato plano */}
                <GroupedModuleLinks modules={visibleModules.filter(m => m.id !== 'admin')} currentModule={currentModule} onSelect={module => { module.action(); setSidebarOpen(false); }} />

                {canAccessAdmin && (
                  <>
                    <div className="border-t border-slate-150 my-2" />
                    <button
                      onClick={() => {
                        setSelectedObraName(null);
                        setCurrentModule('admin');
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        currentModule === 'admin'
                          ? 'bg-primary text-white shadow-sm'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Settings className="w-4 h-4" />
                      <span>Panel de Control</span>
                    </button>
                  </>
                )}
              </nav>

              <div className="p-4 border-t border-slate-100">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-red-650 hover:bg-red-50 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Cerrar Sesión</span>
                </button>
              </div>
            </aside>
          </>
        )}

        {/* MAIN PANEL CONTENT (Desktop & Mobile) */}
        <main className="p-3 sm:p-5 lg:p-8 flex-1 max-w-7xl w-full mx-auto space-y-5 sm:space-y-6">
          {preview&&<div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><div><strong>Ver como {preview.role.nombre} · Solo lectura</strong><p className="mt-1 text-xs">Esta vista no permite crear, editar, eliminar ni enviar registros. Tu sesión sigue siendo la de administrador.</p></div><button type="button" onClick={()=>switchRole(null)} className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-bold">Volver a mi rol</button></div>}
          <React.Suspense fallback={<ModuleLoader />}>
          {currentModule!=='dashboard' && modulePermissionsLoading ? <ModuleLoader/> : !canAccessCurrentModule ? <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">Este módulo no está habilitado para tu empresa o perfil. <button type="button" onClick={()=>setCurrentModule('dashboard')} className="ml-2 font-bold underline">Volver al inicio</button></div> : currentModule === 'dashboard' ? (
            <HomeDashboard
              user={activeUserContext}
              empresa={activeUserContext?.empresa}
              modules={visibleModules}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              search={moduleSearch}
              onSearch={setModuleSearch}
              notifications={preview ? [] : inboxItems}
              onOpenNotification={openAttentionItem}
              onShowAllNotifications={() => window.dispatchEvent(new Event('obraxis:open-notifications'))}
              recents={recents}
              onOpenObra={(name) => { setSelectedObraName(name); setCurrentModule('obras'); }}
            />
          ) : currentModule === 'solicitudes' ? (
            <Solicitudes key={`${activeUserContext.empresa}:${activeUserContext.id}`} user={activeUserContext} initialRequestId={notificationRequestId}/>
          ) : currentModule === 'obras' ? (
            <Obras 
              user={activeUserContext} 
              onBack={() => {
                setSelectedObraName(null);
                setCurrentModule('dashboard');
              }} 
              initialObraName={selectedObraName}
              onProjectRenamed={({empresa,previous,next}) => {
                setSelectedObraName(current=>current===previous?next:current);
                setFavorites(current=>[...new Set(current.map(name=>name===previous?next:name))]);
                setUser(current=>current?.empresa===empresa?{...current,obras:renameWorkScope(current.obras,previous,next)}:current);
              }}
              companyBranding={companyBranding}
              onOXContextChange={setOxObra}
              oxDestination={oxDestination}
              onOXDestinationHandled={() => setOxDestination(null)}
            />
          ) : currentModule === 'rrhh' ? (
            <Personal user={activeUserContext} onBack={() => {
              setSelectedObraName(null);
              setCurrentModule('dashboard');
            }} />
          ) : currentModule === 'combustibles' && !preview ? (
            <EnexPending key={activeUserContext.empresa+':'+user.id} company={activeUserContext.empresa}/>
          ) : currentModule === 'maquinaria' ? (
            <Maquinaria companyBranding={companyBranding} user={activeUserContext} onBack={() => {
              setSelectedObraName(null);
              setCurrentModule('dashboard');
            }} />
          ) : currentModule === 'admin' ? (
            <ConfigCorreos user={activeUserContext} onBack={() => {
              setSelectedObraName(null);
              setCurrentModule('dashboard');
            }} />
          ) : currentModule === 'presupuestos' ? (
            <PresupuestosPlanif 
              user={activeUserContext} 
              companyBranding={companyBranding} 
              onBack={() => {
                setSelectedObraName(null);
                setCurrentModule('dashboard');
              }} 
            />
          ) : currentModule === 'prevencion' ? (
            <Prevencion 
              user={activeUserContext} 
              companyBranding={companyBranding}
              onBack={() => {
                setSelectedObraName(null);
                setCurrentModule('dashboard');
              }} 
            />
          ) : currentModule === 'calidad' ? (
            <CalidadCentro user={activeUserContext} onBack={() => {
              setSelectedObraName(null);
              setCurrentModule('dashboard');
            }} />
          ) : currentModule === 'acreditaciones' ? (
            <Acreditaciones 
              user={activeUserContext} 
              companyBranding={companyBranding}
              onBack={() => {
                setSelectedObraName(null);
                setCurrentModule('dashboard');
              }} 
            />
          ) : currentModule === 'formularios_capacitaciones' ? (
            <FormulariosCapacitaciones 
              user={activeUserContext} 
              companyBranding={companyBranding} 
              onBack={() => {
                setSelectedObraName(null);
                setCurrentModule('dashboard');
              }} 
            />
          ) : currentModule === 'clientes' ? (
            <ClientesPortal
              user={activeUserContext}
              onBack={() => {
                setSelectedObraName(null);
                setCurrentModule('dashboard');
              }}
            />
          ) : currentModule === 'mandante' ? (
            <GestionMandante
              user={activeUserContext}
              onBack={() => {
                setSelectedObraName(null);
                setCurrentModule('dashboard');
              }}
            />
          ) : currentModule === 'facturacion' ? (
            <Facturacion 
              user={activeUserContext} 
              companyBranding={companyBranding} 
              onBack={() => {
                setSelectedObraName(null);
                setCurrentModule('dashboard');
              }} 
            />
          ) : currentModule === 'bodega' ? (
            <BodegaEmpresa
              user={activeUserContext}
              onBack={() => {
                setSelectedObraName(null);
                setCurrentModule('dashboard');
              }}
            />
          ) : currentModule === 'gastos' ? (
            <RendicionGastos
              user={activeUserContext}
              onBack={() => {
                setSelectedObraName(null);
                setCurrentModule('dashboard');
              }}
            />
          ) : (
            /* Fallback */
            <div className="bg-white p-6 border border-slate-200 rounded-2xl shadow-sm space-y-4">
              <h2 className="text-base font-bold text-slate-800 uppercase tracking-wide flex items-center gap-2">
                <span>Módulo: {currentModule.toUpperCase()}</span>
              </h2>
              <div className="p-8 border border-dashed border-slate-200 rounded-xl text-center text-slate-500 text-sm">
                <Info className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                <span>Módulo en construcción.</span>
              </div>
            </div>
          )}
          </React.Suspense>

          {OX_ASSISTANT_ENABLED&&!preview&&<FloatingOX
            user={activeUserContext}
            obra={currentModule === 'obras' ? oxObra : null}
            moduleContext={{
              id: currentModule === 'formularios_capacitaciones' ? 'formularios' : currentModule,
              label: currentModule === 'dashboard' ? 'Inicio' : (allModulesList.find(module => module.id === currentModule)?.title || currentModule),
            }}
            onNavigate={(destination) => {
              if (currentModule === 'obras') { setOxDestination(destination); return; }
              const target = destination === 'inicio' ? 'dashboard' : destination;
              if (allModulesList.some(module => module.id === target) || target === 'dashboard') setCurrentModule(target);
            }}
          />}

        </main>
      </div>

    </div>
  );
}

export default App;
import EnexPending from './components/EnexPending';
