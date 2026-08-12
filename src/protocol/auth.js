function scalar(value) { const width=value<128?1:value<32768?2:4; const b=Buffer.alloc(1+width); b[0]=width; if(width===1)b[1]=value; else if(width===2)b.writeInt16LE(value,1); else b.writeInt32LE(value,1); return b; }
export function proudString(value='') { const bytes=Buffer.from(value,'latin1'); return Buffer.concat([Buffer.from([1]),scalar(bytes.length),bytes]); }
export function readScalar(data,state) { const width=data[state.p++]; if(width===1)return data[state.p++]; if(width===2){const v=data.readInt16LE(state.p);state.p+=2;return v;} if(width===4){const v=data.readInt32LE(state.p);state.p+=4;return v;} throw Error('invalid_scalar'); }
export function readString(data,state) { const type=data[state.p++]; const n=readScalar(data,state); const bytes=data.subarray(state.p,state.p+(type===2?n*2:n)); state.p+=bytes.length; return type===2?bytes.toString('utf16le'):bytes.toString('latin1'); }
export function readAuthRequest(data) { const state={p:0}; return { username:readString(data,state), password:readString(data,state), unk1:readString(data,state), unk2:readString(data,state), unk3:data.readInt32LE(state.p), unk4:data.readInt32LE(state.p+4), unk5:data.readInt32LE(state.p+8), unk6:readString(data,{p:state.p+12}) }; }
export function authAck({accountId=0,sessionId='',result=1,bannedUntil=''}) { const id=Buffer.alloc(8);id.writeBigUInt64LE(BigInt(accountId));const sid=Buffer.alloc(4);sid.writeUInt32LE(Number(accountId));return Buffer.concat([id,sid,proudString(''),proudString(sessionId),Buffer.from([result]),proudString(''),proudString(bannedUntil)]); }
export function ipEndpoint(port) { const b=Buffer.alloc(6);b[0]=127;b[1]=0;b[2]=0;b[3]=1;b.writeUInt16LE(port,4);return b; }
function serverInfo({ id, type, name, port, limit = 1000, online = 0 }) {
  const serverId = Buffer.alloc(4); serverId.writeUInt32LE(id);
  const serverType = Buffer.alloc(4); serverType.writeUInt32LE(type);
  const counts = Buffer.alloc(4); counts.writeUInt16LE(limit, 0); counts.writeUInt16LE(online, 2);
  const group = Buffer.alloc(2); group.writeUInt16LE(id);
  return Buffer.concat([Buffer.from([1]), serverId, serverType, proudString(name), counts, ipEndpoint(port), group]);
}
export function serverList(gamePort, chatPort) {
  const count = Buffer.alloc(4); count.writeInt32LE(2);
  return Buffer.concat([count, serverInfo({ id: 1, type: 3, name: 'S4 League EU', port: gamePort }), serverInfo({ id: 1, type: 5, name: 'S4 League EU', port: chatPort })]);
}
