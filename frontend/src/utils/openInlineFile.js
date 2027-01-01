// Abre en una pestaña nueva un archivo antiguo guardado como data URL.
//
// El valor viene de la base y pudo escribirlo alguien de afuera (minisitio de
// acreditación). Por eso sólo se abre si es un data URL de un tipo permitido y
// se arma con el DOM: nunca se escribe como HTML dentro de la pestaña.
const VIEWABLE = /^data:(?:image\/(?:png|jpe?g|webp|gif)|application\/(?:pdf|msword|vnd\.ms-excel|vnd\.openxmlformats-officedocument\.(?:wordprocessingml\.document|spreadsheetml\.sheet)));base64,[A-Za-z0-9+/=\s]*$/i;

export const isViewableDataUrl = value => typeof value === 'string' && VIEWABLE.test(value);

// Devuelve false si el valor no es un archivo que se pueda abrir.
export function openInlineFile(value) {
  if (!isViewableDataUrl(value)) return false;
  const win = window.open();
  if (!win) return true;
  const frame = win.document.createElement('iframe');
  frame.src = value;
  frame.style.cssText = 'border:0;position:fixed;inset:0;width:100%;height:100%';
  frame.setAttribute('allowfullscreen', '');
  win.document.body.style.margin = '0';
  win.document.body.appendChild(frame);
  return true;
}
