const KEY = 'cs-lab-mode';
const saved = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
/** 역할을 바꾼다: 'host'는 게임 만들기, 'student'는 참가하기. */
export function enter(role) {
  try { sessionStorage.setItem(KEY, role); } catch { /* 저장이 막힌 브라우저 */ }
  location.assign(location.pathname);
}
// QR로 들어온 사람은 언제나 참가자다.
const role = new URLSearchParams(location.search).has('code') || saved() !== 'host' ? 'student' : 'host';
document.body.className = role;
import(role === 'host' ? './host.js' : './student.js');
