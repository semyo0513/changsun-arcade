// 3D 공통 도구: 무대, 합친 모형, 승무원 무리, 조각 효과, 이름표.
import * as THREE from './three/three.module.js';

export { THREE };
export const TEAM = ['#ff7a59', '#4aa3ff'];
const SUITS = ['#ff7a59', '#4aa3ff', '#ffd45e', '#7fe3a1', '#c69bff', '#ff9ecb', '#5fe0d0', '#ffb14a'];
export const suit = (i) => SUITS[i % SUITS.length];
const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const P = new THREE.Vector3();
const S = new THREE.Vector3();

/** [도형, 색, [위치], [회전], [크기]] 목록을 색이 든 도형 하나로 합친다. 그리기 횟수를 줄이기 위해서다. */
export function merge(parts) {
  const pos = [];
  const nor = [];
  const col = [];
  const c = new THREE.Color();
  for (const [src, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]] of parts) {
    const g = src.index ? src.toNonIndexed() : src.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    c.set(color);
    pos.push(g.attributes.position.array);
    nor.push(g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
  }
  const flat = (list) => { const out = new Float32Array(list.reduce((n, a) => n + a.length, 0)); let o = 0; for (const a of list) { out.set(a, o); o += a.length; } return out; };
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(flat(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(flat(nor), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  return g;
}

export const ball = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
export const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const cone = (r, h, n = 9) => new THREE.ConeGeometry(r, h, n);
export const tube = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
export const paint = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, ...o });

/** 같은 모형을 여러 개 놓는다. list: {x,y,z,ry,s,color} */
export function many(scene, geo, mat, list, shadow = true) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  mesh.count = list.length;
  list.forEach((o, i) => {
    mesh.setMatrixAt(i, put(o.x, o.y ?? 0, o.z, o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, o.s ?? 1, o.sy ?? o.s ?? 1, o.s ?? 1));
    if (o.color) mesh.setColorAt(i, new THREE.Color(o.color));
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}
export function put(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
}

export class Stage {
  constructor(canvas, { sky, fog, sun = '#fff1d6', ambient = 1.5, light = 2.6, exposure = 1.25 }) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = exposure;
    this.renderer.shadowMap.enabled = true;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(fog[0], fog[1], fog[2]);
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 700);
    this.look = new THREE.Vector3();
    this.scene.add(new THREE.HemisphereLight(sky[0], sky[2], ambient));
    this.sun = new THREE.DirectionalLight(sun, light);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1536, 1536);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    Object.assign(this.sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 120 });
    this.scene.add(this.sun, this.sun.target);
    // 위에서 아래로 이어지는 하늘색
    const dome = ball(500, 24, 16);
    const colors = [];
    const [a, b, d] = sky.map((x) => new THREE.Color(x));
    const c = new THREE.Color();
    for (let i = 0; i < dome.attributes.position.count; i++) {
      const y = dome.attributes.position.getY(i) / 500;
      c.copy(b).lerp(y > 0 ? a : d, Math.min(1, Math.abs(y) * (y > 0 ? 1.6 : 4)));
      colors.push(c.r, c.g, c.b);
    }
    dome.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this.dome = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.scene.add(this.dome);
    this.ratio = Math.min(1.75, devicePixelRatio);
    this.power = 0;
    this.slow = 0;
    this.frames = 0;
    this.mark = performance.now();
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.size();
  }
  size() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h || (w === this.w && h === this.h && this.ratio === this.r)) return;
    Object.assign(this, { w, h, r: this.ratio });
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  /** 느린 기기에서는 해상도를 낮추고, 그래도 느리면 그림자를 끈다. */
  watch(now) {
    this.frames++;
    if (now - this.mark < 2000) return;
    const fps = (this.frames * 1000) / (now - this.mark);
    this.frames = 0;
    this.mark = now;
    this.fps = fps;
    this.canvas.dataset.stats = `${Math.round(fps)}fps ${this.renderer.info.render.calls}calls ${Math.round(this.renderer.info.render.triangles / 1000)}k`;
    this.slow = fps < 32 ? this.slow + 1 : 0;
    if (this.slow < 2) return;
    this.slow = 0;
    if (this.ratio > 1) this.ratio = 1;
    else if (this.sun.castShadow) this.sun.castShadow = false;
    else this.ratio = Math.max(0.55, this.ratio - 0.15);
  }
  shake(v) { if (!this.calm) this.power = Math.max(this.power, v); }
  aim(pos, look, dt, k = 6) {
    const f = this.placed ? 1 - Math.exp(-dt * k) : 1;
    this.placed = true;
    this.base ??= pos.clone();
    this.base.lerp(pos, f);
    this.look.lerp(look, f);
    this.camera.position.copy(this.base);
    if (this.power > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.power;
      this.camera.position.y += (Math.random() - 0.5) * this.power;
      this.power *= Math.exp(-dt * 7);
    }
    this.camera.lookAt(this.look);
    this.dome.position.copy(this.camera.position);
    this.sun.target.position.copy(this.look);
    this.sun.position.copy(this.look).add(P.set(-22, 42, -18));
  }
  render(now) { this.size(); this.watch(now); this.renderer.render(this.scene, this.camera); }
  dispose() {
    this.scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) { m?.map?.dispose(); m?.dispose(); } o.dispose?.(); });
    this.renderer.dispose();
  }
}

