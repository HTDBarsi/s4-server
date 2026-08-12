import { lzo1xCompress } from 'lzo1x';
function scalar(value) { const width=value<128?1:value<32768?2:4; const b=Buffer.alloc(1+width);b[0]=width;if(width===1)b[1]=value;else if(width===2)b.writeInt16LE(value,1);else b.writeInt32LE(value,1);return b; }
export function emptyInventory() { const compressed=Buffer.from(lzo1xCompress(Uint8Array.from([0,0])));const size=Buffer.alloc(4);size.writeUInt32LE(compressed.length);return Buffer.concat([scalar(compressed.length),compressed,size]); }
