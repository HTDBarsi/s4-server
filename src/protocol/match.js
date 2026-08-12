import { proudString } from './auth.js';
export function readRoomEnter(data){const roomId=data.readUInt32LE(0);let p=4;const type=data[p++],n=data[p++];const password=data.subarray(p,p+n).toString('latin1');return {roomId,password};}
export function roomEnterAck(room,port=28005){
  const id=Buffer.alloc(4);id.writeUInt32LE(typeof room==='object'?room.id:room);
  const fields=Buffer.alloc(4*7);
  if(typeof room==='object'){
    fields.writeUInt32LE(room.matchKey||0,0);
    fields.writeUInt32LE(room.state==='playing'?2:1,4);
    fields.writeUInt32LE(1,8);
    fields.writeUInt32LE(room.timeLimit||0,12);
    fields.writeUInt32LE(room.unk1||0,16);
    fields.writeUInt32LE(0,20);
    fields.writeUInt32LE(room.scoreLimit||0,24);
  } else fields.writeUInt32LE(1,8);
  // IsFriendly, IsBalanced, MinLevel, MaxLevel, ItemLimit, IsNoIntrusion, Unk2
  const flags=Buffer.from([0,0,1,1,1,0,0]);
  // IPEndPointAddressStringSerializer: ProudString(address) + UInt16 port.
  const endpoint=Buffer.alloc(2); endpoint.writeUInt16LE(port,0);
  return Buffer.concat([id,fields,flags,proudString('127.0.0.1'),endpoint,Buffer.from([0])]);
}
