import { proudString } from './auth.js';
export function accountInfo(profile) { const parts=[Buffer.from([profile.role==='admin'?1:0]),Buffer.alloc(4),Buffer.from([profile.level||1,0]),u32(profile.experience),u32(profile.ap),u32(profile.pen),u32(profile.tutorial_state||0),proudString(profile.nickname),Buffer.alloc(4)]; const stats=41; parts.push(Buffer.alloc(stats*4)); return Buffer.concat(parts); }
function u32(value) { const b=Buffer.alloc(4); b.writeUInt32LE(Number(value)||0); return b; }
export function characterSlot(active=0, count=0, maxSlots=3) { return Buffer.from([count & 255, maxSlots & 255, active & 255]); }
