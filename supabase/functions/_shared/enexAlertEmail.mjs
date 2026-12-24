// Lector del correo "Alerta por carga de trx" que los portales Shellcard
// (Transporte y Empresa) envían por cada carga. Sin red, sin credenciales y sin
// escrituras: sólo convierte el texto del aviso en un movimiento candidato.
//
// El aviso NO trae el número de guía ni los segundos de la hora. Por eso el
// resultado nunca incluye `document`: la guía se completa después, cuando el
// mismo movimiento llega desde el portal.
//
// Ante cualquier duda el lector rechaza el aviso con un motivo; nunca adivina.

const PORTALS = {transporte: 'transporte', empresa: 'empresa'};

// Precio por litro plausible en pesos. Sirve sólo para decidir si el punto de
// "70.016 litros" es decimal (70,016 L) o separador de miles (70.016 L).
const MIN_PRICE = 500;
const MAX_PRICE = 4000;

const fail = reason => ({ok: false, reason});

export function htmlToText(html) {
  return String(html || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|tr|td|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&oacute;/gi, 'ó').replace(/&eacute;/gi, 'é').replace(/&aacute;/gi, 'á')
    .replace(/&iacute;/gi, 'í').replace(/&uacute;/gi, 'ú').replace(/&ntilde;/gi, 'ñ');
}

