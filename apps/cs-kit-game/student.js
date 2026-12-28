import { enter } from './main.js';
import { h, app, show, toast, store, connect, LABS, labIcon, stars, Clock, runLive, liveFrame, endLive, preload, podium } from './common.js';

const KEY = 'cs-lab-player';
const clock = new Clock();
let state = null;
let view = '';
let picked = null;

const send = connect({
  onOpen() {
    const me = store.get(KEY);
    if (me) send({ t: 'join', ...me });
    else if (!state) entry();
  },
  onMessage(m) {
    if (m.t === 'frame') liveFrame(m);
    else if (m.t === 'state') { state = m; clock.sync(m.left); render(); }
    else if (m.t === 'joined') store.set(KEY, { code: m.code, token: m.token });
    else if (m.t === 'error') { if (m.gone) leave(); toast(m.text); }
    else if (m.t === 'kicked') { leave(); toast('선생님이 방에서 내보냈어요. 이름을 확인하고 다시 들어와 주세요.'); }
    else if (m.t === 'closed') { leave(); toast('방이 닫혔어요. 함께해서 즐거웠어요!'); }
  },
});

function leave() {
  store.set(KEY, null);
  state = null;
  view = '';
  endLive();
  entry();
}

function entry() {
  view = 'entry';
  const preset = new URLSearchParams(location.search).get('code') ?? '';
  const code = h('input', { id: 'code', inputMode: 'numeric', maxLength: 6, placeholder: '000000', autocomplete: 'off', value: preset.replace(/\D/g, '').slice(0, 6), className: 'code' });
  const name = h('input', { id: 'name', maxLength: 12, placeholder: '이름', autocomplete: 'off' });
  const submit = (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.value.trim())) { toast('방 번호 여섯 자리를 입력해 주세요.'); return code.focus(); }
    if (!name.value.trim()) { toast('이름을 입력해 주세요.'); return name.focus(); }
    send({ t: 'join', code: code.value.trim(), name: name.value });
  };
  show(h('section', { className: 'gate' },
    h('h1', {}, '심해 연구소'),
    h('p', {}, '승무원 여러분, 연구소에 불을 켜 주세요.'),
    h('form', { className: 'card', onsubmit: submit },
      h('label', { htmlFor: 'code' }, '방 번호'), code,
      h('label', { htmlFor: 'name' }, '선생님이 알아볼 수 있는 이름'), name,
      h('button', { className: 'go' }, '입장하기')),
    h('p', {}, '방 번호가 없나요?'), h('button', { type: 'button', className: 'plain', onclick: () => enter('host') }, '게임 만들기')));
  (code.value ? name : code).focus();
}

const top = (right) => h('header', { className: 'bar' },
  h('b', {}, state.me.name),
  h('span', {}, state.phase === 'lobby' ? '' : `${state.round + 1}/${state.rounds} 라운드`),
  right ?? clock.el());

function render() {
  const s = state;
  const key = [s.phase, s.round, s.gameId].join();
  const fresh = key !== view;
  view = key;
  if (s.live && s.phase === 'mission') { if (s.play.me >= 0) runLive(s, { me: s.play.me, send }); return; }
  endLive();
  if (s.live) preload();
  if (s.phase === 'charge') return charge(fresh);
  if (s.phase === 'mission') return s.play.watching ? message('자리를 준비하고 있어요', '다음 라운드부터 함께해요.') : s.play.game === 'current' ? current(fresh) : lamp(fresh);
  if (s.phase === 'lobby') {
    return show(h('section', { className: 'wait' },
      h('div', { className: 'helmet' }, h('i')),
      h('h1', {}, s.me.name),
      h('p', { className: 'big' }, '입장했어요! 큰 화면에서 내 이름을 찾아보세요.'),
      h('p', {}, `${s.title} · 지금 ${s.count}명`),
      h('div', { className: 'card' }, h('b', {}, '이렇게 해요'), h('p', {}, s.how), s.controls && h('p', {}, s.controls))));
  }
  if (s.phase === 'recap') {
    return show(top(), h('section', { className: 'wait' },
      h('p', {}, s.roundInfo.title), s.last.stars !== null && stars(s.last.stars, 3), h('h1', {}, s.last.line), h('p', { className: 'big' }, s.last.detail), s.last.top && podium(s.last.top)));
  }
  const m = s.mine;
  show(h('section', { className: 'wait' },
    ...(s.maxStars ? [h('p', {}, '우리 반이 모은 별'), stars(s.stars, s.maxStars), h('h1', {}, `${s.score}점`)] : [h('h1', {}, '수고했어요!'), s.results.map((r, i) => h('p', { className: 'big' }, `${i + 1}라운드: ${r.line}`))]),
    h('div', { className: 'card' }, h('b', {}, '내가 푼 문제'),
      h('p', { className: 'big' }, m.tried ? `${m.tried}문제 중 ${m.firstOk}문제를 첫 번에 맞혔어요.` : '다음에는 문제도 풀어 보세요.'),
      m.learned > 0 && h('p', {}, `두 번 연속 맞혀 완전히 익힌 문제 ${m.learned}개`)),
    h('p', {}, '선생님이 다음 게임을 열면 자동으로 이어져요.')));
}

