// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: purple; icon-glyph: magic;

// Колода соперника в Clash Royale поверх игры, для iPad и iPhone.
// Быстрая команда снимает экран, достаёт из снимка текст и передаёт его сюда.
// Скрипт находит в тексте ник и клан, ищет игрока в официальном API и отдаёт картинку с колодой.
// Если запустить его в самом Scriptable, он спросит ключ, а потом ник и клан.

const API = 'https://proxy.royaleapi.dev/v1'; // постоянный IP 45.79.218.79, его и указывают в ключе
const KEY = 'clash-royale-key';

/* ---------- сравнение ников: регистр, значки, похожие буквы, ошибки чтения ---------- */
const LOOK = { а: 'a', в: 'b', е: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'l', л: 'n', ь: 'b', з: '3', б: '6', i: 'l', 1: 'l', 0: 'o', 5: 's', 8: 'b' };
const norm = (s) =>
  Array.from(String(s).replace(/[™®©]/g, '').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), (c) => LOOK[c] || c).join('').replace(/rn/g, 'm');

function dist(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 9;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const q = [i];
    for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = q;
  }
  return p[b.length];
}

/* 4 точно, 3 совпало без регистра и значков, 2 одно почти целиком внутри другого, 1 ошибка чтения, 0 нет */
function rank(seen, real) {
  if (seen === real) return 4;
  const a = norm(seen), b = norm(real), min = Math.min(a.length, b.length), max = Math.max(a.length, b.length);
  if (!min) return 0;
  if (a === b) return 3;
  if (min > 2 && min / max >= 0.6 && (a.includes(b) || b.includes(a))) return 2;
  return max > 3 && dist(a, b) <= Math.max(1, Math.floor(max / 4)) ? 1 : 0;
}

/* ---------- что на экране ---------- */
const LABELS = ['осталось', 'time left', 'залишилось', 'залишилося', 'овертайм', 'overtime', 'доп. время', 'внезапная смерть', 'sudden death', 'колода'].map(norm);
const DATE = /^(пн|вт|ср|чт|пт|сб|вс|нд|mon|tue|wed|thu|fri|sat|sun)[.,]?\s+\d/i;

/* В бою слева вверху столбиком стоят ник, клан и рейтинг, справа — таймер.
   Поэтому берём строки с буквами, которые идут до первого большого числа. */
function readScreen(text) {
  const words = [];
  let number = 0;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/осталось|time left|залишилос[ья]|\b\d{1,2}\s?:\s?\d\d\b|\d+\s?%/gi, ' ').trim();
    const letters = norm(line.replace(/\d/g, ''));
    if (!letters) {
      const m = line.match(/^\D*(?:(\d{1,2})[ .,](\d{3})(?!\d)|(\d{3,5})(?!\d))/);
      if (m && words.length) number = Number(m[3] || m[1] + m[2]);
      if (number) break;
    } else if ((letters.length > 1 || !words.length) && !DATE.test(line) && !LABELS.some((l) => dist(letters, l) <= Math.floor(l.length / 4))) words.push(line);
  }
  return { words: number ? words : words.slice(0, 4), number, versus: /^\s*vs\W*$/im.test(text) };
}

/* ---------- запросы ---------- */
async function api(path, again = true) {
  const r = new Request(API + '/' + path);
  r.headers = { Authorization: 'Bearer ' + Keychain.get(KEY) };
  r.timeoutInterval = 8;
  const data = await r.loadJSON().catch(() => null);
  const code = r.response && r.response.statusCode;
  if (code === 200 && data) return data;
  if (again && (!code || (code >= 500 && code !== 503))) return api(path, false); // посредник изредка сбоит
  const ip = data && /ip/i.test(String(data.reason) + String(data.message));
  throw new Error(
    code === 403 ? (ip ? 'Ключ создан для другого IP. Создай новый с IP 45.79.218.79.' : 'Ключ не подошёл. Создай новый с IP 45.79.218.79 и вставь его заново.')
      : code === 429 ? 'Слишком много запросов. Подожди полминуты.'
      : code === 503 ? 'У игры техработы.'
      : code ? 'Игра не ответила (ошибка ' + code + '). Нажми ещё раз.' : 'Нет связи с интернетом.');
}

const when = (t) => {
  const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)/.exec(t || '');
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : 0;
};
const near = (a, b, d) => a > 0 && b > 0 && Math.abs(a - b) <= d;

/* ---------- поиск игрока ---------- */
const sure = (x) => x.top || (x.s > 2 && x.c === 3 && x.on);
const level = (x) => (x.top ? 1000 : 0) + (x.on ? 100 : 0) + x.s * 10 + x.c;

