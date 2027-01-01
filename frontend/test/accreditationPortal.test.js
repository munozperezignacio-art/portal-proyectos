import test from 'node:test';
import assert from 'node:assert/strict';
import { PENDING_STATUS, mergePortalSubmission, portalBrand } from '../../supabase/functions/_shared/accreditationPortal.mjs';

const ref = name => `storage://archivos-empresa/EMPRESA/acreditaciones/${name}.pdf`;
const approved = file => ({ fileName: `${file}.pdf`, base64: ref(file), uploadedAt: '01-12-2026', status: 'Aprobado', motivo_rechazo: null, reviewedAt: '02-12-2026' });

test('un archivo nuevo siempre entra pendiente, aunque el navegador diga Aprobado', () => {
  const out = mergePortalSubmission({ companyDocs: {} }, { companyDocs: { f30_1: { fileName: 'f30.pdf', base64: 'data:application/pdf;base64,AAAA', status: 'Aprobado', reviewedAt: 'hoy' } } }, '22-12-2026');
  assert.equal(out.companyDocs.f30_1.status, PENDING_STATUS);
  assert.equal(out.companyDocs.f30_1.reviewedAt, undefined);
  assert.equal(out.companyDocs.f30_1.uploadedAt, '22-12-2026');
});

test('una pestaña antigua no revierte la revisión hecha por la empresa', () => {
  const stored = { companyDocs: { rut: approved('rut') }, personalList: [{ nombre: 'Ana', rut: '11.111.111-1', cargo: 'Maestro', docs: { cedula: { ...approved('ced'), status: 'Rechazado', motivo_rechazo: 'Vencida' } } }] };
  const stale = { companyDocs: { rut: { ...approved('rut'), status: PENDING_STATUS } }, personalList: [{ nombre: 'Ana', rut: '111111111', docs: { cedula: { ...approved('ced'), status: 'Aprobado' } } }] };
  const out = mergePortalSubmission(stored, stale);
  assert.equal(out.companyDocs.rut.status, 'Aprobado');
  assert.equal(out.personalList[0].docs.cedula.status, 'Rechazado');
  assert.equal(out.personalList[0].docs.cedula.motivo_rechazo, 'Vencida');
});

test('reemplazar un documento rechazado lo deja pendiente y sin motivo', () => {
  const stored = { companyDocs: { seguro: { ...approved('seg'), status: 'Rechazado', motivo_rechazo: 'Ilegible' } } };
  const out = mergePortalSubmission(stored, { companyDocs: { seguro: { fileName: 'nuevo.pdf', base64: 'data:application/pdf;base64,BBBB' } } });
  assert.equal(out.companyDocs.seguro.status, PENDING_STATUS);
  assert.equal(out.companyDocs.seguro.motivo_rechazo, null);
  assert.equal(out.companyDocs.seguro.fileName, 'nuevo.pdf');
});

test('el minisitio no borra lo guardado y agrega personas y equipos nuevos al final', () => {
  const stored = { companyDocs: { rut: approved('rut') }, personalList: [{ nombre: 'Ana', rut: '11.111.111-1', docs: {} }], equiposList: [{ tipo_equipo: 'Grúa', patente_codigo: 'AB-CD-12', docs: { padron: approved('pad') } }] };
  const out = mergePortalSubmission(stored, {
    companyDocs: {},
    personalList: [{ nombre: 'Luis', rut: '22.222.222-2', cargo: 'Chofer', docs: { cedula: { fileName: 'c.pdf', base64: 'data:application/pdf;base64,CCCC' } } }],
    equiposList: [{ tipo_equipo: 'Grúa', patente_codigo: 'abcd12', docs: {} }],
  });
  assert.equal(out.companyDocs.rut.status, 'Aprobado');
  assert.deepEqual(out.personalList.map(person => person.nombre), ['Ana', 'Luis']);
  assert.equal(out.personalList[1].docs.cedula.status, PENDING_STATUS);
  assert.equal(out.equiposList.length, 1);
  assert.equal(out.equiposList[0].docs.padron.status, 'Aprobado');
});

test('sin archivo no se crea documento y se ignoran claves peligrosas', () => {
  const out = mergePortalSubmission({}, { companyDocs: JSON.parse('{"__proto__":{"base64":"data:application/pdf;base64,AA"},"vacio":{"fileName":"x.pdf","base64":""}}') });
  assert.deepEqual(out.companyDocs, {});
  assert.equal({}.base64, undefined);
});

test('la marca usa el logo de la empresa y sólo cae al logo antiguo si no hay URL', () => {
  assert.deepEqual(portalBrand({ empresa: 'EMINSG' }, { razon_social: 'EMIN S.A.', logo_url: 'https://x.supabase.co/logo.png', logo_base64: 'data:image/png;base64,AA' }), { nombre: 'EMIN S.A.', logo_url: 'https://x.supabase.co/logo.png', logo_base64: null, color_primario: null });
  assert.equal(portalBrand({ empresa: 'PRUEBA' }, { logo_url: null, logo_base64: 'data:image/png;base64,AA' }).logo_base64, 'data:image/png;base64,AA');
  assert.equal(portalBrand({ empresa: 'PRUEBA' }, { logo_url: 'javascript:alert(1)' }).logo_url, null);
  assert.equal(portalBrand({ empresa: 'PRUEBA' }, null).nombre, 'PRUEBA');
});

test('un texto en lugar del archivo se descarta y no pisa el documento guardado', () => {
  const code = 'x"></iframe><script>alert(1)</script>';
  const stored = { companyDocs: { rut: approved('rut') } };
  const out = mergePortalSubmission(stored, {
    companyDocs: { rut: { fileName: 'a.pdf', base64: code }, contrato: { fileName: 'b.pdf', base64: 'javascript:alert(1)' } },
    personalList: [{ nombre: 'Ana', rut: '11.111.111-1', docs: { cedula: { fileName: 'c.pdf', base64: code } } }],
  });
  assert.equal(out.companyDocs.rut.status, 'Aprobado');
  assert.equal(out.companyDocs.rut.base64, ref('rut'));
  assert.equal(out.companyDocs.contrato, undefined);
  assert.deepEqual(out.personalList[0].docs, {});
});
