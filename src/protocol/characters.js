export function readCreate(data) { return { slot:data[0], style:data.readUInt32LE(1) }; }
export function createAck(slot,style) { const b=Buffer.alloc(7); b[0]=slot;b.writeUInt32LE(style,1);b[5]=1;b[6]=3;return b; }
export function selectAck(slot) { return Buffer.from([slot]); }
