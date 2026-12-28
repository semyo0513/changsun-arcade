import { enter } from './main.js';
import { h, app, show, toast, store, connect, LABS, labIcon, stars, Clock, path2d, runLive, liveFrame, endLive, preload, podium } from './common.js';

const KEY = 'cs-lab-host';
const clock = new Clock();
let games = [];
let sample = null;
let room = null;
let state = null;
let view = '';
let gameId = null;
let useOwn = false;
let ownText = '';
let creating = false;
let locked = false;
let pass = '';

const send = connect({
  onOpen() { const r = store.get(KEY); if (r) send({ t: 'host', ...r }); },
  onMessage(m) {
    if (m.t === 'hello') { ({ games, sample, locked } = m); if (!store.get(KEY)) choose(); }
    else if (m.t === 'hosting') { room = m; creating = false; view = ''; store.set(KEY, { code: m.code, token: m.token }); }
    else if (m.t === 'frame') liveFrame(m);
    else if (m.t === 'state') { state = m; clock.sync(m.left); render(); }
    else if (m.t === 'report') report(m);
    else if (m.t === 'closed') location.reload();
    else if (m.t === 'error') {
      creating = false;
      app.querySelectorAll('button.go').forEach((b) => { b.disabled = false; });
      toast(m.text);
      if (m.gone) { store.set(KEY, null); choose(); }
    }
  },
});

