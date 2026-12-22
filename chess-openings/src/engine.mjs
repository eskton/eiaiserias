// Считает оценки Stockfish для всех позиций и складывает их в engine.json.
// Повторный запуск считает только новые позиции. Поиск ограничен числом позиций, а не временем, поэтому результат не зависит от нагрузки. Нужен установленный stockfish.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { Chess } from 'chess.js';
import { load } from './parse.mjs';
import { key } from './evals.mjs';

const BIN = process.env.STOCKFISH || '/usr/games/stockfish';
const FILE = process.argv[2] || new URL('./engine.json', import.meta.url);

const { data, problems } = load();
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

const db = existsSync(FILE) ? JSON.parse(readFileSync(FILE)) : { ev: {}, all: {} };
const ev = new Map(), all = new Map();
for (const o of data) for (const l of o.lines) for (const m of l.mv) {
  ev.set(key(m.before), m.before); ev.set(key(m.after), m.after);
  if (m.color === l.side) all.set(key(m.before), m.before);
}
const jobs = [
  ...[...all].filter(([k]) => !db.all[k]).map(([k, fen]) => ({ k, fen, multi: true })),
  ...[...ev].filter(([k]) => db.ev[k] === undefined).map(([k, fen]) => ({ k, fen })),
];
console.log('позиций', ev.size, 'из них с перебором всех ходов', all.size, 'считать сейчас', jobs.length);

const score = (kind, n, white) => (kind === 'mate' ? (n > 0 ? 10000 - n : -10000 - n) : n) * (white ? 1 : -1);
let done = 0;
const save = () => writeFileSync(FILE, JSON.stringify(db));

async function worker() {
  const p = spawn(BIN), rl = createInterface({ input: p.stdout });
  const send = s => p.stdin.write(s + '\n');
  let onLine = () => {};
  rl.on('line', l => onLine(l));
  const until = (cmd, stop, each = () => {}) => new Promise(r => {
    onLine = l => { each(l); if (l.startsWith(stop)) r(); };
    send(cmd);
  });
  await until('uci', 'uciok');
  send('setoption name Hash value 64');
  for (let j; (j = jobs.shift());) {
    const white = j.fen.split(' ')[1] === 'w', pv = new Map();
    let last = 0;
    send(`setoption name MultiPV value ${j.multi ? 80 : 1}`);
    send('position fen ' + j.fen);
    await until('go nodes 700000', 'bestmove', l => {
      const m = l.match(/ score (cp|mate) (-?\d+) (\w*bound)?.* pv (\S+)(?: (\S+))?/);
      if (m) {
        // оценка «не меньше» или «не больше» берётся, только если точной для этого хода ещё не было
        const v = score(m[1], +m[2], white);
        if (!m[3] || !pv.has(m[4])) pv.set(m[4], [m[4], v, m[5] || '']);
        if (!m[3]) last = v;
      } else if (/ score mate 0/.test(l)) last = white ? -10000 : 10000;
    });
    if (j.multi && pv.size < new Chess(j.fen).moves().length) throw new Error('движок оценил не все ходы: ' + j.fen);
    if (j.multi) db.all[j.k] = [...pv.values()];
    else db.ev[j.k] = last;
    if (++done % 100 === 0) { save(); console.log('готово', done, 'осталось', jobs.length); }
  }
  p.kill();
}
await Promise.all(Array.from({ length: Math.min(4, cpus().length) }, worker));
save();
console.log('готово', done);
