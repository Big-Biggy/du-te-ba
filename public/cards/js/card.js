/* DU-TE BĂ! – randare cartonașe (fără dependențe).
   DTB.renderCard(card, {picked})  -> element .dtb-card   (card = {culoare, tip, mod, text, serie, nr, tema?})
   DTB.renderBack('ALB'|'NEGRU')   -> element .dtb-card cu spatele
   DTB.fit(root)                   -> potrivește textul în panouri (apelat automat după randare / fonturi) */
(function (global) {
  'use strict';
  var BASE = (document.currentScript && document.currentScript.src)
    ? document.currentScript.src.replace(/js\/card\.js.*$/, '') : '';
  var ICON = function (k) { return BASE + 'assets/icon-' + k + '.png'; };

  var MODES = {
    'MIMEAZĂ':    { icon: 'mimeaza',    color: '#e8261f', sub: 'Arată prin gesturi' },
    'EXPLICĂ':    { icon: 'explica',    color: '#f27a00', sub: 'Descrie fără cuvântul interzis' },
    'DESENEAZĂ':  { icon: 'deseneaza',  color: '#1f6bff', sub: 'Desenează indiciul' },
    'FREDONEAZĂ': { icon: 'fredoneaza', color: '#9b30ff', sub: 'Fredonează melodia, fără cuvinte!' }
  };
  var ORDER_B = ['MIMEAZĂ', 'DESENEAZĂ', 'EXPLICĂ'];

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.textContent = html;
    return e;
  }
  function brush(cls) { var w = el('div', 'dtb-brushwrap ' + (cls || '')); w.appendChild(el('div', 'dtb-brush')); return w; }
  function iconTile(modeKey) {
    var t = el('div', 'dtb-icon-tile'); var i = document.createElement('img');
    i.src = ICON(MODES[modeKey].icon); i.alt = modeKey; i.draggable = false; t.appendChild(i); return t;
  }
  function frame(card, extraCls) {
    var cls = (card.culoare || 'ALB').toUpperCase() === 'NEGRU' ? 'negru' : 'alb';
    var root = el('div', 'dtb-card ' + cls);
    var face = el('div', 'dtb-face ' + (extraCls || ''));
    face.appendChild(el('div', 'dtb-bg'));
    root.appendChild(face);
    return { root: root, face: face };
  }
  function top(tipLabel) {
    var t = el('header', 'dtb-top');
    var l = el('div', 'dtb-mini-logo', 'DU-TE '); var b = el('b', null, 'BĂ!'); l.appendChild(b);
    t.appendChild(l); t.appendChild(el('div', 'dtb-chip', tipLabel)); return t;
  }
  function foot(card, withId) {
    var f = el('footer', 'dtb-foot');
    f.appendChild(el('div', 'dtb-id', withId ? String(card.nr != null ? card.nr : '') : ''));
    f.appendChild(el('div', 'dtb-by', 'Designed by Biggy'));
    var e = el('div', 'dtb-18'); e.appendChild(el('i', null, '18+')); f.appendChild(e);
    return f;
  }

  /* "…? Răspuns: X" / "… – Răspuns: X" / "….\nRăspuns: X" */
  function splitAnswer(text) {
    var m = text.match(/^([\s\S]*?)[\s]*[–—-]?[\s]*Răspuns:\s*([\s\S]*)$/);
    if (!m) return { q: text.trim(), a: '' };
    return { q: m[1].replace(/[\s–—-]+$/, '').trim(), a: m[2].trim() };
  }
  /* Tip B: "MIMEAZĂ: a; b; c\nDESENEAZĂ: …\nEXPLICĂ: …" */
  function parseB(text) {
    var m = text.match(/MIMEAZĂ:\s*([\s\S]*?)\s*DESENEAZĂ:\s*([\s\S]*?)\s*EXPLICĂ:\s*([\s\S]*)$/);
    if (!m) return null;
    function items(s) {
      return s.split(';').map(function (x) { return x.trim().replace(/[.\s]+$/, ''); }).filter(Boolean)
        .map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); });
    }
    return { 'MIMEAZĂ': items(m[1]), 'DESENEAZĂ': items(m[2]), 'EXPLICĂ': items(m[3]) };
  }

  function renderA(card) {
    var mode = card.mod, M = MODES[mode] || MODES['EXPLICĂ'];
    var f = frame(card), face = f.face, parts = splitAnswer(card.text);
    f.root.dataset.tip = 'A'; f.root.dataset.mode = mode;
    face.style.setProperty('--m', M.color);
    face.appendChild(top('TIP A'));
    var hero = el('section', 'dtb-hero');
    hero.appendChild(el('div', 'dtb-hero-rays'));
    hero.appendChild(iconTile(mode));
    var mb = el('div', 'dtb-mode'); mb.appendChild(brush());
    var mi = el('div', 'dtb-mode-in'); mi.appendChild(el('div', 'dtb-mode-name', mode)); mi.appendChild(el('div', 'dtb-mode-sub', M.sub));
    mb.appendChild(mi); hero.appendChild(mb); face.appendChild(hero);

    var p = el('section', 'dtb-panel'); var fit = el('div', 'dtb-fit');
    fit.dataset.fit = '44,17'; fit.appendChild(el('span', null, parts.q)); p.appendChild(fit); face.appendChild(p);

    var a = el('section', 'dtb-answer' + (parts.a ? '' : ' empty'));
    a.appendChild(brush());
    var ai = el('div', 'dtb-answer-in'); ai.appendChild(el('div', 'dtb-answer-lbl', 'RĂSPUNS'));
    var at = el('div', 'dtb-answer-txt'); at.dataset.fit = '21,12'; at.appendChild(el('span', null, parts.a)); ai.appendChild(at);
    a.appendChild(ai); face.appendChild(a);
    face.appendChild(foot(card, true));
    return f.root;
  }

  function renderB(card, opts) {
    var f = frame(card), face = f.face, data = parseB(card.text) || { 'MIMEAZĂ': [], 'DESENEAZĂ': [], 'EXPLICĂ': [] };
    var picked = (opts && opts.picked) || card.picked || null;
    f.root.dataset.tip = 'B'; if (picked) f.root.setAttribute('data-picked', picked);
    face.appendChild(top('TIP B'));
    var h = el('section', 'dtb-bhead'); h.appendChild(brush());
    var hi = el('div', 'dtb-bhead-in');
    if (picked) {
      hi.appendChild(el('div', 'dtb-bhead-main', 'MODUL ALES!'));
      var s = el('div', 'dtb-bhead-sub'); s.appendChild(el('b', null, picked)); s.appendChild(document.createTextNode(' – startul e dat, 60 de secunde!')); hi.appendChild(s);
    } else {
      hi.appendChild(el('div', 'dtb-bhead-main', 'ALEGE UN MOD'));
      var t = card.tema ? 'Tema: ' + card.tema : 'Mimezi, desenezi sau explici – ce-ți vine mai ușor?';
      hi.appendChild(el('div', 'dtb-bhead-sub', t));
    }
    h.appendChild(hi); face.appendChild(h);

    var rows = el('section', 'dtb-rows');
    ORDER_B.forEach(function (k) {
      var M = MODES[k]; var r = el('div', 'dtb-row' + (picked ? (picked === k ? ' is-picked' : ' is-dim') : ''));
      r.style.setProperty('--m', M.color); r.dataset.mode = k;
      r.appendChild(iconTile(k));
      var b = el('div', 'dtb-rbody'); b.appendChild(el('div', 'dtb-rname', k));
      var ul = el('ul', 'dtb-items'); ul.dataset.fit = '23,11';
      (data[k] || []).forEach(function (x) { ul.appendChild(el('li', null, x)); });
      b.appendChild(ul); r.appendChild(b); r.appendChild(el('div', 'dtb-ales', 'ALES!'));
      rows.appendChild(r);
    });
    face.appendChild(rows);
    face.appendChild(foot(card, true));
    return f.root;
  }

  function renderCard(card, opts) {
    var root = card.tip === 'B' ? renderB(card, opts) : renderA(card);
    queueFit(root); return root;
  }

  function renderBack(culoare) {
    var f = frame({ culoare: culoare }, 'dtb-back'), face = f.face;
    f.root.dataset.tip = 'back';
    face.appendChild(el('div', 'dtb-rays-full'));
    var tag = el('div', 'dtb-tag'); tag.appendChild(brush());
    tag.appendChild(el('div', 'dtb-tag-in', "Maidanu' de hârjoneală")); face.appendChild(tag);
    var logo = el('div', 'dtb-logo');
    logo.appendChild(el('span', 'l1', 'DU-TE')); logo.appendChild(el('span', 'l2', 'BĂ!')); logo.appendChild(el('span', 'sw'));
    face.appendChild(logo);
    var ic = el('div', 'dtb-icons');
    ['MIMEAZĂ', 'EXPLICĂ', 'DESENEAZĂ', 'FREDONEAZĂ'].forEach(function (k) {
      var t = iconTile(k); t.style.setProperty('--m', MODES[k].color); ic.appendChild(t);
    });
    face.appendChild(ic);
    face.appendChild(el('div', 'dtb-by', 'Designed by Biggy'));
    var e = el('div', 'dtb-18'); e.appendChild(el('i', null, '18+')); face.appendChild(e);
    return f.root;
  }

  /* ---------- potrivire text ---------- */
  function fitOne(node) {
    var rng = node.dataset.fit.split(',').map(Number), max = rng[0], min = rng[1];
    var host = node.classList.contains('dtb-fit') ? node : node;
    var s = max;
    function apply() { host.style.fontSize = 'calc(var(--u) * ' + s + ')'; }
    function over() {
      var box = host.classList.contains('dtb-fit') ? host : host;
      return box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1;
    }
    apply();
    // panourile cu flex: măsurăm pe părinte
    var measure = node.classList.contains('dtb-fit') ? node.parentNode : node;
    function overflow() {
      if (node.classList.contains('dtb-fit')) {
        var inner = node.firstChild; var pr = measure.getBoundingClientRect();
        var cs = getComputedStyle(measure);
        var availH = pr.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 2 * parseFloat(cs.borderTopWidth);
        var availW = pr.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2 * parseFloat(cs.borderLeftWidth);
        var r = inner.getBoundingClientRect();
        return r.height > availH * 0.98 || inner.scrollWidth > availW + 1;
      }
      return node.scrollHeight > node.clientHeight + 1 || node.scrollWidth > node.clientWidth + 1;
    }
    while (s > min && overflow()) { s -= 0.5; apply(); }
    node.dataset.fs = s; node.dataset.overflow = overflow() ? '1' : '';
  }
  function fit(root) {
    var scope = root || document;
    scope.querySelectorAll('[data-fit]').forEach(fitOne);
    // Tip B: aceeași mărime de literă în toate cele 3 rânduri (cea mai mică)
    var cards = scope.classList && scope.classList.contains('dtb-card') ? [scope] : scope.querySelectorAll('.dtb-card');
    Array.prototype.forEach.call(cards, function (c) {
      var uls = c.querySelectorAll('.dtb-items'); if (!uls.length) return;
      var m = Math.min.apply(null, Array.prototype.map.call(uls, function (u) { return +u.dataset.fs; }));
      Array.prototype.forEach.call(uls, function (u) { u.style.fontSize = 'calc(var(--u) * ' + m + ')'; });
    });
  }
  var pending = [];
  function queueFit(root) {
    pending.push(root);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(flush); else setTimeout(flush, 50);
  }
  function flush() {
    // așteaptă ca elementele să fie în DOM
    requestAnimationFrame(function () {
      pending = pending.filter(function (r) { if (document.body.contains(r)) { fit(r); return false; } return true; });
      if (pending.length) setTimeout(flush, 50);
    });
  }

  global.DTB = { renderCard: renderCard, renderBack: renderBack, fit: fit, MODES: MODES, _splitAnswer: splitAnswer, _parseB: parseB };
})(window);
