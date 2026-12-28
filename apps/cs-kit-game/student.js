import { h, show, toast, store, connect, stars, Clock, liveFrame, endLive, podium } from './common.js';
import { setup, playing, playRound, top } from './play.js';
import { enter } from './main.js';

const KEY = 'cs-lab-player';
const clock = new Clock();
let state = null;
let view = '';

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
    else if (m.t === 'kicked') { leave(); toast('방장이 방에서 내보냈어요. 이름을 확인하고 다시 들어와 주세요.'); }
    else if (m.t === 'closed') { leave(); toast('방이 닫혔어요. 함께해서 즐거웠어요!'); }
  },
});

setup({ send, clock });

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
      h('label', { htmlFor: 'name' }, '친구들이 알아볼 수 있는 이름'), name,
      h('button', { className: 'go' }, '입장하기')),
    h('p', {}, '방 번호가 없나요?'), h('button', { type: 'button', className: 'plain', onclick: () => enter('host') }, '게임 만들기')));
  (code.value ? name : code).focus();
}

function render() {
  const s = state;
  const key = [s.phase, s.round, s.gameId].join();
  const fresh = key !== view;
  view = key;
  if (playing(s)) return playRound(s, fresh);
  endLive();
  if (s.phase === 'lobby') {
    return show(h('section', { className: 'wait' },
      h('div', { className: 'helmet' }, h('i')),
      h('h1', {}, s.me.name),
      h('p', { className: 'big' }, '입장했어요! 방장이 시작하면 게임이 열려요.'),
      h('p', {}, `${s.title} · 지금 ${s.count}명`),
      h('div', { className: 'card' }, h('b', {}, '이렇게 해요'), h('p', {}, s.how), s.controls && h('p', {}, s.controls))));
  }
  if (s.phase === 'recap') {
    return show(top(s), h('section', { className: 'wait' },
      h('p', {}, s.roundInfo.title), s.last.stars !== null && stars(s.last.stars, 3), h('h1', {}, s.last.line), h('p', { className: 'big' }, s.last.detail), s.last.top && podium(s.last.top)));
  }
  const m = s.mine;
  show(h('section', { className: 'wait' },
    ...(s.maxStars ? [h('p', {}, '우리 반이 모은 별'), stars(s.stars, s.maxStars), h('h1', {}, `${s.score}점`)] : [h('h1', {}, '수고했어요!'), s.results.map((r, i) => h('p', { className: 'big' }, `${i + 1}라운드: ${r.line}`))]),
    h('div', { className: 'card' }, h('b', {}, '내가 푼 문제'),
      h('p', { className: 'big' }, m.tried ? `${m.tried}문제 중 ${m.firstOk}문제를 첫 번에 맞혔어요.` : '다음에는 문제도 풀어 보세요.'),
      m.learned > 0 && h('p', {}, `두 번 연속 맞혀 완전히 익힌 문제 ${m.learned}개`)),
    h('p', {}, '방장이 다음 게임을 열면 자동으로 이어져요.')));
}