const ART = {
  snow: '<svg viewBox="0 0 320 170" aria-hidden="true"><rect width="320" height="170" fill="#4f8fdc"/><path d="M0 92L46 40L88 88L140 28L196 90L244 48L320 98V170H0z" fill="#8fbbe8"/><path d="M46 40L60 57L48 62L34 54zM140 28L158 48L142 55L124 46z" fill="#fff"/><path d="M0 118Q90 92 180 116T320 108V170H0z" fill="#eef7ff"/><g><circle cx="72" cy="104" r="21" fill="#fff"/><ellipse cx="76" cy="104" rx="15" ry="13" fill="#173a4c"/><circle cx="73" cy="103" r="3" fill="#fff"/><circle cx="83" cy="103" r="3" fill="#fff"/><path d="M54 122h36l6 34H48z" fill="#ff7a59"/><path d="M88 128l24-16" stroke="#ff7a59" stroke-width="10" stroke-linecap="round"/></g><g><circle cx="256" cy="112" r="19" fill="#fff"/><ellipse cx="252" cy="112" rx="14" ry="12" fill="#173a4c"/><path d="M247 108l6 6m0-6l-6 6" stroke="#fff" stroke-width="2.5"/><path d="M240 128h33l6 30h-45z" fill="#4aa3ff"/></g><path d="M122 104Q170 60 214 96" stroke="#fff" stroke-width="3" stroke-dasharray="3 9" fill="none" stroke-linecap="round"/><g fill="#fff"><circle cx="222" cy="102" r="12"/><circle cx="237" cy="88" r="4"/><circle cx="214" cy="82" r="3"/><circle cx="240" cy="78" r="3"/></g><path d="M160 122l9 11-9 13-9-13z" fill="#35dcc9"/><path d="M190 138l7 8-7 10-7-10z" fill="#ffc52e"/></svg>',
  race: '<svg viewBox="0 0 320 170" aria-hidden="true"><rect width="320" height="170" fill="#0f7f99"/><path d="M0 0H92L142 70L0 128zM320 0H228L178 70L320 128z" fill="#0a5872"/><path d="M142 70h36L300 170H20z" fill="#14657c"/><path d="M142 70L20 170M178 70L300 170" stroke="#5fe0d0" stroke-width="5"/><path d="M160 76v8m0 10v14m0 14v22" stroke="#8ff0ff" stroke-width="5"/><g><ellipse cx="112" cy="132" rx="36" ry="21" fill="#ffd45e"/><circle cx="112" cy="112" r="17" fill="#fff"/><circle cx="112" cy="112" r="12" fill="#173a4c"/><path d="M68 132h-26m26 9H50m18-18H52" stroke="#fff27a" stroke-width="5" stroke-linecap="round"/></g><g><ellipse cx="206" cy="104" rx="24" ry="14" fill="#ff7a59"/><circle cx="206" cy="91" r="11" fill="#fff"/><circle cx="206" cy="91" r="7" fill="#173a4c"/></g><path d="M246 150l-10-18 12-12 18 6 4 18z" fill="#e8765c"/><g fill="#ff9ecb"><path d="M34 60q-10-20 0-34m0 22q12-6 14-20" stroke="#ff9ecb" stroke-width="7" fill="none" stroke-linecap="round"/></g></svg>',
  ice: '<svg viewBox="0 0 320 170" aria-hidden="true"><rect width="320" height="170" fill="#5364bb"/><rect width="320" height="60" y="0" fill="#8f7fc9"/><rect y="78" width="320" height="92" fill="#16387a"/><g stroke="#8cc8ee" stroke-width="2"><path d="M44 96l44-14 40 14-44 16z" fill="#e4f5ff"/><path d="M132 96l44-14 40 14-44 16z" fill="#c9eafd"/><path d="M88 114l44-15 42 15-44 17z" fill="#c9eafd"/><path d="M178 116l44-15 42 15-44 17z" fill="#ff9d7d"/><path d="M42 134l46-16 42 16-46 18z" fill="#e4f5ff"/><path d="M196 152l34 6-10 14-36-4z" fill="#a9d4ee"/></g><path d="M210 114l10 5 4-6 12 7" stroke="#a23c22" stroke-width="3" fill="none"/><g><circle cx="128" cy="62" r="17" fill="#fff"/><ellipse cx="131" cy="62" rx="12" ry="10" fill="#173a4c"/><path d="M114 77h28l4 24h-36z" fill="#7fe3a1"/></g><g transform="rotate(38 236 66)"><circle cx="236" cy="54" r="17" fill="#fff"/><ellipse cx="236" cy="54" rx="12" ry="10" fill="#173a4c"/><path d="M222 69h28l4 24h-36z" fill="#c69bff"/></g><path d="M160 74h34m-28 12h22" stroke="#ffd45e" stroke-width="5" stroke-linecap="round"/></svg>',
  boss: '<svg viewBox="0 0 320 170" aria-hidden="true"><rect width="320" height="170" fill="#15305c"/><circle cx="160" cy="80" r="92" fill="#23508a"/><g fill="none" stroke="#b43674" stroke-width="19" stroke-linecap="round"><path d="M84 160Q34 110 66 58Q80 36 58 20"/><path d="M236 160Q290 112 254 60Q240 36 266 22"/></g><g fill="none" stroke="#8a2459" stroke-width="15" stroke-linecap="round"><path d="M112 162Q88 122 108 96"/><path d="M208 162Q232 122 212 96"/></g><path d="M108 150Q92 26 160 24T212 150z" fill="#a62e6b"/><ellipse cx="160" cy="88" rx="31" ry="25" fill="#fff3c4"/><ellipse cx="160" cy="88" rx="8" ry="20" fill="#1a0616"/><path d="M124 68Q160 48 196 68" stroke="#7a1e4e" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M0 146Q80 132 160 146T320 142V170H0z" fill="#8fb9d6"/><path d="M34 140L112 100" stroke="#dff6ff" stroke-width="5"/><path d="M122 95l-16 0 7 12z" fill="#5fe0d0"/><path d="M286 142L220 106" stroke="#dff6ff" stroke-width="5"/><path d="M210 100l16 1-8 11z" fill="#5fe0d0"/></svg>',
  current: '<svg viewBox="0 0 320 170" aria-hidden="true"><rect width="320" height="170" fill="#0b4a5e"/><path d="M0 130Q80 105 160 132T320 122V170H0z" fill="#0a3546"/><g stroke="#5fe0d0" stroke-width="5" opacity=".55" fill="none"><path d="M52 50L130 38L214 62L276 36M52 50L78 116L160 104L214 62M160 104L250 122L276 36M130 38L160 104"/></g><g fill="#0e6a7e" stroke="#5fe0d0" stroke-width="4"><circle cx="52" cy="50" r="15"/><circle cx="130" cy="38" r="15"/><circle cx="214" cy="62" r="15"/><circle cx="276" cy="36" r="15"/><circle cx="78" cy="116" r="15"/><circle cx="160" cy="104" r="19"/><circle cx="250" cy="122" r="15"/></g><circle cx="160" cy="104" r="9" fill="#ff7a59"/><circle cx="108" cy="44" r="8" fill="#ffd45e"/><circle cx="234" cy="93" r="8" fill="#6fb7ff"/><circle cx="66" cy="84" r="8" fill="#7fe3a1"/></svg>',
  lamp: '<svg viewBox="0 0 320 170" aria-hidden="true"><rect width="320" height="170" fill="#1f3d74"/><path d="M160 46L0 0V74zM160 46L320 0V74z" fill="#ffd45e" opacity=".28"/><path d="M0 138Q80 124 160 138T320 134V170H0z" fill="#12284f"/><path d="M142 60h36l10 82h-56z" fill="#f4efe2"/><path d="M139 84h42l3 20h-48z" fill="#ff7a59"/><rect x="144" y="32" width="32" height="28" rx="4" fill="#ffd45e"/><path d="M138 32L160 14L182 32z" fill="#ff7a59"/><g font-family="Jua,sans-serif" font-size="19" text-anchor="middle"><g fill="#ffd45e"><circle cx="40" cy="128" r="17"/><circle cx="240" cy="128" r="17"/></g><g fill="#0d1f40" stroke="#8fa8d8" stroke-width="2"><circle cx="86" cy="128" r="16"/><circle cx="286" cy="128" r="16"/></g><g fill="#12284f"><text x="40" y="135">8</text><text x="240" y="135">2</text></g><g fill="#c9d6f0"><text x="86" y="135">4</text><text x="286" y="135">1</text></g></g></svg>',
};
const art = (id) => { const d = h('div', { className: 'art' }); d.innerHTML = ART[id]; return d; };

