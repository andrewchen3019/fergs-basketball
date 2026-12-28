// The finished game (npm run build) and the rooms for playing it online, from one address: npm start
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import sirv from 'sirv';
import { attachRooms, lanAddress } from './rooms.js';

const dist = fileURLToPath(new URL('../dist', import.meta.url)), port = Number(process.env.PORT) || 3000;
if (!existsSync(dist)) { console.error('There is no dist/ yet: run `npm run build` first.'); process.exit(1); }
const files = sirv(dist, { gzip: true });
const http = createServer((req, res) => files(req, res, () => { res.statusCode = 404; res.end('Not found'); }));
attachRooms(http);
http.listen(port, () => { const lan = lanAddress(http); console.log(`Fergs Basketball: http://localhost:${port}${lan ? `\nOn the same network: http://${lan}:${port}` : ''}`); });
