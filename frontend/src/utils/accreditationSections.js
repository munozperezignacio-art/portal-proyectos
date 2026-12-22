// Pestañas que una empresa pide a cada subcontratista o proveedor.
export const ACCREDITATION_SECTIONS = [
  { key: 'empresa', label: 'Documentos de empresa' },
  { key: 'personal', label: 'Personal' },
  { key: 'equipos', label: 'Equipos' },
];
export const ALL_SECTIONS = ACCREDITATION_SECTIONS.map(section => section.key);

// Secciones válidas de una acreditación; las antiguas (sin columna) piden todo.
export function accreditationSections(item) {
  const list = Array.isArray(item?.secciones) ? item.secciones.filter(key => ALL_SECTIONS.includes(key)) : [];
  return list.length ? list : ALL_SECTIONS;
}
