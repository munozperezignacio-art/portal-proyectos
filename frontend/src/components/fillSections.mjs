// Presentation only: never rewrite the field used for lookups or persistence.
// A "heading" element opens a section for every following question without its own
// "Sección · Pregunta" prefix, until the next heading.
export function fillSections(groups) {
  let previous = '', current = '';
  return groups.flatMap(group => {
    const label = group.field.label || '';
    if (group.field.type === 'heading') {
      current = label.trim();
      if (!current) return [];
      previous = current;
      return [{heading: current, key: 'section-' + group.field.id}];
    }
    const separator = group.field.type === 'instructions' ? -1 : label.indexOf(' · ');
    const prefix = group.rows ? group.title : separator > 0 ? label.slice(0, separator).trim() : '';
    const section = prefix || current;
    const heading = section && section !== previous ? [{heading: section, key: 'section-' + group.field.id}] : [];
    previous = section;
    return [...heading, {...group, shortLabel: prefix && !group.rows ? label.slice(separator + 3).trim() : label}];
  });
}