/* Распознавание путает I и l, O и 0, S и 5, B и 8. Для чтения мелочь, а поиск по клану ничего не найдёт. */
const repair = (s) =>
  s.replace(/(?<=\p{Lu})l|l(?=\p{Lu}{2})/gu, 'I').replace(/(?<=\p{Ll})I/gu, 'l')
    .replace(/(?<=\p{L})[0158]|[0158](?=\p{L})/gu, (c) => ({ 0: 'o', 1: 'i', 5: 's', 8: 'b' })[c]);

/* Сначала ищем клан как прочитали. Если игрока там нет, исправляем буквы и берём начало самого длинного слова:
   игра ищет по началу слов, поэтому ошибка в конце уже не мешает. */
async function inClan(nick, clan, found, number, late) {
  const good = repair(clan), long = Array.from(good.split(/[^\p{L}\p{N}]+/u).sort((a, b) => b.length - a.length)[0]);
  const seen = new Set();
  for (const names of [[clan], [good, long.slice(0, Math.max(4, Math.ceil(long.length * 0.6))).join('')]]) {
    if (late()) return;
    const lists = await Promise.all([...new Set(names)].filter((n) => Array.from(n).length > 2 && !seen.has(n))
      .map((n) => seen.add(n) && api('clans?limit=200&name=' + encodeURIComponent(n))));
    const list = lists.flatMap((l) => l.items || [])
      .map((c) => ({ tag: c.tag, members: c.members, s: Math.min(3, rank(clan, c.name)) }))
      .filter((c) => c.s && !seen.has(c.tag) && seen.add(c.tag))
      .sort((a, b) => b.s - a.s || b.members - a.members)
      .slice(0, 90);
    let i = 0;
    await Promise.all(Array.from({ length: 10 }, async () => {
      while (i < list.length && !found.some(sure) && !late()) {
        const c = list[i++], members = (await api('clans/%23' + c.tag.slice(1) + '/members').catch(() => ({}))).items || [];
        for (const m of members) {
          /* ник не прочитался, но в этом клане у кого-то ровно столько же кубков */
          const s = rank(nick, m.name) || (number && c.s > 2 && m.trophies === number ? 0.5 : 0), at = when(m.lastSeen);
          /* соперник сейчас в игре, поэтому тех, кто давно не заходил, ставим ниже; при проверке вручную рейтинга нет, и это неважно */
          if (s) found.push({ tag: m.tag, s, c: c.s, on: !number || !at || Date.now() - at < 6 * 36e5 });
        }
      }
    }));
    if (found.some((x) => x.on && x.s > 1 && x.c > 1)) return;
  }
}

/* Топ-1000 рейтинга: там находятся и те, у кого нет клана. */
async function inTop(words, number, found) {
  if (number < 1000 || number > 6000) return;
  const { items = [] } = await api('locations/global/pathoflegend/players?limit=1000').catch(() => ({}));
  const x = items.find((p) => near(p.eloRating, number, 150) && words.slice(0, 2).some((w) => rank(w, p.name) > 2));
  if (x) found.push({ tag: x.tag, s: 3, c: 3, on: true, top: true });
}

async function find({ words, number }) {
  const found = [], start = Date.now(), late = () => Date.now() - start > 6000;
  const top = inTop(words, number, found);
  /* клан стоит прямо над рейтингом, а между ним и ником мог затесаться мусор */
  const end = words.length - 1, pairs = [[0, end], [0, 1], [1, end], [0, 2]].filter(([a, b], i, all) => a < b && b <= end && all.findIndex((p) => p[0] === a && p[1] === b) === i);
  for (const [a, b] of pairs) {
    if (!late() && !found.some((x) => x.top || (x.on && x.s > 1))) await inClan(words[a], words[b], found, number, late);
  }
  await top;
  found.sort((a, b) => level(b) - level(a));
  return found.filter((x, i) => level(x) === level(found[0]) && found.findIndex((y) => y.tag === x.tag) === i).slice(0, 3);
}

/* ---------- колода ---------- */
/* Драфты, готовые колоды и войну кланов пропускаем: по ним следующую колоду не угадать. */
function kind(b) {
  const n = (b.gameMode && b.gameMode.name) || '', t = b.type || '', s = b.deckSelection || '';
  if (s === 'eventDeck') return 'event';
  if ((s && s !== 'collection') || t === 'boatBattle' || t.startsWith('riverRace')) return '';
  return n.startsWith('Ranked') ? 'ranked' : n === 'Ladder' ? 'ladder' : 'other';
}

function mode(p, number) {
  const ranked = p.currentPathOfLegendSeasonResult && p.currentPathOfLegendSeasonResult.trophies;
  return near(p.trophies, number, 120) ? 'ladder' : near(ranked, number, 200) ? 'ranked' : '';
}

