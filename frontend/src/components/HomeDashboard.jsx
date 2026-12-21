import React, { useState } from 'react';
import { ArrowRight, BellRing, Building2, History, Search, Star } from 'lucide-react';
import { kindFor, moduleFor, moduleIdFor, priorityFor } from '../utils/notificationMeta';
import { timeAgo } from '../utils/recentActivity';
import MyCompliance from './MyCompliance';

// Clases completas para que Tailwind las detecte.
const TONES = {
  blue: 'bg-blue-50 text-blue-700 group-hover:bg-blue-600',
  violet: 'bg-violet-50 text-violet-700 group-hover:bg-violet-600',
  amber: 'bg-amber-50 text-amber-700 group-hover:bg-amber-600',
  rose: 'bg-rose-50 text-rose-700 group-hover:bg-rose-600',
  cyan: 'bg-cyan-50 text-cyan-700 group-hover:bg-cyan-600',
  emerald: 'bg-emerald-50 text-emerald-700 group-hover:bg-emerald-600',
  indigo: 'bg-indigo-50 text-indigo-700 group-hover:bg-indigo-600',
  orange: 'bg-orange-50 text-orange-700 group-hover:bg-orange-600',
  teal: 'bg-teal-50 text-teal-700 group-hover:bg-teal-600',
  sky: 'bg-sky-50 text-sky-700 group-hover:bg-sky-600',
  slate: 'bg-slate-100 text-slate-700 group-hover:bg-slate-700',
  green: 'bg-green-50 text-green-700 group-hover:bg-green-600',
  yellow: 'bg-yellow-50 text-yellow-700 group-hover:bg-yellow-600',
  fuchsia: 'bg-fuchsia-50 text-fuchsia-700 group-hover:bg-fuchsia-600',
};
const PRIORITY_STYLES = {
  alta: 'border-rose-200 bg-rose-50/60 hover:border-rose-400',
  media: 'border-amber-200 bg-amber-50/60 hover:border-amber-400',
  normal: 'border-slate-200 bg-white hover:border-primary',
};
const PRIORITY_ORDER = { alta: 0, media: 1, normal: 2 };

const greetingFor = date => {
  const hour = date.getHours();
  return hour < 12 ? 'Buenos días' : hour < 20 ? 'Buenas tardes' : 'Buenas noches';
};
const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);
const activate = action => event => {
  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); action(); }
};

