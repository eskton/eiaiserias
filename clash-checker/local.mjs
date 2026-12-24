// Запуск чекера на своём компьютере: node local.mjs (нужен Node.js 18 или новее).
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { createInterface } from 'node:readline/promises';
import checker from './checker.mjs';

const file = new URL('./token.txt', import.meta.url);
let key = (process.env.CR_TOKEN || (await readFile(file, 'utf8').catch(() => ''))).trim();
if (!key && process.stdin.isTTY) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  key = (await rl.question('Вставь ключ Clash Royale и нажми Enter: ')).trim();
  rl.close();
  if (key) await writeFile(file, key);
}
const env = { CR_TOKEN: key, CR_BASE: process.env.CR_BASE };
const port = Number(process.env.PORT) || 8787;

createServer(async (req, res) => {
  const r = await checker
    .fetch(new Request('http://localhost' + req.url, { method: req.method }), env)
    .catch(() => new Response('{"reason":"error"}', { status: 500 }));
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer().catch(() => new ArrayBuffer(0))));
})
  .on('error', (e) => console.log(e.code === 'EADDRINUSE' ? `Порт ${port} занят. Похоже, чекер уже запущен: http://localhost:${port}` : e.message))
  .listen(port, () => {
    const lan = Object.values(networkInterfaces()).flat().find((a) => a.family === 'IPv4' && !a.internal)?.address;
    console.log(`Чекер запущен, это окно не закрывай.\n  На этом компьютере: http://localhost:${port}` + (lan ? `\n  С телефона в той же сети Wi-Fi: http://${lan}:${port}` : ''));
    if (!key) console.log('Ключа нет: положи его в файл token.txt рядом с local.mjs и запусти снова.');
  });
