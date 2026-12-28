/** 화면 요소를 만든다. 글은 항상 글자로만 넣으므로 이름에 태그를 써도 실행되지 않는다. */
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

export const app = document.getElementById('app');
export const show = (...kids) => app.replaceChildren(...kids);

let toastTimer;
export function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 3200);
}

export const store = {
  get(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { v ? sessionStorage.setItem(k, JSON.stringify(v)) : sessionStorage.removeItem(k); } catch { /* 저장이 막힌 브라우저 */ } },
};

/** 배포본에서는 build가 net.js를 파이어베이스용으로 바꾼다. */
export { connect } from './net.js';

export const LABS = [
  { name: '산호동', color: '#ff7a59', shape: 'circle' },
  { name: '고래동', color: '#6fb7ff', shape: 'square' },
  { name: '진주동', color: '#ffd45e', shape: 'triangle' },
  { name: '해초동', color: '#7fe3a1', shape: 'star' },
];

const PATHS = {
  circle: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20z',
  square: 'M3 3h18v18H3z',
  triangle: 'M12 2l11 20H1z',
  star: 'M12 1l3.3 7.3 7.9.8-6 5.3 1.8 7.8-7-4.1-7 4.1 1.8-7.8-6-5.3 7.9-.8z',
};
export const path2d = Object.fromEntries(Object.entries(PATHS).map(([k, v]) => [k, new Path2D(v)]));

export function labIcon(i, size = 24) {
  const box = h('span', { className: 'lab', style: `width:${size}px;height:${size}px`, title: LABS[i].name });
  box.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${PATHS[LABS[i].shape]}" fill="${LABS[i].color}"/></svg>`;
  return box;
}

export const stars = (n, max) => h('span', { className: 'stars', role: 'img', ariaLabel: `별 ${max}개 중 ${n}개` },
  Array.from({ length: max }, (_, i) => h('i', { className: i < n ? 'on' : '' }, '★')));

/** 3D 도구는 용량이 커서 실시간 게임을 할 때만 불러온다. */
let live = null;
let loading = null;
export const preload = () => (loading ??= import('./live.js').catch(() => { loading = null; }));
export async function runLive(state, options) {
  const key = `${state.gameId}${state.round}`;
  if (live?.key === key) { live.it?.update(state); return; }
  endLive();
  const slot = (live = { key });
  show(h('section', { className: 'wait' }, h('h1', {}, '3D 세계를 여는 중이에요')));
  const mod = await preload();
  if (live !== slot) return;
  if (!mod) { live = null; show(h('section', { className: 'wait' }, h('h1', {}, '게임을 불러오지 못했어요. 새로고침해 주세요.'))); return; }
  slot.it = new mod.Live(state, options);
  show(slot.it.el);
}
export const liveFrame = (f) => live?.it?.frame(f);
export function endLive() { live?.it?.dispose(); live = null; }

/** 순위. 결과 화면에서 쓴다. */
export const podium = (top) => h('ol', { className: 'podium' }, top.map((p, i) => h('li', {}, h('b', {}, p.place ?? i + 1), h('span', {}, p.name), h('em', {}, typeof p.score === 'number' ? `${p.score}점` : p.score))));

/** 서버가 보낸 남은 시간을 화면에서 이어서 센다. */
export class Clock {
  constructor() { this.end = 0; this.els = []; setInterval(() => this.paint(), 200); }
  sync(left) { this.end = left ? performance.now() + left : 0; this.paint(); }
  el() { const e = h('span', { className: 'clock' }); this.els = [...this.els.filter((x) => x.isConnected), e]; return e; }
  paint() {
    const s = Math.max(0, Math.ceil((this.end - performance.now()) / 1000));
    for (const e of this.els) {
      e.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      e.classList.toggle('soon', s <= 10);
    }
  }
}