const message = (title, text) => show(top(), h('section', { className: 'wait' }, h('h1', {}, title), h('p', { className: 'big' }, text)));

let shownQuiz = '';
let lockTimer;
function charge(fresh) {
  const { quiz } = state;
  if (fresh) {
    show(top(), h('section', { className: 'charge' },
      h('div', { className: 'meter' }, h('i')), h('p', { className: 'metertext' }), h('div', { className: 'feedback' }), h('div', { className: 'q' })));
    shownQuiz = '';
  }
  const pct = Math.min(100, Math.round((state.charged / 1.5) * 100));
  app.querySelector('.meter i').style.width = `${pct}%`;
  app.querySelector('.metertext').textContent = `우리 반 전력 ${pct}%`;
  const id = `${quiz.serial}`;
  if (id === shownQuiz) return;
  shownQuiz = id;
  clearTimeout(lockTimer);
  const f = quiz.feedback;
  const old = f && (!fresh);
  app.querySelector('.feedback').replaceChildren(...(old ? [h('div', { className: `note ${f.ok ? 'ok' : 'no'}` },
    h('b', {}, f.ok ? (f.power < 1 ? '다시 풀어서 맞혔어요. 전력 +0.5' : '정답! 전력 +1') : `정답은 ${f.answer}`),
    !f.ok && h('p', {}, f.text),
    !f.ok && f.why && h('p', {}, f.why))] : []));
  const area = app.querySelector('.q');
  const ask = () => {
    const reply = (value) => { area.querySelectorAll('button').forEach((b) => { b.disabled = true; }); if (!send({ t: 'answer', serial: quiz.serial, value })) shownQuiz = ''; };
    if (quiz.choices.length) {
      area.replaceChildren(h('h2', {}, quiz.text), h('div', { className: 'choices' }, quiz.choices.map((c) => h('button', { onclick: () => reply(c) }, c))));
    } else {
      const input = h('input', { id: 'short', maxLength: 80, autocomplete: 'off', placeholder: '답 입력' });
      area.replaceChildren(h('h2', {}, quiz.text), h('form', { className: 'short', onsubmit: (e) => { e.preventDefault(); if (input.value.trim()) reply(input.value); } }, input, h('button', { className: 'go' }, '확인')));
      input.focus();
    }
  };
  if (quiz.lock > 0) {
    area.replaceChildren(h('p', { className: 'locked' }, '해설을 읽어 보세요. 곧 다음 문제가 나와요.'));
    lockTimer = setTimeout(ask, quiz.lock + 60);
  } else ask();
}

