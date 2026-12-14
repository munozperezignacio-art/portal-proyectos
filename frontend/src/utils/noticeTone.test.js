import test from 'node:test';
import assert from 'node:assert/strict';
import { isSuccessNotice } from './noticeTone.js';

test('las confirmaciones se muestran como éxito', () => {
  for (const text of [
    'Obra creada con éxito.',
    '¡Imagen de portada del proyecto actualizada con éxito!',
    'Proyección masiva aplicada exitosamente. Se ha actualizado la nómina.',
    '📋 ¡Enlace del formulario público de reporte diario copiado al portapapeles!',
    '📧 ESTADO DE PAGO N° 3 ENVIADO: Se ha despachado la valuación.',
    'Indicadores recuperados del respaldo central:\n\n• UF',
    'Contrato generado y listo para guardar en la Ficha del Trabajador.',
  ]) assert.equal(isSuccessNotice(text), true, text);
});

test('errores, validaciones y avisos no se cierran solos', () => {
  for (const text of [
    'Error al actualizar la imagen: fallo',
    'No tienes permisos para eliminar este registro.',
    'No fue posible eliminar el formato: x',
    'No se pudieron recuperar UF y UTM. Se conservan los parámetros anteriores; no se presentan como actualizados.',
    'Debes ingresar Nombre completo y RUT del trabajador.',
    'Por favor permite las ventanas emergentes en tu navegador.',
    'Seleccione un equipo.',
    'La imagen de portada no debe superar los 2MB de tamaño.',
    '❌ NO DISPONIBLE: El equipo está actualmente ASIGNADO',
    '⚠️ El documento "a.pdf" supera el tamaño máximo permitido',
    'Este registro se marcó de forma automática al completar el formulario.',
    'Código o versión ya registrado.',
    'fallo desconocido', '', null,
  ]) assert.equal(isSuccessNotice(text), false, String(text));
});
