import {createServer} from 'vite';
import react from '@vitejs/plugin-react';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
const root=path.resolve('../mobile').replaceAll('\\','/');
const mocks={
 '@/theme/ThemeProvider':`import {lightColors} from '/src/lib/theme.ts';export const useTheme=()=>({colors:lightColors});export const useThemedStyles=fn=>fn(lightColors);`,
 '@/auth/AuthProvider':`export const useAuth=()=>({profile:window.profile});`,
 '@/lib/formService':`export const canReadForms=p=>p.allowed!==false;export const canFillForms=p=>p.allowed!==false;export const formsFor=()=>window.store;export const online=async()=>!window.offline;export const downloadForms=async()=>{if(!window.offline)await window.store.catalog(window.catalog);return window.store.read()};`,
 '@/lib/offlineQueue':`export const invokeResilient=()=>{throw Error('Legacy queue must not be used')};`,
 '@/lib/supabase':`export const supabase={};`,
 'expo-router':`import {useEffect} from 'react';export const useFocusEffect=fn=>useEffect(fn,[fn]);export const useLocalSearchParams=()=>window.params||{};export const router={push:p=>window.navigation=p,back:()=>{window.back=true}};`,
 'expo-image-picker':`export const requestCameraPermissionsAsync=async()=>({granted:true});export const requestMediaLibraryPermissionsAsync=requestCameraPermissionsAsync;export const launchCameraAsync=async()=>({canceled:false,assets:[{mimeType:'image/png',base64:'iVBORw0KGgo='}]});export const launchImageLibraryAsync=launchCameraAsync;`,
 'react-native-signature-canvas':`import React from 'react';export default function Signature({onOK}){return React.createElement('button',{onClick:()=>onOK('data:image/png;base64,iVBORw0KGgo=')},'Firmar prueba');}`,
 '@expo/vector-icons':`export const Ionicons=()=>null;`,
 'react-native-safe-area-context':`export {View as SafeAreaView} from 'react-native';`,
};
const server=await createServer({configFile:false,root,optimizeDeps:{include:['react','react-dom/client','react-native-web','react-native'],exclude:Object.keys(mocks)},plugins:[{name:'adapters',enforce:'pre',resolveId:id=>id.startsWith('\0mock:')?id:Object.hasOwn(mocks,id)?'\0mock:'+id:null,load:id=>id.startsWith('\0mock:')?mocks[id.slice(6)]:null},react()],resolve:{alias:[...Object.keys(mocks).map(find=>({find,replacement:'\0mock:'+find})),{find:/^react-native$/,replacement:root+'/node_modules/react-native-web/dist/index.js'},{find:'@',replacement:root+'/src'}],dedupe:['react','react-dom']},server:{host:'127.0.0.1',port:0,fs:{allow:[path.resolve('..')]}}});
await server.listen();const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:390,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const html=await server.transformIndexHtml('/','<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div></body></html>');
 await page.route(server.resolvedUrls.local[0],r=>r.fulfill({contentType:'text/html',body:html}));await page.goto(server.resolvedUrls.local[0]);
 await page.evaluate(async()=>{
  const R=await import('/node_modules/.vite/deps/react.js'),D=await import('/node_modules/.vite/deps/react-dom_client.js');window.React=R.default||R;window.mount=(D.default||D).createRoot(document.getElementById('root'));
  const {createFormStore}=await import('/src/lib/offlineForms.mjs');window.makeStore=()=>createFormStore({storage:{getItem:async k=>localStorage.getItem(k),setItem:async(k,v)=>localStorage.setItem(k,v)},scope:'test:user',uuid:()=>crypto.randomUUID(),send:async r=>{if(window.offline)throw Error('Sin conexión');window.sentIds.add(r.id);return{id:1}}});window.store=window.makeStore();window.sentIds=new Set();
  window.profile={id:1,empresa:'TEST',usuario:'Tester',obras:['Mercado Talcahuano'],allowed:true};window.catalog=[{form:{id:1,titulo:'Inspección operacional',categoria:'maquinaria',revision:1,campos:[{id:'obs',label:'Observaciones',type:'textarea',required:true},{id:'foto',label:'Fotografía',type:'photo'},{id:'firma',label:'Firma',type:'signature',required:true}]},centros:[{id:1,obra_id:1,obra_nombre:'Mercado Talcahuano'}],catalogos:{},mobile_snapshot:{}},{form:{id:2,titulo:'Seguridad',categoria:'prevencion',campos:[]},centros:[{id:1,obra_id:1}],mobile_snapshot:{}},{form:{id:3,titulo:'Otra obra',categoria:'maquinaria',campos:[]},centros:[{id:9,obra_id:9}],mobile_snapshot:{}}];
  window.List=(await import('/src/components/OfflineWorkForms.tsx')).OfflineWorkForms;window.Form=(await import('/src/app/registro-offline/[id].tsx')).default;
  window.showList=key=>window.mount.render(window.React.createElement(window.List,{key,profile:window.profile,workId:1,workName:'Mercado Talcahuano'}));window.showList('initial');
 });
 await page.getByText('Inspección operacional',{exact:true}).waitFor();assert.equal(await page.getByText('Otra obra',{exact:true}).count(),0);assert.equal(await page.getByText('Seguridad',{exact:true}).count(),1);
 await page.screenshot({path:'C:/Users/ignac/AppData/Local/Temp/obraxis-offline-forms-list.png'});
 await page.getByRole('button',{name:'Completar formulario',exact:true}).first().click();
 await page.waitForFunction(()=>window.navigation?.params?.id);
 await page.evaluate(()=>{window.offline=true;window.params=window.navigation.params;window.mount.render(window.React.createElement(window.Form,{key:'fill'}));});
 await page.getByPlaceholder('Escribe aquí…').fill('Equipo revisado sin conexión');
 await page.getByRole('button',{name:'Tomar fotografía'}).click();await page.getByRole('button',{name:'Firmar prueba'}).click();
 await page.getByText('Borrador guardado en este teléfono',{exact:true}).waitFor();
 await page.evaluate(async()=>{await window.store.read();window.store=window.makeStore();window.mount.render(window.React.createElement(window.Form,{key:'restart'}));});
 assert.equal(await page.getByPlaceholder('Escribe aquí…').inputValue(),'Equipo revisado sin conexión');
 await page.screenshot({path:'C:/Users/ignac/AppData/Local/Temp/obraxis-offline-forms-fill.png',fullPage:true});
 await page.getByText('Finalizar',{exact:true}).click();await page.getByText('Pendiente de envío',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.sentIds.size),0);
 await page.evaluate(()=>window.showList('pending'));
 await page.getByText('Pendientes',{exact:true}).click();await page.getByText('Ver registro →',{exact:true}).waitFor();
 await page.screenshot({path:'C:/Users/ignac/AppData/Local/Temp/obraxis-offline-forms-pending.png',fullPage:true});
 await page.evaluate(()=>{window.offline=false;window.catalog.push({form:{id:4,titulo:'Formulario nuevo',categoria:'general',campos:[]},centros:[{id:1,obra_id:1}],mobile_snapshot:{}});});
 await page.getByRole('button',{name:'Actualizar ahora'}).click();await page.getByText('Enviados',{exact:true}).click();await page.getByText('Enviado',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>window.sentIds.size),1);await page.getByText('Formularios',{exact:true}).click();await page.getByText('Formulario nuevo',{exact:true}).waitFor();
 assert.deepEqual(errors,[]);console.log('PASS mobile form UI: scope/category, offline filling, camera/signature persistence, restart, finalize, sync, new catalog forms');
}finally{await browser.close();await server.close();}
