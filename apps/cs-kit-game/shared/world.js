// 서버 규칙과 3D 화면이 함께 쓰는 지형과 움직임.

export const JUMP_MS = 650;
export const SPEED = 7;

const mirror = (list) => list.flatMap((o) => (o.x === 0 && o.z === 0 ? [o] : [o, { ...o, x: -o.x, z: -o.z }]));

export const SNOW = {
  w: 50, d: 32, base: { x: 20.5, r: 4.3 },
  rocks: mirror([
    { x: 0, z: 0, r: 2.6, kind: 'igloo' },
    { x: 7, z: 7.5, r: 1.5, kind: 'ice' }, { x: 7.5, z: -5, r: 1.3, kind: 'pine' },
    { x: 13.5, z: 2.2, r: 1.6, kind: 'ice' }, { x: 13, z: -11, r: 1.4, kind: 'pine' },
    { x: 1.5, z: 11.5, r: 1.6, kind: 'ice' }, { x: 15, z: 11.5, r: 1.3, kind: 'pine' },
  ]),
};
export const BOSS = { inner: 10.4, outer: 22, tentacleR: 8.4 };
export const ICE = { cell: 2.3 };

/** 장애물과 경계 밖으로 밀어낸다. */
export function collide(a, r, map) {
  for (const o of map.rocks ?? []) {
    const dx = a.x - o.x;
    const dz = a.z - o.z;
    const d = Math.hypot(dx, dz) || 0.001;
    if (d < o.r + r) { a.x = o.x + (dx / d) * (o.r + r); a.z = o.z + (dz / d) * (o.r + r); }
  }
  if (map.w) {
    a.x = Math.max(-map.w / 2 + r, Math.min(map.w / 2 - r, a.x));
    a.z = Math.max(-map.d / 2 + r, Math.min(map.d / 2 - r, a.z));
  }
  if (map.outer) {
    const d = Math.hypot(a.x, a.z) || 0.001;
    const to = Math.max(map.inner + r, Math.min(map.outer - r, d));
    if (to !== d) { a.x *= to / d; a.z *= to / d; }
  }
}

export function seeded(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const RACE = { length: 2300, half: 9 };
const STEP = 2;
const tracks = [];
/** 라운드마다 같은 모양이 나오는 협곡 길. 방향이 90도를 넘지 않아 스스로 겹치지 않는다. */
export function track(round) {
  if (tracks[round]) return tracks[round];
  const rng = seeded(71 + round * 13);
  const phase = rng() * 6;
  const pts = [];
  let x = 0;
  let z = 0;
  for (let i = 0; i <= (RACE.length + 160) / STEP; i++) {
    const s = i * STEP;
    const ease = Math.min(1, s / 120);
    const h = ease * (0.95 * Math.sin(s / 95 + phase) + (0.3 + round * 0.12) * Math.sin(s / 38 + phase * 2));
    pts.push({ x, z, h, y: ease * (7 * Math.sin(s / 130) + 3 * Math.sin(s / 57 + phase)) });
    x += Math.sin(h) * STEP;
    z += Math.cos(h) * STEP;
  }
  const rocks = [];
  const pads = [];
  for (let s = 130; s < RACE.length - 40; s += 34 - round * 6) {
    if (rng() < 0.3) pads.push({ s, u: (rng() - 0.5) * 12 });
    else rocks.push({ s, u: (rng() - 0.5) * 14, r: 1.2 + rng() * 0.8 });
  }
  const at = (s, u = 0) => {
    const f = Math.max(0, Math.min(pts.length - 1.001, s / STEP));
    const i = Math.floor(f);
    const k = f - i;
    const a = pts[i];
    const b = pts[i + 1];
    const h = a.h + (b.h - a.h) * k;
    // 진행 방향의 오른쪽이 +u
    return { x: a.x + (b.x - a.x) * k - Math.cos(h) * u, z: a.z + (b.z - a.z) * k + Math.sin(h) * u, y: a.y + (b.y - a.y) * k, h };
  };
  tracks[round] = { rocks, pads, at };
  return tracks[round];
}
