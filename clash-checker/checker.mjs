// Чекер колоды для Clash Royale: сервер и страница в одном файле.
//   Cloudflare Workers: вставь этот файл в редактор воркера, ключ положи в секрет CR_TOKEN.
//   Свой компьютер: node local.mjs, ключ спросит при первом запуске.
// Сервер только передаёт запросы официальному API и прячет ключ. Поиск идёт в браузере.

const PROXY = 'https://proxy.royaleapi.dev/v1'; // постоянный IP 45.79.218.79, его и указывают в ключе
const TAG = '[0289CGJLPQRUVY]{3,14}';
const ALLOWED = new RegExp(`^(clans|clans/${TAG}/members|players/${TAG}(/battlelog)?)$`);

const json = (data, status) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

async function handle(request, env) {
  const url = new URL(request.url);
  if (request.method !== 'GET') return json({ reason: 'method' }, 405);
  if (url.pathname === '/')
    return new Response(PAGE, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });

  const path = url.pathname.startsWith('/api/') ? url.pathname.slice(5) : '';
  if (!ALLOWED.test(path)) return json({ reason: 'notFound' }, 404);
  const token = (env.CR_TOKEN || '').trim();
  if (!token) return json({ reason: 'noToken' }, 500);

  const query = new URLSearchParams();
  if (path === 'clans') {
    query.set('name', (url.searchParams.get('name') || '').slice(0, 40));
    query.set('limit', '200');
  }
  const target = (env.CR_BASE || PROXY) + '/' + path.replace(/^(clans|players)\/(\w+)/, '$1/%23$2') + (path === 'clans' ? '?' + query : '');
  try {
    const r = await fetch(target, { headers: { authorization: 'Bearer ' + token, accept: 'application/json' } });
    return new Response(r.body, {
      status: r.status,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': r.ok ? 'private, max-age=15' : 'no-store' },
    });
  } catch {
    return json({ reason: 'upstream' }, 502);
  }
}

export default { fetch: handle };

