export function channelList() { const b=Buffer.alloc(1+4);b[0]=1;b.writeUInt16LE(1,1);b.writeUInt16LE(0,3);return b; }
