// 게임에 참여하는 사람의 화면. 입장한 참가자와 함께 플레이하는 방장이 같이 쓴다.
import { seaMap } from './map.js';
import { h, app, show, toast, LABS, labIcon, runLive, endLive, preload } from './common.js';

let ctx = null;
let state = null;
let picked = null;

/** send: 서버로 보내기, clock: 남은 시간, tools: 방장용 단추를 만드는 함수 */
export const setup = (value) => { ctx = value; };
/** 문제를 풀거나 경기 중이라 참가자 화면이 필요한 때 */
export const playing = (s) => s.phase === 'charge' || s.phase === 'mission';

export function playRound(s, fresh) {
  state = s;
  if (s.live && s.phase === 'mission') { if (s.play.me >= 0) runLive(s, { me: s.play.me, send: ctx.send, bar: ctx.tools?.() }); return; }
  endLive();
  if (s.phase === 'charge') return charge(fresh);
  if (s.play.watching) message('자리를 준비하고 있어요', '다음 라운드부터 함께해요.');
  else if (s.play.game === 'current') current(fresh);
  else lamp(fresh);
}

/** 위쪽 막대. 방장이면 진행 단추가 붙는다. */
export const top = (s) => h('header', { className: 'bar' },
  h('b', {}, s.me.name),
  h('span', {}, `${s.round + 1}/${s.rounds} 라운드`),
  ctx.clock.el(), ctx.tools?.());

const message = (title, text) => show(top(state), h('section', { className: 'wait' }, h('h1', {}, title), h('p', { className: 'big' }, text)));

let shownQuiz = '';
let lockTimer;
function charge(fresh) {
  const { quiz } = state;
  if (fresh) {
    show(top(state), h('section', { className: 'charge' },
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
    const reply = (value) => { area.querySelectorAll('button').forEach((b) => { b.disabled = true; }); if (!ctx.send({ t: 'answer', serial: quiz.serial, value })) shownQuiz = ''; };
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
  ctx.send({ t: 'play', cap: cap.id, to: n.id });
}
function current(fresh) {
  const p = state.play;
  if (!p.queue.some((c) => c.id === picked)) picked = p.queue[0]?.id ?? null;
  const cap = p.queue.find((c) => c.id === picked);
  if (fresh) {
    show(top(state), h('p', { className: 'hint' }, state.roundInfo.hint), h('div', { className: p.map ? 'route' : '' },
      p.map && h('div', { className: 'sea' }, seaMap(() => state.play?.map, p.node)),
      h('div', {}, h('section', { className: 'cross' }), h('div', { className: 'queue' }), h('p', { className: 'tally' }))));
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
    show(top(state), h('p', { className: 'hint' }, state.roundInfo.hint), h('section', { className: 'target' }), h('section', { className: 'lamps' }), h('p', { className: 'tally' }));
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
      onclick: () => ctx.send({ t: 'play', bit: l.bit }),
    }, h('i'), h('b', {}, l.value), h('span', {}, l.mine ? '내 등불' : l.name), h('small', {}, l.on === null ? '안 보임' : l.on ? '켜짐' : '꺼짐'))));
  }
  app.querySelector('.tally').textContent = `우리 조가 안내한 배 ${p.solved}척`;
}
