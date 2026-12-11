import test from 'node:test';
import assert from 'node:assert/strict';
import {cardShortLink,linkTarget} from '../supabase/functions/sincronizar-trello/links.mjs';
import {buildTrelloValues,LONCO_TRELLO_PILOT} from '../supabase/functions/_shared/trelloSync.mjs';
test('accepts short or titled card URLs and extracts only the fixed identifier',()=>{
 for(const url of ['https://trello.com/c/uMscWAOp',' https://trello.com/c/uMscWAOp/1-obra?foo=bar '])assert.equal(cardShortLink(url),'uMscWAOp');
});
test('rejects board URLs, other hosts, credentials and arbitrary paths',()=>{
 for(const url of ['https://trello.com/b/uMscWAOp','https://trello.com.evil.test/c/uMscWAOp','http://trello.com/c/uMscWAOp','https://user:pass@trello.com/c/uMscWAOp','https://trello.com:8443/c/uMscWAOp','javascript:alert(1)','https://trello.com/c/../members','https://trello.com/c/uMscWAOp/a/b'])assert.throws(()=>cardShortLink(url));
});
test('destination follows saved work and card while retaining test board field definitions',()=>{
 const target=linkTarget({empresa:'EMINSG',obra_id:40,tarjeta_id:'111111111111111111111111',tarjeta_url:'https://trello.com/c/abcdefgh',tablero_id:LONCO_TRELLO_PILOT.boardId});
 const snapshot={company:'EMINSG',workId:40,scope:'GLOBAL',currency:'CLP',taxIncluded:false,cpi:null,spi:1,netBudgetClp:100,progressPercent:50};
 assert.equal(buildTrelloValues(snapshot,target).length,4);assert.throws(()=>buildTrelloValues({...snapshot,workId:32},target));
 assert.equal(target.cardId,'111111111111111111111111');
});
