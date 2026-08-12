import net from 'node:net';
import dgram from 'node:dgram';
import { loadConfig } from './config.js';
import { createLogger } from './logger.js';
import { openDatabase } from './storage/database.js';
import { AuthService } from './services/auth.js';
import { RoomService } from './services/rooms.js';
import { GameService } from './services/game.js';
import { Connection } from './protocol/codec.js';
import { connectionHint, connectSuccess, decryptSessionKey, parseRequestData, PROUD_NET_VERSION, GAME_VERSION, RELAY_VERSION } from './protocol/handshake.js';
import { authAck, readAuthRequest, serverList } from './protocol/auth.js';
import { gameLoginAck, readGameLogin } from './protocol/game.js';
import { accountInfo, characterSlot } from './protocol/account.js';
import { createAck, readCreate, selectAck } from './protocol/characters.js';
import { emptyInventory } from './protocol/inventory.js';
import { channelList } from './protocol/channels.js';
import { readMakeRoom, roomDto, roomList } from './protocol/rooms.js';
import { readRoomEnter, roomEnterAck } from './protocol/match.js';
import { arcade, readStageInfo, readStageReady, readStageSelect } from './protocol/arcade.js';
import { enterPlayer, leavePlayer, readRelayLogin, relayLoginResult, relayPlayer } from './protocol/players.js';
import { RelayHub } from './services/relay.js';
import { ProudCrypt, readScalar } from './protocol/crypt.js';
import { encodeUdpFrame, decodeUdpFrame } from './protocol/udp.js';

const config = loadConfig();
const log = createLogger();
const db = openDatabase(config);
const auth = new AuthService(db, config);
const rooms = new RoomService();
const games = new GameService(db);
const relayHub = new RelayHub();
const udpSessions = new Map();
function serviceVersion(service) { return service === 'game' ? GAME_VERSION : service === 'relay' ? RELAY_VERSION : undefined; }

