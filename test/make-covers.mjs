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

// 3) 지구 구출 OX 퀴즈
s = '<rect width="1600" height="900" fill="#0b3b46"/>';
for (let i = 0; i < 90; i++) s += `<circle cx="${(rnd()*1600).toFixed()}" cy="${(rnd()*900).toFixed()}" r="${(rnd()*3+1).toFixed(1)}" fill="#bff5e4" opacity=".5"/>`;
s += '<circle cx="800" cy="450" r="235" fill="#2f9be0"/><g fill="#4cc26b"><path d="M640 300q70-70 150-60q50 30 10 80t-60 90q-60 20-90-30t-10-80Z"/><path d="M850 420q80-50 150 10q30 90-40 160q-70 30-90-50q-60-50-20-120Z"/><path d="M660 540q60-20 80 40t-30 60q-60-30-50-100Z"/></g><g fill="#fff"><circle cx="735" cy="430" r="24"/><circle cx="865" cy="430" r="24"/></g><g fill="#10263b"><circle cx="740" cy="434" r="13"/><circle cx="860" cy="434" r="13"/></g><path d="M750 505q50 48 100 0" fill="none" stroke="#10263b" stroke-width="13" stroke-linecap="round"/>';
s += '<circle cx="330" cy="450" r="150" fill="none" stroke="#3ff0a6" stroke-width="66"/><path d="M1130 310L1410 590M1410 310L1130 590" stroke="#ff4f7e" stroke-width="70" stroke-linecap="round"/>';
out('eco-ox-quiz', s);

// 4) 길 위의 배려 밸런스 게임
s = '<rect width="1600" height="900" fill="#8fd0f5"/><rect y="560" width="1600" height="340" fill="#4a5468"/><rect y="535" width="1600" height="30" fill="#d9dde6"/>';
for (let i = 0; i < 9; i++) s += `<path d="M${120+i*160} 600h90l${(i-4)*22} 300h-${120}Z" fill="#fff"/>`;
s += '<g fill="#fff" opacity=".85"><ellipse cx="280" cy="150" rx="120" ry="38"/><ellipse cx="1330" cy="110" rx="140" ry="42"/></g>';
s += '<path d="M800 690V330" stroke="#24324f" stroke-width="26" stroke-linecap="round"/><path d="M690 700h220" stroke="#24324f" stroke-width="30" stroke-linecap="round"/><g transform="rotate(-6 800 330)"><path d="M470 330H1130" stroke="#24324f" stroke-width="24" stroke-linecap="round"/><circle cx="800" cy="330" r="30" fill="#ffc933"/><g stroke="#24324f" stroke-width="7"><path d="M480 330L380 500M480 330L580 500M1120 330L1020 500M1120 330L1220 500"/></g><path d="M360 500h240q-20 80-120 80t-120-80Z" fill="#ff8a70"/><path d="M1000 500h240q-20 80-120 80t-120-80Z" fill="#3fb37f"/><path d="M480 488q-70-46-56-88q24-40 56-4q32-36 56 4q14 42-56 88Z" fill="#e5383b"/><path d="M1120 385l58 20q2 66-58 92q-60-26-58-92Z" fill="#2f7cf6"/><path d="M1094 440l20 22l36-42" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></g>';
out('care-balance', s);
