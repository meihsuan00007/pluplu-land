// 執行：node --test scripts/gas-order-import/rules.test.mjs（資料皆為假名）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const load = (extra = {}) => {
  const ctx = vm.createContext({ console, Date, ...extra });
  for (const f of ['./rules.gs', './seed.gs', './sheet.gs']) vm.runInContext(read(f), ctx);
  return ctx;
};
const plain = (x) => JSON.parse(JSON.stringify(x));
const R = load();

// ---------- 樣本信（版型照真實通知信，客人資料為假） ----------
const ITEMS = [
  ['😴好眠套組（睡衣＆懶骨頭可拆買） 現貨，天使睡衣套裝 - 粉藍（含小帽帽）', 190, 1, 'SUT007-8'],
  ['😴好眠套組（睡衣＆懶骨頭可拆買） 現貨，天使睡衣套裝 - 粉紅（含小帽帽）', 190, 1, 'SUT008-8'],
  ['迷你配件 - 珍珠奶茶🧋/水壺💧 現貨，珍珠奶茶', 50, 1, 'OTH019-6'],
  ['眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 4.5cm - 黑框藍片', 35, 1, 'GLS025-1'],
  ['眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 4.5cm - 透框湖綠', 35, 1, 'GLS028-2'],
  ['眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，墨鏡 - 4.5cm - 白框', 35, 1, 'GLS029-1'],
  ['雙層緹花蛋糕裙（超多顏色！） 現貨，暖陽黃', 75, 1, 'SKT028-3'],
  ['雙層緹花蛋糕裙（超多顏色！） 現貨，晴空藍', 75, 1, 'SKT017-3'],
  ['百搭打底長版上衣 現貨，白底黑點', 60, 1, 'TOP010-3'],
  ['野餐出遊套組🧺🧺格紋小布包/田園草帽 現貨，遮陽草帽，鼠鼠尺寸', 40, 2, 'HDD040-2'],
  ['樂不濕鼠封底款游泳圈 ＆ 夏日充氣游泳圈⛱️ 現貨，粉白條紋', 60, 1, 'OTH099'],
  ['百搭打底長版上衣 現貨，棕白格', 60, 1, 'TOP033'],
  ['百搭打底長版上衣 現貨，黑白格', 60, 1, 'TOP032-1'],
  ['百搭打底長版上衣 現貨，綠白格', 60, 1, 'TOP025-2'],
  ['完美版型條紋T 現貨，灰白', 80, 1, 'TOP022-2'],
  ['完美版型條紋T 現貨，綠白', 80, 1, 'TOP047-1'],
  ['完美版型條紋T 現貨，深藍白', 80, 1, 'TOP049'],
  ['完美版型條紋T 現貨，淺藍白', 80, 2, 'TOP052'],
  ['眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 4.5cm - 棕框茶片', 35, 1, 'GLS031-2'],
  ['流蘇牛仔洋裝/野餐藤編提籃 現貨，野餐藤編提籃', 60, 1, 'OTH088'],
  ['超好用小工具（不含娃娃本體） 現貨，小毛梳 - 透明', 10, 2, 'OTH085-3'],
];
function mail({ cm = 'CM2612280000001', date = '2026-12-28', items = ITEMS, total, extra = '', memo = '', orderTotal } = {}) {
  const sum = total ?? items.reduce((a, i) => a + i[1] * i[2], 0);
  const m = (n) => n.toLocaleString('en-US');
  return `<p>您好</p><table><tbody><tr> <td style="x" align="right">訂單編號：</td> <td> <a href="https://e.x/?a=1&amp;b=2">${cm}</a></td></tr>
<tr><td>訂單日期：</td><td> ${date}</td></tr><tr><td>賣場名稱：</td><td>賣場</td></tr>
<tr><td>收件者資訊：</td><td> 王*明<br> 測試門市  0912***123</td></tr></tbody></table>
<table><tbody><tr align="center"><td>商品名稱</td><td>單價</td><td>數量</td><td>小計</td></tr>
${items.map((i) => `<tr align="center"><td>${i[0]}</td><td>$${m(i[1])}</td><td>${i[2]}</td><td>$${m(i[1] * i[2])}</td></tr>`).join('')}
<tr align="right"><td colspan="3">商品總額：</td><td>NT$${m(sum)} </td></tr>${extra}
<tr align="right"><td colspan="3">運費：</td><td>NT$38<br>運費折價券折抵金額：-NT$ 38 </td></tr>
<tr align="right"><td colspan="3">訂單總額：</td><td>NT$${m(orderTotal ?? sum)} </td></tr>
<tr><td colspan="4"> 買家回饋資訊：<br><ol><li>Instagram帳號(有問題可聯繫用)：test_ig</li></ol><br> 訂單備註：<br>${memo}<br></td></tr></tbody></table>`;
}
const seedName = (raw) => R.PL_ORDER_SEED.find((s) => R.plOrderNormalize(s[0]) === R.plOrderNormalize(raw))?.[1];

