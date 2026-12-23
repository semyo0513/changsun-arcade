// QR 생성기 점검용: index.html의 qrMatrix를 꺼내 여러 길이의 주소를 행렬로 출력
import { readFileSync } from 'node:fs';
const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const src = h.slice(h.indexOf('function qrMatrix'), h.indexOf('function qrSvg'));
const qr = new Function(src + 'return qrMatrix')();
const base = 'https://example.github.io/arcade/#play=';
const list = [1, 5, 20, 40, 60, 80, 100, 120, 140, 160, 174].map(n => base + 'abcdefghij'.repeat(18).slice(0, n));
list.unshift('a', 'https://a.kr/');
console.log(JSON.stringify(list.map(t => ({ t, m: qr(t).map(r => r.map(Number)) }))));