function choose() {
  view = 'choose';
  room = null;
  state = null;
  const own = h('textarea', { id: 'own', value: ownText, rows: 6, oninput: () => { ownText = own.value; }, placeholder: '수도는?\t부산\t서울\t대전\t광주\t2\t서울특별시예요.' });
  const code = h('input', { id: 'pass', type: 'password', autocomplete: 'current-password', value: pass, oninput: () => { pass = code.value; } });
  const make = h('button', { className: 'go', onclick: () => {
    if (!gameId) return toast('먼저 게임을 골라 주세요.');
    if (useOwn && !ownText.trim()) return toast('문제를 붙여넣어 주세요.');
    if (locked && !pass) { toast('선생님 암호를 입력해 주세요.'); return code.focus(); }
    if (creating) return;
    creating = send({ t: 'create', game: gameId, set: useOwn ? ownText : undefined, pass: locked ? pass : undefined });
    make.disabled = creating;
  } }, '게임 개설하기');
  const cards = games.map((g) => h('button', { className: 'game', ariaPressed: String(g.id === gameId), onclick: (e) => {
    gameId = g.id;
    cards.forEach((c) => c.setAttribute('aria-pressed', String(c === e.currentTarget)));
  } }, art(g.id), h('b', {}, g.title, g.live && h('mark', {}, '3D')), h('span', {}, g.tagline), h('small', {}, `${g.people} · ${g.minutes} · ${g.concept}`)));
  const panel = h('div', { hidden: !useOwn }, own,
    h('p', { className: 'help' }, '엑셀이나 구글 시트에서 문제, 보기 1~4, 정답, 해설 순서의 7칸을 복사해 붙여넣으세요. 정답은 번호나 글로 쓰고, 보기를 모두 비우면 단답형이 돼요. 단답형 정답이 여러 개면 / 로 나눠요.'));
  const radio = (label, value) => h('label', { className: 'pick' }, h('input', { type: 'radio', name: 'set', checked: useOwn === value, onchange: () => { useOwn = value; panel.hidden = !value; } }), label);
  show(h('section', { className: 'choose' },
    h('h1', {}, '어떤 게임을 할까요?'),
    h('div', { className: 'games' }, cards),
    h('h2', {}, '풀 문제'),
    h('div', { className: 'sets' }, radio(`${sample.title} (${sample.count}문제)`, false), radio('내 문제 붙여넣기', true)),
    panel, locked && h('label', { className: 'pass' }, '선생님 암호', code), make,
    h('p', {}, h('button', { type: 'button', className: 'plain', onclick: () => enter('student') }, '방 번호로 입장하기'))));
}

const bye = () => { if (confirm('방을 닫을까요? 이름과 풀이 기록이 모두 사라져요.')) { store.set(KEY, null); send({ t: 'close' }); } };

