/**
 * 美國升降息儀表板 — 自動更新程式（Google Apps Script）
 *
 * 第一次使用：在上方選單選「setup」→ 按「執行」→ 依畫面授權。
 * 之後每天台灣時間 07:00 與 23:00 自動更新，不需要再動。
 * 另外每小時檢查一次：數據公布後 3 小時內會自動完整更新；其他時間只試抓市場預期。
 * 想改計分門檻、權重：直接改試算表的「規則」分頁。
 * 想加新的公布日期：改「日程」分頁（日期、時間都是美東時間）。
 */

var TZ_TW = 'Asia/Taipei';
var TZ_ET = 'America/New_York';
var FF_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';

// 各指標用到的 FRED 資料代碼
var SERIES = {
  PCEPILFE: 'core PCE 物價指數',
  CPILFESL: '核心 CPI 指數',
  UNRATE: '失業率',
  PAYEMS: '非農就業人數',
  CES0500000003: '平均時薪',
  DCOILWTICO: 'WTI 油價',
  SP500: 'S&P 500',
  EFFR: '聯邦基金有效利率',
  DFEDTARL: '聯邦基金目標區間下限',
  DFEDTARU: '聯邦基金目標區間上限',
  DGS2: '美國 2 年期公債殖利率',
  ICSA: '初領失業金人數',
  PCEPI: '整體 PCE 物價指數',
  PPIFIS: 'PPI 最終需求指數',
  NFCI: '芝加哥聯準銀行金融情勢指數',
  NROU: '自然失業率（CBO）'
};

// Forex Factory 上的事件名稱（用來抓市場預期）
var FF_TITLES = {
  core_pce: 'Core PCE Price Index m/m',
  core_cpi: 'Core CPI m/m',
  unrate: 'Unemployment Rate',
  nfp: 'Non-Farm Employment Change',
  ahe: 'Average Hourly Earnings m/m',
  icsa: 'Unemployment Claims',
  ppi: 'PPI m/m'
};

// 各指標對應的公布類型（「日程」分頁的第一欄）
var RELEASE_TYPE = { core_pce: 'PCE', core_cpi: 'CPI', unrate: '就業', nfp: '就業', ahe: '就業', pce: 'PCE', ppi: 'PPI' };

var DEFAULT_RULES = [
  ['key', '指標', '縮寫', '權重', '偏升息門檻', '偏降息門檻', '說明（改門檻後說明會自動更新在網頁上）'],
  ['core_pce', '核心 PCE', 'Core PCE', 0, 2.0, 2.0, '聯準會官方長期通膨目標 2%：高於 2% → 高於2%；小於等於 2% → 達標（僅對照官方目標，不直接判定升降息）'],
  ['core_cpi', '核心 CPI', 'Core CPI', 0, 0.17, 0.17, '月增率 3 個月平均對照年化 2%（0.17%）：高於 0.17% → 高於2%；小於等於 0.17% → 達標（不直接判定升降息）'],
  ['unrate', '失業率', 'UR', 2, 0, 0.5, '低於自然失業率（CBO 估計）且沒有比 3 個月前高 → 偏升息；觸發薩姆法則（3 個月平均比過去 12 個月最低點上升 ≥ 0.5 個百分點）→ 偏降息'],
  ['nfp', '非農', 'NFP', 0, '', '', '沒有公認固定升降息門檻，僅呈現數據、3 個月平均與市場預期'],
  ['ahe', '時薪年增', 'AHE', 0, '', '', '沒有官方固定升降息門檻，僅呈現年增率、市場預期與 3%～3.5% 經驗參考區間'],
  ['icsa', '初領失業金', 'ICSA', 0, '', '', '沒有公認固定升降息門檻，僅呈現每週人數、4 週平均與市場預期'],
  ['wti', '油價', 'WTI', 0, '', '', '沒有公認固定升降息門檻，僅呈現每日價格、一年平均與走勢'],
  ['spx', '標普 500', 'SPX', 0, 20, -20, '市場公認牛熊定義（僅供觀察，不直接判定升降息）：牛市中自波段高點跌超過 20% 轉熊市；熊市中自波段低點漲超過 20% 轉牛市'],
  ['nfci', '金融情勢', 'NFCI', 1, '', 0, '芝加哥聯準銀行官方定義：大於 0 代表金融環境比歷史平均緊縮（市場出現壓力）→ 偏降息；小於等於 0 → 中性'],
  ['taylor', '泰勒法則', 'Taylor', 1, 0.5, -0.5, '建議利率比實際利率高出升息門檻以上 → 偏升息；低於降息門檻 → 偏降息'],
  ['fed_rate', '聯邦基金利率', 'Fed Rate', 0, 0.25, -0.25, '客觀標示近 3 個月實際利率變動：升息達 1 碼（0.25%）以上 → 升息中；降息達 1 碼以上 → 降息中；未變動 → 不變'],
  ['us2y', '2 年期公債', 'US2Y', 1, 0.25, -0.25, '殖利率高於目前目標利率上限 1 碼（0.25%）以上 → 偏升息（市場定價升息）；低於目標利率下限 1 碼以上 → 偏降息（市場定價降息）'],
  ['pce', '整體 PCE', 'PCE', 0, 2.0, 2.0, '聯準會官方長期通膨目標 2%：高於 2% → 高於2%；小於等於 2% → 達標（僅對照官方目標，不直接判定升降息）'],
  ['ppi', '生產者物價', 'PPI', 0, '', '', '沒有公認固定升降息門檻，僅呈現年增率與市場預期']
];

var DEFAULT_SETTINGS = [
  ['項目', '值', '說明'],
  ['綜合偏升息門檻', 3, '總分大於等於這個數字，顯示「偏升息」'],
  ['綜合偏降息門檻', -3, '總分小於等於這個數字，顯示「偏降息」'],
  ['泰勒法則中性利率', 0.5, '實質中性利率 r*（%），常見假設 0.5～1'],
  ['FRED API 金鑰', '', '平常留白。只有 FRED 擋住免金鑰下載時才需要填'],
  ['FedWatch 網址', 'https://www.cmegroup.com/cn-t/markets/interest-rates/cme-fedwatch-tool.html', '']
];

