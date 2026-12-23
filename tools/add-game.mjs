// 폴더형 게임(index.html + css + js)을 파일 하나로 합쳐 games/{id}.txt 로 넣는다. 원본은 바꾸지 않는다.
// 사용법: node tools/add-game.mjs "게임 폴더" 게임-id
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
const [dir, id] = process.argv.slice(2);
if (!dir || !/^[\w-]{1,64}$/.test(id || '')) { console.error('사용법: node tools/add-game.mjs "게임 폴더" 게임-id(영문·숫자·-)'); process.exit(1); }
const root = path.resolve(dir);
const isLocal = u => !/^(?:[a-z]+:|\/\/|#)/i.test(u);
const warn = [];
const read = u => {
  const f = path.resolve(root, decodeURIComponent(u.split(/[?#]/)[0]));
  if (!f.startsWith(root + path.sep) || !existsSync(f)) { console.error('파일을 찾을 수 없습니다: ' + u); process.exit(1); }
  return readFileSync(f, 'utf8').replace(/^\uFEFF/, '');
};
let html = read('index.html');
html = html.replace(/<link\b[^>]*>/gi, tag => {
  const href = tag.match(/href\s*=\s*["']([^"']+)/i)?.[1];
  if (!/rel\s*=\s*["']?stylesheet/i.test(tag) || !href || !isLocal(href)) return tag;
  const css = read(href);
  for (const m of css.matchAll(/url\(\s*["']?([^"')]+)/g)) if (isLocal(m[1])) warn.push(m[1]);
  return `<style>\n${css}\n</style>`;
});
html = html.replace(/<script\b([^>]*)\bsrc\s*=\s*["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (tag, a, src, b) => {
  if (!isLocal(src)) return tag;
  const js = read(src);
  if (/^\s*import\b[^(]/m.test(js)) warn.push(src + ' (import 사용)');
  if (/\bdefer\b|\basync\b/.test(a + b)) warn.push(src + ' (defer/async: 실행 순서 확인)');
  return `<script${(a + b).replace(/\s*\b(?:defer|async)\b/g, '').trimEnd()}>\n${js.replace(/<\/script/gi, '<\\/script')}\n</script>`;
});
for (const m of html.matchAll(/<(?:img|audio|video|source)\b[^>]*\bsrc\s*=\s*["']([^"']+)/gi)) if (isLocal(m[1])) warn.push(m[1]);
for (const m of html.matchAll(/["'`]([\w./-]+\.(?:png|jpe?g|gif|webp|svg|mp3|wav|ogg|glb|gltf|json))["'`]/gi)) if (isLocal(m[1])) warn.push(m[1]);
// tools/hooks/{id}.js 가 있으면 끝에 덧붙인다(점수 보내기 등)
const hook = new URL(`./hooks/${id}.js`, import.meta.url);
if (existsSync(hook)) html = html.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => `<script>\n${readFileSync(hook, 'utf8')}</script>\n</body>`);
const out = new URL(`../games/${id}.txt`, import.meta.url);
writeFileSync(out, html);
console.log(`저장: games/${id}.txt (${Math.round(Buffer.byteLength(html) / 1024)}KB)`);
if (warn.length) console.log('합치지 못한 항목(직접 확인 필요):\n- ' + [...new Set(warn)].join('\n- '));
console.log('다음: covers/에 표지를 넣고 games.json에 게임 정보를 추가하세요.');
