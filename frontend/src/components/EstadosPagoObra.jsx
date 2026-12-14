import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {loadEconomicIndicator} from '../utils/economicIndicatorsCache';
import { BadgeDollarSign, Copy, FileText, Paperclip, ReceiptText, RefreshCw, Send, Trash2 } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { sendSystemEmail } from '../utils/emailService';
import { can } from '../utils/permissionsCatalog';
import useUserPermissions from '../utils/useUserPermissions';
import { registrarEventoBitacora } from '../utils/bitacoraService';
import { appendAudit, auditActor } from '../utils/documentAudit';
import DocumentAuditTrail from './DocumentAuditTrail';
import { canDispatchPayment } from '../utils/workflowRules';
import { uploadFile, removeUploaded, parseFileRef, openStoredFile, fileMime } from '../utils/storedFiles';

const normalise = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('es-CL').replace(/[^a-z0-9]/g, '');
const matchesPartida = (a, b) => {
  const left = normalise(a); const right = normalise(b);
  return left && right && (left === right || left.includes(right) || right.includes(left));
};
const money = (value) => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(Number(value || 0));
const percent = (value) => `${Number(value || 0).toFixed(2)}%`;
const initialForm = () => ({ fecha_corte: new Date().toISOString().slice(0, 10), retencion_pct: '5', iva_pct: '19', observaciones: '' });
const initialInvoiceForm = (item = {}) => ({
  factura_numero: item.factura_numero || '', factura_fecha: item.factura_fecha || '', factura_monto: item.factura_monto ?? item.monto_total ?? item.monto_neto ?? '',
  factura_estado: item.factura_estado || 'Pendiente de emisión', factura_fecha_envio: item.factura_fecha_envio || '', factura_fecha_pago: item.factura_fecha_pago || '',
  factura_observaciones: item.factura_observaciones || '', factura_archivo_nombre: item.factura_archivo_nombre || '', factura_archivo_base64: item.factura_archivo_base64 || '',
});
const token = () => `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
const accessCode = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 8 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
};
const hashAccessCode = async (value) => {
  const bytes = new TextEncoder().encode(String(value || '').trim().toUpperCase());
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash)).map(byte => byte.toString(16).padStart(2, '0')).join('');
};

export default function EstadosPagoObra({ user, obraNombre, obra }) {
  const empresa = user?.empresa || null;
  const { permissions, loading: permissionsLoading } = useUserPermissions(user);
  const [partidas, setPartidas] = useState([]);
  const [avances, setAvances] = useState([]);
  const [rdis, setRdis] = useState([]);
  const [estados, setEstados] = useState([]);
  const [condiciones, setCondiciones] = useState(null);
  const [anticipoPct, setAnticipoPct] = useState('0');
  const [contactos, setContactos] = useState({ revisor_nombre: '', revisor_email: '', aprobador_nombre: '', aprobador_email: '' });
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [visibleAccessCodes, setVisibleAccessCodes] = useState({});
  const [reviewingPayment, setReviewingPayment] = useState(null);
  const [reviewItems, setReviewItems] = useState([]);
  const [invoicePayment, setInvoicePayment] = useState(null);
  const [invoiceForm, setInvoiceForm] = useState(initialInvoiceForm);
  const [savingInvoice, setSavingInvoice] = useState(false);
  const [contractCurrency, setContractCurrency] = useState('CLP');
  const [exchangeRate, setExchangeRate] = useState({ value: 1, date: form.fecha_corte, source: 'Contrato en CLP', loading: false });
  const canViewPayments = can(user, permissions, 'obras.estados_pago.ver');
  const canPreparePayment = can(user, permissions, 'obras.estados_pago.crear') || can(user, permissions, 'obras.estados_pago.editar');
  const canDeletePayment = can(user, permissions, 'obras.estados_pago.eliminar');
  const canSendPayment = can(user, permissions, 'obras.estados_pago.enviar');
  const canReviewPayment = can(user, permissions, 'obras.estados_pago.revisar');
  const canManageInvoice = can(user, permissions, 'obras.estados_pago.editar');
  const clientName = obra?.cliente || '';
  const clientEmail = obra?.cliente_email || '';
  const clientPhone = obra?.cliente_telefono || '';
  const applyClientContacts = () => setContactos(current => ({
    ...current,
    revisor_nombre: current.revisor_nombre || obra?.admin_contrato || clientName,
    revisor_email: current.revisor_email || clientEmail,
    aprobador_nombre: current.aprobador_nombre || clientName,
    aprobador_email: current.aprobador_email || clientEmail,
  }));

  const load = useCallback(async () => {
    if (!obraNombre) return;
    setLoading(true); setMessage('');
    try {
      const partidasQuery = obra?.id
        ? supabase.from('partidas_obra').select('*').eq('empresa', empresa).eq('obra_id', obra.id)
        : supabase.from('partidas_obra').select('*').eq('empresa', empresa).eq('obra_nombre', obraNombre);
      const avancesQuery = obra?.id
        ? supabase.from('avances_produccion_partidas').select('*').eq('empresa', empresa).eq('obra_id', obra.id)
        : supabase.from('avances_produccion_partidas').select('*').eq('empresa', empresa).eq('obra_nombre', obraNombre);
      const [partidasResult, avancesResult, rdiResult, estadosResult, condicionesResult, relationResult] = await Promise.all([
        partidasQuery,
        // La tabla vigente de reportes por partida; `reportes_avance` fue una tabla heredada.
        avancesQuery,
        supabase.from('calidad_rdi').select('partida, cantidad, estado').eq('obra_nombre', obraNombre),
        supabase.from('estados_pago_obra').select('*').eq('empresa', empresa).eq('obra_nombre', obraNombre).order('numero', { ascending: false }),
        supabase.from('condiciones_pago_obra').select('*').eq('empresa', empresa).eq('obra_nombre', obraNombre).maybeSingle(),
        supabase.from('obra_presupuestos').select('presupuesto_id').eq('empresa', empresa).eq('obra_nombre', obraNombre).maybeSingle(),
      ]);
      if (partidasResult.error) throw partidasResult.error;
      if (avancesResult.error) throw avancesResult.error;
      if (rdiResult.error && !rdiResult.error.message?.includes('calidad_rdi')) throw rdiResult.error;
      if (estadosResult.error) throw estadosResult.error;
      if (condicionesResult.error) throw condicionesResult.error;
      const loadedPartidas = (partidasResult.data || []).filter(p => !['TITULO', 'GRUPO'].includes(p.unidad) && !p.es_titulo);
      const contractSnapshot = loadedPartidas.reduce((sum, partida) => sum + (Number(partida.cantidad_presupuestada ?? partida.cantidad ?? 0) * (Number(partida.costo_por_dia) || Number(partida.pu) || 0)), 0);
      const loadedStates = estadosResult.data || [];
      const enrichedStates = loadedStates.map(state => {
        const items = Array.isArray(state.items) ? state.items : [];
        if (!contractSnapshot || !items.length || items.some(line => Number(line.monto_contrato || 0) > 0)) return state;
        return { ...state, items: items.map((line, index) => index === 0 ? { ...line, monto_contrato: contractSnapshot } : line) };
      });
      const statesToEnrich = enrichedStates.filter((state, index) => state !== loadedStates[index]);
      if (statesToEnrich.length) {
        const updates = await Promise.all(statesToEnrich.map(state => supabase.from('estados_pago_obra').update({ items: state.items }).eq('id', state.id)));
        const updateError = updates.find(result => result.error)?.error;
        if (updateError) throw updateError;
      }
      let dependencyBudget=[];
      if(relationResult.data?.presupuesto_id){
        const result=await supabase.from('presupuestos_items').select('id,partida,avance_depende_de').eq('presupuesto_id',relationResult.data.presupuesto_id);
        if(result.error)throw result.error;dependencyBudget=result.data||[];
      }
      const resolvedParts=resolveWorkDependencies(loadedPartidas,dependencyBudget);
      setPartidas(resolvedParts);
      setAvances(dependentProgress(resolvedParts,(avancesResult.data || []).filter(r => String(r.obra_nombre || r.obra || '').trim() === obraNombre)));
      setRdis(rdiResult.data || []);
      setEstados(enrichedStates);
      setCondiciones(condicionesResult.data || null);
      setAnticipoPct(String(condicionesResult.data?.anticipo_pct || 0));
      setContactos({ revisor_nombre: condicionesResult.data?.revisor_nombre || '', revisor_email: condicionesResult.data?.revisor_email || '', aprobador_nombre: condicionesResult.data?.aprobador_nombre || '', aprobador_email: condicionesResult.data?.aprobador_email || '' });
      if (relationResult.data?.presupuesto_id) {
        const { data: budget } = await supabase.from('presupuestos_proyectos').select('moneda_base,tipo_proyecto').eq('id', relationResult.data.presupuesto_id).eq('empresa', empresa).maybeSingle();
        const legacyCurrency = String(budget?.tipo_proyecto || '').match(/MONEDA:(CLP|UF|USD)/)?.[1];
        setContractCurrency(budget?.moneda_base || legacyCurrency || 'CLP');
      } else setContractCurrency('CLP');
    } catch (error) {
      setMessage(error.message?.includes('estados_pago_obra') ? 'Estados de Pago no está habilitado correctamente. Solicita al administrador revisar la configuración de Supabase.' : `No fue posible cargar Estados de Pago: ${error.message}`);
    } finally { setLoading(false); }
  }, [empresa, obra?.id, obraNombre]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (contractCurrency === 'CLP') { setExchangeRate({ value: 1, date: form.fecha_corte, source: 'Contrato en CLP', loading: false }); return; }
    let active = true;
    const loadRate = async () => {
      setExchangeRate({value:0,date:form.fecha_corte,source:'Recuperando indicador guardado',loading:true});
      try {
        const quote=await loadEconomicIndicator(contractCurrency,{date:form.fecha_corte});
        if (active) setExchangeRate({...quote,loading:false});
      } catch (error) { if (active) setExchangeRate(current => ({ ...current, loading: false, source: `Valor pendiente de confirmar: ${error.message}` })); }
    };
    loadRate(); return () => { active = false; };
  }, [contractCurrency, form.fecha_corte]);

  const valuation = useMemo(() => partidas.map(partida => {
    const quantity = Number(partida.cantidad_presupuestada ?? partida.cantidad ?? 0);
    const unitPrice = Number(partida.costo_por_dia) || Number(partida.pu) || 0;
    const reported = avances.filter(report => matchesPartida(report.partida, partida.partida))
      .filter(report => (report.fecha || report.fecha_avance || String(report.created_at || '').slice(0, 10)) <= form.fecha_corte)
      .reduce((sum, report) => sum + Number(report.cantidad || 0), 0);
    const approvedRdi = rdis.filter(rdi => matchesPartida(rdi.partida, partida.partida) && ['Aprobada', 'Cerrada'].includes(rdi.estado))
      .reduce((sum, rdi) => sum + Number(rdi.cantidad || 0), 0);
    const executed = Math.min(quantity, reported);
    const accumulatedAmount = Math.round(executed * unitPrice * Number(exchangeRate.value || 1));
    const alreadyValuated = Math.max(0, ...estados.filter(item => item.estado !== 'Rechazado').map(item => (item.items || []).filter(row => matchesPartida(row.partida, partida.partida)).reduce((max, row) => Math.max(max, Number(row.monto_acumulado ?? row.amount ?? 0)), 0)));
    const amount = Math.max(0, accumulatedAmount - alreadyValuated);
    return { partida: partida.partida, unidad: partida.unidad, quantity, unitPrice, executed, amount, monto_anterior: alreadyValuated, monto_acumulado: accumulatedAmount, avance_pct: quantity > 0 ? (executed / quantity) * 100 : 0, approvedRdi, requiresReview: approvedRdi > 0 && approvedRdi < executed };
  }).filter(line => line.executed > 0 || line.monto_anterior > 0), [partidas, avances, rdis, estados, form.fecha_corte, exchangeRate.value]);

  const periodValuation = valuation.filter(line => line.amount > 0);
  const gross = periodValuation.reduce((sum, line) => sum + line.amount, 0);
  const contractAmountOriginal = partidas.reduce((sum, partida) => sum + (Number(partida.cantidad_presupuestada ?? partida.cantidad ?? 0) * (Number(partida.costo_por_dia) || Number(partida.pu) || 0)), 0);
  const contractAmount = Math.round(contractAmountOriginal * Number(exchangeRate.value || 1));
  const advanceRate = Math.max(0, Math.min(100, Number(condiciones?.anticipo_pct || 0)));
  const contractAdvance = Math.round(contractAmount * advanceRate / 100);
  const priorStates = estados.filter(item => item.estado !== 'Rechazado');
  const priorGross = priorStates.reduce((sum, item) => sum + Number(item.monto_bruto || 0), 0);
  const priorRetention = priorStates.reduce((sum, item) => sum + Number(item.retencion_monto || 0), 0);
  const recoveredAdvance = priorStates.reduce((sum, item) => sum + Number(item.anticipo_descontado || 0), 0);
  const priorNet = priorStates.reduce((sum, item) => sum + Number(item.monto_neto || 0), 0);
  const priorVat = priorStates.reduce((sum, item) => sum + Number(item.iva_monto || 0), 0);
  const priorTotal = priorStates.reduce((sum, item) => sum + Number(item.monto_total ?? (Number(item.monto_neto || 0) + Number(item.iva_monto || 0))), 0);
  const advanceAvailable = Math.max(0, contractAdvance - recoveredAdvance);
  const retention = Math.round(gross * (Number(form.retencion_pct) || 0) / 100);
  // Se recupera del anticipo el mismo porcentaje que representa el avance neto de este EP dentro del contrato.
  const netProgressBeforeAdvance = Math.max(0, gross - retention);
  const paymentProgressPct = contractAmount > 0 ? (netProgressBeforeAdvance / contractAmount) * 100 : 0;
  const automaticAdvanceDeduction = Math.min(advanceAvailable, Math.round(contractAdvance * paymentProgressPct / 100));
  const advanceDeduction = automaticAdvanceDeduction;
  const net = Math.max(0, gross - retention - advanceDeduction);
  const vatRate = Math.max(0, Math.min(100, Number(form.iva_pct) || 0));
  const vat = Math.round(net * vatRate / 100);
  const total = net + vat;
  const accumulatedGross = priorGross + gross;
  const accumulatedRetention = priorRetention + retention;
  const accumulatedAdvance = recoveredAdvance + advanceDeduction;
  const accumulatedNet = priorNet + net;
  const accumulatedVat = priorVat + vat;
  const accumulatedTotal = priorTotal + total;
  const reviewCount = periodValuation.filter(line => line.requiresReview).length;
  const paymentSummary = {
    monto_contrato: contractAmount, bruto_anterior: priorGross, bruto_periodo: gross, bruto_acumulado: accumulatedGross,
    retencion_anterior: priorRetention, retencion_periodo: retention, retencion_acumulada: accumulatedRetention,
    anticipo_contrato: contractAdvance, anticipo_anterior: recoveredAdvance, anticipo_periodo: advanceDeduction, anticipo_acumulado: accumulatedAdvance,
    neto_anterior: priorNet, neto_periodo: net, neto_acumulado: accumulatedNet,
    iva_anterior: priorVat, iva_periodo: vat, iva_acumulado: accumulatedVat,
    total_anterior: priorTotal, total_periodo: total, total_acumulado: accumulatedTotal,
    avance_periodo_pct: contractAmount > 0 ? (gross / contractAmount) * 100 : 0,
    avance_acumulado_pct: contractAmount > 0 ? (accumulatedGross / contractAmount) * 100 : 0,
  };

  const createPayment = async () => {
    if (!canPreparePayment) { setMessage('Tu perfil no está autorizado para preparar estados de pago.'); return; }
    if (contractCurrency !== 'CLP' && Number(exchangeRate.value || 0) <= 0) { setMessage(`Confirma el tipo de cambio ${contractCurrency}/CLP antes de crear el estado de pago.`); return; }
    if (!periodValuation.length) { setMessage('No hay avance valorizable al corte seleccionado.'); return; }
    try {
      const number = Math.max(0, ...estados.map(item => Number(item.numero) || 0)) + 1;
      const payload = {
        empresa, obra_nombre: obraNombre, numero: number, fecha_corte: form.fecha_corte,
        monto_bruto: gross, retencion_pct: Number(form.retencion_pct) || 0, retencion_monto: retention,
        anticipo_descontado: advanceDeduction, monto_neto: net, iva_pct: vatRate, iva_monto: vat, monto_total: total, observaciones: form.observaciones || null,
        estado: 'Borrador', items: periodValuation, preparado_por: user?.nombre || user?.email || 'Usuario autorizado',
        trazabilidad: [auditActor(user, 'Estado de Pago emitido', 'Borrador', `EP N° ${number} preparado.`)],
        revisor_nombre: contactos.revisor_nombre || null, revisor_email: contactos.revisor_email || null, aprobador_nombre: contactos.aprobador_nombre || null, aprobador_email: contactos.aprobador_email || null,
        token_revision: token(), token_aprobacion: token(),
        moneda_contrato: contractCurrency, tipo_cambio_clp: Number(exchangeRate.value || 1), fecha_tipo_cambio: exchangeRate.date || form.fecha_corte,
        fuente_tipo_cambio: exchangeRate.source, monto_bruto_moneda_origen: gross / Number(exchangeRate.value || 1), monto_neto_moneda_origen: net / Number(exchangeRate.value || 1),
      };
      const { error } = await supabase.from('estados_pago_obra').insert(payload);
      if (error) throw error;
      await registrarEventoBitacora({ empresa, obraNombre, categoria: 'Estados de Pago', accion: `EP N° ${number} creado`, detalle: `Borrador emitido por ${money(net)} netos, IVA ${money(vat)} y total ${money(total)}.`, actor: payload.preparado_por, fecha: form.fecha_corte });
      setMessage(`Estado de Pago N° ${number} creado como borrador.`);
      setForm(initialForm());
      await load();
    } catch (error) { setMessage(`No se pudo crear el estado de pago: ${error.message}`); }
  };

  const saveConditions = async () => {
    try {
      const payload = { empresa, obra_nombre: obraNombre, anticipo_pct: Math.max(0, Math.min(100, Number(anticipoPct) || 0)), ...contactos };
      const { error } = await supabase.from('condiciones_pago_obra').upsert(payload, { onConflict: 'empresa,obra_nombre' });
      if (error) throw error;
      setMessage('Condiciones de anticipo guardadas. La amortización se calculará automáticamente en cada estado de pago.');
      await load();
    } catch (error) { setMessage(`No se pudieron guardar las condiciones: ${error.message}`); }
  };

  const publicUrl = (item, type) => `${window.location.origin}/?estado_pago=${type === 'revision' ? item.token_revision : item.token_aprobacion}&rol_ep=${type}`;
  const copyLink = async (item, type) => { await navigator.clipboard.writeText(publicUrl(item, type)); setMessage(`Enlace de ${type} copiado.`); };
  const copyAccessCode = async (code) => { await navigator.clipboard.writeText(code); setMessage('Clave de acceso copiada.'); };
  const sendExternal = async (item, type) => {
    if (!canDispatchPayment(item.estado, type)) { setMessage('El Estado de Pago no se encuentra en la etapa correspondiente para este envío.'); return; }
    if (!canSendPayment) { setMessage('Tu perfil no está autorizado para enviar estados de pago.'); return; }
    const email = type === 'revision'
      ? (item.revisor_email || contactos.revisor_email || clientEmail)
      : (item.aprobador_email || contactos.aprobador_email || clientEmail);
    const name = type === 'revision'
      ? (item.revisor_nombre || contactos.revisor_nombre || obra?.admin_contrato || clientName)
      : (item.aprobador_nombre || contactos.aprobador_nombre || clientName);
    if (!email) {
      const warning = `Configura el correo del ${type === 'revision' ? 'revisor' : 'aprobador'} contractual antes de enviar.`;
      setMessage(warning);
      window.alert(warning);
      return;
    }
    const link = publicUrl(item, type);
    const code = accessCode();
    const codeColumn = type === 'revision' ? 'clave_revision_hash' : 'clave_aprobacion_hash';
    const contactUpdate = type === 'revision'
      ? { revisor_nombre: name || null, revisor_email: email }
      : { aprobador_nombre: name || null, aprobador_email: email };
    const { error: codeError } = await supabase.from('estados_pago_obra').update({ ...contactUpdate, [codeColumn]: await hashAccessCode(code), trazabilidad: appendAudit(item.trazabilidad, auditActor(user, `Enviado a ${type === 'revision' ? 'revisión' : 'aprobación'} externa`, type === 'revision' ? 'En revisión' : 'En aprobación', `Destinatario: ${name || email}.`)) }).eq('id', item.id);
    if (codeError) { setMessage(`No se pudo generar la clave de acceso: ${codeError.message}`); return; }
    const result = await sendSystemEmail({ to: email, subject: `Estado de Pago N° ${item.numero} · ${obraNombre}`, htmlContent: `<p>Hola ${name || ''},</p><p>Se solicita ${type === 'revision' ? 'revisión técnica' : 'aprobación contractual'} del Estado de Pago N° ${item.numero} de <b>${obraNombre}</b>.</p><p><a href="${link}">Abrir Estado de Pago</a></p><p><b>Clave de acceso: ${code}</b></p><p>Por seguridad, necesitarás esta clave de 8 caracteres para ingresar al enlace.</p>`, permissionKey: 'obras.estados_pago.enviar' });
    if (!result.success) { setMessage(`No se pudo enviar el correo: ${result.error}`); return; }
    setVisibleAccessCodes(current => ({ ...current, [`${item.id}-${type}`]: code }));
    await changeStatus(item.id, type === 'revision' ? 'En revisión' : 'En aprobación');
    await registrarEventoBitacora({ empresa, obraNombre, categoria: 'Estados de Pago', accion: `EP N° ${item.numero} enviado a ${type === 'revision' ? 'revisión' : 'aprobación'}`, detalle: `Enviado a ${name || email}.`, actor: user?.nombre || user?.email || 'Preparador' });
    setMessage(`Enlace enviado a ${email}.`);
  };

  const changeStatus = async (id, estado) => {
    const { error } = await supabase.from('estados_pago_obra').update({ estado }).eq('id', id);
    if (error) { setMessage(`No se pudo actualizar el estado: ${error.message}`); return; }
    await load();
  };
  const deletePayment = async (item) => {
    if (!canDeletePayment) { setMessage('Tu perfil no está autorizado para eliminar estados de pago.'); return; }
    if (!window.confirm(`¿Eliminar definitivamente el Estado de Pago N° ${item.numero}? Esta acción no se puede deshacer.`)) return;
    const { error } = await supabase.from('estados_pago_obra').delete().eq('id', item.id);
    if (error) { setMessage(`No se pudo eliminar el Estado de Pago: ${error.message}`); return; }
    setMessage(`Estado de Pago N° ${item.numero} eliminado.`);
    await registrarEventoBitacora({ empresa, obraNombre, categoria: 'Estados de Pago', accion: `EP N° ${item.numero} eliminado`, detalle: 'El Estado de Pago fue eliminado por un usuario autorizado.', actor: user?.nombre || user?.email || 'Usuario autorizado' });
    await load();
  };
  const openInvoice = (item) => { setInvoicePayment(item); setInvoiceForm(initialInvoiceForm(item)); };
  const selectInvoiceFile = (file) => {
    if (!file) return;
    if (file.size > 4.5 * 1024 * 1024) { setMessage('El respaldo de factura debe pesar como máximo 4,5 MB.'); return; }
    if (!fileMime(file)) { setMessage('El respaldo de factura debe ser PDF, PNG o JPG.'); return; }
    // Se sube a Storage al guardar.
    setInvoiceForm(current => ({ ...current, factura_archivo_nombre: file.name, factura_archivo_file: file }));
  };
  const saveInvoice = async () => {
    if (!invoicePayment) return;
    if (invoiceForm.factura_estado !== 'Pendiente de emisión' && !String(invoiceForm.factura_numero || '').trim()) { setMessage('Ingresa el número de factura para registrar su seguimiento.'); return; }
    setSavingInvoice(true);
    const uploaded = [];
    try {
      let invoiceFile = invoiceForm.factura_archivo_base64 || null;
      if (invoiceForm.factura_archivo_file) {
        invoiceFile = await uploadFile(supabase, invoicePayment.empresa || empresa, 'facturas', invoiceForm.factura_archivo_file);
        uploaded.push(parseFileRef(invoiceFile).path);
      }
      const payload = {
        factura_numero: invoiceForm.factura_numero.trim() || null, factura_fecha: invoiceForm.factura_fecha || null,
        factura_monto: invoiceForm.factura_monto === '' ? null : Number(invoiceForm.factura_monto || 0), factura_estado: invoiceForm.factura_estado,
        factura_fecha_envio: invoiceForm.factura_fecha_envio || null, factura_fecha_pago: invoiceForm.factura_fecha_pago || null,
        factura_observaciones: invoiceForm.factura_observaciones.trim() || null, factura_archivo_nombre: invoiceForm.factura_archivo_nombre || null,
        factura_archivo_base64: invoiceFile, factura_actualizada_en: new Date().toISOString(),
      };
      const { error } = await supabase.from('estados_pago_obra').update(payload).eq('id', invoicePayment.id);
      if (error) { await removeUploaded(supabase, uploaded); throw error; }
      await registrarEventoBitacora({ empresa, obraNombre, categoria: 'Estados de Pago', accion: `Factura de EP N° ${invoicePayment.numero} actualizada`, detalle: payload.factura_numero ? `Factura N° ${payload.factura_numero}: ${payload.factura_estado}.` : `Seguimiento de factura: ${payload.factura_estado}.`, actor: user?.nombre || user?.email || 'Usuario autorizado' });
      setInvoicePayment(null); setMessage(`Seguimiento de factura del EP N° ${invoicePayment.numero} guardado.`); await load();
    } catch (error) { setMessage(`No se pudo guardar la factura: ${error.message}`); }
    finally { setSavingInvoice(false); }
  };
  const startReview = (item) => {
    setReviewingPayment(item);
    setReviewItems((item.items || []).map(line => ({ ...line, cantidad_final: line.cantidad_propuesta ?? line.executed ?? 0 })));
  };
  const prepareForApproval = async () => {
    if (!reviewingPayment) return;
    const finalItems = reviewItems.map(line => {
      const quantity = Math.max(0, Math.min(Number(line.quantity || 0), Number(line.cantidad_final || 0)));
      const accumulated = Math.round(quantity * Number(line.unitPrice || 0));
      return { ...line, executed: quantity, monto_acumulado: accumulated, amount: Math.max(0, accumulated - Number(line.monto_anterior || 0)) };
    });
    const grossFinal = finalItems.reduce((sum, line) => sum + Number(line.amount || 0), 0);
    const retentionFinal = Math.round(grossFinal * Number(reviewingPayment.retencion_pct || 0) / 100);
    const previousRecovery = estados.filter(row => row.id !== reviewingPayment.id && row.estado !== 'Rechazado').reduce((sum, row) => sum + Number(row.anticipo_descontado || 0), 0);
    const advanceTotal = Math.round(contractAmount * Math.max(0, Number(condiciones?.anticipo_pct || 0)) / 100);
    const netBeforeAdvance = Math.max(0, grossFinal - retentionFinal);
    const advanceFinal = Math.min(Math.max(0, advanceTotal - previousRecovery), Math.round(advanceTotal * (contractAmount > 0 ? netBeforeAdvance / contractAmount : 0)));
    const netFinal = Math.max(0, grossFinal - retentionFinal - advanceFinal);
    const vatRateFinal = Math.max(0, Math.min(100, Number(reviewingPayment.iva_pct ?? 19)));
    const vatFinal = Math.round(netFinal * vatRateFinal / 100);
    const { error } = await supabase.from('estados_pago_obra').update({ items: finalItems, monto_bruto: grossFinal, retencion_monto: retentionFinal, anticipo_descontado: advanceFinal, monto_neto: netFinal, iva_pct: vatRateFinal, iva_monto: vatFinal, monto_total: netFinal + vatFinal, estado: 'En aprobación' }).eq('id', reviewingPayment.id);
    if (error) { setMessage(`No se pudo preparar el Estado de Pago: ${error.message}`); return; }
    await registrarEventoBitacora({ empresa, obraNombre, categoria: 'Estados de Pago', accion: `EP N° ${reviewingPayment.numero} corregido y preparado`, detalle: `Valorización ajustada a ${money(grossFinal)} bruto y enviada a etapa de aprobación.`, actor: user?.nombre || user?.email || 'Preparador' });
    setReviewingPayment(null); setReviewItems([]); setMessage('Propuesta revisada y valorización actualizada. Ya puedes enviarla a aprobación.'); await load();
  };

  const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none';
  if (!permissionsLoading && !canViewPayments) return <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm font-bold text-amber-900">Tu perfil no tiene permiso para ver Estados de Pago.</div>;
  return <div className="space-y-5 animate-in fade-in duration-200">
    <WorkHeaderActions><header className="flex justify-end">
      <button onClick={load} className="flex w-fit items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700"><RefreshCw className="h-3.5 w-3.5" />Actualizar</button>
    </header></WorkHeaderActions>
    {message && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">{message}</div>}
    {(clientName || clientEmail || clientPhone) && <div className="flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-black text-blue-950">Contacto contractual de la obra</p><p className="mt-1 text-xs text-blue-900">{clientName || 'Mandante'}{clientEmail ? ` · ${clientEmail}` : ''}{clientPhone ? ` · ${clientPhone}` : ''}</p></div><button type="button" onClick={applyClientContacts} className="w-fit rounded-lg border border-blue-200 bg-white px-3 py-2 text-[11px] font-black text-blue-900">Usar en revisión y aprobación</button></div>}
    <div className="space-y-4">
      <section className="max-w-2xl space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <h3 className="flex items-center gap-2 text-sm font-black text-slate-800"><FileText className="h-4 w-4 text-emerald-700" />Nuevo estado de pago</h3>
        <label className="block text-[11px] font-bold text-slate-600">Fecha de corte<input type="date" value={form.fecha_corte} onChange={event => setForm({ ...form, fecha_corte: event.target.value })} className={`${input} mt-1`} /></label>
        <div className={`rounded-xl border p-3 ${contractCurrency === 'CLP' ? 'border-slate-200 bg-slate-50' : 'border-amber-200 bg-amber-50'}`}><div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-black uppercase text-slate-500">Moneda contractual</p><p className="text-sm font-black text-slate-900">{contractCurrency} · cobro siempre en CLP</p></div>{contractCurrency !== 'CLP' && <input aria-label="Tipo de cambio a CLP" type="number" min="0.01" step="0.01" value={exchangeRate.value || ''} onChange={event => setExchangeRate(current => ({ ...current, value: Number(event.target.value || 0), source: 'Valor confirmado manualmente' }))} className="w-36 rounded-lg border bg-white px-3 py-2 text-right text-xs font-black" />}</div>{contractCurrency !== 'CLP' && <p className="mt-2 text-[10px] text-amber-800">1 {contractCurrency} = {money(exchangeRate.value)} CLP · {exchangeRate.date} · {exchangeRate.loading ? 'Consultando…' : exchangeRate.source}</p>}</div>
        <div className="grid gap-2 sm:grid-cols-3"><label className="text-[11px] font-bold text-slate-600">Retención (%)<input type="number" min="0" max="100" step="0.1" value={form.retencion_pct} onChange={event => setForm({ ...form, retencion_pct: event.target.value })} className={`${input} mt-1`} /></label><label className="text-[11px] font-bold text-slate-600">IVA (%)<input type="number" min="0" max="100" step="0.1" value={form.iva_pct} onChange={event => setForm({ ...form, iva_pct: event.target.value })} className={`${input} mt-1`} /></label><div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2"><p className="text-[10px] font-bold text-emerald-800">Descuento anticipo</p><p className="mt-1 text-xs font-black text-emerald-800">{money(advanceDeduction)}</p></div></div>
        <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 space-y-2"><div className="flex items-end gap-2"><label className="min-w-0 flex-1 text-[11px] font-bold text-blue-900">Anticipo de contrato (%)<input type="number" min="0" max="100" step="0.1" value={anticipoPct} onChange={event => setAnticipoPct(event.target.value)} className={`${input} mt-1`} /></label><button onClick={saveConditions} type="button" className="rounded-lg bg-blue-800 px-3 py-2 text-[11px] font-black text-white">Guardar</button></div><div className="grid grid-cols-2 gap-2"><input placeholder="Nombre revisor externo" value={contactos.revisor_nombre} onChange={e => setContactos({...contactos,revisor_nombre:e.target.value})} className={input}/><input type="email" placeholder="Correo revisor" value={contactos.revisor_email} onChange={e => setContactos({...contactos,revisor_email:e.target.value})} className={input}/><input placeholder="Nombre aprobador externo" value={contactos.aprobador_nombre} onChange={e => setContactos({...contactos,aprobador_nombre:e.target.value})} className={input}/><input type="email" placeholder="Correo aprobador" value={contactos.aprobador_email} onChange={e => setContactos({...contactos,aprobador_email:e.target.value})} className={input}/></div><p className="text-[10px] text-blue-800">Anticipo contractual: {money(contractAdvance)} · Pendiente: {money(advanceAvailable)}. Este EP representa {paymentProgressPct.toFixed(2)}% de avance neto; se recupera esa misma proporción del anticipo.</p></div>
        <textarea rows={3} placeholder="Observaciones del estado de pago" value={form.observaciones} onChange={event => setForm({ ...form, observaciones: event.target.value })} className={input} />
        {reviewCount > 0 && <p className="rounded-lg bg-amber-50 p-2 text-[11px] font-semibold text-amber-800">{reviewCount} partida(s) tienen avance superior al volumen con RDI aprobado. Revísalas antes de enviar.</p>}
        <button onClick={createPayment} disabled={loading || !canPreparePayment} className="w-full rounded-xl bg-emerald-700 py-2.5 text-xs font-black text-white disabled:opacity-50">Crear borrador de estado de pago</button>{!canPreparePayment && <p className="text-[10px] font-semibold text-amber-700">Solo un perfil autorizado puede preparar y enviar estados de pago.</p>}
      </section>
      <section className="space-y-3">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b border-slate-200 px-4 py-3"><h3 className="text-sm font-black text-slate-800">Valorización al corte</h3><p className="text-[11px] text-slate-500">Detalle tipo estado de pago: anterior, período y acumulado por partida.</p></div>{loading ? <div className="p-10 text-center text-sm text-slate-500">Calculando valorización…</div> : valuation.length ? <div className="overflow-x-auto"><table className="min-w-full text-left text-xs"><thead className="bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th className="p-3">Partida</th><th className="p-3 text-right">Cantidad contratada</th><th className="p-3 text-right">P.U. contratado</th><th className="p-3 text-right">Avance acum.</th><th className="p-3 text-right">Anterior</th><th className="p-3 text-right">Este EP</th><th className="p-3 text-right">Acumulado</th><th className="p-3">Calidad</th></tr></thead><tbody>{valuation.map(line => <tr key={line.partida} className="border-t border-slate-100"><td className="p-3 font-bold text-slate-700">{line.partida}</td><td className="p-3 text-right">{line.quantity} {line.unidad}</td><td className="p-3 text-right">{money(line.unitPrice)}</td><td className="p-3 text-right">{line.executed} {line.unidad}<small className="block text-slate-500">{percent(line.avance_pct)}</small></td><td className="p-3 text-right text-slate-500">{money(line.monto_anterior)}</td><td className="p-3 text-right font-black text-emerald-700">{money(line.amount)}</td><td className="p-3 text-right font-bold">{money(line.monto_acumulado)}</td><td className="p-3">{line.requiresReview ? <span className="rounded bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800">Revisar RDI</span> : <span className="rounded bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-800">Conforme</span>}</td></tr>)}</tbody></table></div> : <div className="p-10 text-center text-sm text-slate-500">No hay avance valorizable para la fecha seleccionada.</div>}</div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs"><h3 className="mb-3 text-sm font-black text-emerald-950">Liquidación del Estado de Pago</h3><div className="grid grid-cols-[1fr_auto] gap-x-5 gap-y-2"><span>Avance acumulado a la fecha ({percent(paymentSummary.avance_acumulado_pct)})</span><b>{money(accumulatedGross)}</b><span>(-) Avance liquidado en EP anteriores</span><b>- {money(priorGross)}</b><span className="border-t border-emerald-200 pt-2 font-black">(=) Avance de este período ({percent(paymentSummary.avance_periodo_pct)})</span><b className="border-t border-emerald-200 pt-2">{money(gross)}</b><span>(-) Retención del período ({form.retencion_pct}%)</span><b>- {money(retention)}</b><span>(-) Amortización de anticipo del período</span><b>- {money(advanceDeduction)}</b><span className="border-t border-emerald-200 pt-2 font-black">Subtotal neto</span><b className="border-t border-emerald-200 pt-2">{money(net)}</b><span>(+) IVA ({form.iva_pct || 0}%)</span><b>+ {money(vat)}</b><span className="border-t border-emerald-400 pt-2 text-sm font-black">Total a cobrar en este EP</span><b className="border-t border-emerald-400 pt-2 text-sm font-black">{money(total)}</b></div><p className="mt-3 text-[10px] text-emerald-900">Acumulado contractual: retención {money(accumulatedRetention)} · anticipo amortizado {money(accumulatedAdvance)} · neto {money(accumulatedNet)} · IVA {money(accumulatedVat)} · total {money(accumulatedTotal)}.</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <h3 className="mb-3 text-sm font-black text-slate-800">Historial contractual</h3>
          {estados.length ? <div className="space-y-2">{estados.map(item => <div key={item.id} className="rounded-xl bg-slate-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-xs font-black text-slate-800">Estado de Pago N° {item.numero}</p><p className="text-[11px] text-slate-500">Corte {item.fecha_corte} · Neto {money(item.monto_neto)} · IVA {money(item.iva_monto)} · Total {money(item.monto_total ?? (Number(item.monto_neto || 0) + Number(item.iva_monto || 0)))}</p></div>
              <div className="flex items-center gap-2"><span className="rounded-full bg-white px-2 py-1 text-[10px] font-black text-slate-600">{item.estado}</span>{canManageInvoice && <button type="button" onClick={() => openInvoice(item)} title="Factura y seguimiento" className="rounded-lg border border-emerald-200 bg-white p-1.5 text-emerald-700 hover:bg-emerald-50"><ReceiptText className="h-3.5 w-3.5" /></button>}{canDeletePayment && <button type="button" onClick={() => deletePayment(item)} title="Eliminar Estado de Pago" className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-700 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /></button>}</div>
            </div>
            {item.estado === 'Observado' && (item.items || []).some(line => line.comentario_externo || Number(line.cantidad_propuesta) !== Number(line.executed)) && <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900"><b>Propuesta externa por partidas</b>{(item.items || []).filter(line => line.comentario_externo || Number(line.cantidad_propuesta) !== Number(line.executed)).map((line, index) => <p key={index} className="mt-1">{line.partida}: propone {line.cantidad_propuesta} {line.unidad} (emitido: {line.executed} {line.unidad}){line.comentario_externo ? ` · ${line.comentario_externo}` : ''}</p>)}{canReviewPayment && <button type="button" onClick={() => startReview(item)} className="mt-3 rounded-lg bg-amber-700 px-3 py-2 text-[11px] font-black text-white">Revisar propuesta y preparar aprobación</button>}</div>}
            {reviewingPayment?.id === item.id && <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs"><p className="font-black text-blue-950">Revisión interna de la propuesta</p><p className="mt-1 text-[11px] text-blue-900">Ajusta la cantidad final que aceptas para cada partida. Se recalculará el monto de este Estado de Pago antes de enviarlo a aprobación.</p><div className="mt-3 space-y-2">{reviewItems.map((line, index) => <div key={`${line.partida}-${index}`} className="grid gap-2 rounded-lg bg-white p-2 sm:grid-cols-[1fr_120px_auto]"><span className="font-bold text-slate-700">{line.partida}<small className="mt-1 block font-normal text-slate-500">Propuesta externa: {line.cantidad_propuesta} {line.unidad}</small></span><label className="text-[10px] font-bold text-slate-500">Cantidad final<input type="number" min="0" max={line.quantity} value={line.cantidad_final} onChange={event => setReviewItems(rows => rows.map((row, rowIndex) => rowIndex === index ? { ...row, cantidad_final: event.target.value } : row))} className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-right text-xs" /></label><span className="self-end pb-1 text-right font-bold text-slate-700">{money(Math.max(0, Number(line.cantidad_final || 0) * Number(line.unitPrice || 0) - Number(line.monto_anterior || 0)))}</span></div>)}</div><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={prepareForApproval} className="rounded-lg bg-emerald-700 px-3 py-2 text-[11px] font-black text-white">Guardar corrección y preparar aprobación</button><button type="button" onClick={() => { setReviewingPayment(null); setReviewItems([]); }} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-[11px] font-black text-slate-700">Cancelar</button></div></div>}
            <DocumentAuditTrail records={item.trazabilidad} title={`Registro de firmas y acciones del EP N° ${item.numero}`} />
            {Object.entries(visibleAccessCodes).filter(([key]) => key.startsWith(`${item.id}-`)).map(([key, code]) => <div key={key} className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-950"><span className="font-black">Clave de {key.endsWith('-revision') ? 'revisión' : 'aprobación'}:</span><code className="rounded bg-white px-2 py-1 font-black tracking-[0.18em]">{code}</code><button type="button" onClick={() => copyAccessCode(code)} className="flex items-center gap-1 font-black text-emerald-800"><Copy className="h-3 w-3" />Copiar clave</button><span className="text-[10px] text-emerald-800">Visible solo mientras mantengas abierta esta sesión.</span></div>)}
            {item.estado === 'En aprobación' && !item.clave_aprobacion_hash && <p className="mt-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-[11px] font-semibold text-blue-900">Revisión completada. Falta enviar este Estado de Pago al aprobador contractual.</p>}
            {canSendPayment && item.estado !== 'Aprobado' && item.estado !== 'Pagado' && <div className="relative z-10 mt-2 flex flex-wrap gap-2 text-[11px] font-bold">{(item.estado === 'En aprobación' ? ['aprobacion'] : ['revision']).map(type => <React.Fragment key={type}><button type="button" onClick={() => sendExternal(item, type)} className="flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1.5 text-blue-700 hover:bg-blue-50"><Send className="h-3 w-3" />{type === 'revision' ? (item.clave_revision_hash ? 'Reenviar al revisor' : 'Enviar al revisor') : (item.clave_aprobacion_hash ? 'Reenviar al aprobador' : 'Enviar al aprobador')}</button><button type="button" onClick={() => copyLink(item, type)} className="flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1.5 text-slate-600 hover:bg-slate-100"><Copy className="h-3 w-3" />Copiar enlace</button></React.Fragment>)}</div>}
          </div>)}</div> : <p className="text-xs text-slate-500">Aún no existen estados de pago para esta obra.</p>}
        </div>
      </section>
    </div>
    {invoicePayment && <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 sm:items-center sm:p-5"><div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl"><div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3"><div><h3 className="flex items-center gap-2 text-base font-black text-slate-900"><ReceiptText className="h-5 w-5 text-emerald-700" />Factura y seguimiento</h3><p className="mt-1 text-xs text-slate-500">Estado de Pago N° {invoicePayment.numero} · Neto {money(invoicePayment.monto_neto)} · IVA {money(invoicePayment.iva_monto)} · Total {money(invoicePayment.monto_total ?? (Number(invoicePayment.monto_neto || 0) + Number(invoicePayment.iva_monto || 0)))}</p></div><button type="button" onClick={() => setInvoicePayment(null)} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-black text-slate-700">Cerrar</button></div><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-[11px] font-bold text-slate-600">N° de factura<input value={invoiceForm.factura_numero} onChange={event => setInvoiceForm({ ...invoiceForm, factura_numero: event.target.value })} placeholder="Ej.: 1024" className={`${input} mt-1`} /></label><label className="text-[11px] font-bold text-slate-600">Fecha de emisión<input type="date" value={invoiceForm.factura_fecha} onChange={event => setInvoiceForm({ ...invoiceForm, factura_fecha: event.target.value })} className={`${input} mt-1`} /></label><label className="text-[11px] font-bold text-slate-600">Monto facturado<input type="number" min="0" value={invoiceForm.factura_monto} onChange={event => setInvoiceForm({ ...invoiceForm, factura_monto: event.target.value })} className={`${input} mt-1`} /></label><label className="text-[11px] font-bold text-slate-600">Estado de cobro<select value={invoiceForm.factura_estado} onChange={event => setInvoiceForm({ ...invoiceForm, factura_estado: event.target.value })} className={`${input} mt-1`}><option>Pendiente de emisión</option><option>Emitida</option><option>Enviada al cliente</option><option>Recepcionada</option><option>Pagada</option><option>Rechazada</option><option>Anulada</option></select></label><label className="text-[11px] font-bold text-slate-600">Fecha de envío al cliente<input type="date" value={invoiceForm.factura_fecha_envio} onChange={event => setInvoiceForm({ ...invoiceForm, factura_fecha_envio: event.target.value })} className={`${input} mt-1`} /></label><label className="text-[11px] font-bold text-slate-600">Fecha de pago<input type="date" value={invoiceForm.factura_fecha_pago} onChange={event => setInvoiceForm({ ...invoiceForm, factura_fecha_pago: event.target.value })} className={`${input} mt-1`} /></label></div><label className="mt-3 block text-[11px] font-bold text-slate-600">Observaciones de seguimiento<textarea rows={3} value={invoiceForm.factura_observaciones} onChange={event => setInvoiceForm({ ...invoiceForm, factura_observaciones: event.target.value })} placeholder="Recepción, compromiso de pago, rechazo u observaciones." className={`${input} mt-1`} /></label><div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3"><label className="flex cursor-pointer items-center gap-2 text-xs font-black text-slate-700"><Paperclip className="h-4 w-4 text-emerald-700" />Adjuntar respaldo de factura<input type="file" accept="application/pdf,image/*" onChange={event => selectInvoiceFile(event.target.files?.[0])} className="hidden" /></label><p className="mt-1 text-[10px] text-slate-500">PDF o imagen, máximo 4,5 MB. {invoiceForm.factura_archivo_nombre || 'Aún no hay archivo adjunto.'}</p>{invoiceForm.factura_archivo_base64 && <button type="button" onClick={() => openStoredFile(supabase, invoiceForm.factura_archivo_base64, invoiceForm.factura_archivo_nombre || 'factura').catch(() => setMessage('No se pudo abrir el respaldo.'))} className="mt-2 inline-block text-[11px] font-black text-blue-700">Ver respaldo adjunto</button>}</div><div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setInvoicePayment(null)} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-black text-slate-700">Cancelar</button><button type="button" disabled={savingInvoice} onClick={saveInvoice} className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-black text-white disabled:opacity-60">{savingInvoice ? 'Guardando…' : 'Guardar seguimiento'}</button></div></div></div>}
  </div>;
}
import WorkHeaderActions from './WorkHeaderActions';
import {dependentProgress,resolveWorkDependencies} from '../utils/dependentProgress';
