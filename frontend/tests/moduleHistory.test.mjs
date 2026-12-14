import test from 'node:test';
import assert from 'node:assert/strict';
import {moduleFromSearch, moduleUrl, nextModuleEntry} from '../src/utils/moduleHistory.js';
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
