import {LONCO_TRELLO_PILOT} from '../_shared/trelloSync.mjs';
export function cardShortLink(input){
 let url;try{url=new URL(String(input).trim());}catch{throw new Error('Pega un enlace válido de tarjeta de Trello.');}
 const match=url.pathname.match(/^\/c\/([A-Za-z0-9]{8})(?:\/[^/]*)?\/?$/);
 if(url.protocol!=='https:'||url.hostname!=='trello.com'||url.port||url.username||url.password||!match)throw new Error('Usa un enlace https://trello.com/c/… de una tarjeta.');
 return match[1];
}
export function linkTarget(link){return {...LONCO_TRELLO_PILOT,company:link.empresa,workId:link.obra_id,boardId:link.tablero_id,cardId:link.tarjeta_id,url:link.tarjeta_url};}
export async function validateCardLink(input,key,token){
 const short=cardShortLink(input);
 if(!key||!token||!/^[\w-]+$/.test(key)||!/^[\w-]+$/.test(token))throw new Error('Falta configurar la conexión de Trello.');
 const response=await fetch(`https://api.trello.com/1/cards/${short}?fields=id,idBoard,closed,shortUrl`,{headers:{Authorization:`OAuth oauth_consumer_key="${key}", oauth_token="${token}"`},redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw new Error('No se pudo acceder a esa tarjeta con la cuenta de Trello conectada.');
 const card=await response.json();
 if(card.idBoard!==LONCO_TRELLO_PILOT.boardId)throw new Error('La tarjeta debe pertenecer al TABLERO PRUEBA.');
 if(card.closed)throw new Error('La tarjeta está archivada.');
 return {tarjeta_id:card.id,tarjeta_url:`https://trello.com/c/${short}`,tablero_id:card.idBoard};
}