// 日程：類型、美東日期、美東時間（BLS、BEA、聯準會公布的官方日程）
var DEFAULT_SCHEDULE = [
  ['類型', '美東日期', '美東時間', '備註'],
  ['PCE', '2026-10-29', '08:30', '9 月資料'], ['PCE', '2026-11-25', '08:30', '10 月資料'], ['PCE', '2026-12-23', '08:30', '11 月資料'],
  ['PCE', '2027-01-28', '08:30', ''], ['PCE', '2027-02-25', '08:30', ''], ['PCE', '2027-03-31', '08:30', ''], ['PCE', '2027-04-29', '08:30', ''],
  ['PCE', '2027-05-27', '08:30', ''], ['PCE', '2027-06-25', '08:30', ''], ['PCE', '2027-07-29', '08:30', ''], ['PCE', '2027-08-25', '08:30', ''],
  ['PCE', '2027-09-30', '08:30', ''], ['PCE', '2027-10-28', '08:30', ''], ['PCE', '2027-11-24', '08:30', ''], ['PCE', '2027-12-22', '08:30', ''],
  ['CPI', '2026-11-10', '08:30', '10 月資料'], ['CPI', '2026-12-10', '08:30', '11 月資料'],
  ['CPI', '2027-01-13', '08:30', ''], ['CPI', '2027-02-11', '08:30', ''], ['CPI', '2027-03-10', '08:30', ''], ['CPI', '2027-04-13', '08:30', ''],
  ['CPI', '2027-05-12', '08:30', ''], ['CPI', '2027-06-10', '08:30', ''], ['CPI', '2027-07-14', '08:30', ''], ['CPI', '2027-08-11', '08:30', ''],
  ['CPI', '2027-09-14', '08:30', ''], ['CPI', '2027-10-14', '08:30', ''], ['CPI', '2027-11-10', '08:30', ''], ['CPI', '2027-12-10', '08:30', ''],
  ['就業', '2026-11-06', '08:30', '10 月資料'], ['就業', '2026-12-04', '08:30', '11 月資料'],
  ['就業', '2027-01-08', '08:30', ''], ['就業', '2027-02-05', '08:30', ''], ['就業', '2027-03-05', '08:30', ''], ['就業', '2027-04-02', '08:30', ''],
  ['就業', '2027-05-07', '08:30', ''], ['就業', '2027-06-04', '08:30', ''], ['就業', '2027-07-02', '08:30', ''], ['就業', '2027-08-06', '08:30', ''],
  ['就業', '2027-09-03', '08:30', ''], ['就業', '2027-10-08', '08:30', ''], ['就業', '2027-11-05', '08:30', ''], ['就業', '2027-12-03', '08:30', ''],
  ['PPI', '2026-11-13', '08:30', '10 月資料'], ['PPI', '2026-12-15', '08:30', '11 月資料'],
  ['PPI', '2027-01-14', '08:30', ''], ['PPI', '2027-02-12', '08:30', ''], ['PPI', '2027-03-12', '08:30', ''], ['PPI', '2027-04-14', '08:30', ''],
  ['PPI', '2027-05-13', '08:30', ''], ['PPI', '2027-06-11', '08:30', ''], ['PPI', '2027-07-15', '08:30', ''], ['PPI', '2027-08-10', '08:30', ''],
  ['PPI', '2027-09-10', '08:30', ''], ['PPI', '2027-10-15', '08:30', ''], ['PPI', '2027-11-12', '08:30', ''], ['PPI', '2027-12-15', '08:30', ''],
  ['FOMC', '2026-10-28', '14:00', ''], ['FOMC', '2026-12-09', '14:00', ''],
  ['FOMC', '2027-01-27', '14:00', ''], ['FOMC', '2027-03-17', '14:00', ''], ['FOMC', '2027-04-28', '14:00', ''], ['FOMC', '2027-06-09', '14:00', ''],
  ['FOMC', '2027-07-28', '14:00', ''], ['FOMC', '2027-09-15', '14:00', ''], ['FOMC', '2027-11-17', '14:00', '10/27 那次只討論策略、不做利率決策']
];

/* ===================== 進入點 ===================== */

/** 第一次執行：建立分頁、設定每日自動更新、跑一次更新 */
function setup() {
  var ss = getSS_();
  ensureSheet_(ss, '規則', DEFAULT_RULES);
  syncRuleNotes_(ss);
  ensureSheet_(ss, '設定', DEFAULT_SETTINGS);
  ensureSheet_(ss, '日程', DEFAULT_SCHEDULE);
  syncSchedule_(ss);
  ensureSheet_(ss, '預期值', [['key', '公布時間(UTC)', '預期', '前值', '抓取時間']]);
  ensureSheet_(ss, '輸出', [['（程式自動產生，請勿修改）']]);
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var f = t.getHandlerFunction();
    if (f === 'update' || f === 'updateForecasts') ScriptApp.deleteTrigger(t);
  });
  [7, 23].forEach(function (h) {
    ScriptApp.newTrigger('update').timeBased().atHour(h).everyDays(1).inTimezone(TZ_TW).create();
  });
  ScriptApp.newTrigger('updateForecasts').timeBased().everyHours(1).create();
  update();
  Logger.log('完成。試算表網址：' + ss.getUrl());
}

/** 抓資料、計分、寫入「輸出」分頁 */
function update() {
  var ss = getSS_();
  var settings = readSettings_(ss);
  var rules = readRules_(ss);
  var schedule = readSchedule_(ss);
  var now = new Date();

  var data = {}, errors = [], ffError = null;
  Object.keys(SERIES).forEach(function (id) {
    try { data[id] = fetchFred_(id, settings['FRED API 金鑰']); }
    catch (e) { errors.push(id + '：' + e.message); }
  });

  try { saveForecasts_(ss, fetchFF_()); } catch (e) { ffError = e.message; }
  var forecasts = readForecasts_(ss);

  var out = ss.getSheetByName('輸出');
  var old = null;
  try { old = JSON.parse(out.getRange('A2').getValue() || 'null'); } catch (e) {}

  var result = buildDashboard(data, rules, settings, schedule, forecasts, now, old);
  result.errors = errors;
  result.ffOk = !ffError;
  out.getRange('A2').setValue(JSON.stringify(result));
  out.getRange('A3').setValue('最後更新：' + Utilities.formatDate(now, TZ_TW, 'yyyy/MM/dd HH:mm') + (errors.length ? '　錯誤：' + errors.join('；') : '') + (ffError ? '　市場預期：' + ffError : ''));
}

/** 每小時執行：數據剛公布（3 小時內）就做完整更新；其他時間只抓市場預期 */
function updateForecasts() {
  var ss = getSS_();
  var now = Date.now();
  var justReleased = readSchedule_(ss).some(function (s) {
    var t = new Date(s.at).getTime();
    return now - t >= 0 && now - t <= 3 * 3600e3;
  });
  if (justReleased) { update(); return; }
  var events = fetchFF_();
  var before = JSON.stringify(readForecasts_(ss));
  saveForecasts_(ss, events);
  if (JSON.stringify(readForecasts_(ss)) !== before) update();
}

/** 網頁讀資料用 */
function doGet() {
  var json = getSS_().getSheetByName('輸出').getRange('A2').getValue() || '{}';
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/* ===================== 讀寫試算表 ===================== */

function getSS_() {
  var ss = null;
  try { ss = SpreadsheetApp.getActive(); } catch (e) {}
  if (ss) return ss;
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SS_ID');
  if (id) return SpreadsheetApp.openById(id);
  ss = SpreadsheetApp.create('美國升降息儀表板');
  props.setProperty('SS_ID', ss.getId());
  return ss;
}

function ensureSheet_(ss, name, rows) {
  var sh = ss.getSheetByName(name);
  if (sh) return sh;
  sh = ss.insertSheet(name);
  var w = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
  var padded = rows.map(function (r) { while (r.length < w) r = r.concat(['']); return r; });
  sh.getRange(1, 1, padded.length, w).setNumberFormat('@').setValues(padded);
  sh.setFrozenRows(1);
  return sh;
}

/** 程式更新規則邏輯後，把「規則」分頁的說明欄同步成新版（不動你改過的門檻和權重；若是舊版預設門檻則自動升級） */
function syncRuleNotes_(ss) {
  var sh = ss.getSheetByName('規則'), rows = sh.getDataRange().getValues();
  var legacy = {
    core_pce: [2.5, 2.5], pce: [2.5, 2.5], core_cpi: [0.25, 0.17], unrate: [0, 0.3],
    nfp: [150, 50], ahe: [3.5, 3], icsa: [210, 250], wti: [10, -10], ppi: [3, 2], spx: ['', -10], fed_rate: [0.25, -0.25]
  };
  function eq_(a, b) { return b === '' ? String(a).trim() === '' : (String(a).trim() !== '' && Number(a) === b); }
  DEFAULT_RULES.slice(1).forEach(function (d) {
    var found = false;
    for (var i = 1; i < rows.length; i++) if (rows[i][0] === d[0]) {
      sh.getRange(i + 1, 7).setValue(d[6]);
      var old = legacy[d[0]];
      if (old && eq_(rows[i][4], old[0]) && eq_(rows[i][5], old[1])) {
        sh.getRange(i + 1, 4, 1, 3).setValues([[d[3], d[4], d[5]]]);
      }
      found = true;
    }
    if (!found) sh.appendRow(d);
  });
}

/** 把程式內建、但「日程」分頁還沒有的日期補進去（不刪你自己加的） */
function syncSchedule_(ss) {
  var sh = ss.getSheetByName('日程'), tz = ss.getSpreadsheetTimeZone();
  var have = {};
  sh.getDataRange().getValues().slice(1).forEach(function (r) {
    var d = r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd') : String(r[1]).trim();
    have[r[0] + '|' + d] = true;
  });
  var add = DEFAULT_SCHEDULE.slice(1).filter(function (r) { return !have[r[0] + '|' + r[1]]; });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 4).setNumberFormat('@').setValues(add);
}

