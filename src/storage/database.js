import fs from 'node:fs'; import path from 'node:path'; import Database from 'better-sqlite3'; import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
export const migrations = [
`CREATE TABLE IF NOT EXISTS accounts(id INTEGER PRIMARY KEY,username TEXT NOT NULL UNIQUE COLLATE NOCASE,password_hash TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'player',banned_until TEXT,created_at TEXT NOT NULL);`,
`CREATE TABLE IF NOT EXISTS profiles(account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,nickname TEXT NOT NULL UNIQUE COLLATE NOCASE,level INTEGER NOT NULL DEFAULT 1,experience INTEGER NOT NULL DEFAULT 0,pen INTEGER NOT NULL DEFAULT 0,ap INTEGER NOT NULL DEFAULT 0,gold INTEGER NOT NULL DEFAULT 0,region TEXT NOT NULL,language TEXT NOT NULL,created_at TEXT NOT NULL);`,
`CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,expires_at TEXT NOT NULL,created_at TEXT NOT NULL);`,
`CREATE TABLE IF NOT EXISTS inventory(id INTEGER PRIMARY KEY,account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,item_code TEXT NOT NULL,quantity INTEGER NOT NULL DEFAULT 1,equipped INTEGER NOT NULL DEFAULT 0,expires_at TEXT);`,
`CREATE TABLE IF NOT EXISTS friends(account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,friend_account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,status TEXT NOT NULL DEFAULT 'pending',PRIMARY KEY(account_id,friend_account_id));`,
`CREATE TABLE IF NOT EXISTS matches(id INTEGER PRIMARY KEY,mode TEXT NOT NULL,map TEXT NOT NULL,state TEXT NOT NULL,started_at TEXT,ended_at TEXT);`,
`CREATE TABLE IF NOT EXISTS match_players(match_id INTEGER NOT NULL REFERENCES matches(id),account_id INTEGER NOT NULL REFERENCES accounts(id),team INTEGER NOT NULL,kills INTEGER NOT NULL DEFAULT 0,deaths INTEGER NOT NULL DEFAULT 0,reward INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(match_id,account_id));`,
`CREATE TABLE IF NOT EXISTS characters(id INTEGER PRIMARY KEY,account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,slot INTEGER NOT NULL,style INTEGER NOT NULL,UNIQUE(account_id,slot));`,
`CREATE TABLE IF NOT EXISTS audit_log(id INTEGER PRIMARY KEY,account_id INTEGER,action TEXT NOT NULL,details TEXT,created_at TEXT NOT NULL);`
];
export function hashPassword(password) { const salt = randomBytes(16); return `scrypt$${salt.toString('hex')}$${scryptSync(password,salt,64).toString('hex')}`; }
export function verifyPassword(password, stored) { try { const [,salt,hash] = stored.split('$'); const actual=scryptSync(password,Buffer.from(salt,'hex'),64); return timingSafeEqual(actual,Buffer.from(hash,'hex')); } catch { return false; } }
export function openDatabase(config) {
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
  const db = new Database(config.dbPath);
  db.pragma('foreign_keys=ON');
  db.pragma('journal_mode=WAL');
  for (const sql of migrations) db.exec(sql);

  const now = new Date().toISOString();
  const seed = db.transaction(() => {
    const admin = db.prepare('SELECT id FROM accounts WHERE username=?').get(config.adminUsername);
    if (!admin) {
      const result = db.prepare('INSERT INTO accounts(username,password_hash,role,created_at) VALUES(?,?,?,?)')
        .run(config.adminUsername, hashPassword(config.adminPassword), 'admin', now);
      db.prepare('INSERT INTO profiles(account_id,nickname,region,language,created_at) VALUES(?,?,?,?,?)')
        .run(result.lastInsertRowid, config.adminUsername, config.region, config.language, now);
    }

    const testUser = db.prepare('SELECT id FROM accounts WHERE username=?').get('test');
    if (!testUser) {
      const result = db.prepare('INSERT INTO accounts(username,password_hash,role,created_at) VALUES(?,?,?,?)')
        .run('test', hashPassword('test'), 'player', now);
      db.prepare('INSERT INTO profiles(account_id,nickname,region,language,created_at) VALUES(?,?,?,?,?)')
        .run(result.lastInsertRowid, 'test', config.region, config.language, now);
    }
  });
  seed();
  return db;
}
