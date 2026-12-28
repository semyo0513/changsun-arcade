// 입장과 개설을 한 주소에서 한다. 고른 역할은 이 탭에만 기억해 새로고침해도 이어진다.
const KEY = 'cs-lab-mode';
const query = new URLSearchParams(location.search);
const saved = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };

/** 'host'는 게임 만들기, 'student'는 방 번호로 입장하기. */
export function enter(role) {
  try { sessionStorage.setItem(KEY, role); } catch { /* 저장이 막힌 브라우저 */ }
  query.delete('code');
  location.assign(location.pathname + (query.size ? `?${query}` : ''));
}

// QR로 들어온 사람은 언제나 참가자다.
const role = query.has('code') || saved() !== 'host' ? 'student' : 'host';
document.body.className = role;
import(role === 'host' ? './host.js' : './student.js');
