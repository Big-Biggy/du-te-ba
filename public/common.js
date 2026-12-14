/* DU-TE BĂ! – utilitare comune TV + telefon */
(function (g) {
  'use strict';
  var MODES = {
    'MIMEAZĂ': { icon: '/cards/assets/icon-mimeaza.png', color: '#e8261f', sub: 'Arată prin gesturi' },
    'EXPLICĂ': { icon: '/cards/assets/icon-explica.png', color: '#f27a00', sub: 'Descrie fără cuvântul interzis' },
    'DESENEAZĂ': { icon: '/cards/assets/icon-deseneaza.png', color: '#1f6bff', sub: 'Desenează indiciul' },
    'FREDONEAZĂ': { icon: '/cards/assets/icon-fredoneaza.png', color: '#9b30ff', sub: 'Fredonează melodia, fără cuvinte!' },
    'TOȚI JOACĂ': { icon: '/cards/assets/icon-toti.png', color: '#e8261f', sub: 'Intră toți jucătorii în rundă' }
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function initial(p) { return p.sym ? p.sym : Array.from(p.nick || '?')[0].toUpperCase(); }
  function isLight(hex) { var h = hex.replace('#', ''); var r = parseInt(h.substr(0, 2), 16), gg = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16); return (r * 299 + gg * 587 + b * 114) / 1000 > 165; }
  /* monedă: culoarea echipei + simbolul (sau inițiala) */
  function coin(color, label, size, extraCls) {
    color = color || '#888';
    var light = isLight(color);
    return '<span class="coin ' + (extraCls || '') + (light ? ' coin-light' : '') + '" style="--c:' + color + ';--s:' + (size || 40) + 'px"><span class="coin-in">' + esc(label) + '</span></span>';
  }
  function teamById(st, id) { return (st.teams || []).filter(function (t) { return t.id === id; })[0] || null; }
  function playerById(st, id) { return (st.players || []).filter(function (p) { return p.id === id; })[0] || null; }
  function teamCoinLabel(st, t) {
    var pid = t.nextPerformer; if (st.round && st.round.teamId === t.id && ['turn', 'choose', 'casti', 'countdown', 'play', 'result'].indexOf(st.phase) >= 0) pid = st.round.performerId;
    var p = playerById(st, pid); return p ? initial(p) : t.nume.replace('Echipa ', '').charAt(0);
  }
  function modeBadge(mode, cls) {
    var m = MODES[mode]; if (!m) return '';
    return '<span class="mode-badge ' + (cls || '') + '" style="--m:' + m.color + '"><img src="' + m.icon + '" alt=""><b>' + esc(mode) + '</b></span>';
  }
  /* randare tușe pe canvas (coordonate normalizate 0..1) */
  function drawStroke(ctx, s, W, H) {
    if (!s.p || !s.p.length) return;
    ctx.strokeStyle = s.c; ctx.fillStyle = s.c; ctx.lineWidth = Math.max(1, s.w * W); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (s.p.length === 1) { ctx.beginPath(); ctx.arc(s.p[0][0] * W, s.p[0][1] * H, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill(); return; }
    ctx.beginPath(); ctx.moveTo(s.p[0][0] * W, s.p[0][1] * H);
    for (var i = 1; i < s.p.length; i++) ctx.lineTo(s.p[i][0] * W, s.p[i][1] * H);
    ctx.stroke();
  }
  g.DTBU = { MODES: MODES, esc: esc, initial: initial, coin: coin, teamById: teamById, playerById: playerById, teamCoinLabel: teamCoinLabel, modeBadge: modeBadge, drawStroke: drawStroke, isLight: isLight };
})(window);
