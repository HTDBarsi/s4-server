import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDatabase, verifyPassword } from '../src/storage/database.js';

function config(dbPath) {
  return {
    dbPath,
    adminUsername: 'admin',
    adminPassword: 'admin',
    region: 'eu',
    language: 'eng'
  };
}

test('database seeds test/test idempotently', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 's4-auth-'));
  const dbPath = path.join(directory, 'auth.sqlite');
  const first = openDatabase(config(dbPath));
  const account = first.prepare('SELECT * FROM accounts WHERE username=?').get('test');
  const profile = first.prepare('SELECT * FROM profiles WHERE account_id=?').get(account.id);
  assert.equal(account.role, 'player');
  assert.equal(verifyPassword('test', account.password_hash), true);
  assert.equal(profile.nickname, 'test');
  first.close();

  const second = openDatabase(config(dbPath));
  assert.equal(second.prepare('SELECT COUNT(*) AS count FROM accounts WHERE username=?').get('test').count, 1);
  assert.equal(second.prepare('SELECT COUNT(*) AS count FROM profiles WHERE nickname=?').get('test').count, 1);
  second.close();
  fs.rmSync(directory, { recursive: true, force: true });
});