/** 이름표. 같은 글이면 다시 그리지 않는다. */
export class Tag {
  constructor(scene, size = 1) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 320;
    this.canvas.height = 72;
    this.map = new THREE.CanvasTexture(this.canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, depthTest: false, transparent: true, fog: false, toneMapped: false }));
    this.sprite.scale.set(3.6 * size, 0.81 * size, 1);
    this.sprite.renderOrder = 5;
    scene.add(this.sprite);
  }
  set(text, color, me) {
    const key = text + color + me;
    if (key === this.key) return;
    this.key = key;
    const c = this.canvas.getContext('2d');
    c.clearRect(0, 0, 320, 72);
    c.font = '36px Jua, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const w = Math.min(312, c.measureText(text).width + 34);
    c.fillStyle = me ? '#ffd45e' : 'rgba(6,32,46,.82)';
    c.beginPath(); c.roundRect(160 - w / 2, 10, w, 52, 26); c.fill();
    if (!me) { c.lineWidth = 4; c.strokeStyle = color; c.stroke(); }
    c.fillStyle = me ? '#06202e' : '#fff';
    c.fillText(text, 160, 38, 290);
    this.map.needsUpdate = true;
  }
}

/** 눈가루, 물방울, 불꽃 조각을 한 번에 그린다. */
export class Burst {
  constructor(scene, max = 420) {
    this.max = max;
    this.list = [];
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95 }), max);
    this.mesh.setColorAt(0, new THREE.Color('#fff'));
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this.c = new THREE.Color();
  }
  add(x, y, z, { n = 14, color = '#ffffff', speed = 6, size = 0.2, up = 5, life = 0.7, gravity = 14 } = {}) {
    for (let i = 0; i < n && this.list.length < this.max; i++) {
      const a = Math.random() * 6.283;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.list.push({ x, y, z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: up * (0.3 + Math.random()), s: size * (0.5 + Math.random()), life, t: life, color, gravity });
    }
  }
  tick(dt) {
    this.list = this.list.filter((p) => (p.t -= dt) > 0);
    this.list.forEach((p, i) => {
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.05 && p.gravity > 0) { p.y = 0.05; p.vy *= -0.3; }
      this.mesh.setMatrixAt(i, put(p.x, p.y, p.z, p.t * 5, p.t * 7, 0, p.s * Math.min(1, (p.t / p.life) * 1.6)));
      this.mesh.setColorAt(i, this.c.set(p.color));
    });
    this.mesh.count = this.list.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.list.length) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** 카메라를 따라다니는 눈이나 공기방울. */
