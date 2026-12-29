/**
 * 賣貨便訂單自動入帳：Gmail、待確認、銷售紀錄
 * 第一次使用：在 Apps Script 執行 plOrderSetup，之後都從試算表上方的「賣貨便入單」選單操作。
 */
var PL_ORDER_SHEET = { sales: '銷售紀錄', stock: '庫存', pending: '待確認', map: '品名對照', log: '入單紀錄' };
var PL_ORDER_HEAD = ['確認', '狀態', '賣貨便單號', '下單日', '訂購人', '賣貨便品名＋款式', '庫存品名', 'ID', '單價', '數量',
  '到貨日', '提醒', '項次', '信上數量', '程式配的ID', '信件備註', '收信時間', '信上項數', '原本品名'];
var PL_ORDER_WAIT = '待確認', PL_ORDER_HELP = '需要人工處理', PL_ORDER_DONE = '已入帳', PL_ORDER_SKIP = '已略過';
var PL_ORDER_KEEP_DONE = 300;

// ---------- 安裝與選單 ----------

function plOrderSetup() {
  // 授權時若漏勾權限，這行會停下來並再跳一次授權視窗
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  plOrderLocked_(function (ss) {
    plOrderCheckLayout_(ss);
    // 用標題判斷有沒有做完，不看分頁在不在：上次逾時中斷的話，重跑會補完
    var sh = ss.getSheetByName(PL_ORDER_SHEET.pending) || ss.insertSheet(PL_ORDER_SHEET.pending);
    if (!sh.getRange(1, 1).getValue()) {
      sh.getRange(1, 1, 1, PL_ORDER_HEAD.length).setValues([PL_ORDER_HEAD]).setFontWeight('bold').setBackground('#d9d9d9');
      sh.setFrozenRows(1);
      sh.hideColumns(13, 7);
      sh.setColumnWidth(6, 320); sh.setColumnWidth(7, 280); sh.setColumnWidth(12, 320);
      SpreadsheetApp.flush();
    }
    var log = ss.getSheetByName(PL_ORDER_SHEET.log) || ss.insertSheet(PL_ORDER_SHEET.log);
    if (!log.getRange(1, 1).getValue()) {
      log.getRange(1, 1, 1, 6).setValues([['賣貨便單號', '結果', '時間', '信件', '收信時間', '品名清單']]);
      SpreadsheetApp.flush();
    }
    log.hideSheet();
    plOrderSeedMap_(ss);
    plOrderRefreshNames_(ss, plOrderReadStock_(ss));
  });
  if (!plOrderHasTrigger_('plOrderMenu')) {
    ScriptApp.newTrigger('plOrderMenu').forSpreadsheet(SpreadsheetApp.getActive()).onOpen().create();
  }
  Logger.log('安裝完成。請回到試算表重新整理頁面，上方會出現「賣貨便入單」選單。');
}

/** 建立品名對照；已經有的話只補上缺的，不改主理人選過的 */
function plOrderSeedMap_(ss) {
  var names = {}, map = ss.getSheetByName(PL_ORDER_SHEET.map);
  plOrderReadStock_(ss).forEach(function (b) { names[plOrderKey(b.name)] = b.name; });
  names[plOrderKey(PL_ORDER_NOBOOK)] = PL_ORDER_NOBOOK;
  map = map || ss.insertSheet(PL_ORDER_SHEET.map);
  if (!map.getRange(1, 1).getValue()) {
    map.getRange(1, 1, 1, 4).setValues([['賣貨便品名＋款式', '庫存品名', '提醒（會顯示在待確認）', '狀況']]).setFontWeight('bold').setBackground('#d9d9d9');
    map.setFrozenRows(1); map.setColumnWidth(1, 460); map.setColumnWidth(2, 340); map.setColumnWidth(4, 320);
    SpreadsheetApp.flush();
  }
  var have = plOrderReadMap_(ss), rows = [];
  PL_ORDER_SEED.forEach(function (s) {
    // 「A|B」代表庫存表可能用其中一個名字
    var hit = s[1].split('|').map(function (n) { return names[plOrderKey(n)]; }).filter(Boolean)[0] || '', old = have[plOrderNormalize(s[0])];
    if (old) {
      if (!old.name && hit) map.getRange(old.row, 2, 1, 3).setValues([[plOrderSafe_(hit), old.note || s[2] || '', '']]);
      return;
    }
    rows.push([plOrderSafe_(s[0]), plOrderSafe_(hit), s[2] || '', hit ? '' : s[1] ? '庫存表找不到「' + s[1] + '」，請選' : '不確定，請選']);
  });
  if (!rows.length) return;
  rows.sort(function (a, b) { return (a[1] ? 1 : 0) - (b[1] ? 1 : 0); });
  var top = map.getLastRow() + 1;
  if (map.getMaxRows() < top + rows.length - 1) map.insertRowsAfter(map.getMaxRows(), top + rows.length - 1 - map.getMaxRows());
  map.getRange(top, 1, rows.length, 4).setValues(rows);
}

