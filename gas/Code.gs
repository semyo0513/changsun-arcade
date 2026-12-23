/**
 * Code.gs — 창순기획 오락실 점수 서버 (구글 시트 + Apps Script)
 *
 * 하는 일: 점수 등록(submit), 랭킹 보기(board)
 * 준비: 구글 시트 > 확장 프로그램 > Apps Script 에 붙여 넣고 setup() 을 한 번 실행한다.
 * 배포: 배포 > 새 배포 > 유형 '웹 앱' > 실행 사용자 '나' > 액세스 '모든 사용자'
 *
 * 게임별 점수 규칙(순서, 범위)은 오락실의 games.json 에서 읽는다. 게임을 추가해도 이 파일은 고치지 않는다.
 * 잘못된 점수는 시트의 '점수' 탭에서 행을 지우면 된다. 랭킹에는 1분 안에 반영된다.
 *
 * 응답 형식: { ok: true, data: ... } 또는 { ok: false, error: { code, message } }
 */

// ===== 설정: 바꿀 값은 이 블록 한 곳에만 둔다 =====
const CONFIG = {
  GAMES_URL: 'https://semyo0513.github.io/changsun-arcade/games.json',
  SHEET_NAME: '점수',
  HEADERS: ['id', 'createdAt', 'ts', 'gameId', 'nickname', 'note', 'score'],
  TOP_N: 10,                 // 게임별로 보여 줄 순위 수
  NICK_MAX: 10,
  NOTE_MAX: 12,
  BODY_MAX: 2000,
  BOARD_CACHE_SEC: 60,       // 랭킹을 다시 계산하는 간격
  GAMES_CACHE_SEC: 300,      // games.json 을 다시 읽는 간격
  CLIENT_WAIT_SEC: 5,        // 한 기기의 연속 등록 간격
  PER_MINUTE_MAX: 150,       // 전체 분당 등록 한도
  LOCK_WAIT_MS: 10000,
  TIMEZONE: 'Asia/Seoul',
  // 닉네임에 쓸 수 없는 낱말. 띄어쓰기와 _ 를 빼고 비교한다.
  BLOCKED: ['시발', '씨발', '씨빨', '병신', '븅신', '개새', '새끼', '지랄', '좆', '존나', '섹스', '자지', '보지', '느금', '니애미', '한남', '한녀', 'fuck', 'shit', 'bitch', 'sex', 'nigger']
};

/** 사용자에게 보여 줄 수 있는 오류. 그 외 예외는 일반 문구로 바꿔 응답한다. */
class AppError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

// ===== 진입점 =====
const ROUTES = {
  ping:   { method: 'GET',  fn: function () { return { time: now_() }; } },
  board:  { method: 'GET',  fn: function () { return board_(); } },
  submit: { method: 'POST', fn: submit_ }
};

function dispatch_(method, req) {
  const action = String(req.action || (method === 'GET' ? 'ping' : ''));
  const route = Object.prototype.hasOwnProperty.call(ROUTES, action) ? ROUTES[action] : null;
  if (!route || route.method !== method) throw new AppError('BAD_ACTION', '지원하지 않는 요청입니다.');
  return route.fn(req);
}
function doGet(e) { return handle_(function () { return dispatch_('GET', (e && e.parameter) || {}); }); }
function doPost(e) { return handle_(function () { return dispatch_('POST', parseBody_(e)); }); }

/** 편집기에서 한 번 실행: 시트를 만들고 권한을 승인받는다. */
function setup() {
  getSheet_();
  const games = getGames_();
  console.log('설정 완료: 점수를 받는 게임 ' + Object.keys(games).length + '개');
}

// ===== 점수 등록 =====
function submit_(req) {
  const gameId = String(req.gameId || '');
  const games = getGames_();
  if (!Object.prototype.hasOwnProperty.call(games, gameId)) throw new AppError('NO_GAME', '랭킹에 참여하지 않는 게임입니다.');
  const rule = games[gameId];
  const nickname = cleanNickname_(req.nickname);
  const note = cleanNote_(req.note);
  const score = cleanScore_(req.score, rule);
  const sid = cleanId_(req.sid);
  const client = cleanId_(req.clientId);
  const cache = CacheService.getScriptCache();

  const rows = withLock_(function () {
    // 같은 등록이 다시 온 경우(응답을 못 받아 재시도) 두 번 저장하지 않는다.
    if (!cache.get('sid:' + sid)) {
      if (cache.get('wait:' + client)) throw new AppError('TOO_FAST', '조금 뒤에 다시 올려 주세요.');
      const minute = 'min:' + Math.floor(Date.now() / 60000);
      const count = Number(cache.get(minute) || 0);
      if (count >= CONFIG.PER_MINUTE_MAX) throw new AppError('BUSY', '접속이 몰려 있습니다. 잠시 후 다시 시도해 주세요.');
      getSheet_().appendRow([sid, now_(), Date.now(), gameId, nickname, note, score]);
      SpreadsheetApp.flush();
      cache.put('sid:' + sid, '1', 600);
      cache.put('wait:' + client, '1', CONFIG.CLIENT_WAIT_SEC);
      cache.put(minute, String(count + 1), 120);
    }
    return readRows_();
  });

  const ranks = rankAll_(rows, games);
  saveBoard_(toBoard_(ranks));
  const mine = {};
  ['today', 'week', 'all'].forEach(function (p) {
    const list = ranks[gameId][p];
    for (let i = 0; i < list.length; i++) if (list[i].n === nickname) { mine[p] = i + 1; if (p === 'all') mine.best = list[i].s; break; }
  });
  return { score: score, rank: mine, board: toBoard_(ranks) };
}

