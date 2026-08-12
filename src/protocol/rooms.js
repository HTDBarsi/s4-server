import { lzo1xCompress } from 'lzo1x';
import { proudString, readString } from './auth.js';
function scalar(v){const w=v<128?1:v<32768?2:4;const b=Buffer.alloc(1+w);b[0]=w;if(w===1)b[1]=v;else if(w===2)b.writeInt16LE(v,1);else b.writeInt32LE(v,1);return b;}
export function readMakeRoom(data){const s={p:0};const name=readString(data,s);const matchKey=data.readUInt32LE(s.p);s.p+=4;const timeLimit=data[s.p++]||0;const unk1=data.readUInt32LE(s.p);s.p+=4;const scoreLimit=data.readUInt16LE(s.p);s.p+=2;const unk2=data.readUInt32LE(s.p);s.p+=4;const password=readString(data,s);return {name,matchKey,timeLimit,unk1,scoreLimit,unk2,password};}
export function roomDto(room){
  const id=Buffer.alloc(4);id.writeUInt32LE(room.id);
  const limits=Buffer.alloc(12);limits.writeUInt32LE(room.timeLimit||0,0);limits.writeUInt32LE(room.unk1||0,4);limits.writeUInt32LE(room.scoreLimit||0,8);
  const match=Buffer.alloc(4);match.writeUInt32LE(room.matchKey||0);
  return Buffer.concat([id,Buffer.from([0,room.players.length,room.state==='playing'?2:1,0]),match,proudString(room.name),Buffer.from([room.password?1:0]),limits,Buffer.from([0,1,1,1,0,0,0]),proudString(''),proudString(''),proudString(''),proudString('')]);
}
export function roomList(rooms){const raw=Buffer.concat([Buffer.from([3]),Buffer.alloc(2),...rooms.map(roomDto)]);const compressed=Buffer.from(lzo1xCompress(Uint8Array.from(raw)));const size=Buffer.alloc(4);size.writeUInt32LE(compressed.length);return Buffer.concat([scalar(compressed.length),compressed,size]);}