function plOrderMenu() {
  SpreadsheetApp.getUi().createMenu('賣貨便入單')
    .addItem('讀取新訂單', 'plOrderMenuFetch')
    .addItem('重新計算待確認', 'plOrderMenuRefresh')
    .addSeparator()
    .addItem('確認入帳（勾選的訂單）', 'plOrderMenuConfirm')
    .addItem('略過這張單（勾選的訂單）', 'plOrderMenuSkip')
    .addSeparator()
    .addItem('銷售紀錄補 50 列空白', 'plOrderMenuAddRows')
    .addItem('設定從哪一天開始讀信', 'plOrderMenuStart')
    .addItem('開啟自動讀信（每 10 分鐘）', 'plOrderMenuAutoOn')
    .addItem('關閉自動讀信', 'plOrderMenuAutoOff')
    .addToUi();
}

function plOrderMenuFetch() { plOrderRun_(function () { return plOrderAskStart_(false) ? plOrderFetch(14) : '已取消'; }); }
function plOrderMenuRefresh() { plOrderRun_(plOrderRefresh); }
function plOrderMenuConfirm() { plOrderRun_(plOrderConfirm); }
function plOrderMenuSkip() { plOrderRun_(plOrderSkip); }
function plOrderMenuAddRows() { plOrderRun_(plOrderAddRows); }
function plOrderMenuStart() { plOrderRun_(function () { return plOrderAskStart_(true) ? '設定好了' : '已取消'; }); }
function plOrderMenuAutoOn() {
  plOrderRun_(function () {
    if (!plOrderAskStart_(false)) return '已取消';
    if (!plOrderHasTrigger_('plOrderAuto')) ScriptApp.newTrigger('plOrderAuto').timeBased().everyMinutes(10).create();
    return '已開啟，之後每 10 分鐘讀一次新訂單';
  });
}
function plOrderMenuAutoOff() {
  plOrderRun_(function () {
    ScriptApp.getProjectTriggers().forEach(function (t) {
      if (t.getHandlerFunction() === 'plOrderAuto') ScriptApp.deleteTrigger(t);
    });
    return '已關閉自動讀信';
  });
}

/** 定時執行。失敗時 Google 會寄信通知帳號擁有者 */
function plOrderAuto() { plOrderFetch(1); }

function plOrderRun_(fn) {
  var ui = SpreadsheetApp.getUi(), message;
  try { message = fn(); } catch (e) { message = '沒有完成：' + e.message; }
  if (message) ui.alert(message);
}

function plOrderHasTrigger_(name) {
  return ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === name; });
}

function plOrderAskStart_(force) {
  var props = PropertiesService.getDocumentProperties();
  if (!force && props.getProperty('plOrderSince')) return true;
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('從哪一天的信開始讀？', '請輸入日期，例如 2026/12/28。已經在銷售紀錄裡的單號不會重複進來。', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return false;
  var m = r.getResponseText().trim().match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);
  if (!m) throw new Error('日期看不懂，請用 2026/12/28 這種寫法');
  var tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  props.setProperty('plOrderSince', String(Utilities.parseDate(m[1] + '-' + m[2] + '-' + m[3], tz, 'yyyy-M-d').getTime()));
  props.deleteProperty('plOrderLastOk'); // 改了起始日就從那天重新找，已處理過的單號不會重複
  return true;
}

function plOrderLocked_(fn) {
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(30000)) throw new Error('程式正在處理其他動作，請一分鐘後再試');
  try {
    var r = fn(SpreadsheetApp.getActive());
    SpreadsheetApp.flush();
    return r;
  } finally { lock.releaseLock(); }
}

// ---------- 讀取試算表 ----------