const ARROWS = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
function pass(n) {
  const cap = state.play.queue.find((c) => c.id === picked);
  if (!cap) return;
  if (n.cut) return toast('끊긴 통로예요. 다른 길을 찾아보세요.');
  send({ t: 'play', cap: cap.id, to: n.id });
}
function current(fresh) {
  const p = state.play;
  if (!p.queue.some((c) => c.id === picked)) picked = p.queue[0]?.id ?? null;
  const cap = p.queue.find((c) => c.id === picked);
  if (fresh) {
    show(top(), h('p', { className: 'hint' }, state.roundInfo.hint), h('section', { className: 'cross' }), h('div', { className: 'queue' }), h('p', { className: 'tally' }));
    ['left', 'right', 'up', 'down', 'me'].forEach((d) => app.querySelector('.cross').append(h('button', { className: `tile ${d}`, onclick: () => { const n = state.play.near?.find((x) => x.dir === d); if (n) pass(n); } })));
  }
  for (const d of ['left', 'right', 'up', 'down']) {
    const el = app.querySelector(`.tile.${d}`);
    const n = p.near.find((x) => x.dir === d);
    const sig = JSON.stringify([n, cap?.dest]);
    if (el.dataset.sig === sig) continue;
    el.dataset.sig = sig;
    el.hidden = !n;
    if (!n) continue;
    el.className = `tile ${d}${n.cut ? ' cut' : ''}`;
    const far = n.dist && cap ? n.dist[cap.dest] : null;
    el.replaceChildren(
      n.lab >= 0 ? h('span', { className: 'tag' }, labIcon(n.lab, 18), LABS[n.lab].name) : '',
      h('b', {}, n.name),
      n.cut ? h('em', {}, '끊김') : far === null ? '' : h('em', {}, far >= 16 ? '길 모름' : far === 0 ? '도착!' : `${far}칸`));
  }
  const me = app.querySelector('.tile.me');
  me.disabled = true;
  me.replaceChildren(...(cap ? [labIcon(cap.dest, 54), h('b', {}, `${LABS[cap.dest].name}으로`)] : [h('b', {}, '캡슐을 기다려요')]), ...(p.lab >= 0 ? [h('span', { className: 'tag' }, labIcon(p.lab, 16), `여기가 ${LABS[p.lab].name}`)] : []));
  app.querySelector('.queue').replaceChildren(...p.queue.map((c) => h('button', { className: c.id === picked ? 'on' : '', ariaLabel: `${LABS[c.dest].name}으로 가는 캡슐`, onclick: () => { picked = c.id; current(false); } }, labIcon(c.dest, 30), h('i', { style: `width:${100 - c.wait * 100}%` }))));
  app.querySelector('.tally').textContent = `우리 반 배달 ${p.delivered} / ${p.total}`;
}
addEventListener('keydown', (e) => {
  if (state?.phase !== 'mission' || state.play?.game !== 'current' || !state.play.near) return;
  const n = state.play.near.find((x) => ARROWS[x.dir] === e.key);
  if (n && !e.repeat) { e.preventDefault(); pass(n); }
});

let solved = 0;
function lamp(fresh) {
  const p = state.play;
  if (fresh) {
    show(top(), h('p', { className: 'hint' }, state.roundInfo.hint), h('section', { className: 'target' }), h('section', { className: 'lamps' }), h('p', { className: 'tally' }));
    solved = p.solved;
  }
  const target = app.querySelector('.target');
  target.replaceChildren(h('p', {}, `${p.team} 목표`), h('strong', {}, p.target), p.sum === null ? h('p', {}, '합계는 가려져 있어요') : h('p', {}, `지금 합계 ${p.sum}`));
  if (p.solved > solved) { solved = p.solved; target.classList.remove('hit'); void target.offsetWidth; target.classList.add('hit'); }
  const box = app.querySelector('.lamps');
  const sig = JSON.stringify(p.lamps);
  if (box.dataset.sig !== sig || fresh) {
    box.dataset.sig = sig;
    box.replaceChildren(...[...p.lamps].reverse().map((l) => h('button', {
      className: `lamp${l.mine ? ' mine' : ''}${l.on ? ' on' : ''}`, disabled: !l.mine, ariaPressed: l.on === null ? undefined : String(l.on),
      onclick: () => send({ t: 'play', bit: l.bit }),
    }, h('i'), h('b', {}, l.value), h('span', {}, l.mine ? '내 등불' : l.name), h('small', {}, l.on === null ? '안 보임' : l.on ? '켜짐' : '꺼짐'))));
  }
  app.querySelector('.tally').textContent = `우리 조가 안내한 배 ${p.solved}척`;
}