function readSettings_(ss) {
  var o = {};
  ss.getSheetByName('設定').getDataRange().getValues().slice(1).forEach(function (r) { o[r[0]] = r[1]; });
  return o;
}

function readRules_(ss) {
  var o = {};
  ss.getSheetByName('規則').getDataRange().getValues().slice(1).forEach(function (r) {
    if (!r[0]) return;
    o[r[0]] = { name: r[1], abbr: r[2], weight: num_(r[3], 1), hike: r[4] === '' ? null : num_(r[4], null), cut: r[5] === '' ? null : num_(r[5], null), text: r[6] };
  });
  return o;
}

function readSchedule_(ss) {
  // 試算表會把「2026-12-09」「08:30」自動變成日期／時間格式，要用試算表自己的時區轉回文字
  var tz = ss.getSpreadsheetTimeZone();
  return ss.getSheetByName('日程').getDataRange().getValues().slice(1).filter(function (r) { return r[0] && r[1]; }).map(function (r) {
    var d = r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd') : String(r[1]).trim().replace(/\//g, '-');
    var t = r[2] instanceof Date ? Utilities.formatDate(r[2], tz, 'HH:mm') : String(r[2] || '08:30').trim().slice(0, 5);
    var dm = d.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (dm) d = dm[1] + '-' + ('0' + dm[2]).slice(-2) + '-' + ('0' + dm[3]).slice(-2);
    if (/^\d:/.test(t)) t = '0' + t;
    return { type: String(r[0]), at: Utilities.parseDate(d + ' ' + t, TZ_ET, 'yyyy-MM-dd HH:mm').toISOString() };
  });
}

function readForecasts_(ss) {
  return ss.getSheetByName('預期值').getDataRange().getValues().slice(1).filter(function (r) { return r[0]; }).map(function (r) {
    return { key: r[0], at: r[1] instanceof Date ? r[1].toISOString() : String(r[1]), forecast: String(r[2]), previous: String(r[3]) };
  });
}

function saveForecasts_(ss, events) {
  var sh = ss.getSheetByName('預期值');
  var rows = sh.getDataRange().getValues();
  var nowStr = new Date().toISOString();
  events.forEach(function (ev) {
    var found = false;
    for (var i = 1; i < rows.length; i++) {
      var at = rows[i][1] instanceof Date ? rows[i][1].toISOString() : String(rows[i][1]);
      if (rows[i][0] === ev.key && at === ev.at) {
        if (ev.forecast) { rows[i][2] = ev.forecast; rows[i][3] = ev.previous; rows[i][4] = nowStr; }
        found = true;
      }
    }
    if (!found) rows.push([ev.key, ev.at, ev.forecast, ev.previous, nowStr]);
  });
  rows = rows.map(function (r) { return [r[0], r[1] instanceof Date ? r[1].toISOString() : String(r[1]), String(r[2]), String(r[3]), String(r[4])]; });
  sh.getRange(1, 1, rows.length, 5).setNumberFormat('@').setValues(rows);
}

/* ===================== 抓外部資料 ===================== */

