import {Resvg,initWasm} from 'npm:@resvg/resvg-wasm@2.6.2';
let assets;
async function bytes(url){const response=await fetch(url,{signal:AbortSignal.timeout(20000)});if(!response.ok)throw new Error('No se pudo cargar el renderizador de la curva S.');return new Uint8Array(await response.arrayBuffer());}
export async function renderCurve(svg){
  // Only public rendering assets are fetched. Work data stays in this function.
  assets??=Promise.all([
    bytes('https://unpkg.com/@resvg/resvg-wasm@2.6.2/index_bg.wasm').then(data=>initWasm(data)),
    bytes('https://raw.githubusercontent.com/google/fonts/main/ofl/notosans/NotoSans%5Bwdth,wght%5D.ttf'),
  ]);
  const [,font]=await assets;
  const renderer=new Resvg(svg,{font:{fontBuffers:[font],defaultFontFamily:'Noto Sans',loadSystemFonts:false}});
  const rendered=renderer.render();
  try{return rendered.asPng();}finally{rendered.free();renderer.free();}
}
