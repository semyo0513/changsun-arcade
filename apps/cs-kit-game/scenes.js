// 게임별 3D 세계. 서버가 보낸 위치를 매 화면마다 부드럽게 이어 그린다.
import { THREE, Stage, Crew, Burst, Drift, TEAM, suit, merge, many, put, paint, ball, box, cone, tube, Tag } from './stage3d.js';
import { SNOW, BOSS, ICE, SPEED, RACE, collide, track, seeded } from './shared/world.js';
import { sfx } from './sound.js';

const F = { stun: 1, quiz: 2, guard: 4, fast: 8, triple: 16, shield: 32, air: 64, gone: 128, dash: 256, done: 512 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const near = (from, to, dt, k) => from + (to - from) * (1 - Math.exp(-dt * k));
const turn = (from, to, dt, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * (1 - Math.exp(-dt * k));
const NIGHT = { sky: ['#2d6fd4', '#a9dcff', '#cfe6ff'], fog: ['#c9e6ff', 50, 160], sun: '#ffe9c4', light: 3.3, ambient: 2.3, exposure: 1.4 };

class World {
  constructor(canvas, look, { me, roster, pop }) {
    this.stage = new Stage(canvas, look);
    this.scene = this.stage.scene;
    this.me = me;
    this.roster = roster;
    this.pop = pop;
    this.actors = [];
    this.things = new Map();
    this.input = { x: 0, z: 0 };
    this.burst = new Burst(this.scene);
    this.at = 0;
  }
  color(i) { return suit(i); }
  frame(f, now) {
    const gap = Math.min(0.3, Math.max(0.05, (now - this.at) / 1000));
    this.f = f;
    this.at = now;
    f.p.forEach((p, i) => {
      const a = (this.actors[i] ??= { x: p[0] / 100, z: p[1] / 100, dir: 0, y: 0, speed: 0, up: 0 });
      const [x, z] = [p[0] / 100, p[1] / 100];
      a.vx = a.tx === undefined ? 0 : (x - a.tx) / gap;
      a.vz = a.tz === undefined ? 0 : (z - a.tz) / gap;
      if (Math.hypot(a.vx, a.vz) > 45) { a.vx = 0; a.vz = 0; a.x = x; a.z = z; }
      Object.assign(a, { tx: x, tz: z, tdir: p[2] / 100, flag: p[3], energy: p[4], score: p[5], extra: p[6] });
    });
    this.track('b', f.b, now, gap);
    this.track('o', f.o, now, gap);
    for (const e of f.ev) this.event(e, now);
  }
  track(kind, list = [], now, gap) {
    const seen = new Set();
    for (const [id, x, z, type] of list) {
      const key = kind + id;
      seen.add(key);
      const o = this.things.get(key) ?? { x: x / 100, z: z / 100, born: now, kind, type };
      o.vx = o.tx === undefined ? 0 : (x / 100 - o.tx) / gap;
      o.vz = o.tz === undefined ? 0 : (z / 100 - o.tz) / gap;
      o.tx = x / 100;
      o.tz = z / 100;
      this.things.set(key, o);
    }
    for (const k of this.things.keys()) if (k[0] === kind && !seen.has(k)) this.things.delete(k);
  }
  /** 내 승무원은 입력대로 곧바로 움직이고, 나머지는 서버 위치를 따라간다. */
  move(dt, now, map) {
    const age = Math.min(0.2, (now - this.at) / 1000);
    this.actors.forEach((a, i) => {
      const ox = a.x;
      const oz = a.z;
      const mine = i === this.me && !(a.flag & (F.stun | F.quiz | F.gone | F.dash));
      if (mine) {
        const v = this.pace(a);
        a.x += this.input.x * v * dt;
        a.z += this.input.z * v * dt;
        collide(a, 0.6, map);
        const off = Math.hypot(a.tx - a.x, a.tz - a.z);
        a.x = near(a.x, a.tx, dt, off > 3 ? 12 : 2.2);
        a.z = near(a.z, a.tz, dt, off > 3 ? 12 : 2.2);
        if (Math.hypot(this.input.x, this.input.z) > 0.15) a.tdir = Math.atan2(this.input.x, this.input.z);
      } else {
        a.x = near(a.x, a.tx + a.vx * age, dt, 13);
        a.z = near(a.z, a.tz + a.vz * age, dt, 13);
      }
      a.speed = near(a.speed, dt ? Math.min(12, Math.hypot(a.x - ox, a.z - oz) / dt) : 0, dt, 10);
      a.dir = turn(a.dir, a.tdir, dt, 14);
    });
    for (const o of this.things.values()) { o.x = near(o.x, o.tx + o.vx * age, dt, 18); o.z = near(o.z, o.tz + o.vz * age, dt, 18); }
  }
  pace() { return SPEED; }
  list(extra) {
    return this.actors.map((a, i) => ({
      x: a.x, y: a.y, z: a.z, dir: a.dir, speed: a.speed, color: this.color(i), name: this.roster[i]?.name ?? '', me: i === this.me,
      bubble: a.flag & (F.quiz | F.guard | F.shield), stun: a.flag & F.stun, ring: a.flag & (F.fast | F.triple), throwT: a.throwT, ...extra?.(a, i),
    }));
  }
  /** 따라가는 사람. 큰 화면에서는 선두를 비춘다. */
  get focus() { return this.actors[this.me] ?? null; }
  wide() { return Math.max(1, Math.min(1.7, 1.25 / Math.min(1.25, this.stage.camera.aspect))); }
  event(e, now) {
    const a = this.actors[e[1]];
    const mine = e[1] === this.me;
    if (e[0] === 'throw' && a) { a.throwT = now; if (mine || this.me < 0) sfx.throw(); }
    if (e[0] === 'jump' && mine) sfx.jump();
    if (e[0] === 'puff') this.burst.add(e[1] / 100, 0.8, e[2] / 100, { n: 7, speed: 3, size: 0.13 });
    if (e[0] === 'pick' && a) { this.burst.add(a.x, 1.2, a.z, { n: 8, color: '#ffe48a', speed: 3, gravity: 4 }); if (mine) sfx.pick(); }
  }
  name(i) { return this.roster[i]?.name ?? ''; }
  sync({ roster }) { this.roster = roster; }
  tick(now, dt) { this.update(now, dt); this.burst.tick(dt); this.stage.render(now); }
  dispose() { this.stage.dispose(); }
}

const pineGeo = () => merge([[tube(0.22, 0.3, 1), '#6d4a35', [0, 0.5, 0]], [cone(1.5, 1.9), '#1f6b5c', [0, 1.7, 0]], [cone(1.2, 1.7), '#247a67', [0, 2.7, 0]], [cone(0.8, 1.4), '#2c8a73', [0, 3.6, 0]], [cone(1.22, 0.7), '#f6fbff', [0, 2.45, 0]], [cone(0.92, 0.6), '#f6fbff', [0, 3.4, 0]], [cone(0.5, 0.75), '#f6fbff', [0, 4.05, 0]]]);
const iceGeo = () => merge([[new THREE.IcosahedronGeometry(1, 0), '#8fd3f5', [0, 0.65, 0], [0.3, 0.2, 0], [1, 1.35, 1]], [new THREE.IcosahedronGeometry(0.62, 0), '#b9e6fb', [0.7, 0.35, 0.35], [0.5, 1, 0]], [new THREE.IcosahedronGeometry(0.55, 0), '#d8f2ff', [-0.6, 0.35, 0.4], [1, 0.4, 0]], [ball(0.8, 12, 8), '#ffffff', [0, 1.75, 0], [0, 0, 0], [1, 0.35, 1]]]);
const flat = (o) => paint({ flatShading: true, ...o });

function hills(scene, inner, count, seed) {
  const rng = seeded(seed);
  const peaks = [];
  const trees = [];
  for (let i = 0; i < count; i++) {
    const h = (i / count) * 6.283 + rng() * 0.2;
    const d = inner + 32 + rng() * 45;
    peaks.push({ x: Math.sin(h) * d * 1.25, y: -3, z: Math.cos(h) * d, ry: rng() * 6, s: 9 + rng() * 15 });
    for (let k = 0; k < 2; k++) { const r = inner + 5 + rng() * 18; const a = h + rng() * 0.3; trees.push({ x: Math.sin(a) * r * 1.3, z: Math.cos(a) * r, ry: rng() * 6, s: 0.9 + rng() * 1.3 }); }
  }
  many(scene, merge([[cone(1, 1.7, 6), '#7fa6cf', [0, 0.85, 0]], [cone(0.56, 0.96, 6), '#ffffff', [0, 1.24, 0]]]), flat(), peaks, false);
  many(scene, pineGeo(), flat(), trees);
}

export class SnowWorld extends World {
  constructor(canvas, opt) {
    const storm = opt.round > 0;
    super(canvas, storm ? { sky: ['#5b7796', '#aebfce', '#d9e3ea'], fog: ['#b9c9d6', 18, 78], sun: '#dfe9f5', light: 2, ambient: 2.6, exposure: 1.35 } : NIGHT, opt);
    const s = this.scene;
    const rng = seeded(9);
    const ground = new THREE.PlaneGeometry(260, 260, 90, 90);
    const p = ground.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const out = Math.max(0, Math.max(Math.abs(p.getX(i)) - SNOW.w / 2, Math.abs(p.getY(i)) - SNOW.d / 2));
      p.setZ(i, out > 0 ? Math.min(3.5, out * 0.16) + Math.sin(p.getX(i) * 0.4) * Math.cos(p.getY(i) * 0.33) * Math.min(1, out / 8) : -0.02);
    }
    ground.computeVertexNormals();
    const floor = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ color: '#eaf4ff', roughness: 0.92 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);
    // 얼어붙은 가운데 강
    const river = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshStandardMaterial({ color: '#9fdcf7', roughness: 0.12, metalness: 0.1 }));
    river.rotation.x = -Math.PI / 2;
    river.position.y = 0.01;
    river.scale.set(1, 1.55, 1);
    river.receiveShadow = true;
    s.add(river);
    hills(s, 27, 26, 4);
    const of = (k) => SNOW.rocks.filter((o) => o.kind === k);
    many(s, iceGeo(), flat({ roughness: 0.25 }), of('ice').map((o) => ({ x: o.x, z: o.z, s: o.r, ry: rng() * 6 })));
    many(s, pineGeo(), flat(), of('pine').map((o) => ({ x: o.x, z: o.z, s: o.r * 1.05 })));
    const bricks = [];
    for (let r = 0; r < 5; r++) for (let k = 0; k < 14 - r * 2; k++) {
      const h = (k / (14 - r * 2)) * 6.283 + r * 0.2;
      const lift = (r / 5) * 1.35;
      bricks.push([box(1.12, 0.62, 0.5), r % 2 ? '#d5ecfb' : '#f3faff', [Math.sin(h) * 2.4 * Math.cos(lift), 0.3 + Math.sin(lift) * 2.3, Math.cos(h) * 2.4 * Math.cos(lift)], [-lift, h, 0]]);
    }
    many(s, merge([...bricks, [ball(2.2, 20, 12), '#cfe6f7', [0, 0, 0]], [ball(0.35), '#ffd45e', [0, 2.75, 0]]]), flat(), [{ x: 0, z: 0 }]);
    // 두 팀의 기지: 바닥 원, 깃발, 화로
    this.flags = [0, 1].map((side) => {
      const x = (side ? 1 : -1) * SNOW.base.x;
      const pad = new THREE.Mesh(new THREE.CircleGeometry(SNOW.base.r, 48), new THREE.MeshStandardMaterial({ color: TEAM[side], roughness: 0.6 }));
      pad.rotation.x = -Math.PI / 2; pad.position.set(x, 0.03, 0); pad.receiveShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(SNOW.base.r, 0.16, 8, 60), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      rim.rotation.x = Math.PI / 2; rim.position.set(x, 0.12, 0);
      const post = new THREE.Mesh(merge([[tube(0.1, 0.13, 6.4), '#f4f7f8', [0, 3.2, 0]], [ball(0.26), '#ffd45e', [0, 6.5, 0]], [tube(0.75, 1, 0.7), '#39515c', [0, 0.35, 0]]]), paint());
      post.position.set(x * 1.13, 0, 0); post.castShadow = true;
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.6, 10, 2), new THREE.MeshStandardMaterial({ color: TEAM[side], side: THREE.DoubleSide }));
      flag.position.set(x * 1.13 + 1.45, 5.4, 0); flag.castShadow = true;
      s.add(pad, rim, post, flag);
      return flag;
    });
    this.crew = new Crew(s, { label: opt.me < 0 ? 1.75 : 1 });
    const inst = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = true; m.count = 0; s.add(m); return m; };
    this.balls = inst(ball(0.33, 12, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#7fb6e6', emissiveIntensity: 0.25 }), 160);
    const gem = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.75, roughness: 0.2, flatShading: true });
    this.gems = [inst(new THREE.OctahedronGeometry(0.42), gem('#35dcc9'), 160), inst(new THREE.OctahedronGeometry(0.75), gem('#ffc52e'), 40),
      inst(merge([[ball(0.32), '#ffffff', [-0.35, 0, 0]], [ball(0.32), '#ffffff', [0.35, 0, 0]], [ball(0.32), '#ffffff', [0, 0.45, 0]]]), paint({ emissive: '#ff7a59', emissiveIntensity: 0.5 }), 8),
      inst(merge([[cone(0.42, 0.8, 4), '#ffe14d', [0, 0.3, 0]], [cone(0.42, 0.8, 4), '#ffb300', [0, -0.3, 0], [Math.PI, 0, 0]]]), paint({ emissive: '#ffb300', emissiveIntensity: 0.6 }), 8),
      inst(new THREE.TorusGeometry(0.45, 0.16, 8, 22), gem('#8f7bff'), 8)];
    this.pack = inst(new THREE.OctahedronGeometry(0.2), gem('#35dcc9'), 280);
    this.snow = new Drift(s, { count: storm ? 1500 : 500, fall: storm ? 9 : 2.6, size: storm ? 0.2 : 0.15 });
  }
  color(i) { return TEAM[this.roster[i]?.team ?? 0]; }
  pace(a) { return SPEED * (a.flag & F.fast ? 1.45 : 1) * (1 - a.extra * 0.045); }
  event(e, now) {
    super.event(e, now);
    const a = this.actors[e[1]];
    const loud = this.me < 0 || e[1] === this.me || e[2] === this.me;
    if (e[0] === 'hit' && a) {
      this.burst.add(a.x, 1.3, a.z, { n: 22, speed: 7, size: 0.24 });
      if (loud) sfx.hit();
      if (e[1] === this.me) { this.stage.shake(0.9); navigator.vibrate?.(90); this.pop(e[3] ? `빛 조각 ${e[3]}개를 떨어뜨렸어요!` : '맞았어요!', 'bad'); }
      if (e[2] === this.me) this.pop(e[3] ? `명중! ${e[3]}개를 떨어뜨렸어요` : '명중!', 'good');
      if (this.me < 0 && e[3] >= 3) this.pop(`${this.name(e[2])}, ${this.name(e[1])}의 조각 ${e[3]}개를 떨어뜨렸어요!`);
    }
    if (e[0] === 'bank' && a) {
      this.burst.add(a.x, 1, a.z, { n: 12 + e[2] * 3, color: '#ffd45e', speed: 5, up: 9 });
      if (loud) sfx.bank();
      if (e[1] === this.me) this.pop(`+${e[2]}점 배달!`, 'good');
      if (this.me < 0 && e[2] >= 4) this.pop(`${this.name(e[1])} +${e[2]}점!`);
    }
    if (e[0] === 'block' && e[1] === this.me) this.pop('방패로 막았어요!', 'good');
    if (e[0] === 'pick' && e[1] === this.me && e[2] > 0) this.pop(['', '황금 조각 +3', '세 갈래 눈덩이!', '빠른 발!', '방패 획득!'][e[2]], 'good');
    if (e[0] === 'wind') { this.snow.wind = e[1]; this.pop(e[1] > 0 ? '바람이 아래쪽으로 불어요' : '바람이 위쪽으로 불어요'); }
  }
  update(now, dt) {
    this.move(dt, now, SNOW);
    this.crew.draw(this.list(), now);
    let n = 0;
    const counts = [0, 0, 0, 0, 0];
    for (const o of this.things.values()) {
      if (o.kind === 'b') { if (n < 160) this.balls.setMatrixAt(n++, put(o.x, 1.15 + Math.sin(Math.min(1, (now - o.born) / 850) * Math.PI) * 0.7, o.z, now * 0.01, 0, 0, 1)); continue; }
      const m = this.gems[o.type];
      const k = counts[o.type];
      if (k >= m.instanceMatrix.count) continue;
      m.setMatrixAt(counts[o.type]++, put(o.x, 0.75 + Math.sin(now * 0.004 + o.x) * 0.16, o.z, 0, now * 0.002 + o.x, 0, Math.min(1, (now - o.born) / 200)));
    }
    this.balls.count = n;
    this.balls.instanceMatrix.needsUpdate = true;
    this.gems.forEach((m, i) => { m.count = counts[i]; m.instanceMatrix.needsUpdate = true; });
    // 들고 있는 조각은 머리 위를 돈다.
    let c = 0;
    for (const a of this.actors) for (let i = 0; i < a.extra && c < 280; i++) { const h = now * 0.004 + (i / a.extra) * 6.283; this.pack.setMatrixAt(c++, put(a.x + Math.sin(h) * 0.85, 1.9, a.z + Math.cos(h) * 0.85, 0, h)); }
    this.pack.count = c;
    this.pack.instanceMatrix.needsUpdate = true;
    this.flags.forEach((f) => { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(now * 0.006 - p.getX(i) * 1.6) * 0.16 * (p.getX(i) + 1.4)); p.needsUpdate = true; });
    const me = this.focus;
    if (me) { const w = this.wide(); this.stage.aim(V(me.x * 0.93, 12.5 * w, me.z + 11.5 * w), V(me.x, 0.6, me.z - 1.5), dt); }
    else this.stage.aim(V(Math.sin(now * 0.00016) * 4, 30, 25), V(0, 0, 1.2), dt, 2);
    this.snow.tick(dt, this.stage.look);
  }
}

