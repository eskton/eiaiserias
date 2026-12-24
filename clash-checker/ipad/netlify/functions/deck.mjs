// Сервер для кнопки: получает текст с экрана, отдаёт картинку с колодой.
// Поиск и рисование лежат в public/koloda.js, тот же файл работает и в Scriptable.
// Здесь только замена объектов Scriptable на обычные: сеть, холст, ключ.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';

const ROOT = process.env.LAMBDA_TASK_ROOT || process.cwd();
const CODE = readFileSync(join(ROOT, 'public/koloda.js'), 'utf8');
const run = new (Object.getPrototypeOf(async () => {}).constructor)('env', `with (env) { return (async () => {${CODE}\n})() }`);

/* На сервере нет своих шрифтов. Каждый файл знает часть букв, поэтому перечисляем их все. */
const family = { 400: [], 700: [] };
for (const [dir, fits] of [['rubik', /-(latin|latin-ext|cyrillic|cyrillic-ext)-(400|700)-normal\.woff2$/], ['noto-emoji', /-(400|700)-normal\.woff2$/]]) {
  const path = join(ROOT, 'node_modules/@fontsource', dir, 'files');
  for (const file of readdirSync(path).filter((f) => fits.test(f))) {
    const name = file.replace(/\W/g, '');
    GlobalFonts.registerFromPath(join(path, file), name);
    family[file.match(/-(400|700)-normal/)[1]].push(name);
  }
}

const css = (c) => c.hex + Math.round(c.alpha * 255).toString(16).padStart(2, '0');

class DrawContext {
  set size(s) { this.canvas = createCanvas(s.width, s.height); this.c = this.canvas.getContext('2d'); }
  setFillColor(color) { this.fill = css(color); }
  shape(draw) { this.c.fillStyle = this.fill; this.c.beginPath(); draw(this.c); this.c.fill(); }
  fillRect(r) { this.shape((c) => c.rect(r.x, r.y, r.width, r.height)); }
  fillEllipse(r) { this.shape((c) => c.ellipse(r.x + r.width / 2, r.y + r.height / 2, r.width / 2, r.height / 2, 0, 0, 7)); }
  addPath(p) { this.path = p; }
  fillPath() { const { r, round } = this.path; this.shape((c) => c.roundRect(r.x, r.y, r.width, r.height, round)); }
  setFont(f) { this.font = f; }
  setTextColor(color) { this.ink = css(color); }
  setTextAlignedLeft() { this.align = 'left'; }
  setTextAlignedRight() { this.align = 'right'; }
  setTextAlignedCenter() { this.align = 'center'; }
  drawImageInRect(image, r) { this.c.drawImage(image, r.x, r.y, r.width, r.height); }
  drawTextInRect(text, r) {
    const { c, font } = this, step = font.size * 1.25, fits = (t) => c.measureText(t).width <= r.width;
    c.font = `${font.weight} ${font.size}px ${family[font.weight].join()}`;
    c.fillStyle = this.ink;
    c.textAlign = this.align;
    const lines = [''];
    for (const word of String(text).split(' ')) {
      const last = lines[lines.length - 1], longer = last ? last + ' ' + word : word;
      if (last && !fits(longer) && (lines.length + 1) * step <= r.height + 1) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
    const x = { left: r.x, right: r.x + r.width, center: r.x + r.width / 2 }[this.align];
    lines.forEach((line, i) => {
      let t = line;
      while (t.length > 1 && !fits(t)) t = Array.from(t.replace(/…$/, '')).slice(0, -1).join('') + '…';
      c.fillText(t, x, r.y + font.size * 0.98 + i * step);
    });
  }
  getImage() { return this.canvas; }
}

class Request {
  constructor(url) { this.url = url; }
  async load() {
    const r = await fetch(this.url, { headers: this.headers, signal: AbortSignal.timeout(this.timeoutInterval * 1000) });
    this.response = { statusCode: r.status };
    return r;
  }
  async loadJSON() { return (await this.load()).json(); }
  async loadImage() { return loadImage(Buffer.from(await (await this.load()).arrayBuffer())); }
}

const key = () => (process.env.CR_TOKEN || '').replace(/^\s*Bearer\s+|["'\s]/gi, '');
const icons = new Map();
const files = { cacheDirectory: () => '', joinPath: (a, b) => b, fileExists: (p) => icons.has(p), readImage: (p) => icons.get(p), writeImage: (p, i) => icons.set(p, i) };

async function picture(text) {
  let image;
  await run({
    Request, DrawContext,
    Keychain: { contains: () => !!key(), get: key },
    FileManager: { local: () => files },
    Size: class { constructor(width, height) { Object.assign(this, { width, height }); } },
    Rect: class { constructor(x, y, width, height) { Object.assign(this, { x, y, width, height }); } },
    Color: class { constructor(hex, alpha = 1) { Object.assign(this, { hex, alpha }); } },
    Path: class { addRoundedRect(r, round) { Object.assign(this, { r, round }); } },
    Font: { systemFont: (size) => ({ size, weight: 400 }), boldSystemFont: (size) => ({ size, weight: 700 }) },
    Data: { fromJPEG: (canvas) => ({ toBase64String: () => canvas }) },
    Script: { setShortcutOutput: (canvas) => { image = canvas; }, complete() {} },
    args: { shortcutParameter: text, plainTexts: [] },
    config: { runsInApp: false },
  });
  return image.encode('jpeg', 86);
}

/* Команда присылает JSON с одним полем. Как поле назвали, неважно. */
async function screenText(req) {
  const q = new URL(req.url).searchParams;
  if (q.get('nick')) return [q.get('nick'), q.get('clan')].filter(Boolean).join('\n');
  const body = (await req.text()).trim();
  try {
    const json = JSON.parse(body);
    if (json && typeof json === 'object') return Object.values(json).flat().join('\n');
  } catch { /* пришёл просто текст */ }
  return body;
}

export default async (req) => {
  const text = await screenText(req);
  if (!text) {
    return new Response('Текст с экрана не пришёл. В действии «Получить содержимое URL» должно быть: Метод POST, Тело запроса JSON, поле с переменной «Текст из изображения».', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
  return new Response(await picture(text), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'no-store' } });
};

export const config = { path: '/deck' };
