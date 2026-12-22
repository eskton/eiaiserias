// Оценки движка для вариантов. Глубокие ходы вроде жертвы на h7 движок замечает не сразу,
// поэтому оценка поправляется от конца варианта к началу: если следующий ход варианта выгоднее,
// чем движок думал позицией раньше, верим более поздней оценке.
import { readFileSync } from 'node:fs';

export const key = fen => fen.split(' ').slice(0, 4).join(' ');

export function evals(data, file = new URL('./engine.json', import.meta.url)) {
  const db = JSON.parse(readFileSync(file)), ev = {}, all = {}, kids = {}, turn = {};
  const lines = data.flatMap(o => o.lines);
  for (const l of lines) for (const m of l.mv) {
    const a = key(m.before);
    (kids[a] ??= new Set()).add(key(m.after));
    turn[a] = m.color === 'w' ? 1 : -1;
  }
  const value = k => {
    if (k in ev) return ev[k];
    let v = db.ev[k];
    if (v === undefined) throw new Error('нет оценки, запустите npm run engine: ' + k);
    for (const b of kids[k] || []) if (turn[k] * (value(b) - v) > 40) v = value(b);
    return ev[k] = v;
  };
  for (const k in kids) { value(k); for (const b of kids[k]) value(b); }
  for (const l of lines) for (const m of l.mv) {
    const k = key(m.before), s = m.color === 'w' ? 1 : -1;
    if (m.color !== l.side || !db.all[k]) continue;
    all[k] ??= db.all[k].map(x => [...x]);
    const x = all[k].find(x => x[0] === m.uci);
    if (!x) throw new Error(`в engine.json нет хода ${m.uci}: ${k}`);
    if (s * (ev[key(m.after)] - x[1]) > 0) x[1] = ev[key(m.after)];
  }
  return { ev, all };
}
