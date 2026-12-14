import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleFromSearch, moduleUrl, moduleState, nextModuleEntry, nextNavEntry, readNavValue} from '../src/utils/moduleHistory.js';
import {ENEX_PENDING_PATH} from '../src/utils/enexNavigation.js';

test('reads the module from the URL and rejects anything that is not a module id', () => {
  assert.equal(moduleFromSearch('?modulo=obras'), 'obras');
  assert.equal(moduleFromSearch('?modulo=formularios_capacitaciones'), 'formularios_capacitaciones');
  assert.equal(moduleFromSearch(''), 'dashboard');
  assert.equal(moduleFromSearch('?modulo=https://example.invalid'), 'dashboard');
  assert.equal(moduleFromSearch('?modulo=../admin'), 'dashboard');
});

test('builds URLs compatible with the existing fuel link', () => {
  assert.equal(moduleUrl('dashboard'), '/dashboard');
  assert.equal(moduleUrl('combustibles'), ENEX_PENDING_PATH);
  assert.equal(moduleUrl('obras'), '/dashboard?modulo=obras');
});

test('only pushes a history entry when the module actually changes inside the dashboard', () => {
  assert.equal(nextModuleEntry('obras', {pathname: '/dashboard', search: ''}), '/dashboard?modulo=obras');
  assert.equal(nextModuleEntry('obras', {pathname: '/dashboard', search: '?modulo=obras'}), null);
  assert.equal(nextModuleEntry('dashboard', {pathname: '/dashboard/', search: '?modulo=rrhh'}), '/dashboard');
  assert.equal(nextModuleEntry('dashboard', {pathname: '/dashboard', search: ''}), null);
  assert.equal(nextModuleEntry('obras', {pathname: '/login', search: ''}), null);
});

test('submodule entries keep the module, merge previous values and skip no-op changes', () => {
  const first = nextNavEntry({state: moduleState('obras'), module: 'obras', key: 'obra', value: 12});
  assert.deepEqual(first, {url: '/dashboard?modulo=obras&obra=12', state: {obraxis: {modulo: 'obras', nav: {obra: '12'}}}});
  const second = nextNavEntry({state: first.state, module: 'obras', key: 'seccion', value: 'avance'});
  assert.equal(second.url, '/dashboard?modulo=obras&obra=12&seccion=avance');
  assert.equal(nextNavEntry({state: second.state, module: 'obras', key: 'seccion', value: 'avance'}), null);
  const back = nextNavEntry({state: second.state, module: 'obras', key: 'obra', value: null});
  assert.equal(back.url, '/dashboard?modulo=obras&seccion=avance');
  // Otro módulo no hereda los valores del anterior.
  assert.equal(nextNavEntry({state: second.state, module: 'rrhh', key: 'seccion', value: 'remuneraciones'}).url, '/dashboard?modulo=rrhh&seccion=remuneraciones');
  assert.equal(nextNavEntry({state: null, module: 'obras', key: 'seccion', value: '<script>'}), null);
});

test('sections come from the history entry; only opted-in keys are read from a pasted link', () => {
  const state = {obraxis: {modulo: 'maquinaria', nav: {seccion: 'uso'}}};
  assert.equal(readNavValue({state, search: '?modulo=maquinaria&seccion=uso', module: 'maquinaria', key: 'seccion'}), 'uso');
  assert.equal(readNavValue({state, search: '', module: 'prevencion', key: 'seccion'}), null);
  assert.equal(readNavValue({state: null, search: '?modulo=maquinaria&seccion=uso', module: 'maquinaria', key: 'seccion'}), null);
  assert.equal(readNavValue({state: null, search: '?modulo=obras&obra=12', module: 'obras', key: 'obra', fromUrl: true}), '12');
  assert.equal(readNavValue({state: null, search: '?modulo=rrhh&obra=12', module: 'obras', key: 'obra', fromUrl: true}), null);
  assert.equal(readNavValue({state: null, search: '?modulo=obras&obra=a%20b', module: 'obras', key: 'obra', fromUrl: true}), null);
});
