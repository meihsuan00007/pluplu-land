/**
 * 賣貨便訂單自動入帳：計算規則（不碰 Gmail 與試算表，可用 node --test 測試）
 * 規則說明：docs/superpowers/specs/2026-12-28-myship-order-import-design.md
 */
var PL_ORDER_COLOR = { orange: '#ff9900', yellow: '#ffff00', red: '#ff0000' };
var PL_ORDER_PICK = '請選品名';
var PL_ORDER_NONE = '庫存表沒有';
var PL_ORDER_ARRIVED = '已到';
/** 不在庫存表記帳的商品（例如收納盒）：ID 寫「無帳」，品名直接寫文字 */
var PL_ORDER_NOBOOK = '無帳（只記文字）';
var PL_ORDER_NOBOOK_ID = '無帳';
/** 庫存表不分顏色的商品：賣貨便的款式會寫進「付款細節」，撿貨時照著撿 */
var PL_ORDER_DETAIL_NAMES = ['【泰國訂製手工系列】傳統泰服 - 裙裝', '【泰國訂製手工系列】傳統泰服 - 褲裝', '【泰國訂製手工系列】乖乖換制服上學套裝'];
/** 主理人手動改過 ID 的列，「程式配的 ID」欄記成 * 加上那個 ID */
var PL_ORDER_MANUAL = '*';

/** 庫存品名的比對鍵：只留文字與數字，忽略空格、標點、表情符號 */
function plOrderKey(text) {
  return String(text == null ? '' : text).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

/** 賣貨便品名的比對鍵：先拿掉現貨／預購等狀態註記，註記改了也認得 */
function plOrderNormalize(text) {
  return plOrderKey(String(text == null ? '' : text).normalize('NFKC')
    .replace(/不定期掉落現貨|預購[^,\s]*(?=,)|預購[^,\s]*?出貨|現貨|預購/g, '')
    .replace(/到貨後上架?|售完不補|暫不補貨|目前斷貨中|贈收納盒/g, ''));
}

/** 從賣貨便品名取出款式，例如「…✨贈收納盒 現貨，宮廷絳紅 - 褲裝✨贈收納盒」→「宮廷絳紅 - 褲裝」 */
function plOrderSpec(raw) {
  var s = String(raw), m = s.match(/(?:現貨|預購[^，,\s]*)[，,]\s*([\s\S]*)$/);
  return (m ? m[1] : s).replace(/✨?贈收納盒/g, '').replace(/[（(](到貨後|售完不補|暫不補貨|目前斷貨)[^）)]*[）)]?/g, '').trim();
}

/** 要寫進「付款細節」的文字；多數商品是空的 */
function plOrderDetail(row) {
  var key = plOrderKey(row.name);
  return PL_ORDER_DETAIL_NAMES.some(function (n) { return plOrderKey(n) === key; }) ? plOrderSpec(row.raw) : '';
}

/** 把套裝拆成多項；套裝價改過時差額放最後一項，並在 notes 提醒 */
function plOrderSplitBundles(lines, bundles, notes) {
  var out = [];
  lines.forEach(function (l) {
    var hit = bundles.filter(function (b) { return plOrderNormalize(b[0]) === plOrderNormalize(l.raw); })[0];
    if (!hit) { out.push(l); return; }
    var gap = l.price - hit[1].reduce(function (a, p) { return a + p[1]; }, 0);
    if (gap) notes.push('套裝價 ' + l.price + ' 和原本設定不同，請確認拆開的單價');
    hit[1].forEach(function (p, i) {
      out.push({ raw: hit[0] + ' → ' + p[0], price: p[1] + (i === hit[1].length - 1 ? gap : 0), qty: l.qty });
    });
  });
  return out;
}

