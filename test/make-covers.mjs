// 예시 게임 표지(SVG) 생성: node test/make-covers.mjs
import { writeFileSync } from 'node:fs';
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const out = (n, s) => writeFileSync(new URL(`../covers/${n}.svg`, import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900" preserveAspectRatio="xMidYMid slice">${s}</svg>`);

// 1) 유성 피하기
let s = `<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#1b1547"/><stop offset=".62" stop-color="#6a2d80"/><stop offset="1" stop-color="#f0746a"/></linearGradient>
<linearGradient id="t" x2="0" y2="1"><stop stop-color="#ffb347" stop-opacity="0"/><stop offset="1" stop-color="#ffb347"/></linearGradient></defs><rect width="1600" height="900" fill="url(#a)"/>`;
for (let i = 0; i < 130; i++) { const r = (rnd() * 3 + 1.5).toFixed(1); s += `<rect x="${(rnd()*1600).toFixed()}" y="${(rnd()*620).toFixed()}" width="${r}" height="${r}" fill="#fff" opacity="${(rnd()*.7+.3).toFixed(2)}"/>`; }
for (const [x, y, r] of [[1010,250,54],[560,190,34],[1290,420,72],[1460,140,36],[690,430,46],[240,300,40]])
  s += `<g transform="translate(${x} ${y}) rotate(24)"><path d="M${-r} 0L0 ${-r*6}L${r} 0Z" fill="url(#t)"/><circle r="${r}" fill="#7d4a3a"/><circle cx="${-r*.3}" cy="${-r*.25}" r="${r*.27}" fill="#5c3329"/><circle cx="${r*.35}" cy="${r*.3}" r="${r*.18}" fill="#5c3329"/></g>`;
s += `<path d="M0 760Q400 640 820 730T1600 680V900H0Z" fill="#4a2068"/><path d="M0 850Q500 740 960 810T1600 780V900H0Z" fill="#2a1650"/>`;
s += `<g transform="translate(860 590) rotate(14) scale(5)"><path d="M-7 15L0 40L7 15Z" fill="#ffc933"/><path d="M-22 18L0-5L22 18Z" fill="#46d3c2"/><path d="M0-24Q15 0 9 18H-9Q-15 0 0-24Z" fill="#fff"/><circle cy="-2" r="5" fill="#1b1547"/></g>`;
out('meteor-dodge', s);

// 2) 1부터 25까지
s = `<rect width="1600" height="900" fill="#0f7c78"/>`;
const nums = Array.from({length: 60}, (_, i) => i % 25 + 1).sort(() => rnd() - .5);
s += `<g transform="translate(800 450) rotate(-9) translate(-1000 -600)" font-family="Malgun Gothic,Apple SD Gothic Neo,sans-serif" font-weight="700" font-size="92" text-anchor="middle">`;
nums.forEach((n, i) => {
  const x = i % 10 * 200, y = Math.floor(i / 10) * 200, k = i === 35 ? 'hot' : n < 6 ? 'done' : '';
  const [f, e, c] = k === 'hot' ? ['#ffc933', '#c98f0c', '#241a05'] : k ? ['#0b6562', '#0b6562', '#58a39f'] : ['#fff4d2', '#d9b65c', '#123b3a'];
  s += `<rect x="${x+10}" y="${y+26}" width="180" height="172" rx="26" fill="${e}"/><rect x="${x+10}" y="${y+10}" width="180" height="172" rx="26" fill="${f}"/><text x="${x+100}" y="${y+130}" fill="${c}">${k==='hot'?6:n}</text>`;
});
out('one-to-25', s + '</g>');
