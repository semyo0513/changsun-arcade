import { h, app, show, toast, store, connect, LABS, labIcon, stars, Clock, runLive, liveFrame, endLive, preload, podium } from './common.js';
import { setup, playing, playRound } from './play.js';
import { art } from './art.js';
import { seaMap } from './map.js';
import { enter } from './main.js';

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
let myName = '';
let join = true;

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

function choose() {
  view = 'choose';
  room = null;
  state = null;
  const own = h('textarea', { id: 'own', value: ownText, rows: 6, oninput: () => { ownText = own.value; }, placeholder: '수도는?\t부산\t서울\t대전\t광주\t2\t서울특별시예요.' });
  const code = h('input', { id: 'pass', type: 'password', autocomplete: 'current-password', value: pass, oninput: () => { pass = code.value; } });
  const name = h('input', { id: 'name', maxLength: 12, autocomplete: 'off', placeholder: '이름', value: myName, disabled: !join, oninput: () => { myName = name.value; } });
  const joining = h('input', { id: 'join', type: 'checkbox', checked: join, onchange: () => { join = joining.checked; name.disabled = !join; } });
  const make = h('button', { className: 'go', onclick: () => {
    if (!gameId) return toast('먼저 게임을 골라 주세요.');
    if (useOwn && !ownText.trim()) return toast('문제를 붙여넣어 주세요.');
    if (locked && !pass) { toast('선생님 암호를 입력해 주세요.'); return code.focus(); }
    if (join && !name.value.trim()) { toast('내 이름을 입력해 주세요.'); return name.focus(); }
    if (creating) return;
    creating = send({ t: 'create', game: gameId, set: useOwn ? ownText : undefined, pass: locked ? pass : undefined, name: join ? name.value : undefined });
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
    panel, h('h2', {}, '방장도 함께하기'),
    h('div', { className: 'seat' }, h('label', { htmlFor: 'name' }, '내 이름'), name, h('label', { className: 'pick' }, joining, '나도 게임에 참여하기')),
    h('p', { className: 'help' }, '교실 앞 큰 화면에 전체 모습만 띄우려면 참여하기를 끄세요.'),
    locked && h('label', { className: 'pass' }, '선생님 암호', code), make,
    h('p', {}, h('button', { type: 'button', className: 'plain', onclick: () => enter('student') }, '방 번호로 입장하기'))));
}

const bye = () => { if (confirm('방을 닫을까요? 이름과 풀이 기록이 모두 사라져요.')) { store.set(KEY, null); send({ t: 'close' }); } };

function lobby(fresh) {
  const s = state;
  if (fresh) {
    show(h('section', { className: 'lobby' },
      h('div', { className: 'ticket' },
        h('img', { src: room.qr, alt: '학생 입장 QR 코드' }),
        h('div', {}, h('p', {}, '이 주소로 들어와 방 번호를 입력하세요'), h('p', { className: 'url' }, room.url.replace(/^https?:\/\/|\/?\?.*$/g, '')), h('strong', {}, room.code.slice(0, 3), ' ', room.code.slice(3)))),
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
    const li = h('li', { className: `${p.online ? '' : 'away'} ${had.has(p.id) ? '' : 'new'}` }, h('span', {}, p.name), p.host && h('small', {}, '방장'), !p.online && h('small', {}, '연결 끊김'),
      !p.host && h('button', { ariaLabel: `${p.name} 내보내기`, title: '내보내기', onclick: () => { if (confirm(`${p.name} 참가자를 내보낼까요?`)) send({ t: 'kick', id: p.id }); } }, '×'));
    li.dataset.id = p.id;
    return li;
  }));
}

const quit = () => { if (confirm('게임을 멈추고 대기실로 돌아갈까요? 이번 기록은 사라져요.')) send({ t: 'lobby' }); };

const tools = () => [h('button', { className: 'plain', onclick: () => send({ t: 'skip' }) }, '다음으로'), h('button', { className: 'plain', onclick: quit }, '그만하기')];
setup({ send, clock, tools });

const top = () => h('header', { className: 'bar' },
  h('b', {}, state.title), h('span', {}, `${state.round + 1}/${state.rounds} 라운드 · ${state.roundInfo.title}`), h('span', { className: 'small' }, `방 번호 ${state.code}`), clock.el(), tools());

function render() {
  const s = state;
  const key = [s.phase, s.round, s.gameId].join();
  const fresh = s.phase === 'lobby' ? view !== 'lobby' : key !== view;
  view = s.phase === 'lobby' ? 'lobby' : key;
  if (s.self && playing(s)) return playRound(s.self, fresh);
  if (s.live && s.phase === 'mission') return runLive(s, { me: -1, send, bar: tools() });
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
    s.self && h('div', { className: 'card' }, h('b', {}, '내가 푼 문제'), h('p', { className: 'big' }, s.self.mine.tried ? `${s.self.mine.tried}문제 중 ${s.self.mine.firstOk}문제를 첫 번에 맞혔어요.` : '다음에는 문제도 풀어 보세요.')),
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

function sea(fresh) {
  if (!fresh) { app.querySelector('.tally').textContent = `배달 ${state.board.delivered} / ${state.board.total}`; return; }
  show(top(), h('div', { className: 'seabar' }, h('p', { className: 'hint' }, state.roundInfo.hint), h('p', { className: 'tally' }, `배달 0 / ${state.board.total}`)), h('div', { className: 'sea' }, seaMap(() => state.board)));
}
