// Apps Script 서비스를 메모리로 흉내 내어 gas/Code.gs 를 그대로 실행한다. (실제 환경의 대체는 아니다)
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
module.exports = function makeGas(opt = {}) {
  const sheets = {}, cache = new Map(), st = { now: opt.now || null, fetchCode: 200, locked: false, fetches: 0 };
  const now = () => st.now ?? Date.now();
  const makeSheet = () => { const rows = []; return { rows, appendRow(r) { rows.push(r.slice()); }, getLastRow: () => rows.length, setFrozenRows() {},
    getRange(r, c, nr = 1, nc = 1) { return typeof r === 'string' ? { setNumberFormat() {} } : { getValues: () => rows.slice(r - 1, r - 1 + nr).map(x => x.slice(c - 1, c - 1 + nc)) }; } }; };
  class D extends Date { constructor(...a) { a.length ? super(...a) : super(now()); } static now() { return now(); } }
  const ctx = {
    Date: D, console: { log() {}, warn() {}, error() {} },
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = makeSheet()) }), flush() {} },
    LockService: { getScriptLock: () => ({ tryLock: () => !st.locked, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({
      get(k) { const v = cache.get(k); return v && v.until > now() ? v.v : null; },
      put(k, v, sec) { if (typeof v !== 'string') throw new Error('문자열만'); if (Buffer.byteLength(v) > 100 * 1024) throw new Error('Argument too large'); cache.set(k, { v, until: now() + sec * 1000 }); } }) },
    UrlFetchApp: { fetch() { st.fetches++; return { getResponseCode: () => st.fetchCode, getContentText: () => fs.readFileSync(path.join(root, 'games.json'), 'utf8') }; } },
    Utilities: { formatDate: d => new Date(d.getTime() + 9 * 3600000).toISOString().slice(0, 19).replace('T', ' ') },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ content: s, setMimeType() { return this; } }) }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'gas/Code.gs'), 'utf8'), ctx, { filename: 'Code.gs' });
  return { st, sheets, cache, ctx,
    get: p => JSON.parse(ctx.doGet({ parameter: p || {} }).content),
    post: b => JSON.parse(ctx.doPost({ postData: { contents: typeof b === 'string' ? b : JSON.stringify(b) } }).content) };
};
