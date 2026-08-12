# S4 League v1139 Node.js Server

Node.js 20 server targeting the EU v1139 / patch 34 client. It provides separate auth, game, and relay listeners, SQLite persistence, account/session services, ProudNet framing and handshake, LZO1X packet compression, channel and room lifecycle, and the first Arcade/tutorial message path.

## Run

```powershell
cd s4-server
npm install
Copy-Item .env.example .env
npm test
npm start
```

The transport uses the reference ProudNet frame format and core handshake. The implementation is still incomplete: encrypted reliable messages, full UDP hole-punching, complete RoomDto/ItemDto schemas, and the full Arcade rule remain to be ported. Unsupported opcodes are logged explicitly.
