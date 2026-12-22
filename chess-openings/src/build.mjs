// Собирает index.html: страница + данные + библиотека chess.js в одном файле.
// Перед сборкой: npm i chess.js@1.4.0 esbuild @fortawesome/free-solid-svg-icons, затем node src/engine.mjs и node src/build.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { buildSync } from 'esbuild';
import { Chess } from 'chess.js';
import { load } from './parse.mjs';
import { groups } from './openings.mjs';
import { evals, key } from './evals.mjs';

const at = f => new URL(f, import.meta.url);
const fa = createRequire(import.meta.url)('@fortawesome/free-solid-svg-icons');
const { data, problems } = load();
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
const engine = evals(data);

const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const wc = c => 2 / (1 + Math.exp(-0.00368208 * c)) - 1;
const sq = s => A64[s.charCodeAt(0) - 97 + 8 * (s[1] - 1)];

// Для каждой позиции, где ходит ученик: все ходы по алфавиту, по 3 знака на ход:
// шансы ученика после хода и лучший ответ соперника (откуда, куда).
function table(fen, white) {
  const all = engine.all[key(fen)];
  const legal = new Chess(fen).moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')).sort().join();
  if (all?.map(x => x[0]).sort().join() !== legal) throw new Error('в engine.json оценены не все ходы: ' + fen);
  return [...all].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, cp, rep]) =>
    A64[Math.round((wc(white ? cp : -cp) + 1) / 2 * 63)] + (rep ? sq(rep) + sq(rep.slice(2)) : 'AA')).join('');
}
const cpTo10 = c => (Math.abs(c) > 9000 ? Math.sign(c) * 990 : Math.round(c / 10));

const D = data.map(o => {
  const seenNote = new Set(), seenTable = new Set();
  const L = o.lines.map(l => {
    const c = [], k = [], q = [], r = {};
    let path = '';
    l.mv.forEach((m, i) => {
      if (m.color === l.side && !seenTable.has(path)) { seenTable.add(path); r[i] = table(m.before, l.side === 'w'); }
      path += m.san + ' ';
      const own = m.note && !seenNote.has(path);
      if (own) seenNote.add(path);
      c.push(own ? m.note : 0); k.push(own && m.marks.length ? m.marks.join(' ') : 0); q.push(m.nag || 0);
    });
    return { n: l.n, a: l.about, s: l.side, t: l.trap ? 1 : 0, e: l.end, m: l.mv.map(m => m.san), q, c, k,
      v: l.mv.map(m => cpTo10(engine.ev[key(m.after)])), r,
      ...(l.trap || o.g === 'm' ? { f: l.mv.at(-1).after.split(' ')[0] } : {}) };
  });
  const { id, n, eco, g, lvl, key: kp, idea, fit, W, B } = o;
  return { id, n, eco, g, lvl, key: kp, idea, fit, W, B, f: o.lines[0].mv[kp - 1].after.split(' ')[0], L };
});

const pieces = ['King', 'Queen', 'Rook', 'Bishop', 'Knight', 'Pawn'].map(name => {
  const [w, , , , d] = fa['faChess' + name].icon, t = name === 'Knight' ? 'N' : name[0];
  const size = t === 'P' ? 800 : 690, box = `${(w - size) / 2} ${512 + size * 0.115 - size} ${size} ${size}`;
  return `<symbol id="w${t}" viewBox="${box}"><path fill="#fff" stroke="#17110f" stroke-width="${t === 'P' ? 52 : 45}" stroke-linejoin="round" paint-order="stroke" d="${d}"/></symbol>`
    + `<symbol id="b${t}" viewBox="${box}"><path fill="#17110f" d="${d}"/></symbol>`;
}).join('');

const chess = buildSync({ stdin: { contents: "import {Chess} from 'chess.js';window.Chess=Chess", resolveDir: at('..').pathname },
  bundle: true, minify: true, write: false, format: 'iife', target: 'es2020', legalComments: 'none' }).outputFiles[0].text;
const json = x => JSON.stringify(x).replace(/</g, '\\u003c');

const page = readFileSync(at('./page.html'), 'utf8')
  .replace('/*PIECES*/', () => pieces)
  .replace('/*CHESS*/', () => '/* chess.js 1.4.0, BSD-2-Clause, (c) Jeff Hlywa */' + chess.replace(/<\/script/g, '<\\/script'))
  .replace('/*GROUPS*/', () => json(groups));
const kb = s => Math.round(Buffer.byteLength(s) / 1024) + ' КБ';

// index.html: всё в одном файле, открывается двойным щелчком и без интернета.
const html = '<!doctype html>\n<html lang="ru">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
  + '<style>body{margin:0}[hidden]{display:none!important}</style>\n'
  + page.replace('/*DATA*/', () => '[\n' + D.map(json).join(',\n') + '\n]');
writeFileSync(at('../index.html'), html);
console.log('index.html', kb(html) + ',', 'дебютов', D.length, 'вариантов', D.reduce((s, o) => s + o.L.length, 0), '| chess.js', kb(chess), '| данные', kb(json(D)));

// node src/build.mjs папка: вариант для публикации на claude.ai, где данные лежат рядом в data.json.
const out = process.argv[2];
if (out) {
  mkdirSync(out, { recursive: true });
  writeFileSync(out + '/debuty.html', page.replace('/*DATA*/', () =>
    "await fetch('data.json').then(r=>r.json()).catch(e=>{document.getElementById('sub').textContent='Уроки не загрузились. Обновите страницу.';throw e})"));
  writeFileSync(out + '/data.json', '[\n' + D.map(o => JSON.stringify(o)).join(',\n') + '\n]');
}