export class Drift {
  constructor(scene, { count = 700, color = '#fff', size = 0.16, fall = 3, area = 60, height = 26 }) {
    Object.assign(this, { fall, area, height, wind: 0 });
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { p[i * 3] = Math.random() * area; p[i * 3 + 1] = Math.random() * height; p[i * 3 + 2] = Math.random() * area; }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.points = new THREE.Points(this.geo, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.85, depthWrite: false }));
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  tick(dt, at) {
    const p = this.geo.attributes.position.array;
    const { area, height } = this;
    const wrap = (v, c, size) => c + ((((v - c + size / 2) % size) + size) % size) - size / 2;
    for (let i = 0; i < p.length; i += 3) {
      p[i] = wrap(p[i] + Math.sin(i + p[i + 1]) * dt, at.x, area);
      p[i + 1] = wrap(p[i + 1] - this.fall * dt, at.y + height * 0.25, height);
      p[i + 2] = wrap(p[i + 2] + this.wind * dt, at.z, area);
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

/** 승무원 모두를 부위별로 묶어 그린다. 40명이어도 그리기 횟수가 늘지 않는다. */
export class Crew {
  constructor(scene, { max = 48, sub = false, label = 1 } = {}) {
    this.label = label;
    this.scene = scene;
    this.sub = sub;
    this.max = max;
    this.tags = [];
    this.c = new THREE.Color();
    const W = '#ffffff';
    const suitGeo = sub
      ? merge([[new THREE.CapsuleGeometry(0.95, 1.9, 6, 18), W, [0, 0, 0], [Math.PI / 2, 0, 0]], [box(3.1, 0.16, 0.8), W, [0, -0.1, -0.7]], [box(0.16, 1.2, 0.8), W, [0, 0.9, -1.4]], [new THREE.TorusGeometry(0.72, 0.12, 8, 20), W, [0, 0.66, 0.35], [Math.PI / 2, 0, 0]]])
      : merge([[new THREE.CapsuleGeometry(0.42, 0.42, 6, 16), W, [0, 0.78, 0]], [new THREE.TorusGeometry(0.4, 0.09, 8, 18), W, [0, 1.17, 0], [Math.PI / 2, 0, 0]], [ball(0.13), W, [0, 2.12, 0]]]);
    const face = (y, z, s) => [
      [ball(0.52 * s, 22, 16), '#f7fbff', [0, y, z]], [ball(0.43 * s, 18, 12), '#173a4c', [0, y, z + 0.16 * s], [0, 0, 0], [1, 0.84, 0.94]],
      [ball(0.085 * s, 10, 8), '#ffffff', [-0.15 * s, y + 0.03 * s, z + 0.55 * s], [0, 0, 0], [0.8, 1.25, 0.4]], [ball(0.085 * s, 10, 8), '#ffffff', [0.15 * s, y + 0.03 * s, z + 0.55 * s], [0, 0, 0], [0.8, 1.25, 0.4]],
    ];
    const bodyGeo = sub
      ? merge([...face(1.0, 0.35, 1.05), [ball(0.24), '#ffe9a8', [-0.55, -0.1, 1.72]], [ball(0.24), '#ffe9a8', [0.55, -0.1, 1.72]], [tube(0.5, 0.36, 0.5), '#27424e', [0, 0, -2], [Math.PI / 2, 0, 0]]])
      : merge([...face(1.55, 0, 1), [box(0.56, 0.62, 0.3), '#39515c', [0, 0.86, -0.48]], [tube(0.09, 0.09, 0.62), '#ffd45e', [-0.16, 0.9, -0.68]], [tube(0.09, 0.09, 0.62), '#ffd45e', [0.16, 0.9, -0.68]], [box(0.86, 0.12, 0.86), '#39515c', [0, 0.6, 0]]]);
    const inst = (geo, mat, n = max) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
    this.suit = inst(suitGeo, paint({ roughness: 0.55 }));
    this.suit.setColorAt(0, this.c.set('#fff'));
    this.body = inst(bodyGeo, paint({ roughness: 0.4 }));
    if (sub) this.fan = inst(merge([[box(1.3, 0.2, 0.1), '#ffd45e'], [box(0.2, 1.3, 0.1), '#ffd45e']]), paint());
    else {
      this.foot = inst(merge([[ball(0.21, 12, 8), '#27424e', [0, 0.14, 0.07], [0, 0, 0], [1, 0.75, 1.4]]]), paint(), max * 2);
      this.hand = inst(merge([[new THREE.CapsuleGeometry(0.12, 0.3, 4, 8), '#e9f3f5', [0, -0.2, 0]], [ball(0.17, 12, 8), '#27424e', [0, -0.44, 0]]]), paint(), max * 2);
    }
    this.bubble = new THREE.InstancedMesh(ball(1.35, 24, 16), new THREE.MeshStandardMaterial({ color: '#9ff3ea', transparent: true, opacity: 0.32, roughness: 0.05, depthWrite: false }), max);
    this.bubble.frustumCulled = false;
    this.ring = new THREE.InstancedMesh(new THREE.TorusGeometry(0.95, 0.07, 6, 30), new THREE.MeshBasicMaterial({ color: '#ffd45e' }), max);
    this.ring.frustumCulled = false;
    scene.add(this.bubble, this.ring);
  }
  /** list: {x,y,z,dir,speed,lean,color,name,me,bubble,ring,stun,throwT,hide,pitch} */
  draw(list, time) {
    let b = 0;
    let r = 0;
    list.slice(0, this.max).forEach((a, i) => {
      const s = a.hide ? 0.0001 : a.scale ?? 1;
      const run = this.sub ? 0 : Math.min(1, a.speed / 5);
      const ph = time * 0.013 + i;
      const y = a.y + Math.abs(Math.sin(ph)) * 0.16 * run;
      const spin = a.stun ? time * 0.014 : 0;
      const rx = (a.pitch ?? 0) + run * 0.14 + (a.stun && !this.sub ? 0.35 : 0);
      const rz = a.lean ?? (a.stun ? Math.sin(time * 0.02) * 0.3 : Math.sin(ph) * 0.05 * run);
      const m = put(a.x, y, a.z, rx, a.dir + spin, rz, s);
      this.suit.setMatrixAt(i, m);
      this.body.setMatrixAt(i, m);
      this.suit.setColorAt(i, this.c.set(a.color));
      const base = m.clone();
      const part = (mesh, k, x, py, z, prx, prz = 0) => { mesh.setMatrixAt(k, put(x, py, z, prx, 0, prz).premultiply(base)); };
      if (this.sub) part(this.fan, i, 0, 0, -2.3, 0, time * (a.ring ? 0.05 : 0.02));
      else {
        const sw = Math.sin(ph) * run;
        part(this.foot, i * 2, -0.21, Math.max(0, sw) * 0.2, sw * 0.32, 0);
        part(this.foot, i * 2 + 1, 0.21, Math.max(0, -sw) * 0.2, -sw * 0.32, 0);
        const k = Math.max(0, 1 - (time - (a.throwT ?? -999)) / 280);
        part(this.hand, i * 2, -0.47, 1.06, 0, k ? -2.6 + (1 - k) * 2.4 : -sw * 0.9, -0.5);
        part(this.hand, i * 2 + 1, 0.47, 1.06, 0, sw * 0.9, 0.5);
      }
      if (a.bubble && !a.hide) this.bubble.setMatrixAt(b++, put(a.x, a.y + (this.sub ? 0.2 : 1.1), a.z, 0, 0, 0, (this.sub ? 1.75 : 1) + Math.sin(time * 0.006) * 0.04));
      if ((a.ring || a.me) && !a.hide && !this.sub) this.ring.setMatrixAt(r++, put(a.x, 0.08, a.z, Math.PI / 2, 0, 0, a.ring ? 1.15 + Math.sin(time * 0.02) * 0.1 : 1));
      const tag = (this.tags[i] ??= new Tag(this.scene, this.label));
      tag.sprite.visible = !a.hide && a.name !== '';
      tag.sprite.position.set(a.x, y + (this.sub ? 2.5 : 2.35) + 0.4 * this.label, a.z);
      tag.set(a.me ? '나' : a.name, a.color, a.me);
    });
    const n = Math.min(this.max, list.length);
    for (const m of [this.suit, this.body, this.fan]) if (m) { m.count = n; m.instanceMatrix.needsUpdate = true; }
    for (const m of [this.foot, this.hand]) if (m) { m.count = n * 2; m.instanceMatrix.needsUpdate = true; }
    if (this.suit.instanceColor) this.suit.instanceColor.needsUpdate = true;
    this.bubble.count = b; this.bubble.instanceMatrix.needsUpdate = true;
    this.ring.count = r; this.ring.instanceMatrix.needsUpdate = true;
  }
}
