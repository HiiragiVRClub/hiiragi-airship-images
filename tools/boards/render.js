// お知らせ板・機内誌・バーのメニューの「ページの絵」を作る（2026-12-20、Claude）
//   元の文：boards/src/*.json（言語ごと）　→　絵：boards/<item>/<lang>_*.jpg と boards/info.txt
//   使い方：node tools/boards/render.js            （全部）
//           node tools/boards/render.js notice ja  （お知らせ板の日本語だけ）
//   ワールドは決まった URL を読むので、ファイル名は変えないこと。言語に文が無いときは英語（en）で作る。
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..');
const LANGS = ['ja', 'en', 'ko', 'zh-CN', 'zh-TW', 'de', 'fr', 'es', 'it', 'pt', 'pl'];
const MAG_MAX = 8, BAR_MAX = 2;   // ワールドが URL を持っている見開きの数（増やすときはワールドも作り直す）
const FONT = {
  ja: '"Noto Serif CJK JP","Noto Serif JP",serif', ko: '"Noto Serif CJK KR","Noto Serif KR",serif',
  'zh-CN': '"Noto Serif CJK SC","Noto Serif SC",serif', 'zh-TW': '"Noto Serif CJK TC","Noto Serif TC",serif',
  latin: '"Noto Serif","Noto Serif CJK JP","Noto Serif JP",serif'
};
const css = fs.readFileSync(path.join(__dirname, 'style.css'), 'utf8');
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const br = s => esc(s).replace(/\n/g, '<br>');
const img = p => 'file://' + path.join(ROOT, p);
const pick = (data, lang) => data[lang] || data.en || data.ja;

// 金の線で描いたグラス（バーのメニューの絵の代わり。あとで本物の絵に差しかえ可）
const GLASS = {
  martini: '<path d="M14 18h52L40 46v20M28 66h24" /><circle cx="48" cy="28" r="3.5"/>',
  rocks: '<path d="M18 26h44l-4 40H22z M22 40h36"/><rect x="28" y="44" width="10" height="10" transform="rotate(12 33 49)"/>',
  coupe: '<path d="M14 22c0 16 52 16 52 0z M40 34v32 M28 66h24"/>',
  wine: '<path d="M26 14h28c0 22-6 30-14 30s-14-8-14-30z M40 44v22 M28 66h24"/>',
  highball: '<path d="M24 12h32l-3 56H27z M27 30h26"/><path d="M46 6l-6 30"/>',
  cup: '<path d="M18 30h38v18a19 19 0 0 1-38 0z M56 34h6a7 7 0 0 1 0 14h-6"/><path d="M30 14c-4 6 4 8 0 14 M42 14c-4 6 4 8 0 14"/>',
  bottle: '<path d="M34 8h12v14c8 4 10 10 10 18v28H24V40c0-8 2-14 10-18z M24 46h32"/>',
  pot: '<path d="M18 34h40l-4 30H22z M58 40c10 0 10 14 0 14 M28 34c0-8 20-8 20 0 M38 22v4"/>'
};
const glass = k => `<svg viewBox="0 0 80 80" width="64" height="64" fill="none" stroke="#d6aa5a" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${GLASS[k] || GLASS.coupe}</svg>`;