// ---------- 讀信 ----------
test('樣本信：21 項、總額 1580、訂購人與日期', () => {
  const o = R.plOrderParseMail(mail());
  assert.deepEqual(plain(o.problems), []);
  assert.equal(o.lines.length, 21);
  assert.equal(o.total, 1580);
  assert.equal(o.buyer, '王*明123');
  assert.equal(o.date, '2026-12-28');
  assert.equal(o.lines[9].raw, '野餐出遊套組🧺🧺格紋小布包/田園草帽 現貨，遮陽草帽，鼠鼠尺寸');
  assert.deepEqual(plain(o.notes), ['買家填寫：Instagram帳號(有問題可聯繫用)：test_ig']);
  assert.deepEqual(plain(o.discounts), []);
});
test('千分位、備註、折扣', () => {
  const o = R.plOrderParseMail(mail({
    items: [['和服 夜月', 1200, 2]], memo: '要厚款', orderTotal: 2350,
    extra: '<tr><td colspan="3">商品折價券：</td><td>-NT$50</td></tr>',
  }));
  assert.deepEqual(plain(o.problems), []);
  assert.equal(o.total, 2400);
  assert.ok(o.notes.includes('訂單備註：要厚款'));
  assert.equal(o.discounts.length, 1);
  assert.match(R.plOrderParseMail(mail({ orderTotal: 1500 })).discounts[0], /少 80 元/);
});
test('讀不懂就列為問題', () => {
  assert.match(R.plOrderParseMail(mail({ total: 1579 })).problems.join(), /不同/);
  assert.match(R.plOrderParseMail(mail({ cm: '' })).problems.join(), /單號/);
  assert.match(R.plOrderParseMail(mail().replace('單價', '售價')).problems.join(), /品項/);
  assert.ok(R.plOrderParseMail('<p>改版了</p>').problems.length >= 4);
});

// ---------- 品名 ----------
test('現貨／預購註記改變仍認得同一款，微瑕款不會混在一起', () => {
  const n = R.plOrderNormalize;
  assert.equal(n('貴族裙 現貨，紅（到貨後上架）'), n('貴族裙 預購2月底前出貨，紅'));
  assert.equal(n('眼鏡 現貨，黑框茶片（到貨後上'), n('眼鏡 現貨，黑框茶片'));
  assert.notEqual(n('洋裝 現貨，黃色'), n('洋裝 現貨，黃色微瑕款'));
});
test('對照表：樣本 21 項都有對到，同一個鍵沒有互相矛盾', () => {
  for (const i of ITEMS) assert.ok(seedName(i[0]), i[0]);
  const seen = {};
  for (const [raw, name] of R.PL_ORDER_SEED) {
    const k = R.plOrderNormalize(raw);
    assert.ok(!(k in seen) || seen[k] === name, raw);
    seen[k] = name;
  }
});

// ---------- 配批次 ----------
const inv = (...a) => a.map(([id, name, stock, arrival = '已到']) => ({ id, name, stock, arrival }));
const row = (o) => ({ cm: 'CM1', time: 1, line: 1, raw: '甲', name: '甲', id: '', autoId: '', price: 10, qty: 1, mailQty: o.qty ?? 1, count: 1, want: '', ...o });
const plan = (rows, stock, reserved = {}, map = {}) => plain(R.plOrderPlan(rows, stock, reserved, map));
const pick = (rows) => rows.map((r) => [r.id, r.qty, r.color]);
const { orange, yellow, red } = R.PL_ORDER_COLOR;

