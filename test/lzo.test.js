import test from 'node:test'; import assert from 'node:assert/strict'; import { lzo1xCompress, lzo1xDecompress } from 'lzo1x';
test('LZO1X round trips inventory payloads',()=>{const input=Buffer.from([0,0,1,2,3,4,5]);const compressed=lzo1xCompress(input);assert.deepEqual(Buffer.from(lzo1xDecompress(compressed,input.length)),input);});
