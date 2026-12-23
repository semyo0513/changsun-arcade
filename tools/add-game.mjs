// 폴더형 게임(index.html + css + js + 그림·소리)을 파일 하나로 합쳐 games/{id}.txt 로 넣는다. 원본은 바꾸지 않는다.
// 사용법: node tools/add-game.mjs "게임 폴더 또는 HTML 파일" 게임-id
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
const [dir, id] = process.argv.slice(2);
if (!dir || !/^[\w-]{1,64}$/.test(id || '')) { console.error('사용법: node tools/add-game.mjs "게임 폴더 또는 HTML 파일" 게임-id(영문·숫자·-)'); process.exit(1); }
const MAX_MB = 10;
const TYPES = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', json: 'application/json', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf' };
const single = /\.html?$/i.test(dir);
const root = path.resolve(single ? path.dirname(dir) : dir);
const isLocal = u => !/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(u);
const warn = [], used = new Map();
const locate = (u, base = root) => {
  const f = path.resolve(base, decodeURIComponent(u.split(/[?#]/)[0]));
  return f.startsWith(root + path.sep) && existsSync(f) ? f : null;
};
const read = u => {
  const f = locate(u);
  if (!f) { console.error('파일을 찾을 수 없습니다: ' + u); process.exit(1); }
  return readFileSync(f, 'utf8').replace(/^\uFEFF/, '');
};
const rel = f => path.relative(root, f).split(path.sep).join('/');
const dataUri = f => `data:${TYPES[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream'};base64,${readFileSync(f).toString('base64')}`;

let html = read(single ? encodeURIComponent(path.basename(dir)) : 'index.html');
const jsText = [html];
html = html.replace(/<link\b[^>]*>/gi, tag => {
  const href = tag.match(/href\s*=\s*["']([^"']+)/i)?.[1];
  if (!/rel\s*=\s*["']?stylesheet/i.test(tag) || !href || !isLocal(href)) return tag;
  const base = path.dirname(locate(href) || root);
  const css = read(href).replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (m, q, u) => {
    if (!isLocal(u)) return m;
    const f = locate(u, base); if (!f) { warn.push(u + ' (CSS에 적혀 있으나 파일이 없음)'); return m; }
    return `url("${dataUri(f)}")`;
  });
  return `<style>\n${css}\n</style>`;
});
html = html.replace(/<script\b([^>]*)\bsrc\s*=\s*["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (tag, a, src, b) => {
  if (!isLocal(src)) return tag;
  const js = read(src); jsText.push(js);
  if (/^\s*import\b[^(]/m.test(js)) warn.push(src + ' (import 사용)');
  if (/\bdefer\b|\basync\b/.test(a + b)) warn.push(src + ' (defer/async: 실행 순서 확인)');
  return `<script${(a + b).replace(/\s*\b(?:defer|async)\b/g, '').trimEnd()}>\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>`;
});

// 그림·소리: 코드에 폴더 이름이나 파일 이름이 나오는 것을 모두 담는다.
const text = jsText.join('\n');
(function walk(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules') continue;
    const f = path.join(d, e.name), r = rel(f);
    if (e.isDirectory()) { walk(f); continue; }
    if (!TYPES[path.extname(f).slice(1).toLowerCase()] || /^package(-lock)?\.json$/.test(e.name)) continue;
    const folder = path.posix.dirname(r) + '/';
    if (text.includes(r) || (folder !== './' && text.includes(folder + '${')) || (folder !== './' && new RegExp(`["'\`]${folder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'\`]`).test(text))) used.set(r, f);
  }
})(root);
for (const m of text.matchAll(/["'`]((?:\.\/)?[\w./-]+\.(?:svg|png|jpe?g|gif|webp|mp3|wav|ogg|m4a))["'`]/gi)) if (isLocal(m[1]) && !locate(m[1])) warn.push(m[1] + ' (코드에 적혀 있으나 파일이 없음)');
if (used.size) {
  // 실행 중에 'assets/...' 를 요청하면 담아 둔 내용으로 바꿔 준다.
  const files = Object.fromEntries([...used].map(([r, f]) => [r, dataUri(f)]));
  const loader = `<script>(function(){var F=${JSON.stringify(files)};
function pick(u){if(typeof u!=='string')return u;var k=u.split(/[?#]/)[0].replace(/^\\.\\//,'');try{k=decodeURIComponent(k)}catch(e){}return Object.prototype.hasOwnProperty.call(F,k)?F[k]:u}
[HTMLImageElement,HTMLMediaElement,HTMLSourceElement].forEach(function(C){var d=Object.getOwnPropertyDescriptor(C.prototype,'src');
Object.defineProperty(C.prototype,'src',{get:d.get,set:function(v){d.set.call(this,pick(v))},configurable:true,enumerable:true})});
var s=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){return s.call(this,n,String(n).toLowerCase()==='src'?pick(v):v)};
var A=window.Audio;window.Audio=function(u){return u===undefined?new A():new A(pick(u))};window.Audio.prototype=A.prototype;
var f=window.fetch;window.fetch=function(u,o){return f.call(window,pick(u),o)};
var x=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(){arguments[1]=pick(arguments[1]);return x.apply(this,arguments)};
})();</script>`;
  // 문서에 바로 적힌 src 는 합칠 때 미리 바꾼다.
  html = html.replace(/(<(?:img|audio|video|source)\b[^>]*?\bsrc\s*=\s*)(["'])([^"']+)\2/gi, (m, a, q, u) => files[u.replace(/^\.\//, '')] ? a + '"' + files[u.replace(/^\.\//, '')] + '"' : m);
  html = /<head\b[^>]*>/i.test(html) ? html.replace(/<head\b[^>]*>/i, m => m + '\n' + loader) : loader + html;
}
// tools/hooks/{id}.js 가 있으면 끝에 덧붙인다(점수 보내기 등)
const hook = new URL(`./hooks/${id}.js`, import.meta.url);
if (existsSync(hook)) html = html.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => `<script>\n${readFileSync(hook, 'utf8')}</script>\n</body>`);
const size = Buffer.byteLength(html);
if (size > MAX_MB * 1024 * 1024) { console.error(`합친 크기가 ${(size / 1048576).toFixed(1)}MB로 ${MAX_MB}MB를 넘습니다. 그림·소리를 줄이거나 링크 방식으로 넣으세요.`); process.exit(1); }
writeFileSync(new URL(`../games/${id}.txt`, import.meta.url), html);
console.log(`저장: games/${id}.txt (${Math.round(size / 1024)}KB, 그림·소리 ${used.size}개 포함)`);
if (warn.length) console.log('직접 확인할 항목:\n- ' + [...new Set(warn)].join('\n- '));
console.log('다음: covers/에 표지를 넣고 games.json에 게임 정보를 추가하세요.');
