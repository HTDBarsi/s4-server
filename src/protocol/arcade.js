function u32(value) { const b = Buffer.alloc(4); b.writeUInt32LE(value >>> 0); return b; }
function arrayInt(items, encode) { const count = u32(items.length); return Buffer.concat([count, ...items.map(encode)]); }

export function readStageInfo(data) { return { unk1: data[0] || 0, unk2: data.length >= 5 ? data.readInt32LE(1) : 0 }; }
export function readStageReady(data) { return readStageInfo(data); }
export function readStageSelect(data) { return { unk1: data[0] || 0, unk2: data[1] || 0 }; }
export function readScoreSync(data) { return data; }

export const arcade = {
  readyRound: (accountId, isReady = true, result = 0) => { const b=Buffer.alloc(10); b.writeBigUInt64LE(BigInt(accountId||0),0); b[8]=isReady?1:0; b[9]=result; return b; },
  stageInfo: (unk1 = 1, unk2 = 0) => Buffer.concat([Buffer.from([unk1 & 255]), u32(unk2)]),
  stageBriefing: (unk1 = 1, unk2 = 0, data = Buffer.alloc(0)) => Buffer.concat([Buffer.from([unk1 & 255, unk2 & 255]), Buffer.from([1]), Buffer.from([data.length]), data]),
  stageReady: accountId => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(accountId || 0)); return b; },
  beginRound: (unk1 = 1, unk2 = 1) => Buffer.from([unk1 & 255, unk2 & 255]),
  scoreSync: scores => {
    const entries = Array.isArray(scores) ? scores : [];
    return arrayInt(entries, score => { const b = Buffer.alloc(32); b.writeBigUInt64LE(BigInt(score.accountId || 0), 0); for (let i = 0; i < 6; i++) b.writeInt32LE(score[`unk${i + 1}`] || 0, 8 + i * 4); return b; });
  },
  changeStage: stage => Buffer.from([stage & 255]),
  stageSelect: (unk1 = 1, unk2 = 1) => Buffer.from([unk1 & 255, unk2 & 255]),
  loadingSuccess: accountId => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(accountId || 0)); return b; },
  result: score => u32(score)
};