function doc(lang, body, spread) {
  const ff = FONT[lang] || FONT.latin;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>:root{--ff:${ff}}${css}</style></head><body class="${spread ? 'spread' : ''}">${body}</body></html>`;
}
const frame = '<div class=frame></div><div class="corner c1"></div><div class="corner c2"></div><div class="corner c3"></div><div class="corner c4"></div>';

// ---------- お知らせ板（1 枚 1024x1448） ----------
function notice(d, meta) {
  const ev = (d.events || []).length
    ? d.events.map(e => `<div class=ev><b>${esc(e.when)}　${esc(e.title)}</b>${e.text ? `<p>${br(e.text)}</p>` : ''}</div>`).join('')
    : `<div class="ev none"><p>${br(d.events_none)}</p></div>`;
  const news = (d.news || []).map(n => `<div class=item><span class=d>${esc(n.d)}</span><span>${br(n.t)}</span></div>`).join('');
  return `<style>
.page{background:radial-gradient(ellipse at 50% 30%,#1c1a17 0%,#121110 60%,#0a0a09 100%)}
h1{text-align:center;font-size:30px}.t{text-align:center;font-size:64px;font-weight:700;letter-spacing:.16em;margin-top:8px;line-height:1.2}
.lead{text-align:center;font-size:26px;color:#cdbf9f;margin-top:6px}
.sec{font-family:Cinzel,serif;color:#d6aa5a;font-size:24px;letter-spacing:.3em;margin:34px 0 14px}
.item{display:flex;gap:22px;padding:20px 0;border-bottom:1px dashed #4f4636;font-size:31px;line-height:1.55}
.d{color:#d6aa5a;min-width:112px;font-family:"Cormorant Garamond",serif;font-size:32px;font-weight:600}
.ev{background:rgba(201,163,90,.10);border:1px solid #8c7038;padding:22px 26px;margin-bottom:14px}
.ev b{font-size:33px;color:#f3d79a;line-height:1.4}.ev p{font-size:26px;margin-top:8px;color:#d9ccb0;line-height:1.55}
.ev.none p{margin:0;color:#b9ad93}
</style><div class=page>${frame}<div class=fan></div><h1 class=deco>NOCTURNE · NOTICE</h1><div class=t>${esc(d.title)}</div>${d.lead ? `<div class=lead>${br(d.lead)}</div>` : ''}<div class=rule></div>
<div class=sec>EVENTS</div>${ev}<div class=sec>WHAT'S NEW</div>${news}<div class=foot>${esc(meta.updated)}</div></div>`;
}

// ---------- バー：額の 1 枚（今夜の一杯）と、メニューの見開き ----------
function drink(i) {
  return `<div class=dr><div class=ic>${glass(i.icon)}</div><div><span class=nm>${esc(i.name)}</span>${i.alt ? `<span class=en>${esc(i.alt)}</span>` : ''}${i.tag ? `<span class=tag>${esc(i.tag)}</span>` : ''}<div class=ds>${br(i.desc)}</div></div></div>`;
}
const BAR_CSS = `<style>
.page{background:radial-gradient(ellipse at 50% 20%,#2a1d14 0%,#1a120c 65%,#100a06 100%);display:flex;flex-direction:column;justify-content:center}
h1{text-align:center;font-size:30px}.t{text-align:center;font-size:60px;font-weight:700;letter-spacing:.2em;margin-top:6px;line-height:1.2}
.sub{text-align:center;font-size:24px;color:#cdb68a;margin-top:8px;line-height:1.5}
.sec{text-align:center;font-family:Cinzel,serif;color:#d6aa5a;font-size:25px;letter-spacing:.35em;margin:40px 0 8px}
.dr{display:flex;gap:24px;align-items:center;padding:22px 0;border-bottom:1px solid #4d3a25}
.ic{width:92px;height:92px;border:2px solid #c9a35a;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none;background:rgba(201,163,90,.07)}
.nm{font-size:35px;font-weight:700;color:#f3d79a}.en{font-family:"Cormorant Garamond",serif;font-size:27px;color:#cdb68a;margin-left:12px;font-style:italic}
.ds{font-size:26px;color:#dccbb0;line-height:1.5;margin-top:4px}
.tag{font-size:20px;color:#1a120c;background:#c9a35a;padding:2px 10px;margin-left:12px;border-radius:3px;vertical-align:middle}
.note{font-size:22px;color:#b9a27c;text-align:center;margin-top:26px;line-height:1.5}
</style>`;
function barBoard(d, meta) {
  return `${BAR_CSS}<div class=page>${frame}<div class=fan></div><h1 class=deco>THE NOCTURNE BAR</h1><div class=t>${esc(d.board.title)}</div><div class=sub>${br(d.board.sub)}</div>
${d.board.sections.map(s => `<div class=sec>${esc(s.h)}</div>${s.items.map(drink).join('')}`).join('')}${d.board.note ? `<div class=note>${br(d.board.note)}</div>` : ''}</div>`;
}
function barSpread(d, sp) {
  const half = (p, side) => `<div class="half ${side}"><div class=page>${frame}${p.top ? `<div class=fan></div><h1 class=deco>THE NOCTURNE BAR</h1><div class=t>${esc(p.title)}</div>${p.sub ? `<div class=sub>${br(p.sub)}</div>` : ''}` : ''}
${p.sections.map(s => `<div class=sec>${esc(s.h)}</div>${s.items.map(drink).join('')}`).join('')}${p.note ? `<div class=note>${br(p.note)}</div>` : ''}</div></div>`;
  return BAR_CSS + half(sp.left, 'L') + half(sp.right, 'R');
}

// ---------- 機内誌（見開き 2048x1448） ----------
const MAG_CSS = `<style>
.page{background:#efe6d6;color:#120c07;padding:84px 86px}
.page.dark{background:#0d1424;color:#efe3c8;font-weight:400}
.page:not(.dark){font-weight:700}
.page:not(.dark) h2{font-weight:700}
.kick{font-family:Cinzel,serif;color:#6e4a12;font-size:22px;letter-spacing:.32em}
.dark .kick{color:#d6aa5a}
h2{font-size:54px;line-height:1.35;margin:14px 0 26px;font-weight:700}
h3{font-size:34px;margin:0 0 10px;color:#4a2e0c}
.dark h3{color:#f1d396}
p{font-size:31px;line-height:1.85;margin-bottom:18px;text-align:justify}
.lead{font-size:34px;line-height:1.7;color:#2a1d10;margin-bottom:26px}
.dark .lead{color:#d9ccb0}
.pn{position:absolute;bottom:44px;font-family:"Cormorant Garamond",serif;font-size:26px;color:#5a4630}.L .pn{left:86px}.R .pn{right:86px}
.ph{position:absolute;inset:0;background-size:cover;background-position:center}
.cap{position:absolute;left:60px;bottom:60px;right:60px;font-size:24px;color:#fff;text-shadow:0 2px 6px #000;line-height:1.5}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:28px 30px;margin-top:10px}
.gi .im{height:270px;background-size:cover;background-position:center;border:1px solid #9c8458}
.gi b{display:block;font-size:31px;margin:10px 0 4px;color:#140d06}.gi span{font-size:25px;line-height:1.6;color:#2a1d10}
.toc li{list-style:none;display:flex;gap:22px;font-size:32px;padding:18px 0;border-bottom:1px solid #a8946c;line-height:1.4}
.toc li span{font-family:"Cormorant Garamond",serif;font-size:38px;color:#6e4a12;font-weight:700;min-width:64px}
.sig{margin-top:26px;font-size:26px;color:#4a2e0c;text-align:right}
.box{border:2px solid #9c7a38;padding:26px 30px;margin-top:16px;background:rgba(201,163,90,.08)}
.floor{display:flex;gap:22px;padding:26px 0;border-bottom:1px solid #a8946c}
.floor .fl{font-family:Cinzel,serif;font-size:26px;color:#6e4a12;min-width:110px;padding-top:4px}
.floor div{font-size:28px;line-height:1.65}
.floor b{font-size:33px;display:block;color:#140d06}
</style>`;
function magCover(d) {
  return `<div class="page dark" style="padding:0"><div class=ph style="background-image:url(${img(d.image)});bottom:348px"></div>
<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(13,20,36,.6) 0%,transparent 24%,transparent 60%,#0d1424 76%)"></div>
<div style="position:absolute;top:56px;width:100%;text-align:center"><div style="font-family:Cinzel,serif;font-size:118px;letter-spacing:.14em;color:#f1d396;text-shadow:0 3px 12px #000">NOCTURNE</div>
<div style="font-size:28px;letter-spacing:.4em;margin-top:-4px">${esc(d.masthead)}</div></div>
<div style="position:absolute;top:250px;right:64px;font-family:'Cormorant Garamond',serif;font-size:28px;color:#f1d396;text-align:right;line-height:1.2">${br(d.issue)}</div>
<div style="position:absolute;left:76px;right:76px;bottom:92px"><div class=kick>FEATURE</div><h2 style="font-size:58px;margin:10px 0 22px">${br(d.headline)}</h2>
${d.lines.map(l => `<div style="font-size:28px;padding:9px 0;border-top:1px solid #3c475e"><span style="color:#d6aa5a;font-family:'Cormorant Garamond',serif;font-size:32px;margin-right:16px;font-weight:600">${esc(l.n)}</span>${esc(l.t)}</div>`).join('')}</div>
<div class=frame style="border-color:rgba(201,163,90,.6)"></div></div>`;
}
function magPage(p, side, no) {
  let inner = '';
  if (p.type === 'cover') return `<div class="half ${side}">${magCover(p)}</div>`;
  if (p.type === 'photo') return `<div class="half ${side}"><div class=page style="padding:0"><div class=ph style="background-image:url(${img(p.image)})"></div>${p.caption ? `<div class=cap>${br(p.caption)}</div>` : ''}</div></div>`;
  if (p.type === 'toc') inner = `<div class=kick>CONTENTS</div><h2>${br(p.title)}</h2><ul class=toc>${p.items.map(i => `<li><span>${esc(i.n)}</span>${esc(i.t)}</li>`).join('')}</ul>${p.greeting ? `<div class=box><h3>${esc(p.greeting.h)}</h3><p style="margin:0">${br(p.greeting.t)}</p><div class=sig>${esc(p.greeting.sig)}</div></div>` : ''}`;
  if (p.type === 'text') inner = `${p.kick ? `<div class=kick>${esc(p.kick)}</div>` : ''}${p.title ? `<h2>${br(p.title)}</h2>` : ''}${p.lead ? `<div class=lead>${br(p.lead)}</div>` : ''}${(p.body || []).map(b => b.h ? `<h3>${esc(b.h)}</h3><p>${br(b.t)}</p>` : `<p>${br(b)}</p>`).join('')}`;
  if (p.type === 'grid') inner = `${p.kick ? `<div class=kick>${esc(p.kick)}</div>` : ''}${p.title ? `<h2 style="font-size:46px;margin-bottom:18px">${br(p.title)}</h2>` : ''}<div class=grid>${p.items.map(i => `<div class=gi><div class=im style="background-image:url(${img(i.image)})"></div><b>${esc(i.name)}</b><span>${br(i.t)}</span></div>`).join('')}</div>${p.note ? `<p style="font-size:23px;margin-top:22px;color:#3e2e1c">${br(p.note)}</p>` : ''}`;
  if (p.type === 'floors') inner = `${p.kick ? `<div class=kick>${esc(p.kick)}</div>` : ''}<h2>${br(p.title)}</h2>${p.items.map(i => `<div class=floor><span class=fl>${esc(i.fl)}</span><div><b>${esc(i.name)}</b>${br(i.t)}</div></div>`).join('')}`;
  return `<div class="half ${side}"><div class="page${p.dark ? ' dark' : ''}">${inner}${no ? `<div class=pn>${no}</div>` : ''}</div></div>`;
}
function magSpread(sp, i) { return MAG_CSS + magPage(sp.left, 'L', i * 2 || '') + magPage(sp.right, 'R', i * 2 + 1); }

// ---------- 書き出し ----------
async function main() {
  const only = process.argv[2], onlyLang = process.argv[3];
  const src = n => JSON.parse(fs.readFileSync(path.join(ROOT, 'boards/src', n + '.json'), 'utf8'));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 2048, height: 1448 } });
  const tmp = path.join(require('os').tmpdir(), 'hf_board.html');
  async function shot(html, lang, out, spread) {
    fs.writeFileSync(tmp, doc(lang, html, spread));
    await page.setViewportSize({ width: spread ? 2048 : 1024, height: 1448 });
    await page.goto('file://' + tmp); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(150);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await page.screenshot({ path: out, type: 'jpeg', quality: 88 });
    console.log('  ' + path.relative(ROOT, out));
  }
  const info = {};
  for (const item of ['notice', 'bar', 'mag']) {
    if (only && only !== item) continue;
    const data = src(item), meta = data.meta || {};
    for (const lang of LANGS) {
      if (onlyLang && onlyLang !== lang) continue;
      const d = pick(data, lang), L = d === data[lang] ? lang : (data.en ? 'en' : 'ja');
      const dir = path.join(ROOT, 'boards', item);
      if (item === 'notice') await shot(notice(d, meta), L, path.join(dir, `${lang}.jpg`));
      if (item === 'bar') { await shot(barBoard(d, meta), L, path.join(dir, `${lang}_board.jpg`)); for (let i = 0; i < Math.min(d.spreads.length, BAR_MAX); i++) await shot(barSpread(d, d.spreads[i]), L, path.join(dir, `${lang}_s${i + 1}.jpg`), true); info.bar = Math.min(d.spreads.length, BAR_MAX); }
      if (item === 'mag') { for (let i = 0; i < Math.min(d.spreads.length, MAG_MAX); i++) await shot(magSpread(d.spreads[i], i), L, path.join(dir, `${lang}_s${i + 1}.jpg`), true); info.mag = Math.min(d.spreads.length, MAG_MAX); info.issue = meta.issue || ''; }
    }
  }
  await browser.close();
  // info.txt：ワールドが最初に読む（見開きの数・号）。部分だけ作ったときは前の値を残す
  const ip = path.join(ROOT, 'boards/info.txt'); const old = {};
  if (fs.existsSync(ip)) for (const l of fs.readFileSync(ip, 'utf8').split('\n')) { const m = l.match(/^(\w+)=(.*)$/); if (m) old[m[1]] = m[2]; }
  Object.assign(old, info);
  fs.writeFileSync(ip, Object.entries(old).map(([k, v]) => `${k}=${v}`).join('\n') + '\n');
}
main().catch(e => { console.error(e); process.exit(1); });
