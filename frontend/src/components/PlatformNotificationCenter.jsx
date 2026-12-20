import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Bell, Building2, Check, CheckCheck, ChevronRight, ClipboardList, Fuel, MessageSquare, Package, Receipt, Search, ShieldAlert, TrendingUp, Truck, Users, Wallet, X } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { filterNotifications, groupByDay, isImportant, moduleCounts, notificationDetail, notificationKind, notificationModule, notificationPriority, timeLabel, userDisplayName } from '../utils/notificationCenter';

const moduleStyle = {
  'Maquinaria': [Truck, 'bg-amber-100 text-amber-700'],
  'Combustibles': [Fuel, 'bg-orange-100 text-orange-700'],
  'Avance': [TrendingUp, 'bg-emerald-100 text-emerald-700'],
  'Recursos Humanos': [Users, 'bg-sky-100 text-sky-700'],
  'Formularios': [ClipboardList, 'bg-violet-100 text-violet-700'],
  'Prevención': [ShieldAlert, 'bg-rose-100 text-rose-700'],
  'Calidad': [BadgeCheck, 'bg-teal-100 text-teal-700'],
  'Acreditaciones': [BadgeCheck, 'bg-cyan-100 text-cyan-700'],
  'Bodega': [Package, 'bg-yellow-100 text-yellow-800'],
  'Facturación': [Receipt, 'bg-indigo-100 text-indigo-700'],
  'Gastos': [Wallet, 'bg-lime-100 text-lime-800'],
  'Solicitudes': [MessageSquare, 'bg-fuchsia-100 text-fuchsia-700'],
  'Obras': [Building2, 'bg-blue-100 text-blue-700'],
};

const chip = active => `shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${active ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-primary hover:text-primary'}`;

