/* 심방노트 채우기 (북마클릿)
   whoisworks 주간사역보고서 작성 화면에서 눌러 심방노트 내용을 표에 채운다.
   - 이미 내용이 있는 칸은 건드리지 않는다.
   - 저장·결재 버튼은 누르지 않는다. 확인과 제출은 사람이 한다.
   - 이 파일에는 // 주석을 쓰지 않는다 (북마클릿 한 줄로 바뀌어도 깨지지 않게). */
(function () {
  var PREFIX = 'SIMBANG:';
  var DAY_NAMES = ['주일', '월', '화', '수', '목', '금', '토'];

  function norm(t) { return String(t || '').replace(/[\s\u200b\ufeff]+/g, ''); }

  function allDocs() {
    var out = [document];
    (function walk(d) {
      var frames = d.querySelectorAll('iframe, frame');
      for (var i = 0; i < frames.length; i++) {
        try {
          var cd = frames[i].contentDocument;
          if (cd && out.indexOf(cd) < 0) { out.push(cd); walk(cd); }
        } catch (e) { /* 다른 도메인 iframe은 건너뜀 */ }
      }
    })(document);
    return out;
  }

  function cellsOf(tr) {
    var out = [];
    for (var i = 0; i < tr.children.length; i++) {
      var c = tr.children[i];
      if (c.tagName === 'TD' || c.tagName === 'TH') out.push(c);
    }
    return out;
  }
  function fieldIn(td) { return td.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea'); }
  function cellText(td) {
    var f = fieldIn(td);
    if (f) return f.value || '';
    return td.innerText != null ? td.innerText : td.textContent;
  }
  function isEmpty(td) { return !norm(cellText(td)); }

  function editableRoot(node) {
    var doc = node.ownerDocument;
    if (doc.designMode === 'on') return doc.body;
    var n = node;
    while (n && n.nodeType === 1) {
      if (n.getAttribute('contenteditable') === 'true' || n.getAttribute('contenteditable') === '') {
        var up = n.parentElement;
        while (up && up.isContentEditable) { n = up; up = up.parentElement; }
        return n;
      }
      n = n.parentElement;
    }
    return node.isContentEditable ? node : null;
  }

  function setCell(td, text) {
    var doc = td.ownerDocument, win = doc.defaultView;
    var f = fieldIn(td);
    if (f) {
      var proto = f.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
      var setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      f.focus();
      setter.call(f, f.tagName === 'TEXTAREA' ? text : text.replace(/\n/g, ', '));
      f.dispatchEvent(new win.Event('input', { bubbles: true }));
      f.dispatchEvent(new win.Event('change', { bubbles: true }));
      f.blur();
      return true;
    }
    var root = editableRoot(td);
    if (!root) return false;
    if (doc.designMode === 'on') { try { win.focus(); } catch (e) {} }
    root.focus();
    var target = td;
    var inner = td.querySelector('p, div');
    if (inner && td.children.length === 1) target = inner;
    var sel = win.getSelection(), range = doc.createRange();
    range.selectNodeContents(target);
    sel.removeAllRanges(); sel.addRange(range);
    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      if (i > 0) {
        var ok = false;
        try { ok = doc.execCommand('insertLineBreak'); } catch (e) {}
        if (!ok) doc.execCommand('insertHTML', false, '<br>');
      }
      if (lines[i]) doc.execCommand('insertText', false, lines[i]);
    }
    return norm(cellText(td)) !== '';
  }

  function findRows(predicate) {
    var docs = allDocs();
    for (var d = 0; d < docs.length; d++) {
      var trs = docs[d].querySelectorAll('tr');
      for (var i = 0; i < trs.length; i++) {
        if (predicate(cellsOf(trs[i]).map(function (c) { return norm(c.textContent); }))) return trs[i];
      }
    }
    return null;
  }
  function rowsAfter(headerTr) {
    var table = headerTr.closest('table');
    var rows = Array.prototype.slice.call(table.rows);
    return rows.slice(rows.indexOf(headerTr) + 1);
  }

  function fillDetail(rowsData, res) {
    var head = findRows(function (t) { return t.length === 3 && t[0] === '날짜' && t[1] === '이름' && t[2] === '세부내역'; });
    if (!head) { res.notes.push('심방세부내역 표를 찾지 못했습니다.'); return; }
    var rows = rowsAfter(head).filter(function (tr) { return cellsOf(tr).length === 3; });
    var free = rows.filter(function (tr) { return cellsOf(tr).every(isEmpty); }).length;
    var last = rows[rows.length - 1];
    while (last && free < rowsData.length) {
      var cl = last.cloneNode(true);
      cellsOf(cl).forEach(function (c) { var f = fieldIn(c); if (f) f.value = ''; else c.innerHTML = '<br>'; });
      last.parentNode.insertBefore(cl, last.nextSibling);
      last = cl; rows.push(cl); free++; res.added++;
    }
    var queue = rowsData.slice();
    rows.forEach(function (tr) {
      if (!queue.length) return;
      var cells = cellsOf(tr);
      if (!cells.every(isEmpty)) return;
      var data = queue.shift();
      var ok = true;
      for (var k = 0; k < 3; k++) ok = setCell(cells[k], data[k] || '') && ok;
      if (ok) res.detail++; else res.failed++;
    });
    if (queue.length) res.notes.push('세부내역 빈 줄이 부족해 ' + queue.length + '명은 넣지 못했습니다: ' + queue.map(function (q) { return q[1]; }).join(', '));
  }

  function fillWeek(week, res) {
    var head = findRows(function (t) { return t.indexOf('요일') >= 0; });
    if (!head) { res.notes.push('요일별 표를 찾지 못했습니다.'); return; }
    rowsAfter(head).forEach(function (tr) {
      var cells = cellsOf(tr);
      if (!cells.length) return;
      var day = norm(cells[0].textContent);
      if (DAY_NAMES.indexOf(day) < 0 || !week[day]) return;
      var targets = cells.slice(1);
      if (targets.length !== 5) { res.notes.push(day + '요일 줄의 칸 수가 달라 건너뛰었습니다.'); return; }
      week[day].forEach(function (val, k) {
        if (!val) return;
        if (!isEmpty(targets[k])) { res.kept++; return; }
        if (setCell(targets[k], val)) res.week++; else res.failed++;
      });
    });
  }

  function fillPeriod(period, res) {
    if (!period) return;
    var docs = allDocs();
    for (var d = 0; d < docs.length; d++) {
      var cells = docs[d].querySelectorAll('td, th');
      for (var i = 0; i < cells.length; i++) {
        if (norm(cells[i].textContent) !== '주간사역보고주간') continue;
        var next = cells[i].nextElementSibling;
        if (!next) return;
        if (!isEmpty(next)) { res.kept++; return; }
        if (setCell(next, period)) res.period = true; else res.failed++;
        return;
      }
    }
  }

  function fillTitle(title, res) {
    if (!title) return;
    var docs = allDocs();
    for (var d = 0; d < docs.length; d++) {
      var f = docs[d].querySelector('input[name=title]');
      if (!f) continue;
      if (norm(f.value)) { res.kept++; return; }
      var win = docs[d].defaultView;
      Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set.call(f, title);
      f.dispatchEvent(new win.Event('input', { bubbles: true }));
      f.dispatchEvent(new win.Event('change', { bubbles: true }));
      res.title = true;
      return;
    }
  }

  function parse(t) {
    t = String(t || '');
    var i = t.indexOf(PREFIX);
    if (i < 0) return null;
    try { return JSON.parse(t.slice(i + PREFIX.length).trim()); } catch (e) { return null; }
  }

  function run(p) {
    var n = (p.detail || []).length;
    if (!confirm('심방노트 ' + (p.period || '') + '\n세부내역 ' + n + '명과 요일별 표를 채울까요?\n이미 내용이 있는 칸은 건드리지 않습니다.')) return;
    var res = { detail: 0, week: 0, period: false, title: false, added: 0, kept: 0, failed: 0, notes: [] };
    fillTitle(p.title, res);
    fillPeriod(p.period, res);
    if (p.week) fillWeek(p.week, res);
    if (p.detail) fillDetail(p.detail, res);
    var msg = '채운 내용\n- 세부내역 ' + res.detail + '줄\n- 요일별 표 ' + res.week + '칸' + (res.period ? '\n- 보고주간' : '') + (res.title ? '\n- 제목' : '');
    if (res.added) msg += '\n- 세부내역 줄 ' + res.added + '개 추가';
    if (res.kept) msg += '\n\n이미 내용이 있어 그대로 둔 칸: ' + res.kept;
    if (res.failed) msg += '\n입력하지 못한 칸: ' + res.failed + ' (직접 입력해 주세요)';
    if (res.notes.length) msg += '\n\n' + res.notes.join('\n');
    msg += '\n\n내용을 확인한 뒤 저장·결재는 직접 해 주세요.';
    alert(msg);
  }

  function ask() {
    var t = prompt('심방노트에서 복사한 자동 채우기 코드를 여기에 붙여넣으세요 (Ctrl+V)');
    if (t === null) return;
    var p = parse(t);
    if (!p) { alert('심방노트 코드가 아닙니다.\n앱의 정리 › 주간사역보고서에서 [자동 채우기용 복사]를 다시 눌러 주세요.'); return; }
    run(p);
  }

  if (navigator.clipboard && navigator.clipboard.readText) {
    navigator.clipboard.readText().then(function (t) { var p = parse(t); if (p) run(p); else ask(); }, ask);
  } else ask();
})();
