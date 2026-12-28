// 심해 연구소(cs-kit-game)를 복사해 apps/cs-kit-game/ 에 넣는다. 원본 폴더는 읽기만 한다.
// 사용법: 원본 폴더에서 npm ci 를 한 뒤  node tools/add-cs-kit.mjs "원본 폴더"
// 새 탭에서 여러 파일로 실행되는 앱이라 add-game.mjs 를 쓰지 않는다.
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const src = path.resolve(process.argv[2] ?? '');
if (!process.argv[2] || !existsSync(path.join(src, 'scripts/build.mjs')) || !existsSync(path.join(src, 'node_modules'))) {
  console.error('사용법: node tools/add-cs-kit.mjs "cs-kit-game 폴더" (먼저 그 폴더에서 npm ci)');
  process.exit(1);
}
const out = fileURLToPath(new URL('../apps/cs-kit-game', import.meta.url));
const tmp = mkdtempSync(path.join(tmpdir(), 'cs-kit-'));
cpSync(src, tmp, { recursive: true, filter: (f) => !/^(node_modules|\.git|dist|\.firebase)$/.test(path.relative(src, f)) });
symlinkSync(path.join(src, 'node_modules'), path.join(tmp, 'node_modules'), 'junction');

// 오락실은 파이어베이스 Hosting이 아니므로 연결 설정을 파일에서 읽게 한다. 이것과 기본 문제만 원본과 다르다.
const boot = path.join(tmp, 'firebase/boot.js');
const code = readFileSync(boot, 'utf8');
if (code.split("'/__/firebase/init.json'").length !== 2) throw new Error('원본이 바뀌었습니다: firebase/boot.js');
writeFileSync(boot, code.replace("'/__/firebase/init.json'", "'./firebase-config.json'"));

// 기본 문제는 오락실용으로 바꾼다. 첫 줄은 제목, 그 아래는 한 줄에 한 문제다.
const [title, ...lines] = readFileSync(new URL('./cs-kit-questions.txt', import.meta.url), 'utf8').trim().split(/\r?\n/);
writeFileSync(path.join(tmp, 'server/questions.js'), `import { parseSet } from './learn.js';
export const SAMPLE_SET = { title: ${JSON.stringify(title)}, questions: parseSet(${JSON.stringify(lines.join('\n'))}).questions };
`);
const { parseSet } = await import(pathToFileURL(path.join(tmp, 'server/learn.js')));
const bad = parseSet(lines.join('\n'));
if (bad.errors?.length || bad.questions.length !== lines.length) throw new Error(`문제 형식 확인: ${JSON.stringify(bad.errors)}`);

execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: tmp, stdio: 'inherit' });
const config = path.join(out, 'firebase-config.json');
if (existsSync(config)) cpSync(config, path.join(tmp, 'dist/firebase-config.json'));
rmSync(out, { recursive: true, force: true });
cpSync(path.join(tmp, 'dist'), out, { recursive: true });
rmSync(tmp, { recursive: true, force: true });
console.log(`저장: apps/cs-kit-game (${readdirSync(out).length}개 항목)`);
if (!existsSync(config)) console.log('다음: 파이어베이스 웹 앱 설정을 apps/cs-kit-game/firebase-config.json 에 넣으세요.');