export class IceWorld extends World {
  constructor(canvas, opt) {
    super(canvas, { sky: ['#152a63', '#5e6fc0', '#ffb59e'], fog: ['#7f86c9', 48, 170], sun: '#ffeedd', light: 2.4, ambient: 2.6, exposure: 1.3 }, opt);
    const s = this.scene;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: '#1a4d8f', roughness: 0.5, metalness: 0.1 }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -4;
    s.add(sea);
    hills(s, 34, 22, 8);
    const rng = seeded(3);
    this.bergs = many(s, iceGeo(), flat({ roughness: 0.3 }), Array.from({ length: 16 }, () => { const h = rng() * 6.283; const d = 28 + rng() * 22; return { x: Math.sin(h) * d, y: -4.4, z: Math.cos(h) * d, s: 1.6 + rng() * 2.6, ry: rng() * 6 }; }));
    this.crew = new Crew(s, { label: opt.me < 0 ? 1.75 : 1 });
    this.stars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5), new THREE.MeshStandardMaterial({ color: '#ffd23e', emissive: '#ffb300', emissiveIntensity: 0.9, flatShading: true }), 40);
    this.stars.frustumCulled = false;
    s.add(this.stars);
    this.snow = new Drift(s, { count: 350, fall: 1.6, size: 0.14 });
    this.c = new THREE.Color();
  }
  build(n) {
    this.n = n;
    this.half = (n * ICE.cell) / 2;
    this.map = { w: n * ICE.cell + 4, d: n * ICE.cell + 4 };
    this.drop = new Float32Array(n * n);
    this.slab = new THREE.InstancedMesh(merge([[box(2.14, 0.55, 2.14), '#ffffff', [0, -0.28, 0]], [box(1.9, 0.7, 1.9), '#8cc8ee', [0, -0.85, 0]]]), flat({ roughness: 0.6 }), n * n);
    this.slab.setColorAt(0, this.c.set('#fff'));
    this.slab.receiveShadow = true;
    this.slab.castShadow = true;
    this.slab.frustumCulled = false;
    this.scene.add(this.slab);
  }
  event(e, now) {
    super.event(e, now);
    const a = this.actors[e[1]];
    if (e[0] === 'dash' && a) { this.burst.add(a.x, 0.6, a.z, { n: 10, color: '#d8f2ff', speed: 4, size: 0.16 }); if (e[1] === this.me || this.me < 0) sfx.throw(); }
    if (e[0] === 'hit' && a) {
      this.burst.add(a.x, 1.2, a.z, { n: 14, color: '#ffd45e', speed: 7 });
      if (e[1] === this.me || e[2] === this.me || this.me < 0) sfx.hit();
      if (e[1] === this.me) { this.stage.shake(1); navigator.vibrate?.(80); }
    }
    if (e[0] === 'fall' && a) {
      this.burst.add(a.x, -1, a.z, { n: 18, color: '#bfe6ff', speed: 5, up: 9, gravity: 16 });
      if (e[1] === this.me) { sfx.crash(); navigator.vibrate?.(140); this.pop(e[2] >= 0 ? `${this.name(e[2])}에게 밀려났어요!` : '풍덩! 곧 다시 올라와요', 'bad'); }
      if (e[2] === this.me) { sfx.bank(); this.pop(`${this.name(e[1])} 밀어내기 +5`, 'good'); }
      if (this.me < 0 && e[2] >= 0) this.pop(`${this.name(e[2])}, ${this.name(e[1])} 밀어내기 성공!`);
    }
    if (e[0] === 'pick' && e[1] === this.me) this.pop('별 +3', 'good');
    if (e[0] === 'edge') { this.stage.shake(1.2); sfx.slam(); this.pop('가장자리가 무너져요!', 'bad'); }
  }
  update(now, dt) {
    if (!this.f) return;
    if (!this.slab) this.build(this.f.n);
    this.move(dt, now, this.map);
    const { n, half } = this;
    for (let i = 0; i < n * n; i++) {
      const st = this.f.k[i];
      this.drop[i] = near(this.drop[i], st === '2' ? 1 : 0, dt, st === '2' ? 5 : 4);
      const d = this.drop[i];
      const jig = st === '1' ? Math.sin(now * 0.05 + i) * 0.05 : 0;
      this.slab.setMatrixAt(i, put(((i % n) + 0.5) * ICE.cell - half + jig, -d * 7, (Math.floor(i / n) + 0.5) * ICE.cell - half, d * 0.6 * (i % 3 - 1), 0, d * 0.5 * (i % 2 ? 1 : -1), Math.max(0.001, 1 - d)));
      this.slab.setColorAt(i, this.c.set(st === '1' ? '#ff8a66' : (i % n + Math.floor(i / n)) % 2 ? '#cdeeff' : '#9fdcfb'));
    }
    this.slab.instanceMatrix.needsUpdate = true;
    this.slab.instanceColor.needsUpdate = true;
    for (const a of this.actors) {
      if (a.flag & F.gone) { a.fall = (a.fall ?? 0) + dt; a.y = -a.fall * a.fall * 16; }
      else {
        a.fall = 0;
        if (a.flag & F.air) { a.up = Math.min(1, a.up + dt / 0.62); a.y = Math.sin(a.up * Math.PI) * 2; }
        else { a.up = 0; a.y = near(a.y < -1 ? 6 : a.y, a.flag & F.quiz ? 2.4 : 0, dt, 9); }
      }
    }
    this.crew.draw(this.list((a) => ({ hide: a.y < -14, ring: a.flag & F.dash })), now);
    let k = 0;
    for (const o of this.things.values()) if (k < 40) this.stars.setMatrixAt(k++, put(o.x, 1 + Math.sin(now * 0.005 + o.x) * 0.2, o.z, 0, now * 0.004));
    this.stars.count = k;
    this.stars.instanceMatrix.needsUpdate = true;
    const me = this.focus;
    if (me) { const w = this.wide(); this.stage.aim(V(me.x * 0.95, 13 * w, me.z + 9.5 * w), V(me.x, 0, me.z - 0.8), dt); }
    else this.stage.aim(V(Math.sin(now * 0.0002) * 5, half * 1.25 + 6, half * 1.35 + 5), V(0, -1, 2), dt, 2);
    this.snow.tick(dt, this.stage.look);
  }
}

