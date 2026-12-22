const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
(async()=>{
 const {signatureCss}=await import('../src/lib/signaturePad.mjs');
 const field=read('src/components/SignatureField.tsx');
 // Sin esta propiedad, la pantalla se desplaza en Android y corta el trazo.
 assert.match(field,/<SignatureCanvas[^\n]* nestedScrollEnabled /);
 assert.match(field,/onEnd=\{\(\)=>pad\.current\?\.readSignature\(\)\}/);
 assert.match(field,/onClear=\{\(\)=>emit\(''\)\}/);
 // Los botones de la librería deben caber dentro del cuadro.
 assert.match(signatureCss,/\.m-signature-pad\{display:flex;flex-direction:column/);
 assert.match(signatureCss,/\.m-signature-pad--body\{flex:1 1 auto;height:auto/);
 assert.doesNotMatch(read('src/app/formulario/[id].tsx'),/react-native-signature-canvas/);
 console.log('Passed signature capture inside scrolling forms.');
})().catch(e=>{console.error(e);process.exitCode=1});
