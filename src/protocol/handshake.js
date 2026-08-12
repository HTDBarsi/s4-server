import crypto from 'node:crypto';

export const PROUD_NET_VERSION = 196977;
// System.Guid writes its first three components little-endian on the wire.
export const SERVER_VERSION = Buffer.from('0b3ce79b103b3e40be7d9f222702a38c', 'hex'); // auth: {9be73c0b-3b10-403e-be7d-9f222702a38c}
export const GAME_VERSION = Buffer.from('4122b9be33831741ab929b4af78c688f', 'hex'); // game: {beb92241-8333-4117-ab92-9b4af78c688f}
export const RELAY_VERSION = Buffer.from('d1973aa4e79c5e49ad5f8fe45fde1151', 'hex'); // relay: {a43a97d1-9ec7-495e-ad5f-8fe45fde1151}
export const rsa = crypto.generateKeyPairSync('rsa', { modulusLength: 1024 });

function scalar(value) { const width = value < 128 ? 1 : value < 32768 ? 2 : 4; const b = Buffer.alloc(1 + width); b.writeUInt8(width); if(width===1)b.writeUInt8(value,1); else if(width===2)b.writeInt16LE(value,1); else b.writeInt32LE(value,1); return b; }
function bool(v) { return Buffer.from([v ? 1 : 0]); }
function config() {
  const timeout = Buffer.alloc(8);
  timeout.writeDoubleLE(900, 0); // reference Configuration.IdleTimeout
  const messageMaxLength = Buffer.alloc(4);
  messageMaxLength.writeUInt32LE(65000, 0);
  const overSendThreshold = Buffer.alloc(4);
  overSendThreshold.writeUInt32LE(15360, 0);
  const keyLength = Buffer.alloc(4);
  keyLength.writeInt32LE(128, 0); // reference Configuration.EncryptedMessageKeyLength
  const emergencyLogLineCount = Buffer.alloc(4); // UInt32(0)
  return Buffer.concat([
  // NetConfigDto uses fixed-width UInt32 fields; only arrays/structs use
  // Proud scalar lengths.  Encoding these as scalars corrupts the values the
  // stock client reads from the connection hint and makes it reset at once.
  bool(false), Buffer.from([0]), messageMaxLength, timeout, Buffer.from([0]), overSendThreshold, bool(true), keyLength,
  bool(false), bool(false), bool(true), bool(true), emergencyLogLineCount, bool(false), bool(false)
]); }
export function connectionHint() {
  const der = rsa.publicKey.export({ type: 'pkcs1', format: 'der' });
  return Buffer.concat([config(), scalar(der.length), der]);
}
export function connectSuccess(hostId, endpointPort, version = SERVER_VERSION) {
  // ProudNet's IPEndPointSerializer is not a Proud string/array.  It writes
  // the four IPv4 octets directly, followed by an UInt16 port.
  const endpoint = Buffer.alloc(6);
  endpoint.set([127, 0, 0, 1], 0);
  endpoint.writeUInt16LE(endpointPort, endpoint.length - 2);
  const host = Buffer.alloc(4);
  host.writeUInt32LE(hostId >>> 0, 0);
  return Buffer.concat([host, version, scalar(0), endpoint]);
}
export function decryptSessionKey(data) {
  // The reference calls RSACryptoServiceProvider.Decrypt(ciphertext, true).
  // In .NET the `true` argument selects RSA-OAEP with SHA-1, not PKCS#1 v1.5.
  return crypto.privateDecrypt({
    key: rsa.privateKey,
    padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
    oaepHash: 'sha1'
  }, data);
}
export function parseRequestData(data) {
  let p=0; const width=data[p++]; let n;
  if(width===1){n=data[p++];}else if(width===2){n=data.readInt16LE(p);p+=2;}else if(width===4){n=data.readInt32LE(p);p+=4;}else throw Error('invalid_request_data_struct');
  p += n; if(p+20>data.length)throw Error('request_data_missing_version');
  const version=data.subarray(p,p+16);p+=16;const netVersion=data.readUInt32LE(p);return { version, netVersion };
}