/* Первой идёт колода прошлого боя в том же режиме: следующий бой почти всегда с ней же. */
function decks(p, log, number) {
  const m = mode(p, number), all = [];
  for (const b of log) {
    const me = (b.team || []).find((x) => x.tag === p.tag);
    if (kind(b) && me && (me.cards || []).length === 8) all.push({ m: kind(b), t: when(b.battleTime), cards: me.cards, k: me.cards.map((c) => c.id).sort().join() });
  }
  all.sort((a, b) => b.t - a.t);
  const same = all.filter((b) => b.m === (m || (all[0] && all[0].m))), sets = new Map();
  for (const b of same.length ? same : all) {
    const d = sets.get(b.k) || { ...b, n: 0 };
    d.n++;
    sets.set(b.k, d);
  }
  const list = [...sets.values()], total = list.reduce((s, d) => s + d.n, 0);
  if (!list.length) return (p.currentDeck || []).length === 8 ? { main: { cards: p.currentDeck, n: 0 }, total } : {};
  const other = list.slice(1).sort((a, b) => b.n - a.n)[0];
  return { main: list[0], total, other: other && other.n > 1 && other.n / total >= 0.15 ? other : null };
}

/* ---------- картинка ---------- */
const WIN = new Set(['Hog Rider', 'Royal Giant', 'Giant', 'Golem', 'Lava Hound', 'Balloon', 'X-Bow', 'Mortar', 'Miner', 'Graveyard', 'Goblin Barrel', 'Ram Rider', 'Battle Ram', 'Royal Hogs', 'Elixir Golem', 'Electro Giant', 'Goblin Giant', 'Three Musketeers', 'Wall Breakers', 'Skeleton Barrel', 'Goblin Drill']);
const W = 900, PAD = 18;

/* Картинки карт храним на устройстве, чтобы второй раз не качать. */
async function icon(c, i) {
  const u = c.iconUrls || {}, v = i < 3 ? c.evolutionLevel : 0;
  const url = (v === 1 && u.evolutionMedium) || (v === 2 && u.heroMedium) || u.medium;
  if (!url) return null;
  const fm = FileManager.local(), path = fm.joinPath(fm.cacheDirectory(), 'cr-' + url.split('/').slice(-3).join('-'));
  if (fm.fileExists(path)) return fm.readImage(path);
  const r = new Request(url);
  r.timeoutInterval = 5;
  const image = await r.loadImage().catch(() => null);
  if (image) fm.writeImage(path, image);
  return image;
}

function canvas(height) {
  const ctx = new DrawContext();
  ctx.size = new Size(W, height);
  ctx.opaque = true;
  ctx.respectScreenScale = false;
  ctx.setFillColor(new Color('#16181d'));
  ctx.fillRect(new Rect(0, 0, W, height));
  return ctx;
}

function write(ctx, text, x, y, w, size, color, bold, right) {
  ctx.setFont(bold ? Font.boldSystemFont(size) : Font.systemFont(size));
  ctx.setTextColor(new Color(color));
  if (right) ctx.setTextAlignedRight(); else ctx.setTextAlignedLeft();
  ctx.drawTextInRect(text, new Rect(x, y, w, size * 1.3));
}

async function row(ctx, cards, x, y, columns, small) {
  const images = await Promise.all(cards.map(icon)), gap = small ? 6 : 10, w = (W - 2 * x - gap * (columns - 1)) / columns, h = (w * 420) / 285, step = w * 1.28;
  cards.forEach((c, i) => {
    const cx = x + (i % columns) * (w + gap), cy = y + Math.floor(i / columns) * step;
    if (WIN.has(c.name)) {
      const p = new Path();
      p.addRoundedRect(new Rect(cx, cy + 4, w, step - 8), 14, 14);
      ctx.addPath(p);
      ctx.setFillColor(new Color('#ffd43b', small ? 0.35 : 0.3));
      ctx.fillPath();
    }
    if (images[i]) ctx.drawImageInRect(images[i], new Rect(cx, cy - w * 0.12, w, h));
    else write(ctx, c.name, cx + 8, cy + step / 2 - 18, w - 16, small ? 16 : 26, '#ffffff', true);
    if (small || c.elixirCost == null) return;
    ctx.setFillColor(new Color('#c21fdc'));
    ctx.fillEllipse(new Rect(cx + 4, cy + 8, 46, 46));
    ctx.setFont(Font.boldSystemFont(30));
    ctx.setTextColor(new Color('#ffffff'));
    ctx.setTextAlignedCenter();
    ctx.drawTextInRect(String(c.elixirCost), new Rect(cx + 4, cy + 12, 46, 40));
  });
  return y + Math.ceil(cards.length / columns) * step;
}