function serve(port, service) {
  const server = net.createServer(socket => {
    socket.setNoDelay(true);
    log.info('connection', { service, address: socket.remoteAddress, port: socket.remotePort });
    const connection = new Connection(socket);
    let session;
    let phase = 'connection_hint';
    const startedAt = process.hrtime.bigint();
    connection.send(4, connectionHint(), true);
    connection.on('frame', frame => {
      const { opcode, payload, core, raw } = frame;
      if (config.packetDebug || service === 'relay') log.info('packet', { service, opcode, core, encrypted: Boolean(connection.crypt), bytes: raw.length, hex: raw.toString('hex') });
      if (core) {
        try {
          // Core RMI is a transparent wrapper around a uint16 user opcode.
          // The stock client uses it for its auth request (opcode 5002), so
          // treating it as an unknown core packet leaves the client waiting
          // forever while it continues sending keepalives.
          if (opcode === 1) {
            if (payload.length < 2) throw Error('rmi_opcode_missing');
            const userOpcode = payload.readUInt16LE(0);
            connection.emit('frame', { opcode: userOpcode, payload: payload.subarray(2), core: false, raw: payload });
            return;
          }
          // UnreliablePing: echo its client timestamp and report monotonic
          // server uptime exactly like the reference CoreHandler.
          if (opcode === 26) {
            if (payload.length < 16) throw Error('unreliable_ping_malformed');
            const pong = Buffer.alloc(16);
            pong.writeDoubleLE(payload.readDoubleLE(0), 0);
            pong.writeDoubleLE(Number(process.hrtime.bigint() - startedAt) / 1e9, 8);
            connection.send(28, pong, true);
            return;
          }
          // SpeedHackDetectorPing has no response in the reference server.
          if (opcode === 27) return;
          if (service === 'relay' && session && (opcode === 20 || opcode === 21)) { relayHub.broadcast(session.roomId,session.accountId,payload,opcode===20?23:24); return; }
          if (opcode === 12) {
            phase = 'hole_punch';
            if (payload.length < 16) throw Error('holepunch_guid_missing');
            session = { ...(session || {}), magic: payload.subarray(0, 16).toString('hex') };
            connection.send(13, Buffer.concat([payload.subarray(0, 16), Buffer.alloc(6)]), true);
            return;
          }
          if (opcode === 5) {
            phase = 'session_key';
            const state = { p: 0 }; const width = payload[state.p++]; let length;
            if (width === 1) length = payload[state.p++]; else if (width === 2) { length = payload.readUInt16LE(state.p); state.p += 2; } else if (width === 4) { length = payload.readUInt32LE(state.p); state.p += 4; } else throw Error('invalid_session_key_struct');
            const key = decryptSessionKey(payload.subarray(state.p, state.p + length));
            session={...(session||{}),crypt:new ProudCrypt(key)}; connection.crypt=session.crypt; connection.send(6, Buffer.alloc(0), true);return;
          }
          if (opcode === 7) { phase = 'connect_request'; const request = parseRequestData(payload); if (request.netVersion !== PROUD_NET_VERSION) connection.send(8, Buffer.alloc(0), true); else { connection.send(10, connectSuccess(1, port, serviceVersion(service)), true); phase = 'user_login'; } return; }
        } catch (error) { log.warn('handshake_error', { service, phase, opcode, error: error.message, stack: error.stack }); }
        return;
      }
      if (service === 'auth' && opcode === 5002) {
        phase = 'auth_login';
        try { const request = readAuthRequest(payload); session = auth.login(request.username, request.password); connection.send(5102, authAck({ accountId: session.accountId, sessionId: session.token, result: 0 }), false); log.info('auth_login_success', { username: request.username, accountId: session.accountId }); }
        catch (error) { log.warn('auth_login_failed', { username: safeAuthUsername(payload), error: error.message, stack: error.stack }); connection.send(5102, authAck({ result: 1 }), false); }
        return;
      }
      if (service === 'auth' && opcode === 5003) { phase = 'server_list'; connection.send(5103, serverList(config.gamePort, 28004), false); return; }
      if (service === 'game' && opcode === 50004) {
        try { const request = readGameLogin(payload); const authenticated = auth.session(request.sessionId); const profile = authenticated && Number(authenticated.id) === Number(request.accountId) && authenticated.username === request.username ? authenticated : null; if (!profile) throw Error('invalid_game_login'); session = { accountId: Number(request.accountId), profile, token: request.sessionId }; connection.send(60001, gameLoginAck(request.accountId, 0), false); connection.send(60002, accountInfo(profile), false); connection.send(60005, emptyInventory(), false); connection.send(60047, characterSlot(0), false); }
        catch (error) { log.warn('game_login_failed', { error: error.message }); connection.send(60001, gameLoginAck(0, 5), false); }
        return;
      }
      if (service === 'game' && opcode === 50001) {
        try { if (!session) throw Error('not_authenticated'); const request=readCreate(payload); db.prepare('INSERT INTO characters(account_id,slot,style) VALUES(?,?,?) ON CONFLICT(account_id,slot) DO UPDATE SET style=excluded.style').run(session.accountId,request.slot,request.style); connection.send(60008,createAck(request.slot,request.style),false); } catch(error) { log.warn('character_create_failed',{error:error.message}); }
        return;
      }
      if (service === 'game' && opcode === 50002) { if(session) connection.send(60007,selectAck(payload[0]||0),false); return; }
      if (service === 'game' && opcode === 50033) { if(session) connection.send(60005,emptyInventory(),false); return; }
      if (service === 'game' && opcode === 50017) { if(session){ connection.send(60031,channelList(),false); connection.send(60017,Buffer.from([1,0]),false); } return; }
      if (service === 'game' && opcode === 50018) { return; }
      if (service === 'game' && opcode === 50019) { if(session) connection.send(60034,roomList(rooms.list()),false); return; }
      if (service === 'game' && opcode === 50006) { if(!session)return; const request=readMakeRoom(payload); const room=rooms.create(session.accountId,{name:request.name,password:request.password,matchKey:request.matchKey,timeLimit:request.timeLimit,scoreLimit:request.scoreLimit}); session.roomId=room.id; connection.send(60035,roomDto(room),false); return; }
      if (service === 'game' && opcode === 50020) { if(!session)return; try { const request=readRoomEnter(payload); const room=rooms.join(request.roomId,session.accountId,request.password); session.roomId=room.id; connection.send(60019,roomEnterAck(room,config.relayPort),false); } catch(error) { log.warn('room_enter_failed',{error:error.message}); } return; }
      if (service === 'game' && opcode === 20008) { if(session?.roomId){const ready=payload.length?payload[0]!==0:true;rooms.ready(session.roomId,session.accountId,ready);connection.send(21018,arcade.readyRound(session.accountId,ready),false);} return; }
      if (service === 'game' && opcode === 20009) { if(session?.roomId){try{rooms.canBegin(session.roomId,session.accountId);const m=games.byRoom(session.roomId)||games.start(rooms.get(session.roomId));games.begin(m.id);connection.send(21019,arcade.beginRound(),false);}catch(error){log.warn('begin_round_rejected',{error:error.message});}} return; }
      if (service === 'game' && opcode === 20029) { const m=session?.roomId&&games.byRoom(session.roomId);if(m)connection.send(21044,arcade.beginRound(),false); return; }
      if (service === 'game' && opcode === 20035) { const m=session?.roomId&&games.byRoom(session.roomId);if(m){const info=readStageReady(payload);games.ready(m.id,session.accountId);connection.send(21050,arcade.stageReady(session.accountId),false);} return; }
      if (service === 'game' && opcode === 20039) { if(session?.roomId) connection.send(21060,arcade.loadingSuccess(session.accountId),false); return; }
      if (service === 'game' && opcode === 20001) { if(session?.roomId) connection.send(21001,enterPlayer(session.accountId,session.profile?.nickname||''),false); return; }
      if (service === 'game' && opcode === 20002) { if(session?.roomId) connection.send(21002,leavePlayer(session.accountId,session.profile?.nickname||''),false); if(session)session.roomId=undefined; return; }
      if (service === 'game' && opcode === 20014) { const m=session?.roomId&&games.byRoom(session.roomId); if(m){const victim=payload.length>=8?Number(payload.readBigUInt64LE(0)):0; games.kill(m.id,session.accountId,victim); connection.send(21026,payload,false);} return; }
      if (service === 'game' && opcode === 20023) { const m=session?.roomId&&games.byRoom(session.roomId); if(m){games.suicide(m.id,session.accountId); connection.send(21036,payload,false);} return; }
      if (service === 'game' && opcode === 20032) { const m=session?.roomId&&games.byRoom(session.roomId);if(m){readStageInfo(payload);connection.send(21047,arcade.stageInfo(1,m.stage),false);}return; }
      if (service === 'game' && opcode === 20036) { const m=session?.roomId&&games.byRoom(session.roomId);if(m){readStageSelect(payload);connection.send(21055,arcade.stageSelect(),false);}return; }
      if (service === 'game' && opcode === 20028) { const m=session?.roomId&&games.byRoom(session.roomId);if(m)connection.send(21043,arcade.scoreSync([{accountId:session.accountId,unk1:m.score}]),false);return; }
      if (service === 'game' && opcode === 20030) { const m=session?.roomId&&games.byRoom(session.roomId);if(m){if(m.stage>=3){games.finish(m.id);connection.send(60074,arcade.result(m.score),false);}else{games.nextStage(m.id);connection.send(21054,arcade.changeStage(m.stage),false);}}return; }
      if (service === 'game' && opcode === 20031) { const m=session?.roomId&&games.byRoom(session.roomId);if(m)connection.send(21054,arcade.changeStage(m.stage),false);return; }
      if (service === 'relay' && opcode === 10001) { try { const request=readRelayLogin(payload);session={accountId:Number(request.accountId),roomId:request.roomId,nickname:request.nickname};const player=relayHub.join(session.accountId,connection,session.roomId,session.nickname); // The client must receive its own P2P/relay host entry first (reference Relay_LoginHandler).
        connection.send(11002,relayPlayer(player.hostId,player.accountId,player.nickname),false);for(const peer of relayHub.members(session.roomId))if(peer.accountId!==session.accountId){peer.connection.send(11002,relayPlayer(player.hostId,player.accountId,player.nickname),false);connection.send(11002,relayPlayer(peer.hostId,peer.accountId,peer.nickname),false);}connection.send(11001,relayLoginResult(0),false); } catch(error) { log.warn('relay_login_failed',{error:error.message});connection.send(11001,relayLoginResult(1),false); } return; }
      log.warn('unsupported_user_opcode', { service, opcode });
    });
    connection.on('close', () => { if(service==='relay'&&session)relayHub.leave(session.accountId); log.info('connection_closed', { service, authenticated: Boolean(session), encrypted: Boolean(connection.crypt), accountId: session?.accountId }); });
    connection.on('error', error => log.warn('socket_error', { service, phase, authenticated: Boolean(session), encrypted: Boolean(connection.crypt), error: error.message }));
  });
  server.listen(port, config.host, () => log.info('listening', { service, host: config.host, port }));
  return server;
}

