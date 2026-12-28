// 심해 연구소(cs-kit-game)를 복사해 apps/cs-kit-game/ 에 넣는다. 원본 폴더는 읽기만 한다.
// 사용법: 원본 폴더에서 npm ci 를 한 뒤  node tools/add-cs-kit.mjs "원본 폴더"
// 새 탭에서 여러 파일로 실행되는 앱이라 add-game.mjs 를 쓰지 않는다.
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const src = path.resolve(process.argv[2] ?? '');
if (!process.argv[2] || !existsSync(path.join(src, 'scripts/build.mjs')) || !existsSync(path.join(src, 'node_modules'))) {
  console.error('사용법: node tools/add-cs-kit.mjs "cs-kit-game 폴더" (먼저 그 폴더에서 npm ci)');
  process.exit(1);
}
const out = fileURLToPath(new URL('../apps/cs-kit-game', import.meta.url));
const tmp = mkdtempSync(path.join(tmpdir(), 'cs-kit-'));
cpSync(src, tmp, { recursive: true, filter: (f) => !/^(node_modules|\.git|dist|\.firebase)$/.test(path.relative(src, f)) });
symlinkSync(path.join(src, 'node_modules'), path.join(tmp, 'node_modules'), 'junction');

// 원본은 주소 맨 앞(/)에서 열리지만 오락실에서는 하위 폴더에서 열리므로 경로를 바꾼다.
const swap = (file, ...pairs) => {
  const f = path.join(tmp, file);
  let s = readFileSync(f, 'utf8');
  for (const [a, b] of pairs) {
    if (s.split(a).length !== 2) throw new Error(`원본이 바뀌었습니다. ${file}에서 찾지 못함: ${a}`);
    s = s.replace(a, () => b);
  }
  writeFileSync(f, s);
};
swap('public/index.html', ['"/icon.svg"', '"./icon.svg"'], ['"/font/index.css"', '"./font/index.css"'], ['"/style.css"', '"./style.css"'],
  ['"/student.js"', '"./main.js"'], ['<title>심해 연구소 입장</title>', '<title>심해 연구소 - 창순기획 오락실</title>']);
rmSync(path.join(tmp, 'public/host.html'));
swap('public/scenes.js', ["'/shared/world.js'", "'./shared/world.js'"]);
swap('public/stage3d.js', ["'/three/three.module.js'", "'./three/three.module.js'"]);
// 개설과 참가를 한 주소에서 한다. 고른 역할은 이 탭에만 기억해 새로고침해도 이어진다.
writeFileSync(path.join(tmp, 'public/main.js'), `const KEY = 'cs-lab-mode';
const saved = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
/** 역할을 바꾼다: 'host'는 게임 만들기, 'student'는 참가하기. */
export function enter(role) {
  try { sessionStorage.setItem(KEY, role); } catch { /* 저장이 막힌 브라우저 */ }
  location.assign(location.pathname);
}
// QR로 들어온 사람은 언제나 참가자다.
const role = new URLSearchParams(location.search).has('code') || saved() !== 'host' ? 'student' : 'host';
document.body.className = role;
import(role === 'host' ? './host.js' : './student.js');
`);
swap('public/student.js', ["import { h,", "import { enter } from './main.js';\nimport { h,"],
  ["h('a', { href: '/host' }, '선생님이라면 게임 만들기')", "h('p', {}, '방 번호가 없나요?'), h('button', { type: 'button', className: 'plain', onclick: () => enter('host') }, '게임 만들기')"]);
swap('public/host.js', ["import { h,", "import { enter } from './main.js';\nimport { h,"],
  ["h('a', { href: '/' }, '학생 입장 화면으로')", "h('p', {}, h('button', { type: 'button', className: 'plain', onclick: () => enter('student') }, '방 번호로 입장하기'))"],
  ['new URL(room.url).host)', "room.url.replace(/^https?:\\/\\/|\\?.*$/g, ''))"]);
swap('firebase/host.js', ["'/ticker.js'", "'./ticker.js'"], ['`${location.origin}/?code=${code}`', '`${new URL(\'./\', location.href).href}?code=${code}`']);
swap('firebase/boot.js', ["'/__/firebase/init.json'", "'./firebase-config.json'"]);

execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: tmp, stdio: 'inherit' });
const config = path.join(out, 'firebase-config.json');
if (existsSync(config)) cpSync(config, path.join(tmp, 'dist/firebase-config.json'));
rmSync(out, { recursive: true, force: true });
cpSync(path.join(tmp, 'dist'), out, { recursive: true });
rmSync(tmp, { recursive: true, force: true });
console.log(`저장: apps/cs-kit-game (${readdirSync(out).length}개 항목)`);
if (!existsSync(config)) console.log('다음: 파이어베이스 웹 앱 설정을 apps/cs-kit-game/firebase-config.json 에 넣으세요.');
