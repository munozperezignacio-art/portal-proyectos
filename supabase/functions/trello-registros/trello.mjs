import {BOARD,FIELD_NAMES} from './model.mjs';
export function trelloClient(key,token,fetchImpl=fetch){
 if(!key||!token||!/^[-\w]+$/.test(key)||!/^[-\w]+$/.test(token))throw new Error('Falta la autorización de Trello.');
 return async(path,method='GET',body)=>{
  const multipart=body instanceof FormData;
  let response;
  try {response=await fetchImpl(`https://api.trello.com/1/${path}`,{method,redirect:'error',signal:AbortSignal.timeout(12000),headers:{Authorization:`OAuth oauth_consumer_key="${key}", oauth_token="${token}"`,...(!multipart?{'Content-Type':'application/json'}:{})},...(body===undefined?{}:{body:multipart?body:JSON.stringify(body)})});}
  catch{throw new Error('Trello no respondió. Se comprobará el resultado antes de reintentar.');}
  if(!response.ok)throw new Error(`Trello respondió ${response.status}. Revisa acceso, permisos y límites del tablero.`);
  return response.status===204?null:response.json();
 };
}
export async function ensureFields(api){
 const definitions=await api(`boards/${BOARD}/customFields`),result={};
 for(const name of FIELD_NAMES){
  const matches=definitions.filter(f=>f.name===name);
  if(matches.length>1||matches.some(f=>f.type!=='text'))throw new Error(`Revisar campo ${name}: está repetido o tiene otro tipo.`);
  const field=matches[0]||await api('customFields','POST',{idModel:BOARD,modelType:'board',name,type:'text',pos:'bottom',display_cardFront:true});
  result[name]=field.id;
 }
 return result;
}
// replacePdf: el registro cambió después de enviado (por ejemplo, se trasladó a otra obra). Se sube el PDF
// nuevo aunque el nombre coincida y se elimina el anterior, para que la tarjeta no muestre dos versiones.
export async function syncRecord({api,model,listId,cardId,fields,pdf,onCard,obsoleteAttachmentId,replacePdf=false}){
 let card;
 if(cardId)card=await api(`cards/${cardId}?fields=idBoard,idList,closed,desc,shortUrl,name`);
 else {
  // Search even archived cards after an ambiguous POST; never blindly create again.
  const matches=[];let before='';const seen=new Set();
  for(let page=0;page<100;page++){
   const cards=await api(`boards/${BOARD}/cards/all?fields=id,idBoard,idList,closed,desc,shortUrl,name&limit=1000${before?`&before=${before}`:''}`);
   for(const item of cards){
    if(seen.has(item.id))throw new Error('Trello repitió una página; se detuvo la creación para evitar duplicados.');
    seen.add(item.id);if(item.desc?.split('\n').includes(model.marker))matches.push(item);
   }
   if(cards.length<1000)break;
   if(page===99)throw new Error('No se pudo completar la comprobación de tarjetas anteriores.');
   before=cards.map(c=>c.id).sort()[0];
  }
  if(matches.length>1)throw new Error('Hay más de una tarjeta para este registro.');
  card=matches[0]||await api('cards','POST',{idList:listId,name:model.title,desc:model.description,pos:'top'});
 }
 if(card.idBoard!==BOARD||card.closed)throw new Error('La tarjeta fue movida a otro tablero o archivada; revisar antes de continuar.');
 await onCard(card);
 await api(`cards/${card.id}`,'PUT',{name:model.title,desc:model.description,idList:listId});
 for(const [name,value] of Object.entries(model.values))await api(`cards/${card.id}/customField/${fields[name]}/item`,'PUT',{value:{text:value}});
 const attachments=await api(`cards/${card.id}/attachments`);
 let attachment=replacePdf?null:attachments.find(a=>a.name===model.pdfName&&a.isUpload&&a.mimeType==='application/pdf');
 if(!attachment){
  const form=new FormData();form.set('name',model.pdfName);form.set('file',new Blob([pdf],{type:'application/pdf'}),model.pdfName);form.set('setCover','false');
  attachment=await api(`cards/${card.id}/attachments`,'POST',form);
 }
 const [verified,items,files]=await Promise.all([api(`cards/${card.id}?fields=idBoard,idList,name,desc`),api(`cards/${card.id}/customFieldItems`),api(`cards/${card.id}/attachments`)]);
 if(verified.idBoard!==BOARD||verified.idList!==listId||verified.name!==model.title||verified.desc!==model.description||Object.entries(model.values).some(([name,value])=>!items.some(i=>i.idCustomField===fields[name]&&i.value?.text===value))||!files.some(a=>a.id===attachment.id&&a.name===model.pdfName&&a.bytes===pdf.length))throw new Error('La verificación de la tarjeta o del PDF no coincide.');
 const stale=attachments.filter(a=>a.id!==attachment.id&&a.isUpload&&a.mimeType==='application/pdf'&&(a.id===obsoleteAttachmentId||(replacePdf&&a.name===model.pdfName)));
 for(const previous of stale)await api(`cards/${card.id}/attachments/${previous.id}`,'DELETE');
 return {cardId:card.id,url:card.shortUrl,attachmentId:attachment.id};
}