function lobby(fresh) {
  const s = state;
  if (fresh) {
    show(h('section', { className: 'lobby' },
      h('div', { className: 'ticket' },
        h('img', { src: room.qr, alt: '학생 입장 QR 코드' }),
        h('div', {}, h('p', {}, '이 주소로 들어와 방 번호를 입력하세요'), h('p', { className: 'url' }, room.url.replace(/^https?:\/\/|\?.*$/g, '')), h('strong', {}, room.code.slice(0, 3), ' ', room.code.slice(3)))),
      h('div', { className: 'crew' }, h('h2', { className: 'count' }), h('ul', { className: 'names' })),
      h('footer', {},
        h('label', {}, '게임 ', h('select', { id: 'game', onchange: (e) => send({ t: 'game', game: e.target.value }) }, games.map((g) => h('option', { value: g.id }, g.title)))),
        h('span', { className: 'setname' }),
        h('button', { className: 'plain', onclick: bye }, '방 닫기'),
        h('button', { className: 'go start', onclick: () => send({ t: 'start' }) }, '게임 시작'))));
  }
  app.querySelector('#game').value = s.gameId;
  app.querySelector('.setname').textContent = `${s.set.title} · ${s.set.count}문제`;
  const on = s.players.filter((p) => p.online).length;
  app.querySelector('.count').textContent = on ? `참가자 ${on}명` : '참가자를 기다리고 있어요';
  app.querySelector('.start').disabled = !on;
  const list = app.querySelector('.names');
  const sig = JSON.stringify(s.players);
  if (list.dataset.sig === sig) return;
  list.dataset.sig = sig;
  const had = new Set([...list.children].map((li) => li.dataset.id));
  list.replaceChildren(...s.players.map((p) => {
    const li = h('li', { className: `${p.online ? '' : 'away'} ${had.has(p.id) ? '' : 'new'}` }, h('span', {}, p.name), !p.online && h('small', {}, '연결 끊김'),
      h('button', { ariaLabel: `${p.name} 내보내기`, title: '내보내기', onclick: () => { if (confirm(`${p.name} 참가자를 내보낼까요?`)) send({ t: 'kick', id: p.id }); } }, '×'));
    li.dataset.id = p.id;
    return li;
  }));
}

const quit = () => { if (confirm('게임을 멈추고 대기실로 돌아갈까요? 이번 기록은 사라져요.')) send({ t: 'lobby' }); };

const top = () => h('header', { className: 'bar' },
  h('b', {}, state.title), h('span', {}, `${state.round + 1}/${state.rounds} 라운드 · ${state.roundInfo.title}`), h('span', { className: 'small' }, `방 번호 ${state.code}`), clock.el(),
  h('button', { className: 'plain', onclick: () => send({ t: 'skip' }) }, '다음으로'),
  h('button', { className: 'plain', onclick: quit }, '그만하기'));

function render() {
  const s = state;
  const key = [s.phase, s.round, s.gameId].join();
  const fresh = s.phase === 'lobby' ? view !== 'lobby' : key !== view;
  view = s.phase === 'lobby' ? 'lobby' : key;
  if (s.live && s.phase === 'mission') {
    return runLive(s, { me: -1, send, bar: [h('button', { className: 'plain', onclick: () => send({ t: 'skip' }) }, '다음으로'), h('button', { className: 'plain', onclick: quit }, '그만하기')] });
  }
  endLive();
  if (s.live) preload();
  if (s.phase === 'lobby') return lobby(fresh);
  if (s.phase === 'charge') {
    if (fresh) show(top(), h('section', { className: 'power' }, h('h1', {}, '문제를 풀어 전력을 모아요'), h('div', { className: 'meter' }, h('i')), h('strong'), h('p', { className: 'big answered' }), h('div', { className: 'card' }, h('b', {}, `다음 임무: ${s.roundInfo.title}`), h('p', {}, s.roundInfo.hint), h('p', {}, s.how))));
    const pct = Math.min(100, Math.round((s.charged / 1.5) * 100));
    app.querySelector('.meter i').style.width = `${pct}%`;
    app.querySelector('.power strong').textContent = `${pct}%`;
    app.querySelector('.answered').textContent = `지금까지 함께 ${s.answered}번 답했어요`;
    return;
  }
  if (s.phase === 'mission') return s.board.game === 'current' ? sea(fresh) : lights(fresh);
  if (!fresh) return;
  if (s.phase === 'recap') {
    return show(top(), h('section', { className: 'recap' }, s.last.stars !== null && stars(s.last.stars, 3), h('h1', {}, s.last.line), h('p', { className: 'big' }, s.last.detail), s.last.top && podium(s.last.top),
      s.hard ? h('div', { className: 'card' }, h('b', {}, `함께 다시 볼 문제 · 첫 시도 정답률 ${s.hard.rate}%`), h('h2', {}, s.hard.text), h('p', { className: 'answer' }, `정답: ${s.hard.answer}`), s.hard.why && h('p', {}, s.hard.why))
        : h('div', { className: 'card' }, h('b', {}, '이번 라운드에는 처음 푼 문제를 틀린 사람이 없어요.'))));
  }
  show(h('section', { className: 'recap' }, h('p', { className: 'big' }, `${s.title} 완료`), s.maxStars > 0 && stars(s.stars, s.maxStars), h('h1', {}, s.maxStars ? `${s.score}점` : s.results.at(-1).line),
    h('ol', { className: 'rounds' }, s.results.map((r, i) => h('li', {}, h('b', {}, `${i + 1}라운드`), h('span', {}, `${r.line} ${r.stars === null ? r.detail : ''}`), r.stars !== null && stars(r.stars, 3)))),
    h('div', { className: 'card' }, h('b', {}, '방금 여러분이 한 일'), h('p', { className: 'big' }, s.lesson)),
    h('footer', {},
      h('button', { className: 'plain', onclick: bye }, '방 닫기'),
      h('button', { className: 'plain', onclick: () => { if (confirm('학생별 결과가 화면에 나와요. 큰 화면 공유를 끈 뒤 여세요.')) send({ t: 'report' }); } }, '교사용 보고서'),
      h('button', { className: 'go', onclick: () => send({ t: 'lobby' }) }, '같은 참가자로 다음 게임'))));
}

