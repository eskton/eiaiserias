// Разбор текста из openings.mjs: проверяет, что каждый ход возможен, и собирает комментарии.
import { Chess } from 'chess.js';
import { openings } from './openings.mjs';

const TOKEN = /\{([^}]*)\}|([^\s{}]+)/g;

export function parseLine(text, where) {
  const g = new Chess(), out = [];
  for (const m of text.matchAll(TOKEN)) {
    if (m[1] !== undefined) {
      if (!out.length) throw new Error(`${where}: комментарий до первого хода`);
      const [note, marks = ''] = m[1].split('|');
      const last = out.at(-1);
      if (last.note) throw new Error(`${where}: два комментария у ${last.san}`);
      last.note = note.trim();
      last.marks = marks.trim().split(/\s+/).filter(Boolean);
      for (const a of last.marks) if (!/^([a-h][1-8]){1,2}$/.test(a)) throw new Error(`${where}: стрелка ${a}`);
    } else {
      const [, san, nag = ''] = m[2].match(/^(.+?)([!?]*)$/);
      const before = g.fen();
      let mv;
      try { mv = g.move(san, { strict: true }); } catch { throw new Error(`${where}: ход ${san} невозможен в ${before}`); }
      if (mv.san !== san) throw new Error(`${where}: ${san} надо писать как ${mv.san}`);
      out.push({ san, nag, uci: mv.from + mv.to + (mv.promotion || ''), before, after: g.fen(), color: mv.color });
    }
  }
  return out;
}

export function load() {
  const problems = [];
  const data = openings.map(o => {
    const notes = new Map();
    const lines = o.L.map(([n, about, side, trap, text, end]) => {
      let mv = [];
      try { mv = parseLine(text, `${o.id} / ${n}`); } catch (e) { problems.push(e.message); }
      let key = '';
      for (const m of mv) {
        key += m.san + ' ';
        if (m.note) {
          if (notes.has(key)) problems.push(`${o.id} / ${n}: повторный комментарий к ${key}`);
          notes.set(key, m);
        }
      }
      return { n, about, side, trap: !!trap, end, mv };
    });
    for (const l of lines) {
      let key = '';
      for (const m of l.mv) {
        key += m.san + ' ';
        if (!notes.has(key)) problems.push(`${o.id} / ${l.n}: нет комментария к ${key}`);
      }
    }
    return { ...o, L: undefined, lines, notes };
  });
  return { data, problems };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { data, problems } = load();
  const lines = data.flatMap(o => o.lines);
  console.log('дебютов', data.length, 'вариантов', lines.length, 'ловушек', lines.filter(l => l.trap).length,
    'ходов', lines.reduce((s, l) => s + l.mv.length, 0), 'комментариев', data.reduce((s, o) => s + o.notes.size, 0));
  console.log(problems.length ? problems.join('\n') : 'все ходы возможны, у каждого есть комментарий');
}
