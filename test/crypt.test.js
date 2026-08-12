import test from 'node:test';import assert from 'node:assert/strict';import crypto from 'node:crypto';import {ProudCrypt} from '../src/protocol/crypt.js';
test('Proud reliable AES envelope round trips',()=>{const c=new ProudCrypt(crypto.randomBytes(16));const input=Buffer.from('v1139 gameplay');assert.deepEqual(c.decrypt(c.encrypt(input)),input);});
