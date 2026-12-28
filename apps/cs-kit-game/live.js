// 실시간 게임의 화면 위 정보, 조작, 경기 중 문제 풀이.
import { h } from './common.js';
import { WORLDS } from './scenes.js';
import { TEAM } from './stage3d.js';
import { sfx, setSound, soundOn, startBeat, stopBeat } from './sound.js';

const ACTIONS = {
  snow: [['a', '던지기', '눈덩이']], race: [['a', '부스터', '부스터']],
  ice: [['a', '돌진', '돌진'], ['b', '점프']], boss: [['a', '작살', '작살'], ['b', '점프']],
};
const REPEAT = { snow: 430, boss: 490, race: 0, ice: 0 };

export class Live {
  /** me가 -1이면 큰 화면이다. */
  constructor(state, { me, send, bar }) {
    this.game = state.gameId;
    this.round = state.round;
    this.me = me;
    this.send = send;
    this.keys = new Set();
    this.stick = { x: 0, z: 0 };
    this.sent = '';
    this.sentAt = 0;
    this.open = false;
    this.actors = [];
    const play = state.play ?? state.board;
    this.startAt = performance.now() + play.startIn;
    this.endAt = performance.now() + state.left;
    this.el = h('section', { className: `live ${me < 0 ? 'big' : ''}` });
    const canvas = h('canvas', { className: 'world', role: 'img', ariaLabel: `${state.title} 경기 화면` });
    this.pops = h('div', { className: 'pops', role: 'status' });
    this.score = h('div', { className: 'livescore' });
    this.time = h('div', { className: 'livetime' });
    this.intro = h('div', { className: 'intro' }, h('p', {}, `${state.round + 1}/${state.rounds} 라운드`), h('h1', {}, state.roundInfo.title), h('p', { className: 'big' }, state.round ? state.roundInfo.hint : state.how), !state.round && h('p', {}, state.controls), h('strong'));
    this.soundBtn = h('button', { className: 'soundbtn', onclick: () => { setSound(!soundOn()); this.label(); if (soundOn() && this.me < 0) startBeat(); } });
    this.el.append(canvas, h('div', { className: 'livetop' }, this.score, this.time, h('div', { className: 'livebtns' }, this.soundBtn, bar)), this.pops, this.intro);
    this.label();
    if (me >= 0) this.controls(state);
    else { this.board = h('ol', { className: 'liveboard' }); this.el.append(this.board); if (soundOn()) startBeat(); }
    this.ready = false;
    this.pending = { canvas, play };
    this.last = performance.now();
    this.loop = (now) => {
      if (this.over) return;
      requestAnimationFrame(this.loop);
      if (!this.ready) { if (this.el.isConnected) this.boot(); return; }
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      if (this.me >= 0) this.steer(now);
      this.clock(now);
      if (this.world?.f) this.world.tick(now, dt);
    };
    requestAnimationFrame(this.loop);
  }
  boot() {
    this.ready = true;
    const { canvas, play } = this.pending;
    try {
      this.world = new WORLDS[this.game](canvas, { me: this.me, roster: play.roster, round: this.round, pop: (...a) => this.pop(...a) });
    } catch (e) {
      console.error(e);
      this.pops.replaceChildren(h('p', { className: 'bad' }, '이 기기에서는 3D 화면을 열 수 없어요. 문제를 풀어 자리를 지켜 주세요.'));
    }
  }
  label() { this.soundBtn.textContent = soundOn() ? '소리 끄기' : '소리 켜기'; }

