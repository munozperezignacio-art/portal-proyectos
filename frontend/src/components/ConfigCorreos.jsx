import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { sendSystemEmail } from '../utils/emailService';
import { generateInitialPassword, escapeCredentialText } from '../utils/initialPassword';
import { formatRut } from '../utils/rutUtils';
import { BRANDING_COLUMNS, companyLogoSrc, uploadCompanyLogo, validateCompanyLogoFile, withLegacyLogo } from '../utils/companyLogo';
import PermissionsGovernancePanel from './PermissionsGovernancePanel';
import UserRoleAccess from './UserRoleAccess';
import {deriveRoleNavigation,inheritsRoleAccess,userNavigationPayload} from '../utils/roleNavigation';
import NotificationMaster from './NotificationMaster';
import AIControlCenter from './AIControlCenter';
import PlatformAudit from './PlatformAudit';
import ContactInbox from './ContactInbox';
import ManagementCenters from './ManagementCenters';
import { PERMISSIONS_CATALOG, permissionKey } from '../utils/permissionsCatalog';
import { 
  Settings, ArrowLeft, Search, Plus, Edit, Trash2, Loader2, AlertCircle, Mail, Filter, Building2, Copy, Archive, ArchiveRestore, ShieldCheck, Bell, Palette, Users, Workflow, AtSign, BriefcaseBusiness, Globe2, Database, Sparkles, HardDrive, Save, RefreshCw, Server, CircleCheck, CircleX, ScrollText, MessageSquareText
} from 'lucide-react';

function PlatformField({ label, value, onChange, type = 'text', min, max }) {
  return <label className="block"><span className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-slate-500">{label}</span><input required type={type} min={min} max={max} value={value ?? ''} onChange={event => onChange(event.target.value)} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10" /></label>;
}

function ToggleSetting({ label, description, checked, onChange }) {
  return <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 transition hover:bg-slate-50"><span><span className="block text-xs font-black text-slate-800">{label}</span><span className="mt-1 block text-[11px] leading-relaxed text-slate-500">{description}</span></span><input type="checkbox" checked={Boolean(checked)} onChange={event => onChange(event.target.checked)} className="h-5 w-5 shrink-0 accent-primary" /></label>;
}

