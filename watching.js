/* 교적 채우기 (북마클릿)
   WATCHING 심방 등록 화면에서 눌러 심방노트의 심방 한 건을 채운다.
   - 심방일, 심방 구분, 심방내용을 채우고 대상자 검색 창을 연다. 대상자는 사람이 고른다(동명이인).
   - 이미 적힌 대상자·심방내용은 건드리지 않는다.
   - 다음·저장 버튼은 누르지 않는다. 확인과 저장은 사람이 한다.
   - 이 파일에는 // 주석을 쓰지 않는다 (북마클릿 한 줄로 바뀌어도 깨지지 않게). */
(function () {
  var PREFIX = 'WATCHING:';

  function norm(t) { return String(t || '').replace(/[\s\u200b\ufeff]+/g, ''); }

  function box(label) {
    var all = document.querySelectorAll('.each-form');
    for (var i = 0; i < all.length; i++) {
      var l = all[i].querySelector('label');
      if (l && norm(l.textContent) === norm(label)) return all[i];
    }
    return null;
  }

  function setValue(el, text) {
    var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function parse(t) {
    t = String(t || '');
    var i = t.indexOf(PREFIX);
    if (i < 0) return null;
    try { return JSON.parse(t.slice(i + PREFIX.length).trim()); } catch (e) { return null; }
  }

  function run(p) {
    var bName = box('대상자'), bDate = box('심방일'), bKind = box('심방 구분'), bText = box('심방내용');
    if (!bName || !bDate || !bKind || !bText || location.hash.indexOf('visit') < 0) {
      alert('WATCHING 심방 등록 화면이 아닙니다.\n왼쪽 메뉴 심방 › 심방 등록을 연 뒤 다시 눌러 주세요.');
      return;
    }
    if (!confirm('교적 채우기\n대상자: ' + p.name + '\n심방일: ' + p.date + '\n심방 구분: ' + (p.kind || '(직접 선택)') + '\n\n이대로 채울까요? 저장은 하지 않습니다.')) return;

    var done = [], todo = [];
    var nameIn = bName.querySelector('input');
    var nameEmpty = !norm(nameIn.value);
    if (nameEmpty) setValue(nameIn, p.name);
    else todo.push('대상자 칸에 이미 "' + nameIn.value + '"이(가) 있어 그대로 두었습니다. 맞는지 확인해 주세요.');

    if (/^\d{4}-\d{2}-\d{2}$/.test(p.date || '')) {
      var dIn = bDate.querySelector('input');
      setValue(dIn, p.date);
      dIn.dispatchEvent(new Event('blur', { bubbles: true }));
      if (dIn.value === p.date) done.push('심방일 ' + p.date); else todo.push('심방일을 ' + p.date + '로 직접 바꿔 주세요.');
    } else todo.push('심방일을 직접 넣어 주세요.');

    if (p.kind) {
      var a = bKind.querySelector('li a[data-title="' + p.kind + '"]');
      if (a) a.click();
      else todo.push('심방 구분 목록에 "' + p.kind + '"이(가) 없습니다. 직접 골라 주세요.');
    } else todo.push('심방 구분을 직접 골라 주세요 (기타심방).');

    var ta = bText.querySelector('textarea');
    if (!norm(ta.value)) { setValue(ta, p.content || ''); done.push('심방내용'); }
    else todo.push('심방내용 칸에 이미 글이 있어 그대로 두었습니다.');

    setTimeout(function () { report(p, bName, bKind, nameEmpty, done, todo); }, 500);
  }

  function report(p, bName, bKind, nameEmpty, done, todo) {
    if (p.kind && bKind.querySelector('li a[data-title="' + p.kind + '"]')) {
      var shown = norm((bKind.querySelector('button') || {}).textContent);
      if (shown === norm(p.kind)) done.splice(1, 0, '심방 구분 ' + p.kind);
      else todo.push('심방 구분을 "' + p.kind + '"(으)로 골라 주세요.');
    }
    var msg = '채운 내용\n- ' + (done.length ? done.join('\n- ') : '없음');
    if (nameEmpty) todo.unshift('이 창을 닫으면 대상자 검색 창이 열립니다. "' + p.name + '" 중 맞는 분을 골라 주세요.');
    if (todo.length) msg += '\n\n해 주실 일\n- ' + todo.join('\n- ');
    msg += '\n\n확인한 뒤 다음·저장은 직접 눌러 주세요.';
    alert(msg);

    if (nameEmpty) {
      var s = bName.querySelector('.search-addon');
      if (s) s.click();
    }
  }

  function ask() {
    var t = prompt('심방노트 교적 입력에서 [채우기용 복사]한 코드를 여기에 붙여넣으세요');
    if (t === null) return;
    var p = parse(t);
    if (!p || !p.name) { alert('심방노트 교적 코드가 아닙니다.\n심방노트 › 정리 › 교적 입력에서 [채우기용 복사]를 다시 눌러 주세요.'); return; }
    run(p);
  }

  if (navigator.clipboard && navigator.clipboard.readText) {
    navigator.clipboard.readText().then(function (t) { var p = parse(t); if (p && p.name) run(p); else ask(); }, ask);
  } else ask();
})();
