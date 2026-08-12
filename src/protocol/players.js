import { proudString, readString } from './auth.js';
export function enterPlayer(accountId,nickname){const b=Buffer.alloc(8);b.writeBigUInt64LE(BigInt(accountId));return Buffer.concat([b,Buffer.from([1,1]),Buffer.alloc(4),proudString(nickname)]);}
export function leavePlayer(accountId,nickname){const b=Buffer.alloc(8);b.writeBigUInt64LE(BigInt(accountId));return Buffer.concat([b,proudString(nickname),Buffer.from([0])]);}
export function readRelayLogin(data){
  if(data.length<8)throw Error('relay_login_account_missing');
  const accountId=data.readBigUInt64LE(0);const s={p:8};const nickname=readString(data,s);
  if(s.p+5>data.length)throw Error('relay_login_room_missing');
  const location=data.readUInt32LE(s.p);s.p+=4;
  // The final field is CRequestLoginMessage.CreatedRoom.  It is currently
  // informational, but consuming it keeps this reader aligned with the
  // client/reference contract and makes malformed packets explicit.
  const createdRoom=data[s.p]!==0;
  return {accountId,nickname,location,roomId:location%1000,createdRoom};
}
export function relayLoginResult(result=0){const b=Buffer.alloc(4);b.writeInt32LE(result);return b;}
export function relayPlayer(hostId,accountId,nickname){const h=Buffer.alloc(4);h.writeUInt32LE(hostId);const a=Buffer.alloc(8);a.writeBigUInt64LE(BigInt(accountId));return Buffer.concat([h,a,proudString(nickname)]);}
