import test from 'node:test';
import assert from 'node:assert/strict';
import {machineryPermission as allowed} from './machineryPermissions.js';
import {PERMISSIONS_CATALOG,mergePermissions} from './permissionsCatalog.js';
const user={empresa:'TEST',rol:'Maquinarias',rol_base:'Personalizado'};
const sections=PERMISSIONS_CATALOG.find(m=>m.id==='maquinaria').menus;
const denied=Object.fromEntries(sections.flatMap(s=>s.actions.map(a=>[`maquinaria.${s.id}.${a}`,false])));
for(const section of sections)for(const action of section.actions){
 test(`${section.id}.${action}: isolated grant, explicit denial, loading and preview`,()=>{
  const key=`maquinaria.${section.id}.${action}`,permissions={...denied,[key]:true};
  assert.equal(allowed(user,permissions,section.id,action),true);
  for(const other of sections)if(other.id!==section.id&&other.actions.includes(action))assert.equal(allowed(user,permissions,other.id,action),false);
  assert.equal(allowed(user,mergePermissions(permissions,{[key]:false}),section.id,action),false);
  assert.equal(allowed(user,permissions,section.id,action,true),false);
  assert.equal(allowed({...user,_rolePreview:true},permissions,section.id,action),['ver','descargar'].includes(action));
 });
}
