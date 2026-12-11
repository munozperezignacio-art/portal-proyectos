import {LONCO_TRELLO_PILOT} from '../_shared/trelloSync.mjs';
import {curveSvg} from './curveSvg.mjs';

export async function syncCurveCover({snapshot,key,token,target=LONCO_TRELLO_PILOT,dryRun=true,render,fetchImpl=fetch}){
  if(snapshot.company!==target.company||snapshot.workId!==target.workId)throw new Error('Obra no autorizada para la portada.');
  if(!key||!token||!/^[a-zA-Z0-9_-]+$/.test(key)||!/^[a-zA-Z0-9_-]+$/.test(token))throw new Error('Credenciales de Trello inválidas.');
  const svg=curveSvg(snapshot);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(svg))),b=>b.toString(16).padStart(2,'0')).join('');
  const name=`obraxis-curva-s-${target.workId}-${digest}.png`;
  const request=async(path,method='GET',body)=>{
    const multipart=body instanceof FormData;
    let response;
    try{response=await fetchImpl(`https://api.trello.com/1/${path}`,{method,redirect:'error',signal:AbortSignal.timeout(20000),
      headers:{Authorization:`OAuth oauth_consumer_key="${key}", oauth_token="${token}"`,...(!multipart?{'Content-Type':'application/json'}:{})},
      ...(body===undefined?{}:{body:multipart?body:JSON.stringify(body)})});}
    catch{throw new Error('No se pudo contactar a Trello para actualizar la portada.');}
    if(!response.ok)throw new Error(`Portada Trello: respuesta ${response.status}.`);
    return response.status===204?null:response.json();
  };
  const card=await request(`cards/${target.cardId}?fields=idBoard,closed,idAttachmentCover`);
  if(card.idBoard!==target.boardId||card.closed)throw new Error('Tarjeta fuera del tablero de prueba o archivada.');
  const attachments=await request(`cards/${target.cardId}/attachments`);
  let current=attachments.find(a=>a.name===name&&a.isUpload&&a.mimeType==='image/png');
  if(dryRun)return {dryRun:true,uploadNeeded:!current,coverNeedsUpdate:!current||card.idAttachmentCover!==current.id};
  let uploaded=false;
  if(!current){
    const png=await render(svg);
    const form=new FormData();form.set('name',name);form.set('mimeType','image/png');form.set('setCover','false');
    form.set('file',new Blob([png],{type:'image/png'}),name);
    current=await request(`cards/${target.cardId}/attachments`,'POST',form);uploaded=true;
  }
  if(!/^[a-f0-9]{24}$/.test(current?.id||''))throw new Error('Trello no confirmó el adjunto de la curva.');
  if(card.idAttachmentCover!==current.id)await request(`cards/${target.cardId}`,'PUT',{idAttachmentCover:current.id});
  const verified=await request(`cards/${target.cardId}?fields=idAttachmentCover`);
  if(verified.idAttachmentCover!==current.id)throw new Error('No se pudo verificar la portada.');
  // Keep the most recent prior generated cover as a fallback. Never remove user uploads.
  const obsolete=attachments.filter(a=>a.id!==current.id&&a.isUpload&&new RegExp(`^obraxis-curva-s-${target.workId}-[a-f0-9]{64}\\.png$`).test(a.name))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(1);
  const cleanupErrors=[];
  for(const old of obsolete){try{await request(`cards/${target.cardId}/attachments/${old.id}`,'DELETE');}catch{cleanupErrors.push(old.id);}}
  return {verified:true,uploaded,attachmentId:current.id,url:current.url,cleanupErrors};
}