export class BossWorld extends World {
  constructor(canvas, opt) {
    super(canvas, { sky: ['#0d1b3f', '#234a74', '#0b2a3a'], fog: ['#1b3d5e', 38, 130], sun: '#b8d4ff', light: 3, ambient: 3.2, exposure: 1.35 }, opt);
    const s = this.scene;
    const deck = new THREE.Mesh(new THREE.RingGeometry(BOSS.inner - 0.6, BOSS.outer + 0.6, 72, 3), new THREE.MeshStandardMaterial({ color: '#8fb9d6', roughness: 0.4 }));
    deck.rotation.x = -Math.PI / 2;
    deck.receiveShadow = true;
    const side = new THREE.Mesh(tube(BOSS.outer + 0.6, BOSS.outer - 3, 5, 72), new THREE.MeshStandardMaterial({ color: '#4d86ad', flatShading: true }));
    side.position.y = -2.56;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(BOSS.inner - 0.4, 60), new THREE.MeshStandardMaterial({ color: '#06223a', roughness: 0.1, metalness: 0.3 }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.02;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: '#0c2c4e', roughness: 0.2, metalness: 0.3 }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -4.5;
    const inner = new THREE.Mesh(new THREE.TorusGeometry(BOSS.inner - 0.4, 0.35, 8, 72), flat());
    inner.material = new THREE.MeshStandardMaterial({ color: '#dff2ff', flatShading: true });
    inner.rotation.x = Math.PI / 2;
    s.add(deck, side, pool, sea, inner);
    const rng = seeded(6);
    many(s, iceGeo(), flat({ roughness: 0.25 }), Array.from({ length: 26 }, (_, i) => { const h = (i / 26) * 6.283; const d = 32 + rng() * 26; return { x: Math.sin(h) * d, y: -5, z: Math.cos(h) * d, s: 3 + rng() * 5, ry: rng() * 6 }; }), false);
    many(s, merge([[tube(0.12, 0.16, 2.2), '#39515c', [0, 1.1, 0]], [ball(0.42), '#ffe49a', [0, 2.4, 0]]]), paint({ emissive: '#ffcf6b', emissiveIntensity: 0.25 }), Array.from({ length: 12 }, (_, i) => ({ x: Math.sin((i / 12) * 6.283) * (BOSS.outer + 0.1), z: Math.cos((i / 12) * 6.283) * (BOSS.outer + 0.1) })));
    // 크라켄 머리
    this.head = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, emissive: '#5a1442', emissiveIntensity: 0.35 });
    this.skin = skin;
    const spots = Array.from({ length: 16 }, (_, i) => { const h = i * 2.4; const e = 0.5 + (i % 5) * 0.2; return [ball(0.45 + (i % 3) * 0.18, 10, 8), '#ff9ac0', [Math.sin(h) * 4.35 * Math.cos(e), 4 + Math.sin(e) * 5.2, Math.cos(h) * 4.35 * Math.cos(e)], [0, 0, 0], [1, 1, 1]]; });
    const skull = new THREE.Mesh(merge([[ball(4.5, 32, 22), '#a62e6b', [0, 4, 0], [0, 0, 0], [1, 1.22, 1]], [tube(3.7, 5.4, 4, 26), '#8a2459', [0, 0.4, 0]], ...spots]), skin);
    skull.castShadow = true;
    this.head.add(skull);
    // 어디에서 봐도 노릴 수 있도록 눈이 세 방향에 있다.
    this.eyes = [0, 1, 2].map((i) => {
      const g = new THREE.Group();
      const h = (i / 3) * Math.PI * 2;
      const white = new THREE.Mesh(ball(1.65, 24, 18), new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffb92e', emissiveIntensity: 0.2, roughness: 0.15 }));
      const pupil = new THREE.Mesh(ball(0.8, 18, 12), new THREE.MeshStandardMaterial({ color: '#1a0616', roughness: 0.1 }));
      pupil.position.z = 1.22;
      pupil.scale.set(0.5, 1.25, 0.6);
      const lid = new THREE.Mesh(new THREE.SphereGeometry(1.82, 24, 12, 0, 6.283, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7a1e4e', side: THREE.DoubleSide, roughness: 0.4 }));
      g.add(white, pupil, lid);
      g.position.set(Math.sin(h) * 3.9, 4.4, Math.cos(h) * 3.9);
      g.rotation.y = h;
      this.head.add(g);
      return { white, lid };
    });
    s.add(this.head);
    // 촉수: 마디를 이어 휘어지게 한다.
    this.seg = 13;
    this.arm = new THREE.InstancedMesh(merge([[ball(1, 14, 10), '#b43674'], [ball(0.42, 10, 8), '#ffc0d8', [0, -0.1, 0.8]]]), skin.clone(), 6 * this.seg);
    this.arm.setColorAt(0, new THREE.Color('#fff'));
    this.arm.castShadow = true;
    this.arm.frustumCulled = false;
    s.add(this.arm);
    this.tent = Array.from({ length: 6 }, (_, i) => ({ a: (i / 6) * Math.PI * 2, up: 1, slam: 0, hp: 100, flash: 0 }));
    this.bars = this.tent.map(() => new Tag(s));
    this.crew = new Crew(s, { label: opt.me < 0 ? 1.75 : 1 });
    this.darts = new THREE.InstancedMesh(merge([[tube(0.09, 0.09, 1.7), '#dff6ff', [0, 0, 0], [Math.PI / 2, 0, 0]], [cone(0.26, 0.6, 6), '#5fe0d0', [0, 0, 1], [Math.PI / 2, 0, 0]]]), paint({ emissive: '#5fe0d0', emissiveIntensity: 0.6 }), 120);
    this.darts.frustumCulled = false;
    s.add(this.darts);
    const warn = () => new THREE.MeshBasicMaterial({ color: '#ff2f45', transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
    this.warn = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.BufferGeometry(), warn()); m.visible = false; s.add(m); return m; });
    const w = BOSS.outer - BOSS.inner + 1;
    this.shape = [new THREE.PlaneGeometry(4, w).rotateX(-Math.PI / 2).translate(0, 0, BOSS.inner + w / 2 - 0.5), new THREE.CircleGeometry(2.9, 36).rotateX(-Math.PI / 2), new THREE.TorusGeometry(1, 0.035, 8, 90).rotateX(Math.PI / 2)];
    this.snow = new Drift(s, { count: 420, fall: -1.2, size: 0.17, color: '#9adfff' });
    this.c = new THREE.Color();
  }
  event(e, now) {
    super.event(e, now);
    const a = this.actors[e[1]];
    if (e[0] === 'hurt' && a) { this.burst.add(a.x, 1, a.z, { n: 14, color: '#ff8696', speed: 7 }); if (e[1] === this.me) { sfx.crash(); this.stage.shake(1.4); navigator.vibrate?.(120); this.pop('맞았어요! 붉은 바닥을 피하세요', 'bad'); } }
    if (e[0] === 'dmg') {
      const x = e[3] / 100;
      const z = e[4] / 100;
      this.burst.add(x, 3, z, { n: 7 + e[2] * 3, color: e[2] > 2 ? '#ffd45e' : '#ff9ac0', speed: 6 });
      this.flash = 1;
      if (e[1] === this.me) { sfx.hit(); this.pop(e[2] >= 4 ? '눈에 명중! 피해 4' : `피해 ${e[2]}`, 'good', true); }
    }
    if (e[0] === 'slam') { sfx.slam(); this.stage.shake(e[1] ? 0.7 : 1.5); const h = e[4] / 100; if (e[1]) this.burst.add(e[2] / 100, 0.4, e[3] / 100, { n: 16, color: '#8fd3ff', up: 9 }); else for (let d = 12; d < 22; d += 3) this.burst.add(Math.sin(h) * d, 0.3, Math.cos(h) * d, { n: 9, color: '#dff2ff', up: 8 }); }
    if (e[0] === 'wave') this.pop('물결이 와요. 점프!', 'bad');
    if (e[0] === 'down') { sfx.bank(); this.stage.shake(1); this.pop('촉수 하나를 쓰러뜨렸어요!', 'good'); }
    if (e[0] === 'open') { sfx.win(); this.pop('눈이 열렸어요! 모두 공격!', 'good'); }
    if (e[0] === 'close') this.pop('크라켄이 촉수를 되살렸어요');
    if (e[0] === 'win') { sfx.win(); this.stage.shake(2.5); this.dead = now; this.pop('크라켄을 물리쳤어요!', 'good'); for (let i = 0; i < 6; i++) this.burst.add((Math.random() - 0.5) * 9, 5, (Math.random() - 0.5) * 9, { n: 40, color: ['#ffd45e', '#5fe0d0', '#ff7a59'][i % 3], speed: 13, up: 15, size: 0.4, life: 2.2 }); }
  }
  update(now, dt) {
    if (!this.f) return;
    this.move(dt, now, BOSS);
    for (const a of this.actors) { if (a.flag & F.air) { a.up = Math.min(1, a.up + dt / 0.62); a.y = Math.sin(a.up * Math.PI) * 2.1; } else { a.up = 0; a.y = near(a.y, 0, dt, 14); } }
    this.crew.draw(this.list(), now);
    const { f } = this;
    this.flash = near(this.flash ?? 0, 0, dt, 9);
    this.skin.emissiveIntensity = 0.35 + this.flash * 1.4;
    this.head.position.y = Math.sin(now * 0.0016) * 0.35 - (this.dead ? Math.min(13, (now - this.dead) / 260) : 0);
    this.head.rotation.y = Math.sin(now * 0.0005) * 0.5;
    this.head.scale.setScalar(1 + Math.sin(now * 0.003) * 0.015);
    for (const e of this.eyes) { e.lid.rotation.x = near(e.lid.rotation.x, f.eye ? -0.3 : 1.5, dt, 7); e.white.material.emissiveIntensity = f.eye ? 0.9 + Math.sin(now * 0.02) * 0.4 : 0.15; }
    for (const m of this.warn) m.visible = false;
    f.a.slice(0, this.warn.length).forEach(([, type, x, z, h, p, extra], i) => {
      const m = this.warn[i];
      m.visible = true;
      m.geometry = this.shape[type];
      m.position.set(x / 100, 0.07 + i * 0.004, z / 100);
      m.rotation.y = h / 100;
      m.scale.setScalar(1);
      m.material.color.set(type === 2 ? '#6fe6ff' : '#ff2f45');
      m.material.opacity = 0.25 + 0.4 * Math.min(1, p / 100) * (0.75 + Math.sin(now * 0.03) * 0.25);
      if (type === 2) { const r = extra / 100 + Math.min(0.1, (now - this.at) / 1000) * 9 * (p >= 100 ? 1 : 0); m.scale.set(r, 14, r); m.material.opacity = 0.85; }
      if (type === 0 && extra >= 0) { const t = this.tent[extra]; t.slam = p / 100; t.aim = h / 100; t.at = now; }
    });
    this.tent.forEach((t, i) => {
      if (f.k[i] < t.hp) t.flash = 1;
      t.hp = f.k[i];
      t.flash = near(t.flash, 0, dt, 8);
      t.up = near(t.up, t.hp > 0 && !this.dead ? 1 : 0, dt, 4);
      if (now - (t.at ?? -999) > 350) t.slam = 0;
      const down = t.slam > 0.85 ? 1 : 0;
      t.bend = near(t.bend ?? 0, down ? 1 : t.slam > 0 ? -0.5 : 0, dt, down ? 24 : 6);
      const h = t.aim !== undefined && t.slam ? t.aim : t.a;
      t.h = turn(t.h ?? t.a, h, dt, 8);
      let y = -0.6 - (1 - t.up) * 13;
      let d = 0;
      let tilt = 0.1;
      for (let k = 0; k < this.seg; k++) {
        const r = 1.25 * (1 - k / (this.seg + 3));
        const sway = Math.sin(now * 0.0022 + k * 0.45 + i) * 0.035 * k;
        this.arm.setMatrixAt(i * this.seg + k, put(Math.sin(t.a) * BOSS.tentacleR + Math.sin(t.h) * d + Math.cos(t.h) * sway * 2, y, Math.cos(t.a) * BOSS.tentacleR + Math.cos(t.h) * d - Math.sin(t.h) * sway * 2, tilt, t.h, 0, r));
        this.arm.setColorAt(i * this.seg + k, this.c.setRGB(1 + t.flash * 2, 1 + t.flash, 1 + t.flash));
        tilt += t.bend > 0 ? t.bend * (k < 3 ? 0.5 : 0.03) : t.bend * 0.12 + (k > 7 ? 0.17 : 0);
        d += Math.sin(tilt) * r * 0.98;
        y += Math.cos(tilt) * r * 0.98;
      }
      const bar = this.bars[i];
      bar.sprite.visible = t.hp > 0;
      bar.sprite.position.set(Math.sin(t.a) * BOSS.tentacleR, 9.6, Math.cos(t.a) * BOSS.tentacleR);
      bar.set(`${'■'.repeat(Math.ceil(t.hp / 20))}${'□'.repeat(5 - Math.ceil(t.hp / 20))}`, '#ff5d73', false);
    });
    this.arm.instanceMatrix.needsUpdate = true;
    this.arm.instanceColor.needsUpdate = true;
    let n = 0;
    for (const o of this.things.values()) if (n < 120) this.darts.setMatrixAt(n++, put(o.x, 1.6 + Math.min(2, (now - o.born) / 200), o.z, -0.15, Math.atan2(o.vx, o.vz || 0.01)));
    this.darts.count = n;
    this.darts.instanceMatrix.needsUpdate = true;
    const me = this.focus;
    if (me) {
      // 언제나 크라켄이 화면 위쪽에 보이도록 바깥에서 안쪽을 비춘다.
      const h = Math.atan2(me.x, me.z);
      this.yaw = turn(this.yaw ?? h, h, dt, 4);
      const w = this.wide();
      const r = Math.hypot(me.x, me.z) + 11 * w;
      this.stage.aim(V(Math.sin(this.yaw) * r, 9.5 * w, Math.cos(this.yaw) * r), V(me.x * 0.55, 2.6, me.z * 0.55), dt, 7);
    } else this.stage.aim(V(Math.sin(now * 0.00012) * 34, 19, Math.cos(now * 0.00012) * 34), V(0, 1.5, 0), dt, 2);
    this.snow.tick(dt, this.stage.look);
  }
}