function report(r) {
  const table = (head, rows) => h('div', { className: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, head.map((x) => h('th', {}, x)))), h('tbody', {}, rows.map((row) => h('tr', {}, row.map((x) => h('td', {}, String(x ?? ''))))))));
  const qHead = ['문제', '정답', '푼 사람', '첫 시도 정답률', '많이 고른 오답'];
  const qRows = r.questions.map((q) => [q.text, q.answer, q.tried, q.rate === null ? '아직 안 풂' : `${q.rate}%`, q.wrong]);
  const sHead = ['이름', '답한 횟수', '푼 문제', '첫 시도 정답', '마지막 시도 정답', '익힌 문제', '아직 헷갈리는 문제'];
  const sRows = r.students.map((p) => [p.name, p.answered, p.tried, p.firstOk, p.lastOk, p.learned, p.confused.join(' / ')]);
  // 엑셀이 =, +, -, @로 시작하는 칸을 수식으로 실행하지 않게 앞에 작은따옴표를 붙인다.
  const cell = (v) => { const t = String(v ?? ''); return `"${(/^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`; };
  const save = () => {
    const csv = [sHead, ...sRows, [], qHead, ...qRows].map((row) => row.map(cell).join(',')).join('\r\n');
    const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv' })), download: 'cs-lab-report.csv' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  show(h('section', { className: 'report' }, h('h1', {}, '교사용 보고서'), h('p', {}, '게임 점수가 아니라 문제 풀이 결과예요. 방을 닫으면 사라져요.'),
    h('h2', {}, '다시 가르칠 문제부터'), table(qHead, qRows), h('h2', {}, '학생별'), table(sHead, sRows),
    h('footer', {}, h('button', { className: 'plain', onclick: () => { view = ''; render(); } }, '결과 화면으로'), h('button', { className: 'go', onclick: save }, 'CSV로 내려받기'))));
}

function lights(fresh) {
  const b = state.board;
  if (fresh) show(top(), h('p', { className: 'hint' }, state.roundInfo.hint), h('section', { className: 'teams' }));
  const box = app.querySelector('.teams');
  const sig = JSON.stringify(b.teams);
  if (box.dataset.sig === sig) return;
  box.dataset.sig = sig;
  box.replaceChildren(...b.teams.map((t) => h('article', {}, h('header', {}, h('b', {}, t.name), h('span', {}, `배 ${t.solved}척`)),
    h('strong', {}, t.target), h('div', { className: 'dots' }, [...t.on].map((on, i) => h('i', { className: on === null ? 'fog' : on ? 'on' : '' }, 2 ** i)).reverse()),
    h('p', {}, t.members.join(', ')))));
}

