// Últimos lugares visitados por el usuario, guardados solo en este navegador.
const MAX_ENTRIES = 8;
const keyFor = userId => `obraxis_recent:${userId || 'anon'}`;

export const readRecent = userId => {
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(userId)) || '[]');
    return Array.isArray(saved) ? saved.filter(entry => entry && entry.type && entry.id) : [];
  } catch {
    return [];
  }
};

export const pushRecent = (userId, entry) => {
  const next = [{ ...entry, at: Date.now() }, ...readRecent(userId).filter(item => !(item.type === entry.type && item.id === entry.id))].slice(0, MAX_ENTRIES);
  try { localStorage.setItem(keyFor(userId), JSON.stringify(next)); } catch {}
  return next;
};

export const timeAgo = (value, now = Date.now()) => {
  const time = typeof value === 'number' ? value : new Date(value).getTime();
  if (!Number.isFinite(time)) return '';
  const minutes = Math.max(0, Math.round((now - time) / 60000));
  if (minutes < 1) return 'recién';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'ayer';
  if (days < 30) return `hace ${days} días`;
  return new Date(time).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' });
};
