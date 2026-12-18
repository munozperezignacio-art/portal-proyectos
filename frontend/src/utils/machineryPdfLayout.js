import { createPdfKit, pdfDate, pdfDateTime } from './pdfDocumentKit.js';

// Reporte de maquinaria con el diseño común de los PDF operacionales.
export function drawMachineryReport(doc, { report, company, companyLogo, fields, events }) {
  const kit = createPdfKit(doc, {
    header: {
      logo: companyLogo, company: company || report.empresa,
      title: 'Reporte de maquinaria', subtitle: 'Control diario de operación',
      meta: [['Registro', report.id], ['Fecha', pdfDate(report.fecha) || 'No informada'],
        ['Doc', report.reporte_datos?.codigo || 'MAQ-01'], ['Rev', report.reporte_datos?.revision || '01']],
    },
    footer: `Generado desde Obraxis · Reporte de maquinaria · ${company || report.empresa || ''}`.replace(/ · $/, ''),
  });
  const field = n => {
    const [label, value] = fields[n];
    if ((n === 12 || n === 13) && report.reporte_datos?.unidad !== 'km') return [`${label} (h)`, value];
    if (n === 21 && value !== 'No informado') return [label, pdfDateTime(value)];
    return [label, value];
  };
  const group = (label, indexes, cols = 2) => {
    kit.section(label);
    for (let i = 0; i < indexes.length; i += cols) kit.cells(indexes.slice(i, i + cols).map(field));
  };
  group('Proyecto y responsables', [3, 4, 6, 7]);
  group('Equipo y operador', [8, 9, 10, 11]);
  group('Horómetro y jornada', [12, 13, 14], 3);
  group('Combustible', [15, 16]);
  group('Fallas y paralizaciones', [17, 18]);
  for (const event of events) {
    kit.subheading(`Detalle de falla ${event.id} · misma fecha, equipo y obra`);
    kit.note('Descripción', event.descripcion || 'No informada');
    kit.cells([['Severidad', event.severidad || 'No informada'], ['Horas fuera de servicio (h)', event.horas_fuera_servicio ?? 'No informadas']]);
    kit.cells([['Detuvo el equipo', typeof event.detuvo_equipo === 'boolean' ? event.detuvo_equipo ? 'Sí' : 'No' : 'No informado'], ['Responsable', event.responsable || 'No informado']]);
    kit.note('Causa', event.causa || 'No informada'); kit.note('Solución', event.solucion || 'No informada');
  }
  kit.section('Observaciones y trazabilidad');
  kit.note(...fields[19]); kit.cells([field(20), field(21)]);
  if (report.reporte_datos?.responsable) kit.cells([['Responsable de maquinaria al registrar', report.reporte_datos.responsable]]);
  if (report.reporte_datos?.configuracion_actual) kit.note('Formato del documento', 'Este registro anterior no conserva revisión propia. El encabezado usa la configuración actual de maquinaria.');
  return kit.finish();
}