const PAGE = String.raw`<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>Чекер колоды</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#1239a5">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%231239a5'/%3E%3Crect x='9' y='5' width='14' height='20' rx='3' fill='%23fff'/%3E%3Ccircle cx='10' cy='8' r='5' fill='%23c21fdc'/%3E%3C/svg%3E">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Rubik:wght@400;600;800&display=swap">
<style>
:root{color-scheme:dark;--bg:#1239a5;--tray:#1f55d6;--line:#6f9bff;--el:#c21fdc;--ink:#fff;--mute:#c9d8ff}
*{box-sizing:border-box;min-width:0}
[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 Rubik,system-ui,sans-serif}
h1,h2,p,ol,ul{margin:0;padding:0}ol,ul{list-style:none}
.in{max-width:760px;margin:auto;padding:12px 14px}
header{position:sticky;top:0;z-index:2;background:var(--tray);border-bottom:2px solid var(--line)}
form{display:grid;grid-template-columns:1fr 1fr auto auto;gap:8px;align-items:end}
label{font-size:14px;font-weight:600}
input,button{font:inherit;min-height:48px;border-radius:10px}
input{display:block;width:100%;margin-top:3px;padding:0 12px;border:2px solid var(--line);background:#fff;color:#0b1f5c;font-weight:600}
input::placeholder{color:#5d6da0;font-weight:400}
fieldset{display:flex;margin:0;padding:0;border:2px solid var(--line);border-radius:10px;overflow:hidden}
legend{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
fieldset label{flex:1 1 auto;position:relative;font-size:14px}
fieldset input{position:absolute;inset:0;width:100%;height:100%;min-height:0;margin:0;opacity:0;cursor:pointer}
fieldset span{display:grid;place-items:center;min-height:44px;padding:0 7px}
fieldset input:checked+span{background:#fff;color:#0b1f5c}
fieldset input:focus-visible+span{box-shadow:inset 0 0 0 3px var(--el)}
button{border:2px solid var(--line);background:none;color:inherit;padding:0 16px;font-weight:600;cursor:pointer}
form button,.btn{background:var(--el);border-color:#fff;font-weight:800}
.btn{display:inline-grid;place-items:center;min-height:48px;padding:0 16px;border:2px solid #fff;border-radius:10px;text-decoration:none}
#ra,#more{margin-top:12px}
:is(input,button,a):focus-visible{outline:3px solid #fff;outline-offset:2px}
a{color:inherit}
#s{min-height:24px;font-weight:600}
h1{font-size:26px;font-weight:800;line-height:1.1;overflow-wrap:anywhere}
.who{display:flex;flex-wrap:wrap;gap:2px 14px;align-items:baseline;margin:10px 0 2px}
.who span,.mute{color:var(--mute)}
h2{font-size:20px;font-weight:800;margin:26px 0 2px}
.deck{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px;padding:10px;background:var(--tray);border:2px solid var(--line);border-radius:14px}
.deck li{position:relative;aspect-ratio:285/390;border-radius:8px;overflow:hidden}
.deck img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}.deck .ok .no{opacity:0}
.deck .no{display:grid;place-items:center;height:100%;padding:18px 4px 6px;background:#0d2c84;font-size:clamp(11px,3.1vw,15px);font-weight:600;line-height:1.15;text-align:center;overflow-wrap:anywhere;hyphens:auto}
.deck b{position:absolute;left:3px;top:3px;min-width:24px;padding:0 5px;border-radius:12px;background:var(--el);border:1px solid #fff;font-size:15px;line-height:22px;text-align:center}
.deck em{position:absolute;right:3px;top:3px;padding:0 6px;border-radius:8px;background:#fff;color:#0b1f5c;font:600 12px/20px Rubik,system-ui,sans-serif}
.deck .win{outline:3px solid #ffd43b;outline-offset:-1px}
.small{grid-template-columns:repeat(8,1fr);gap:4px;padding:6px}
.small b{min-width:0;padding:0 4px;font-size:11px;line-height:15px}.small em{display:none}
.small .no{padding:14px 1px 2px;font-size:clamp(8px,2vw,11px)}
.facts{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:10px;font-weight:600}
.like{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.like button{min-height:44px;font-size:15px;text-align:left}
.like button[aria-current=true]{background:#fff;color:#0b1f5c}
footer{padding-bottom:30px;font-size:14px;color:var(--mute)}
@media(max-width:680px){form{grid-template-columns:repeat(6,1fr)}form>label{grid-column:span 3}fieldset{grid-column:span 4}form button{grid-column:span 2;padding:0 6px}}
@media(max-width:350px){fieldset,form button{grid-column:1/-1}}
@media(max-height:560px){header{position:static}}
@media(max-height:560px) and (min-width:600px){.deck{grid-template-columns:repeat(8,1fr);gap:4px;padding:6px}}
</style>
</head>
<body>
<header><form class="in" id="f" autocomplete="off">
  <label>Ник соперника<input id="n" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next" maxlength="30" autofocus></label>
  <label>Его клан<input id="c" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" maxlength="30" placeholder="целиком"></label>
  <fieldset id="mode"><legend>Режим</legend>
    <label><input type="radio" name="mode" value="ladder" checked><span>Кубки</span></label><label><input type="radio" name="mode" value="ranked"><span>Рейтинг</span></label><label><input type="radio" name="mode" value="event"><span>Событие</span></label>
  </fieldset>
  <button id="go">Показать</button>
</form></header>
<main class="in">
  <p id="s" role="status">Впиши ник и клан с экрана начала боя и выбери режим. Если клана нет, оставь поле пустым. Если знаешь тег, впиши его в поле ника вместе с #.</p>
  <a id="ra" class="btn" target="_blank" rel="noopener" hidden>Искать ник на RoyaleAPI</a>
  <div id="r"></div>
  <div id="l" hidden><h2>Не тот игрок?</h2><div class="like" id="lb"></div></div>
  <button id="more" hidden></button>
</main>
<footer class="in">Жёлтой рамкой обведены карты, которыми обычно ломают башни. Чекер видит прошлые бои, а не этот: колоду могли сменить. В войне кланов колоды не повторяются, там угадать нельзя.<br>
Материал неофициальный и не одобрен Supercell. Подробнее: <a href="https://supercell.com/en/fan-content-policy/">правила фан-контента</a>.</footer>
<script>
{
const $=id=>document.getElementById(id);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const say=t=>{$('s').textContent=t};
const nf=new Intl.NumberFormat('ru-RU');
const word=(n,a,b,c)=>{const d=n%10,h=n%100;return d===1&&h!==11?a:d>1&&d<5&&(h<12||h>14)?b:c};

const cups=n=>nf.format(n)+' '+word(n,'кубок','кубка','кубков');

/* ---------- сравнение ников: регистр, значки, похожие буквы, опечатки ---------- */
const LOOK={'а':'a','в':'b','е':'e','к':'k','м':'m','н':'h','о':'o','р':'p','с':'c','т':'t','у':'y','х':'x','і':'l','i':'l','1':'l','0':'o'};
const norm=s=>[...String(s).replace(/[™®©]/g,'').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')].map(c=>LOOK[c]||c).join('');
function dist(a,b){
  if(Math.abs(a.length-b.length)>2)return 9;
  let p=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q}
  return p[b.length];
}
/* 4 точно, 3 совпало без регистра и значков, 2 часть ника, 1 опечатка, 0 нет */
function rank(q,s){
  if(q===s)return 4;
  const a=norm(q),b=norm(s); if(!a||!b)return 0;
  if(a===b)return 3;
  if(a.length>1&&b.startsWith(a)||a.length>2&&b.includes(a))return 2;
  return a.length>3&&dist(a,b)<=(a.length>7?2:1)?1:0;
}

/* ---------- запросы ---------- */
async function api(path,signal,again=true){
  let r; try{r=await fetch('api/'+path,{signal})}catch(e){if(e.name==='AbortError')throw e;r={status:0}}
  /* посредник изредка отвечает ошибкой 5xx, со второго раза обычно проходит */
  if(again&&(!r.status||r.status>=500&&r.status!==503)){await new Promise(f=>setTimeout(f,300));return api(path,signal,false)}
  if(!r.status)throw {status:0};
  const j=await r.json().catch(()=>null);
  if(!r.ok)throw {status:r.status,why:((j&&(j.reason||''))+' '+(j&&(j.message||''))).trim()};
  return j;
}
function fail(e){
  if(e&&e.name==='AbortError')return;
  const w=e&&e.why||'';
  say(w.includes('noToken')?'На сервере нет ключа. Добавь секрет CR_TOKEN или файл token.txt, как написано в инструкции.'
    :e.status===403&&/ip/i.test(w)?'Ключ создан для другого IP. Создай новый и укажи в нём IP 45.79.218.79.'
    :e.status===403?'Ключ не подошёл. Проверь, что он вставлен целиком.'
    :e.status===404?'Такого игрока нет. Проверь тег.'
    :e.status===400?'Игра не приняла запрос. Проверь, что в названии клана не меньше 3 букв.'
    :e.status===429?'Слишком много запросов. Подожди полминуты.'
    :e.status===503?'У игры техработы, колоды сейчас не посмотреть.'
    :e.status===0?'Нет связи с сервером. Проверь интернет.':'Не получилось. Попробуй ещё раз.');
}

/* ---------- поиск: клан → участники → ник ---------- */
let ctl=null, job=null;
async function search(name,clan){
  if(ctl)ctl.abort(); ctl=new AbortController();
  const me=job={name,clan,queue:[],found:[],open:null,t:performance.now(),seen:0};
  $('r').replaceChildren(); $('l').hidden=$('more').hidden=$('ra').hidden=true;
  $('ra').href='https://royaleapi.com/player/search/results?q='+encodeURIComponent(name);
  const tag=name.startsWith('#')?name.slice(1).toUpperCase().replace(/O/g,'0'):'';
  if(tag){
    if(!/^[0289CGJLPQRUVY]{3,14}$/.test(tag))return say('В теге есть лишний символ. Бывают только цифры 0, 2, 8, 9 и буквы C G J L P Q R U V Y.');
    say('Открываю профиль…'); return show({tag:'#'+tag,name:''},me);
  }
  if(!name)return say('Впиши ник соперника.');
  if([...clan].length<3){$('ra').hidden=false;return say(clan?'От названия клана нужно хотя бы 3 буквы.':'Без клана игра искать не даёт. Попробуй найти ник на RoyaleAPI, там поиск по их базе.')}
  say('Ищу клан…');
  try{
    const res=await api('clans?name='+encodeURIComponent(clan),ctl.signal);
    me.queue=(res.items||[]).map(c=>({tag:c.tag,name:c.name,members:c.members||0,score:c.clanScore||0,s:Math.min(3,rank(clan,c.name))}))
      .sort((a,b)=>b.s-a.s||b.members-a.members||b.score-a.score);
    if(!me.queue.length){$('ra').hidden=false;return say('Клан не найден. Впиши название как в игре, вместе со знаками вроде _ . $')}
    await scan(me,90);
  }catch(e){fail(e)}
}
const level=x=>(x.on?100:0)+(x.s||0)*10+(x.c||0);
async function scan(me,count,all){
  const part=me.queue.splice(0,count), sig=ctl.signal, same=part.filter(c=>c.s===3).length; let i=0, stop=false, err=null;
  /* соперник сейчас в игре, поэтому тех, кто давно не заходил, ставим ниже */
  const best=()=>me.found.sort((a,b)=>level(b)-level(a)||b.seen-a.seen)[0];
  const open=ok=>{const b=best();if(b&&ok(b)&&!me.manual&&(!me.open||level(b)>me.level)){show(b,me);return true}};
  const wave=end=>Promise.all(Array.from({length:10},async()=>{
    while(i<end&&!stop&&me===job){
      const c=part[i++]; let list;
      try{list=(await api('clans/'+c.tag.slice(1)+'/members',sig)).items||[]}
      catch(e){if(e.name==='AbortError')return; if(e.status===404)continue; err=e; if([403,429,500,503].includes(e.status))stop=true; continue}
      me.seen++;
      for(const m of list){
        const s=rank(me.name,m.name), seen=when(m.lastSeen);
        if(s)me.found.push({tag:m.tag,name:m.name,trophies:m.trophies||0,clan:c.name,s,c:c.s,seen,on:!seen||Date.now()-seen<6*36e5});
      }
      if(!open(b=>b.s>2&&b.on)&&!me.open)say('Ищу ник в кланах: '+me.seen+' из '+part.length+'…');
    }
  }));
  /* сначала кланы с точно таким названием, потом похожие; нашли — дальше не идём */
  for(const [n,enough] of [[Math.max(same,4),x=>x.s>1&&x.c===3],[40,x=>x.s>2&&x.c===2],[part.length,()=>false]]){
    await wave(Math.min(part.length,n)); open(b=>b.c===3&&b.on);
    if(!all&&me.found.some(x=>x.on&&enough(x)))break;
  }
  if(me!==job||sig.aborted)return;
  me.queue.unshift(...part.slice(i)); open(()=>true); likes(me);
  if(!me.found.length){
    $('ra').hidden=false;
    if(err&&(stop||!me.seen))fail(err); else say('Ник «'+me.name+'» не нашёлся в '+me.seen+' '+word(me.seen,'клане','кланах','кланах')+'. Проверь, что ник и клан вписаны целиком, как в игре.');
  }
  $('more').hidden=!me.queue.length; $('more').disabled=false; $('more').textContent='Искать в других кланах';
}
function likes(me){
  const list=me.found.filter((x,i,a)=>a.findIndex(y=>y.tag===x.tag)===i).slice(0,8);
  $('l').hidden=list.length<2;
  $('lb').replaceChildren(...list.map(p=>{
    const b=el('button','',p.name+' · '+p.clan+(p.trophies?' · '+cups(p.trophies):'')+(p.seen?' · входил '+ago(p.seen):''));
    b.type='button'; b.setAttribute('aria-current',String(me.open===p.tag)); b.onclick=()=>{me.manual=true;show(p,me);scrollTo(0,0)}; return b;
  }));
}

/* ---------- игрок и его колоды ---------- */
async function show(p,me){
  me.open=p.tag; me.level=level(p); likes(me);
  const id=p.tag.slice(1), sig=ctl.signal;
  say('Нашёл'+(p.name?' '+p.name:'')+', открываю колоду…');
  try{
    const [pl,log]=await Promise.all([api('players/'+id,sig),api('players/'+id+'/battlelog',sig).catch(e=>{if(e.name==='AbortError')throw e})]);
    if(me!==job||me.open!==p.tag)return;
    me.data=[pl,log]; draw(...me.data);
    if(innerHeight<=560)$('r').scrollIntoView();
    say(p.on===false?'Готово, но он давно не заходил в игру. Скорее всего, это тёзка.':p.s<3?'Готово, но ник совпал не точно. Проверь, он ли это.'
      :'Готово за '+((performance.now()-me.t)/1000).toFixed(1).replace('.',',')+' с');
  }catch(e){if(me===job&&me.open===p.tag)fail(e)}
}
const WIN=new Set(['Hog Rider','Royal Giant','Giant','Golem','Lava Hound','Balloon','X-Bow','Mortar','Miner','Graveyard','Goblin Barrel','Ram Rider','Battle Ram','Royal Hogs','Elixir Golem','Electro Giant','Goblin Giant','Three Musketeers','Wall Breakers','Skeleton Barrel','Goblin Drill']);
/* В истории боёв стоит форма, которую карта реально имела. В профиле — все открытые формы,
   поэтому там угадываем по ячейке: первая — эволюция, вторая — герой, третья — любая. */
function form(c,i,real){
  const v=c.evolutionLevel||0; if(!v||i>2)return '';
  if(real)return v===1?'эво':v===2?'герой':'';
  return i===0?(v&1?'эво':''):i===1?(v&2?'герой':'эво'):v===3?'':v===2?'герой':'эво';
}
function deck(cards,small,real){
  const ol=el('ol',small?'deck small':'deck');
  ol.append(...cards.map((c,i)=>{
    const li=el('li',WIN.has(c.name)?'win':''), f=form(c,i,real), u=c.iconUrls||{};
    const src=(f==='эво'&&u.evolutionMedium)||(f==='герой'&&u.heroMedium)||u.medium||'';
    const name=el('span','no',c.name); li.append(name); /* название видно сразу, картинка ляжет сверху */
    if(/^https:\/\//.test(src)){const im=el('img');im.alt='';im.title=c.name;im.onload=()=>li.classList.add('ok');im.onerror=()=>im.remove();im.src=src;li.append(im)}
    if(c.elixirCost!=null)li.append(el('b','',c.elixirCost));
    if(f)li.append(el('em','',f));
    return li;
  }));
  return ol;
}
const key=cs=>cs.map(c=>c.id||c.name).sort().join();
const when=t=>{const m=/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)/.exec(t||'');return m?Date.UTC(m[1],m[2]-1,m[3],m[4],m[5],m[6]):0};
function ago(t){
  const m=Math.max(0,Math.round((Date.now()-t)/6e4)), h=Math.round(m/60), d=Math.round(h/24);
  return m<60?m+' мин назад':h<48?h+' ч назад':d+' '+word(d,'день','дня','дней')+' назад';
}
/* Режим боя. Драфты и готовые колоды пропускаем: там карты выбирает игра. */
function kind(b){
  const n=b.gameMode&&b.gameMode.name||'', t=b.type||'', s=b.deckSelection||'';
  if(s==='eventDeck')return 'event';
  if(s&&s!=='collection')return '';
  if(t==='boatBattle'||t.startsWith('riverRace'))return 'war';
  return n.startsWith('Ranked')?'ranked':n==='Ladder'?'ladder':'other';
}
function battles(log,tag){
  const out=[];
  for(const b of log){
    const c=kind(b), me=(b.team||[]).find(x=>x.tag===tag)||(b.team||[])[0];
    if(!c||c==='war'||!me||(me.cards||[]).length!==8)continue;
    out.push({c,cards:me.cards,k:key(me.cards),t:when(b.battleTime),tower:(me.supportCards||[])[0]});
  }
  return out.sort((a,b)=>b.t-a.t);
}
const fights=n=>n+' '+word(n,'боя','боёв','боёв');
function facts(cards){
  const e=cards.map(c=>c.elixirCost).filter(x=>x!=null).sort((a,b)=>a-b), p=el('p','facts');
  if(e.length)p.append(el('span','','Средний эликсир '+(e.reduce((a,b)=>a+b,0)/e.length).toFixed(1).replace('.',',')),el('span','','Быстрый круг '+e.slice(0,4).reduce((a,b)=>a+b,0)));
  return p;
}
/* Первой показываем колоду прошлого боя в этом режиме: следующий бой почти всегда с ней же,
   а профиль с ней часто расходится. */
function draw(p,log){
  const r=$('r'), mode=document.querySelector('[name=mode]:checked').value, all=battles(log||[],p.tag), mine=all.filter(b=>b.c===mode), base=mine.length?mine:all;
  const prof=(p.currentDeck||[]).length===8?p.currentDeck:null, pk=prof&&key(prof);
  const sets=new Map(); for(const b of base){const d=sets.get(b.k)||{...b,n:0};d.n++;sets.set(b.k,d)}
  const main=mine.length||!prof?[...sets.values()][0]:null, cards=main?main.cards:prof;
  const who=el('div','who'); who.append(el('h1','',p.name),el('span','',[p.clan&&p.clan.name,p.trophies!=null&&cups(p.trophies)].filter(Boolean).join(' · ')));
  r.replaceChildren(who);
  if(!cards)return r.append(el('p','','Ни боёв, ни колоды в профиле не видно.'));
  const often=d=>'Играл ей '+d.n+' из '+fights(base.length), other=mine.length?'':' в других режимах';
  r.append(el('p','',main?'С ней он был в прошлом бою, '+ago(main.t)+'. '+often(main)+other+'.'
    :(!log?'История боёв не загрузилась':all.length?'В этом режиме он давно не играл':'Последних боёв не видно')+', поэтому это колода из профиля.'),deck(cards,false,!!main));
  const f=facts(cards), tw=main?main.tower:(p.currentDeckSupportCards||[])[0]; if(tw)f.append(el('span','','Башня: '+tw.name)); r.append(f);
  const more=[];
  if(main&&prof&&pk!==main.k&&mode==='ladder')more.push(['Сейчас выбрана в профиле',prof,false]);
  for(const d of [...sets.values()].filter(d=>d!==main&&(main||d.k!==pk)).sort((a,b)=>b.n-a.n||b.t-a.t).slice(0,3))more.push([often(d)+other+', последний раз '+ago(d.t),d.cards,true]);
  if(more.length)r.append(el('h2','','Ещё может выйти с этой'));
  for(const [t,d,real] of more){const l=el('p','mute',t);l.style.marginTop='12px';r.append(l,deck(d,true,real))}
}

/* ---------- форма ---------- */
for(const id of ['n','c'])$(id).addEventListener('focus',()=>$(id).select());
$('n').addEventListener('keydown',e=>{if(e.key==='Enter'&&!$('n').value.trim().startsWith('#')&&!$('c').value.trim()){e.preventDefault();$('c').focus()}});
$('n').addEventListener('input',()=>{if(job&&job.open&&$('c').value.trim()===job.clan)$('c').value=''});
$('f').onsubmit=e=>{e.preventDefault();if(document.activeElement)document.activeElement.blur();scrollTo(0,0);search($('n').value.trim(),$('c').value.trim())};
try{const m=localStorage.getItem('mode'),x=m&&document.querySelector('[name=mode][value="'+m+'"]');if(x)x.checked=true}catch(e){}
$('mode').addEventListener('change',e=>{try{localStorage.setItem('mode',e.target.value)}catch(x){}if(job&&job.data)draw(...job.data)});
$('more').onclick=async()=>{
  const me=job, was=me.found.length, b=$('more'); b.disabled=true; b.textContent='Ищу…';
  await scan(me,40,true).catch(fail);
  if(me===job&&me.open&&me.found.length===was&&!b.hidden)b.textContent='Там его нет. Искать дальше';
};
}
</script>
</body>
</html>`;