test('已到優先、尾碼由小到大、跨批次拆列、不夠標紅', () => {
  const s = inv(['A-10', '甲', 1], ['A-2', '甲', 1], ['A', '甲', 1, '預計12/30'], ['A-1', '甲', 0]);
  assert.deepEqual(pick(plan([row({ qty: 4 })], s)), [['A-2', 1, orange], ['A-10', 1, orange], ['A', 1, yellow], ['', 1, red]]);
});
test('到貨日空白標黃並提醒', () => {
  const [r] = plan([row({})], inv(['A', '甲', 1, '']));
  assert.equal(r.color, yellow);
  assert.match(r.warn, /到貨日空白/);
});
test('同品項兩列、兩張單都不會重複配同一件，先下單先配', () => {
  const s = inv(['A', '甲', 2]);
  const p = plan([row({ cm: 'CM2', time: 9 }), row({ count: 2 }), row({ line: 2, count: 2 })], s);
  assert.deepEqual(p.map((r) => [r.cm, r.id]), [['CM1', 'A'], ['CM1', 'A'], ['CM2', '']]);
});
test('補貨先保留給等貨的客人', () => {
  const s = inv(['A', '甲', 1], ['A-1', '甲', 1, '預計1/15']);
  const [r] = plan([row({})], s, { 甲: [{ qty: 1, time: 0 }] });
  assert.equal(r.id, 'A-1');
  assert.match(r.warn, /保留給先前/);
  assert.equal(plan([row({})], s, { 甲: [{ qty: 2, time: 0 }] })[0].color, red);
});
test('手動 ID：保留、庫存不足擋下、不同品名註明、重算後不會改回去', () => {
  const s = inv(['A', '甲', 5], ['A-1', '甲', 1], ['B', '乙', 1]);
  const [a] = plan([row({ id: 'a-1', autoId: 'A' })], s);
  assert.deepEqual([a.id, a.block], ['A-1', '']);
  assert.equal(plan([a], s)[0].id, 'A-1');
  assert.match(plan([row({ id: 'A-1', autoId: 'A', qty: 2 })], s)[0].block, /只剩 1/);
  const [b] = plan([row({ id: 'B', autoId: 'A' })], s);
  assert.equal(b.name, '乙');
  assert.match(b.warn, /不同品名/);
  assert.match(plan([b], s)[0].warn, /不同品名/, '重算後提醒還在');
  assert.equal(plan([{ ...b, id: '' }], s)[0].name, '甲', '清掉 ID 會回到原本品名');
  assert.deepEqual(pick(plan([{ ...a, name: '乙' }], s)), [['B', 1, orange]], '改選品名就重新配');
  const [fix] = plan([{ ...b, id: 'A-1' }], s);
  assert.deepEqual([fix.id, fix.name], ['A-1', '甲'], '打錯 ID 再改成對的，以新 ID 為準');
  assert.doesNotMatch(fix.warn, /不同品名/);
  assert.equal(plan([{ ...b, id: '', name: '甲' }], s)[0].id, 'A');
  assert.equal(plan([{ ...b, name: '庫存表沒有' }], s)[0].color, red);
  assert.match(plan([row({ id: 'ZZ', autoId: 'A' })], s)[0].block, /找不到/);
});
test('沒對到品名會擋下；選「庫存表沒有」標紅；改數量會註明', () => {
  const s = inv(['A', '甲', 5]);
  assert.equal(plan([row({ name: '' })], s)[0].block, '請選品名');
  const [n] = plan([row({ name: '庫存表沒有' })], s);
  assert.deepEqual([n.block, n.color, n.id], ['', red, '']);
  assert.match(plan([row({ qty: 2, mailQty: 1 })], s)[0].warn, /信上 1/);
  assert.ok(plan([row({ qty: 0 })], s)[0].block, '整張都 0 要用略過');
  const z = plan([row({ qty: 0, mailQty: 1, count: 2 }), row({ line: 2, count: 2 })], s);
  assert.deepEqual(z.map((r) => [r.id, r.block]), [['', ''], ['A', '']]);
  assert.match(plan([row({ count: 2 })], s)[0].block, /被刪掉/);
  assert.equal(plan([row({ name: '甲', want: '甲', raw: '款' })], inv(['A', '甲', 1], ['B', '乙', 1]), {}, { 款: { name: '乙' } })[0].name, '乙', '修正對照表後重算會跟著改');
  assert.ok(plan([row({ qty: '2' })], s)[0].block);
});
test('重算是穩定的：沒有變動時結果相同', () => {
  const s = inv(['A', '甲', 1], ['A-1', '甲', 1, '預計12/30']);
  const p = plan([row({ qty: 3 })], s);
  assert.equal(R.plOrderSignature(plan(p, s)), R.plOrderSignature(p));
});

// ---------- 編號與空白列 ----------
test('PL 號：當月最大號＋1、跨月從 001、超過 999', () => {
  const f = R.plOrderNextNo;
  assert.equal(f(['PL26-12228', 'PL26-12009', '', 'PL27-01500'], '2026-12-31'), 'PL26-12229');
  assert.equal(f(['PL26-12228'], '2027-01-01'), 'PL27-01001');
  assert.equal(f(['PL26-12999'], '2026-12-31'), 'PL26-121000');
  assert.equal(f(['PL26-121000'], '2026-12-31'), 'PL26-121001');
});
const line = (o = {}) => { const r = Array(14).fill(''); r[5] = '-'; r[9] = '未付款'; for (const k in o) r[k] = o[k]; return r; };
test('空白列：跳過有備註的列，不跳進預留區', () => {
  const pl = line({ 2: 'PL26-12228', 3: '王', 5: '甲' });
  const f = (rows, n) => plain(R.plOrderFindBlank(rows, n));
  assert.equal(f([pl, line(), line({ 13: '備註' }), line(), line(), line({ 3: '預留' }), line(), line(), line()], 2).start, 4);
  const many = Array(12).fill(pl);
  assert.equal(f([line(), ...many, line(), ...Array(12).fill(line({ 3: '預留' })), pl, line()], 1).start, 14, '預留區的 PL 號不算');
  for (const n of [1, 4, 8, 12, 25]) {
    assert.equal(f([line(), ...many, ...many, ...Array(n).fill(0).map(() => line()), pl, line()], 1).start, 26, `剩 ${n} 列也不跳進預留區`);
  }
  assert.deepEqual(f([pl, line(), line({ 5: '展示品' }), line(), line()], 2), { start: 0, free: 1, end: 2 });
});

