import test from 'node:test';
import assert from 'node:assert/strict';
import {parseEnexAlertEmail,alertLitersMilli,enexAlertRoute,htmlToText} from '../../supabase/functions/_shared/enexAlertEmail.mjs';
import {summarize,planImport,validateMovement} from '../src/utils/enex.js';

// Texto de un aviso real de Shellcard Transporte (23/12/2026), con el RUT del conductor cambiado.
const transporte=`Estimado(a)

Informamos que hoy 23/12/2026 a las 15:56 hrs, el conductor RUT 11.111.111-1 ha cargado a la patente
*1905* la suma de 70.016 litros de Petroleo Diesel G-B por un monto de $104.114, en la Estacion de Servicio
Ruta 5 Sur, km 614,4 , Victoria.

El odómetro informado fue: 1917

Puedes revisar los datos de esta carga en la sección Movimientos Tarjetas, en Estado de Cuenta, de la web
Shellcard Transporte.

Gracias por preferirnos.
Portal Shellcard Transporte`;
const empresa=transporte.replaceAll('Shellcard Transporte','Shellcard Empresa').replace('*1905*','KBKF30');

test('lee el aviso de Transporte tal como llega',()=>{
 const r=parseEnexAlertEmail({subject:'Alerta por carga de trx',text:transporte});
 assert.equal(r.ok,true);
 assert.deepEqual(r.movement,{portal:'transporte',occurred_local:'2026-12-23 15:56:00',vehicle:'*1905*',kind:'Carga',
  liters_milli:70016,amount_signed:-104114,station:'Ruta 5 Sur, km 614,4',station_commune:'Victoria'});
 assert.deepEqual(r.extra,{driver_rut:'11111111-1',product:'Petroleo Diesel G-B',odometer:1917});
 assert.equal('document' in r.movement,false);
});
test('distingue Empresa y acepta reenvíos y HTML',()=>{
 const r=parseEnexAlertEmail({subject:'RV: Alerta por carga de trx',text:`De: Portal\nEnviado: hoy\n\n${empresa}`});
 assert.equal(r.movement.portal,'empresa');assert.equal(r.movement.vehicle,'KBKF30');
 const html=`<table><tr><td>${transporte.replaceAll('\n','<br>').replace('odómetro','od&oacute;metro')}</td></tr></table>`;
 assert.equal(parseEnexAlertEmail({subject:'Alerta por carga de trx',html}).movement.liters_milli,70016);
 assert.match(htmlToText('<p>a&nbsp;b</p>'),/a b/);
});
test('los litros se interpretan sólo si son verosímiles para el monto',()=>{
 assert.equal(alertLitersMilli('70.016',104114),70016);
 assert.equal(alertLitersMilli('70,016',104114),70016);
 assert.equal(alertLitersMilli('203',297801),203000);
 assert.equal(alertLitersMilli('1.250',1900000),1250000); // miles: 1.250 L
 assert.equal(alertLitersMilli('70.016',5),null);
 assert.equal(alertLitersMilli('abc',1000),null);
});
test('rechaza con motivo en vez de adivinar',()=>{
 const bad=(text,subject='Alerta por carga de trx')=>parseEnexAlertEmail({subject,text});
 assert.equal(bad('').ok,false);
 assert.equal(bad('Hola, adjunto factura','Factura').reason,'No es un aviso de carga');
 assert.match(bad(transporte.replaceAll('Shellcard Transporte','Shellcard')).reason,/Transporte o de Empresa/);
 assert.match(bad(transporte.replace('Shellcard Transporte.','Shellcard Empresa.')).reason,/Transporte o de Empresa/);
 assert.match(bad(`${transporte}\n${transporte}`).reason,/exactamente una carga/);
 assert.match(bad(transporte.replace('23/12/2026','31/02/2026')).reason,/Fecha/);
 assert.match(bad(transporte.replace('$104.114','$10')).reason,/Litros/);
 assert.match(bad(transporte.replace('por un monto de','total')).reason,/formato esperado/);
});
test('sólo la dirección reservada y remitentes autorizados activan la entrada',()=>{
 const cfg={alertMailbox:'combustibles-x1@obraxis.cl',allowedSenders:'imunozp@eminsg.cl, avisos@enex.example'};
 assert.deepEqual(enexAlertRoute({...cfg,to:['Combustibles <combustibles-x1@obraxis.cl>'],from:'IMUNOZP@eminsg.cl'}),{isAlert:true,authorized:true});
 assert.deepEqual(enexAlertRoute({...cfg,to:['combustibles-x1@obraxis.cl'],from:'otro@externo.cl'}),{isAlert:true,authorized:false});
 assert.deepEqual(enexAlertRoute({...cfg,to:['contacto@obraxis.cl'],from:'imunozp@eminsg.cl'}),{isAlert:false});
 assert.deepEqual(enexAlertRoute({to:['combustibles-x1@obraxis.cl'],from:'imunozp@eminsg.cl'}),{isAlert:false});
});
test('la pantalla de combustibles tolera movimientos sin guía, pero no los importa así',()=>{
 const stored={empresa:'EMINSG',portal:'transporte',document:null,occurred_local:'2026-12-23 15:56:00',vehicle:'*1905*',kind:'Carga',liters_milli:70016,amount_signed:-104114};
 assert.equal(summarize([stored]).count,1);
 const incoming={...stored,document:'44082445',occurred_local:'2026-12-23 15:56:12'};delete incoming.empresa;
 assert.equal(planImport('EMINSG',[incoming],[stored]).added.length,1);
 assert.throws(()=>validateMovement({...incoming,document:null}),/Identificador/);
});