function plOrderText_(html) {
  return html.replace(/<br\s*\/?>|<\/(li|p|div)>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#x([0-9a-f]+);/gi, function (_, h) { return String.fromCodePoint(parseInt(h, 16)); })
    .replace(/&#(\d+);/g, function (_, d) { return String.fromCodePoint(Number(d)); })
    .replace(/&amp;/g, '&')
    .split('\n').map(function (s) { return s.replace(/[ \t\r\u00a0]+/g, ' ').trim(); })
    .filter(String).join('\n');
}

/** 讀出金額；讀不出來回傳 null */
function plOrderMoney_(text) {
  var m = String(text).match(/(-?)\s*(?:NT)?\s*\$?\s*(-?)\s*(\d[\d,]*)/);
  return m ? Number(m[3].replace(/,/g, '')) * (m[1] || m[2] ? -1 : 1) : null;
}

/** 解析「訂單成立通知」。problems 有內容就代表需要人工處理 */
function plOrderParseMail(html) {
  var out = { cm: '', date: '', buyer: '', lines: [], total: null, discounts: [], notes: [], problems: [] };
  var inItems = false, shipping = 0, orderTotal = null;
  (String(html).match(/<tr[\s>][\s\S]*?<\/tr>/gi) || []).forEach(function (tr) {
    var cells = (tr.match(/<td[\s>][\s\S]*?<\/td>/gi) || []).map(plOrderText_);
    var label = cells[0] || '', value = cells[1] || '', m;
    if (cells.length === 4 && label === '商品名稱') {
      inItems = cells[1] === '單價' && cells[2] === '數量' && cells[3] === '小計';
      return;
    }
    if (cells.length === 4 && inItems) {
      var price = plOrderMoney_(cells[1]), sub = plOrderMoney_(cells[3]);
      var qty = /^\d+$/.test(cells[2]) ? Number(cells[2]) : 0;
      var raw = label.replace(/\n/g, ' ');
      if (!raw || price === null || sub === null || qty < 1 || price * qty !== sub) {
        out.problems.push('有品項的金額或數量讀不懂：' + raw);
      }
      out.lines.push({ raw: raw, price: price || 0, qty: qty });
      return;
    }
    if (cells.length === 2) {
      if (/^訂單編號/.test(label)) { m = value.match(/CM\d+/); out.cm = m ? m[0] : ''; }
      else if (/^訂單日期/.test(label)) {
        m = value.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
        if (m) out.date = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
      } else if (/^收件者資訊/.test(label)) {
        m = value.match(/(\d{3})\s*$/);
        var name = value.split('\n')[0].trim();
        if (m && name) out.buyer = name + m[1];
      } else if (/^商品總額/.test(label)) out.total = plOrderMoney_(value);
      else if (/^訂單總額/.test(label)) orderTotal = plOrderMoney_(value);
      else if (/^運費/.test(label)) {
        value.split('\n').forEach(function (s) {
          var n = plOrderMoney_(s.replace(/^.*[:：]/, ''));
          if (n !== null) shipping += /折/.test(s) ? -Math.abs(n) : n;
        });
      } else if (inItems && /折|優惠|券/.test(label) && !/運/.test(label)) out.discounts.push((label + value).replace(/\n/g, ' '));
      if (/^(商品|訂單)總額/.test(label)) {
        value.split('\n').slice(1).forEach(function (s) {
          if (/折|優惠|券/.test(s) && !/運/.test(s)) out.discounts.push(s);
        });
      }
    }
    if (cells.length === 1 && /買家回饋資訊|訂單備註/.test(label)) {
      var parts = label.split(/訂單備註\s*[:：]/);
      parts[0].replace(/買家回饋資訊\s*[:：]/, '').split('\n').forEach(function (s) {
        if (s.trim() && !/[:：]\s*$/.test(s)) out.notes.push('買家填寫：' + s.trim());
      });
      var memo = (parts[1] || '').replace(/\n/g, ' ').trim();
      if (memo) out.notes.push('訂單備註：' + memo);
    }
  });
  if (!out.cm) out.problems.push('讀不到賣貨便單號');
  if (!out.date) out.problems.push('讀不到訂單日期');
  if (!out.buyer) out.problems.push('讀不到訂購人或電話末三碼');
  if (!out.lines.length) out.problems.push('讀不到品項');
  if (out.total === null) out.problems.push('讀不到商品總額');
  var sum = out.lines.reduce(function (a, l) { return a + l.price * l.qty; }, 0);
  if (out.lines.length && out.total !== null && sum !== out.total) {
    out.problems.push('品項加總 ' + sum + ' 和信上的商品總額 ' + out.total + ' 不同');
  }
  if (!out.discounts.length && out.total !== null && orderTotal !== null && orderTotal < out.total + shipping) {
    out.discounts.push('訂單總額比商品加運費少 ' + (out.total + shipping - orderTotal) + ' 元');
  }
  return out;
}

/** 批次先後：已到優先，其次 ID 尾碼由小到大，沒有尾碼的最先 */
function plOrderCompareBatch(a, b) {
  function suffix(id) { var m = id.match(/-(\d+)$/); return m ? Number(m[1]) : -1; }
  var x = a.arrival === PL_ORDER_ARRIVED ? 0 : 1, y = b.arrival === PL_ORDER_ARRIVED ? 0 : 1;
  return x - y || suffix(a.id) - suffix(b.id) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/**
 * 配一個品名。free 是各 ID 剩餘數量（會被扣掉），reserved 是要留給等貨客人的件數。
 * 回傳 [{id, qty, arrival, color, warn}]；配不到的部分 id 留空、標紅。
 */
function plOrderAllocate(name, qty, inventory, free, reserved) {
  var key = plOrderKey(name), hold = reserved || 0, held = 0, left = qty, out = [];
  inventory.filter(function (b) { return plOrderKey(b.name) === key; }).sort(plOrderCompareBatch)
    .forEach(function (b) {
      var can = Math.max(0, free[b.id] || 0), keep = Math.min(hold, can);
      hold -= keep; held += keep; can -= keep;
      var take = Math.min(can, left);
      if (!take) return;
      free[b.id] -= take; left -= take;
      out.push({ id: b.id, qty: take, arrival: b.arrival, color: plOrderColorOf_(b.arrival), warn: b.arrival ? '' : '到貨日空白' });
    });
  if (left) out.push({ id: '', qty: left, arrival: '', color: PL_ORDER_COLOR.red, warn: '沒有可用庫存' });
  if (held) out[out.length - 1].warn = [out[out.length - 1].warn, '庫存有 ' + held + ' 件保留給先前待進貨的訂單'].filter(String).join('；');
  return out;
}

function plOrderColorOf_(arrival) {
  return arrival === PL_ORDER_ARRIVED ? PL_ORDER_COLOR.orange : PL_ORDER_COLOR.yellow;
}

/**
 * 重算所有待確認訂單。純計算，不寫入。
 * rows：待確認的列；inventory：[{id,name,stock,arrival}]；
 * reserved：{品名鍵: [{qty, time}]}，等貨的品項；time 是那張單的收信時間（手動 KEY 的是 0），只有比它晚的訂單要讓；
 * mapping：{賣貨便品名鍵: {name, note}}
 * 列的 want 欄：自動列＝對照表給的品名（主理人改選過就是空的）；手動 ID 列＝原本要的品名。
 * 回傳新的列，block 有內容代表還不能入帳。數量 0 代表這項不入帳。
 */
function plOrderPlan(rows, inventory, reserved, mapping) {
  var free = {}, byId = {}, names = {};
  inventory.forEach(function (b) { free[b.id] = b.stock; byId[b.id] = b; names[plOrderKey(b.name)] = b.name; });
  var orders = {}, result = [];
  rows.forEach(function (r) { (orders[r.cm] = orders[r.cm] || []).push(r); });

  Object.keys(orders).sort(function (a, b) {
    return orders[a][0].time - orders[b][0].time || (a < b ? -1 : 1);
  }).forEach(function (cm) {
    var done = [], groups = {}, present = {};
    function hold(name) {
      return (reserved[plOrderKey(name)] || []).reduce(function (a, h) { return a + (h.time < orders[cm][0].time ? h.qty : 0); }, 0);
    }
    orders[cm].forEach(function (r) {
      var id = String(r.id || '').trim().toUpperCase();
      var map = mapping[plOrderNormalize(r.raw)] || {};
      // 主理人直接在 ID 欄打「無帳」，等於選了「無帳（只記文字）」
      if (id === PL_ORDER_NOBOOK_ID && id !== r.autoId) { r = plOrderCopy_(r, { name: PL_ORDER_NOBOOK, autoId: id, want: '' }); }
      var row = plOrderCopy_(r, { id: id, warn: map.note || '', block: '', color: '' });
      var b = byId[id], real = r.name && r.name !== PL_ORDER_PICK && r.name !== PL_ORDER_NONE, wasManual = plOrderIsManual(r);
      present[r.line] = true;
      // 手動 ID 的列又改選了別的品名（ID 沒再改，或清空了）：以新選的品名重新配
      var lastId = wasManual ? r.autoId.slice(1) : '', was = byId[lastId];
      if (was && (!id || id === lastId) && r.name && r.name !== PL_ORDER_PICK && plOrderKey(r.name) !== plOrderKey(was.name)) {
        id = row.id = row.want = r.want = ''; wasManual = false;
      }
      if (!Number.isInteger(row.qty) || row.qty < 0 || typeof row.price !== 'number' || !(row.price >= 0)) {
        row.block = '數量要是整數，單價要是數字';
        done.push(row);
      } else if (row.qty === 0) {
        row.id = row.autoId = row.arrival = '';
        if (wasManual) row.name = row.want || map.name || PL_ORDER_PICK;
        row.warn = '這項不入帳';
        done.push(row);
      } else if (id && id !== r.autoId) {
        row.autoId = PL_ORDER_MANUAL + id;
        if (!b) row.block = '庫存表找不到這個 ID';
        else {
          if (!wasManual) row.want = real ? r.name : map.name || '';
          var held = hold(b.name);
          row.name = b.name; row.arrival = b.arrival; row.color = plOrderColorOf_(b.arrival);
          row.warn = plOrderJoin_(row.warn, b.arrival ? '' : '到貨日空白',
            row.want && plOrderKey(row.want) !== plOrderKey(b.name) ? '手動選的 ID 是不同品名（原本是 ' + row.want + '）' : '',
            held ? '這款有 ' + held + ' 件要留給先前待進貨的訂單' : '');
          if ((free[id] || 0) < row.qty) row.block = '這個 ID 只剩 ' + Math.max(0, free[id] || 0) + ' 件，請換 ID 或改數量';
          else free[id] -= row.qty;
        }
        done.push(row);
      } else {
        var name = String(r.name || '').trim();
        if (wasManual) name = r.want || '';
        if (!name || name === PL_ORDER_PICK || (map.name && r.want && !wasManual && plOrderKey(name) === plOrderKey(r.want))) name = map.name || '';
        row.name = name;
        row.want = name && plOrderKey(name) === plOrderKey(map.name) ? name : '';
        var g = [r.line, name, r.price].join('|');
        if (groups[g]) groups[g].qty += row.qty; else groups[g] = row;
      }
    });

    Object.keys(groups).forEach(function (g) {
      var row = groups[g];
      row.id = row.autoId = row.arrival = '';
      if (!row.name) {
        row.name = PL_ORDER_PICK; row.block = PL_ORDER_PICK;
      } else if (row.name === PL_ORDER_NONE) {
        row.color = PL_ORDER_COLOR.red;
      } else if (row.name === PL_ORDER_NOBOOK) {
        row.id = row.autoId = PL_ORDER_NOBOOK_ID;
        row.color = PL_ORDER_COLOR.orange;
        row.warn = plOrderJoin_(row.warn, '庫存表不記帳，品名會寫「' + plOrderSpec(row.raw) + '」');
      } else if (!names[plOrderKey(row.name)]) {
        row.block = '庫存表找不到這個品名，請重選';
      } else {
        row.name = names[plOrderKey(row.name)];
        plOrderAllocate(row.name, row.qty, inventory, free, hold(row.name)).forEach(function (p) {
          done.push(plOrderCopy_(row, {
            id: p.id, autoId: p.id, qty: p.qty, arrival: p.arrival, color: p.color, warn: plOrderJoin_(row.warn, p.warn)
          }));
        });
        return;
      }
      done.push(row);
    });

    done.sort(function (a, b) { return a.line - b.line; });
    var missing = '';
    for (var i = 1; i <= done[0].count; i++) if (!present[i]) missing = '有品項的列被刪掉了（信上共 ' + done[0].count + ' 項），請復原，不要的品項請把數量改成 0；無法復原就按「略過這張單」再自己 KEY';
    if (done.every(function (r) { return r.qty === 0; })) missing = '每一項的數量都是 0，請改用「略過這張單」';
    if (missing) done.forEach(function (r) { r.block = r.block || missing; });
    var sums = {};
    done.forEach(function (r) { sums[r.line] = (sums[r.line] || 0) + Number(r.qty); });
    done.forEach(function (r) {
      var detail = r.qty ? plOrderDetail(r) : '';
      if (detail) r.warn = plOrderJoin_(r.warn, '付款細節會寫「' + detail + '」');
      if (sums[r.line] !== r.mailQty) r.warn = plOrderJoin_(r.warn, '數量和信上不同（信上 ' + r.mailQty + '）');
      result.push(r);
    });
  });
  return result;
}

function plOrderIsManual(r) { return String(r.autoId).charAt(0) === PL_ORDER_MANUAL; }

function plOrderCopy_(a, b) {
  var o = {}, k;
  for (k in a) o[k] = a[k];
  for (k in b) o[k] = b[k];
  return o;
}

function plOrderJoin_() {
  return Array.prototype.slice.call(arguments).filter(function (s) { return s; }).join('；');
}

/** 用來判斷重算後和畫面是否相同 */
function plOrderSignature(rows) {
  return rows.map(function (r) {
    return [r.line, r.id, r.name, r.qty, r.price, r.arrival].join('|');
  }).sort().join('\n');
}

/** 下一個訂單編號；existing 是現有編號清單，date 是 yyyy-mm-dd */
function plOrderNextNo(existing, date) {
  var prefix = 'PL' + date.slice(2, 4) + '-' + date.slice(5, 7), max = 0;
  existing.forEach(function (v) {
    var m = String(v).trim().match(/^(PL\d\d-\d\d)(\d{3,})$/);
    if (m && m[1] === prefix) max = Math.max(max, Number(m[2]));
  });
  return prefix + ('00' + (max + 1)).slice(max + 1 > 999 ? -String(max + 1).length : -3);
}

/**
 * 主要訂單區的最後一列。預留區裡零星填了 PL 號的列不算：往上 20 列至少要有一半是 PL 訂單，
 * 而且中間隔著空白列時，以空白列前面的那張訂單為準。
 */
function plOrderLastRow(rows) {
  var is = rows.map(function (r) { return /^PL\d\d-\d{5,}$/.test(String(r[2]).trim()); }), i, j, n;
  for (i = is.length - 1; i > 0; i--) {
    if (!is[i]) continue;
    for (n = 0, j = Math.max(1, i - 19); j <= i; j++) if (is[j]) n++;
    if (n * 2 < i - Math.max(1, i - 19) + 1) continue;
    for (j = i - 1; j >= Math.max(1, i - 19); j--) {
      var r = rows[j];
      if ([0, 2, 3, 4, 7, 13].every(function (c) { return r[c] === '' || r[c] === null; }) && (r[5] === '' || r[5] === '-')) {
        while (j > 0 && !is[j]) j--;
        return (j || i) + 1;
      }
    }
    return i + 1;
  }
  return is.lastIndexOf(true) + 1;
}

/**
 * 找可以寫的連續空白列。rows 每列是 A~N 的值（從第 1 列起），最後一筆 PL 訂單之後開始找。
 * 只寫了備註的列會跳過；遇到有訂購人、ID、數量等資料的列就停，不會跳進預留區。
 * 回傳 {start, free, end}：start 為 0 代表不夠，end 是空白區最後一列。
 */
function plOrderFindBlank(rows, need) {
  var last = plOrderLastRow(rows), i, run = 0, start = 0, free = 0, end = 0;
  if (!last) return { start: 0, free: 0, end: 0 };
  function filled(v) { return v !== '' && v !== null; }
  for (i = last; i < rows.length; i++) {
    var r = rows[i];
    if ([0, 2, 3, 4, 6, 7].some(function (c) { return filled(r[c]); }) || (filled(r[5]) && r[5] !== '-')) break;
    var noted = filled(r[10]) || filled(r[12]) || filled(r[13]) || (filled(r[9]) && r[9] !== '未付款');
    if (noted) { run = 0; continue; }
    run++; free++; end = i + 1;
    if (run === need && !start) start = i + 2 - need;
  }
  return { start: start, free: free, end: end };
}