function ago(t) {
  const m = Math.max(0, Math.round((Date.now() - t) / 6e4)), h = Math.round(m / 60);
  return m < 60 ? m + ' мин назад' : h < 48 ? h + ' ч назад' : Math.round(h / 24) + ' дн. назад';
}

async function picture(p, log, number, ok) {
  const { main, total, other } = decks(p, log, number);
  if (!main) return message(p.name, 'Игрока нашёл, но его боёв и колоды не видно.');
  const costs = main.cards.map((c) => c.elixirCost).filter((x) => x != null), cell = (W - 2 * PAD - 30) / 4, tiny = (W - 2 * PAD - 42) / 8;
  const ctx = canvas(Math.round(122 + cell * 2.56 + 14 + (other ? 52 + tiny * 1.28 + 12 : 0)));
  write(ctx, (ok ? '✓ ' : '? ') + p.name, PAD, 12, W - 200, 44, ok ? '#6ee787' : '#ffd43b', true);
  write(ctx, (costs.reduce((a, b) => a + b, 0) / costs.length).toFixed(1).replace('.', ','), W - PAD - 160, 12, 160, 44, '#e58bf5', true, true);
  write(ctx, (main.n ? `прошлый бой ${ago(main.t)}, играл ей ${main.n} из ${total}` : 'колода из профиля, боёв не видно') + (ok ? '' : ' · может быть тёзка'), PAD, 68, W - 2 * PAD, 28, '#b6bcc8');
  let y = await row(ctx, main.cards, PAD, 122, 4);
  if (other) {
    write(ctx, `ещё играет этой: ${other.n} из ${total}`, PAD, y + 8, W - 2 * PAD, 28, '#b6bcc8');
    y = await row(ctx, other.cards, PAD, y + 56, 8, true);
  }
  return ctx.getImage();
}

function message(title, text) {
  const ctx = canvas(250);
  write(ctx, title, PAD, 20, W - 2 * PAD, 40, '#ffd43b', true);
  ctx.setFont(Font.systemFont(32));
  ctx.setTextColor(new Color('#ffffff'));
  ctx.setTextAlignedLeft();
  ctx.drawTextInRect(text, new Rect(PAD, 84, W - 2 * PAD, 160));
  return ctx.getImage();
}

/* ---------- запуск ---------- */
async function answer(screen) {
  const { words, number, versus } = screen;
  if (!Keychain.contains(KEY)) return message('Нет ключа', 'Вставь ключ с developer.clashroyale.com. Куда именно, написано в инструкции.');
  if (!words.length) return message('Не вижу ник', 'Нажимай, когда бой уже начался: ник и клан соперника слева вверху.');
  try {
    const found = await find(screen);
    if (!found.length) {
      return versus || !words[1]
        ? message(words[0], versus ? 'Нажми ещё раз, когда бой начнётся: клан видно только там.' : 'Клана не видно. Если его нет, найти соперника нельзя: по одному нику игра искать не даёт.')
        : message('Не нашёл', `Прочитал ник «${words[0]}» и клан «${words[words.length - 1]}». Если это не так, нажми ещё раз.`);
    }
    const all = await Promise.all(found.map(async (x) => {
      const id = 'players/%23' + x.tag.slice(1);
      const [p, log] = await Promise.all([api(id), api(id + '/battlelog').catch(() => [])]);
      return { x, p, log };
    }));
    const best = all.find((a) => mode(a.p, number)) || all[0];
    return await picture(best.p, best.log, number, sure(best.x) || (best.x.s > 1 && !!mode(best.p, number)));
  } catch (e) {
    return message('Не получилось', String((e && e.message) || e));
  }
}

async function ask(title, text, fields) {
  const a = new Alert();
  a.title = title;
  a.message = text;
  for (const f of fields) a.addTextField(f, '');
  a.addAction('Готово');
  a.addCancelAction('Отмена');
  return (await a.presentAlert()) === -1 ? null : fields.map((_, i) => a.textFieldValue(i).trim());
}

const input = [].concat(args.shortcutParameter || args.plainTexts).join('\n');
if (input || !config.runsInApp) {
  const image = await answer(readScreen(input));
  Script.setShortcutOutput(Data.fromJPEG(image).toBase64String());
} else {
  const key = Keychain.contains(KEY) ? null : await ask('Ключ Clash Royale', 'Вставь ключ с developer.clashroyale.com. В нём должен быть указан IP 45.79.218.79.', ['Ключ']);
  if (key && key[0]) Keychain.set(KEY, key[0]);
  const who = Keychain.contains(KEY) && (await ask('Проверка', 'Впиши ник и клан любого игрока.', ['Ник', 'Клан']));
  if (who) await QuickLook.present(await answer({ words: who.filter(Boolean), number: 0, versus: false }));
}
Script.complete();