export class RaceWorld extends World {
  constructor(canvas, opt) {
    const lava = opt.round > 0;
    super(canvas, lava ? { sky: ['#1a1038', '#5a2348', '#d9562c'], fog: ['#4a2146', 28, 175], sun: '#ffc79a', light: 3.4, ambient: 3, exposure: 1.4 } : { sky: ['#0a4f8c', '#1fa3b5', '#063b56'], fog: ['#13788f', 28, 185], sun: '#e6fdff', light: 3.6, ambient: 3.2, exposure: 1.45 }, opt);
    const s = this.scene;
    this.way = track(opt.round);
    const { at, rocks, pads } = this.way;
    const rng = seeded(20 + opt.round);
    const glow = lava ? '#ff8a3d' : '#5fe0d0';
    const ribbon = (list, color, extra = {}) => {
      const pos = [];
      const idx = [];
      const n = Math.floor((RACE.length + 150) / 4);
      for (let i = 0; i <= n; i++) for (const [u, y] of list) { const p = at(i * 4, u); pos.push(p.x, p.y + y, p.z); }
      const w = list.length;
      for (let i = 0; i < n; i++) for (let k = 0; k < w - 1; k++) { const a = i * w + k; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide, ...extra }));
      m.receiveShadow = true;
      m.frustumCulled = false;
      s.add(m);
    };
    ribbon([[-46, 20], [-24, 6], [-13, 0.4], [-9.6, -1.5], [0, -1.9], [9.6, -1.5], [13, 0.4], [24, 6], [46, 20]], lava ? '#4b2b4b' : '#1d6c82', { flatShading: true });
    for (const u of [-9.4, 9.2]) ribbon([[u, -1.4], [u + 0.25, -1.4]], glow, { emissive: glow, emissiveIntensity: 1.2 });
    const lines = [];
    for (let d = 0; d < RACE.length; d += 14) { const p = at(d); lines.push({ x: p.x, y: p.y - 1.8, z: p.z, ry: p.h }); }
    many(s, box(0.25, 0.06, 4.5), new THREE.MeshBasicMaterial({ color: lava ? '#ffb58a' : '#8ff0ff', transparent: true, opacity: 0.5 }), lines, false);
    // 협곡 벽 장식
    const coral = merge([[tube(0.2, 0.35, 2.4, 7), '#ffffff', [0, 1.2, 0]], [tube(0.13, 0.22, 1.6, 7), '#ffffff', [0.6, 1.8, 0], [0, 0, -0.7]], [tube(0.12, 0.2, 1.4, 7), '#ffffff', [-0.5, 1.5, 0.1], [0, 0, 0.8]], [ball(0.3, 9, 7), '#fff1c9', [1.1, 2.4, 0]], [ball(0.3, 9, 7), '#fff1c9', [-1, 2.05, 0.1]], [ball(0.34, 9, 7), '#fff1c9', [0, 2.6, 0]]]);
    const tint = lava ? ['#ff6b4a', '#c0392b', '#ffb14a', '#8e3b6d'] : ['#ff7a9c', '#ffb14a', '#c69bff', '#ff7a59', '#7fe3a1'];
    const deco = [];
    const crag = [];
    const lamp = [];
    for (let d = 0; d < RACE.length + 100; d += 7) for (const side of [-1, 1]) {
      const u = side * (12.5 + rng() * 9);
      const p = at(d + rng() * 5, u);
      const y = p.y + (Math.abs(u) - 13) * 0.5;
      if (rng() < 0.55) deco.push({ x: p.x, y, z: p.z, ry: rng() * 6, s: 0.9 + rng() * 1.5, color: tint[Math.floor(rng() * tint.length)] });
      if (rng() < 0.4) crag.push({ x: p.x, y: y - 0.5, z: p.z, ry: rng() * 6, rx: rng(), s: 1.6 + rng() * 3 });
      if (rng() < 0.22) lamp.push({ x: p.x, y: y + 6 + rng() * 6, z: p.z, s: 0.7 + rng() * 0.9 });
    }
    many(s, coral, flat(), deco, false);
    many(s, new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: lava ? '#38223f' : '#17566b', flatShading: true }), crag, false);
    this.jelly = many(s, merge([[new THREE.SphereGeometry(1, 14, 8, 0, 6.283, 0, 1.6), '#ffffff'], ...[0, 1, 2, 3, 4].map((i) => [tube(0.05, 0.03, 2, 5), '#ffffff', [Math.sin(i * 1.25) * 0.6, -1, Math.cos(i * 1.25) * 0.6]])]), new THREE.MeshStandardMaterial({ vertexColors: true, color: glow, emissive: glow, emissiveIntensity: 0.8, transparent: true, opacity: 0.75 }), lamp, false);
    const arches = [];
    for (let d = 200; d < RACE.length; d += 260) { const p = at(d); arches.push({ x: p.x, y: p.y - 2, z: p.z, ry: p.h }); }
    many(s, new THREE.TorusGeometry(14, 1.5, 7, 22, Math.PI), new THREE.MeshStandardMaterial({ color: lava ? '#5b2f4f' : '#2c879b', flatShading: true }), arches);
    many(s, new THREE.DodecahedronGeometry(1.15, 0), new THREE.MeshStandardMaterial({ color: lava ? '#ff5b34' : '#e8765c', emissive: lava ? '#c22b10' : '#5c1f12', emissiveIntensity: 0.5, flatShading: true }), rocks.map((o, i) => { const p = at(o.s, o.u); return { x: p.x, y: p.y - 0.5, z: p.z, s: o.r, ry: i, rx: i * 2 }; }));
    this.pads = many(s, merge([[box(4.6, 0.12, 3.4), '#1b5a68'], [cone(1, 1.7, 3), '#fff27a', [0, 0.12, 0.6], [Math.PI / 2, 0, 0], [1.4, 1, 0.12]], [cone(1, 1.7, 3), '#ffd45e', [0, 0.12, -0.7], [Math.PI / 2, 0, 0], [1.4, 1, 0.12]]]), paint({ emissive: '#ffd45e', emissiveIntensity: 0.55 }), pads.map((o) => { const p = at(o.s, o.u); return { x: p.x, y: p.y - 1.72, z: p.z, ry: p.h }; }), false);
    this.goal = new THREE.Group();
    const checks = [];
    for (let i = 0; i < 22; i++) for (let k = 0; k < 2; k++) checks.push([box(1, 1, 0.3), (i + k) % 2 ? '#ffffff' : '#10242e', [i - 10.5, 8 + k, 0]]);
    this.goal.add(new THREE.Mesh(merge([...checks, [tube(0.4, 0.5, 11), '#ffd45e', [-11.2, 3.5, 0]], [tube(0.4, 0.5, 11), '#ffd45e', [11.2, 3.5, 0]]]), paint({ emissive: '#ffffff', emissiveIntensity: 0.12 })));
    this.goal.visible = false;
    s.add(this.goal);
    this.crew = new Crew(s, { sub: true, label: opt.me < 0 ? 1.7 : 1 });
    this.drift = new Drift(s, { count: 520, fall: lava ? -3 : -1.4, size: 0.2, color: lava ? '#ffb06b' : '#c9fbff', area: 70 });
    this.view = 0;
  }
  frame(f, now) {
    const gap = Math.min(0.3, Math.max(0.05, (now - this.at) / 1000));
    this.at = now;
    this.f = f;
    f.p.forEach((p, i) => {
      const a = (this.actors[i] ??= { s: p[0] / 100, u: p[1] / 100, speed: 0, yaw: 0 });
      const s = p[0] / 100;
      a.v = a.ts === undefined ? 0 : Math.max(0, (s - a.ts) / gap);
      Object.assign(a, { ts: s, tu: p[1] / 100, uv: p[2] / 10, flag: p[3], energy: p[4], score: p[5], extra: p[6] });
    });
    if (!this.goal.visible) { const g = this.way.at(f.len); this.goal.position.set(g.x, g.y, g.z); this.goal.rotation.y = g.h; this.goal.visible = true; }
    for (const e of f.ev) this.event(e, now);
  }
  event(e, now) {
    const a = this.actors[e[1]];
    const mine = e[1] === this.me;
    if (e[0] === 'boost' && a?.x !== undefined) { this.burst.add(a.x, a.y, a.z, { n: 16, color: '#ffe48a', speed: 5, gravity: 0 }); if (mine) { sfx.boost(); this.stage.shake(0.5); } }
    if (e[0] === 'pad' && mine) { sfx.boost(); this.pop('가속 발판!', 'good'); }
    if (e[0] === 'crash' && a?.x !== undefined) { this.burst.add(a.x, a.y, a.z, { n: 20, color: '#ffb59e', speed: 8, gravity: 2 }); if (mine) { sfx.crash(); this.stage.shake(1.8); navigator.vibrate?.(130); this.pop('쾅! 바위에 부딪혔어요', 'bad'); } }
    if (e[0] === 'finish') { if (mine) { sfx.win(); this.pop(`${e[2]}등으로 도착!`, 'good'); } else if (this.me < 0 && e[2] <= 3) { sfx.win(); this.pop(`${this.name(e[1])} ${e[2]}등!`); } }
    super.event(e, now);
  }
  update(now, dt) {
    if (!this.f) return;
    const age = Math.min(0.2, (now - this.at) / 1000);
    this.actors.forEach((a, i) => {
      a.s = near(a.s + a.v * dt, a.ts + a.v * age, dt, 7);
      const mine = i === this.me && !(a.flag & (F.quiz | F.done));
      const rate = mine ? this.input.x * 13 : a.uv;
      a.u = Math.max(-8, Math.min(8, near(a.u + rate * dt, a.tu + a.uv * age, dt, mine ? 4 : 9)));
      a.yaw = near(a.yaw, rate, dt, 8);
      const p = this.way.at(a.s, a.u);
      const q = this.way.at(a.s + 3, a.u);
      Object.assign(a, { x: p.x, y: p.y + Math.sin(now * 0.004 + i) * 0.15, z: p.z, dir: p.h - a.yaw * 0.03, pitch: -Math.atan2(q.y - p.y, 3), h: p.h });
      if ((a.flag & F.dash) && Math.random() < dt * 40) this.burst.add(p.x - Math.sin(p.h) * 2.4, p.y, p.z - Math.cos(p.h) * 2.4, { n: 1, color: '#ffd45e', speed: 1.5, up: 1, gravity: 0, life: 0.5, size: 0.3 });
    });
    this.crew.draw(this.list((a) => ({ lean: a.yaw * 0.045, pitch: a.pitch, ring: a.flag & F.dash, bubble: a.flag & F.quiz, stun: a.flag & F.stun })), now);
    this.goal.children[0].position.y = Math.sin(now * 0.002) * 0.2;
    let me = this.focus;
    if (!me) { me = [...this.actors].filter((a) => !(a.flag & F.done)).sort((a, b) => b.s - a.s)[0] ?? this.actors[0]; }
    const host = this.me < 0;
    const fast = me.flag & (F.dash | F.fast);
    this.view = near(this.view, me.s, dt, host ? 5 : 25);
    const side = near(this.side ?? me.u, me.u, dt, 5);
    this.side = side;
    const w = Math.min(1.35, this.wide());
    const c = host ? this.way.at(Math.max(0, this.view - 21), Math.sin(now * 0.0003) * 6) : this.way.at(Math.max(0, this.view - 9.5 * w), side * 0.72);
    const l = host ? this.way.at(this.view - 3, 0) : this.way.at(this.view + 11, side * 0.6);
    this.stage.aim(V(c.x, c.y + (host ? 12 : 4.6 * w), c.z), V(l.x, l.y + 1, l.z), dt, host ? 5 : 22);
    const fov = 58 + (fast && !this.stage.calm ? 15 : 0);
    if (Math.abs(this.stage.camera.fov - fov) > 0.1) { this.stage.camera.fov = near(this.stage.camera.fov, fov, dt, 6); this.stage.camera.updateProjectionMatrix(); }
    this.drift.tick(dt, this.stage.look);
  }
}

export const WORLDS = { snow: SnowWorld, ice: IceWorld, boss: BossWorld, race: RaceWorld };