function plOrderCheckLayout_(ss) {
  var sales = ss.getSheetByName(PL_ORDER_SHEET.sales), stock = ss.getSheetByName(PL_ORDER_SHEET.stock);
  if (!sales || !stock) throw new Error('找不到「銷售紀錄」或「庫存」分頁');
  var s = sales.getRange(1, 1, 1, 14).getDisplayValues()[0], k = stock.getRange(2, 1, 1, 14).getDisplayValues()[0];
  [[s, 0, '日期'], [s, 2, '訂單編號'], [s, 3, '訂購人+後三碼'], [s, 4, 'ID'], [s, 6, '單價'], [s, 7, '數量'], [s, 9, '付款紀錄'], [s, 13, '備註'],
   [k, 0, 'ID'], [k, 1, '品名'], [k, 4, '庫存'], [k, 13, '預計到貨日']].forEach(function (c) {
    if (c[0][c[1]].trim() !== c[2]) throw new Error('「' + c[2] + '」欄的位置和原本不同，為了安全先停下來');
  });
}

function plOrderReadStock_(ss) {
  var sh = ss.getSheetByName(PL_ORDER_SHEET.stock), n = sh.getLastRow() - 2, seen = {}, out = [];
  if (n < 1) return out;
  var v = sh.getRange(3, 1, n, 5).getValues(), arrive = sh.getRange(3, 14, n, 1).getDisplayValues();
  v.forEach(function (r, i) {
    var id = String(r[0]).trim().toUpperCase(), name = String(r[1]).trim();
    if (!id || !name || seen[id]) return;
    seen[id] = true;
    out.push({ id: id, name: name, stock: typeof r[4] === 'number' ? Math.floor(r[4]) : 0, arrival: arrive[i][0].trim() });
  });
  return out;
}

function plOrderReadSales_(ss) {
  var sh = ss.getSheetByName(PL_ORDER_SHEET.sales), n = sh.getLastRow();
  var values = sh.getRange(1, 1, n, 14).getValues(), bg = sh.getRange(1, 6, n, 1).getBackgrounds(), reserved = {}, cms = {}, times = {};
  ss.getSheetByName(PL_ORDER_SHEET.log).getDataRange().getValues().forEach(function (r) { if (r[0] && r[4]) times[r[0]] = Math.min(times[r[0]] || Infinity, Number(r[4])); });
  values.forEach(function (r, i) {
    (String(r[13]).match(/CM\d+/g) || []).forEach(function (cm) { cms[cm] = true; });
    if (i && !String(r[4]).trim() && bg[i][0] === PL_ORDER_COLOR.red && r[7] > 0) {
      var key = plOrderKey(r[5]);
      var cm = String(r[13]).match(/CM\d+/);
      if (key) (reserved[key] = reserved[key] || []).push({ qty: Number(r[7]), time: (cm && times[cm[0]]) || 0 });
    }
  });
  return { sheet: sh, values: values, reserved: reserved, cms: cms };
}