const clean = value => String(value || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();

function validDate(day, month, year, hour, minute) {
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    && date.getUTCHours() === hour && date.getUTCMinutes() === minute;
}

// Devuelve mililitros, o null si la cifra es ambigua o inverosímil para el monto.
export function alertLitersMilli(raw, amount) {
  const value = String(raw).trim();
  const candidates = new Set();
  // "70,016" o "70,5": coma decimal chilena.
  if (/^\d{1,3}(\.\d{3})*,\d{1,3}$/.test(value) || /^\d+,\d{1,3}$/.test(value)) {
    const [whole, fraction] = value.replaceAll('.', '').split(',');
    candidates.add(Number(whole) * 1000 + Number(fraction.padEnd(3, '0')));
  } else if (/^\d+$/.test(value)) {
    candidates.add(Number(value) * 1000);
  } else if (/^\d+\.\d{1,3}$/.test(value)) {
    // "70.016": punto decimal (lo habitual en el aviso) o separador de miles.
    const [whole, fraction] = value.split('.');
    candidates.add(Number(whole) * 1000 + Number(fraction.padEnd(3, '0')));
    if (fraction.length === 3) candidates.add(Number(whole + fraction) * 1000);
  } else return null;
  const plausible = [...candidates].filter(milli => {
    if (!Number.isSafeInteger(milli) || milli <= 0 || milli > 100000000) return false;
    const price = amount / (milli / 1000);
    return price >= MIN_PRICE && price <= MAX_PRICE;
  });
  return plausible.length === 1 ? plausible[0] : null;
}

export function parseEnexAlertEmail({subject = '', text = '', html = ''} = {}) {
  const body = clean(text && String(text).trim() ? text : htmlToText(html));
  if (!body) return fail('Correo sin texto');
  if (body.length > 20000) return fail('Correo demasiado largo para un aviso de carga');
  if (!/alerta\s+por\s+carga/i.test(`${subject} ${body}`) && !/ha\s+cargado\s+a\s+la\s+patente/i.test(body)) {
    return fail('No es un aviso de carga');
  }

  const portals = new Set([...body.matchAll(/Shell\s?card\s+(Transporte|Empresa)/gi)].map(m => PORTALS[m[1].toLowerCase()]));
  if (portals.size !== 1) return fail('No se pudo determinar si el aviso es de Transporte o de Empresa');
  const portal = [...portals][0];

  const loads = [...body.matchAll(/ha\s+cargado\s+a\s+la\s+patente/gi)];
  if (loads.length !== 1) return fail('El correo no contiene exactamente una carga');

  const match = body.match(
    /(\d{2})\/(\d{2})\/(\d{4})\s+a\s+las\s+(\d{1,2}):(\d{2})\s*hrs?\.?\s*,?\s*el\s+conductor\s+RUT\s+([\d.]{1,12}-[\dkK])\s+ha\s+cargado\s+a\s+la\s+patente\s+(\S{1,40})\s+la\s+suma\s+de\s+([\d.,]+)\s+litros\s+de\s+(.{1,80}?)\s+por\s+un\s+monto\s+de\s+\$\s?([\d.]+)\s*,\s*en\s+la\s+Estaci[oó]n\s+de\s+Servicio\s+(.{1,400}?)\s*\.\s*(?:El\s+od[oó]metro|Puedes\s+revisar|Gracias|$)/i,
  );
  if (!match) return fail('El texto del aviso no tiene el formato esperado');
  const [, dd, mm, yyyy, hh, min, driverRut, vehicleRaw, litersRaw, product, amountRaw, place] = match;

  const [day, month, year, hour, minute] = [dd, mm, yyyy, hh, min].map(Number);
  if (!validDate(day, month, year, hour, minute)) return fail('Fecha u hora inválida');

  if (!/^\d{1,3}(\.\d{3})*$/.test(amountRaw) && !/^\d+$/.test(amountRaw)) return fail('Monto con formato desconocido');
  const amount = Number(amountRaw.replaceAll('.', ''));
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1000000000) return fail('Monto fuera de rango');

  const litersMilli = alertLitersMilli(litersRaw, amount);
  if (litersMilli === null) return fail('Litros ambiguos o inverosímiles para el monto');

  const vehicle = vehicleRaw.trim();
  if (!/^[A-Za-z0-9*·-]{1,40}$/.test(vehicle)) return fail('Patente con formato desconocido');

  // "Ruta 5 Sur, km 614,4 , Victoria": la comuna es lo que sigue a la última coma.
  const cut = place.lastIndexOf(',');
  const station = clean(cut > 0 ? place.slice(0, cut) : place);
  const commune = cut > 0 ? clean(place.slice(cut + 1)) : '';
  if (!station || station.length > 250 || commune.length > 120) return fail('Estación con formato desconocido');

  const odometer = body.match(/od[oó]metro\s+informado\s+fue:?\s*(\d{1,9})\b/i)?.[1] ?? null;
  const pad = value => String(value).padStart(2, '0');

  return {
    ok: true,
    movement: {
      portal,
      // Los segundos no vienen en el aviso: se guardan en :00 y se corrigen con el portal.
      occurred_local: `${yyyy}-${mm}-${dd} ${pad(hour)}:${min}:00`,
      vehicle,
      kind: 'Carga',
      liters_milli: litersMilli,
      amount_signed: -amount,
      station,
      ...(commune ? {station_commune: commune} : {}),
    },
    // Datos del aviso que no forman parte del movimiento. Se guardan sólo en el
    // registro de avisos, que no es visible desde el navegador.
    extra: {
      driver_rut: driverRut.replaceAll('.', '').toUpperCase(),
      product: clean(product),
      ...(odometer === null ? {} : {odometer: Number(odometer)}),
    },
  };
}

const mailbox = value => {
  const raw = String(value || '').trim();
  return (raw.match(/<([^<>]+)>\s*$/)?.[1] || raw).trim().toLowerCase();
};

// Decide si un correo entrante debe tratarse como aviso de carga. La dirección
// de destino es reservada (no se publica) y el remitente debe estar autorizado.
// Sin configuración completa, la entrada por correo queda apagada.
export function enexAlertRoute({to = [], from = '', alertMailbox = '', allowedSenders = ''} = {}) {
  const target = mailbox(alertMailbox);
  const senders = String(allowedSenders || '').split(',').map(mailbox).filter(Boolean);
  if (!target || !senders.length) return {isAlert: false};
  const recipients = (Array.isArray(to) ? to : [to]).map(mailbox);
  if (!recipients.includes(target)) return {isAlert: false};
  return {isAlert: true, authorized: senders.includes(mailbox(from))};
}
