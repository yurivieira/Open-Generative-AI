import test from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedLocalOrigin } from '../lib/localRequestOrigin.mjs';

const request = (headers) => ({ url: 'http://localhost:3000/api/local', headers: new Headers(headers) });
test('accepts the browser origin on a Docker published port', () => {
  assert.equal(isAllowedLocalOrigin(request({ host: '127.0.0.1:3001', origin: 'http://127.0.0.1:3001', 'sec-fetch-site': 'same-origin' })), true);
  assert.equal(isAllowedLocalOrigin(request({ host: 'localhost:3001', origin: 'http://localhost:3001' })), true);
  assert.equal(isAllowedLocalOrigin(request({ host: 'localhost:3001' })), true);
});
test('rejects cross-origin and malformed browser requests', () => {
  for (const origin of ['http://evil.example', 'http://127.0.0.1:3002', 'https://127.0.0.1:3001', 'null']) {
    assert.equal(isAllowedLocalOrigin(request({ host: '127.0.0.1:3001', origin })), false);
  }
  assert.equal(isAllowedLocalOrigin(request({ host: '127.0.0.1:3001', origin: 'http://127.0.0.1:3001', 'sec-fetch-site': 'cross-site' })), false);
  assert.equal(isAllowedLocalOrigin(request({ host: 'evil.example@127.0.0.1:3001', origin: 'http://127.0.0.1:3001' })), false);
});