const spots = new Map();
let canvas = null;
function sea(fresh) {
  if (!fresh) { app.querySelector('.tally').textContent = `배달 ${state.board.delivered} / ${state.board.total}`; return; }
  spots.clear();
  canvas = h('canvas', { role: 'img', ariaLabel: '갈림길 지도와 이동 중인 캡슐' });
  show(top(), h('div', { className: 'seabar' }, h('p', { className: 'hint' }, state.roundInfo.hint), h('p', { className: 'tally' }, `배달 0 / ${state.board.total}`)), h('div', { className: 'sea' }, canvas));
  requestAnimationFrame(draw);
}

function draw(time) {
  if (!canvas?.isConnected) return;
  requestAnimationFrame(draw);
  const b = state?.board;
  if (b?.game !== 'current') return;
  const ratio = Math.min(2, devicePixelRatio);
  const { clientWidth: W, clientHeight: H } = canvas;
  if (canvas.width !== Math.round(W * ratio)) canvas.width = Math.round(W * ratio);
  if (canvas.height !== Math.round(H * ratio)) canvas.height = Math.round(H * ratio);
  const c = canvas.getContext('2d');
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, W, H);
  const px = Math.max(60, W * 0.08);
  const py = 62;
  const at = (n) => [px + ((n.x + 0.18) / (b.cols - 0.64)) * (W - px * 2), py + ((n.y + 0.18) / (b.rows - 0.64)) * (H - py * 2)];
  const R = Math.min(26, W / b.cols / 5, H / b.rows / 4.4);
  const label = Math.max(14, Math.min(20, W / b.cols / 8));
  c.lineCap = 'round';
  // 정전 라운드에서는 통로 대신 이름과 막힘만 보여 준다.
  if (!b.dark) for (const [i, j, ok] of b.links) {
    if (!ok) continue;
    c.strokeStyle = 'rgba(95,224,208,.42)';
    c.lineWidth = 7;
    c.beginPath(); c.moveTo(...at(b.nodes[i])); c.lineTo(...at(b.nodes[j])); c.stroke();
  }
  c.textAlign = 'center';
  b.nodes.forEach((n, i) => {
    const [x, y] = at(n);
    const lab = b.labs.indexOf(i);
    const full = n.load >= 3;
    c.beginPath(); c.arc(x, y, R, 0, 7);
    c.fillStyle = full ? '#7d2436' : b.dark ? '#0a3444' : '#0e6a7e';
    c.fill();
    c.lineWidth = lab >= 0 ? 6 : 3;
    c.strokeStyle = full ? '#ff5d73' : lab >= 0 ? LABS[lab].color : b.dark ? '#2c6475' : '#5fe0d0';
    c.stroke();
    c.font = `${label}px Jua, sans-serif`;
    c.fillStyle = n.name ? '#fff' : '#86aab6';
    c.fillText(n.name || '로봇', x, y + R + label + 3);
    if (lab >= 0) { c.fillStyle = LABS[lab].color; c.fillText(LABS[lab].name, x, y - R - 9); }
  });
  const alive = new Set();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const cap of b.caps) {
    alive.add(cap.id);
    const [ax, ay] = at(b.nodes[cap.a]);
    const [bx, by] = at(b.nodes[cap.b]);
    const tx = ax + (bx - ax) * cap.p + (cap.a === cap.b ? (cap.i - Math.min(2, b.nodes[cap.a].load - 1) / 2) * R * 0.75 : 0);
    const ty = ay + (by - ay) * cap.p;
    const s = spots.get(cap.id) ?? { x: tx, y: ty };
    s.x += (tx - s.x) * (calm ? 1 : 0.14);
    s.y += (ty - s.y) * (calm ? 1 : 0.14);
    spots.set(cap.id, s);
    const size = R * 0.85;
    const bob = calm ? 0 : Math.sin(time / 300 + cap.id) * 1.5;
    c.save();
    c.translate(s.x - size / 2, s.y - size / 2 + bob);
    c.scale(size / 24, size / 24);
    c.shadowColor = LABS[cap.dest].color;
    c.shadowBlur = 14;
    c.fillStyle = LABS[cap.dest].color;
    c.fill(path2d[LABS[cap.dest].shape]);
    c.shadowBlur = 0;
    c.lineWidth = 2; c.strokeStyle = '#06202e'; c.stroke(path2d[LABS[cap.dest].shape]);
    c.restore();
  }
  for (const id of spots.keys()) if (!alive.has(id)) spots.delete(id);
}