// ---------- 模擬試算表：整個流程 ----------
class Sheet {
  constructor(name, rows, cols = 17) { this.name = name; this.v = []; this.bg = []; this.f = []; this.cols = cols; this.grow(rows); this.fail = null; }
  grow(n, at = this.v.length) {
    for (let i = 0; i < n; i++) { this.v.splice(at, 0, Array(this.cols).fill('')); this.bg.splice(at, 0, Array(this.cols).fill('#ffffff')); this.f.splice(at, 0, Array(this.cols).fill('')); }
  }
  getMaxRows() { return this.v.length; }
  getMaxColumns() { return this.cols; }
  getLastRow() { let n = this.v.length; while (n && !this.v[n - 1].some((c, i) => c !== '' || this.f[n - 1][i])) n--; return n; }
  getDataRange() { return this.getRange(1, 1, Math.max(1, this.getLastRow()), this.cols); }
  insertRowsAfter(r, n) { assert.ok(!this.readonly); this.grow(n, r); }
  appendRow(r) { const n = this.getLastRow(); if (n === this.v.length) this.grow(1); this.getRange(n + 1, 1, 1, r.length).setValues([r]); }
  isRowHiddenByFilter() { return false; }
  setFrozenRows() {} hideColumns() {} setColumnWidth() {} hideSheet() {}
  getRange(r, c, h = 1, w = 1) {
    const s = this;
    assert.ok(r + h - 1 <= s.v.length && c + w - 1 <= s.cols && h > 0, `${s.name} 範圍超出 ${r},${c},${h},${w}`);
    const get = (m) => Array.from({ length: h }, (_, i) => m[r - 1 + i].slice(c - 1, c - 1 + w));
    const each = (fn) => { assert.ok(!s.readonly, `不可以寫入「${s.name}」`); for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) fn(r - 1 + i, c - 1 + j, i, j); };
    const size = (x) => assert.ok(x.length === h && x.every((y) => y.length === w), '大小不符');
    const o = {
      getValue: () => get(s.v)[0][0], getValues: () => get(s.v), getDisplayValues: () => get(s.v).map((x) => x.map(String)), getFormulas: () => get(s.f), getBackgrounds: () => get(s.bg),
      setValues(x) {
        size(x); if (s.fail?.(r, c)) throw new Error('模擬失敗');
        each((a, b, i, j) => { const v = x[i][j]; assert.notEqual(v, undefined); s.f[a][b] = ''; s.v[a][b] = typeof v === 'string' && v[0] === "'" ? v.slice(1) : v; });
        return o;
      },
      setValue: (x) => o.setValues([[x]]),
      setFormulas(x) { size(x); each((a, b, i, j) => { s.f[a][b] = x[i][j]; s.v[a][b] = '-'; }); return o; },
      setBackgrounds(x) { size(x); each((a, b, i, j) => { s.bg[a][b] = x[i][j]; }); return o; },
      setBackground: (x) => { each((a, b) => { s.bg[a][b] = x; }); return o; },
      clearContent() { each((a, b) => { s.v[a][b] = ''; s.f[a][b] = ''; }); return o; },
      copyTo(t) { t.copyFrom(s, r - 1); },
      copyFrom(src, a) { each((x, y) => { s.v[x][y] = src.v[a][y]; s.f[x][y] = src.f[a][y]; s.bg[x][y] = src.bg[a][y]; }); },
      insertCheckboxes: () => { each((a, b) => { s.v[a][b] = false; }); return o; }, // 真的 Sheets 會全部變成未勾
      clearDataValidations: () => o, setDataValidation: () => o, setNumberFormat: () => o, setFontWeight: () => o,
    };
    return o;
  }
}
function world({ stock, blanks = 25, mails = [] }) {
  const sales = new Sheet('銷售紀錄', 0), inventory = new Sheet('庫存', 2, 15);
  const add = (vals, bg = {}, formulas = true) => {
    sales.grow(1); const i = sales.v.length - 1;
    for (const k in vals) sales.v[i][k] = vals[k];
    if (formulas) for (const c of [1, 5, 8, 11, 14, 15, 16]) if (!(c === 5 && vals[5] && vals[5] !== '-')) sales.f[i][c] = '=X' + c;
    for (const k in bg) sales.bg[i][k] = bg[k];
  };
  add({ 0: '日期', 2: '訂單編號', 3: '訂購人+後三碼', 4: 'ID', 6: '單價', 7: '數量', 9: '付款紀錄', 13: '備註' }, {}, false);
  add({ 0: new Date(), 2: 'PL26-12227', 3: '李*一111', 4: 'X', 6: 1, 7: 1, 9: '未付款', 13: 'CM1' }, { 2: '#c9daf8' });
  add({ 0: new Date(), 2: 'PL26-12228', 3: '李*二222', 4: '', 5: '等貨款', 6: 1, 7: 1, 9: '未付款', 13: 'CM2' }, { 2: '#f4cccc', 5: '#ff0000' });
  const grey = Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c, '#cccccc']));
  for (let i = 0; i < blanks; i++) add({ 5: '-', 9: '未付款' }, { ...grey, 14: '#f4cccc' });
  add({ 3: '預留', 4: 'X', 5: '-', 7: 1 });
  add({ 5: '-', 9: '未付款' }, grey);
  Object.assign(inventory.v[1], { 0: 'ID', 1: '品名', 4: '庫存', 13: '預計到貨日' });
  for (const s of stock) { inventory.grow(1); Object.assign(inventory.v.at(-1), { 0: s.id, 1: s.name, 4: s.stock, 13: s.arrival }); }
  inventory.readonly = true; // 主理人指定：庫存表一律不能動
  const initial = Object.fromEntries(stock.map((s) => [s.id, s.stock]));
  const sheets = { 銷售紀錄: sales, 庫存: inventory }, props = { plOrderSince: '1' };
  const ss = {
    getSheetByName: (n) => sheets[n] ?? null, insertSheet: (n) => (sheets[n] = new Sheet(n, 1000, 26)), getSpreadsheetTimeZone: () => 'Asia/Taipei',
  };
  const w = { sheets, props, mails, sales, inventory };
  const G = load({
    SpreadsheetApp: {
      getActive: () => ss,
      flush() { // 庫存＝原本數量－後來賣掉的
        for (const r of inventory.v.slice(2)) r[4] = initial[r[0]] - sales.v.slice(1).filter((x) => x[13] !== 'CM1' && x[4] === r[0] && x[3] !== '預留').reduce((a, x) => a + Number(x[7]), 0);
      },
      newDataValidation: () => { const b = { requireValueInRange: () => b, setAllowInvalid: () => b, build: () => 0 }; return b; },
    },
    LockService: { getDocumentLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    PropertiesService: { getDocumentProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; } }) },
    ScriptApp: { AuthMode: { FULL: 'FULL' }, requireAllScopes() {}, getProjectTriggers: () => [{ getHandlerFunction: () => 'plOrderMenu' }] },
    Logger: { log() {} },
    Utilities: {
      parseDate: (s) => new Date(s.split('-').map((x) => x.padStart(2, '0')).join('-') + 'T00:00:00+08:00'),
      formatDate: (d) => new Date(d.getTime() + 8 * 3600e3).toISOString().slice(0, 10),
    },
    GmailApp: {
      search: (q, at) => (at || (w.query = q) === null ? [] : [{ getMessages: () => w.mails.map((h, i) => ({
        getId: () => 'm' + i, getDate: () => new Date(Date.now() + i * 1000 - (w.age ?? 0)), getFrom: () => '賣貨便 <no-reply@sp88.com>',
        getSubject: () => '賣貨便：訂單成立通知', getBody: () => h, getThread: () => ({ getPermalink: () => 'https://mail/x' }),
      })) }]),
    },
  });
  w.G = G; w.pending = () => sheets['待確認'].v.slice(1).filter((r) => r[2]);
  w.check = (cm) => { for (const r of w.pending()) if (r[2] === cm) r[0] = true; };
  G.plOrderSetup();
  return w;
}
const A = 'CM2612280000001', B = 'CM2612280000002';
const sampleStock = () => ITEMS.map((i) => ({ id: i[3], name: seedName(i[0]), stock: i[3] === 'SKT017-3' ? 1 : 9, arrival: i[3] === 'OTH085-3' ? '預計12/30' : '已到' }));
const snap = (s) => plain({ v: s.v, f: s.f, bg: s.bg });

