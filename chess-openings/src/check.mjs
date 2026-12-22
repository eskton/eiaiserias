// Проверка содержания по оценкам Stockfish: не учим ли мы плохим ходам и правда ли ловушки работают.
import { load } from './parse.mjs';
import { evals, key } from './evals.mjs';

const { data, problems } = load();
const file = process.argv.slice(2).find(a => a.endsWith('.json'));
const { ev, all } = evals(data, file);
const pawns = c => (Math.abs(c) > 9000 ? (c > 0 ? '+M' : '-M') : (c > 0 ? '+' : '') + (c / 100).toFixed(2));
const full = process.argv.includes('--all');
let bad = 0;
const flag = s => { bad++; console.log('  !! ' + s); };
for (const p of problems) flag(p);

for (const o of data) {
  console.log(`\n${o.n}`);
  for (const l of o.lines) {
    const sign = l.side === 'w' ? 1 : -1;
    const end = sign * ev[key(l.mv.at(-1).after)];
    console.log(` ${l.n} [${l.side}${l.trap ? ', ловушка' : ''}] итог для ученика ${pawns(end)}`);
    l.mv.forEach((m, i) => {
      const s = m.color === 'w' ? 1 : -1, was = s * ev[key(m.before)], now = s * ev[key(m.after)], loss = was - now;
      const own = m.color === l.side, no = `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'}${m.san}${m.nag}`;
      const marked = /^\?/.test(m.nag);
      let best = '';
      if (own) {
        const list = [...all[key(m.before)]].sort((a, b) => s * (b[1] - a[1]));
        const mine = list.find(x => x[0] === m.uci);
        const gap = s * (list[0][1] - mine[1]);
        best = `лучший ${list[0][0]} ${pawns(sign * list[0][1])}, наш ${pawns(sign * mine[1])}`;
        if (gap > 60 && loss > 45 && !marked) flag(`${no}: ученик теряет ${loss} (${best})`);
      }
      if (loss > 90 && !marked && !own && was > -400) flag(`${no}: соперник теряет ${loss}, а знака ? нет (было ${pawns(sign * -was)}, стало ${pawns(sign * -now)})`);
      if (marked && loss < (m.nag === '?!' ? 30 : 50)) flag(`${no}: стоит ?, а потеря только ${loss}`);
      if (full) console.log(`    ${no} ${pawns(ev[key(m.after)])} ${best}`);
    });
    if (l.trap && end < 150) flag('ловушка не даёт решающего перевеса');
    if (!l.trap && end < -90) flag('ученик в конце стоит хуже');
  }
}
console.log('\nзамечаний:', bad);
