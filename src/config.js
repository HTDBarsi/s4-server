import path from 'node:path';
const e = process.env;
const integer = (key, fallback) => Number.isInteger(Number(e[key])) ? Number(e[key]) : fallback;
const boolean = (key, fallback = false) => e[key] === undefined ? fallback : /^(1|true|yes)$/i.test(e[key]);
export function loadConfig() { const root = process.cwd(); return {
  host: e.HOST || '127.0.0.1', authPort: integer('AUTH_PORT', 28002), lobbyPort: integer('LOBBY_PORT', 28003), gamePort: integer('GAME_PORT', 28003), relayPort: integer('RELAY_PORT', 28005), relayUdpPort: integer('RELAY_UDP_PORT', 28005),
  dbPath: path.resolve(root, e.DB_PATH || './data/s4league.sqlite'), clientVersion: e.CLIENT_VERSION || '1139', region: e.REGION || 'eu', language: e.LANGUAGE || 'eng',
  adminUsername: e.ADMIN_USERNAME || 'admin', adminPassword: e.ADMIN_PASSWORD || 'admin', packetDebug: boolean('PACKET_DEBUG')
}; }