test('流程：樣本單進待確認、入帳，20 橘 1 黃，其他列完全沒變', () => {
  const w = world({ stock: sampleStock(), mails: [mail()] });
  const before = snap(w.sales), inventoryNames = plain(w.inventory.v.map((r) => [r[0], r[1], r[13]]));
  assert.match(w.G.plOrderFetch(), /新訂單 1 張/);
  assert.deepEqual(snap(w.sales), before, '確認前不能動銷售紀錄');
  assert.equal(w.G.plOrderFetch(), '沒有新訂單');
  assert.equal(w.pending().length, 21);
  assert.deepEqual(w.pending().map((r) => r[7]), ITEMS.map((i) => i[3]));
  w.check(A);
  assert.match(w.G.plOrderConfirm(), /PL26-12229/);
  const rows = w.sales.v.slice(3, 24), bg = w.sales.bg.slice(3, 24);
  assert.ok(rows.every((r) => r[2] === 'PL26-12229' && r[3] === '王*明123' && r[9] === '未付款' && r[13] === A));
  assert.equal(rows.reduce((a, r) => a + r[6] * r[7], 0), 1580);
  assert.equal(bg.filter((b) => b[5] === orange).length, 20);
  assert.equal(bg.filter((b) => b[5] === yellow).length, 1);
  assert.ok(bg.every((b) => b[2] === '#ffffff' && b[0] === '#ffffff' && b[14] === '#ffffff'), '訂單編號不上色');
  const now = snap(w.sales);
  for (const k of ['v', 'f', 'bg']) { assert.deepEqual(now[k].slice(0, 3), before[k].slice(0, 3)); assert.deepEqual(now[k].slice(24), before[k].slice(24)); }
  assert.deepEqual(now.f.slice(3, 24), before.f.slice(3, 24), '公式都還在');
  assert.deepEqual(plain(w.inventory.v.map((r) => [r[0], r[1], r[13]])), inventoryNames);
  assert.ok(w.pending().every((r) => r[1] === '已入帳'));
  w.check(A);
  assert.match(w.G.plOrderConfirm(), /請先勾選/);
});
test('流程：寫到一半失敗會還原，之後可以重來', () => {
  const w = world({ stock: sampleStock(), mails: [mail()] });
  w.G.plOrderFetch();
  const before = snap(w.sales);
  let n = 0; w.sales.fail = (r, c) => c === 7 && n++ === 0;
  w.check(A);
  assert.match(w.G.plOrderConfirm(), /清掉/);
  assert.deepEqual(snap(w.sales), before);
  assert.equal(w.pending()[0][1], '待確認');
  assert.match(w.G.plOrderConfirm(), /PL26-12229/);
});
test('流程：確認前庫存變了，只更新畫面不入帳', () => {
  const w = world({ stock: sampleStock(), mails: [mail()] });
  w.G.plOrderFetch();
  w.inventory.v.find((r) => r[0] === 'SKT017-3')[4] = 0;
  const before = snap(w.sales);
  w.check(A);
  assert.match(w.G.plOrderConfirm(), /再看一次/);
  assert.deepEqual(snap(w.sales), before);
  assert.equal(w.pending()[7][7], '');
  assert.equal(w.pending()[0][0], false);
});
test('流程：空白列不夠會停；補列後可入帳，預留區不受影響', () => {
  const w = world({ stock: sampleStock(), blanks: 5, mails: [mail()] });
  w.G.plOrderFetch(); w.check(A);
  const before = snap(w.sales);
  assert.match(w.G.plOrderConfirm(), /空白列不夠/);
  assert.deepEqual(snap(w.sales), before);
  w.G.plOrderAddRows();
  assert.equal(w.pending()[0][0], true, '勾選還在');
  assert.match(w.G.plOrderConfirm(), /PL26-12229/);
  assert.deepEqual(plain(w.sales.v.at(-2)), before.v.at(-2));
});
test('流程：沒對到的品名選一次就記住；紅色列寫入文字且會保留庫存', () => {
  const item = (n) => [['新品 現貨，神秘款', 100, n]];
  const w = world({ stock: inv(['N1', '新品 - 神秘', 1]), mails: [mail({ items: item(2) })] });
  w.G.plOrderFetch();
  assert.equal(w.pending()[0][6], '請選品名');
  w.check(A);
  assert.match(w.G.plOrderConfirm(), /請選品名/);
  w.pending()[0][6] = '新品 - 神秘';
  assert.match(w.G.plOrderConfirm(), /再看一次/);
  assert.deepEqual(w.pending().map((r) => [r[7], r[9]]), [['N1', 1], ['', 1]]);
  w.check(A);
  assert.match(w.G.plOrderConfirm(), /PL26-12229/);
  assert.deepEqual([w.sales.v[4][4], w.sales.v[4][5], w.sales.bg[4][5], w.sales.f[4][5]], ['', '新品 - 神秘', red, '']);
  // 補貨 1 件：先留給上面那位，新訂單標紅
  w.inventory.grow(1); Object.assign(w.inventory.v.at(-1), { 0: 'N1-1', 1: '新品 - 神秘', 4: 1, 13: '已到' });
  w.mails.push(mail({ cm: B, items: item(1) }));
  w.G.plOrderFetch();
  const r = w.pending().find((x) => x[2] === B);
  assert.deepEqual([r[6], r[7]], ['新品 - 神秘', '']);
  assert.match(r[11], /保留給先前/);
});
test('流程：略過後不占庫存、不會再進來；讀不懂的信不能入帳', () => {
  const items = [ITEMS[7]];
  const w = world({ stock: sampleStock(), mails: [mail({ items }), mail({ cm: B, items }), mail({ cm: 'CM2612280000003', total: 1 }), mail({ cm: 'CM2' })] });
  assert.match(w.G.plOrderFetch(), /新訂單 2 張，另有 1 封/);
  const of = (cm) => w.pending().find((r) => r[2] === cm);
  assert.equal(of(B)[7], '');
  w.check(A);
  assert.match(w.G.plOrderSkip(), /已略過 1/);
  assert.equal(of(B)[7], 'SKT017-3');
  assert.match(of('CM2612280000003')[11], /mail\/x/);
  w.check('CM2612280000003');
  assert.match(w.G.plOrderConfirm(), /請先勾選/);
  w.sheets['待確認'].v = w.sheets['待確認'].v.filter((r) => r[2] !== A);
  assert.equal(w.G.plOrderFetch(), '沒有新訂單');
});
test('流程：備註像公式也只當文字；上次中斷會先要求檢查；欄位被移動會停', () => {
  const w = world({ stock: sampleStock(), mails: [mail({ items: [['=IMPORTXML("x") 現貨，款', 10, 1]], memo: '=1+1' })] });
  w.G.plOrderFetch();
  w.G.plOrderRefresh();
  assert.equal(w.pending()[0][5], '=IMPORTXML("x") 現貨，款');
  w.props.plOrderWriting = JSON.stringify({ cm: A, n: 1 });
  w.sales.v[3][13] = A;
  w.check(A);
  assert.throws(() => w.G.plOrderConfirm(), /第 4 列沒寫完/);
  assert.throws(() => w.G.plOrderConfirm(), /第 4 列沒寫完/, '沒清掉之前一直擋');
  w.sales.v[0][6] = '改名';
  assert.throws(() => w.G.plOrderConfirm(), /位置和原本不同/);
});
test('流程：泰服顏色寫進付款細節、小羊套裝拆兩列、收納盒記無帳', () => {
  const T = '【泰國訂製手工系列】傳統泰服', W = '【織女手工系列】';
  const items = [
    [T + '✨贈收納盒 現貨，宮廷絳紅 - 褲裝✨贈收納盒', 630, 1],
    ['【泰國訂製手工系列】乖乖換制服上學套裝✨贈收納盒 現貨，白襯衫+藏青褲', 450, 2],
    [W + '溫馴小羊頭套 現貨，小羊頭套+澎澎洋裝 套裝優惠✨贈收納盒', 450, 1],
    ['超好用小工具（不含娃娃本體） 現貨，收納盒（不含小毛梳）', 50, 1],
    [W + '小胖蜂套裝🐝✨贈收納盒 現貨，條紋款✨贈收納盒（到貨後上架）', 490, 1],
    ['眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 現貨，墨鏡 - 6cm - 黑框', 45, 1],
  ];
  const w = world({ mails: [mail({ items })], stock: inv(['S1', T + ' - 褲裝', 5], ['S2', '【泰國訂製手工系列】乖乖換制服上學套裝', 1],
    ['H1', W + '溫馴小羊頭套', 5], ['H2', W + '澎澎洋裝 - 小羊配色', 5], ['Q1', W + '小胖蜂套裝🐝 - QQ粗線款', 5], ['Q2', W + '小胖蜂套裝🐝 - 繽紛細線款', 5], ['G1', '墨鏡 - 6cm - 黑框', 5]) });
  w.G.plOrderFetch(); w.check(A);
  const before = snap(w.sales);
  w.sales.fail = (r, c) => c === 7;
  assert.match(w.G.plOrderConfirm(), /清掉/);
  assert.deepEqual(snap(w.sales), before, '付款細節也要還原');
  w.sales.fail = null;
  assert.match(w.G.plOrderConfirm(), /PL26-12229/);
  assert.deepEqual(plain(w.sales.v.slice(3, 11).map((r) => [r[4], r[5], r[6], r[7], r[12]])), [
    ['S1', '-', 630, 1, '宮廷絳紅 - 褲裝'], ['S2', '-', 450, 1, '白襯衫+藏青褲'],
    ['', '【泰國訂製手工系列】乖乖換制服上學套裝', 450, 1, '白襯衫+藏青褲'],
    ['H1', '-', 180, 1, ''], ['H2', '-', 270, 1, ''], ['無帳', '收納盒（不含小毛梳）', 50, 1, ''], ['Q2', '-', 490, 1, ''], ['G1', '-', 45, 1, ''],
  ]);
  assert.equal(w.sales.f[8][5], '', '收納盒的品名是文字不是公式');
});
test('蝴蝶結＋別針記成加購蝴蝶結', () => {
  assert.equal(seedName('流蘇牛仔洋裝/野餐藤編提籃 現貨，蝴蝶結+別針（需自行黏，請備註款式A~I）'), '加購蝴蝶結');
});
test('套裝價改過會提醒；直接在 ID 打無帳也可以；重跑安裝只補缺的', () => {
  const notes = [], [b] = R.PL_ORDER_BUNDLES;
  const out = plain(R.plOrderSplitBundles([{ raw: b[0], price: 430, qty: 1 }], R.PL_ORDER_BUNDLES, notes));
  assert.deepEqual(out.map((l) => l.price), [180, 250]);
  assert.equal(notes.length, 1);
  const s = inv(['A', '甲', 5]);
  const [n] = plan([row({ id: '無帳', autoId: 'A', raw: '小物 現貨，別針' })], s);
  assert.deepEqual([n.id, n.color, n.block], ['無帳', orange, '']);
  assert.equal(plan([n], s)[0].id, '無帳');
  assert.equal(plan([{ ...n, name: '甲' }], s)[0].id, 'A');
  const w = world({ stock: sampleStock() }), m = w.sheets['品名對照'], rows = m.getLastRow();
  const i = m.v.findIndex((r) => String(r[0]).includes('收納盒（不含')), j = m.v.findIndex((r) => String(r[0]).includes('晴空藍'));
  m.v[i][1] = ''; m.v[j][1] = '主理人選的';
  w.G.plOrderSetup();
  assert.deepEqual([m.v[i][1], m.v[j][1], m.getLastRow()], ['無帳（只記文字）', '主理人選的', rows]);
});
test('流程：先確認較晚的訂單，不會搶走較早訂單的庫存；再晚的訂單要讓', () => {
  const C = 'CM2612280000003', items = [ITEMS[7]];
  const w = world({ stock: sampleStock(), mails: [mail({ items }), mail({ cm: B, items })] });
  const of = (cm) => w.pending().find((r) => r[2] === cm);
  w.G.plOrderFetch();
  w.check(B);
  assert.match(w.G.plOrderConfirm(), /PL26-12229/);
  assert.equal(of(A)[7], 'SKT017-3');
  w.check(A);
  assert.match(w.G.plOrderConfirm(), /PL26-12230/);
  w.inventory.grow(1); Object.assign(w.inventory.v.at(-1), { 0: 'SKT017-9', 1: '雙層緹花蛋糕裙 - 晴空藍', 4: 1, 13: '已到' });
  w.mails.push(mail({ cm: C, items }));
  w.G.plOrderFetch();
  assert.equal(of(C)[7], '');
});
test('流程：臨時換的 ID 不會被記住；數量 0 的品項不寫入；刪列會擋', () => {
  const items = [['新品 現貨，神秘款', 100, 1], ITEMS[8]];
  const w = world({ stock: [...sampleStock(), ...inv(['D1', '神秘 瑕疵', 5])], mails: [mail({ items })] });
  w.G.plOrderFetch();
  w.pending()[0][7] = 'D1'; w.pending()[1][9] = 0;
  w.G.plOrderRefresh(); w.check(A);
  assert.match(w.G.plOrderConfirm(), /PL26-12229/);
  assert.equal(w.sales.v[3][4], 'D1');
  assert.equal(w.sales.v[4][2], '');
  assert.ok(!w.sheets['品名對照'].v.some((r) => r[1] === '神秘 瑕疵'));
  w.mails.push(mail({ cm: B, items }));
  w.G.plOrderFetch();
  assert.equal(w.pending().find((r) => r[2] === B)[6], '請選品名');
  const p = w.sheets['待確認'];
  p.v.splice(p.v.findIndex((r) => r[2] === B), 1);
  w.check(B);
  assert.match(w.G.plOrderConfirm(), /被刪掉/);
});
test('流程：背景讀信不動既有的列；重算有變會取消勾選；往回多找幾天', () => {
  const items = [ITEMS[7]];
  const w = world({ stock: sampleStock(), mails: [mail({ items })] });
  w.G.plOrderFetch(); w.check(A);
  w.inventory.v.find((r) => r[0] === 'SKT017-3')[4] = 0;
  const mine = plain(w.pending()[0]);
  w.mails.push(mail({ cm: B, items }));
  w.G.plOrderAuto();
  assert.deepEqual(plain(w.pending()[0]), mine);
  assert.equal(w.pending()[1][2], B);
  w.inventory.v.find((r) => r[0] === 'SKT017-3')[4] = 0; // 模擬的 flush 會還原庫存，再設一次
  w.G.plOrderRefresh();
  assert.deepEqual([w.pending()[0][0], w.pending()[0][7]], [false, '']);
  w.G.plOrderFetch(14);
  assert.ok(Number(w.query.match(/after:(\d+)/)[1]) < Date.now() / 1000 - 13 * 86400);
});
test('安裝：不管在哪個分頁剛建好時逾時中斷，重跑都會補完', () => {
  const good = world({ stock: sampleStock() }), names = ['待確認', '入單紀錄', '品名對照'];
  names.forEach((n, i) => {
    const w = world({ stock: sampleStock(), mails: [mail()] });
    let hidden = 0;
    names.slice(i).forEach((x) => { delete w.sheets[x]; });
    w.sheets[n] = new Sheet(n, 1000, 26); // 分頁建好了，但什麼都還沒寫
    if (n === '入單紀錄') w.sheets[n].hideSheet = () => { hidden++; };
    w.G.plOrderSetup();
    names.forEach((x) => assert.deepEqual(plain(w.sheets[x].v), plain(good.sheets[x].v), `${n} 中斷後的 ${x}`));
    if (n === '入單紀錄') assert.equal(hidden, 1);
    assert.match(w.G.plOrderFetch(), /新訂單 1 張/);
  });
});
test('賣場改名：冬季限定洋裝、清宮服認得，預購日期改了也認得', () => {
  const of = (x) => R.PL_ORDER_SEED.find((s) => R.plOrderNormalize(s[0]) === R.plOrderNormalize(x))?.[1];
  assert.match(of('【織女手工系列】冬季限定配色洋裝🎄✨贈收納盒 現貨，勃根地紅✨贈收納盒'), /聖誕配色洋裝 - 勃根地紅$/);
  for (const d of ['預購預購2月底前', '預購3月中前', '預購', '現貨']) {
    assert.equal(of(`【手工訂製系列】清宮小鼠服✨贈收納盒 ${d}，清宮服 莞嬪嬛嬛最得朕心`), '【手工訂製系列】清宮小鼠服 - 莞嬪嬛嬛最得朕心');
  }
  const seen = {};
  for (const [a, b] of R.PL_ORDER_SEED) { const n = R.plOrderNormalize(a); assert.ok(!(n in seen) || seen[n] === b, a); seen[n] = b; }
});
test('函式名稱不會和熱銷排行程式相撞，也沒有動到庫存表', () => {
  const names = (s) => [...s.matchAll(/^(?:function|var|const|let)\s+(\w+)/gm)].map((m) => m[1]);
  const mine = ['./rules.gs', './seed.gs', './sheet.gs', './inspect.gs'].flatMap((f) => names(read(f)));
  assert.ok(mine.every((n) => /^(plOrder|PL_ORDER)/.test(n)), mine.filter((n) => !/^(plOrder|PL_ORDER)/.test(n)).join());
  assert.equal(new Set(mine).size, mine.length);
  assert.ok(!names(read('../gas-sales-api.gs')).some((n) => mine.includes(n)));
});
test('貼上用檔案和三個原始檔一致（改完程式要重跑 build.mjs）', () => {
  assert.equal(read('./paste-into-apps-script.gs'), ['./rules.gs', './seed.gs', './sheet.gs'].map(read).join('\n'));
});