function ModuleCard({ module, favorite, pending, onToggleFavorite }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={module.action}
      onKeyDown={activate(module.action)}
      className="group relative flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-primary hover:shadow-md"
    >
      <button
        type="button"
        onClick={event => onToggleFavorite(event, module.id)}
        onKeyDown={event => event.stopPropagation()}
        title={favorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}
        aria-pressed={favorite}
        className={`absolute right-2 top-2 rounded-lg p-1.5 transition ${favorite ? 'text-amber-500' : 'text-slate-300 hover:bg-slate-100 hover:text-amber-500'}`}
      >
        <Star className={`h-4 w-4 ${favorite ? 'fill-current' : ''}`} />
      </button>
      <div className={`relative shrink-0 rounded-xl p-3 transition group-hover:text-white ${TONES[module.tone] || TONES.blue}`}>
        {module.icon}
        {pending > 0 && (
          <span title={`${pending} aviso${pending === 1 ? '' : 's'} sin leer`} className="absolute -right-2 -top-2 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-black text-white ring-2 ring-white">
            {pending > 99 ? '99+' : pending}
            <span className="sr-only"> avisos por atender</span>
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 pr-6">
        <h3 className="text-balance break-words text-sm font-bold leading-snug text-slate-800 transition group-hover:text-primary">{module.title}</h3>
        <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-slate-500">{module.description}</p>
      </div>
    </div>
  );
}

const SectionTitle = ({ icon, children, aside }) => (
  <div className="flex items-center justify-between gap-3">
    <h3 className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">{icon}{children}</h3>
    {aside}
  </div>
);

export default function HomeDashboard({
  user, empresa, modules, favorites, onToggleFavorite, search, onSearch,
  notifications = [], onOpenNotification, onShowAllNotifications,
  recents = [], onOpenObra,
}) {
  const [now] = useState(() => new Date());
  const firstName = String(user?.nombre || user?.usuario || '').trim().split(/\s+/)[0];
  const query = search.trim().toLowerCase();
  const sorted = [...modules].sort((left, right) => left.title.localeCompare(right.title));
  const matches = sorted.filter(module => `${module.title} ${module.description}`.toLowerCase().includes(query));
  const favoriteModules = sorted.filter(module => favorites.includes(module.id));
  const otherModules = sorted.filter(module => !favorites.includes(module.id));

  // La pantalla de inicio muestra solo pendientes y alarmas; la actividad queda en la campana.
  const unread = notifications.filter(item => !item.leida_at && kindFor(item) === 'atencion');
  const pendingByModule = unread.reduce((totals, item) => {
    const id = moduleIdFor(item.evento_codigo);
    return { ...totals, [id]: (totals[id] || 0) + 1 };
  }, {});
  const attention = [...unread]
    .sort((left, right) => (PRIORITY_ORDER[priorityFor(left)] ?? 2) - (PRIORITY_ORDER[priorityFor(right)] ?? 2) || String(right.created_at || '').localeCompare(String(left.created_at || '')))
    .slice(0, 3);

  const canOpenObras = modules.some(module => module.id === 'obras');
  const hasRecentObra = recents.some(entry => entry.type === 'obra');
  const recentItems = recents
    .filter(entry => !(hasRecentObra && entry.type === 'module' && entry.id === 'obras'))
    .map(entry => {
      if (entry.type === 'obra') return canOpenObras ? { key: `obra:${entry.id}`, title: entry.id, label: 'Obra', icon: <Building2 className="h-4 w-4" />, tone: 'blue', at: entry.at, action: () => onOpenObra(entry.id) } : null;
      const module = modules.find(item => item.id === entry.id);
      return module ? { key: `module:${module.id}`, title: module.title, label: 'Módulo', icon: module.sidebarIcon, tone: module.tone, at: entry.at, action: module.action } : null;
    })
    .filter(Boolean)
    .slice(0, 3);

  const card = module => <ModuleCard key={module.id} module={module} favorite={favorites.includes(module.id)} pending={pendingByModule[module.id] || 0} onToggleFavorite={onToggleFavorite} />;
  const grid = 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-slate-800 sm:text-2xl">{greetingFor(now)}{firstName ? `, ${firstName}` : ''}</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {capitalize(now.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }))} · {empresa || 'Obraxis'} · {user?.rol}
          </p>
        </div>
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={event => onSearch(event.target.value)} placeholder="Buscar un módulo o una tarea…" aria-label="Buscar un módulo o una tarea" className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-800 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15" />
        </div>
      </div>

      {query ? (
        matches.length
          ? <div className={grid}>{matches.map(card)}</div>
          : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No encontramos un módulo con ese nombre. Prueba con “obras”, “seguridad” o “personal”.</div>
      ) : (
        <>
          <MyCompliance user={user} />

          {attention.length > 0 && (
            <section aria-label="Requiere tu atención" className="space-y-2.5">
              <SectionTitle
                icon={<BellRing className="h-4 w-4 text-rose-600" />}
                aside={<button type="button" onClick={onShowAllNotifications} className="flex items-center gap-1 text-xs font-bold text-primary hover:underline">Ver los {unread.length}<ArrowRight className="h-3.5 w-3.5" /></button>}
              >
                Requiere tu atención
              </SectionTitle>
              <div className={grid}>
                {attention.map(item => (
                  <button key={item.id} type="button" onClick={() => onOpenNotification(item)} className={`rounded-2xl border p-3.5 text-left transition hover:shadow-md ${PRIORITY_STYLES[priorityFor(item)] || PRIORITY_STYLES.normal}`}>
                    <span className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-wide text-slate-500">
                      <span>{moduleFor(item.evento_codigo)}</span>
                      <span className="font-semibold normal-case tracking-normal text-slate-400">{timeAgo(item.created_at, now.getTime())}</span>
                    </span>
                    <span className="mt-1 line-clamp-2 block text-sm font-bold leading-snug text-slate-800">{item.asunto || 'Aviso pendiente'}</span>
                    {item.obra_nombre && <span className="mt-1 block truncate text-xs text-slate-500">{item.obra_nombre}</span>}
                  </button>
                ))}
              </div>
            </section>
          )}

          {recentItems.length > 0 && (
            <section aria-label="Continuar donde quedaste" className="space-y-2.5">
              <SectionTitle icon={<History className="h-4 w-4 text-slate-400" />}>Continuar donde quedaste</SectionTitle>
              <div className="flex flex-wrap gap-2">
                {recentItems.map(item => (
                  <button key={item.key} type="button" onClick={item.action} className="group flex max-w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white py-2 pl-2 pr-3.5 text-left transition hover:border-primary hover:shadow-sm">
                    <span className={`shrink-0 rounded-lg p-2 transition group-hover:text-white ${TONES[item.tone] || TONES.blue}`}>{item.icon}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold text-slate-800">{item.title}</span>
                      <span className="block text-[10px] text-slate-400">{item.label} · {timeAgo(item.at, now.getTime())}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {favoriteModules.length > 0 && (
            <section aria-label="Tus favoritos" className="space-y-2.5">
              <SectionTitle icon={<Star className="h-4 w-4 fill-current text-amber-500" />}>Tus favoritos</SectionTitle>
              <div className={grid}>{favoriteModules.map(card)}</div>
            </section>
          )}

          {otherModules.length > 0 && (
            <section aria-label="Módulos" className="space-y-2.5">
              <SectionTitle>{favoriteModules.length ? 'Otros módulos' : 'Módulos'}</SectionTitle>
              <div className={grid}>{otherModules.map(card)}</div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