function plOrderReadMap_(ss) {
  var sh = ss.getSheetByName(PL_ORDER_SHEET.map), out = {};
  if (!sh) throw new Error('還沒安裝完成，請先執行 plOrderSetup');
  if (sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().forEach(function (r, i) {
    var key = plOrderNormalize(r[0]);
    if (key && !(out[key] && out[key].name)) out[key] = { name: String(r[1]).trim(), note: String(r[2]).trim(), row: i + 2 };
  });
  return out;
}

function plOrderReadPending_(ss) {
  var sh = ss.getSheetByName(PL_ORDER_SHEET.pending);
  if (!sh) throw new Error('還沒安裝完成，請先執行 plOrderSetup');
  if (sh.getLastRow() < 2) return [];
  var tz = ss.getSpreadsheetTimeZone();
  return sh.getRange(2, 1, sh.getLastRow() - 1, PL_ORDER_HEAD.length).getValues().map(function (r) {
    return {
      checked: r[0] === true, status: String(r[1]), cm: String(r[2]).trim(),
      date: r[3] instanceof Date ? Utilities.formatDate(r[3], tz, 'yyyy-MM-dd') : String(r[3]),
      buyer: String(r[4]), raw: String(r[5]), name: String(r[6]).trim(), id: String(r[7]).trim().toUpperCase(),
      price: r[8], qty: r[9], arrival: String(r[10]), warn: String(r[11]), line: Number(r[12]), mailQty: Number(r[13]),
      autoId: String(r[14]), base: String(r[15]), time: Number(r[16]),
      count: Number(r[17]), want: String(r[18]).trim()
    };
  }).filter(function (r) { return r.cm; });
}

// ---------- 寫入待確認 ----------

/** 以 = + - @ 開頭的文字會被當成公式，前面補上單引號 */
function plOrderSafe_(v) { return typeof v === 'string' && /^[=+\-@']/.test(v) ? "'" + v : v; }

function plOrderIsOpen_(r) { return r.status === PL_ORDER_WAIT || r.status === PL_ORDER_HELP; }

/** 一次覆寫整個待確認分頁：未結的在上面，已結的在下面。只在主理人按選單時使用 */
function plOrderWritePending_(ss, rows) {
  var sh = ss.getSheetByName(PL_ORDER_SHEET.pending);
  var open = rows.filter(plOrderIsOpen_);
  var closed = rows.filter(function (r) { return !plOrderIsOpen_(r); }).slice(0, PL_ORDER_KEEP_DONE);
  plOrderPutRows_(ss, sh, 2, open.concat(closed), Math.max(0, sh.getLastRow() - 1));
}

/** 新訂單插在未結訂單的下面，不碰其他列，主理人正在改的內容不會被蓋掉或移位 */
function plOrderInsertPending_(ss, rows) {
  var sh = ss.getSheetByName(PL_ORDER_SHEET.pending), at = 1;
  if (sh.getLastRow() > 1) {
    sh.getRange(2, 2, sh.getLastRow() - 1, 1).getValues().forEach(function (r, i) {
      if (plOrderIsOpen_({ status: r[0] })) at = i + 2;
    });
  }
  sh.insertRowsAfter(at, rows.length);
  sh.getRange(at + 1, 1, rows.length, PL_ORDER_HEAD.length).setFontWeight('normal').setBackground('#ffffff');
  plOrderPutRows_(ss, sh, at + 1, rows, rows.length);
}

/** 從第 top 列開始寫；cover 是至少要覆蓋的列數（多出來的清空） */
function plOrderPutRows_(ss, sh, top, all, cover) {
  var tz = ss.getSpreadsheetTimeZone(), seen = {}, width = PL_ORDER_HEAD.length;
  var values = all.map(function (r) {
    var first = !seen[r.cm]; seen[r.cm] = true;
    var text = r.status === PL_ORDER_WAIT ? plOrderJoin_(r.block ? '⚠️ ' + r.block : '', r.warn, first ? r.base : '') : r.warn;
    var date = /^\d{4}-\d\d-\d\d$/.test(r.date) ? Utilities.parseDate(r.date, tz, 'yyyy-MM-dd') : r.date;
    return [r.checked, r.status, r.cm, date, r.buyer, r.raw, r.name, r.id, r.price, r.qty, r.arrival, text,
      r.line, r.mailQty, r.autoId, r.base, r.time, r.count, r.want].map(plOrderSafe_);
  });
  var colors = all.map(function (r) { return [r.status === PL_ORDER_WAIT && r.color ? r.color : '#ffffff']; });
  var blank = [];
  while (blank.length < width) blank.push('');
  var used = all.length;
  while (values.length < cover) { values.push(blank); colors.push(['#ffffff']); }
  if (!values.length) return;
  var bottom = top + values.length - 1;
  if (sh.getMaxRows() < bottom) sh.insertRowsAfter(sh.getMaxRows(), bottom - sh.getMaxRows());
  sh.getRange(top, 1, values.length, 1).clearDataValidations();
  sh.getRange(top, 7, values.length, 1).clearDataValidations();
  // insertCheckboxes 會把勾選全部清掉，所以要在寫入內容之前做
  if (used) sh.getRange(top, 1, used, 1).insertCheckboxes();
  sh.getRange(top, 11, values.length, 1).setNumberFormat('@'); // 到貨日固定當文字，避免 1/5 被轉成日期
  sh.getRange(top, 1, values.length, width).setValues(values);
  sh.getRange(top, 7, values.length, 1).setBackgrounds(colors);
  if (used) sh.getRange(top, 4, used, 1).setNumberFormat('yyyy/mm/dd');
  var open = all.filter(plOrderIsOpen_).length;
  if (open) {
    var log = ss.getSheetByName(PL_ORDER_SHEET.log);
    sh.getRange(top, 7, open, 1).setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInRange(log.getRange(2, 6, Math.max(1, log.getMaxRows() - 1), 1), true).setAllowInvalid(true).build());
  }
}

/** 更新下拉選單用的品名清單 */
function plOrderRefreshNames_(ss, stock) {
  var seen = {}, names = stock.map(function (b) { return b.name; }).filter(function (n) {
    return seen[n] ? false : (seen[n] = true);
  }).sort();
  names.unshift(PL_ORDER_NONE, PL_ORDER_NOBOOK);
  var log = ss.getSheetByName(PL_ORDER_SHEET.log);
  if (log.getMaxRows() < names.length + 1) log.insertRowsAfter(log.getMaxRows(), names.length + 1 - log.getMaxRows());
  log.getRange(2, 6, log.getMaxRows() - 1, 1).clearContent();
  log.getRange(2, 6, names.length, 1).setValues(names.map(function (n) { return [plOrderSafe_(n)]; }));
}

/** entries：[[單號, 結果, 信件編號, 收信時間]] */
function plOrderLog_(ss, entries) {
  if (!entries.length) return;
  var log = ss.getSheetByName(PL_ORDER_SHEET.log), last = log.getRange(1, 1, log.getMaxRows(), 1).getValues();
  var row = last.length;
  while (row > 1 && !last[row - 1][0]) row--;
  if (row + entries.length > log.getMaxRows()) log.insertRowsAfter(log.getMaxRows(), entries.length + 200);
  log.getRange(row + 1, 1, entries.length, 5).setValues(entries.map(function (e) { return [e[0], e[1], new Date(), e[2] || '', e[3] || '']; }));
}

/** 用最新庫存重算；回傳 {rows, changed: {單號: true}, stock, sales} */
function plOrderRecalc_(ss, rows) {
  var stock = plOrderReadStock_(ss), sales = plOrderReadSales_(ss), changed = {};
  var wait = rows.filter(function (r) { return r.status === PL_ORDER_WAIT; });
  var plan = plOrderPlan(wait, stock, sales.reserved, plOrderReadMap_(ss));
  function of(list, cm) { return plOrderSignature(list.filter(function (r) { return r.cm === cm; })); }
  wait.forEach(function (r) { if (!(r.cm in changed)) changed[r.cm] = of(wait, r.cm) !== of(plan, r.cm); });
  // 內容變了就取消勾選，一定要主理人看過新的結果再勾
  plan.forEach(function (r) { r.checked = !changed[r.cm] && wait.some(function (w) { return w.cm === r.cm && w.checked; }); });
  plOrderRefreshNames_(ss, stock);
  return { rows: plan.concat(rows.filter(function (r) { return r.status !== PL_ORDER_WAIT; })), changed: changed, stock: stock, sales: sales };
}

function plOrderRefresh() {
  return plOrderLocked_(function (ss) {
    plOrderCheckLayout_(ss);
    plOrderWritePending_(ss, plOrderRecalc_(ss, plOrderReadPending_(ss)).rows);
    return '已用最新庫存重新計算';
  });
}

// ---------- 讀信 ----------

/** overlapDays：往回多找幾天，避免延遲送達或從垃圾信救回的信被漏掉；已讀過的信會略過 */
function plOrderFetch(overlapDays) {
  return plOrderLocked_(function (ss) {
    plOrderCheckLayout_(ss);
    var props = PropertiesService.getDocumentProperties(), since = Number(props.getProperty('plOrderSince'));
    if (!since) throw new Error('還沒設定從哪一天開始讀信');
    var startedAt = Date.now(), lastOk = Number(props.getProperty('plOrderLastOk')) || 0;
    var from = Math.max(since, lastOk - (overlapDays || 1) * 86400000);
    var query = 'from:no-reply@sp88.com subject:訂單成立通知 after:' + Math.floor(from / 1000);
    var mails = [], page, at = 0;
    do {
      page = GmailApp.search(query, at, 50); at += page.length;
      page.forEach(function (t) {
        t.getMessages().forEach(function (m) {
          if (m.getDate().getTime() >= from && /no-reply@sp88\.com/i.test(m.getFrom()) && /訂單成立通知/.test(m.getSubject())) mails.push(m);
        });
      });
    } while (page.length === 50);
    if (!mails.length) { props.setProperty('plOrderLastOk', String(startedAt)); return '沒有新訂單'; }
    mails.sort(function (a, b) { return a.getDate() - b.getDate(); });

    var rows = plOrderReadPending_(ss), known = plOrderReadSales_(ss).cms, logs = [], fresh = [], readMail = {}, added = 0, help = 0;
    ss.getSheetByName(PL_ORDER_SHEET.log).getDataRange().getValues().forEach(function (r) {
      if (r[0]) known[r[0]] = true;
      if (r[3]) readMail[r[3]] = true;
    });
    rows.forEach(function (r) { known[r.cm] = true; });
    mails.forEach(function (m) {
      if (readMail[m.getId()]) return;
      var o = plOrderParseMail(m.getBody()), cm = o.cm || '信件' + m.getId(), time = m.getDate().getTime();
      if (known[cm]) { logs.push([cm, '重複，沒有再讀入', m.getId(), time]); return; }
      known[cm] = true;
      logs.push([cm, '已讀取', m.getId(), time]);
      if (!o.problems.length) o.lines = plOrderSplitBundles(o.lines, PL_ORDER_BUNDLES, o.notes);
      var base = o.notes.concat(o.discounts.map(function (d) { return '有折扣，請自行決定怎麼記：' + d; })).join('；');
      var common = { checked: false, cm: cm, date: o.date, buyer: o.buyer, base: base, time: time, want: '', count: o.lines.length, autoId: '', id: '', arrival: '', warn: '', name: '' };
      if (o.problems.length) {
        help++;
        fresh.push(plOrderCopy_(common, {
          status: PL_ORDER_HELP, raw: '', price: '', qty: '', line: 1, mailQty: 0,
          warn: o.problems.join('；') + '；原信：' + m.getThread().getPermalink()
        }));
        return;
      }
      added++;
      o.lines.forEach(function (l, i) {
        fresh.push(plOrderCopy_(common, { status: PL_ORDER_WAIT, raw: l.raw, price: l.price, qty: l.qty, line: i + 1, mailQty: l.qty }));
      });
    });
    if (fresh.length) {
      var isNew = {};
      fresh.forEach(function (r) { isNew[r.cm] = true; });
      plOrderInsertPending_(ss, plOrderRecalc_(ss, rows.concat(fresh)).rows.filter(function (r) { return isNew[r.cm]; }));
      SpreadsheetApp.flush();
    }
    plOrderLog_(ss, logs);
    props.setProperty('plOrderLastOk', String(startedAt));
    return fresh.length ? '新訂單 ' + added + ' 張' + (help ? '，另有 ' + help + ' 封信需要人工處理' : '') : '沒有新訂單';
  });
}

// ---------- 略過與入帳 ----------

function plOrderPicked_(rows, statuses) {
  var out = [];
  rows.forEach(function (r) {
    if (r.checked && statuses.indexOf(r.status) >= 0 && out.indexOf(r.cm) < 0) out.push(r.cm);
  });
  return out;
}

function plOrderSkip() {
  return plOrderLocked_(function (ss) {
    var rows = plOrderReadPending_(ss), picked = plOrderPicked_(rows, [PL_ORDER_WAIT, PL_ORDER_HELP]);
    if (!picked.length) return '請先勾選要略過的訂單';
    rows.forEach(function (r) { if (picked.indexOf(r.cm) >= 0) { r.status = PL_ORDER_SKIP; r.checked = false; } });
    plOrderWritePending_(ss, plOrderRecalc_(ss, rows).rows);
    plOrderLog_(ss, picked.map(function (cm) { return [cm, PL_ORDER_SKIP]; }));
    return '已略過 ' + picked.length + ' 張：' + picked.join('、');
  });
}

function plOrderConfirm() {
  return plOrderLocked_(function (ss) {
    plOrderCheckLayout_(ss);
    var props = PropertiesService.getDocumentProperties();
    plOrderCheckInterrupted_(ss, props);
    var rows = plOrderReadPending_(ss), picked = plOrderPicked_(rows, [PL_ORDER_WAIT]);
    if (!picked.length) return '請先勾選「待確認」的訂單';
    var calc = plOrderRecalc_(ss, rows), done = [], stop = [];
    rows = calc.rows;
    // 依下單先後處理，PL 號才會照順序
    picked = rows.map(function (r) { return r.cm; }).filter(function (cm, i, a) { return a.indexOf(cm) === i && picked.indexOf(cm) >= 0; });
    var changed = picked.filter(function (cm) { return calc.changed[cm]; });
    if (changed.length) {
      plOrderWritePending_(ss, rows);
      return '這些訂單的內容剛更新過，請再看一次、重新勾選後確認（這次都還沒入帳）：\n' + changed.join('\n');
    }
    for (var i = 0; i < picked.length; i++) {
      var cm = picked[i], lines = rows.filter(function (r) { return r.cm === cm; });
      var block = lines.map(function (r) { return r.block; }).filter(String)[0];
      if (calc.sales.cms[cm]) block = '銷售紀錄已經有這個單號，請用「略過這張單」';
      if (block) { stop.push(cm + '：' + block); continue; }
      try {
        var no = plOrderBook_(ss, lines, props);
        lines.forEach(function (r) {
          r.status = PL_ORDER_DONE; r.checked = false; r.warn = plOrderJoin_('已寫入 ' + no, r.warn, r.base);
        });
        done.push(no + '（' + cm + '）');
      } catch (e) {
        stop.push(cm + '：' + e.message);
        break;
      }
      try {
        plOrderLog_(ss, [[cm, PL_ORDER_DONE + ' ' + no]]);
        plOrderLearn_(ss, lines, calc.stock);
      } catch (e) {
        done.push('　↑ 已入帳，但品名對照沒有記住：' + e.message);
      }
    }
    SpreadsheetApp.flush();
    plOrderWritePending_(ss, plOrderRecalc_(ss, rows).rows);
    return (done.length ? '已入帳 ' + done.length + ' 張：\n' + done.join('\n') : '沒有訂單入帳') +
      (stop.length ? '\n\n沒有入帳：\n' + stop.join('\n') : '');
  });
}

/** 上次入帳若被強制中斷：單號最先寫入，所以用單號找得到沒寫完的列。沒清掉之前都不能再入帳 */
function plOrderCheckInterrupted_(ss, props) {
  var stuck = props.getProperty('plOrderWriting');
  if (!stuck) return;
  stuck = JSON.parse(stuck);
  var left = [], whole = 0;
  plOrderReadSales_(ss).values.forEach(function (r, i) {
    if (String(r[13]).indexOf(stuck.cm) < 0) return;
    left.push(i + 1);
    if (r[0] && r[2] && r[3] && r[7] !== '') whole++;
  });
  if (left.length && !(left.length === stuck.n && whole === stuck.n)) {
    throw new Error('上次入帳 ' + stuck.cm + ' 時被中斷，銷售紀錄第 ' + left.join('、') +
      ' 列沒寫完。請在這幾列的列號上按右鍵，選「刪除列」，再按一次確認');
  }
  props.deleteProperty('plOrderWriting');
}

/** 把一張訂單寫進銷售紀錄，回傳 PL 號。寫到一半出錯會還原 */
function plOrderBook_(ss, lines, props) {
  lines = lines.filter(function (r) { return r.qty > 0; });
  var sales = plOrderReadSales_(ss), sh = sales.sheet, n = lines.length, spot = plOrderFindBlank(sales.values, n);
  if (!spot.start) throw new Error('銷售紀錄的空白列不夠（需要連續 ' + n + ' 列，目前剩 ' + spot.free + ' 列），請先按「銷售紀錄補 50 列空白」');
  var start = spot.start, all = sh.getRange(start, 1, n, 17), formulas = all.getFormulas(), before = all.getBackgrounds();
  var pay = sh.getRange(start, 10, n, 1).getValues();
  formulas.forEach(function (f) {
    if ([0, 2, 3, 4, 6, 7, 12, 13].some(function (c) { return f[c]; }) || !f[5] || !f[1] || !f[8]) {
      throw new Error('銷售紀錄第 ' + start + ' 列附近的空白列少了公式，沒有寫入。請把沒有公式的空白列刪除後再試');
    }
  });
  var no = plOrderNextNo(sales.values.map(function (r) { return r[2]; }), lines[0].date);
  var date = Utilities.parseDate(lines[0].date, ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  var after = before.map(function (r, i) {
    r = r.slice();
    // 訂單編號（C 欄）不上色，顏色由主理人手動加
    [0, 1, 2, 3, 4, 6, 7, 14].forEach(function (c) { r[c] = '#ffffff'; });
    r[5] = lines[i].color;
    return r;
  });
  props.setProperty('plOrderWriting', JSON.stringify({ cm: lines[0].cm, n: n }));
  try {
    sh.getRange(start, 14, n, 1).setValues(lines.map(function (r) { return [r.cm]; }));
    SpreadsheetApp.flush();
    sh.getRange(start, 1, n, 1).setValues(lines.map(function () { return [date]; }));
    sh.getRange(start, 10, n, 1).setValues(lines.map(function () { return ['未付款']; }));
    // 待進貨和無帳的列，公式查不到品名，只有這兩種列改成文字（和手動做法相同）
    lines.forEach(function (r, i) {
      var text = r.name === PL_ORDER_NOBOOK ? plOrderSpec(r.raw) : r.name === PL_ORDER_NONE ? r.raw : r.name, detail = plOrderDetail(r);
      if (!r.id || r.id === PL_ORDER_NOBOOK_ID) sh.getRange(start + i, 6).setValue(plOrderSafe_(text));
      if (detail) sh.getRange(start + i, 13).setValue(plOrderSafe_(detail));
    });
    all.setBackgrounds(after);
    sh.getRange(start, 3, n, 3).setValues(lines.map(function (r) { return [no, plOrderSafe_(r.buyer), r.id]; }));
    SpreadsheetApp.flush();
    // 數量最後寫：有數量就代表整張都寫完了（見 plOrderCheckInterrupted_）
    sh.getRange(start, 7, n, 2).setValues(lines.map(function (r) { return [r.price, r.qty]; }));
    SpreadsheetApp.flush();
    sh.getRange(start, 3, n, 6).getValues().forEach(function (r, i) {
      if (r[0] !== no || String(r[2]) !== lines[i].id || r[5] !== lines[i].qty) throw new Error('寫入後核對不符');
    });
  } catch (e) {
    [[1, 1], [3, 3], [7, 2], [13, 2]].forEach(function (c) { sh.getRange(start, c[0], n, c[1]).clearContent(); });
    sh.getRange(start, 6, n, 1).setFormulas(formulas.map(function (f) { return [f[5]]; }));
    sh.getRange(start, 10, n, 1).setValues(pay);
    all.setBackgrounds(before);
    SpreadsheetApp.flush();
    props.deleteProperty('plOrderWriting');
    throw new Error(e.message + '（已把這張單寫到一半的內容清掉）');
  }
  props.deleteProperty('plOrderWriting');
  return no;
}

/**
 * 對照表沒有（或庫存表已改名）的品名，入帳後記起來。
 * 「庫存表沒有」和手動換的 ID 都不記：那是這張單的特例，記了會讓之後的訂單配錯。
 */
function plOrderLearn_(ss, lines, stock) {
  var names = {};
  names[plOrderKey(PL_ORDER_NOBOOK)] = true;
  stock.forEach(function (b) { names[plOrderKey(b.name)] = true; });
  var map = plOrderReadMap_(ss), sh = ss.getSheetByName(PL_ORDER_SHEET.map);
  lines.forEach(function (r) {
    var key = plOrderNormalize(r.raw), hit = map[key];
    if (!key || !r.qty || r.name === PL_ORDER_NONE || plOrderIsManual(r) || (hit && names[plOrderKey(hit.name)])) return;
    if (hit) sh.getRange(hit.row, 2).setValue(plOrderSafe_(r.name));
    else sh.appendRow([plOrderSafe_(r.raw), plOrderSafe_(r.name), '', '入帳時自動記住']);
    map[key] = { name: r.name, note: '', row: hit ? hit.row : 0 };
  });
}

/** 在空白區最後面補 50 列，格式與公式複製自現有空白列 */
function plOrderAddRows() {
  return plOrderLocked_(function (ss) {
    plOrderCheckLayout_(ss);
    var sales = plOrderReadSales_(ss), sh = sales.sheet, spot = plOrderFindBlank(sales.values, 1);
    if (!spot.end) throw new Error('最後一張訂單後面已經沒有空白列可以複製，請先手動插入一列空白列');
    if (sh.isRowHiddenByFilter(spot.end)) throw new Error('銷售紀錄目前有篩選，請先清除篩選再補列');
    var width = sh.getMaxColumns();
    sh.insertRowsAfter(spot.end, 50);
    sh.getRange(spot.end, 1, 1, width).copyTo(sh.getRange(spot.end + 1, 1, 50, width));
    return '已在第 ' + spot.end + ' 列後面補了 50 列空白';
  });
}
