/**
 * 試算表結構檢查（只讀，不會寫入或修改任何內容）
 * 用途：製作「賣貨便訂單自動入帳」前，確認欄位、公式、下拉選單、底色與空白列的位置。
 * 結果不含訂購人、金額、成本等儲存格內容，只有欄位名稱、公式、選單選項、顏色與列號。
 *
 * 用法：試算表 → 擴充功能 → Apps Script → 新增指令碼檔案，貼上後執行 plOrderInspect。
 * 注意：不可加 OnlyCurrentDoc 註記，會影響同專案的熱銷排行程式。
 */
function plOrderInspect() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('請從試算表的「擴充功能 → Apps Script」打開後再執行。');
  var out = ['=== 檢查結果開始 ==='];

  ss.getSheets().forEach(function (s) {
    out.push('分頁「' + s.getName() + '」 列' + s.getLastRow() + '/' + s.getMaxRows() +
      ' 欄' + s.getLastColumn() + (s.isSheetHidden() ? ' 隱藏' : '') + (s.getFilter() ? ' 有篩選' : ''));
  });
  ['銷售紀錄', '庫存'].forEach(function (name) {
    var s = ss.getSheetByName(name);
    out.push('', '##### ' + name + ' #####');
    if (!s) { out.push('找不到這個分頁'); return; }
    plOrderInspectSheet_(s, out);
  });

  out.push('=== 檢查結果結束 ===');
  // 分段輸出，避免單筆紀錄太長被截斷
  for (var i = 0; i < out.length; i += 25) Logger.log(out.slice(i, i + 25).join('\n'));
}

function plOrderInspectSheet_(s, out) {
  var lastRow = s.getLastRow(), lastCol = s.getLastColumn();
  if (!lastRow) { out.push('空白分頁'); return; }
  var values = s.getRange(1, 1, lastRow, lastCol).getDisplayValues();

  var h = -1;
  for (var r = 0; r < Math.min(10, lastRow) && h < 0; r++) {
    if (values[r].some(function (v) { return v.trim() === 'ID'; })) h = r;
  }
  if (h < 0) { out.push('前 10 列找不到「ID」標題'); return; }
  var header = values[h].map(function (v) { return v.trim(); });
  out.push('標題在第 ' + (h + 1) + ' 列，凍結 ' + s.getFrozenRows() + ' 列');

  // 標題列以上（含）的公式可能是整欄公式
  s.getRange(1, 1, h + 1, lastCol).getFormulas().forEach(function (row, i) {
    row.forEach(function (f, c) { if (f) out.push('上方公式 第' + (i + 1) + '列 ' + plOrderCol_(c) + '：' + f); });
  });

  var idCol = header.indexOf('ID');
  var noCol = header.indexOf('訂單編號');
  var samples = [];
  if (noCol >= 0) {
    var last = -1, max = {};
    for (r = h + 1; r < lastRow; r++) {
      var m = values[r][noCol].trim().match(/^PL(\d\d-\d\d)(\d{3,})$/);
      if (!m) continue;
      last = r;
      max[m[1]] = Math.max(max[m[1]] || 0, Number(m[2]));
    }
    out.push('最後一筆 PL 訂單在第 ' + (last + 1) + ' 列；各月最大號 ' + JSON.stringify(max));
    if (last >= 0) {
      var free = 0;
      for (r = last + 1; r < lastRow; r++) {
        var used = [idCol, noCol, noCol + 1].some(function (c) {
          var v = values[r][c].trim();
          return v && v !== '-';
        });
        if (used) break;
        free++;
      }
      out.push('緊接在後的空白列：' + free + ' 列');
      samples = [last];
      if (free > 0) samples.push(last + 1);
    }
  } else {
    samples = [h + 1, lastRow - 1].filter(function (x) { return x > h && x < lastRow; });
  }

  samples.forEach(function (row) {
    var rng = s.getRange(row + 1, 1, 1, lastCol);
    var f = rng.getFormulas()[0], v = rng.getDataValidations()[0], b = rng.getBackgrounds()[0];
    out.push('--- 抽查第 ' + (row + 1) + ' 列 ---');
    header.forEach(function (name, c) {
      var line = plOrderCol_(c) + '「' + name + '」' + (f[c] ? '公式 ' + f[c] : (values[row][c] === '' ? '空白' : '手填')) + ' 底色' + b[c];
      if (v[c]) line += ' 選單' + plOrderRule_(v[c]);
      out.push(line);
    });
  });

  // 品名欄（ID 右邊）用過的底色與出現次數，用來對準橘、黃、紅、藍的實際色碼
  if (idCol >= 0 && idCol + 1 < lastCol && lastRow > h + 1) {
    var tally = {};
    s.getRange(h + 2, idCol + 2, lastRow - h - 1, 1).getBackgrounds().forEach(function (x, i) {
      var t = tally[x[0]] = tally[x[0]] || { n: 0, rows: [] };
      t.n++;
      t.rows.push(h + 2 + i);
    });
    Object.keys(tally).forEach(function (k) {
      out.push('品名底色 ' + k + ' × ' + tally[k].n + '，最後出現在第 ' + tally[k].rows.slice(-3).join('、') + ' 列');
    });
  }

  s.getConditionalFormatRules().slice(0, 40).forEach(function (rule) {
    var ranges = rule.getRanges().map(function (x) { return x.getA1Notation(); }).join(',');
    var bc = rule.getBooleanCondition();
    out.push('自動變色 ' + ranges + ' ' + (bc ? bc.getCriteriaType() + ' ' + JSON.stringify(bc.getCriteriaValues()) : '色階'));
  });
  var prot = s.getProtections(SpreadsheetApp.ProtectionType.RANGE).length +
    s.getProtections(SpreadsheetApp.ProtectionType.SHEET).length;
  out.push('保護範圍 ' + prot + ' 個');
}

function plOrderRule_(rule) {
  var vals = rule.getCriteriaValues().map(function (x) {
    if (x && typeof x.getA1Notation === 'function') return x.getSheet().getName() + '!' + x.getA1Notation();
    return Array.isArray(x) ? x.slice(0, 12).join('/') : String(x);
  });
  return '(' + rule.getCriteriaType() + ' ' + vals.join(' ') + ')';
}

function plOrderCol_(c) {
  var s = '';
  for (c = c + 1; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s;
  return s;
}
