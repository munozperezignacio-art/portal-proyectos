// Cumplimiento de prevención en el servidor: misma regla de obras y de inicio que
// frontend/src/utils/myCompliance.js (assigneeWorks, workActiveOn, complianceStart). Cambia ambas a la vez.
const CLOSED_WORK = ['terminada', 'archivada', 'inactiva', 'cerrada', 'finalizada'];

/** La obra está en ejecución ese día: después de su inicio real y antes de su término real; sin término, según su estado. */
export function workActiveOn(work, day) {
  if (!work) return false;
  if (work.fecha_inicio_real && day < work.fecha_inicio_real) return false;
  if (work.fecha_termino_real) return day <= work.fecha_termino_real;
  return !CLOSED_WORK.includes(String(work.estado || '').trim().toLowerCase());
}

/** Obras de cada persona (usuarios.obras con nombres separados por coma, o "Todas"). Una obra que no está en la tabla cuenta como en ejecución. */
export function assigneeWorks(people = [], works = []) {
  const byName = new Map((works || []).map(work => [String(work.nombre || '').trim().toLowerCase(), work]));
  const row = work => ({ obra: work.nombre, estado: work.estado, fecha_inicio_real: work.fecha_inicio_real || null, fecha_termino_real: work.fecha_termino_real || null });
  return new Map((people || []).map(person => {
    const names = String(person.obras || '').split(',').map(name => name.trim()).filter(Boolean);
    const own = names.some(name => name.toLowerCase() === 'todas') ? (works || []).map(row)
      : names.map(name => byName.has(name.toLowerCase()) ? row(byName.get(name.toLowerCase())) : { obra: name, estado: '', fecha_inicio_real: null, fecha_termino_real: null });
    return [Number(person.id), own];
  }));
}

/** Se exige ese día si la persona tiene una obra en ejecución. Sin datos de la persona (undefined) no se filtra. */
export const complianceHasWork = (works, day) => works === undefined || (works || []).some(work => workActiveOn(work, day));

/** Obras en ejecución ese día, por nombre. */
export const activeWorkNames = (works, day) => [...new Set((works || []).filter(work => workActiveOn(work, day)).map(work => work.obra || work.nombre))];

const nameWords = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
/**
 * Misma persona aunque el nombre esté escrito distinto: "Luis Gonzalez" (usuario) y
 * "GONZALEZ SUAZO LUIS EDUARDO" (ficha de personal, con la que se firma al entrar por el QR de la obra).
 * Misma regla que samePerson en frontend/src/utils/myCompliance.js.
 */
export function samePerson(left, right) {
  const a = nameWords(left), b = nameWords(right);
  const [short, long] = a.length <= b.length ? [a, new Set(b)] : [b, new Set(a)];
  return short.length >= 2 && short.every(word => long.has(word));
}
