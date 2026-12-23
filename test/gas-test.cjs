// node test/gas-test.cjs
const make = require('./gas-mock.cjs');
let ok = 0, bad = 0; const t = (n, c, d) => { c ? ok++ : bad++; if (!c) console.log('FAIL', n, d === undefined ? '' : JSON.stringify(d)); };
const KST = s => Date.parse(s + '+09:00'); let seq = 0;
const body = (o = {}) => ({ action: 'submit', gameId: 'meteor-dodge', nickname: '수달', score: 100, sid: 'sid-0000-' + ++seq, clientId: 'client-' + String(++seq).padStart(4, '0'), ...o });
let g = make({ now: KST('2026-12-23T12:00:00') }); const code = r => r.error && r.error.code;
t('ping', g.get().ok); t('빈 랭킹', g.get({ action: 'board' }).data.games['meteor-dodge'].all.length === 0);
let r = g.post(body()); t('등록', r.ok && r.data.rank.all === 1 && r.data.rank.today === 1 && r.data.board.games['meteor-dodge'].all[0].n === '수달', r);
r = g.post(body({ nickname: '너구리', score: 300 })); t('더 높으면 1위', r.data.rank.all === 1);
r = g.post(body({ score: 50 })); t('낮은 점수는 최고 기록 유지', r.data.rank.all === 2 && r.data.rank.best === 100, r.data.rank);
t('닉네임당 한 줄', r.data.board.games['meteor-dodge'].all.length === 2);
t('등록 직후 랭킹에 반영', g.get({ action: 'board' }).data.games['meteor-dodge'].all[0].s === 300);
g.post(body({ gameId: 'one-to-25', nickname: '가', score: 20.456 })); r = g.post(body({ gameId: 'one-to-25', nickname: '나', score: 15.5 }));
t('시간 게임은 낮을수록 위', r.data.board.games['one-to-25'].all.map(x => x.s).join() === '15.5,20.46', r.data.board.games['one-to-25'].all);
r = g.post(body({ gameId: 'modu-crosswalk', score: 12, note: '휠체어<b>=' })); t('덧붙임 정리', r.data.board.games['modu-crosswalk'].all[0].m === '휠체어b', r);
const n = () => g.sheets['점수'].rows.length; let before = n();
const dup = body({ nickname: '중복' }); g.post(dup); r = g.post(dup); t('재시도는 한 번만 저장', r.ok && n() === before + 1); before = n();
const c = body({ nickname: '연타' }); g.post(c); t('연속 등록 제한', code(g.post({ ...c, sid: 'sid-other-1' })) === 'TOO_FAST'); g.st.now += 6000; t('기다리면 허용', g.post({ ...c, sid: 'sid-other-2' }).ok);
before = n();
for (const [k, v] of [['빈 닉', { nickname: ' ' }], ['긴 닉', { nickname: '가'.repeat(11) }], ['수식', { nickname: '=1+1' }], ['태그', { nickname: '<b>' }], ['욕설', { nickname: '시 발' }], ['밑줄뿐', { nickname: '__' }], ['숫자형 닉', { nickname: 5 }],
  ['문자 점수', { score: '100' }], ['범위 초과', { score: 1e9 }], ['0점', { score: 0 }], ['음수', { score: -5 }], ['null', { score: null }], ['시간 최소', { gameId: 'one-to-25', score: .1 }]]) t('거절 ' + k, code(g.post(body(v))) === 'INVALID', g.post(body(v)));
t('없는 게임', code(g.post(body({ gameId: 'x' }))) === 'NO_GAME'); t('원형 이름 게임', code(g.post(body({ gameId: 'constructor' }))) === 'NO_GAME');
t('sid 없음', code(g.post(body({ sid: '' }))) === 'BAD_REQUEST'); t('깨진 본문', code(g.post('{')) === 'BAD_REQUEST'); t('배열', code(g.post('[1]')) === 'BAD_REQUEST'); t('큰 본문', code(g.post(body({ x: 'a'.repeat(3000) }))) === 'BAD_REQUEST');
t('GET 등록 거절', code(g.get({ action: 'submit' })) === 'BAD_ACTION'); t('__proto__', code(g.post({ action: '__proto__' })) === 'BAD_ACTION');
t('거절은 저장 안 함', n() === before);
g.st.locked = true; t('잠금 실패는 BUSY', code(g.post(body())) === 'BUSY'); g.st.locked = false;
// 기간: 2026-12-23 수요일. 월요일은 12-21
g = make({ now: KST('2026-12-23T00:00:30') }); g.get({ action: 'board' }); if (!g.sheets['점수']) g.ctx.setup();
const add = (when, nick, s) => g.sheets['점수'].rows.push(['id', when, KST(when), 'meteor-dodge', nick, '', s]);
add('2026-12-20T23:59:59', '일요일', 900); add('2026-12-21T00:00:00', '월요일', 800); add('2026-12-22T23:59:59', '어제', 700); add('2026-12-23T00:00:00', '오늘', 600); add('2026-12-23T00:00:10', '동점', 600);
g.sheets['점수'].rows.push(['', '', '', 'meteor-dodge', '빈칸', '', ''], ['x', '', KST('2026-12-23T00:00:00'), 'meteor-dodge', '시트조작', '', 1e12]);
g.st.now += 61000; const m = g.get({ action: 'board' }).data.games['meteor-dodge']; const names = p => m[p].map(x => x.n).join();
t('오늘', names('today') === '오늘,동점', names('today')); t('이번 주', names('week') === '월요일,어제,오늘,동점', names('week')); t('전체', names('all') === '일요일,월요일,어제,오늘,동점', names('all'));
// 분당 한도, 목록 장애, 많은 양
g = make({ now: KST('2026-12-23T12:00:00') }); let cnt = 0; for (let i = 0; i < 160; i++) if (g.post(body({ nickname: 'p' + i, score: i + 1 })).ok) cnt++; t('분당 한도', cnt === 150, cnt);
t('10위까지만', g.get({ action: 'board' }).data.games['meteor-dodge'].all.length === 10);
g.st.fetchCode = 500; g.st.now += 400000; t('목록 장애 때 이전 규칙 사용', g.post(body()).ok);
g = make(); g.st.fetchCode = 500; t('처음부터 장애면 안내', code(g.get({ action: 'board' })) === 'BUSY');
g = make(); g.ctx.SpreadsheetApp.getActiveSpreadsheet = () => { throw new Error('비밀 경로'); }; r = g.get({ action: 'board' }); t('내부 오류 비노출', code(r) === 'SERVER' && !JSON.stringify(r).includes('비밀'));
g = make(); g.ctx.setup(); const T = Date.now(); for (let i = 0; i < 30000; i++) g.sheets['점수'].rows.push(['i', '', T, 'meteor-dodge', 'u' + i % 5000, '', i % 9000 + 1]); const s0 = performance.now(); g.get({ action: 'board' }); console.log('3만 건 계산', Math.round(performance.now() - s0) + 'ms');
console.log(`통과 ${ok}, 실패 ${bad}`); process.exit(bad ? 1 : 0);
