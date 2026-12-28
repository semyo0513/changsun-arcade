// 해류 배달망의 지도. 큰 화면과, 방장이 함께 플레이할 때의 참가자 화면이 같이 쓴다.
import { h, LABS, path2d } from './common.js';

/** 지도 캔버스를 만든다. board()는 지금 지도 상태, me는 내 갈림길 번호(없으면 -1)다. */
export function seaMap(board, me = -1) {
  const canvas = h('canvas', { role: 'img', ariaLabel: '갈림길 지도와 이동 중인 캡슐' });
  const spots = new Map();
  let seen = false;
  const loop = (time) => {
    if (canvas.isConnected) seen = true; else if (seen) return;
    requestAnimationFrame(loop);
    const b = board();
    if (b && canvas.isConnected) draw(canvas, spots, b, me, time);
  };
  requestAnimationFrame(loop);
  return canvas;
}

function draw(canvas, spots, b, me, time) {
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
    if (i === me) { c.beginPath(); c.arc(x, y, R + 7, 0, 7); c.strokeStyle = '#ffd45e'; c.lineWidth = 4; c.stroke(); }
    c.font = `${label}px Jua, sans-serif`;
    c.fillStyle = n.name ? '#fff' : '#86aab6';
    // 좁은 지도에서는 글자가 겹치므로 내 위치와 연구동만 적는다.
    if (W >= 520 || i === me) c.fillText(i === me ? '나' : n.name || '로봇', x, y + R + label + 3);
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
