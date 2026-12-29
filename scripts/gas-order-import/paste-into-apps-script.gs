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

/**
 * 品名對照第一版（2026-12-28 依賣場與庫存表整理）：[賣貨便品名＋款式, 庫存品名, 提醒]
 * 只在第一次安裝時使用，之後以試算表的「品名對照」分頁為準。庫存品名空白＝不確定，由主理人選。
 */
var PL_ORDER_SEED = [
  ["【日本livheart正貨】捏捏倉鼠玩偶 はむにぎり療癒小勞贖🐹 現貨，芝麻灰鼠仔", "鼠仔 - 芝麻灰"],
  ["【日本livheart正貨】捏捏倉鼠玩偶 はむにぎり療癒小勞贖🐹 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["【日本livheart正貨】捏捏倉鼠玩偶 はむにぎり療癒小勞贖🐹 現貨，麻糬白鼠仔", "鼠仔 - 麻糬白"],
  ["【日本livheart正貨】捏捏倉鼠玩偶 はむにぎり療癒小勞贖🐹 現貨，黃豆米鼠仔", "鼠仔 - 黃豆米"],
  ["【日本livheart正貨】捏捏倉鼠玩偶 はむにぎり療癒小勞贖🐹 現貨，醬糰棕鼠仔", "鼠仔 - 醬糰棕"],
  ["【泰國訂製手工系列】完美剪裁褲（不含娃娃本體） 現貨，白", "【泰國訂製手工系列】完美剪裁褲 - 白"],
  ["【泰國訂製手工系列】完美剪裁褲（不含娃娃本體） 現貨，米白", "【泰國訂製手工系列】完美剪裁褲 - 米白"],
  ["【泰國訂製手工系列】完美剪裁褲（不含娃娃本體） 現貨，黑", "【泰國訂製手工系列】完美剪裁褲 - 黑"],
  ["【泰國訂製手工系列】完美剪裁褲（不含娃娃本體） 現貨，藏青", "【泰國訂製手工系列】完美剪裁褲 - 藏青"],
  ["【泰國訂製手工系列】完美剪裁褲（不含娃娃本體） 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["麂皮保暖飛行帽 現貨，麂皮保暖飛行帽 - 棕", "麂皮保暖飛行帽 - 棕"],
  ["麂皮保暖飛行帽 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["【織女手工系列】聖誕配色洋裝🎄✨贈收納盒 現貨，勃根地紅✨贈收納盒", "【織女手工系列】冬季限定配色洋裝 - 勃根地紅|【織女手工系列】聖誕配色洋裝 - 勃根地紅"],
  ["【織女手工系列】聖誕配色洋裝🎄✨贈收納盒 現貨，聖誕樹綠✨贈收納盒", "【織女手工系列】冬季限定配色洋裝 - 聖誕樹綠|【織女手工系列】聖誕配色洋裝 - 聖誕樹綠"],
  ["【織女手工系列】遛鼠兜風網袋（需自備金屬扣） 現貨，蝶豆花冰茶（無金屬扣）", "【織女手工系列】遛鼠兜風網袋 - 蝶豆花冰茶"],
  ["【織女手工系列】遛鼠兜風網袋（需自備金屬扣） 現貨，檸檬蘇打（無金屬扣）", "【織女手工系列】遛鼠兜風網袋 - 檸檬蘇打"],
  ["【織女手工系列】遛鼠兜風網袋（需自備金屬扣） 現貨，海鹽奶蓋（無金屬扣）", "【織女手工系列】遛鼠兜風網袋 - 海鹽奶蓋"],
  ["【織女手工系列】遛鼠兜風網袋（需自備金屬扣） 現貨，葡萄果昔（無金屬扣）", "【織女手工系列】遛鼠兜風網袋 - 葡萄果昔"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購，清宮小鼠服 - 華妃那就賞夏常在一丈紅吧", "【手工訂製系列】清宮小鼠服 - 華妃那就賞夏常在一丈紅吧"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購，清宮小鼠服 - 瑛貴人三阿哥退下", "【手工訂製系列】清宮小鼠服 - 瑛貴人三阿哥退下"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 現貨，清宮小鼠服 - 浣碧又著粉鞋未免俗氣", "【手工訂製系列】清宮小鼠服 - 浣碧又著粉鞋未免俗氣"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購，清宮小鼠服 - 惠嬪我就不能醉一回嗎", "【手工訂製系列】清宮小鼠服 - 惠嬪我就不能醉一回嗎"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 不定期掉落現貨，清宮小鼠服 - 水光浮荷影", "【手工訂製系列】清宮小鼠服 - 水光浮荷影"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 現貨，清宮小鼠服 - 刀鋒寶貝是我生性就不愛笑", "【手工訂製系列】清宮小鼠服 - 刀鋒寶貝是我生性就不愛笑"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購，清宮小鼠服 - 熹貴妃讓我覺得5B2C", "【手工訂製系列】清宮小鼠服 - 熹貴妃讓我覺得5B2C"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購，清宮小鼠服 - 皇貴妃/皇上配色", "【手工訂製系列】清宮小鼠服 - 皇貴妃/皇上配色"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購，清宮小鼠服 - 莞貴人縹色玉纖纖", "【手工訂製系列】清宮小鼠服 - 莞貴人縹色玉纖纖"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購，清宮小鼠服 - 莞嬪嬛嬛最得朕心", "【手工訂製系列】清宮小鼠服 - 莞嬪嬛嬛最得朕心"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 不定期掉落現貨，清宮小鼠服 - 粉色嬌嫩", "【手工訂製系列】清宮小鼠服 - 粉色嬌嫩"],
  ["【織女手工系列】清宮頭飾 打造你的鼠鼠後宮 預購2月底前出貨，粉旗頭（中分彈力繩款）", "【織女手工系列】清宮頭飾 - 粉旗頭中分"],
  ["【織女手工系列】清宮頭飾 打造你的鼠鼠後宮 預購2月底前出貨，紫旗頭（中分彈力繩款）", "【織女手工系列】清宮頭飾 - 紫旗頭中分"],
  ["【織女手工系列】清宮頭飾 打造你的鼠鼠後宮 預購2月底前出貨，皇帝帽（彈力繩款）", "【織女手工系列】清宮頭飾 - 皇帝帽"],
  ["【織女手工系列】清宮頭飾 打造你的鼠鼠後宮 預購2月底前出貨，莞嬪嬛嬛最得朕心", "【織女手工系列】清宮頭飾 - 莞嬪嬛嬛最得朕心"],
  ["【織女手工系列】清宮頭飾 打造你的鼠鼠後宮 預購2月底前出貨，莞貴人縹色玉纖纖", "【織女手工系列】清宮頭飾 - 莞貴人縹色玉纖纖"],
  ["【織女手工系列】清宮頭飾 打造你的鼠鼠後宮 預購2月底前出貨，瑛貴人三阿哥退下", "【織女手工系列】清宮頭飾 - 瑛貴人三阿哥退下"],
  ["【織女手工系列】清宮頭飾 打造你的鼠鼠後宮 預購2月底前出貨，金旗頭（中分彈力繩款）", "【織女手工系列】清宮頭飾 - 金旗頭中分"],
  ["【泰國訂製手工系列】乖乖換制服上學套裝✨贈收納盒 現貨，白襯衫+藏青褲", "【泰國訂製手工系列】乖乖換制服上學套裝"],
  ["【泰國訂製手工系列】乖乖換制服上學套裝✨贈收納盒 現貨，白襯衫+黑褲", "【泰國訂製手工系列】乖乖換制服上學套裝"],
  ["【泰國訂製手工系列】乖乖換制服上學套裝✨贈收納盒 現貨，藍白條紋襯衫+黑褲", "【泰國訂製手工系列】乖乖換制服上學套裝"],
  ["【泰國訂製手工系列】乖乖換制服上學套裝✨贈收納盒 現貨，淺藍襯衫+藏青褲", "【泰國訂製手工系列】乖乖換制服上學套裝"],
  ["【泰國訂製手工系列】乖乖換制服上學套裝✨贈收納盒 現貨，淺藍襯衫+黑褲", "【泰國訂製手工系列】乖乖換制服上學套裝"],
  ["【泰國訂製手工系列】乖乖換制服上學套裝✨贈收納盒 現貨，藍白條紋襯衫+藏青褲", "【泰國訂製手工系列】乖乖換制服上學套裝"],
  ["讓你的小鼠成為澀谷辣妹ギャル吧！ 現貨，星星腰帶兩件套", "澀谷辣妹ギャル星星腰帶兩件套"],
  ["讓你的小鼠成為澀谷辣妹ギャル吧！ 現貨，豹紋小洋裝", "澀谷辣妹ギャル豹紋小洋裝"],
  ["讓你的小鼠成為澀谷辣妹ギャル吧！ 現貨，眼鏡 - 4.5cm - 豹紋框透片", "眼鏡 - 4.5cm - 豹紋框透片"],
  ["讓你的小鼠成為澀谷辣妹ギャル吧！ 現貨，馬海毛質感毛衣 - 深咖（到貨後上架）", "馬海毛質感毛衣 - 深咖"],
  ["【織女手工系列】三角頭巾 現貨，三角頭巾 - 奶白", "【織女手工系列】三角頭巾 - 奶白"],
  ["【織女手工系列】三角頭巾 現貨，三角頭巾 - 霧藍", "【織女手工系列】三角頭巾 - 霧藍"],
  ["【織女手工系列】三角頭巾 現貨，三角頭巾 - 粉紫", "【織女手工系列】三角頭巾 - 粉紫"],
  ["【織女手工系列】三角頭巾 現貨，三角頭巾 - 芥綠", "【織女手工系列】三角頭巾 - 芥綠"],
  ["【織女手工系列】三角頭巾 現貨，三角頭巾 - 墨綠", "【織女手工系列】三角頭巾 - 墨綠"],
  ["【織女手工系列】三角頭巾 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 4.5cm - 透棕框透片", "眼鏡 - 4.5cm - 透棕框透片"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，墨鏡 - 4.5cm - 黑框灰片", "墨鏡 - 4.5cm - 黑框灰片"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 4.5cm - 黑框透片", "眼鏡 - 4.5cm - 黑框透片"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 4.5cm - 透灰框透片", "眼鏡 - 4.5cm - 透灰框透片"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，蛙鏡護目鏡 - 4.5cm - 黑", "蛙鏡護目鏡 - 4.5cm - 黑"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，墨鏡 - 4.5cm - 白框灰片", "墨鏡 - 4.5cm - 白框灰片"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 4.5cm - 透框湖綠", "眼鏡 - 4.5cm - 透框湖綠片"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 4.5cm - 透框藍片", "眼鏡 - 4.5cm - 透框藍片"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 4.5cm - 黑框藍片", "眼鏡 - 4.5cm - 黑框藍片"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 4.5cm - 棕框茶片", "眼鏡 - 4.5cm - 棕框茶片"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 4.5cm - 紅藍3D電影院款", "眼鏡 - 4.5cm - 紅藍3D電影院款"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 4.5cm - 豹紋框透片", "眼鏡 - 4.5cm - 豹紋框透片"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 4.5cm - 黑框茶片（到貨後上", "眼鏡 - 4.5cm - 黑框茶片"],
  ["眼鏡、墨鏡4.5cm　顏色多，可直接看規格唷~ 現貨，墨鏡 - 4.5cm - 白框", "墨鏡 - 4.5cm - 白框灰片"],
  ["【泰國訂製手工系列】認真運動服套裝✨贈收納盒 現貨，湖水綠褲裝✨贈收納盒", "【泰國訂製手工系列】認真運動服套裝 - 湖水綠褲裝"],
  ["【泰國訂製手工系列】認真運動服套裝✨贈收納盒 現貨，黑褲裝✨贈收納盒", "【泰國訂製手工系列】認真運動服套裝 - 黑褲裝"],
  ["【泰國訂製手工系列】認真運動服套裝✨贈收納盒 現貨，藏青褲裝✨贈收納盒", "【泰國訂製手工系列】認真運動服套裝 - 藏青褲裝"],
  ["【泰國訂製手工系列】認真運動服套裝✨贈收納盒 現貨，全白褲裝✨贈收納盒", "【泰國訂製手工系列】認真運動服套裝 - 全白褲裝"],
  ["【泰國訂製手工系列】認真運動服套裝✨贈收納盒 現貨，酒紅褲裝✨贈收納盒", "【泰國訂製手工系列】認真運動服套裝 - 酒紅褲裝"],
  ["【泰國訂製手工系列】認真運動服套裝✨贈收納盒 現貨， 淺藍褲裝✨贈收納盒", "【泰國訂製手工系列】認真運動服套裝 - 淺藍褲裝"],
  ["【織女手工系列】戴著珍珠耳環的小鼠頭巾 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["【織女手工系列】戴著珍珠耳環的小鼠頭巾 現貨，戴著珍珠耳環的小鼠頭巾（到貨後上架）", "【織女手工系列】戴著珍珠耳環的小鼠頭巾"],
  ["針織口水巾 現貨，柑仔白橘", "針織口水巾 - 柑仔白橘"],
  ["針織口水巾 現貨，櫻桃黃粉", "針織口水巾 - 櫻桃黃粉"],
  ["針織口水巾 現貨，櫻桃黃白", "針織口水巾 - 櫻桃黃白"],
  ["針織口水巾 現貨，蝴蝶結黃紫", "針織口水巾 - 蝴蝶結黃紫"],
  ["針織口水巾 現貨，櫻桃藍白", "針織口水巾 - 櫻桃藍白"],
  ["針織口水巾 現貨，小花黃粉", "針織口水巾 - 小花黃粉"],
  ["針織口水巾 現貨，櫻桃藍紅", "針織口水巾 - 櫻桃藍紅"],
  ["針織口水巾 現貨，小花粉藍", "針織口水巾 - 小花粉藍"],
  ["針織口水巾 現貨，蝴蝶結白藍", "針織口水巾 - 蝴蝶結白藍"],
  ["針織口水巾 現貨，草莓白粉", "針織口水巾 - 草莓白粉"],
  ["針織口水巾 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["蕾絲滾邊斗篷 現貨，棕（配米白色脖圍）", "蕾絲滾邊斗篷 - 棕"],
  ["蕾絲滾邊斗篷 現貨，紅格紋", "蕾絲滾邊斗篷 - 紅格紋"],
  ["蕾絲滾邊斗篷 現貨，紅", "蕾絲滾邊斗篷 - 紅"],
  ["蕾絲滾邊斗篷 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["蕾絲滾邊斗篷 預購，棕格紋（售完不補）", "蕾絲滾邊斗篷 - 棕格紋"],
  ["百搭打底長版上衣 現貨，棕白格", "百搭打底長版上衣 - 棕白格"],
  ["百搭打底長版上衣 現貨，黑白格", "百搭打底長版上衣 - 黑白格"],
  ["百搭打底長版上衣 現貨，綠白格", "百搭打底長版上衣 - 綠白格"],
  ["百搭打底長版上衣 現貨，紅白格", "百搭打底長版上衣 - 紅白格"],
  ["百搭打底長版上衣 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["百搭打底長版上衣 現貨，白底黑點", "百搭打底長版上衣 - 白底黑點"],
  ["百搭打底長版上衣 現貨，深藍白格（到貨後上架）", "百搭打底長版上衣 - 深藍白格"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，宮廷絳紅 - 褲裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 褲裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，琉璃冰晶 - 裙裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 裙裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，琉璃冰晶 - 褲裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 褲裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，奶霜薄荷 - 褲裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 褲裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，初陽暖金 - 褲裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 褲裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，奶霜薄荷 - 裙裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 裙裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，初陽暖金 - 裙裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 裙裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，午夜星幕 - 裙裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 裙裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，朱閣絳紗 - 裙裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 裙裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，桃之夭夭 - 裙裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 裙裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，青宮御苑 - 褲裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 褲裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，暮霧煙紫 - 褲裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 褲裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，金閣粉黛 - 裙裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 裙裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，翡翠白玉 - 裙裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 裙裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，金殿墨錦 - 裙裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 裙裝"],
  ["【泰國訂製手工系列】傳統泰服✨贈收納盒 現貨，銀月丁香 - 裙裝✨贈收納盒", "【泰國訂製手工系列】傳統泰服 - 裙裝"],
  ["休閒吊帶褲 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["休閒吊帶褲 現貨，卡其", "休閒吊帶褲 - 卡其"],
  ["胖呼呼蝴蝶翅膀 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["胖呼呼蝴蝶翅膀 現貨，胖呼呼蝴蝶翅膀 - 粉蝶", "胖呼呼蝴蝶翅膀 - 粉蝶"],
  ["胖呼呼蝴蝶翅膀 現貨，胖呼呼蝴蝶翅膀 - 藍蝶", "胖呼呼蝴蝶翅膀 - 藍蝶"],
  ["胖呼呼蝴蝶翅膀 現貨，胖呼呼蝴蝶翅膀 - 黃蝶", "胖呼呼蝴蝶翅膀 - 黃蝶"],
  ["胖呼呼蝴蝶翅膀 現貨，胖呼呼蝴蝶翅膀 - 白蝶", "胖呼呼蝴蝶翅膀 - 白蝶"],
  ["【織女手工系列】蜜桃遮陽髮帶 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["【織女手工系列】蜜桃遮陽髮帶 現貨，蜜桃遮陽髮帶", "【織女手工系列】蜜桃遮陽髮帶"],
  ["【泰國訂製手工系列】安睡條紋睡衣三件套✨贈收納盒 現貨，條紋睡衣三件套－粉橘✨贈收納盒", "【泰國訂製手工系列】安睡條紋睡衣三件套 - 橘"],
  ["【泰國訂製手工系列】安睡條紋睡衣三件套✨贈收納盒 現貨，條紋睡衣三件套－藍✨贈收納盒", "【泰國訂製手工系列】安睡條紋睡衣三件套 - 藍"],
  ["【泰國訂製手工系列】安睡條紋睡衣三件套✨贈收納盒 現貨，條紋睡衣三件套－粉✨贈收納盒", "【泰國訂製手工系列】安睡條紋睡衣三件套 - 粉"],
  ["【泰國訂製手工系列】安睡條紋睡衣三件套✨贈收納盒 現貨，條紋睡衣三件套－綠✨贈收納盒", "【泰國訂製手工系列】安睡條紋睡衣三件套 - 綠"],
  ["【泰國訂製手工系列】安睡條紋睡衣三件套✨贈收納盒 現貨，條紋睡衣三件套－黃✨贈收納盒", "【泰國訂製手工系列】安睡條紋睡衣三件套 - 黃"],
  ["亞麻圓領洋裝 現貨，粉", "亞麻圓領洋裝 - 粉"],
  ["亞麻圓領洋裝 現貨，藍", "亞麻圓領洋裝 - 藍"],
  ["亞麻圓領洋裝 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 6cm - 漸層藍粉", "眼鏡 - 6cm - 漸層藍粉"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 6cm - 透框湖綠", "眼鏡 - 6cm - 透框湖綠"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 6cm - 透框藍片", "眼鏡 - 6cm - 透框藍片"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 6cm - 透框粉橘", "眼鏡 - 6cm - 透框粉橘"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 6cm - 黑框藍片", "眼鏡 - 6cm - 黑框藍片"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 現貨，墨鏡 - 6cm - 黑框", "墨鏡 - 6cm - 黑框灰片|墨鏡 - 6cm - 黑框"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 6cm - 黑框茶片", "眼鏡 - 6cm - 黑框茶片"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 現貨，墨鏡 - 6cm - 白框", "墨鏡 - 6cm - 白框灰片"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 現貨，貓眼造型墨鏡 - 6cm - 白框黑片", "貓眼造型墨鏡 - 6cm - 白框黑片"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 現貨，護目鏡 - 6cm - 透明", "護目鏡 - 6cm - 透明"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 6cm黑框透片（請備註方框/圓框，沒寫將隨機出貨）", "眼鏡 - 6cm - 黑框透片"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 預購，眼鏡 - 6cm - 漸層粉綠", "眼鏡 - 6cm - 漸層粉綠"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 6cm - 漸層粉黃（售完不補）", "眼鏡 - 6cm - 漸層粉黃"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 預購，眼鏡 - 6cm - 粉框粉片", "眼鏡 - 6cm - 粉框粉片"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 預購，眼鏡 - 6cm - 透框茶片", "眼鏡 - 6cm - 透框茶片"],
  ["眼鏡、墨鏡6cm　顏色多，可直接看規格唷~ 現貨，眼鏡 - 6cm - 透棕框", "眼鏡 - 6cm - 透棕框"],
  ["超好用小工具（不含娃娃本體） 現貨，小毛梳 - 透明", "小毛梳 - 透明"],
  ["超好用小工具（不含娃娃本體） 現貨，收納盒（不含小毛梳）", "無帳（只記文字）"],
  ["超好用小工具（不含娃娃本體） 現貨，收納盒（含小毛梳）", "無帳（只記文字）"],
  ["飄飄紗裙 現貨，白色", "飄飄紗裙 - 白"],
  ["飄飄紗裙 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["帥氣領帶 現貨，藏青白斜紋", "2.5公分帥氣領帶 - 藏青白斜紋"],
  ["帥氣領帶 現貨，黑", "2.5公分帥氣領帶 - 黑"],
  ["帥氣領帶 現貨，藍白斜紋", "2.5公分帥氣領帶 - 藍白斜紋"],
  ["帥氣領帶 現貨，綠白斜紋", "2.5公分帥氣領帶 - 綠白斜紋"],
  ["帥氣領帶 現貨，紅白斜紋", "2.5公分帥氣領帶 - 紅白斜紋"],
  ["帥氣領帶 現貨，棕白斜紋", "2.5公分帥氣領帶 - 棕白斜紋"],
  ["帥氣領帶 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["細閃燈芯絨洋裝/斗篷 現貨，細閃燈芯絨洋裝", "細閃燈芯絨洋裝 - 紅"],
  ["細閃燈芯絨洋裝/斗篷 現貨，細閃燈芯絨斗篷", "細閃燈芯絨斗篷 - 紅"],
  ["細閃燈芯絨洋裝/斗篷 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["文青鈕扣毛衣 現貨，黑", "文青鈕扣毛衣 - 黑"],
  ["文青鈕扣毛衣 現貨，淺藍", "文青鈕扣毛衣 - 淺藍"],
  ["文青鈕扣毛衣 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["【織女手工系列】毛茸茸訂做兔耳帽（不含娃娃本體） 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["【織女手工系列】毛茸茸訂做兔耳帽（不含娃娃本體） 預購，兔耳帽訂製色（需加Line確認後再下單）", ""],
  ["【織女手工系列】毛茸茸訂做兔耳帽（不含娃娃本體） 現貨，奶白色（圖片色），到貨後上架", "【織女手工系列】毛茸茸兔耳帽 - B奶白"],
  ["【織女手工系列】小胖蜂套裝🐝✨贈收納盒 現貨，洋裝款✨贈收納盒", "【織女手工系列】小胖蜂套裝🐝 - 洋裝款"],
  ["【織女手工系列】小胖蜂套裝🐝✨贈收納盒 現貨，條紋款✨贈收納盒（到貨後上架）", "【織女手工系列】小胖蜂套裝🐝 - 繽紛細線款"],
  ["【織女手工系列】溫馴小羊頭套 現貨，溫馴小羊頭套", "【織女手工系列】溫馴小羊頭套"],
  ["【織女手工系列】溫馴小羊頭套 現貨，小羊頭套+澎澎洋裝 套裝優惠✨贈收納盒 → 溫馴小羊頭套", "【織女手工系列】溫馴小羊頭套"],
  ["【織女手工系列】溫馴小羊頭套 現貨，小羊頭套+澎澎洋裝 套裝優惠✨贈收納盒 → 澎澎洋裝 - 小羊配色", "【織女手工系列】澎澎洋裝 - 小羊配色"],
  ["【織女手工系列】溫馴小羊頭套 現貨，澎澎洋裝 - 小羊配色", "【織女手工系列】澎澎洋裝 - 小羊配色"],
  ["貴族千鳥格裙 現貨，粉", "貴族千鳥格裙 - 粉"],
  ["貴族千鳥格裙 現貨，棕", "貴族千鳥格裙 - 棕"],
  ["貴族千鳥格裙 現貨，綠", "貴族千鳥格裙 - 綠"],
  ["貴族千鳥格裙 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["貴族千鳥格裙 現貨，紅（到貨後上架）", "貴族千鳥格裙 - 紅"],
  ["馬海毛質感毛衣 現貨，粉紅", "馬海毛質感毛衣 - 粉紅"],
  ["馬海毛質感毛衣 現貨，淺藍", "馬海毛質感毛衣 - 淺藍"],
  ["馬海毛質感毛衣 現貨，緋紅", "馬海毛質感毛衣 - 緋紅"],
  ["馬海毛質感毛衣 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["馬海毛質感毛衣 現貨，奶白（到貨後上架）", "馬海毛質感毛衣 - 奶白"],
  ["馬海毛質感毛衣 現貨，深咖（到貨後上架）", "馬海毛質感毛衣 - 深咖"],
  ["馬海毛質感毛衣 現貨，霧灰（到貨後上架）", "馬海毛質感毛衣 - 霧灰"],
  ["針織開襟小外套（售完不補） 現貨，丁香紫", "針織開襟小外套 - 丁香紫"],
  ["針織開襟小外套（售完不補） 現貨，水仙黃", "針織開襟小外套 - 水仙黃"],
  ["針織開襟小外套（售完不補） 現貨，茉莉白", "針織開襟小外套 - 茉莉白"],
  ["針織開襟小外套（售完不補） 現貨，暮瑰粉", "針織開襟小外套 - 暮瑰粉"],
  ["針織開襟小外套（售完不補） 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["甜美格紋蝴蝶結洋裝（含髮飾） 現貨，黃色", "甜美格紋蝴蝶結洋裝（含髮飾） - 黃"],
  ["甜美格紋蝴蝶結洋裝（含髮飾） 現貨，紫色", "甜美格紋蝴蝶結洋裝（含髮飾） - 紫"],
  ["甜美格紋蝴蝶結洋裝（含髮飾） 現貨，綠色", "甜美格紋蝴蝶結洋裝（含髮飾） - 綠"],
  ["甜美格紋蝴蝶結洋裝（含髮飾） 現貨，黃色微瑕款（髮夾內側緞帶沒有包好）", ""],
  ["甜美格紋蝴蝶結洋裝（含髮飾） 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["甜美格紋蝴蝶結洋裝（含髮飾） 現貨，藍色", "甜美格紋蝴蝶結洋裝（含髮飾） - 藍"],
  ["甜美格紋蝴蝶結洋裝（含髮飾） 現貨，粉紅色", "甜美格紋蝴蝶結洋裝（含髮飾） - 粉紅"],
  ["點點派對裙╰（*°▽°*）╯ 現貨，點點派對裙", "點點派對裙"],
  ["點點派對裙╰（*°▽°*）╯ 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["完美版型條紋T 現貨，灰白", "完美版型條紋T - 灰白"],
  ["完美版型條紋T 現貨，綠白", "完美版型條紋T - 綠白"],
  ["完美版型條紋T 現貨，紅白", "完美版型條紋T - 紅白"],
  ["完美版型條紋T 現貨，深藍白", "完美版型條紋T - 深藍白"],
  ["完美版型條紋T 現貨，黑白", "完美版型條紋T - 黑白"],
  ["完美版型條紋T 現貨，棕白", "完美版型條紋T - 棕白"],
  ["完美版型條紋T 現貨，淺藍白", "完美版型條紋T - 淺藍白"],
  ["完美版型條紋T 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["活力素色T-shirt　售完不補 現貨，素色T-shirt - 淺綠", "活力素色T-shirt - 淺綠"],
  ["活力素色T-shirt　售完不補 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["雙層緹花蛋糕裙（超多顏色！） 現貨，深夜黑", "雙層緹花蛋糕裙 - 深夜黑"],
  ["雙層緹花蛋糕裙（超多顏色！） 現貨，暖陽黃", "雙層緹花蛋糕裙 - 暖陽黃"],
  ["雙層緹花蛋糕裙（超多顏色！） 現貨，晨霧綠", "雙層緹花蛋糕裙 - 晨霧綠"],
  ["雙層緹花蛋糕裙（超多顏色！） 現貨，初綻粉", "雙層緹花蛋糕裙 - 初綻粉"],
  ["雙層緹花蛋糕裙（超多顏色！） 現貨，奶油米", "雙層緹花蛋糕裙 - 奶油米"],
  ["雙層緹花蛋糕裙（超多顏色！） 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["雙層緹花蛋糕裙（超多顏色！） 現貨，晴空藍", "雙層緹花蛋糕裙 - 晴空藍"],
  ["野餐出遊套組🧺🧺格紋小布包/田園草帽 現貨，格紋小布包 - 紅", "迷你配件 - 格紋小布包 - 紅"],
  ["野餐出遊套組🧺🧺格紋小布包/田園草帽 現貨，格紋小布包 - 藍", "迷你配件 - 格紋小布包 - 藍"],
  ["野餐出遊套組🧺🧺格紋小布包/田園草帽 現貨，格紋小布包 - 粉", "迷你配件 - 格紋小布包 - 粉"],
  ["野餐出遊套組🧺🧺格紋小布包/田園草帽 現貨，遮陽草帽，鼠鼠尺寸", "鼠鼠遮陽草帽"],
  ["野餐出遊套組🧺🧺格紋小布包/田園草帽 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["樂不濕鼠封底款游泳圈 ＆ 夏日充氣游泳圈⛱️ 現貨，粉白條紋", "充氣游泳圈 - 粉白"],
  ["樂不濕鼠封底款游泳圈 ＆ 夏日充氣游泳圈⛱️ 現貨，樂不濕鼠封底款-草莓甜甜圈", "充氣游泳圈 - 草莓甜甜圈"],
  ["樂不濕鼠封底款游泳圈 ＆ 夏日充氣游泳圈⛱️ 現貨，樂不濕鼠封底款-白色獨角獸", "充氣游泳圈 - 白色獨角獸"],
  ["樂不濕鼠封底款游泳圈 ＆ 夏日充氣游泳圈⛱️ 現貨，樂不濕鼠封底款-兩顆櫻桃", "充氣游泳圈 - 兩顆櫻桃"],
  ["樂不濕鼠封底款游泳圈 ＆ 夏日充氣游泳圈⛱️ 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["樂不濕鼠封底款游泳圈 ＆ 夏日充氣游泳圈⛱️ 現貨，西瓜可愛雙面", "充氣游泳圈 - 西瓜"],
  ["樂不濕鼠封底款游泳圈 ＆ 夏日充氣游泳圈⛱️ 現貨，藍白條紋", "充氣游泳圈 - 藍白"],
  ["樂不濕鼠封底款游泳圈 ＆ 夏日充氣游泳圈⛱️ 現貨，樂不濕鼠封底款-粉粉火鶴", "充氣游泳圈 - 粉粉火鶴"],
  ["南瓜套裝萬聖節戰袍 現貨，南瓜套裝", "南瓜套裝萬聖節戰袍"],
  ["南瓜套裝萬聖節戰袍 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["😴好眠套組（睡衣＆懶骨頭可拆買） 現貨，懶骨頭 - 粉紅（含小枕頭）", "迷你配件 - 懶骨頭 - 粉紅"],
  ["😴好眠套組（睡衣＆懶骨頭可拆買） 現貨，天使睡衣套裝 - 粉紅（含小帽帽）", "天使睡衣套裝 - 粉紅"],
  ["😴好眠套組（睡衣＆懶骨頭可拆買） 現貨，天使睡衣套裝 - 粉藍（含小帽帽）", "天使睡衣套裝 - 粉藍"],
  ["😴好眠套組（睡衣＆懶骨頭可拆買） 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["😴好眠套組（睡衣＆懶骨頭可拆買） 現貨，懶骨頭 - 粉藍（含小枕頭）（到貨後上架）", "迷你配件 - 懶骨頭 - 粉藍"],
  ["范特西小鼠🐹酷帥抽繩帽T 現貨，范特西紅（售完不補）", "抽繩帽T - 范特西紅"],
  ["范特西小鼠🐹酷帥抽繩帽T 現貨，芥末黃（售完不補）", "抽繩帽T - 芥末黃"],
  ["范特西小鼠🐹酷帥抽繩帽T 現貨，街頭灰（售完不補）", "抽繩帽T - 街頭灰"],
  ["范特西小鼠🐹酷帥抽繩帽T 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["魔術大空間帆布斜背包 現貨，粉", "魔術大空間帆布斜背包 - 粉紅"],
  ["魔術大空間帆布斜背包 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["魔術大空間帆布斜背包 現貨，藍", "魔術大空間帆布斜背包 - 淺藍"],
  ["魔術大空間帆布斜背包 現貨，黃", "魔術大空間帆布斜背包 - 米黃"],
  ["迷你配件 - 有聲相機❗請看商品說明 相機顏色-現貨，黑,蠟繩顏色-黑色蠟繩", "迷你配件 - 有聲相機 - 黑", "蠟繩顏色請看賣貨便款式"],
  ["迷你配件 - 有聲相機❗請看商品說明 相機顏色-現貨，黑,蠟繩顏色-淺棕蠟繩", "迷你配件 - 有聲相機 - 黑", "蠟繩顏色請看賣貨便款式"],
  ["迷你配件 - 有聲相機❗請看商品說明 相機顏色-現貨，黑,蠟繩顏色-深咖蠟繩", "迷你配件 - 有聲相機 - 黑", "蠟繩顏色請看賣貨便款式"],
  ["迷你配件 - 有聲相機❗請看商品說明 相機顏色-現貨，黑,蠟繩顏色-隨機出貨", "迷你配件 - 有聲相機 - 黑", "蠟繩顏色請看賣貨便款式"],
  ["迷你配件 - 有聲相機❗請看商品說明 相機顏色-現貨，棕,蠟繩顏色-黑色蠟繩", "迷你配件 - 萊卡有聲相機 - 棕", "蠟繩顏色請看賣貨便款式"],
  ["迷你配件 - 有聲相機❗請看商品說明 相機顏色-現貨，棕,蠟繩顏色-淺棕蠟繩", "迷你配件 - 萊卡有聲相機 - 棕", "蠟繩顏色請看賣貨便款式"],
  ["迷你配件 - 有聲相機❗請看商品說明 相機顏色-現貨，棕,蠟繩顏色-深咖蠟繩", "迷你配件 - 萊卡有聲相機 - 棕", "蠟繩顏色請看賣貨便款式"],
  ["迷你配件 - 有聲相機❗請看商品說明 相機顏色-現貨，棕,蠟繩顏色-隨機出貨", "迷你配件 - 萊卡有聲相機 - 棕", "蠟繩顏色請看賣貨便款式"],
  ["小香風洋裝（不含娃娃本體） 現貨，小香風洋裝 - 短版棕", "小香風洋裝 - 短版棕"],
  ["小香風洋裝（不含娃娃本體） 現貨，小香風洋裝 - 短版綠", "小香風洋裝 - 短版綠"],
  ["小香風洋裝（不含娃娃本體） 現貨，小香風洋裝 - 長版藍", "小香風洋裝 - 長版藍"],
  ["小香風洋裝（不含娃娃本體） 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["小香風洋裝（不含娃娃本體） 現貨，小香風洋裝 - 長版紫（到貨後上架）", "小香風洋裝 - 長版紫"],
  ["斜背牛角包 現貨，黑", "迷你配件 - 斜背牛角包 - 黑"],
  ["斜背牛角包 現貨，白", "迷你配件 - 斜背牛角包 - 白"],
  ["斜背牛角包 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["斜背牛角包 現貨，深棕（到貨後上架）", "迷你配件 - 斜背牛角包 - 深棕"],
  ["工作圍兜兜 現貨，米色", "工作圍兜兜 - 米"],
  ["工作圍兜兜 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["飲料提袋 現貨，肩背珍珠白", "飲料提袋 - 肩背珍珠白"],
  ["飲料提袋 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["迷你配件 - 飲料、糖果系列 現貨，【韓國直送】鋁罐飲料", "【韓國直送】迷你配件 - 鋁罐飲料", "口味請看訂單備註"],
  ["迷你配件 - 飲料、糖果系列 現貨，【韓國直送】鋁罐百事", "【韓國直送】迷你配件 - 鋁罐百事"],
  ["迷你配件 - 飲料、糖果系列 現貨，【韓國直送】 鋁罐雪碧", "【韓國直送】迷你配件 - 鋁罐雪碧"],
  ["迷你配件 - 飲料、糖果系列 現貨，棒棒糖 - 橘紅白", "迷你配件 - 棒棒糖 - 橘紅白"],
  ["迷你配件 - 飲料、糖果系列 現貨，棒棒糖 - 橘黃白", "迷你配件 - 棒棒糖 - 橘黃白"],
  ["迷你配件 - 飲料、糖果系列 現貨，鼠鼠棒棒糖 - 可樂棕（售完不補）", "迷你配件 - 鼠鼠棒棒糖 - 可樂棕"],
  ["迷你配件 - 飲料、糖果系列 現貨，鼠鼠棒棒糖 - 鳳梨黃（售完不補）", "迷你配件 - 鼠鼠棒棒糖 - 鳳梨黃"],
  ["迷你配件 - 飲料、糖果系列 現貨，招財金元寶（含黃色蠟繩）", "迷你配件 - 招財金元寶"],
  ["迷你配件 - 飲料、糖果系列 現貨，加購蠟繩，需和官方Line確認顏色", "加購蠟繩"],
  ["迷你配件 - 飲料、糖果系列 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["田園碎花裙（不含娃娃本體） 現貨，栗子咖啡", "田園碎花裙 - 栗子咖啡"],
  ["田園碎花裙（不含娃娃本體） 現貨，松露灰棕", "田園碎花裙 - 松露灰棕"],
  ["田園碎花裙（不含娃娃本體） 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["公主紗肩帶小香風洋裝 現貨，公主紗肩帶小香風洋裝 - 白", "公主紗肩帶小香風洋裝 - 白"],
  ["公主紗肩帶小香風洋裝 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["公主紗肩帶小香風洋裝 現貨，公主紗肩帶小香風洋裝 - 黑", "公主紗肩帶小香風洋裝 - 黑"],
  ["迷你配件 - 珍珠奶茶🧋/水壺💧 現貨，珍珠奶茶", "迷你配件 - 珍珠奶茶 - 白"],
  ["迷你配件 - 珍珠奶茶🧋/水壺💧 現貨，水壺 - 白", "迷你配件 - 水壺 - 白"],
  ["迷你配件 - 珍珠奶茶🧋/水壺💧 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["迷你配件 - 珍珠奶茶🧋/水壺💧 現貨，水壺 - 藍", "迷你配件 - 水壺 - 藍"],
  ["迷你配件 - 爆米花🍿 現貨，爆米花 - 藍💙", "迷你配件 - 爆米花 - 藍"],
  ["迷你配件 - 爆米花🍿 現貨，爆米花 - 咖🤎", "迷你配件 - 爆米花 - 咖"],
  ["迷你配件 - 爆米花🍿 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["蕾絲蝴蝶結洋裝 現貨，蕾絲蝴蝶結洋裝 - 灰", "蕾絲蝴蝶結洋裝 - 灰"],
  ["蕾絲蝴蝶結洋裝 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["流蘇牛仔洋裝/野餐藤編提籃 現貨，流蘇牛仔洋裝 - 短版", "流蘇牛仔洋裝 - 短版"],
  ["流蘇牛仔洋裝/野餐藤編提籃 現貨，野餐藤編提籃", "野餐藤編提籃"],
  ["流蘇牛仔洋裝/野餐藤編提籃 現貨，蝴蝶結+別針（需自行黏，請備註款式A~I）", "加購蝴蝶結", "款式 A~I 請看訂單備註"],
  ["流蘇牛仔洋裝/野餐藤編提籃 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["流蘇牛仔洋裝/野餐藤編提籃 現貨，長版（目前斷貨中）", "流蘇牛仔洋裝 - 長版"],
  ["暖暖針織毛衣 現貨，條紋藍底黃條", "暖暖針織毛衣 - 條紋藍底黃條"],
  ["暖暖針織毛衣 現貨，細條紋藍白", "暖暖針織毛衣 - 細條紋藍白"],
  ["暖暖針織毛衣 現貨，麻花棕", "暖暖針織毛衣 - 麻花棕"],
  ["暖暖針織毛衣 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["暖暖針織毛衣 現貨，麻花酒紅", "暖暖針織毛衣 - 麻花酒紅"],
  ["迷你行李箱🧳白色請看注意事項 現貨，透明白拉桿", "迷你配件 - 行李箱 - 透白"],
  ["迷你行李箱🧳白色請看注意事項 現貨，透明黑拉桿", "迷你配件 - 行李箱 - 透黑"],
  ["迷你行李箱🧳白色請看注意事項 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["軟Q毛毛圍脖 現貨，軟Q毛毛圍脖 - 米白色", "軟Q毛毛圍脖 - 米白色"],
  ["軟Q毛毛圍脖 現貨，軟Q毛毛圍脖 - 栗棕色", "軟Q毛毛圍脖 - 栗棕色"],
  ["軟Q毛毛圍脖 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["超軟Q造型頭套（此頭套尺寸不適合鼠鼠） 現貨，咕咕雞（售完不補）", "軟Q頭套 - 咕咕雞"],
  ["超軟Q造型頭套（此頭套尺寸不適合鼠鼠） 現貨，蘋果（含斜背蘋果裝飾）（售完不補）", "軟Q頭套 - 蘋果"],
  ["超軟Q造型頭套（此頭套尺寸不適合鼠鼠） 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["毛絨絨斗篷披肩（不含娃娃本體）（小鼠脖圍粗一點點穿不太上去呦） 現貨，毛絨絨斗篷披肩 - 莓果紅", "毛絨絨斗篷披肩 - 莓果紅"],
  ["毛絨絨斗篷披肩（不含娃娃本體）（小鼠脖圍粗一點點穿不太上去呦） 現貨，毛絨絨斗篷披肩 - 森林綠", "毛絨絨斗篷披肩 - 森林綠"],
  ["毛絨絨斗篷披肩（不含娃娃本體）（小鼠脖圍粗一點點穿不太上去呦） 現貨，毛絨絨斗篷披肩 - 栗子棕", "毛絨絨斗篷披肩 - 栗子棕"],
  ["毛絨絨斗篷披肩（不含娃娃本體）（小鼠脖圍粗一點點穿不太上去呦） 現貨，小毛梳加購", "小毛梳 - 透明"],
  ["【手工訂製系列】祇園小鼠和服✨贈收納盒 花見春櫻 - 女款✨贈收納盒", "【手工訂製系列】祇園小鼠和服 - 花見春櫻 - 女款"],
  ["【手工訂製系列】祇園小鼠和服✨贈收納盒 江戶青嵐  - 女款✨贈收納盒", "【手工訂製系列】祇園小鼠和服 - 江戶青嵐  - 女款"],
  ["【手工訂製系列】祇園小鼠和服✨贈收納盒 京紅流金 - 女款✨贈收納盒", "【手工訂製系列】祇園小鼠和服 - 京紅流金 - 女款"],
  ["【手工訂製系列】祇園小鼠和服✨贈收納盒 夜月金鶴 - 男款✨贈收納盒", "【手工訂製系列】祇園小鼠和服 - 夜月金鶴 - 男款"],
  ["【織女手工系列】綁繃帶的梵谷小鼠✨贈收納盒 現貨，綁繃帶的梵谷小鼠✨贈收納盒（到貨後上架）", "【織女手工系列】綁繃帶的梵谷小鼠"],
  ["【僅限10套，泰國訂製手工系列】精靈套裝 - 聖誕限定✨贈收納盒 現貨，精靈洋裝 - 聖誕限定✨贈收納盒", "【泰國訂製手工系列】精靈洋裝 - 聖誕限定"],
  ["【僅限10套，泰國訂製手工系列】精靈套裝 - 聖誕限定✨贈收納盒 現貨，精靈褲裝 - 聖誕限定✨贈收納盒", "【泰國訂製手工系列】精靈褲裝 - 聖誕限定"],
  // 2026-12-29 賣場改名與新增
  ["【織女手工系列】冬季限定配色洋裝🎄✨贈收納盒 現貨，勃根地紅✨贈收納盒", "【織女手工系列】冬季限定配色洋裝 - 勃根地紅|【織女手工系列】聖誕配色洋裝 - 勃根地紅"],
  ["【織女手工系列】冬季限定配色洋裝🎄✨贈收納盒 現貨，聖誕樹綠✨贈收納盒", "【織女手工系列】冬季限定配色洋裝 - 聖誕樹綠|【織女手工系列】聖誕配色洋裝 - 聖誕樹綠"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購預購2月底前，清宮服 惠嬪我就不能醉一回嗎", "【手工訂製系列】清宮小鼠服 - 惠嬪我就不能醉一回嗎"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購預購2月底前，清宮服 莞貴人縹色玉纖纖", "【手工訂製系列】清宮小鼠服 - 莞貴人縹色玉纖纖"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購預購2月底前，清宮服 莞嬪嬛嬛最得朕心", "【手工訂製系列】清宮小鼠服 - 莞嬪嬛嬛最得朕心"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購預購2月底前，清宮服 華妃那就賞夏常在一丈紅吧", "【手工訂製系列】清宮小鼠服 - 華妃那就賞夏常在一丈紅吧"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購預購2月底前，清宮服 瑛貴人三阿哥退下", "【手工訂製系列】清宮小鼠服 - 瑛貴人三阿哥退下"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購預購2月底前，清宮服 浣碧又著粉鞋未免俗氣", "【手工訂製系列】清宮小鼠服 - 浣碧又著粉鞋未免俗氣"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購預購2月底前，清宮服 熹貴妃讓我覺得5B2C", "【手工訂製系列】清宮小鼠服 - 熹貴妃讓我覺得5B2C"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購預購2月底前，清宮服 皇貴妃/皇上配色", "【手工訂製系列】清宮小鼠服 - 皇貴妃/皇上配色"],
  ["【手工訂製系列】清宮小鼠服✨贈收納盒 預購預購2月底前，清宮服 刀鋒寶貝是我生性就不愛笑", "【手工訂製系列】清宮小鼠服 - 刀鋒寶貝是我生性就不愛笑"],
  ["【織女手工系列】三角頭巾 現貨，三角頭巾 - 酒紅", "【織女手工系列】三角頭巾 - 酒紅"]
];

/** 賣貨便一項要拆成多列的套裝：[賣貨便品名＋款式, [[品名, 單價], ...]]（主理人 2026-12-28 指定） */
var PL_ORDER_BUNDLES = [
  ["【織女手工系列】溫馴小羊頭套 現貨，小羊頭套+澎澎洋裝 套裝優惠✨贈收納盒", [["溫馴小羊頭套", 180], ["澎澎洋裝 - 小羊配色", 270]]]
];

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