function ConfigCorreos({ user, onBack }) {
  const platformSessionUser = (() => {
    try { return JSON.parse(localStorage.getItem('obraxis_user') || 'null'); } catch { return null; }
  })();
  const platformRole = String(platformSessionUser?.rol_base || platformSessionUser?.rol || '').toLowerCase();
  const isObraxisGlobalAdmin = platformSessionUser?.empresa === 'Obraxis' && platformRole === 'superusuario';
  const [configs, setConfigs] = useState([]);
  const [obras, setObras] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Estados para modal de alertas
  const [modalOpen, setModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [editingConfig, setEditingConfig] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Formulario de alertas
  const [formData, setFormData] = useState({
    tipo: 'Produccion Diaria',
    correos: '',
    filtro: ''
  });

  // NUEVO: Estados de Branding
  // Vista previa del logo (URL de Storage, data URL heredado o archivo local recién elegido).
  const [logoBase64, setLogoBase64] = useState('');
  const [logoFile, setLogoFile] = useState(null);
  const [companyLogoFile, setCompanyLogoFile] = useState(null);
  const [primaryColor, setPrimaryColor] = useState('#1e3a8a');
  const [secondaryColor, setSecondaryColor] = useState('#1d4ed8');
  const [activeTab, setActiveTab] = useState('notificaciones');
  const [brandingLoading, setBrandingLoading] = useState(false);
  const [brandingSuccess, setBrandingSuccess] = useState('');
  const [brandingError, setBrandingError] = useState('');

  // NUEVO: Estados de Gestión de Usuarios y Empresas
  const [usersList, setUsersList] = useState([]);
  const [allCompaniesList, setAllCompaniesList] = useState([]);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userEditing, setUserEditing] = useState(null);
  // Credentials exist only in this open modal while a failed delivery can be retried.
  const [userDelivery, setUserDelivery] = useState(null);
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [companyEditing, setCompanyEditing] = useState(null);
  
  const [userFormData, setUserFormData] = useState({
    usuario: '',
    nombre: '',
    correo: '',
    cargo: '',
    contrasena: '',
    empresa: '',
    rol: 'Inspector',
    heredar_accesos_rol:true,
    obras: ['todas'],
    modulos: [],
    submenus: []
  });

  const [companyFormData, setCompanyFormData] = useState({
    empresa: '',
    razon_social: '',
    rut: '',
    giro: '',
    direccion: '',
    comuna: '',
    telefono: '',
    administrador: '',
    correo_administrador: '',
    logo_url: '',
    color_primario: '#1e3a8a',
    color_secundario: '#1d4ed8',
    modulos_activos: [],
    submenus_activos: [],
    email_sender: 'notificaciones@obraxis.cl'
  });

  const [searchUserQuery, setSearchUserQuery] = useState('');
  const [userCompanyFilter, setUserCompanyFilter] = useState('todas');
  const [userRoleFilter, setUserRoleFilter] = useState('todos');
  const [searchCompanyQuery, setSearchCompanyQuery] = useState('');
  const [userModalLoading, setUserModalLoading] = useState(false);
  const [companyModalLoading, setCompanyModalLoading] = useState(false);
  const [testMailLoading, setTestMailLoading] = useState(false);

  // Estados para CRUD de Roles Personalizados
  const [rolesList, setRolesList] = useState([]);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [roleEditing, setRoleEditing] = useState(null);
  const [roleModalLoading, setRoleModalLoading] = useState(false);
  const [searchRoleQuery, setSearchRoleQuery] = useState('');
  const [roleToConfigure, setRoleToConfigure] = useState('');
  const [roleFormData, setRoleFormData] = useState({
    nombre: '',
    rol_base: 'Personalizado',
    descripcion: '',
    empresa: ''
  });

  // Configuración operativa global (sin secretos en el navegador)
  const [globalSettings, setGlobalSettings] = useState({
    id: 1, nombre_plataforma: 'Obraxis', url_publica: 'https://www.obraxis.cl', correo_soporte: 'soporte@obraxis.cl',
    pais: 'Chile', zona_horaria: 'America/Santiago', idioma: 'es-CL', moneda: 'CLP',
    correo_habilitado: true, correo_remitente: 'notificaciones@obraxis.cl', correo_respuesta: 'soporte@obraxis.cl', hora_resumen_diario: '18:00',
    ia_habilitada: true, ia_proveedor: 'OpenAI', ia_modelo: 'gpt-4.1-mini', ia_confianza_minima: 75, ia_archivo_max_mb: 10,
    archivo_max_mb: 25, retencion_documentos_anos: 10, retencion_auditoria_anos: 10,
    modulos_empresa_nueva: 'admin,obras', submenus_empresa_nueva: '', mantenimiento_activo: false,
    mensaje_mantenimiento: 'Estamos realizando mejoras programadas. Intenta nuevamente en unos minutos.'
  });
  const [platformSection, setPlatformSection] = useState('general');
  const [serviceStatus, setServiceStatus] = useState({ database: false, auth: false, email: false, ai: false });
  const [platSuccess, setPlatSuccess] = useState('');
  const [platError, setPlatError] = useState('');
  const [platLoading, setPlatLoading] = useState(false);
  const [platTestMailLoading, setPlatTestMailLoading] = useState(false);

  const initializeConfiguration = React.useEffectEvent(() => {
    fetchData();
    fetchCompaniesForSelect();
  });
  useEffect(() => { initializeConfiguration(); }, []);

  const loadActiveConfigurationTab = React.useEffectEvent(() => {
    if (activeTab === 'branding') {
      fetchBranding();
    } else if (activeTab === 'notificaciones') {
      fetchRoles();
    } else if (activeTab === 'usuarios') {
      fetchUsers();
      fetchCompaniesForSelect();
      fetchRoles();
    } else if (activeTab === 'empresas') {
      fetchAllCompanies();
    } else if (activeTab === 'roles') {
      fetchRoles();
      fetchUsers();
      fetchCompaniesForSelect();
    } else if (activeTab === 'plataforma') {
      fetchPlatformSettings();
    }
  });
  useEffect(() => { loadActiveConfigurationTab(); }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data: dataConfigs, error: errConfigs } = await supabase
        .from('config_correos')
        .select('*')
        .eq('empresa', user?.empresa)
        .order('tipo', { ascending: true });
      if (errConfigs) throw errConfigs;
      setConfigs(dataConfigs || []);

      const { data: dataObras, error: errObras } = await supabase
        .from('obras')
        .select('nombre, empresa')
        .order('nombre', { ascending: true });
      if (errObras) throw errObras;
      setObras(dataObras || []);
    } catch (err) {
      console.error('Error cargando configuraciones/obras:', err.message);
    } finally {
      setLoading(false);
    }
  };

  // Cargar branding de nuestra propia empresa
  const fetchBranding = async () => {
    setBrandingLoading(true);
    setBrandingSuccess('');
    setBrandingError('');
    try {
      const { data: brandData, error } = await supabase
        .from('config_empresa')
        .select(BRANDING_COLUMNS)
        .eq('empresa', user.empresa)
        .maybeSingle();

      if (error) throw error;
      const data = await withLegacyLogo(supabase, user.empresa, brandData);

      if (data) {
        setLogoFile(null);
        setLogoBase64(companyLogoSrc(data));
        setPrimaryColor(data.color_primario || '#1e3a8a');
        setSecondaryColor(data.color_secundario || '#1d4ed8');
      }
    } catch (err) {
      console.error('Error fetching branding:', err.message);
      setBrandingError('Error al cargar la personalización corporativa.');
    } finally {
      setBrandingLoading(false);
    }
  };

  const handleSaveBranding = async (e) => {
    e.preventDefault();
    setBrandingLoading(true);
    setBrandingSuccess('');
    setBrandingError('');

    try {
      const branding = {
        empresa: user.empresa,
        color_primario: primaryColor,
        color_secundario: secondaryColor
      };
      // El logo nuevo va a Storage; la tabla guarda sólo su URL pública.
      if (logoFile) {
        branding.logo_url = await uploadCompanyLogo(supabase, user.empresa, logoFile);
        branding.logo_base64 = null;
      }
      const { error } = await supabase
        .from('config_empresa')
        .upsert([branding], { onConflict: 'empresa' });

      if (error) throw error;
      if (logoFile) {
        setLogoFile(null);
        setLogoBase64(branding.logo_url);
      }

      document.documentElement.style.setProperty('--primary-color', primaryColor);
      document.documentElement.style.setProperty('--primary-color-hover', secondaryColor);

      setBrandingSuccess('¡Personalización guardada! Los colores se han aplicado en tiempo real.');
      setTimeout(() => {
        setBrandingSuccess('');
      }, 4000);
    } catch (err) {
      console.error('Error saving branding:', err.message);
      setBrandingError(`Error al guardar: ${err.message}`);
    } finally {
      setBrandingLoading(false);
    }
  };

  const handleLogoChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const invalid = validateCompanyLogoFile(file);
    if (invalid) {
      alert(invalid);
      return;
    }

    setLogoFile(file);
    setLogoBase64(URL.createObjectURL(file));
  };

  // --- CRUD DE USUARIOS ---
  const fetchUsers = async () => {
    setLoading(true);
    try {
      let query = supabase.from('usuarios').select('*');
      if (!isObraxisGlobalAdmin) query = query.eq('empresa', user.empresa);
      const { data, error } = await query.order('usuario', { ascending: true });
      if (error) throw error;
      setUsersList(data || []);
    } catch (err) {
      console.error('Error fetching users:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchCompaniesForSelect = async () => {
    try {
      let query = supabase
        .from('config_empresa')
        .select('empresa, modulos_activos, submenus_activos');
      if (!isObraxisGlobalAdmin) query = query.eq('empresa', user.empresa);
      const { data, error } = await query.order('empresa', { ascending: true });
      if (error) throw error;
      setAllCompaniesList(data || []);
    } catch (err) {
      console.error('Error fetching companies list:', err.message);
    }
  };

  const fetchRoles = async () => {
    try {
      let query = supabase.from('roles').select('*');
      if (!isObraxisGlobalAdmin) query = query.eq('empresa', user.empresa);
      const { data, error } = await query.order('nombre', { ascending: true });
      if (error) throw error;
      setRolesList(data || []);
    } catch (err) {
      console.error('Error fetching roles:', err.message);
    }
  };

  const handleOpenAddRoleModal = () => {
    setRoleEditing(null);
    const defaultEmpresa = user?.empresa || 'Obraxis';
    setRoleFormData({
      nombre: '',
      rol_base: 'Personalizado',
      descripcion: '',
      empresa: defaultEmpresa
    });
    setSuccessMsg('');
    setErrorMsg('');
    setRoleModalOpen(true);
  };

  const handleOpenEditRoleModal = (role) => {
    setRoleEditing(role);
    setRoleFormData({
      nombre: role.nombre,
      rol_base: 'Personalizado',
      descripcion: role.descripcion || '',
      empresa: role.empresa
    });
    setSuccessMsg('');
    setErrorMsg('');
    setRoleModalOpen(true);
  };

  const handleSubmitRole = async (e) => {
    e.preventDefault();
    setRoleModalLoading(true);
    setSuccessMsg('');
    setErrorMsg('');

    const dataToSave = {
      nombre: roleFormData.nombre.trim(),
      rol_base: 'Personalizado',
      descripcion: roleFormData.descripcion.trim(),
      empresa: roleFormData.empresa
    };

    try {
      if (roleEditing) {
        const { data, error } = await supabase
          .from('roles')
          .update(dataToSave)
          .eq('id', roleEditing.id)
          .eq('empresa', user.empresa)
          .select('id')
          .single();
        if (error) throw error;
        if (roleEditing.nombre !== dataToSave.nombre) {
          const { error: usersRoleError } = await supabase
            .from('usuarios')
            .update({ rol: dataToSave.nombre })
            .eq('empresa', roleEditing.empresa)
            .eq('rol', roleEditing.nombre);
          if (usersRoleError) throw usersRoleError;
        }
        setRoleToConfigure(String(data.id));
        setSuccessMsg('Rol actualizado correctamente.');
      } else {
        const { data, error } = await supabase
          .from('roles')
          .insert([{ ...dataToSave, modulos: '', submenus: '', permisos: {} }])
          .select('id')
          .single();
        if (error) throw error;
        setRoleToConfigure(String(data.id));
        setSuccessMsg('Rol creado correctamente.');
      }
      await fetchRoles();
      setRoleModalOpen(false);
      setActiveTab('permisos');
    } catch (err) {
      setErrorMsg(err.message || 'Error al guardar el rol.');
    } finally {
      setRoleModalLoading(false);
    }
  };

  const handleDeleteRole = async (role) => {
    const assignedUsers = usersList.filter(usr => usr.empresa === role.empresa && usr.rol === role.nombre).length;
    if (assignedUsers > 0) {
      alert(`No se puede eliminar este rol porque está asignado a ${assignedUsers} usuario${assignedUsers === 1 ? '' : 's'}. Puedes archivarlo.`);
      return;
    }
    if (!window.confirm(`¿Estás seguro de eliminar el rol "${role.nombre}"?`)) return;
    try {
      const { error } = await supabase
        .from('roles')
        .delete()
        .eq('id', role.id)
        .eq('empresa', user.empresa);
      if (error) throw error;
      fetchRoles();
    } catch (err) {
      alert('Error al eliminar el rol: ' + err.message);
    }
  };

  const handleDuplicateRole = async (role) => {
    try {
      const copyBase = `${role.nombre} (copia`;
      const existingNames = new Set(rolesList.filter(item => item.empresa === role.empresa).map(item => item.nombre));
      let copyName = `${copyBase})`;
      let copyNumber = 2;
      while (existingNames.has(copyName)) copyName = `${copyBase} ${copyNumber++})`;
      const { data, error } = await supabase.from('roles').insert([{
        nombre: copyName,
        descripcion: role.descripcion || '',
        empresa: role.empresa,
        rol_base: 'Personalizado',
        modulos: '',
        submenus: '',
        permisos: role.permisos || {},
        archivado: false
      }]).select('id').single();
      if (error) throw error;
      setRoleToConfigure(String(data.id));
      await fetchRoles();
      setActiveTab('permisos');
    } catch (err) {
      alert('Error al duplicar el rol: ' + err.message);
    }
  };

  const handleToggleArchiveRole = async (role) => {
    try {
      const { error } = await supabase.from('roles').update({ archivado: !role.archivado }).eq('id', role.id).eq('empresa', user.empresa);
      if (error) throw error;
      await fetchRoles();
    } catch (err) {
      alert('Error al actualizar el rol: ' + err.message);
    }
  };


  const handleOpenAddUserModal = () => {
    setUserDelivery(null);
    setUserEditing(null);
    const defaultEmpresa = user?.empresa || 'Obraxis';
    const defaultRole = rolesList.find(role => role.empresa === defaultEmpresa && !role.archivado);
    setUserFormData({
      usuario: '',
      nombre: '',
      correo: '',
      cargo: '',
      contrasena: '',
      empresa: defaultEmpresa,
      rol: defaultRole?.nombre || 'Inspector',
      heredar_accesos_rol:true,
      obras: ['todas'],
      modulos: defaultRole?.modulos ? defaultRole.modulos.split(',').map(item => item.trim()).filter(Boolean) : [],
      submenus: defaultRole?.submenus ? defaultRole.submenus.split(',').map(item => item.trim()).filter(Boolean) : []
    });
    setSuccessMsg('');
    setErrorMsg('');
    setUserModalOpen(true);
  };

  const handleOpenEditUserModal = (usr) => {
    setUserDelivery(null);
    setUserEditing(usr);
    setUserFormData({
      usuario: usr.usuario || '',
      nombre: usr.nombre || '',
      correo: usr.correo || '',
      cargo: usr.cargo || '',
      contrasena: '',
      empresa: usr.empresa || 'Obraxis',
      rol: usr.rol || 'Inspector',
      heredar_accesos_rol:inheritsRoleAccess(usr),
      obras: usr.obras ? String(usr.obras).split(',').map(item => item.trim()).filter(Boolean) : [],
      modulos: usr.modulos ? usr.modulos.split(',').map(m => m.trim()) : [],
      submenus: usr.submenus ? usr.submenus.split(',').map(s => s.trim()) : []
    });
    setSuccessMsg('');
    setErrorMsg('');
    setUserModalOpen(true);
  };

  const handleToggleModule = (mod) => {
    const mods = [...userFormData.modulos];
    const idx = mods.indexOf(mod);
    if (idx === -1) {
      mods.push(mod);
    } else {
      mods.splice(idx, 1);
    }
    setUserFormData({ ...userFormData, modulos: mods });
  };

  const handleUserRoleChange = (e) => {
    const roleName = e.target.value;
    const selectedCustomRole = rolesList.find(r => r.nombre === roleName && r.empresa === userFormData.empresa);
    
    if (selectedCustomRole) {
      setUserFormData({
        ...userFormData,
        rol: roleName,
        heredar_accesos_rol:true,
        modulos: selectedCustomRole.modulos ? selectedCustomRole.modulos.split(',').map(m => m.trim()) : [],
        submenus: selectedCustomRole.submenus ? selectedCustomRole.submenus.split(',').map(s => s.trim()) : []
      });
    } else {
      setUserFormData({
        ...userFormData,
        rol: roleName
      });
    }
  };

  const handleSubmitUser = async (e) => {
    e.preventDefault();
    if (userModalLoading || userDelivery) return;
    setUserModalLoading(true);
    setSuccessMsg('');
    setErrorMsg('');

    const selectedRole = rolesList.find(r => r.nombre === userFormData.rol && r.empresa === userFormData.empresa);
    const rolBase = selectedRole?.rol_base || userFormData.rol_base || 'Personalizado';
    let navigation;
    try{
      let previousPermissions={};
      if(userEditing && userEditing.empresa===userFormData.empresa){
        const current=await supabase.from('usuarios').select('permisos').eq('id',userEditing.id).eq('empresa',userEditing.empresa).maybeSingle();
        if(current.error || !current.data)throw current.error || new Error('No fue posible verificar los permisos actuales del usuario.');
        previousPermissions=current.data.permisos || {};
      }
      navigation=userNavigationPayload(userFormData,selectedRole,allCompaniesList.find(company=>company.empresa===userFormData.empresa),previousPermissions);
    }
    catch(error){setErrorMsg(error.message);setUserModalLoading(false);return;}

    const dataToSave = {
      usuario: userFormData.usuario.trim(),
      nombre: userFormData.nombre.trim(),
      correo: userFormData.correo.trim(),
      cargo: userFormData.cargo.trim(),
      empresa: userFormData.empresa,
      rol: userFormData.rol,
      rol_base: rolBase,
      obras: (userFormData.obras || []).join(','),
      ...navigation
    };

    try {
      if (!userEditing) dataToSave.contrasena = generateInitialPassword();
      else if (userFormData.contrasena.trim()) dataToSave.contrasena = userFormData.contrasena.trim();
      if (userEditing) {
        const { error } = await supabase
          .from('usuarios')
          .update(dataToSave)
          .eq('id', userEditing.id)
          .eq('empresa', userEditing.empresa);
        if (error) throw error;
        setSuccessMsg('Usuario actualizado con éxito.');
      } else {
        const { error } = await supabase
          .from('usuarios')
          .insert([dataToSave]);
        if (error) throw error;
        setSuccessMsg('Usuario e identidad segura creados correctamente.');

        // Enviar correo de bienvenida si se registró un correo
        if (dataToSave.correo) {
          const safeData = Object.fromEntries(Object.entries(dataToSave).map(([key, value]) => [key, escapeCredentialText(value)]));
          const welcomeHtml = `
            <div style="font-family: sans-serif; padding: 24px; color: #1e293b; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
              <h2 style="color: #1e3a8a; font-size: 20px; font-weight: 700; margin-bottom: 16px;">¡Bienvenido/a a Obraxis!</h2>
              <p style="font-size: 14px; line-height: 1.5;">Hola <strong>${safeData.nombre || safeData.usuario}</strong>,</p>
              <p style="font-size: 14px; line-height: 1.5;">Tu cuenta de usuario ha sido creada de manera exitosa en nuestra plataforma de gestión de proyectos. A continuación, te compartimos tus credenciales de acceso:</p>
              
              <div style="background-color: #f8fafc; padding: 20px; border-radius: 12px; border: 1px solid #e2e8f0; margin: 24px 0;">
                <p style="margin: 0 0 10px 0; font-size: 13px; color: #64748b; text-transform: uppercase; font-weight: bold; letter-spacing: 0.05em;">Credenciales de Acceso</p>
                <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                  <tr>
                    <td style="padding: 6px 0; color: #475569; width: 120px;"><strong>🏢 Empresa:</strong></td>
                    <td style="padding: 6px 0; color: #1e293b;">${safeData.empresa}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #475569;"><strong>👤 Usuario:</strong></td>
                    <td style="padding: 6px 0; color: #1e293b; font-family: monospace; font-weight: bold;">${safeData.usuario}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #475569;"><strong>🔑 Contraseña:</strong></td>
                    <td style="padding: 6px 0; color: #1e293b; font-family: monospace; font-weight: bold;">${safeData.contrasena}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #475569;"><strong>💼 Cargo:</strong></td>
                    <td style="padding: 6px 0; color: #1e293b;">${safeData.cargo || 'No especificado'}</td>
                  </tr>
                  <tr>
                    <td style="padding: 6px 0; color: #475569;"><strong>🛡️ Rol:</strong></td>
                    <td style="padding: 6px 0; color: #1e293b;">${safeData.rol}</td>
                  </tr>
                </table>
              </div>

              <p style="font-size: 14px; line-height: 1.5; margin-bottom: 24px;">Puedes iniciar sesión en cualquier momento ingresando a nuestro portal web:</p>
              <div style="text-align: center; margin: 24px 0;">
                <a href="https://obraxis.cl/login" style="background-color: #1e3a8a; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 14px; display: inline-block;">Ingresar a la Plataforma</a>
              </div>

              <hr style="border: 0; border-top: 1px solid #f1f5f9; margin: 24px 0;" />
              <p style="font-size: 11px; color: #94a3b8; text-align: center; margin: 0;">Este es un correo de notificación automático generado por la plataforma Obraxis. Por favor, no respondas a esta dirección.</p>
            </div>
          `;

          const delivery = {
              to: dataToSave.correo,
              subject: '🔐 Tus credenciales de acceso a Obraxis',
              htmlContent: welcomeHtml,
              customSender: 'usuarios@obraxis.cl',
              permissionKey: 'admin.usuarios.enviar'
          };
          setUserDelivery(delivery);
          await deliverUserWelcome(delivery);
        }
      }

      window.dispatchEvent(new CustomEvent('obraxis:permissions-updated',{detail:{empresa:userFormData.empresa}}));
      fetchUsers();
      if (userEditing) setTimeout(() => setUserModalOpen(false), 1500);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setUserModalLoading(false);
    }
  };

  const deliverUserWelcome = async delivery => {
    setUserModalLoading(true);
    setErrorMsg('');
    try {
      const result = await sendSystemEmail(delivery);
      if (!result?.success) throw new Error('delivery-failed');
      setSuccessMsg(`Usuario creado. Correo de bienvenida enviado a ${delivery.to}.`);
      // Discard the password/HTML as soon as the service accepts the email.
      setUserDelivery({sent: true, to: delivery.to});
    } catch {
      setSuccessMsg('El usuario ya está creado. No es necesario crearlo nuevamente.');
      setErrorMsg('No se pudo enviar el correo de bienvenida. Reintenta el envío sin cerrar esta ventana. Si la cierras, el usuario podrá usar «¿Olvidaste tu contraseña?» en el inicio de sesión.');
    } finally {
      setUserModalLoading(false);
    }
  };

  const handleDeleteUser = async (usr) => {
    if (usr.usuario === user.usuario) {
      alert("No puedes eliminar tu propio usuario actual.");
      return;
    }
    if (!window.confirm(`¿Estás seguro de que deseas eliminar al usuario ${usr.usuario}?`)) return;

    try {
      const { error } = await supabase.from('usuarios').delete().eq('id', usr.id).eq('empresa', usr.empresa);
      if (error) throw error;
      fetchUsers();
    } catch (err) {
      // 23503: otro registro todavía depende de este usuario (hoy, solo Solicitudes).
      if (err?.code === '23503') {
        alert(`No se pudo eliminar a ${usr.usuario} porque participa en Solicitudes (como solicitante, destinatario o responsable de un departamento). Reasigna esas solicitudes o el departamento y vuelve a intentarlo.`);
        return;
      }
      alert(`Error al eliminar usuario: ${err.message}`);
    }
  };

  // --- CRUD DE EMPRESAS ---
  const fetchAllCompanies = async () => {
    if (!isObraxisGlobalAdmin) {
      setAllCompaniesList([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      // Todas las columnas menos `logo_base64`, que puede pesar varios MB por empresa.
      const { data, error } = await supabase
        .from('config_empresa')
        .select('id, empresa, razon_social, rut, giro, direccion, comuna, telefono, administrador, correo_administrador, logo_url, color_primario, color_secundario, modulos_activos, submenus_activos, email_sender, pais, zona_horaria, moneda, configuracion_completa, created_at, updated_at, email_notificaciones, email_notificaciones_cc, notificaciones_automaticas, correos_contextuales')
        .order('empresa', { ascending: true });
      if (error) throw error;
      setAllCompaniesList(data || []);
    } catch (err) {
      console.error('Error fetching all companies:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAddCompanyModal = () => {
    if (!isObraxisGlobalAdmin) {
      alert('Solo Obraxis puede crear nuevas empresas.');
      return;
    }
    setCompanyEditing(null);
    const defaultModules = String(globalSettings.modulos_empresa_nueva || 'admin,obras').split(',').map(item => item.trim()).filter(Boolean);
    const defaultSubmenus = String(globalSettings.submenus_empresa_nueva || '').split(',').map(item => item.trim()).filter(Boolean);
    setCompanyFormData({
      empresa: '',
      razon_social: '',
      rut: '',
      giro: '',
      direccion: '',
      comuna: '',
      telefono: '',
      administrador: '',
      correo_administrador: '',
      logo_url: '',
      color_primario: '#1e3a8a',
      color_secundario: '#1d4ed8',
      modulos_activos: Array.from(new Set(['admin', ...defaultModules])),
      submenus_activos: defaultSubmenus,
      email_sender: globalSettings.correo_remitente
    });
    setSuccessMsg('');
    setErrorMsg('');
    setCompanyLogoFile(null);
    setCompanyModalOpen(true);
  };

  const handleOpenEditCompanyModal = (comp) => {
    if (!isObraxisGlobalAdmin) {
      alert('Solo Obraxis puede modificar empresas.');
      return;
    }
    setCompanyEditing(comp);
    setCompanyFormData({
      empresa: comp.empresa,
      razon_social: comp.razon_social || '',
      rut: comp.rut || '',
      giro: comp.giro || '',
      direccion: comp.direccion || '',
      comuna: comp.comuna || '',
      telefono: comp.telefono || '',
      administrador: comp.administrador || '',
      correo_administrador: comp.correo_administrador || '',
      logo_url: comp.logo_url || '',
      color_primario: comp.color_primario || '#1e3a8a',
      color_secundario: comp.color_secundario || '#1d4ed8',
      modulos_activos: comp.modulos_activos ? comp.modulos_activos.split(',').map(m => m.trim()) : [],
      submenus_activos: comp.submenus_activos ? comp.submenus_activos.split(',').map(s => s.trim()) : [],
      email_sender: comp.email_sender || 'notificaciones@obraxis.cl'
    });
    setSuccessMsg('');
    setErrorMsg('');
    setCompanyLogoFile(null);
    setCompanyModalOpen(true);
  };

  const handleCompanyLogoChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const invalid = validateCompanyLogoFile(file);
    if (invalid) {
      alert(invalid);
      return;
    }

    setCompanyLogoFile(file);
    setCompanyFormData({ ...companyFormData, logo_preview: URL.createObjectURL(file) });
  };

  const handleSubmitCompany = async (e) => {
    e.preventDefault();
    if (!isObraxisGlobalAdmin) {
      setErrorMsg('Solo Obraxis puede crear o modificar empresas.');
      return;
    }
    setCompanyModalLoading(true);
    setSuccessMsg('');
    setErrorMsg('');

    const contractedModules = (companyFormData.modulos_activos || []).filter(moduleId => moduleId !== 'admin');
    if (contractedModules.length === 0) {
      setCompanyModalLoading(false);
      setErrorMsg('Selecciona al menos un módulo contratado para la empresa.');
      return;
    }
    const activeModules = Array.from(new Set(['admin', ...contractedModules]));
    const validSubmenus = (companyFormData.submenus_activos || []).filter(submenuId => {
      const submenu = submenusDisponibles.find(item => item.id === submenuId);
      return submenu && activeModules.includes(submenu.modulo);
    });

    const dataToSave = {
      empresa: companyFormData.empresa.trim(),
      razon_social: companyFormData.razon_social ? companyFormData.razon_social.trim() : '',
      rut: companyFormData.rut ? companyFormData.rut.trim() : '',
      giro: companyFormData.giro ? companyFormData.giro.trim() : '',
      direccion: companyFormData.direccion ? companyFormData.direccion.trim() : '',
      comuna: companyFormData.comuna ? companyFormData.comuna.trim() : '',
      telefono: companyFormData.telefono ? companyFormData.telefono.trim() : '',
      administrador: companyFormData.administrador ? companyFormData.administrador.trim() : '',
      correo_administrador: companyFormData.correo_administrador ? companyFormData.correo_administrador.trim() : '',
      logo_url: companyFormData.logo_url || null,
      color_primario: companyFormData.color_primario,
      color_secundario: companyFormData.color_secundario,
      modulos_activos: activeModules.join(','),
      submenus_activos: validSubmenus.join(','),
      pais: globalSettings.pais,
      zona_horaria: globalSettings.zona_horaria,
      moneda: globalSettings.moneda,
      configuracion_completa: true,
      updated_at: new Date().toISOString(),
      email_sender: companyFormData.email_sender ? companyFormData.email_sender.trim() : 'notificaciones@obraxis.cl'
    };

    try {
      // El logo nuevo se sube a Storage antes de guardar la empresa.
      if (companyLogoFile) {
        dataToSave.logo_url = await uploadCompanyLogo(supabase, dataToSave.empresa, companyLogoFile);
        dataToSave.logo_base64 = null;
      }
      if (companyEditing) {
        const oldName = companyEditing.empresa;
        const newName = companyFormData.empresa.trim();

        const { error } = await supabase
          .from('config_empresa')
          .update(dataToSave)
          .eq('id', companyEditing.id);
        if (error) throw error;

        // Cascade rename company in other tables if renamed
        if (oldName !== newName) {
          await supabase.from('usuarios').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('roles').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('obras').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('maestro_personal').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('inventario_maquinaria').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('prevencion_formularios').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('prevencion_respuestas').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('prevencion_capacitaciones').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('prevencion_cumplimiento_asignaciones').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('prevencion_cumplimiento_registros').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('config_correos').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('facturacion_centros_gestion').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('facturacion_secciones').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('facturacion_proveedores').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('facturacion_recepciones').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('facturacion_config').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('facturacion_folios').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('facturacion_ordenes_compra').update({ empresa: newName }).eq('empresa', oldName);
          await supabase.from('facturacion_documentos').update({ empresa: newName }).eq('empresa', oldName);
        }

        // Los administradores de empresa deben conservar acceso a todos los
        // módulos contratados. Los demás usuarios mantienen sus asignaciones
        // individuales configuradas en Gestión de Usuarios.
        const { data: companyUsers, error: companyUsersError } = await supabase
          .from('usuarios')
          .select('id, rol, rol_base')
          .eq('empresa', newName);
        if (companyUsersError) throw companyUsersError;

        const companyAdminIds = (companyUsers || [])
          .filter(account => {
            const baseRole = String(account.rol_base || '').trim().toLowerCase();
            const displayRole = String(account.rol || '').trim().toLowerCase();
            return baseRole === 'administrador empresa'
              || baseRole === 'superusuario'
              || displayRole === 'administrador de empresa';
          })
          .map(account => account.id);

        if (companyAdminIds.length > 0) {
          const { error: syncAdminsError } = await supabase
            .from('usuarios')
            .update({
              modulos: dataToSave.modulos_activos,
              submenus: dataToSave.submenus_activos
            })
            .in('id', companyAdminIds);
          if (syncAdminsError) throw syncAdminsError;
        }

        setSuccessMsg('Empresa actualizada con éxito.');
        
        if (companyEditing.empresa === user.empresa) {
          document.documentElement.style.setProperty('--primary-color', companyFormData.color_primario);
          document.documentElement.style.setProperty('--primary-color-hover', companyFormData.color_secundario);
        }
      } else {
        const { error } = await supabase
          .from('config_empresa')
          .insert([dataToSave]);
        if (error) throw error;

        const adminRoleName = 'Administrador de Empresa';
        const adminPermissions = Object.fromEntries(PERMISSIONS_CATALOG.flatMap(module => module.menus.flatMap(menu => menu.actions.map(action => [permissionKey(module.id, menu.id, action), true]))));
        const initialPassword = `Ox-${Array.from(crypto.getRandomValues(new Uint8Array(6)), value => (value % 36).toString(36)).join('').toUpperCase()}`;
        const emailPrefix = dataToSave.correo_administrador.split('@')[0] || 'administrador';
        const companySlug = dataToSave.empresa.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8).toLowerCase();
        const baseUsername = `${emailPrefix.replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase()}.${companySlug}`;
        let adminUsername = baseUsername;
        const { data: existingUsers } = await supabase.from('usuarios').select('usuario').ilike('usuario', `${baseUsername}%`);
        const usedNames = new Set((existingUsers || []).map(item => item.usuario));
        let suffix = 2;
        while (usedNames.has(adminUsername)) adminUsername = `${baseUsername}${suffix++}`;

        const { error: roleError } = await supabase.from('roles').insert([{
          nombre: adminRoleName,
          rol_base: 'Administrador Empresa',
          descripcion: 'Administración general de la empresa y configuración inicial de permisos.',
          empresa: dataToSave.empresa,
          modulos: '',
          submenus: '',
          permisos: adminPermissions,
          archivado: false
        }]);
        if (roleError) {
          await supabase.from('config_empresa').delete().eq('empresa', dataToSave.empresa);
          throw roleError;
        }

        const { error: userError } = await supabase.from('usuarios').insert([{
          usuario: adminUsername,
          nombre: dataToSave.administrador,
          correo: dataToSave.correo_administrador,
          cargo: 'Administrador de Empresa',
          contrasena: initialPassword,
          empresa: dataToSave.empresa,
          rol: adminRoleName,
          rol_base: 'Administrador Empresa',
          obras: 'todas',
          modulos: dataToSave.modulos_activos,
          submenus: dataToSave.submenus_activos,
          permisos: adminPermissions
        }]);
        if (userError) {
          await supabase.from('roles').delete().eq('empresa', dataToSave.empresa).eq('nombre', adminRoleName);
          await supabase.from('config_empresa').delete().eq('empresa', dataToSave.empresa);
          throw userError;
        }

        let credentialsMailSent = false;
        try {
          const mailResult = await sendSystemEmail({
            to: dataToSave.correo_administrador,
            subject: `Bienvenido a Obraxis · ${dataToSave.empresa}`,
            htmlContent: `<div style="max-width:650px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;font-family:Arial,sans-serif;color:#1e293b"><h2 style="color:#073b76">Tu empresa ya está habilitada en Obraxis</h2><p>Hola <strong>${dataToSave.administrador}</strong>,</p><p>Se creó la cuenta inicial de administración para <strong>${dataToSave.empresa}</strong>.</p><div style="background:#f8fafc;border-radius:12px;padding:18px;margin:20px 0"><p><strong>Usuario:</strong> ${adminUsername}</p><p><strong>Contraseña temporal:</strong> ${initialPassword}</p><p><strong>Rol:</strong> ${adminRoleName}</p></div><p style="text-align:center"><a href="https://www.obraxis.cl/login" style="display:inline-block;background:#073b76;color:#fff;padding:12px 22px;border-radius:9px;text-decoration:none;font-weight:bold">Ingresar a Obraxis</a></p><p style="font-size:12px;color:#64748b">Al ingresar podrás cambiar nombres, crear nuevos roles y configurar sus permisos sin acceder a información de otras empresas.</p></div>`,
            permissionKey: 'admin.usuarios.enviar'
          });
          credentialsMailSent = Boolean(mailResult?.success);
          if (!credentialsMailSent) console.error('No fue posible enviar las credenciales:', mailResult?.error);
        } catch (mailError) {
          console.error('Empresa creada, pero no fue posible enviar las credenciales:', mailError);
        }

        setSuccessMsg(credentialsMailSent
          ? `Nueva empresa creada. Usuario inicial: ${adminUsername}. Se enviaron las credenciales a ${dataToSave.correo_administrador}.`
          : `Nueva empresa creada. Usuario: ${adminUsername} · Contraseña temporal: ${initialPassword}. No fue posible enviar el correo; guarda estas credenciales.`);
      }

      fetchAllCompanies();
      setTimeout(() => setCompanyModalOpen(false), 1500);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setCompanyModalLoading(false);
    }
  };

  const handleSendTestEmail = async () => {
    setTestMailLoading(true);
    try {
      const testHtml = `
        <div style="font-family: sans-serif; padding: 25px; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; rounded: 12px; background-color: #ffffff;">
          <h2 style="color: #2563eb; margin-top: 0;">🧪 Prueba de Conexión de Correo</h2>
          <p style="color: #334155; font-size: 14px; line-height: 1.5;">Este correo confirma que la configuración de la API de Resend para el dominio <b>obraxis.cl</b> funciona correctamente.</p>
          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 15px; margin: 20px 0;">
            <p style="margin: 0; font-size: 12px; color: #475569;"><b>Remitente:</b> ${companyFormData.email_sender}</p>
            <p style="margin: 5px 0 0 0; font-size: 12px; color: #475569;"><b>Estado:</b> Conexión exitosa ✅</p>
          </div>
          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 11px; color: #64748b; text-align: center; margin: 0;">Enviado por Obraxis - Portal de Proyectos</p>
        </div>
      `;
      const recipient = user.correo || 'notificaciones@obraxis.cl';
      const res = await sendSystemEmail({
        to: recipient,
        subject: '🧪 Prueba de Envío de Correo - Obraxis',
        htmlContent: testHtml,
        permissionKey: 'admin.permisos.enviar'
      });

      if (res.success) {
        alert(`¡Correo de prueba enviado con éxito a ${recipient}!`);
      } else {
        alert(`Error al enviar: ${res.error}`);
      }
    } catch (err) {
      alert(`Error: ${err.message}`);
    } finally {
      setTestMailLoading(false);
    }
  };

  const handleDeleteCompany = async (comp) => {
    if (!isObraxisGlobalAdmin) {
      alert('Solo Obraxis puede eliminar empresas.');
      return;
    }
    if (comp.empresa === 'Obraxis') {
      alert("No se puede eliminar la empresa principal Obraxis.");
      return;
    }
    if (comp.empresa === user.empresa) {
      alert("No puedes eliminar la empresa a la que perteneces actualmente.");
      return;
    }
    if (!window.confirm(`¿Estás seguro de que deseas eliminar la empresa ${comp.empresa}? Se borrarán sus datos visuales.`)) return;

    try {
      const { error } = await supabase.from('config_empresa').delete().eq('id', comp.id);
      if (error) throw error;
      fetchAllCompanies();
    } catch (err) {
      alert(`Error al eliminar empresa: ${err.message}`);
    }
  };

  const fetchPlatformSettings = async () => {
    setPlatLoading(true);
    setPlatSuccess('');
    setPlatError('');
    try {
      const [{ data, error }, { data: sessionData }, aiProbe, mailProbe] = await Promise.all([
        supabase.from('config_global_obraxis').select('*').eq('id', 1).maybeSingle(),
        supabase.auth.getSession(),
        supabase.functions.invoke('leer-boleta-ia', { body: {} }),
        supabase.functions.invoke('enviar-correo-sistema', { body: { action: 'health', permissionKey: 'admin.permisos.enviar' } })
      ]);
      if (error) throw error;
      if (data) setGlobalSettings(current => ({ ...current, ...data, hora_resumen_diario: String(data.hora_resumen_diario || '18:00').slice(0, 5) }));
      setServiceStatus({
        database: true,
        auth: Boolean(sessionData?.session?.user),
        email: !mailProbe?.error && Boolean(mailProbe?.data?.configured),
        ai: !aiProbe?.error || ![401, 503].includes(Number(aiProbe?.error?.context?.status || 0))
      });
    } catch (err) {
      setServiceStatus(current => ({ ...current, database: false }));
      setPlatError(err.message);
    } finally {
      setPlatLoading(false);
    }
  };

  const handleSavePlatformSettings = async (e) => {
    e.preventDefault();
    setPlatLoading(true);
    setPlatSuccess('');
    setPlatError('');
    try {
      const { error } = await supabase
        .from('config_global_obraxis')
        .upsert({ ...globalSettings, id: 1, actualizado_por: user?.usuario || user?.correo || 'Obraxis', updated_at: new Date().toISOString() }, { onConflict: 'id' });
      if (error) throw error;
      const { error: compatibilityError } = await supabase.from('config_empresa').update({
        email_sender: globalSettings.correo_remitente,
        updated_at: new Date().toISOString()
      }).eq('empresa', 'Obraxis');
      if (compatibilityError) throw compatibilityError;
      setPlatSuccess('Configuración global de Obraxis actualizada correctamente.');
    } catch (err) {
      setPlatError(err.message);
    } finally {
      setPlatLoading(false);
    }
  };

  const handleSendPlatformTestEmail = async () => {
    const senderToUse = globalSettings.correo_remitente.trim();
    setPlatTestMailLoading(true);
    try {
      const testHtml = `
        <div style="font-family: sans-serif; padding: 25px; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
          <h2 style="color: #2563eb; margin-top: 0;">🧪 Prueba de Conexión de Correo Global</h2>
          <p style="color: #334155; font-size: 14px; line-height: 1.5;">Este correo confirma que la configuración de la API de Resend para el dominio global <b>obraxis.cl</b> funciona correctamente.</p>
          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 15px; margin: 20px 0;">
            <p style="margin: 0; font-size: 12px; color: #475569;"><b>Remitente Global:</b> ${senderToUse}</p>
            <p style="margin: 5px 0 0 0; font-size: 12px; color: #475569;"><b>Estado:</b> Conexión exitosa ✅</p>
          </div>
          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 11px; color: #64748b; text-align: center; margin: 0;">Enviado por Obraxis - Portal de Proyectos</p>
        </div>
      `;
      const recipient = user.correo || 'notificaciones@obraxis.cl';
      const res = await sendSystemEmail({
        to: recipient,
        subject: '🧪 Prueba de Envío de Correo Global - Obraxis',
        htmlContent: testHtml,
        customSender: senderToUse,
        permissionKey: 'admin.permisos.enviar'
      });

      if (res.success) {
        alert(`¡Correo de prueba enviado con éxito a ${recipient}!`);
      } else {
        alert(`Error al enviar: ${res.error}`);
      }
    } catch (err) {
      alert(`Error: ${err.message}`);
    } finally {
      setPlatTestMailLoading(false);
    }
  };

  // --- CRUD DE ALERTAS (EXISTENTE) ---
  const handleOpenAddModal = () => {
    setEditingConfig(null);
    setFormData({
      tipo: 'Produccion Diaria',
      correos: '',
      filtro: ''
    });
    setSuccessMsg('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleOpenEditModal = (cfg) => {
    setEditingConfig(cfg);
    setFormData({
      tipo: cfg.tipo || 'Produccion Diaria',
      correos: cfg.correos || '',
      filtro: cfg.filtro || ''
    });
    setSuccessMsg('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleDeleteConfig = async (cfg) => {
    if (!window.confirm(`¿Estás seguro de que deseas eliminar la alerta para ${cfg.tipo}?`)) return;

    try {
      const { error } = await supabase.from('config_correos').delete().eq('id', cfg.id);
      if (error) throw error;
      fetchData();
    } catch (err) {
      alert(`Error al eliminar: ${err.message}`);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalLoading(true);
    setSuccessMsg('');
    setErrorMsg('');

    const emails = formData.correos.split(',').map(email => email.trim());
    const invalidEmail = emails.find(email => {
      const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return !re.test(email);
    });

    if (invalidEmail) {
      setErrorMsg(`El correo "${invalidEmail}" no tiene un formato válido.`);
      setModalLoading(false);
      return;
    }

    const dataToSave = {
      tipo: formData.tipo,
      correos: emails.join(', '),
      filtro: formData.filtro || null,
      empresa: user?.empresa
    };

    try {
      if (editingConfig) {
        const { error } = await supabase
          .from('config_correos')
          .update(dataToSave)
          .eq('id', editingConfig.id);
        if (error) throw error;
        setSuccessMsg('Alerta guardada con éxito.');
      } else {
        const { error } = await supabase.from('config_correos').insert([dataToSave]);
        if (error) throw error;
        setSuccessMsg('Nueva alerta de reporte configurada correctamente.');
      }

      fetchData();
      setTimeout(() => setModalOpen(false), 1500);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setModalLoading(false);
    }
  };

  const filteredConfigs = configs.filter(c => {
    return (
      (c.tipo && c.tipo.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (c.correos && c.correos.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (c.filtro && c.filtro.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  });

  const filteredUsers = usersList.filter(u => {
    const needle = searchUserQuery.trim().toLowerCase();
    const matchesSearch = !needle || [u.usuario, u.nombre, u.correo, u.cargo, u.empresa, u.rol]
      .some(value => String(value || '').toLowerCase().includes(needle));
    const matchesCompany = userCompanyFilter === 'todas' || u.empresa === userCompanyFilter;
    const matchesRole = userRoleFilter === 'todos' || u.rol === userRoleFilter;
    return matchesSearch && matchesCompany && matchesRole;
  });

  const userCompanies = [...new Set(usersList.map(u => u.empresa).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const userRoles = [...new Set(usersList.map(u => u.rol).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const usersWithAuth = usersList.filter(u => u.auth_user_id).length;
  const usersWithoutEmail = usersList.filter(u => !u.correo).length;
  const moduleLabel = (moduleId) => moduleCatalog.find(item => item.id === moduleId)?.label || moduleId;

  const filteredCompanies = allCompaniesList.filter(c => {
    return c.empresa && c.empresa.toLowerCase().includes(searchCompanyQuery.toLowerCase());
  });

  const tiposReporte = ['Produccion Diaria', 'Uso Maquinaria', 'Asistencia Personal', 'Prevencion y Seguridad'];
  const moduleCatalog = [
    { id: 'admin', label: 'Administración', description: 'Usuarios, roles, permisos y configuración base.', base: true },
    { id: 'obras', label: 'Proyectos y Obras', description: 'Gestión diaria, planificación, costos y control de obras.' },
    { id: 'presupuestos', label: 'Presupuestos', description: 'APU, estimaciones, recursos y cronogramas.' },
    { id: 'rrhh', label: 'Recursos Humanos', description: 'Personal, contratos, asistencia y asignaciones.' },
    { id: 'maquinaria', label: 'Maquinaria y Equipos', description: 'Inventario, uso, mantenciones y disponibilidad.' },
    { id: 'bodega', label: 'Bodega e Inventario', description: 'Stock, movimientos y centros de gestión.' },
    { id: 'prevencion', label: 'Prevención, Calidad y Medio Ambiente', description: 'Registros, procedimientos, incidentes y matrices.' },
    { id: 'formularios_capacitaciones', label: 'Formularios y Capacitación', description: 'Formularios dinámicos, registros y cursos.' },
    { id: 'calidad', label: 'Calidad', description: 'PAC, RDI, recepciones y no conformidades.' },
    { id: 'acreditaciones', label: 'Acreditaciones', description: 'Empresas, personal, equipos y documentación.' },
    { id: 'clientes', label: 'Clientes', description: 'Contactos, oportunidades y relación comercial.' },
    { id: 'mandante', label: 'Gestión del Mandante', description: 'Proyectos, contratos, empresas vinculadas y acreditaciones del mandante.' },
    { id: 'facturacion', label: 'Facturación Electrónica', description: 'Centros de gestión, DTE, compras y ventas.' },
    { id: 'gastos', label: 'Rendición de Gastos', description: 'Rendiciones, comprobantes y aprobaciones.' }
  ];
  const modulosDisponibles = moduleCatalog.map(item => item.id);
  const submenusDisponibles = [
    { id: 'prevencion_formularios', label: 'Prevención: Plantillas de Formularios', modulo: 'prevencion' },
    { id: 'prevencion_cumplimiento', label: 'Prevención: Matriz de Cumplimiento', modulo: 'prevencion' },
    { id: 'prevencion_capacitaciones', label: 'Prevención: Capacitaciones', modulo: 'prevencion' },
    { id: 'prevencion_estadisticas', label: 'Prevención: Estadísticas y Reportes', modulo: 'prevencion' },
    { id: 'presupuestos_items', label: 'Presupuestos: APU y Estimación', modulo: 'presupuestos' },
    { id: 'presupuestos_cronograma', label: 'Presupuestos: Cronograma Gantt', modulo: 'presupuestos' },
    { id: 'presupuestos_recursos', label: 'Presupuestos: Listado de Recursos', modulo: 'presupuestos' },
    { id: 'presupuestos_indirectos', label: 'Presupuestos: Costos Indirectos', modulo: 'presupuestos' },
    { id: 'facturacion_emitidos', label: 'Facturación: Historial DTE', modulo: 'facturacion' },
    { id: 'facturacion_clientes', label: 'Facturación: Directorio de Clientes', modulo: 'facturacion' },
    { id: 'facturacion_configuracion', label: 'Facturación: Ajustes de Factura', modulo: 'facturacion' },
    { id: 'facturacion_operacion_dte', label: 'Facturación: Operación DTE completa', modulo: 'facturacion' },
    { id: 'obras_produccion', label: 'Obras: Avance de Producción', modulo: 'obras' },
    { id: 'obras_asistencia', label: 'Obras: Asistencia Diaria', modulo: 'obras' },
    { id: 'obras_maquinaria', label: 'Obras: Reporte de Maquinaria', modulo: 'obras' },
    { id: 'obras_materiales', label: 'Obras: Ingreso/Uso de Materiales', modulo: 'obras' }
  ];

  const toggleCompanyModule = (moduleId) => {
    if (moduleId === 'admin') return;
    const currentModules = companyFormData.modulos_activos || [];
    const isActive = currentModules.includes(moduleId);
    const moduleSubmenus = submenusDisponibles.filter(item => item.modulo === moduleId).map(item => item.id);
    setCompanyFormData(current => ({
      ...current,
      modulos_activos: isActive
        ? currentModules.filter(item => item !== moduleId)
        : Array.from(new Set([...currentModules, moduleId, 'admin'])),
      submenus_activos: isActive
        ? (current.submenus_activos || []).filter(item => !moduleSubmenus.includes(item))
        : Array.from(new Set([...(current.submenus_activos || []), ...moduleSubmenus]))
    }));
  };

  return (
    <div className="space-y-4">
      
      {/* Encabezado */}
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={onBack} className="shrink-0 rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900" title="Volver" aria-label="Volver">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="shrink-0 rounded-xl bg-slate-50 p-2.5 text-primary"><Settings className="h-6 w-6" /></div>
            <div className="min-w-0">
              <h1 className="text-lg font-black leading-tight tracking-tight text-slate-900 sm:text-xl">Panel de Configuración General</h1>
              <p className="mt-1 text-xs font-normal leading-relaxed text-slate-500 sm:text-[13px]">Administra notificaciones, identidad corporativa, usuarios, roles, permisos y empresas desde un solo lugar.</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
        
        {activeTab === 'alertas' && (
          <button
            onClick={handleOpenAddModal}
            className="bg-primary hover:bg-primary-hover text-white font-semibold px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Configurar Alerta</span>
          </button>
        )}

        {activeTab === 'usuarios' && (
          <button
            onClick={handleOpenAddUserModal}
            className="bg-primary hover:bg-primary-hover text-white font-semibold px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Agregar Usuario</span>
          </button>
        )}

        {activeTab === 'roles' && (
          <button
            onClick={handleOpenAddRoleModal}
            className="bg-primary hover:bg-primary-hover text-white font-semibold px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Agregar Rol</span>
          </button>
        )}

        {activeTab === 'empresas' && isObraxisGlobalAdmin && (
          <button
            onClick={handleOpenAddCompanyModal}
            className="bg-primary hover:bg-primary-hover text-white font-semibold px-3 py-2 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Agregar Empresa</span>
          </button>
        )}
          </div>
        </div>
      </div>

      {/* Tabs Layout */}
      <div className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        <button
          onClick={() => setActiveTab('notificaciones')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'notificaciones'
              ? 'bg-slate-950 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Bell className="h-4 w-4" />
          Responsables y notificaciones
        </button>
        <button
          onClick={() => setActiveTab('branding')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'branding' 
              ? 'bg-slate-950 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Palette className="h-4 w-4" />
          Marca Corporativa
        </button>
        <button
          onClick={() => setActiveTab('usuarios')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'usuarios' 
              ? 'bg-slate-950 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Users className="h-4 w-4" />
          Gestión de Usuarios
        </button>
        <button
          onClick={() => setActiveTab('roles')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'roles' 
              ? 'bg-slate-950 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          Roles
        </button>
        <button
          onClick={() => setActiveTab('permisos')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'permisos'
              ? 'bg-slate-950 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Workflow className="h-4 w-4" />
          Permisos y Flujos
        </button>
        <button onClick={() => setActiveTab('contactos')} className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${activeTab === 'contactos' ? 'bg-slate-950 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}><MessageSquareText className="h-4 w-4" />Contactos</button>
        <button
          onClick={() => setActiveTab('auditoria')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'auditoria' ? 'bg-slate-950 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <ScrollText className="h-4 w-4" />
          Auditoría General
        </button>
        {isObraxisGlobalAdmin && (
          <button
            onClick={() => setActiveTab('empresas')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'empresas' 
                ? 'bg-slate-950 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Building2 className="h-4 w-4" />
            Gestión de Empresas
          </button>
        )}
        {isObraxisGlobalAdmin && (
          <button
            onClick={() => setActiveTab('plataforma')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === 'plataforma' 
                ? 'bg-slate-950 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Settings className="h-4 w-4" />
            Ajustes Globales Obraxis
          </button>
        )}
      </div>

      <button type="button" onClick={() => setActiveTab('centros')} className="rounded-xl border bg-white px-4 py-2.5 text-xs font-bold">Centros de gestión</button>
      {/* RENDER SECCIONES */}
      {activeTab === 'notificaciones' ? (
        <NotificationMaster user={user} obras={obras} roles={rolesList} />
      ) : activeTab === 'centros' ? (
        <ManagementCenters user={user} />
      ) : activeTab === 'contactos' ? (
        <ContactInbox user={user} />
      ) : activeTab === 'auditoria' ? (
        <PlatformAudit user={user} />
      ) : activeTab === 'alertas' ? (
        <>
          {/* Buscador de alertas */}
          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-sm">
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                placeholder="Buscar por tipo de reporte o correo..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 text-slate-800 font-medium w-full px-3 py-2 border rounded-lg border-slate-200 focus:outline-none focus:border-primary transition text-xs"
              />
            </div>
          </div>

          {/* Listado de alertas */}
          {loading ? (
            <p className="text-sm text-slate-500 p-2">⏳ Cargando alertas...</p>
          ) : filteredConfigs.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">No se encontraron alertas.</p>
          ) : (
            <div className="space-y-4">
              {filteredConfigs.map((cfg) => (
                <div 
                  key={cfg.id} 
                  className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3 hover:border-slate-300 transition duration-200"
                >
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                        <Mail className="w-4 h-4 text-primary" />
                        <span>{cfg.tipo}</span>
                      </h3>
                      {cfg.filtro && (
                        <span className="text-[9px] font-bold bg-blue-50 text-primary border border-blue-150 px-2 py-0.5 rounded-full inline-flex items-center gap-0.5">
                          <Filter className="w-2.5 h-2.5" />
                          <span>Proyecto: {cfg.filtro}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex gap-1.5">
                      <button
                        onClick={() => handleOpenEditModal(cfg)}
                        className="p-1.5 hover:bg-slate-100 text-primary rounded-lg transition cursor-pointer"
                        title="Editar"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteConfig(cfg)}
                        className="p-1.5 hover:bg-red-50 text-red-600 rounded-lg transition cursor-pointer"
                        title="Eliminar"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="text-xs space-y-1 font-medium text-slate-600 border-t border-slate-100 pt-2">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Destinatarios</p>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {cfg.correos.split(',').map((email, idx) => (
                        <span key={idx} className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md text-[10px]">
                          {email.trim()}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : activeTab === 'branding' ? (
        /* Branding editor de mi empresa */
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm max-w-lg space-y-6">
          <div>
            <h3 className="font-bold text-slate-800 text-sm">Personalización Visual de la Empresa</h3>
            <p className="text-xs text-slate-500 mt-1">Define el logo corporativo y la paleta de colores para tu portal ({user.empresa}) en vivo.</p>
          </div>

          {brandingSuccess && <div className="bg-emerald-50 text-emerald-700 p-3 rounded-lg text-xs font-semibold">{brandingSuccess}</div>}
          {brandingError && <div className="bg-red-50 text-red-700 p-3 rounded-lg text-xs font-semibold">{brandingError}</div>}

          {brandingLoading && !logoBase64 ? (
            <p className="text-xs text-slate-500">⏳ Cargando configuraciones...</p>
          ) : (
            <form onSubmit={handleSaveBranding} className="space-y-5">
              
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-2">Logotipo de la Empresa (Máx 5MB)</label>
                <div className="flex items-center gap-4">
                  {logoBase64 ? (
                    <div className="border border-slate-200 p-2 rounded-xl bg-slate-50 flex items-center justify-center h-20 w-36 overflow-hidden">
                      <img src={logoBase64} className="max-h-full max-w-full object-contain" alt="Preview Logo" />
                    </div>
                  ) : (
                    <div className="border border-dashed border-slate-300 rounded-xl flex items-center justify-center h-20 w-36 bg-slate-50 text-[10px] text-slate-400 font-bold uppercase p-2 text-center">
                      Sin Logo
                    </div>
                  )}
                  <div className="flex-1">
                    <input
                      type="file"
                      accept="image/*"
                      id="logo-upload"
                      onChange={handleLogoChange}
                      className="hidden"
                    />
                    <label
                      htmlFor="logo-upload"
                      className="inline-block bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-3 py-2 rounded-lg text-xs cursor-pointer transition border border-slate-250"
                    >
                      Subir Imagen
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Color Principal</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-10 h-10 border border-slate-200 rounded-lg cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      placeholder="#1e3a8a"
                      className="border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 w-full uppercase focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Color Hover</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="w-10 h-10 border border-slate-200 rounded-lg cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      placeholder="#1d4ed8"
                      className="border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 w-full uppercase focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={brandingLoading}
                className="w-full bg-primary hover:bg-primary-hover text-white font-bold py-3 rounded-lg text-xs shadow-sm transition disabled:opacity-75"
              >
                Guardar Personalización
              </button>
            </form>
          )}
        </div>
      ) : activeTab === 'usuarios' ? (
        /* PANEL DE USUARIOS */
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Usuarios', value: usersList.length, detail: isObraxisGlobalAdmin ? 'En todas las empresas' : `En ${user?.empresa}`, icon: Users, tone: 'text-primary bg-blue-50' },
              { label: 'Con acceso seguro', value: usersWithAuth, detail: `${usersList.length ? Math.round((usersWithAuth / usersList.length) * 100) : 0}% vinculados a Auth`, icon: ShieldCheck, tone: 'text-emerald-700 bg-emerald-50' },
              { label: 'Roles en uso', value: userRoles.length, detail: 'Perfiles asignados', icon: BriefcaseBusiness, tone: 'text-violet-700 bg-violet-50' },
              { label: 'Datos incompletos', value: usersWithoutEmail, detail: 'Usuarios sin correo', icon: AlertCircle, tone: usersWithoutEmail ? 'text-amber-700 bg-amber-50' : 'text-slate-600 bg-slate-50' }
            ].map(({ label, value, detail, icon: Icon, tone }) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-wider text-slate-400">{label}</p><p className="mt-1 text-2xl font-black text-slate-900">{value}</p></div><span className={`rounded-xl p-2 ${tone}`}><Icon className="h-4 w-4" /></span></div>
                <p className="mt-2 text-[11px] text-slate-500">{detail}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className={`grid gap-3 ${isObraxisGlobalAdmin ? 'lg:grid-cols-[minmax(260px,1fr)_220px_220px]' : 'lg:grid-cols-[minmax(260px,1fr)_240px]'}`}>
              <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="search" placeholder="Buscar nombre, usuario, correo, cargo..." value={searchUserQuery} onChange={(e) => setSearchUserQuery(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs font-medium text-slate-800 outline-none transition focus:border-primary focus:bg-white" /></div>
              {isObraxisGlobalAdmin && <select value={userCompanyFilter} onChange={(e) => setUserCompanyFilter(e.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-primary"><option value="todas">Todas las empresas</option>{userCompanies.map(company => <option key={company} value={company}>{company}</option>)}</select>}
              <select value={userRoleFilter} onChange={(e) => setUserRoleFilter(e.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-primary"><option value="todos">Todos los roles</option>{userRoles.map(role => <option key={role} value={role}>{role}</option>)}</select>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500"><span>{filteredUsers.length} de {usersList.length} usuarios</span>{(searchUserQuery || userCompanyFilter !== 'todas' || userRoleFilter !== 'todos') && <button type="button" onClick={() => { setSearchUserQuery(''); setUserCompanyFilter('todas'); setUserRoleFilter('todos'); }} className="font-bold text-primary hover:underline">Limpiar filtros</button>}</div>
          </div>

          {loading ? <p className="p-2 text-sm text-slate-500">Cargando usuarios...</p> : filteredUsers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center"><Users className="mx-auto h-7 w-7 text-slate-300" /><p className="mt-3 text-sm font-bold text-slate-700">No encontramos usuarios</p><p className="mt-1 text-xs text-slate-400">Prueba cambiando los filtros o crea un nuevo usuario.</p></div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="hidden grid-cols-[minmax(260px,1.5fr)_minmax(170px,.8fr)_minmax(170px,.8fr)_minmax(220px,1fr)_88px] gap-4 border-b border-slate-200 bg-slate-50 px-5 py-3 text-[10px] font-black uppercase tracking-wider text-slate-400 lg:grid"><span>Usuario</span><span>Empresa</span><span>Rol y cargo</span><span>Accesos</span><span className="text-right">Acciones</span></div>
              {filteredUsers.map((usr) => {
                const modules = String(usr.modulos || '').split(',').map(m => m.trim()).filter(Boolean);
                const initials = String(usr.nombre || usr.usuario || 'U').split(/\s+/).slice(0, 2).map(part => part[0]).join('');
                return <div key={usr.id} className="grid gap-4 border-b border-slate-100 px-5 py-4 transition last:border-b-0 hover:bg-slate-50/70 lg:grid-cols-[minmax(260px,1.5fr)_minmax(170px,.8fr)_minmax(170px,.8fr)_minmax(220px,1fr)_88px] lg:items-center">
                  <div className="flex min-w-0 items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-black uppercase text-primary">{initials}</div><div className="min-w-0"><p className="truncate text-sm font-black text-slate-900">{usr.nombre || usr.usuario}</p><p className="mt-0.5 flex items-center gap-1 truncate text-[11px] font-semibold text-slate-500"><AtSign className="h-3 w-3" />{usr.usuario}{usr.correo ? ` · ${usr.correo}` : ''}</p></div></div>
                  <div><p className="text-xs font-bold text-slate-700 lg:hidden">Empresa</p><p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-600"><Building2 className="h-3.5 w-3.5 text-slate-400" />{usr.empresa || 'Sin empresa'}</p></div>
                  <div><p className="text-xs font-bold text-slate-700 lg:hidden">Rol y cargo</p><p className="mt-1 text-xs font-bold text-slate-800">{usr.rol || 'Sin rol'}</p><p className="mt-0.5 text-[11px] text-slate-500">{usr.cargo || 'Cargo no informado'}</p></div>
                  <div><p className="text-xs font-bold text-slate-700 lg:hidden">Accesos</p><div className="mt-1 flex flex-wrap gap-1.5">{modules.length ? <>{modules.slice(0, 3).map(m => <span key={m} className="rounded-md border border-emerald-100 bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">{moduleLabel(m)}</span>)}{modules.length > 3 && <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-600">+{modules.length - 3}</span>}</> : <span className="text-[10px] italic text-slate-400">Sin módulos</span>}</div><p className="mt-1.5 flex items-center gap-1 text-[10px] text-slate-400"><ShieldCheck className="h-3 w-3" />{usr.auth_user_id ? 'Acceso seguro activo' : 'Pendiente de vincular a Auth'}</p></div>
                  <div className="flex justify-end gap-1.5"><button onClick={() => handleOpenEditUserModal(usr)} className="rounded-lg p-2 text-primary transition hover:bg-blue-50" title="Editar usuario"><Edit className="h-4 w-4" /></button><button onClick={() => handleDeleteUser(usr)} disabled={usr.usuario === user.usuario} className="rounded-lg p-2 text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30" title={usr.usuario === user.usuario ? 'No puedes eliminar tu usuario actual' : 'Eliminar usuario'}><Trash2 className="h-4 w-4" /></button></div>
                </div>;
              })}
            </div>
          )}
        </>
      ) : activeTab === 'permisos' ? (
        <PermissionsGovernancePanel user={user} initialRoleId={roleToConfigure} />
      ) : activeTab === 'roles' ? (
        /* PANEL DE ROLES PERSONALIZADOS */
        <>
          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-sm">
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                placeholder="Buscar por nombre de rol o descripción..."
                value={searchRoleQuery}
                onChange={(e) => setSearchRoleQuery(e.target.value)}
                className="pl-9 text-slate-800 font-medium w-full px-3 py-2 border rounded-lg border-slate-200 focus:outline-none focus:border-primary transition text-xs"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {rolesList.filter(role => 
                role.nombre.toLowerCase().includes(searchRoleQuery.toLowerCase()) ||
                (role.descripcion && role.descripcion.toLowerCase().includes(searchRoleQuery.toLowerCase()))
              ).map((role) => (
                <div key={role.id} className={`bg-white border rounded-2xl p-5 shadow-sm space-y-4 hover:shadow-md transition ${role.archivado ? 'border-amber-200 opacity-75' : 'border-slate-200'}`}>
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-800">{role.nombre}</h3>
                        {role.archivado && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-black uppercase text-amber-800">Archivado</span>}
                      </div>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5 uppercase tracking-wider">
                        Empresa: {role.empresa}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => { setRoleToConfigure(String(role.id)); setActiveTab('permisos'); }} className="p-1.5 hover:bg-emerald-50 text-emerald-700 rounded-lg transition cursor-pointer" title="Configurar permisos">
                        <ShieldCheck className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDuplicateRole(role)} className="p-1.5 hover:bg-slate-100 text-slate-600 rounded-lg transition cursor-pointer" title="Duplicar">
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleOpenEditRoleModal(role)}
                        className="p-1.5 hover:bg-slate-100 text-primary rounded-lg transition cursor-pointer"
                        title="Editar"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleToggleArchiveRole(role)} className="p-1.5 hover:bg-amber-50 text-amber-700 rounded-lg transition cursor-pointer" title={role.archivado ? 'Restaurar' : 'Archivar'}>
                        {role.archivado ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => handleDeleteRole(role)}
                        className="p-1.5 hover:bg-red-50 text-red-650 rounded-lg transition cursor-pointer"
                        title="Eliminar"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {role.descripcion && (
                    <p className="text-xs text-slate-500 line-clamp-2">{role.descripcion}</p>
                  )}

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Usuarios asignados</span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-700">{usersList.filter(usr => usr.empresa === role.empresa && usr.rol === role.nombre).length}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : activeTab === 'empresas' && isObraxisGlobalAdmin ? (
        /* PANEL DE EMPRESAS (Solo superusuario Obraxis) */
        <>
          <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-sm">
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                placeholder="Buscar por nombre de empresa..."
                value={searchCompanyQuery}
                onChange={(e) => setSearchCompanyQuery(e.target.value)}
                className="pl-9 text-slate-800 font-medium w-full px-3 py-2 border rounded-lg border-slate-200 focus:outline-none focus:border-primary transition text-xs"
              />
            </div>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500 p-2">⏳ Cargando empresas...</p>
          ) : filteredCompanies.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">No se encontraron empresas.</p>
          ) : (
            <div className="space-y-4">
              {filteredCompanies.map((comp) => (
                <div 
                  key={comp.id} 
                  className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4 hover:border-slate-300 transition duration-200"
                >
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-4">
                      {companyLogoSrc(comp) ? (
                        <img src={companyLogoSrc(comp)} className="h-10 max-w-[120px] object-contain border border-slate-100 p-1 rounded" alt="Logo" />
                      ) : (
                        <div className="h-10 w-16 bg-slate-100 flex items-center justify-center rounded text-[10px] text-slate-400 font-bold uppercase">No Logo</div>
                      )}
                      <div>
                        <h3 className="text-sm font-bold text-slate-800">{comp.empresa}</h3>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="inline-block w-3.5 h-3.5 rounded border border-slate-200" style={{ backgroundColor: comp.color_primario }} title="Color principal" />
                          <span className="inline-block w-3.5 h-3.5 rounded border border-slate-200" style={{ backgroundColor: comp.color_secundario }} title="Color Hover" />
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-1.5">
                      <button
                        onClick={() => handleOpenEditCompanyModal(comp)}
                        className="p-1.5 hover:bg-slate-100 text-primary rounded-lg transition cursor-pointer"
                        title="Editar"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteCompany(comp)}
                        className="p-1.5 hover:bg-red-50 text-red-600 rounded-lg transition cursor-pointer"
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
        </>
      ) : (
        /* PANEL DE PLATAFORMA GLOBAL (Ajustes Obraxis) */
        <div className="space-y-4">
          <div className="rounded-3xl border border-slate-200 bg-slate-950 p-5 text-white shadow-sm sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"><div className="flex items-center gap-3"><span className="rounded-2xl bg-white/10 p-3"><Server className="h-6 w-6" /></span><div><h3 className="text-lg font-black">Operación global de Obraxis</h3><p className="mt-1 text-xs text-slate-300">Gobierna servicios, parámetros, límites y valores predeterminados para todas las empresas.</p></div></div><button type="button" onClick={fetchPlatformSettings} disabled={platLoading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 px-4 py-2 text-xs font-bold transition hover:bg-white/10 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${platLoading ? 'animate-spin' : ''}`} />Verificar servicios</button></div>
            <div className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-4">{[
              ['Base de datos', serviceStatus.database, Database], ['Supabase Auth', serviceStatus.auth, ShieldCheck], ['Correo Resend', serviceStatus.email, Mail], ['Inteligencia artificial', serviceStatus.ai, Sparkles]
            ].map(([label, ok, Icon]) => <div key={label} className="rounded-xl border border-white/10 bg-white/5 p-3"><div className="flex items-center justify-between gap-2"><Icon className="h-4 w-4 text-slate-300" />{ok ? <CircleCheck className="h-4 w-4 text-emerald-400" /> : <CircleX className="h-4 w-4 text-amber-400" />}</div><p className="mt-2 text-xs font-bold">{label}</p><p className={`mt-0.5 text-[10px] ${ok ? 'text-emerald-300' : 'text-amber-300'}`}>{ok ? 'Operativo / configurado' : 'Requiere configuración segura'}</p></div>)}</div>
          </div>

          {platSuccess && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-700">{platSuccess}</div>}
          {platError && <div className="rounded-xl bg-red-50 p-3 text-xs font-semibold text-red-700">{platError}</div>}

          <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
            <nav className="h-fit rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">{[
              ['general','General',Globe2], ['comunicaciones','Comunicaciones',Mail], ['ia','Inteligencia artificial',Sparkles], ['archivos','Archivos y conservación',HardDrive], ['empresas','Empresas nuevas',Building2], ['mantenimiento','Mantenimiento',Settings]
            ].map(([id,label,Icon]) => <button key={id} type="button" onClick={() => setPlatformSection(id)} className={`flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition ${platformSection === id ? 'bg-primary text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'}`}><Icon className="h-4 w-4" />{label}</button>)}</nav>

            <form onSubmit={handleSavePlatformSettings} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              {platLoading ? <div className="flex min-h-64 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div> : <>
                {platformSection === 'general' && <div className="space-y-5"><div><h4 className="text-base font-black text-slate-900">Identidad y operación</h4><p className="mt-1 text-xs text-slate-500">Parámetros utilizados como referencia por todos los módulos.</p></div><div className="grid gap-4 sm:grid-cols-2"><PlatformField label="Nombre de la plataforma" value={globalSettings.nombre_plataforma} onChange={value => setGlobalSettings({...globalSettings,nombre_plataforma:value})} /><PlatformField label="URL pública" type="url" value={globalSettings.url_publica} onChange={value => setGlobalSettings({...globalSettings,url_publica:value})} /><PlatformField label="Correo de soporte" type="email" value={globalSettings.correo_soporte} onChange={value => setGlobalSettings({...globalSettings,correo_soporte:value})} /><PlatformField label="País" value={globalSettings.pais} onChange={value => setGlobalSettings({...globalSettings,pais:value})} /><PlatformField label="Zona horaria" value={globalSettings.zona_horaria} onChange={value => setGlobalSettings({...globalSettings,zona_horaria:value})} /><PlatformField label="Idioma" value={globalSettings.idioma} onChange={value => setGlobalSettings({...globalSettings,idioma:value})} /><PlatformField label="Moneda" value={globalSettings.moneda} onChange={value => setGlobalSettings({...globalSettings,moneda:value})} /></div></div>}
                {platformSection === 'comunicaciones' && <div className="space-y-5"><div><h4 className="text-base font-black text-slate-900">Correo y comunicaciones</h4><p className="mt-1 text-xs text-slate-500">Controla el remitente institucional y la hora de procesos diarios.</p></div><ToggleSetting label="Habilitar correos transaccionales" description="Permite notificaciones, invitaciones e informes automáticos." checked={globalSettings.correo_habilitado} onChange={checked => setGlobalSettings({...globalSettings,correo_habilitado:checked})} /><div className="grid gap-4 sm:grid-cols-2"><PlatformField label="Correo remitente" type="email" value={globalSettings.correo_remitente} onChange={value => setGlobalSettings({...globalSettings,correo_remitente:value})} /><PlatformField label="Responder a" type="email" value={globalSettings.correo_respuesta} onChange={value => setGlobalSettings({...globalSettings,correo_respuesta:value})} /><PlatformField label="Hora de resumen diario" type="time" value={globalSettings.hora_resumen_diario} onChange={value => setGlobalSettings({...globalSettings,hora_resumen_diario:value})} /></div><div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-xs text-blue-800"><p className="font-bold">Credenciales protegidas</p><p className="mt-1 leading-relaxed">Las claves no se muestran ni se editan aquí. Deben administrarse como secretos del servidor. Estado Resend: <strong>{serviceStatus.email ? 'configurado' : 'pendiente'}</strong>.</p></div><button type="button" onClick={handleSendPlatformTestEmail} disabled={platTestMailLoading || !globalSettings.correo_habilitado} className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-50">{platTestMailLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}Enviar correo de prueba</button></div>}
                {platformSection === 'ia' && <div className="space-y-5"><div><h4 className="text-base font-black text-slate-900">Inteligencia artificial</h4><p className="mt-1 text-xs text-slate-500">Define el proveedor y los límites técnicos comunes. El presupuesto y las funciones se administran por empresa.</p></div><ToggleSetting label="Habilitar funciones de IA" description="Interruptor general para todas las funciones inteligentes de Obraxis." checked={globalSettings.ia_habilitada} onChange={checked => setGlobalSettings({...globalSettings,ia_habilitada:checked})} /><div className="grid gap-4 sm:grid-cols-2"><PlatformField label="Proveedor" value={globalSettings.ia_proveedor} onChange={value => setGlobalSettings({...globalSettings,ia_proveedor:value})} /><PlatformField label="Modelo predeterminado" value={globalSettings.ia_modelo} onChange={value => setGlobalSettings({...globalSettings,ia_modelo:value})} /><PlatformField label="Confianza mínima (%)" type="number" min="0" max="100" value={globalSettings.ia_confianza_minima} onChange={value => setGlobalSettings({...globalSettings,ia_confianza_minima:Number(value)})} /><PlatformField label="Imagen máxima (MB)" type="number" min="1" max="50" value={globalSettings.ia_archivo_max_mb} onChange={value => setGlobalSettings({...globalSettings,ia_archivo_max_mb:Number(value)})} /></div><div className="rounded-xl border border-violet-100 bg-violet-50 p-4 text-xs text-violet-800">La clave del proveedor permanece fuera del navegador. Estado: <strong>{serviceStatus.ai ? 'configurada' : 'pendiente de secreto del servidor'}</strong>.</div><AIControlCenter user={user}/></div>}
                {platformSection === 'archivos' && <div className="space-y-5"><div><h4 className="text-base font-black text-slate-900">Archivos y conservación</h4><p className="mt-1 text-xs text-slate-500">Límites comunes para documentos y trazabilidad.</p></div><div className="grid gap-4 sm:grid-cols-2"><PlatformField label="Archivo máximo (MB)" type="number" min="1" max="100" value={globalSettings.archivo_max_mb} onChange={value => setGlobalSettings({...globalSettings,archivo_max_mb:Number(value)})} /><PlatformField label="Conservar documentos (años)" type="number" min="1" max="50" value={globalSettings.retencion_documentos_anos} onChange={value => setGlobalSettings({...globalSettings,retencion_documentos_anos:Number(value)})} /><PlatformField label="Conservar auditoría (años)" type="number" min="1" max="50" value={globalSettings.retencion_auditoria_anos} onChange={value => setGlobalSettings({...globalSettings,retencion_auditoria_anos:Number(value)})} /></div><p className="rounded-xl bg-amber-50 p-4 text-xs leading-relaxed text-amber-800">Estos valores definen la política. La eliminación automática requerirá una tarea programada separada y nunca eliminará documentación contractual sin trazabilidad.</p></div>}
                {platformSection === 'empresas' && <div className="space-y-5"><div><h4 className="text-base font-black text-slate-900">Valores para empresas nuevas</h4><p className="mt-1 text-xs text-slate-500">Se aplican automáticamente al abrir la ficha de una nueva empresa.</p></div><div><p className="mb-2 text-[10px] font-black uppercase tracking-wider text-slate-500">Módulos incluidos inicialmente</p><div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{moduleCatalog.map(module => { const selected=String(globalSettings.modulos_empresa_nueva).split(',').includes(module.id); return <button key={module.id} type="button" onClick={() => { const current=String(globalSettings.modulos_empresa_nueva).split(',').filter(Boolean); const next=selected ? current.filter(id=>id!==module.id) : [...current,module.id]; setGlobalSettings({...globalSettings,modulos_empresa_nueva:Array.from(new Set(['admin',...next])).join(',')}); }} className={`rounded-xl border p-3 text-left transition ${selected ? 'border-primary bg-blue-50 text-primary' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}><p className="text-xs font-black">{module.label}</p><p className="mt-1 text-[10px] leading-relaxed opacity-75">{module.description}</p></button>})}</div></div></div>}
                {platformSection === 'mantenimiento' && <div className="space-y-5"><div><h4 className="text-base font-black text-slate-900">Modo de mantenimiento</h4><p className="mt-1 text-xs text-slate-500">Controla las ventanas de intervención de toda la plataforma.</p></div><ToggleSetting label="Activar modo de mantenimiento" description="Bloquea temporalmente el portal para las empresas y mantiene el acceso de emergencia para administradores globales de Obraxis." checked={globalSettings.mantenimiento_activo} onChange={checked => setGlobalSettings({...globalSettings,mantenimiento_activo:checked})} /><div><label className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-slate-500">Mensaje para usuarios</label><textarea rows="4" value={globalSettings.mensaje_mantenimiento} onChange={e=>setGlobalSettings({...globalSettings,mensaje_mantenimiento:e.target.value})} className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 outline-none focus:border-primary" /></div></div>}
                <div className="mt-7 flex justify-end border-t border-slate-100 pt-5"><button type="submit" disabled={platLoading} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-xs font-black text-white shadow-sm transition hover:bg-primary-hover disabled:opacity-50"><Save className="h-4 w-4" />Guardar ajustes globales</button></div>
              </>}
            </form>
          </div>
        </div>
      )}

      {/* Modal: Crear / Editar Alerta */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-5xl p-4 sm:p-7 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 max-h-[94vh] overflow-y-auto my-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800 text-sm">
                {editingConfig ? 'Editar Alerta' : 'Configurar Nueva Alerta'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            {successMsg && <div className="bg-emerald-50 text-emerald-700 p-2.5 rounded-lg text-xs font-semibold mb-3">{successMsg}</div>}
            {errorMsg && <div className="bg-red-50 text-red-700 p-2.5 rounded-lg text-xs font-semibold mb-3">{errorMsg}</div>}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Tipo de Reporte</label>
                <select
                  value={formData.tipo}
                  onChange={(e) => setFormData({ ...formData, tipo: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none bg-white cursor-pointer"
                >
                  {tiposReporte.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Destinatarios (Separados por coma)</label>
                <textarea
                  required
                  rows={3}
                  value={formData.correos}
                  onChange={(e) => setFormData({ ...formData, correos: e.target.value })}
                  placeholder="ejemplo1@obraxis.cl, ejemplo2@obraxis.cl"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Filtro de Obra (Opcional)</label>
                <select
                  value={formData.filtro}
                  onChange={(e) => setFormData({ ...formData, filtro: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none bg-white cursor-pointer"
                >
                  <option value="">Aplicar a todas las obras</option>
                  {obras.map(o => <option key={o.nombre} value={o.nombre}>{o.nombre}</option>)}
                </select>
              </div>

              <button
                type="submit"
                disabled={modalLoading}
                className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-2.5 rounded-lg shadow-sm text-xs cursor-pointer disabled:opacity-70 flex items-center justify-center gap-1.5 transition"
              >
                {modalLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Guardar Configuración</span>}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Crear / Editar Usuario */}
      {userModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-3xl p-5 sm:p-7 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 max-h-[92vh] overflow-y-auto my-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800 text-sm">
                {userEditing ? 'Editar Usuario' : 'Agregar Nuevo Usuario'}
              </h3>
              <button disabled={userModalLoading} aria-label="Cerrar usuario" onClick={() => {setUserDelivery(null);setUserModalOpen(false);}} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer disabled:opacity-50">✕</button>
            </div>

            {successMsg && <div className="bg-emerald-50 text-emerald-700 p-2.5 rounded-lg text-xs font-semibold mb-3">{successMsg}</div>}
            {errorMsg && <div className="bg-red-50 text-red-700 p-2.5 rounded-lg text-xs font-semibold mb-3">{errorMsg}</div>}

            {userDelivery ? <div className="space-y-3">
              {!userDelivery.sent && <button type="button" disabled={userModalLoading} onClick={() => deliverUserWelcome(userDelivery)} className="w-full rounded-lg bg-primary p-3 text-sm font-semibold text-white disabled:opacity-50">{userModalLoading ? 'Enviando correo…' : 'Reintentar envío del correo'}</button>}
              <button type="button" disabled={userModalLoading} onClick={() => {setUserDelivery(null);setUserModalOpen(false);}} className="w-full rounded-lg border border-slate-200 p-3 text-sm font-semibold disabled:opacity-50">Cerrar</button>
            </div> : <form onSubmit={handleSubmitUser} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nombre Real</label>
                <input
                  type="text"
                  required
                  value={userFormData.nombre || ''}
                  onChange={(e) => setUserFormData({ ...userFormData, nombre: e.target.value })}
                  placeholder="ej: Juan Pérez"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Correo Electrónico</label>
                  <input
                    type="email"
                    required
                    value={userFormData.correo || ''}
                    onChange={(e) => setUserFormData({ ...userFormData, correo: e.target.value })}
                    placeholder="ej: juan@empresa.cl"
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Cargo</label>
                  <input
                    type="text"
                    required
                    value={userFormData.cargo || ''}
                    onChange={(e) => setUserFormData({ ...userFormData, cargo: e.target.value })}
                    placeholder="ej: Supervisor de Obra"
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Usuario de Login</label>
                  <input
                    type="text"
                    required
                    disabled={!!userEditing}
                    value={userFormData.usuario}
                    onChange={(e) => setUserFormData({ ...userFormData, usuario: e.target.value })}
                    placeholder="ej: jperez"
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary disabled:bg-slate-100"
                  />
                </div>
                {userEditing ? <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nueva contraseña (opcional)</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={userFormData.contrasena}
                    onChange={(e) => setUserFormData({ ...userFormData, contrasena: e.target.value })}
                    placeholder="Dejar vacío para conservarla"
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                  />
                </div> : <div className="rounded-lg border border-indigo-100 bg-indigo-50 p-3 text-xs text-indigo-900">
                  <p className="font-bold">Contraseña inicial automática</p>
                  <p className="mt-1">Al guardar se generará una contraseña segura y se enviará al correo del nuevo usuario, junto con su acceso a Obraxis.</p>
                </div>}
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Empresa</label>
                {(user?.rol_base || user?.rol || 'Inspector').toLowerCase() === 'superusuario' ? (
                  <select
                    value={userFormData.empresa}
                    onChange={(e) => {
                      const empresa = e.target.value;
                      const nextRole = rolesList.find(role => role.empresa === empresa && !role.archivado);
                      setUserFormData({
                        ...userFormData,
                        empresa,
                        rol: nextRole?.nombre || '',
                        heredar_accesos_rol:true,
                        obras: ['todas'],
                        modulos: nextRole?.modulos ? nextRole.modulos.split(',').map(item => item.trim()).filter(Boolean) : [],
                        submenus: nextRole?.submenus ? nextRole.submenus.split(',').map(item => item.trim()).filter(Boolean) : []
                      });
                    }}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none bg-white cursor-pointer"
                  >
                    {allCompaniesList.map(c => <option key={c.empresa} value={c.empresa}>{c.empresa}</option>)}
                  </select>
                ) : (
                  <input
                    type="text"
                    disabled
                    value={userFormData.empresa}
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 bg-slate-100"
                  />
                )}
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Rol / Permisos</label>
                <select
                  value={userFormData.rol}
                  onChange={handleUserRoleChange}
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none bg-white cursor-pointer"
                >
                  {rolesList.filter(r => r.empresa === userFormData.empresa && !r.archivado).length > 0 && (
                    <optgroup label="Roles de la empresa">
                      {rolesList.filter(r => r.empresa === userFormData.empresa && !r.archivado).map(r => (
                        <option key={r.id} value={r.nombre}>{r.nombre}</option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500">Obras visibles</label>
                    <p className="mt-0.5 text-[10px] text-slate-400">Define las obras que este usuario podrá abrir en la web y en la aplicación móvil.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUserFormData({ ...userFormData, obras: ['todas'] })}
                    className={`shrink-0 rounded-lg border px-3 py-1.5 text-[10px] font-bold transition ${userFormData.obras?.includes('todas') ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
                  >
                    Todas las obras
                  </button>
                </div>
                <div className="grid max-h-[180px] grid-cols-1 gap-2 overflow-y-auto rounded-2xl border border-slate-100 bg-slate-50 p-3 sm:grid-cols-2">
                  {obras
                    .filter(obra => !obra.empresa || obra.empresa === userFormData.empresa)
                    .map(obra => {
                      const selectedAll = userFormData.obras?.includes('todas');
                      const selected = selectedAll || userFormData.obras?.includes(obra.nombre);
                      return (
                        <label key={`${obra.empresa || userFormData.empresa}-${obra.nombre}`} className={`flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 text-[10px] font-semibold transition ${selected ? 'border-blue-200 bg-white text-slate-800' : 'border-transparent text-slate-500 hover:bg-white'}`}>
                          <input
                            type="checkbox"
                            checked={Boolean(selected)}
                            onChange={() => {
                              const current = userFormData.obras || [];
                              const withoutAll = current.filter(item => item !== 'todas');
                              const next = selectedAll
                                ? [obra.nombre]
                                : withoutAll.includes(obra.nombre)
                                  ? withoutAll.filter(item => item !== obra.nombre)
                                  : [...withoutAll, obra.nombre];
                              setUserFormData({ ...userFormData, obras: next });
                            }}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-primary focus:ring-primary"
                          />
                          <span>{obra.nombre}</span>
                        </label>
                      );
                    })}
                  {!obras.some(obra => !obra.empresa || obra.empresa === userFormData.empresa) && (
                    <p className="col-span-full py-3 text-center text-[10px] text-slate-400">Esta empresa todavía no tiene obras registradas.</p>
                  )}
                </div>
                {!userFormData.obras?.length && <p className="mt-2 text-[10px] font-semibold text-amber-700">Sin obras seleccionadas: el usuario no verá ninguna obra.</p>}
              </div>

              <UserRoleAccess inherited={userFormData.heredar_accesos_rol===true} roleName={userFormData.rol} moduleLabel={moduleLabel} access={deriveRoleNavigation(rolesList.find(role=>role.empresa===userFormData.empresa && role.nombre===userFormData.rol),allCompaniesList.find(company=>company.empresa===userFormData.empresa),userEditing?.permisos || {})} onChange={inherited=>{const access=deriveRoleNavigation(rolesList.find(role=>role.empresa===userFormData.empresa && role.nombre===userFormData.rol),allCompaniesList.find(company=>company.empresa===userFormData.empresa),userEditing?.permisos || {});setUserFormData(current=>({...current,heredar_accesos_rol:inherited,...(!inherited?access:{})}));}}/>
              {!userFormData.heredar_accesos_rol && <>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Módulos Permitidos</label>
                <div className="flex flex-wrap gap-2">
                  {modulosDisponibles.filter(m => {
                    if (userFormData.rol === 'Superusuario') return true;
                    const comp = allCompaniesList.find(c => c.empresa === userFormData.empresa);
                    if (comp && comp.modulos_activos) {
                      const compMods = comp.modulos_activos.split(',').map(x => x.trim().toLowerCase());
                      return m === 'admin' || compMods.includes(m);
                    }
                    // Si la configuración de empresa aún no cargó, no mostrar
                    // módulos adicionales por defecto. Así nunca se pueden
                    // conceder accidentalmente módulos no contratados.
                    return m === 'admin';
                  }).map((m) => {
                    const isChecked = userFormData.modulos.includes(m);
                    return (
                      <button
                        type="button"
                        key={m}
                        onClick={() => handleToggleModule(m)}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-bold capitalize transition border ${
                          isChecked 
                            ? 'bg-primary text-white border-primary' 
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Submenús Permitidos</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-100 max-h-[160px] overflow-y-auto">
                  {submenusDisponibles.filter(s => {
                    if (!userFormData.modulos.includes(s.modulo)) return false;
                    if ((user?.rol_base || user?.rol || 'Inspector').toLowerCase() !== 'superusuario') {
                      const comp = allCompaniesList.find(c => c.empresa === userFormData.empresa);
                      if (comp && comp.submenus_activos) {
                        const compSubs = comp.submenus_activos.split(',').map(x => x.trim().toLowerCase());
                        return compSubs.includes(s.id);
                      }
                      return false;
                    }
                    return true;
                  }).map((s) => {
                    const isChecked = userFormData.submenus?.includes(s.id);
                    return (
                      <label key={s.id} className="flex items-center gap-2 text-[10px] font-semibold text-slate-650 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked || false}
                          onChange={() => {
                            const activeSubs = [...(userFormData.submenus || [])];
                            if (activeSubs.includes(s.id)) {
                              setUserFormData({
                                ...userFormData,
                                submenus: activeSubs.filter(x => x !== s.id)
                              });
                            } else {
                              setUserFormData({
                                ...userFormData,
                                submenus: [...activeSubs, s.id]
                              });
                            }
                          }}
                          className="rounded border-slate-300 text-primary focus:ring-primary h-3.5 w-3.5"
                        />
                        <span>{s.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              </>}
              <button
                type="submit"
                disabled={userModalLoading}
                className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-2.5 rounded-lg shadow-sm text-xs cursor-pointer disabled:opacity-70 flex items-center justify-center gap-1.5 transition"
              >
                {userModalLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Guardar Usuario</span>}
              </button>
            </form>}
          </div>
        </div>
      )}

      {/* Modal: Crear / Editar Empresa */}
      {companyModalOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-2 backdrop-blur-sm sm:p-5">
          <div className="my-auto w-full max-w-6xl overflow-y-auto rounded-3xl border border-slate-100 bg-white p-4 shadow-2xl animate-in fade-in zoom-in duration-200 max-h-[94vh] sm:p-8">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800 text-sm">
                {companyEditing ? 'Editar Empresa' : 'Registrar Nueva Empresa'}
              </h3>
              <button onClick={() => setCompanyModalOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            {successMsg && <div className="bg-emerald-50 text-emerald-700 p-2.5 rounded-lg text-xs font-semibold mb-3">{successMsg}</div>}
            {errorMsg && <div className="bg-red-50 text-red-700 p-2.5 rounded-lg text-xs font-semibold mb-3">{errorMsg}</div>}

            <form onSubmit={handleSubmitCompany} className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <h4 className="text-sm font-black text-slate-900">Datos mínimos de la empresa</h4>
                <p className="mt-1 text-xs text-slate-500">Se utilizarán en documentos, correos y flujos corporativos.</p>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nombre corto (uso Obraxis)</label>
                <input
                  type="text"
                  required
                  value={companyFormData.empresa}
                  onChange={(e) => setCompanyFormData({ ...companyFormData, empresa: e.target.value })}
                  placeholder="ej: OBRAXIS"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Razón Social</label>
                <input
                  type="text"
                  required
                  value={companyFormData.razon_social || ''}
                  onChange={(e) => setCompanyFormData({ ...companyFormData, razon_social: e.target.value })}
                  placeholder="ej: OBRAXIS S.A."
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div><label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Giro</label><input type="text" required value={companyFormData.giro || ''} onChange={(e) => setCompanyFormData({ ...companyFormData, giro: e.target.value })} placeholder="Construcción de edificios" className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary" /></div>
                <div><label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Comuna</label><input type="text" required value={companyFormData.comuna || ''} onChange={(e) => setCompanyFormData({ ...companyFormData, comuna: e.target.value })} placeholder="Santiago" className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary" /></div>
                <div><label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Teléfono</label><input type="tel" required value={companyFormData.telefono || ''} onChange={(e) => setCompanyFormData({ ...companyFormData, telefono: e.target.value })} placeholder="+56 2 2345 6789" className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary" /></div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">RUT</label>
                  <input
                    type="text"
                    required
                    value={companyFormData.rut || ''}
                    onChange={(e) => setCompanyFormData({ ...companyFormData, rut: formatRut(e.target.value) })}
                    placeholder="ej: 76.123.456-7"
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Dirección</label>
                  <input
                    type="text"
                    required
                    value={companyFormData.direccion || ''}
                    onChange={(e) => setCompanyFormData({ ...companyFormData, direccion: e.target.value })}
                    placeholder="ej: Av. Vitacura 123"
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Administrador Obraxis Empresa</label>
                  <input
                    type="text"
                    required
                    value={companyFormData.administrador || ''}
                    onChange={(e) => setCompanyFormData({ ...companyFormData, administrador: e.target.value })}
                    placeholder="ej: Juan Pérez"
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Correo Administrador</label>
                  <input
                    type="email"
                    required
                    value={companyFormData.correo_administrador || ''}
                    onChange={(e) => setCompanyFormData({ ...companyFormData, correo_administrador: e.target.value })}
                    placeholder="ej: administrador@obraxis.cl"
                    className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-2">Logotipo</label>
                <div className="flex items-center gap-4">
                  {(companyFormData.logo_preview || companyLogoSrc(companyFormData)) ? (
                    <div className="border border-slate-200 p-2 rounded-xl bg-slate-50 flex items-center justify-center h-16 w-28 overflow-hidden">
                      <img src={companyFormData.logo_preview || companyLogoSrc(companyFormData)} className="max-h-full max-w-full object-contain" alt="Preview Logo" />
                    </div>
                  ) : (
                    <div className="border border-dashed border-slate-350 rounded-xl flex items-center justify-center h-16 w-28 bg-slate-50 text-[10px] text-slate-400 font-bold uppercase p-2 text-center">Sin Logo</div>
                  )}
                  <div className="flex-1">
                    <input
                      type="file"
                      accept="image/*"
                      id="comp-logo-upload"
                      onChange={handleCompanyLogoChange}
                      className="hidden"
                    />
                    <label
                      htmlFor="comp-logo-upload"
                      className="inline-block bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-3 py-1.5 rounded-lg text-[10px] cursor-pointer transition border border-slate-250"
                    >
                      Subir Logo
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Color Principal</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={companyFormData.color_primario}
                      onChange={(e) => setCompanyFormData({ ...companyFormData, color_primario: e.target.value })}
                      className="w-8 h-8 border border-slate-200 rounded cursor-pointer"
                    />
                    <input
                      type="text"
                      value={companyFormData.color_primario}
                      onChange={(e) => setCompanyFormData({ ...companyFormData, color_primario: e.target.value })}
                      className="border border-slate-200 rounded p-1 text-[10px] text-slate-800 w-full uppercase"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Color Hover</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={companyFormData.color_secundario}
                      onChange={(e) => setCompanyFormData({ ...companyFormData, color_secundario: e.target.value })}
                      className="w-8 h-8 border border-slate-200 rounded cursor-pointer"
                    />
                    <input
                      type="text"
                      value={companyFormData.color_secundario}
                      onChange={(e) => setCompanyFormData({ ...companyFormData, color_secundario: e.target.value })}
                      className="border border-slate-200 rounded p-1 text-[10px] text-slate-800 w-full uppercase"
                    />
                  </div>
                </div>
              </div>

              <section className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 sm:p-5">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><h4 className="text-sm font-black text-slate-900">Módulos contratados</h4><p className="mt-1 text-xs text-slate-500">Define las áreas que puede utilizar la empresa. Administración siempre está incluida.</p></div><span className="rounded-full bg-white px-3 py-1 text-[10px] font-black text-blue-900">{(companyFormData.modulos_activos || []).filter(id => id !== 'admin').length} contratados</span></div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {moduleCatalog.map((module) => {
                    const isChecked = module.base || companyFormData.modulos_activos?.includes(module.id);
                    return (
                      <button
                        type="button"
                        key={module.id}
                        disabled={module.base}
                        onClick={() => toggleCompanyModule(module.id)}
                        className={`rounded-xl border p-3 text-left transition ${module.base ? 'cursor-default' : 'cursor-pointer'} ${
                          isChecked 
                            ? 'bg-blue-950 text-white border-blue-950 shadow-sm'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2"><span className="text-xs font-black">{module.label}</span><span className={`h-4 w-4 rounded-full border ${isChecked ? 'border-white bg-emerald-400' : 'border-slate-300 bg-white'}`}></span></span>
                        <span className={`mt-1 block text-[10px] leading-relaxed ${isChecked ? 'text-blue-100' : 'text-slate-400'}`}>{module.description}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <div className="mb-4"><h4 className="text-sm font-black text-slate-900">Submódulos habilitados</h4><p className="mt-1 text-xs text-slate-500">Sólo se muestran opciones pertenecientes a módulos contratados.</p></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-100 max-h-[240px] overflow-y-auto">
                  {submenusDisponibles.filter(s => (companyFormData.modulos_activos || []).includes(s.modulo)).map((s) => {
                    const isChecked = companyFormData.submenus_activos?.includes(s.id);
                    return (
                      <label key={s.id} className="flex items-center gap-2 text-[10px] font-semibold text-slate-650 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isChecked || false}
                          onChange={() => {
                            const activeSubmenus = [...(companyFormData.submenus_activos || [])];
                            if (activeSubmenus.includes(s.id)) {
                              setCompanyFormData({
                                ...companyFormData,
                                submenus_activos: activeSubmenus.filter(x => x !== s.id)
                              });
                            } else {
                              setCompanyFormData({
                                ...companyFormData,
                                submenus_activos: [...activeSubmenus, s.id]
                              });
                            }
                          }}
                          className="rounded border-slate-300 text-primary focus:ring-primary h-3.5 w-3.5"
                        />
                        <span>{s.label}</span>
                      </label>
                    );
                  })}
                </div>
              </section>

              {companyFormData.empresa === 'Obraxis' && (
                <div className="border-t border-slate-100 pt-4 space-y-4">
                  <h4 className="font-bold text-slate-800 text-xs">Configuración de correo</h4>
                  <p className="rounded-lg border border-emerald-100 bg-emerald-50 p-2.5 text-[10px] font-semibold leading-relaxed text-emerald-800">La clave de Resend se administra exclusivamente mediante Supabase Secrets y nunca se expone en el navegador.</p>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Correo Remitente Autorizado</label>
                    <input
                      type="email"
                      value={companyFormData.email_sender || ''}
                      onChange={(e) => setCompanyFormData({ ...companyFormData, email_sender: e.target.value })}
                      placeholder="notificaciones@obraxis.cl"
                      className="w-full border border-slate-200 rounded-lg p-2 text-xs text-slate-800 focus:outline-none focus:border-primary"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSendTestEmail}
                    disabled={testMailLoading}
                    className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2 rounded-lg text-xs transition disabled:opacity-70 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {testMailLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Enviar Correo de Prueba</span>}
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={companyModalLoading}
                className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-2.5 rounded-lg shadow-sm text-xs cursor-pointer disabled:opacity-70 flex items-center justify-center gap-1.5 transition"
              >
                {companyModalLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Guardar Empresa</span>}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Crear / Editar Rol */}
      {roleModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-sm p-4 sm:p-6 shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto my-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800 text-sm">
                {roleEditing ? 'Editar Rol' : 'Registrar Nuevo Rol'}
              </h3>
              <button onClick={() => setRoleModalOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold text-sm cursor-pointer">✕</button>
            </div>

            {successMsg && <div className="bg-emerald-50 text-emerald-700 p-2.5 rounded-lg text-xs font-semibold mb-3">{successMsg}</div>}
            {errorMsg && <div className="bg-red-50 text-red-700 p-2.5 rounded-lg text-xs font-semibold mb-3">{errorMsg}</div>}

            <form onSubmit={handleSubmitRole} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Nombre del Rol</label>
                <input
                  type="text"
                  required
                  value={roleFormData.nombre}
                  onChange={(e) => setRoleFormData({ ...roleFormData, nombre: e.target.value })}
                  placeholder="ej: Prevencionista de Faena"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Descripción</label>
                <textarea
                  value={roleFormData.descripcion}
                  onChange={(e) => setRoleFormData({ ...roleFormData, descripcion: e.target.value })}
                  placeholder="ej: Supervisa la seguridad del personal en faena y gestiona EPP"
                  className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary h-16 resize-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Empresa</label>
                {(user?.rol_base || user?.rol || 'Inspector').toLowerCase() === 'superusuario' ? (
                  <select value={roleFormData.empresa} onChange={(e) => setRoleFormData({ ...roleFormData, empresa: e.target.value })} className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none bg-white cursor-pointer">
                    {allCompaniesList.map(c => <option key={c.empresa} value={c.empresa}>{c.empresa}</option>)}
                  </select>
                ) : (
                  <input type="text" disabled value={roleFormData.empresa} className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 bg-slate-100" />
                )}
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] font-semibold leading-relaxed text-emerald-900">
                Este espacio solo define la identidad del rol. Al guardar, continuarás automáticamente en <strong>Permisos y Flujos</strong> para configurar lo que puede ver y hacer.
              </div>

              <button
                type="submit"
                disabled={roleModalLoading}
                className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-2.5 rounded-lg shadow-sm text-xs cursor-pointer disabled:opacity-70 flex items-center justify-center gap-1.5 transition"
              >
                {roleModalLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Guardar Rol</span>}
              </button>
            </form>
          </div>
        </div>
      )}


    </div>
  );
}

export default ConfigCorreos;
