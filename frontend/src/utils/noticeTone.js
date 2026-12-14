// Decide si un mensaje al usuario es una confirmación de éxito o un aviso que
// requiere atención. Lo dudoso se trata como aviso para que no se cierre solo.
const PROBLEM = /^\s*(?:[^\p{L}]*)(?:error|no\s|debes?\b|por favor|permite|seleccion|indica\b|añade|este |la (?:fecha|imagen|nueva)|el (?:documento|navegador|equipo ya)|equipo no|geolocalizaci|código o versión|para una nueva)/iu;
const SUCCESS = /con éxito|exitosamente|\bcargado\b|\bcopiado\b|\benviado\b|\brecuperados\b|\blisto para\b|guardad[oa]s?\b|actualizad[oa]s?\b/i;

export function isSuccessNotice(message) {
  const text = String(message ?? '');
  return !PROBLEM.test(text) && SUCCESS.test(text);
}