// ===== 랭킹 =====
function board_() {
  const hit = CacheService.getScriptCache().get('board');
  if (hit) return JSON.parse(hit);
  const b = toBoard_(rankAll_(readRows_(), getGames_()));
  saveBoard_(b);
  return b;
}
function saveBoard_(b) {
  // 캐시 한 칸의 크기 한도를 넘으면 저장하지 않고 매번 계산한다.
  try { CacheService.getScriptCache().put('board', JSON.stringify(b), CONFIG.BOARD_CACHE_SEC); } catch (err) { console.warn('랭킹 캐시 생략'); }
}

/** 게임별·기간별로 닉네임마다 가장 좋은 기록 하나만 남겨 순서대로 늘어놓는다. 동점이면 먼저 세운 기록이 앞선다. */
function rankAll_(rows, games) {
  const day = function (ts) { return Math.floor((ts + 9 * 3600000) / 86400000); }; // 한국 날짜
  const week = function (d) { return Math.floor((d + 3) / 7); };                   // 월요일 시작
  const today = day(Date.now());
  const best = {};
  Object.keys(games).forEach(function (id) { best[id] = { today: new Map(), week: new Map(), all: new Map() }; });
  rows.forEach(function (r) {
    if (!Object.prototype.hasOwnProperty.call(best, r.gameId)) return;
    const rule = games[r.gameId];
    if (!isFinite(r.score) || !isFinite(r.ts) || r.score < rule.min || r.score > rule.max) return;
    const d = day(r.ts), b = best[r.gameId];
    const put = function (map) {
      const old = map.get(r.nickname);
      if (!old || better_(rule, r.score, old.s) || (r.score === old.s && r.ts < old.t)) map.set(r.nickname, { n: r.nickname, s: r.score, m: r.note, t: r.ts });
    };
    put(b.all);
    if (week(d) === week(today)) put(b.week);
    if (d === today) put(b.today);
  });
  const out = {};
  Object.keys(best).forEach(function (id) {
    out[id] = {};
    ['today', 'week', 'all'].forEach(function (p) {
      out[id][p] = Array.from(best[id][p].values()).sort(function (a, b) {
        return a.s === b.s ? a.t - b.t : (better_(games[id], a.s, b.s) ? -1 : 1);
      });
    });
  });
  return out;
}
function better_(rule, a, b) { return rule.order === 'low' ? a < b : a > b; }
function toBoard_(ranks) {
  const games = {};
  Object.keys(ranks).forEach(function (id) {
    games[id] = {};
    ['today', 'week', 'all'].forEach(function (p) {
      games[id][p] = ranks[id][p].slice(0, CONFIG.TOP_N).map(function (x) { return x.m ? { n: x.n, s: x.s, m: x.m } : { n: x.n, s: x.s }; });
    });
  });
  return { time: now_(), games: games };
}

// ===== 게임 규칙: 오락실의 games.json 에서 읽는다 =====
function getGames_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('games');
  if (hit) return JSON.parse(hit);
  try {
    const res = UrlFetchApp.fetch(CONFIG.GAMES_URL, { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode());
    const games = {};
    (JSON.parse(res.getContentText()).games || []).forEach(function (g) {
      if (!/^[\w-]{1,64}$/.test(g.id || '') || (g.scoreOrder !== 'high' && g.scoreOrder !== 'low')) return;
      games[g.id] = {
        order: g.scoreOrder,
        min: typeof g.scoreMin === 'number' ? g.scoreMin : 0,
        max: typeof g.scoreMax === 'number' ? g.scoreMax : 1000000,
        decimals: Math.max(0, Math.min(3, Number(g.scoreDecimals) || 0))
      };
    });
    const text = JSON.stringify(games);
    cache.put('games', text, CONFIG.GAMES_CACHE_SEC);
    cache.put('gamesLast', text, 21600);
    return games;
  } catch (err) {
    console.error('게임 목록 읽기 실패: ' + err.message);
    const last = cache.get('gamesLast');
    if (last) return JSON.parse(last);
    throw new AppError('BUSY', '게임 정보를 읽지 못했습니다. 잠시 후 다시 시도해 주세요.');
  }
}

