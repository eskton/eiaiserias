// Запуск чекера на своём компьютере: node local.mjs (нужен Node.js 18 или новее).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import checker from './checker.mjs';

const file = await readFile(new URL('./token.txt', import.meta.url), 'utf8').catch(() => '');
const env = { CR_TOKEN: process.env.CR_TOKEN || file, CR_BASE: process.env.CR_BASE };
const port = Number(process.env.PORT) || 8787;

createServer(async (req, res) => {
  const r = await checker
    .fetch(new Request('http://localhost' + req.url, { method: req.method }), env)
    .catch(() => new Response('{"reason":"error"}', { status: 500 }));
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, () => {
  const lan = Object.values(networkInterfaces()).flat().find((a) => a.family === 'IPv4' && !a.internal)?.address;
  console.log(`Чекер запущен.\n  На этом компьютере: http://localhost:${port}` + (lan ? `\n  С телефона в той же сети Wi-Fi: http://${lan}:${port}` : ''));
  if (!env.CR_TOKEN.trim()) console.log('Ключа нет: положи его в файл token.txt рядом с local.mjs и запусти снова.');
});