export default function PlatformNotificationCenter({ user, onNavigate, onItems, compact = false }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('atencion');
  const [status, setStatus] = useState('unread');
  const [module, setModule] = useState('Todos');
  const [importantOnly, setImportantOnly] = useState(false);

  const invoke = useCallback(async (action, extra = {}) => {
    if (!user?.id) return null;
    const { data, error: invokeError } = await supabase.functions.invoke('notificaciones-moviles', { body: { action, perfil_id: user.id, client_channel: 'web', ...extra } });
    if (invokeError || data?.error) throw new Error(data?.error || 'No fue posible consultar las notificaciones.');
    return data;
  }, [user?.id]);

  const load = useCallback(async (silent = false) => {
    if (!user?.id) return;
    if (!silent) setLoading(true);
    setError('');
    try { setItems((await invoke('inbox'))?.data || []); }
    catch (loadError) { setError(loadError.message); }
    finally { if (!silent) setLoading(false); }
  }, [invoke, user?.id]);

  useEffect(() => {
    if (!document.hidden) load();
    const refresh = () => { if (!document.hidden) load(true); };
    const timer = window.setInterval(refresh, 120000);
    window.addEventListener('obraxis:notifications', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('obraxis:notifications', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return undefined;
    load(true);
    const onKey = event => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [load, open]);

  // La pantalla de inicio reutiliza esta misma bandeja para no consultarla dos veces.
  useEffect(() => { onItems?.(items); }, [items, onItems]);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener('obraxis:open-notifications', show);
    return () => window.removeEventListener('obraxis:open-notifications', show);
  }, []);

  // Pendientes y alarmas van separados de la actividad: solo los primeros encienden el contador rojo.
  const unreadAttention = items.filter(item => !item.leida_at && notificationKind(item) === 'atencion').length;
  const unreadActivity = items.filter(item => !item.leida_at && notificationKind(item) === 'actividad').length;
  const inKind = useMemo(() => filterNotifications(items, { kind, status: 'all' }), [items, kind]);
  // Los chips cuentan lo que hay en la pestaña activa, antes de elegir módulo.
  const inStatus = useMemo(() => filterNotifications(items, { kind, status }), [items, kind, status]);
  const modules = useMemo(() => moduleCounts(inStatus), [inStatus]);
  const importantCount = useMemo(() => inStatus.filter(isImportant).length, [inStatus]);
  const activeModule = module === 'Todos' || modules.some(entry => entry.name === module) ? module : 'Todos';
  const filtered = useMemo(() => filterNotifications(items, { kind, query, status, module: activeModule, importantOnly: importantOnly && importantCount > 0 }), [activeModule, importantCount, importantOnly, items, kind, query, status]);
  const groups = useMemo(() => groupByDay(filtered), [filtered]);
  const pendingInView = filtered.filter(item => !item.leida_at);
  const narrowed = Boolean(query.trim()) || activeModule !== 'Todos' || (importantOnly && importantCount > 0);

  const setRead = ids => {
    const now = new Date().toISOString();
    setItems(rows => rows.map(row => ids.has(row.id) && !row.leida_at ? { ...row, leida_at: now } : row));
  };

  const markRead = async item => {
    if (item.leida_at) return;
    await invoke('read', { entrega_id: item.id });
    setRead(new Set([item.id]));
  };

  const markOne = async item => {
    try { await markRead(item); } catch (markError) { setError(markError.message); }
  };

  const openItem = async item => {
    try { await markRead(item); } catch {}
    setOpen(false);
    onNavigate?.(item);
  };

  const markViewRead = async () => {
    const results = await Promise.allSettled(pendingInView.map(item => invoke('read', { entrega_id: item.id })));
    setRead(new Set(pendingInView.filter((_, index) => results[index].status === 'fulfilled').map(item => item.id)));
    if (results.some(result => result.status === 'rejected')) setError('Algunos avisos no se pudieron marcar como leídos. Inténtalo nuevamente.');
  };

  const clearFilters = () => { setQuery(''); setModule('Todos'); setImportantOnly(false); };

  return <>
    <button type="button" onClick={() => setOpen(true)} title="Centro de notificaciones" aria-label={unreadAttention ? `Centro de notificaciones, ${unreadAttention} por atender` : unreadActivity ? `Centro de notificaciones, ${unreadActivity} de actividad sin leer` : 'Centro de notificaciones'} className={`relative flex items-center justify-center rounded-xl border transition ${compact ? 'h-9 w-9 border-white/20 bg-white/10 text-white hover:bg-white/20' : 'h-10 w-10 border-slate-200 bg-white text-slate-700 shadow-sm hover:border-primary hover:text-primary'}`}>
      <Bell className="h-5 w-5"/>
      {unreadAttention > 0
        ? <span className="absolute -right-1.5 -top-1.5 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-black text-white ring-2 ring-white">{unreadAttention > 99 ? '99+' : unreadAttention}</span>
        : unreadActivity > 0 && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-blue-500 ring-2 ring-white"/>}
    </button>
    {open && <div className="fixed inset-0 z-[10000] bg-slate-950/55 backdrop-blur-sm" onMouseDown={() => setOpen(false)}>
      <aside role="dialog" aria-modal="true" aria-label="Centro de notificaciones" className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col bg-slate-50 shadow-2xl" onMouseDown={event => event.stopPropagation()}>
        <header className="border-b border-slate-200 bg-white px-4 pt-4 sm:px-5 sm:pt-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="rounded-xl bg-primary p-2.5 text-white"><Bell className="h-5 w-5"/></div>
              <div className="min-w-0">
                <h2 className="text-lg font-black text-slate-900">Notificaciones</h2>
                <p className="truncate text-xs text-slate-500">Avisos para {userDisplayName(user)}{user?.rol ? ` · ${user.rol}` : ''}</p>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar" className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5"/></button>
          </div>

          <label className="relative mt-4 block">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400"/>
            <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar obra, equipo o aviso" className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs"/>
          </label>

          <div className="mt-3 flex items-end justify-between gap-3">
            <div role="tablist" className="flex gap-5">
              {[['atencion', 'Por atender', unreadAttention], ['actividad', 'Actividad', unreadActivity]].map(([value, label, count]) => <button key={value} type="button" role="tab" aria-selected={kind === value} onClick={() => setKind(value)} className={`-mb-px flex items-center gap-1.5 border-b-2 pb-2.5 text-xs font-black transition ${kind === value ? 'border-primary text-primary' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
                {label}{count > 0 && <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${value === 'atencion' ? 'bg-rose-600 text-white' : kind === value ? 'bg-primary/10 text-primary' : 'bg-slate-100 text-slate-500'}`}>{count}</span>}
              </button>)}
            </div>
            {pendingInView.length > 0 && <button type="button" onClick={markViewRead} className="mb-2.5 flex items-center gap-1 text-[11px] font-black text-primary hover:underline">
              <CheckCheck className="h-4 w-4"/>{narrowed ? `Marcar ${pendingInView.length === 1 ? 'este aviso' : `estos ${pendingInView.length}`} como leído${pendingInView.length === 1 ? '' : 's'}` : 'Marcar todo como leído'}
            </button>}
          </div>
        </header>

        {inKind.length > 0 && <div className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2.5 sm:px-5">
          <div className="flex shrink-0 rounded-full border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold">
            {[['unread', 'Sin leer'], ['all', 'Todos']].map(([value, label]) => <button key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)} className={`rounded-full px-2.5 py-1 transition ${status === value ? 'bg-white text-primary shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>{label}</button>)}
          </div>
          {modules.length > 1 && <button type="button" onClick={() => setModule('Todos')} className={chip(activeModule === 'Todos')}>Todo</button>}
          {modules.length > 1 && modules.map(entry => <button key={entry.name} type="button" onClick={() => setModule(entry.name)} className={chip(activeModule === entry.name)}>{entry.name} · {entry.count}</button>)}
          {importantCount > 0 && <button type="button" aria-pressed={importantOnly} onClick={() => setImportantOnly(value => !value)} className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${importantOnly ? 'border-rose-600 bg-rose-600 text-white' : 'border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-400'}`}>Solo importantes · {importantCount}</button>}
        </div>}

        <div className="flex-1 overflow-y-auto px-3 pb-4 sm:px-4">
          {error && <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700">{error}</div>}
          {loading ? <div className="py-16 text-center text-sm font-bold text-slate-400">Cargando notificaciones…</div>
            : groups.length ? groups.map(group => <section key={group.label}>
              <h3 className="sticky top-0 z-10 -mx-3 bg-slate-50/95 px-4 pb-2 pt-4 text-[10px] font-black uppercase tracking-wider text-slate-400 backdrop-blur sm:-mx-4 sm:px-5">{group.label} · {group.items.length}</h3>
              <ul className="space-y-2">{group.items.map(item => {
                const moduleName = notificationModule(item.evento_codigo);
                const [Icon, tone] = moduleStyle[moduleName] || moduleStyle.Obras;
                const priority = notificationPriority(item);
                const detail = notificationDetail(item);
                const isUnread = !item.leida_at;
                const isAttention = notificationKind(item) === 'atencion';
                return <li key={item.id} className={`group relative rounded-2xl border transition hover:border-primary ${!isUnread ? 'border-slate-200 bg-white/60' : isAttention ? 'border-rose-200 bg-white shadow-sm' : 'border-blue-200 bg-white shadow-sm'}`}>
                  <button type="button" onClick={() => openItem(item)} className="flex w-full gap-3 rounded-2xl p-3.5 pr-11 text-left">
                    <span className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone} ${isUnread ? '' : 'opacity-60'}`}>
                      <Icon className="h-4 w-4"/>
                      {isUnread && <span className={`absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full ring-2 ring-white ${isAttention ? 'bg-rose-600' : 'bg-blue-600'}`} aria-label="Sin leer"/>}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className={`text-sm leading-snug ${isUnread ? 'font-black text-slate-900' : 'font-semibold text-slate-600'}`}>{item.asunto || 'Nueva notificación'}</span>
                        <span className="shrink-0 pt-0.5 text-[10px] font-bold text-slate-400">{timeLabel(item.created_at)}</span>
                      </span>
                      {detail && <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-slate-600">{detail}</span>}
                      <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-bold text-slate-500">
                        {isAttention && priority === 'alta' && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-rose-700">Urgente</span>}
                        {isAttention && priority === 'media' && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">Importante</span>}
                        <span className="flex items-center gap-1"><Building2 className="h-3 w-3"/>{item.obra_nombre || 'Nivel empresa'}</span>
                        <span aria-hidden="true">·</span><span>{moduleName}</span>
                      </span>
                    </span>
                  </button>
                  {isUnread
                    ? <button type="button" onClick={() => markOne(item)} title="Marcar como leído" aria-label="Marcar como leído" className="absolute bottom-2.5 right-2.5 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-primary"><Check className="h-4 w-4"/></button>
                    : <ChevronRight className="pointer-events-none absolute bottom-3.5 right-3.5 h-4 w-4 text-slate-300"/>}
                </li>;
              })}</ul>
            </section>)
            : <div className="py-16 text-center">
              {narrowed
                ? <><Search className="mx-auto h-9 w-9 text-slate-300"/><p className="mt-3 text-sm font-black text-slate-600">Ningún aviso coincide con estos filtros</p><button type="button" onClick={clearFilters} className="mt-3 text-xs font-black text-primary hover:underline">Quitar filtros</button></>
                : kind === 'atencion' && status === 'unread'
                  ? <><CheckCheck className="mx-auto h-9 w-9 text-emerald-400"/><p className="mt-3 text-sm font-black text-slate-600">Nada por atender</p><p className="mt-1 text-xs text-slate-400">No tienes pendientes ni alarmas sin leer.</p>
                    {unreadActivity > 0 ? <button type="button" onClick={() => setKind('actividad')} className="mt-3 text-xs font-black text-primary hover:underline">Ver actividad nueva ({unreadActivity})</button>
                      : inKind.length > 0 && <button type="button" onClick={() => setStatus('all')} className="mt-3 text-xs font-black text-primary hover:underline">Ver avisos anteriores</button>}</>
                  : status === 'unread' && inKind.length
                    ? <><CheckCheck className="mx-auto h-9 w-9 text-emerald-400"/><p className="mt-3 text-sm font-black text-slate-600">Estás al día</p><p className="mt-1 text-xs text-slate-400">Ya revisaste toda la actividad.</p><button type="button" onClick={() => setStatus('all')} className="mt-3 text-xs font-black text-primary hover:underline">Ver actividad anterior</button></>
                    : <><Bell className="mx-auto h-9 w-9 text-slate-300"/><p className="mt-3 text-sm font-black text-slate-600">{kind === 'atencion' ? 'Aún no tienes pendientes ni alarmas' : 'Aún no hay actividad'}</p><p className="mt-1 text-xs text-slate-400">{kind === 'atencion' ? 'Aquí aparecerá lo que requiera una acción tuya.' : 'Aquí aparecerán los reportes y registros de tus obras.'}</p></>}
            </div>}
        </div>
      </aside>
    </div>}
  </>;
}