function safeAuthUsername(payload) {
  try { return readAuthRequest(payload).username; } catch { return '<malformed>'; }
}

serve(config.authPort, 'auth');
serve(config.gamePort, 'game');
serve(config.relayPort, 'relay');
const relayUdp = dgram.createSocket('udp4');
relayUdp.on('message', (message, remote) => {
  try {
    const frame = decodeUdpFrame(message);
    const target = udpSessions.get(frame.sessionId);
    if (frame.content.length && frame.content[0] === 12 && frame.content.length >= 17) {
      const magic = frame.content.subarray(1, 17).toString('hex');
      const entry = [...udpSessions.values()].find(value => value.magic === magic);
      udpSessions.set(frame.sessionId, { ...(entry || {}), magic, remote });
      relayUdp.send(encodeUdpFrame({ sessionId: frame.sessionId, id: frame.id, fragId: frame.fragId, content: Buffer.concat([Buffer.from([13]), frame.content.subarray(1, 17), Buffer.alloc(6)]) }), remote.port, remote.address);
      return;
    }
    if (target?.remote) relayUdp.send(message, target.remote.port, target.remote.address);
  } catch (error) { log.warn('udp_frame_error', { error: error.message }); }
});
relayUdp.bind(config.relayUdpPort, config.host, () => log.info('relay_udp_listening', { host: config.host, port: config.relayUdpPort }));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { relayUdp.close(); db.close(); process.exit(0); });