function fetchFred_(id, apiKey) {
  var days = id === 'SP500' ? 3700 : 800;
  var start = Utilities.formatDate(new Date(Date.now() - days * 864e5), 'UTC', 'yyyy-MM-dd');
  if (apiKey) {
    var url = 'https://api.stlouisfed.org/fred/series/observations?series_id=' + id + '&api_key=' + apiKey + '&file_type=json&observation_start=' + start;
    var j = JSON.parse(UrlFetchApp.fetch(url).getContentText());
    return j.observations.filter(function (o) { return o.value !== '.'; }).map(function (o) { return { d: o.date, v: Number(o.value) }; });
  }
  var res = UrlFetchApp.fetch('https://fred.stlouisfed.org/graph/fredgraph.csv?id=' + id + '&cosd=' + start, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('FRED 回應 ' + res.getResponseCode() + '（可在「設定」填 API 金鑰）');
  return parseFredCsv(res.getContentText());
}

function fetchFF_() {
  var code = 0;
  for (var i = 0; i < 3; i++) {
    if (i) Utilities.sleep(15000);
    var res = UrlFetchApp.fetch(FF_URL, { muteHttpExceptions: true, headers: { 'User-Agent': 'Mozilla/5.0 (family dashboard)' } });
    code = res.getResponseCode();
    if (code === 200) return pickFFEvents(JSON.parse(res.getContentText()));
  }
  throw new Error('回應 ' + code + '（暫時被擋，之後每小時會再試）');
}

/* ===================== 計算（純函式，可單獨測試） ===================== */

function num_(v, dflt) { var n = Number(v); return v === '' || v === null || isNaN(n) ? dflt : n; }

function parseFredCsv(text) {
  var lines = String(text).trim().split(/\r?\n/);
  if (!/^[A-Za-z_]+,/.test(lines[0])) throw new Error('FRED 回傳的不是 CSV');
  // 缺資料的日子 FRED 會給空白或「.」，要跳過（不能當成 0）
  return lines.slice(1).map(function (l) { var p = l.split(','); return { d: p[0], raw: (p[1] || '').trim() }; })
    .filter(function (o) { return /^\d{4}-\d{2}-\d{2}$/.test(o.d) && o.raw !== '' && o.raw !== '.' && !isNaN(Number(o.raw)); })
    .map(function (o) { return { d: o.d, v: Number(o.raw) }; });
}

function pickFFEvents(list) {
  var out = [];
  (list || []).forEach(function (e) {
    if (e.country !== 'USD') return;
    Object.keys(FF_TITLES).forEach(function (k) {
      if (e.title === FF_TITLES[k]) out.push({ key: k, at: new Date(e.date).toISOString(), forecast: e.forecast || '', previous: e.previous || '' });
    });
  });
  return out;
}

function ym_(d) { return d.slice(0, 7); }
function addMonths_(ymStr, n) {
  var y = Number(ymStr.slice(0, 4)), m = Number(ymStr.slice(5, 7)) - 1 + n;
  y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
  return y + '-' + (m < 9 ? '0' : '') + (m + 1);
}
function byMonth_(arr) { var o = {}; (arr || []).forEach(function (x) { o[ym_(x.d)] = x.v; }); return o; }
function lastMonth_(arr) { return arr && arr.length ? ym_(arr[arr.length - 1].d) : null; }
function yoySeries_(arr) {
  var m = byMonth_(arr), out = [];
  Object.keys(m).sort().forEach(function (k) {
    var p = m[addMonths_(k, -12)];
    // 一年前那個月剛好缺資料（例如 2025 年 10 月美國政府關門）時，用前後兩個月平均補上
    if (!p && m[addMonths_(k, -13)] && m[addMonths_(k, -11)]) p = (m[addMonths_(k, -13)] + m[addMonths_(k, -11)]) / 2;
    if (p) out.push({ m: k, v: (m[k] / p - 1) * 100 });
  });
  return out;
}
function momSeries_(arr) {
  var m = byMonth_(arr), out = [];
  Object.keys(m).sort().forEach(function (k) { var p = m[addMonths_(k, -1)]; if (p) out.push({ m: k, v: (m[k] / p - 1) * 100 }); });
  return out;
}
function diffSeries_(arr) {
  var m = byMonth_(arr), out = [];
  Object.keys(m).sort().forEach(function (k) { var p = m[addMonths_(k, -1)]; if (p !== undefined) out.push({ m: k, v: m[k] - p }); });
  return out;
}
function find_(series, m) { for (var i = 0; i < series.length; i++) if (series[i].m === m) return series[i].v; return null; }
function atOrBefore_(series, m) { var v = null; series.forEach(function (x) { if (x.m <= m) v = x.v; }); return v; }
function lastN_(series, n) { return series.slice(Math.max(0, series.length - n)); }
function r_(v, d) { var p = Math.pow(10, d); return Math.round(v * p) / p; }
function pct_(v, d) { return v === null || v === undefined ? '—' : r_(v, d).toFixed(d) + '%'; }
function wan_(k) { return (k >= 0 ? '+' : '') + r_(k / 10, 1).toFixed(1) + '萬'; }
function wanNum_(k) { return r_(k / 10, 1).toFixed(1) + '萬'; }
function mLabel_(m) { return Number(m.slice(5, 7)) + ' 月'; }
function sig_(hike, cut) { return hike ? 1 : cut ? -1 : 0; }

/** 解析預期值字串，例如 "0.3%"、"82K"、"-15K" */
function parseFF_(s) {
  if (s === null || s === undefined) return null;
  var m = String(s).replace(/,/g, '').match(/^(-?[\d.]+)\s*([KMB%])?/i);
  if (!m) return null;
  var v = Number(m[1]), u = (m[2] || '').toUpperCase();
  if (u === 'M') v *= 1000;
  return isNaN(v) ? null : v;
}

/** 由所有原始資料算出網頁要用的內容 */
function buildDashboard(data, rules, settings, schedule, forecasts, now, old) {
  var nowIso = now.toISOString();
  var inds = [];
  var oldMap = {};
  ((old && old.indicators) || []).forEach(function (x) { oldMap[x.key] = x; });

  function safe(key, fn) {
    try { var x = fn(); x.key = key; inds.push(x); }
    catch (e) { if (oldMap[key]) { var o = oldMap[key]; o.stale = true; inds.push(o); } }
  }
  var defRuleMap = {};
  DEFAULT_RULES.slice(1).forEach(function (d) {
    defRuleMap[d[0]] = { name: d[1], abbr: d[2], weight: d[3], hike: d[4] === '' ? null : d[4], cut: d[5] === '' ? null : d[5], text: d[6] };
  });
  function R(key) { return rules[key] || defRuleMap[key] || { name: key, abbr: '', weight: 1, hike: null, cut: null, text: '' }; }

  var corePceY = yoySeries_(data.PCEPILFE), corePceM = momSeries_(data.PCEPILFE);
  var cpiM = momSeries_(data.CPILFESL);
  var ur = (data.UNRATE || []).map(function (x) { return { m: ym_(x.d), v: x.v }; });
  var nfp = diffSeries_(data.PAYEMS);
  var aheY = yoySeries_(data.CES0500000003), aheM = momSeries_(data.CES0500000003);
  var icsaK = (data.ICSA || []).map(function (x) { return { d: x.d, v: x.v / 1000 }; });
  var pceY = yoySeries_(data.PCEPI), ppiY = yoySeries_(data.PPIFIS), ppiM = momSeries_(data.PPIFIS);

  // 實際值（以市場預期的單位）：某月份的數字
  var actualFor = {
    core_pce: function (m) { return find_(corePceM, m); },
    core_cpi: function (m) { return find_(cpiM, m); },
    unrate: function (m) { return find_(ur, m); },
    nfp: function (m) { return find_(nfp, m); },
    ahe: function (m) { return find_(aheM, m); },
    ppi: function (m) { return find_(ppiM, m); }
  };
  var unitFmt = {
    core_pce: function (v) { return pct_(v, 1); }, core_cpi: function (v) { return pct_(v, 1); },
    unrate: function (v) { return pct_(v, 1); }, nfp: function (v) { return wan_(v); }, ahe: function (v) { return pct_(v, 1); },
    icsa: function (v) { return wanNum_(v); }, ppi: function (v) { return pct_(v, 1); }
  };
  var unitLabel = { core_pce: '月增', core_cpi: '月增', unrate: '', nfp: '', ahe: '月增', icsa: '', ppi: '月增' };
  var hawkHigher = { core_pce: true, core_cpi: true, unrate: false, nfp: true, ahe: true, icsa: false, ppi: true };

  function releaseInfo(key) {
    var type = RELEASE_TYPE[key];
    var list = type
      ? schedule.filter(function (s) { return s.type === type; }).map(function (s) { return s.at; }).sort()
      : forecasts.filter(function (f) { return f.key === key; }).map(function (f) { return f.at; }).sort();
    var last = null, next = null;
    list.forEach(function (at) { if (at <= nowIso) last = at; else if (!next) next = at; });
    function fc(at) {
      if (!at) return null;
      var t = new Date(at).getTime(), best = null;
      forecasts.forEach(function (f) { if (f.key === key && Math.abs(new Date(f.at).getTime() - t) < 36 * 3600e3 && f.forecast) best = f.forecast; });
      return best;
    }
    var nf = next ? parseFF_(fc(next)) : null;
    var info = { last: null, next: next ? { at: next, label: unitLabel[key], forecast: nf === null ? null : unitFmt[key](nf) } : null };
    if (last && key !== 'icsa' && !actualFor[key]) info.last = { at: last };
    else if (last) {
      var act = null;
      if (key === 'icsa') {
        var lastEtDate = Utilities.formatDate(new Date(last), TZ_ET, 'yyyy-MM-dd');
        var minEtDate = new Date(new Date(lastEtDate + 'T12:00:00Z').getTime() - 10 * 864e5).toISOString().slice(0, 10);
        icsaK.forEach(function (o) { if (o.d <= lastEtDate && o.d >= minEtDate) act = o.v; });
      } else {
        var etMonth = Utilities.formatDate(new Date(last), TZ_ET, 'yyyy-MM');
        var refM = addMonths_(etMonth, -1);
        act = actualFor[key](refM);
      }
      var f = fc(last), fv = parseFF_(f), beat = null, dir = null;
      if (act !== null && fv !== null) {
        var a = (key === 'nfp' || key === 'icsa') ? Math.round(act) : r_(act, 1);
        dir = a === fv ? 'same' : a > fv ? 'above' : 'below';
        beat = a === fv ? 'same' : ((a > fv) === hawkHigher[key] ? 'hot' : 'cool');
      }
      info.last = { at: last, label: unitLabel[key], actual: act === null ? null : unitFmt[key](act), forecast: fv === null ? null : unitFmt[key](fv), beat: beat, dir: dir };
    }
    return info;
  }

  // 1. 核心 PCE（僅對照聯準會 2% 官方目標，不直接判定升降息）
  safe('core_pce', function () {
    var c = R('core_pce'), L = corePceY[corePceY.length - 1], p3 = atOrBefore_(corePceY, addMonths_(L.m, -3));
    var target = c.hike !== null ? c.hike : 2.0;
    var badge = L.v > target ? { text: '高於2%', cls: 'up' } : { text: '達標', cls: 'dn' };
    return { name: c.name, abbr: c.abbr, display: pct_(L.v, 1), period: mLabel_(L.m), weight: c.weight, signal: 0, badge: badge,
      rule: '年增率 ' + pct_(L.v, 1) + '（3 個月前 ' + pct_(p3, 1) + '）。聯準會官方長期通膨目標為 ' + target + '%：高於 ' + target + '% → 高於2%；小於等於 ' + target + '% → 達標（僅對照官方目標，不直接判定升降息）',
      spark: { type: 'line', ref: 2, pts: lastN_(corePceY, 13).map(function (x) { return [x.m, r_(x.v, 2)]; }) }, release: releaseInfo('core_pce') };
  });
  // 2. 核心 CPI（月增 3 個月平均對照年化 2%，不直接判定升降息）
  safe('core_cpi', function () {
    var c = R('core_cpi'), L = cpiM[cpiM.length - 1];
    var avg3 = lastN_(cpiM, 3).reduce(function (a, x) { return a + x.v; }, 0) / 3;
    var target = c.cut !== null ? c.cut : 0.17;
    var badge = avg3 > target ? { text: '高於2%', cls: 'up' } : { text: '達標', cls: 'dn' };
    return { name: c.name, abbr: c.abbr, display: pct_(L.v, 2), period: mLabel_(L.m), weight: c.weight, signal: 0, badge: badge,
      rule: '最新月增 ' + pct_(L.v, 2) + '，3 個月平均 ' + pct_(avg3, 2) + '。對照聯準會 2% 目標換算月增率（約 ' + target + '%）：高於 ' + target + '% → 高於2%；小於等於 ' + target + '% → 達標（不直接判定升降息）',
      spark: { type: 'bar', ref: null, pts: lastN_(cpiM, 12).map(function (x) { return [x.m, r_(x.v, 2)]; }) }, release: releaseInfo('core_cpi') };
  });
  // 3. 失業率（自然失業率 + 薩姆法則）
  safe('unrate', function () {
    var c = R('unrate'), L = ur[ur.length - 1], p3 = atOrBefore_(ur, addMonths_(L.m, -3)), d = r_(L.v - p3, 2);
    var nr = (data.NROU || []).map(function (x) { return { m: ym_(x.d), v: x.v }; });
    var nat = atOrBefore_(nr, L.m);
    // 薩姆法則：當月 3 個月平均 − 前 12 個月內最低 3 個月平均 ≥ 0.50 個百分點
    var ma3 = [];
    for (var i = 2; i < ur.length; i++) ma3.push((ur[i - 2].v + ur[i - 1].v + ur[i].v) / 3);
    var curMa3 = ma3[ma3.length - 1];
    var prev12 = ma3.slice(Math.max(0, ma3.length - 13), ma3.length - 1);
    var min12 = prev12.length ? Math.min.apply(null, prev12) : curMa3;
    var sahm = r_(curMa3 - min12, 2);
    var sahmAt = c.cut !== null ? c.cut : 0.5;
    var s = sig_(nat !== null && L.v < nat - c.hike && d <= 0, sahm >= sahmAt);
    return { name: c.name, abbr: c.abbr, display: pct_(L.v, 1), period: mLabel_(L.m), weight: c.weight, signal: s,
      rule: '失業率 ' + pct_(L.v, 1) + '（3 個月平均 ' + pct_(curMa3, 2) + '，自然失業率約 ' + pct_(nat, 1) + '，薩姆指標 ' + (sahm >= 0 ? '+' : '') + sahm.toFixed(2) + '）。規則：低於自然失業率且沒有上升 → 偏升息；觸發薩姆法則（3 個月平均比過去 12 個月低點高出 ' + sahmAt.toFixed(2) + ' 以上）→ 偏降息',
      spark: { type: 'line', ref: null, pts: lastN_(ur, 13).map(function (x) { return [x.m, x.v]; }) }, release: releaseInfo('unrate') };
  });
  // 4. 非農（無公認固定升降息門檻，僅呈現數據與市場預期）
  safe('nfp', function () {
    var c = R('nfp'), L = nfp[nfp.length - 1];
    var avg3 = lastN_(nfp, 3).reduce(function (a, x) { return a + x.v; }, 0) / 3;
    return { name: c.name, abbr: c.abbr, display: wan_(L.v), period: mLabel_(L.m), weight: c.weight, signal: 0, badge: null,
      rule: '最新 ' + wan_(L.v) + '，3 個月平均 ' + wan_(avg3) + '。此項沒有公認的固定升降息門檻，僅呈現數據與市場預期供對照觀察',
      spark: { type: 'bar', ref: null, pts: lastN_(nfp, 12).map(function (x) { return [x.m, Math.round(x.v)]; }) }, release: releaseInfo('nfp') };
  });
  // 5. 時薪（無官方固定升降息門檻，僅呈現數據、市場預期與 3%～3.5% 經驗參考區間）
  safe('ahe', function () {
    var c = R('ahe'), L = aheY[aheY.length - 1], p3 = atOrBefore_(aheY, addMonths_(L.m, -3));
    return { name: c.name, abbr: c.abbr, display: pct_(L.v, 1), period: mLabel_(L.m), weight: c.weight, signal: 0, badge: null,
      rule: '年增率 ' + pct_(L.v, 1) + '（3 個月前 ' + pct_(p3, 1) + '）。聯準會沒有設定固定時薪門檻，僅呈現年增率、市場預期與 3%～3.5% 經驗參考區間供觀察',
      spark: { type: 'line', ref: null, pts: lastN_(aheY, 13).map(function (x) { return [x.m, r_(x.v, 2)]; }) }, release: releaseInfo('ahe') };
  });
  // 6. 初領失業金（每週，無公認固定升降息門檻，僅呈現數據與市場預期）
  safe('icsa', function () {
    var c = R('icsa'), n = icsaK.length, L = icsaK[n - 1];
    var avg4 = lastN_(icsaK, 4).reduce(function (t, x) { return t + x.v; }, 0) / Math.min(4, n);
    var t3 = new Date(new Date(L.d).getTime() - 91 * 864e5).toISOString().slice(0, 10), idx3 = -1;
    icsaK.forEach(function (x, i) { if (x.d <= t3) idx3 = i; });
    var p3Slice = idx3 >= 3 ? icsaK.slice(idx3 - 3, idx3 + 1) : icsaK.slice(0, Math.max(1, idx3 + 1));
    var avg3m = p3Slice.reduce(function (t, x) { return t + x.v; }, 0) / p3Slice.length;
    var pts = lastN_(icsaK, 52).map(function (x) { return [x.d, Math.round(x.v)]; });
    return { name: c.name, abbr: c.abbr, display: wanNum_(L.v), period: Number(L.d.slice(5, 7)) + '/' + Number(L.d.slice(8, 10)), weight: c.weight, signal: 0, badge: null,
      rule: '最新 ' + wanNum_(L.v) + '，4 週平均 ' + wanNum_(avg4) + '（3 個月前約 ' + wanNum_(avg3m) + '）。此項沒有公認的固定升降息門檻，僅呈現每週趨勢與市場預期供觀察',
      spark: { type: 'line', ref: null, pts: pts }, release: releaseInfo('icsa'), note: '每週公布' };
  });
  // 6. 油價（無公認固定升降息門檻，僅呈現走勢）
  safe('wti', function () {
    var c = R('wti'), a = data.DCOILWTICO, L = a[a.length - 1];
    var t3 = new Date(new Date(L.d).getTime() - 91 * 864e5).toISOString().slice(0, 10), p3 = null;
    a.forEach(function (x) { if (x.d <= t3) p3 = x.v; });
    var chg = (L.v / p3 - 1) * 100;
    var mEnd = {}; a.forEach(function (x) { mEnd[ym_(x.d)] = x.v; });
    var pts = lastN_(Object.keys(mEnd).sort().map(function (k) { return [k, r_(mEnd[k], 1)]; }), 13);
    return { name: c.name, abbr: c.abbr, display: '$' + L.v.toFixed(1), period: Number(L.d.slice(5, 7)) + '/' + Number(L.d.slice(8, 10)), weight: c.weight, signal: 0, badge: null,
      rule: '目前 $' + L.v.toFixed(1) + '，比 3 個月前 ' + (chg >= 0 ? '+' : '') + chg.toFixed(1) + '%。油價波動大且聯準會主要看核心通膨，沒有固定升降息門檻，僅呈現走勢供觀察',
      spark: { type: 'line', ref: null, pts: pts }, note: '每日更新・沒有市場預期' };
  });
  // 7. 標普 500（市場公認 ±20% 牛熊切換定義，僅有牛市／熊市，不直接判定升降息）
  safe('spx', function () {
    var c = R('spx'), a = data.SP500, L = a[a.length - 1];
    var bearAt = c.cut !== null ? c.cut : -20, bullAt = c.hike !== null ? c.hike : 20;
    // 以完整歷史序列跑標準 ±20% 牛熊狀態機（自動從首個 20% 波段定錨）
    var state = null, peakV = a[0].v, peakD = a[0].d, troughV = a[0].v, troughD = a[0].d, sinceD = '';
    a.forEach(function (x) {
      if (!state) {
        if (x.v > peakV) { peakV = x.v; peakD = x.d; }
        if (x.v < troughV) { troughV = x.v; troughD = x.d; }
        if ((x.v / troughV - 1) * 100 >= bullAt) { state = 'bull'; peakV = x.v; peakD = x.d; sinceD = x.d; }
        else if ((x.v / peakV - 1) * 100 <= bearAt) { state = 'bear'; troughV = x.v; troughD = x.d; sinceD = x.d; }
      } else if (state === 'bull') {
        if (x.v > peakV) { peakV = x.v; peakD = x.d; }
        else if ((x.v / peakV - 1) * 100 <= bearAt) { state = 'bear'; troughV = x.v; troughD = x.d; sinceD = x.d; }
      } else {
        if (x.v < troughV) { troughV = x.v; troughD = x.d; }
        else if ((x.v / troughV - 1) * 100 >= bullAt) { state = 'bull'; peakV = x.v; peakD = x.d; sinceD = x.d; }
      }
    });
    if (!state) state = (L.v >= a[0].v) ? 'bull' : 'bear';
    var isBull = state === 'bull';
    var badge = isBull ? { text: '牛市', cls: 'up' } : { text: '熊市', cls: 'dn' };
    var dd = (L.v / peakV - 1) * 100, up = (L.v / troughV - 1) * 100;
    var bearLine = Math.round(peakV * (1 + bearAt / 100)), bullLine = Math.round(troughV * (1 + bullAt / 100));
    var sinceTxt = sinceD ? '自 ' + sinceD.slice(0, 7).replace('-', '/') + ' 進入' + (isBull ? '牛市' : '熊市') + '至今；' : '';
    var ruleTxt = isBull
      ? '指數 ' + Math.round(L.v).toLocaleString() + '，' + sinceTxt + '距本波高點 ' + Math.round(peakV).toLocaleString() + '（' + peakD.slice(0, 7).replace('-', '/') + '）變動 ' + (dd >= 0 ? '+' : '') + dd.toFixed(1) + '%（跌破 ' + bearLine.toLocaleString() + ' 轉熊市）。市場公認定義（僅供觀察，不直接判定升降息）：牛市中自高點跌超過 ' + Math.abs(bearAt) + '% 轉熊市；熊市中自低點漲超過 ' + bullAt + '% 轉牛市'
      : '指數 ' + Math.round(L.v).toLocaleString() + '，' + sinceTxt + '距本波低點 ' + Math.round(troughV).toLocaleString() + '（' + troughD.slice(0, 7).replace('-', '/') + '）上漲 +' + up.toFixed(1) + '%（漲破 ' + bullLine.toLocaleString() + ' 轉牛市）。市場公認定義（僅供觀察，不直接判定升降息）：牛市中自高點跌超過 ' + Math.abs(bearAt) + '% 轉熊市；熊市中自低點漲超過 ' + bullAt + '% 轉牛市';
    var noteTxt = isBull
      ? '距本波高點 ' + dd.toFixed(1) + '%・跌破 ' + bearLine.toLocaleString() + ' 轉熊市'
      : '距本波低點 +' + up.toFixed(1) + '%・漲破 ' + bullLine.toLocaleString() + ' 轉牛市';
    var mEnd = {}; a.forEach(function (x) { mEnd[ym_(x.d)] = x.v; });
    var pts = lastN_(Object.keys(mEnd).sort().map(function (k) { return [k, Math.round(mEnd[k])]; }), 13);
    return { name: c.name, abbr: c.abbr, display: Math.round(L.v).toLocaleString(), period: Number(L.d.slice(5, 7)) + '/' + Number(L.d.slice(8, 10)), weight: c.weight, signal: 0, badge: badge,
      rule: ruleTxt, spark: { type: 'line', ref: null, pts: pts }, note: noteTxt };
  });
  // 7b. 芝加哥聯準銀行金融情勢指數（每週）
  safe('nfci', function () {
    var c = R('nfci'), a = data.NFCI, L = a[a.length - 1];
    var cutAt = c.cut !== null ? c.cut : 0;
    var s = sig_(c.hike !== null && L.v <= c.hike, L.v > cutAt);
    var pts = lastN_(a, 52).map(function (x) { return [x.d, r_(x.v, 2)]; });
    var disp = (L.v > 0 ? '+' : L.v < 0 ? '−' : '') + Math.abs(L.v).toFixed(2);
    return { name: c.name, abbr: c.abbr, display: disp, period: Number(L.d.slice(5, 7)) + '/' + Number(L.d.slice(8, 10)), weight: c.weight, signal: s,
      rule: '目前 ' + disp + '（' + (L.v > cutAt ? '高於 0，金融環境比歷史平均緊縮' : '低於 0，金融環境比歷史平均寬鬆') + '）。芝加哥聯準銀行官方定義：大於 ' + cutAt + ' → 偏降息；小於等於 ' + cutAt + ' → 中性',
      spark: { type: 'line', ref: 0, pts: pts }, note: '每週更新・大於 0 代表偏緊' };
  });
  // 8. 泰勒法則：r* + π + 0.5(π − 2) + 1.0 ×（自然失業率 − 失業率）
  safe('taylor', function () {
    var c = R('taylor'), rstar = num_(settings['泰勒法則中性利率'], 0.5);
    var nrou = (data.NROU || []).map(function (x) { return { m: ym_(x.d), v: x.v }; });
    var effr = (data.EFFR || []);
    var pts = lastN_(corePceY, 13).map(function (x) {
      var u = atOrBefore_(ur, x.m), us = atOrBefore_(nrou, x.m);
      return [x.m, r_(rstar + x.v + 0.5 * (x.v - 2) + (us - u), 2)];
    });
    var T = pts[pts.length - 1][1], E = effr[effr.length - 1].v, gap = r_(T - E, 2);
    var s = sig_(gap >= c.hike, gap <= c.cut);
    return { name: c.name, abbr: c.abbr, display: pct_(T, 2), period: mLabel_(pts[pts.length - 1][0]), weight: c.weight, signal: s,
      rule: '建議利率 ' + pct_(T, 2) + '，實際有效利率 ' + pct_(E, 2) + '，差 ' + (gap >= 0 ? '+' : '') + gap.toFixed(2) + '。公式：中性利率 ' + rstar + '% + 核心 PCE + 0.5×（核心 PCE − 2）+（自然失業率 − 失業率）。規則：高出 ' + c.hike + ' 以上 → 偏升息；低於 ' + c.cut + ' → 偏降息',
      spark: { type: 'line', ref: r_(E, 2), pts: pts }, note: '實際利率 ' + pct_(E, 2) + '・依公式自算' };
  });

  // 10. 聯邦基金目標利率（客觀標示近 3 個月實際利率變動，不判定未來方向）
  safe('fed_rate', function () {
    var c = R('fed_rate'), hiA = data.DFEDTARU, loA = data.DFEDTARL;
    var Lh = hiA[hiA.length - 1], Ll = loA[loA.length - 1];
    var t3 = new Date(new Date(Lh.d).getTime() - 91 * 864e5).toISOString().slice(0, 10), p3 = Lh.v;
    hiA.forEach(function (x) { if (x.d <= t3) p3 = x.v; });
    var chg = r_(Lh.v - p3, 2);
    var hikeAt = c.hike !== null ? c.hike : 0.25, cutAt = c.cut !== null ? c.cut : -0.25;
    var badge = chg >= hikeAt ? { text: '升息中', cls: 'up' } : chg <= cutAt ? { text: '降息中', cls: 'dn' } : { text: '不變', cls: 'nu' };
    var mEnd = {}; hiA.forEach(function (x) { mEnd[ym_(x.d)] = x.v; });
    var pts = lastN_(Object.keys(mEnd).sort().map(function (k) { return [k, r_(mEnd[k], 2)]; }), 13);
    return { name: c.name, abbr: c.abbr, display: pct_(Lh.v, 2), period: Number(Lh.d.slice(5, 7)) + '/' + Number(Lh.d.slice(8, 10)), weight: c.weight, signal: 0, badge: badge,
      rule: '目標區間 ' + pct_(Ll.v, 2) + '～' + pct_(Lh.v, 2) + '，比 3 個月前 ' + (chg >= 0 ? '+' : '') + chg.toFixed(2) + '%。依近 3 個月實際利率變動客觀標示：升息達 1 碼（' + hikeAt + '%）以上 → 升息中；降息達 1 碼以上 → 降息中；未變動 → 不變',
      spark: { type: 'line', ref: null, pts: pts }, note: '目標區間 ' + pct_(Ll.v, 2) + '～' + pct_(Lh.v, 2) + '・每日更新' };
  });
  // 11. 2 年期公債殖利率（對稱比對目標利率上限／下限 ±1 碼）
  safe('us2y', function () {
    var c = R('us2y'), a = data.DGS2, L = a[a.length - 1];
    var hiA = data.DFEDTARU || [], loA = data.DFEDTARL || [];
    var targetHi = hiA.length ? hiA[hiA.length - 1].v : L.v;
    var targetLo = loA.length ? loA[loA.length - 1].v : targetHi;
    var gapHi = r_(L.v - targetHi, 2), gapLo = r_(L.v - targetLo, 2);
    var s = sig_(c.hike !== null && gapHi >= c.hike, c.cut !== null && gapLo <= c.cut);
    var mEnd = {}; a.forEach(function (x) { mEnd[ym_(x.d)] = x.v; });
    var pts = lastN_(Object.keys(mEnd).sort().map(function (k) { return [k, r_(mEnd[k], 2)]; }), 13);
    var diffTxt = L.v > targetHi ? '高於目標上限 ' + gapHi.toFixed(2) + '%'
      : L.v < targetLo ? '低於目標下限 ' + Math.abs(gapLo).toFixed(2) + '%' : '落在目標區間內';
    return { name: c.name, abbr: c.abbr, display: pct_(L.v, 2), period: Number(L.d.slice(5, 7)) + '/' + Number(L.d.slice(8, 10)), weight: c.weight, signal: s,
      rule: '殖利率 ' + pct_(L.v, 2) + '，目前目標區間 ' + pct_(targetLo, 2) + '～' + pct_(targetHi, 2) + '（' + diffTxt + '）。規則：高於目標上限達 ' + c.hike + '%（1 碼）以上 → 偏升息；低於目標下限達 ' + Math.abs(c.cut) + '%（1 碼）以上 → 偏降息',
      spark: { type: 'line', ref: r_(targetHi, 2), pts: pts }, note: '市場預期的未來利率・' + diffTxt };
  });
  // 12. 整體 PCE（僅對照聯準會 2% 官方目標，不直接判定升降息）
  safe('pce', function () {
    var c = R('pce'), L = pceY[pceY.length - 1], p3 = atOrBefore_(pceY, addMonths_(L.m, -3));
    var target = c.hike !== null ? c.hike : 2.0;
    var badge = L.v > target ? { text: '高於2%', cls: 'up' } : { text: '達標', cls: 'dn' };
    return { name: c.name, abbr: c.abbr, display: pct_(L.v, 1), period: mLabel_(L.m), weight: c.weight, signal: 0, badge: badge,
      rule: '年增率 ' + pct_(L.v, 1) + '（3 個月前 ' + pct_(p3, 1) + '）。聯準會官方長期通膨目標為 ' + target + '%：高於 ' + target + '% → 高於2%；小於等於 ' + target + '% → 達標（僅對照官方目標，不直接判定升降息）',
      spark: { type: 'line', ref: 2, pts: lastN_(pceY, 13).map(function (x) { return [x.m, r_(x.v, 2)]; }) }, note: '年增率・含食物和能源', release: releaseInfo('pce') };
  });
  // 13. 生產者物價 PPI（無公認固定目標，僅呈現數據與市場預期）
  safe('ppi', function () {
    var c = R('ppi'), L = ppiY[ppiY.length - 1], p3 = atOrBefore_(ppiY, addMonths_(L.m, -3));
    return { name: c.name, abbr: c.abbr, display: pct_(L.v, 1), period: mLabel_(L.m), weight: c.weight, signal: 0, badge: null,
      rule: '年增率 ' + pct_(L.v, 1) + '（3 個月前 ' + pct_(p3, 1) + '）。聯準會未對生產者物價設定固定目標，僅呈現上游物價趨勢與市場預期供觀察',
      spark: { type: 'line', ref: null, pts: lastN_(ppiY, 13).map(function (x) { return [x.m, r_(x.v, 2)]; }) }, note: '年增率・生產端成本', release: releaseInfo('ppi') };
  });

  // 依對聯準會升降息決策的重要程度排序
  var IND_ORDER = ['core_pce', 'unrate', 'nfp', 'core_cpi', 'us2y', 'icsa', 'ahe', 'pce', 'ppi', 'nfci', 'wti', 'taylor', 'fed_rate', 'spx'];
  inds.sort(function (a, b) {
    var ia = IND_ORDER.indexOf(a.key), ib = IND_ORDER.indexOf(b.key);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });

  // 每項加上參考線與「比 3 個月前／比 1 年前」
  var natList = (data.NROU || []).map(function (x) { return { m: ym_(x.d), v: x.v }; });
  var natNow = natList.length ? atOrBefore_(natList, ym_(nowIso)) : null;
  function avg_(a) { return a.reduce(function (t, x) { return t + x; }, 0) / a.length; }
  function sgn_(v, d, unit) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d) + (unit || ''); }
  inds.forEach(function (x) {
    if (!x.group) x.group = 'main';
    var pts = (x.spark && x.spark.pts) || [], vals = pts.map(function (p) { return p[1]; });
    var n = vals.length, last = vals[n - 1], v3 = n >= 4 ? vals[n - 4] : null, v12 = n >= 13 ? vals[0] : null;
    var chips = [];
    function ppChips(d) { d = d || 1; if (v3 !== null) chips.push('比 3 個月前 ' + sgn_(last - v3, d)); if (v12 !== null) chips.push('比 1 年前 ' + sgn_(last - v12, d)); }
    function pctChips() { if (v3) chips.push('比 3 個月前 ' + sgn_((last / v3 - 1) * 100, 1, '%')); if (v12) chips.push('比 1 年前 ' + sgn_((last / v12 - 1) * 100, 1, '%')); }
    try {
      switch (x.key) {
        case 'core_pce': case 'pce': x.ref = { v: 2, label: '目標 2%' }; ppChips(); break;
        case 'core_cpi': x.ref = { v: 0.17, label: '約年化 2%（0.17%）' };
          chips.push('3 個月平均 ' + avg_(vals.slice(-3)).toFixed(2) + '%'); chips.push('1 年平均 ' + avg_(vals.slice(-12)).toFixed(2) + '%'); break;
        case 'unrate': if (natNow !== null) x.ref = { v: r_(natNow, 2), label: '自然失業率 ' + natNow.toFixed(1) + '%' }; ppChips(); break;
        case 'nfp': x.ref = { v: 0, label: '0（沒有新增）' };
          chips.push('3 個月平均 ' + wan_(avg_(vals.slice(-3)))); chips.push('1 年平均 ' + wan_(avg_(vals.slice(-12)))); break;
        case 'ahe': x.band = { lo: 3, hi: 3.5, label: '3%～3.5%：市場經驗參考區間' }; ppChips(); break;
        case 'icsa': {
          var avIcsa = avg_(vals), avg4Icsa = avg_(vals.slice(-4));
          x.ref = { v: Math.round(avIcsa), label: '一年平均 ' + wanNum_(avIcsa) };
          chips.push('4 週平均 ' + wanNum_(avg4Icsa));
          if (vals.length >= 17) chips.push('比 3 個月前 ' + sgn_((avg4Icsa - avg_(vals.slice(-17, -13))) / 10, 1, '萬'));
          break; }
        case 'wti': {
          var a = data.DCOILWTICO, Lw = a[a.length - 1], from = new Date(new Date(Lw.d).getTime() - 365 * 864e5).toISOString().slice(0, 10);
          var yr = a.filter(function (o) { return o.d >= from; }).map(function (o) { return o.v; });
          var av = avg_(yr); x.ref = { v: r_(av, 1), label: '一年平均 $' + av.toFixed(1) }; pctChips(); break; }
        case 'spx': {
          var b = data.SP500, Ls = b[b.length - 1], from2 = new Date(new Date(Ls.d).getTime() - 365 * 864e5).toISOString().slice(0, 10), hi = 0;
          b.forEach(function (o) { if (o.d >= from2 && o.v > hi) hi = o.v; });
          x.ref = { v: Math.round(hi), label: '一年高點 ' + Math.round(hi).toLocaleString() }; pctChips(); break; }
        case 'taylor': if (x.spark.ref !== null) x.ref = { v: x.spark.ref, label: '實際利率 ' + x.spark.ref.toFixed(2) + '%' }; ppChips(); break;
        case 'fed_rate': ppChips(2); break;
        case 'us2y': if (x.spark.ref !== null) x.ref = { v: x.spark.ref, label: '目標利率上限 ' + x.spark.ref.toFixed(2) + '%' }; ppChips(2); break;
        case 'nfci': {
          x.ref = { v: 0, label: '0（歷史平均，高於 0 偏緊）' };
          if (vals.length >= 14) chips.push('比 3 個月前 ' + sgn_(last - vals[n - 14], 2));
          if (vals.length >= 52) chips.push('比 1 年前 ' + sgn_(last - vals[0], 2));
          break; }
        case 'ppi': { var av2 = avg_(vals.slice(-12)); x.ref = { v: r_(av2, 2), label: '一年平均 ' + av2.toFixed(1) + '%' }; ppChips(); break; }
      }
    } catch (e) {}
    x.chips = chips;
  });

  // FOMC：目前利率區間與上次決策
  var fomc = { next: null, last: null, lo: null, hi: null, decision: null };
  try {
    var lo = data.DFEDTARL, hiA = data.DFEDTARU;
    fomc.lo = lo[lo.length - 1].v; fomc.hi = hiA[hiA.length - 1].v;
    var fs = schedule.filter(function (q) { return q.type === 'FOMC'; }).map(function (q) { return q.at; }).sort();
    fs.forEach(function (at) { if (at <= nowIso) fomc.last = at; else if (!fomc.next) fomc.next = at; });
    if (fomc.last) {
      var dLast = Utilities.formatDate(new Date(fomc.last), TZ_ET, 'yyyy-MM-dd'), before = null;
      hiA.forEach(function (o) { if (o.d <= dLast) before = o.v; });
      var diff = r_(fomc.hi - before, 2);
      fomc.decision = diff > 0 ? '升息 ' + Math.round(diff / 0.25) + ' 碼' : diff < 0 ? '降息 ' + Math.round(-diff / 0.25) + ' 碼' : '維持不變';
    }
  } catch (e) {}

  var score = 0, max = 0;
  inds.forEach(function (x) { if (x.group === 'main') { score += x.signal * x.weight; max += x.weight; } });
  var nextFomc = schedule.filter(function (s) { return s.type === 'FOMC' && s.at > nowIso; }).map(function (s) { return s.at; }).sort()[0] || null;
  return {
    updated: nowIso, score: score, max: max,
    hikeAt: num_(settings['綜合偏升息門檻'], 3), cutAt: num_(settings['綜合偏降息門檻'], -3),
    nextFomc: nextFomc, fomc: fomc, indicators: inds,
    links: { fedwatch: 'https://www.cmegroup.com/cn-t/markets/interest-rates/cme-fedwatch-tool.html' }
  };
}