  controls(state) {
    this.thumb = h('i');
    this.pad = h('div', { className: 'stick' }, this.thumb);
    this.energy = h('b', {}, '0');
    this.charge = h('button', { className: 'chargebtn', onclick: () => this.toggle(true) }, '문제 풀고 충전');
    this.btns = ACTIONS[this.game].map(([k, name, unit]) => {
      const b = h('button', { className: `act ${k}` }, h('span', {}, name), unit && h('small', {}, unit === name ? '남은 ' : `${unit} `, this.energy));
      const press = (e) => { e.preventDefault(); if (b.setPointerCapture) b.setPointerCapture(e.pointerId); this.fire(k); clearInterval(this.auto); if (k === 'a' && REPEAT[this.game]) this.auto = setInterval(() => this.fire(k), REPEAT[this.game]); };
      b.addEventListener('pointerdown', press);
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => clearInterval(this.auto));
      return b;
    });
    this.panel = h('section', { className: 'quizpanel', hidden: true });
    const zone = h('div', { className: 'zone' }, this.pad);
    let id = null;
    let ox = 0;
    let oy = 0;
    const drag = (e) => {
      if (e.pointerId !== id) return;
      let x = (e.clientX - ox) / 52;
      let z = (e.clientY - oy) / 52;
      const d = Math.hypot(x, z);
      if (d > 1) { x /= d; z /= d; }
      this.stick = { x, z };
      this.thumb.style.transform = `translate(${x * 40}px,${z * 40}px)`;
    };
    zone.addEventListener('pointerdown', (e) => {
      if (id !== null) return;
      e.preventDefault();
      id = e.pointerId;
      zone.setPointerCapture(id);
      const r = zone.getBoundingClientRect();
      ox = e.clientX;
      oy = e.clientY;
      this.pad.style.left = `${ox - r.left}px`;
      this.pad.style.top = `${oy - r.top}px`;
      this.pad.classList.add('on');
      drag(e);
    });
    zone.addEventListener('pointermove', drag);
    for (const t of ['pointerup', 'pointercancel']) zone.addEventListener(t, (e) => { if (e.pointerId !== id) return; id = null; this.stick = { x: 0, z: 0 }; this.thumb.style.transform = ''; this.pad.classList.remove('on'); });
    this.el.append(zone, h('div', { className: 'acts' }, this.btns), this.charge, this.panel);
    this.key = (e) => {
      const typing = e.target.tagName === 'INPUT';
      if (e.type === 'keyup') { this.keys.delete(e.code); return; }
      if (typing) { if (e.code === 'Escape') this.toggle(false); return; }
      if (this.open && /^Digit[1-4]$/.test(e.code)) { this.panel.querySelectorAll('.choices button')[+e.code[5] - 1]?.click(); return; }
      if (e.code === 'KeyQ' && !e.repeat) { this.toggle(!this.open); return; }
      if (e.code === 'Escape') { this.toggle(false); return; }
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
      if (e.code === 'Space') this.fire('a');
      if (/^Shift/.test(e.code) || e.code === 'KeyE') this.fire('b');
      this.keys.add(e.code);
    };
    this.blur = () => this.keys.clear();
    addEventListener('keydown', this.key);
    addEventListener('keyup', this.key);
    addEventListener('blur', this.blur);
    this.quiz(state.quiz);
  }
  fire(k) {
    if (this.open || performance.now() < this.startAt) return;
    if (k === 'a' && this.mine?.energy < 1) { if (performance.now() - (this.nagAt ?? 0) > 1500) { this.nagAt = performance.now(); this.pop('비었어요! 문제를 풀어 충전하세요', 'bad'); } return; }
    this.send({ t: 'play', k });
  }
  toggle(on) {
    if (this.open === on) return;
    this.open = on;
    clearInterval(this.auto);
    this.panel.hidden = !on;
    this.el.classList.toggle('quizzing', on);
    if (!on) document.activeElement?.blur?.();
    this.send({ t: 'play', k: 'quiz', on });
    if (on) this.panel.querySelector('input')?.focus();
  }
  steer(now) {
    const k = (a, b) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0);
    let x = this.stick.x + k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA');
    let z = this.stick.z + k('ArrowDown', 'KeyS') - k('ArrowUp', 'KeyW');
    const d = Math.hypot(x, z);
    if (d > 1) { x /= d; z /= d; }
    if (this.open || now < this.startAt) { x = 0; z = 0; }
    if (this.game === 'boss' && this.world) {
      // 카메라가 도는 만큼 조작 방향도 돌린다.
      const y = this.world.yaw ?? 0;
      [x, z] = [x * Math.cos(y) + z * Math.sin(y), -x * Math.sin(y) + z * Math.cos(y)];
    }
    if (this.world) this.world.input = { x, z };
    const m = { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 };
    const key = `${m.x},${m.z}`;
    // 바뀔 때만 보내되, 전송이 빠졌을 때를 대비해 1초마다 다시 보낸다.
    if (now - this.sentAt < 75 || (key === this.sent && now - this.sentAt < 1000)) return;
    this.sent = key;
    this.sentAt = now;
    this.send({ t: 'play', k: 'move', ...m });
  }
  clock(now) {
    const wait = Math.ceil((this.startAt - now) / 1000);
    if (wait > 0) {
      this.intro.lastChild.textContent = wait <= 3 ? wait : '';
      if (wait !== this.beat && wait <= 3) sfx.tick();
      this.beat = wait;
    } else if (!this.started) { this.started = true; this.intro.remove(); sfx.go(); this.pop('시작!', 'good'); }
    const left = Math.max(0, Math.ceil((this.endAt - Math.max(now, this.startAt)) / 1000));
    if (left === this.left) return;
    this.left = left;
    this.time.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    this.time.classList.toggle('soon', left <= 30);
    if (left === 30 && this.started) { this.pop(this.game === 'snow' ? '남은 30초, 점수 두 배!' : '30초 남았어요!'); if (this.me < 0) startBeat(156); }
    if (left <= 5 && left > 0 && this.started) sfx.tick();
  }
  pop(text, kind = '', small = false) {
    if (small && this.pops.children.length > 1) return;
    const p = h('p', { className: kind }, text);
    this.pops.append(p);
    while (this.pops.children.length > 3) this.pops.firstChild.remove();
    setTimeout(() => p.remove(), small ? 700 : 1700);
  }
  frame(f) {
    if (!this.world) return;
    this.world.frame(f, performance.now());
    const list = this.world.actors;
    this.mine = list[this.me];
    this.hud(f, list);
  }
  hud(f, list) {
    const order = list.map((a, i) => ({ i, v: this.game === 'race' ? (a.extra ? 1e6 - a.extra : a.ts) : a.score })).sort((a, b) => b.v - a.v);
    const rank = order.findIndex((o) => o.i === this.me) + 1;
    const put = (sig, make) => { if (this.sig !== sig) { this.sig = sig; this.score.replaceChildren(...make().filter(Boolean)); } };
    const me = this.mine;
    if (this.game === 'snow') put(`${f.team}|${me?.extra}`, () => [h('b', { style: `background:${TEAM[0]}` }, `산호 ${f.team[0]}`), h('b', { style: `background:${TEAM[1]}` }, `고래 ${f.team[1]}`), me && h('span', {}, `들고 있는 조각 ${me.extra}/6`)]);
    if (this.game === 'boss') put(`${f.hp}|${f.eye}|${me?.score}`, () => [h('div', { className: `hp ${f.eye ? 'open' : ''}` }, h('i', { style: `width:${f.hp / 10}%` }), h('span', {}, f.eye ? '눈이 열렸어요! 공격!' : `크라켄 ${Math.ceil(f.hp / 10)}%`)), me && h('span', {}, `내 피해량 ${me.score}`)]);
    if (this.game === 'ice') put(`${rank}|${me?.score}|${list.length}`, () => (me ? [h('b', {}, `${rank}위`), h('span', {}, `${me.score}점`)] : [h('b', {}, '오래 버텨요')]));
    if (this.game === 'race') put(`${rank}|${me ? Math.round(me.ts / 10) : Math.round(order[0]?.v / 10)}`, () => (me ? [h('b', {}, `${rank}위`), h('span', {}, me.extra ? '도착!' : `남은 거리 ${Math.max(0, Math.round((f.len - me.ts) / 10) * 10)}m`)] : [h('b', {}, `선두 ${Math.min(100, Math.round((Math.max(...list.map((a) => a.ts)) / f.len) * 100))}%`)]));
    if (me && this.energy) {
      this.energy.textContent = me.energy;
      this.charge.classList.toggle('low', me.energy < 2);
    }
    if (this.board) {
      const sig = order.slice(0, 6).map((o) => o.i + ':' + Math.round(list[o.i].score)).join();
      if (sig !== this.boardSig) {
        this.boardSig = sig;
        this.board.replaceChildren(...order.slice(0, 6).map((o) => h('li', { style: `--c:${this.world.color(o.i)}` }, h('span', {}, this.world.name(o.i)), this.game !== 'race' && h('b', {}, list[o.i].score))));
      }
    }
  }
  /** 1초마다, 그리고 답을 낼 때마다 오는 느린 정보. */
  update(state) {
    const play = state.play ?? state.board;
    this.world?.sync(play);
    this.endAt = performance.now() + state.left;
    if (play.startIn) this.startAt = performance.now() + play.startIn;
    if (state.quiz) this.quiz(state.quiz);
  }
  quiz(q) {
    if (q.serial === this.serial) return;
    const first = this.serial === undefined;
    this.serial = q.serial;
    clearTimeout(this.lock);
    const f = q.feedback;
    if (!first && f) {
      if (f.ok) { sfx.ok(); this.pop('정답! 충전 완료', 'good'); } else sfx.no();
    }
    const close = h('button', { className: 'plain back', onclick: () => this.toggle(false) }, '게임으로');
    const ask = () => {
      const reply = (value) => { this.panel.querySelectorAll('.choices button').forEach((b) => { b.disabled = true; }); if (!this.send({ t: 'answer', serial: q.serial, value })) this.serial = null; };
      const input = !q.choices.length && h('input', { id: 'liveanswer', maxLength: 80, autocomplete: 'off', placeholder: '답 입력' });
      this.panel.replaceChildren(h('header', {}, h('h2', {}, q.text), close), input
        ? h('form', { className: 'short', onsubmit: (e) => { e.preventDefault(); if (input.value.trim()) reply(input.value); } }, input, h('button', { className: 'go' }, '확인'))
        : h('div', { className: 'choices' }, q.choices.map((c, i) => h('button', { onclick: () => reply(c) }, h('small', {}, i + 1), c))));
      if (input && this.open) input.focus();
    };
    if (q.lock > 0) {
      this.panel.replaceChildren(h('header', {}, h('h2', {}, `정답은 ${f.answer}`), close), h('p', {}, f.text), f.why && h('p', { className: 'big' }, f.why));
      this.lock = setTimeout(ask, q.lock + 60);
    } else ask();
  }
  dispose() {
    this.over = true;
    clearInterval(this.auto);
    clearTimeout(this.lock);
    stopBeat();
    if (this.key) { removeEventListener('keydown', this.key); removeEventListener('keyup', this.key); removeEventListener('blur', this.blur); }
    this.world?.dispose();
    this.el.remove();
  }
}