// ===== 검증 =====
/** 한글·영문·숫자·띄어쓰기·_ 만 허용한다. 수식(=, +, -, @)이 시트에 들어가는 것도 함께 막는다. */
function cleanNickname_(v) {
  if (typeof v !== 'string') throw new AppError('INVALID', '닉네임을 입력해 주세요.');
  const s = v.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!s) throw new AppError('INVALID', '닉네임을 입력해 주세요.');
  if (s.length > CONFIG.NICK_MAX) throw new AppError('INVALID', '닉네임은 ' + CONFIG.NICK_MAX + '자까지 쓸 수 있습니다.');
  if (!/^[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9_ ]+$/.test(s)) throw new AppError('INVALID', '닉네임에는 한글, 영문, 숫자만 쓸 수 있습니다.');
  const flat = s.toLowerCase().replace(/[ _]/g, '');
  if (!flat) throw new AppError('INVALID', '닉네임을 입력해 주세요.');
  if (CONFIG.BLOCKED.some(function (w) { return flat.indexOf(w) >= 0; })) throw new AppError('INVALID', '쓸 수 없는 낱말이 들어 있습니다. 다른 닉네임을 써 주세요.');
  return s;
}
/** 캐릭터 이름 같은 덧붙임. 게임이 보내는 값이므로 맞지 않으면 버린다. */
function cleanNote_(v) {
  if (typeof v !== 'string') return '';
  return v.normalize('NFC').replace(/[^가-힣A-Za-z0-9 ]/g, '').trim().slice(0, CONFIG.NOTE_MAX);
}
function cleanScore_(v, rule) {
  if (typeof v !== 'number' || !isFinite(v)) throw new AppError('INVALID', '점수 형식이 올바르지 않습니다.');
  const k = Math.pow(10, rule.decimals), s = Math.round(v * k) / k;
  if (s < rule.min || s > rule.max) throw new AppError('INVALID', '랭킹에 올릴 수 없는 점수입니다.');
  return s;
}
function cleanId_(v) {
  if (typeof v !== 'string' || !/^[\w-]{8,64}$/.test(v)) throw new AppError('BAD_REQUEST', '요청 형식이 올바르지 않습니다.');
  return v;
}
function parseBody_(e) {
  const raw = e && e.postData && e.postData.contents;
  let req = null;
  if (raw && raw.length <= CONFIG.BODY_MAX) { try { req = JSON.parse(raw); } catch (err) { req = null; } }
  if (!req || typeof req !== 'object' || Array.isArray(req)) throw new AppError('BAD_REQUEST', '요청 형식이 올바르지 않습니다.');
  return req;
}

// ===== 시트 =====
function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new AppError('SETUP', '스프레드시트가 연결되지 않았습니다.');
  let sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEET_NAME);
    sheet.appendRow(CONFIG.HEADERS);
    sheet.setFrozenRows(1);
    // 숫자로만 된 닉네임이나 날짜가 다른 모양으로 바뀌지 않게 글자로 고정한다.
    sheet.getRange('A:B').setNumberFormat('@');
    sheet.getRange('D:F').setNumberFormat('@');
  }
  return sheet;
}
function readRows_() {
  const sheet = getSheet_(), last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet.getRange(2, 1, last - 1, CONFIG.HEADERS.length).getValues().map(function (v) {
    return { ts: v[2] === '' ? NaN : Number(v[2]), gameId: String(v[3]), nickname: String(v[4]), note: String(v[5]), score: v[6] === '' ? NaN : Number(v[6]) };
  });
}

// ===== 공통 도구 =====
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(CONFIG.LOCK_WAIT_MS)) throw new AppError('BUSY', '접속이 몰려 있습니다. 잠시 후 다시 시도해 주세요.');
  try { return fn(); } finally { lock.releaseLock(); }
}
function now_() { return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm:ss'); }
function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function handle_(fn) {
  try {
    return json_({ ok: true, data: fn() });
  } catch (err) {
    if (err instanceof AppError) return json_({ ok: false, error: { code: err.code, message: err.message } });
    console.error('[ERROR] ' + (err && err.message)); // 요청 내용은 기록하지 않는다.
    return json_({ ok: false, error: { code: 'SERVER', message: '서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' } });
  }
}
