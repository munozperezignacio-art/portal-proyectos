import test from 'node:test';
import assert from 'node:assert/strict';
import { complianceDeadline, renderCompliancePendingEmail } from '../../supabase/functions/_shared/compliancePendingEmail.mjs';

const pending = [
  { id: 11, usuario_id: 23, trabajador_nombre: 'Ana Soto', registro_nombre: 'Charla diaria', frecuencia: 'Diario', hora_limite: '09:00:00' },
  { id: 13, usuario_id: 23, trabajador_nombre: 'Ana Soto', registro_nombre: 'Inspección <terreno>', frecuencia: 'Semanal', hora_limite: '17:00:00', dia_semana: 4 },
  { id: 20, usuario_id: 30, trabajador_nombre: 'Luis Rojas', registro_nombre: 'Observación', frecuencia: 'Mensual', hora_limite: '12:00:00', dia_mes: 20 },
];

test('el correo del responsable nombra cada formulario y su plazo, sin HTML inyectado', () => {
  const mail = renderCompliancePendingEmail({ company: 'PRUEBA', date: '2026-12-21', name: 'Ana Soto', items: pending.slice(0, 2), own: true });
  assert.match(mail.subject, /Tienes 2 formularios preventivos pendientes/);
  assert.match(mail.html, /Charla diaria/);
  assert.match(mail.html, /Inspección &lt;terreno&gt;/);
  assert.doesNotMatch(mail.html, /<terreno>/);
  assert.match(mail.html, /https:\/\/www\.obraxis\.cl\/dashboard/);
  assert.match(mail.text, /Charla diaria \(Diario · vencía hoy a las 09:00\)/);
  assert.equal(renderCompliancePendingEmail({ company: 'PRUEBA', date: '2026-12-21', items: [], own: true }), null);
});

test('el correo de la jefatura indica quién debe cada formulario', () => {
  const mail = renderCompliancePendingEmail({ company: 'PRUEBA', date: '2026-12-21', name: 'Paula Díaz', items: pending, own: false });
  assert.match(mail.subject, /3 formularios preventivos pendientes en tu equipo/);
  assert.match(mail.text, /- Luis Rojas: Observación \(Mensual · vencía el día 20 a las 12:00\)/);
  assert.equal(complianceDeadline(pending[1]), 'Semanal · vencía el jueves a las 17:00');
});
