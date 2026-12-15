/* DU-TE BĂ! – ecranul TV. Scris în ES5 ca să meargă și pe browsere de televizor mai vechi. */
(function () {
  'use strict';
  var U = window.DTBU, esc = U.esc;
  var $ = function (id) { return document.getElementById(id); };
  var BOARD = null, ST = null, lastPopupKey = '', popupTimer = null;
  var disp = {};          // poziția afișată a fiecărei echipe (pentru animația pas cu pas)
  var drawRound = -1, strokes = [];

  /* ---------- scalare 1920×1080 în orice ecran ---------- */
  function fit() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    var st = $('stage');
    st.style.transform = 'translate(' + Math.round((window.innerWidth - 1920 * s) / 2) + 'px,' + Math.round((window.innerHeight - 1080 * s) / 2) + 'px) scale(' + s + ')';
  }
  window.addEventListener('resize', fit); fit();

  /* ---------- conexiune ---------- */
  var socket = io({ transports: ['websocket', 'polling'] });
  socket.on('connect', function () { $('conn').style.display = 'none'; socket.emit('hello', { role: 'tv' }, function (r) { if (r && r.phoneUrl) setUrl(r.phoneUrl); if (r && r.retea) setRetea(r.retea); }); });
  socket.on('retea', function (n) { setRetea(n); });
  socket.on('disconnect', function () { $('conn').style.display = 'block'; $('conn').textContent = 'Conexiune pierdută. Reîncerc…'; });
  socket.on('state', function (st) { ST = st; render(); });
  socket.on('ev', function (e) { onEvent(e.name, e.data); });
  socket.on('draw:stroke', function (s) { if (!ST || !ST.round) return; strokes.push(s); paint(s); });
  socket.on('draw:clear', function () { strokes = []; clearCanvas(); });
  socket.on('draw:aspect', function (d) { if (d && d.a) setAspect(d.a); });

  function setUrl(u) { $('phone-url').textContent = u.replace(/^http:\/\//, ''); $('qr').src = '/qr.svg?t=' + Date.now(); }
  // v3: adrese alternative pentru codul QR (dacă un telefon nu se poate conecta)
  var RETEA = null;
  function setRetea(n) {
    if (!n) return;
    RETEA = n;
    $('phone-url').textContent = String(n.phoneUrl || '').replace(/^http:\/\//, '');
    // Online (fără candidati locali): folosim mereu /qr.svg
    if (!n.candidati || n.candidati.length === 0) {
      $('qr').src = '/qr.svg?t=' + Date.now();
      $('wifi-box').style.display = 'none';
      $('ip-alt').style.display = 'none';
      return;
    }
    $('qr').src = '/qr/' + encodeURIComponent(n.ip) + '.svg?t=' + Date.now();
    // v4: numele rețelei Wi-Fi pentru adresa aleasă (urmează tasta N); linia se ascunde dacă nu avem nume
    var nume = '';
    for (var k = 0; k < n.candidati.length; k++) if (n.candidati[k].address === n.ip) nume = n.candidati[k].retea || '';
    $('wifi-name').textContent = nume;
    $('wifi-box').style.display = nume ? 'block' : 'none';
    var alte = [];
    for (var i = 0; i < n.candidati.length; i++) if (n.candidati[i].address !== n.ip) alte.push(n.candidati[i].address + ':' + n.port + '/joc');
    $('ip-alt').style.display = n.candidati.length > 1 ? 'block' : 'none';
    $('ip-alt-list').textContent = alte.length ? 'alte adrese: ' + alte.join(' · ') : '';
  }
  function nextIp() { if (RETEA && RETEA.candidati && RETEA.candidati.length > 1) socket.emit('retea:next'); }
  $('ip-next').onclick = function () { nextIp(); this.blur(); };
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.altKey && !e.metaKey && $('lobby').className.indexOf(' on') >= 0) nextIp();
  });
  var xhr = new XMLHttpRequest(); xhr.open('GET', '/config/tabla.json'); xhr.onload = function () { BOARD = JSON.parse(xhr.responseText); placeHeader(); render(); }; xhr.send();

  function placeHeader() {
    ['scor', 'tura', 'timp'].forEach(function (k) {
      var p = BOARD.tabela[k].patch, el = $('hv-' + k);
      el.style.left = p[0] + 'px'; el.style.top = p[1] + 'px'; el.style.width = (p[2] - p[0]) + 'px'; el.style.height = (p[3] - p[1]) + 'px';
    });
  }

  /* ---------- randare ---------- */
  function render() {
    if (!ST || !BOARD) return;
    var lobby = ST.phase === 'lobby';
    $('lobby').className = 'screen' + (lobby ? ' on' : '');
    $('arena').className = 'screen' + (lobby ? '' : ' on');
    if (lobby) { renderLobby(); hidePopup(); return; }
    renderHeader(); renderTokens(); renderStrip(); renderSide(); renderDraw(); renderPopup();
  }

  function renderLobby() {
    var ps = ST.players;
    $('lobby-count').textContent = ps.length + (ps.length === 1 ? ' jucător' : ' jucători');
    var adm = U.playerById(ST, ST.adminId);
    var bn = ST.adminNick || 'Biggy';
    $('lobby-hint').textContent = !adm ? 'Aceasta este varianta BETA a jocului, doar ' + bn + ' poate fi Admin. Din motive legale, fără el nu pornește jocul.' :
      (!ST.biggyPresent ? bn + ' s-a deconectat. Fără ' + bn + ' nu pornește jocul.' :
      (ST.teams.length ? (ST.teamError ? bn + ' face echipele… (' + ST.teamError + ')' : 'Echipele sunt gata! ' + bn + ' pornește jocul de pe telefon.') : bn + ' (admin) face echipele de pe telefon.'));
    var h = '';
    function chip(p, color) {
      return '<span class="lp' + (p.online ? '' : ' off') + '">' + U.coin(color || '#6b6478', U.initial(p), 40) + esc(p.nick) + (p.admin ? '<span class="adm">ADMIN</span>' : '') + '</span>';
    }
    ST.teams.forEach(function (t) {
      var mem = t.members.map(function (id) { return U.playerById(ST, id); }).filter(Boolean);
      h += '<span class="lp-team" style="--tc:' + t.culoare + '"><span class="tn">' + esc(t.nume.replace('Echipa ', '').toUpperCase()) + '</span>' +
        (mem.length ? mem.map(function (p) { return chip(p, t.culoare); }).join('') : '<i style="color:#aaa">goală</i>') + '</span>';
    });
    ps.filter(function (p) { return !p.teamId; }).forEach(function (p) { h += chip(p); });
    $('lobby-players').innerHTML = h || '<span style="font-size:28px;color:#bbb;font-family:var(--f-ui)">Încă nu a intrat nimeni. Scanați codul QR!</span>';
  }

  function fitText(el, maxPx, minPx) {
    var inner = el.firstChild, s = maxPx; el.style.fontSize = s + 'px';
    if (!inner || !inner.getBoundingClientRect) return;
    var scale = el.getBoundingClientRect().width / el.offsetWidth || 1; // scena e scalată cu transform
    while (s > minPx && inner.getBoundingClientRect().width / scale > el.clientWidth - 10) { s -= 2; el.style.fontSize = s + 'px'; }
  }
  function renderHeader() {
    var sc = $('hv-scor'), tu = $('hv-tura'), ti = $('hv-timp');
    [sc, tu, ti].forEach(function (e) { e.className = 'hdr-val on'; });
    var order = ST.order.length ? ST.order : ST.teams.map(function (t) { return t.id; });
    sc.innerHTML = '<span>' + order.map(function (id) { var t = U.teamById(ST, id); return '<span style="color:' + t.culoare + ';text-shadow:0 2px 0 #000,0 0 2px #000">' + t.puncte + '</span>'; }).join('<span class="sep">:</span>') + '</span>';
    fitText(sc, order.length <= 2 ? 58 : order.length === 3 ? 48 : 40, 18);
    tu.innerHTML = '<span>' + (ST.roundNo < 10 ? '0' : '') + Math.max(ST.roundNo, 0) + '</span>'; fitText(tu, 58, 24);
    var r = ST.round, t = ST.timp;
    if (r && ST.phase === 'play') t = r.timeLeft;
    ti.innerHTML = '<span>' + t + ' SEC</span>';
    if (r && ST.phase === 'play' && t <= 10) ti.className += ' alarm'; else if (r && ST.phase === 'play' && t <= 20) ti.className += ' warn';
    fitText(ti, 58, 24);
  }

  function sqPos(n) { var s = BOARD.patratele[Math.max(0, Math.min(48, n))]; return { x: s.x, y: s.y }; }
  var tokEls = {};
  function renderTokens() {
    var wrap = $('tokens');
    var order = ST.order.length ? ST.order : ST.teams.map(function (t) { return t.id; });
    // pornește animațiile pas cu pas
    ST.teams.forEach(function (t) {
      if (disp[t.id] == null) disp[t.id] = t.pos;
      if (!tokEls[t.id]) {
        var d = document.createElement('div'); d.className = 'tok'; wrap.appendChild(d); tokEls[t.id] = d;
      }
    });
    Object.keys(tokEls).forEach(function (id) { if (!U.teamById(ST, id)) { wrap.removeChild(tokEls[id]); delete tokEls[id]; delete disp[id]; } });
    stepTokens(order);
  }
  var stepping = null;
  function stepTokens(order) {
    var moving = false;
    ST.teams.forEach(function (t) { if (disp[t.id] !== t.pos) moving = true; });
    layoutTokens(order);
    if (moving && !stepping) {
      stepping = setTimeout(function () {
        stepping = null;
        ST.teams.forEach(function (t) {
          if (disp[t.id] < t.pos) { disp[t.id]++; hop(t.id); } else if (disp[t.id] > t.pos) { disp[t.id]--; hop(t.id); }
        });
        stepTokens(ST.order.length ? ST.order : ST.teams.map(function (t) { return t.id; }));
      }, 380);
    }
  }
  function hop(id) { var e = tokEls[id]; if (!e) return; e.className = e.className.replace(' hop', ''); void e.offsetWidth; e.className += ' hop'; }
  var glowEls = {};
  function layoutGlows() {
    var wrap = $('glows');
    Object.keys(glowEls).forEach(function (id) { if (!U.teamById(ST, id)) { wrap.removeChild(glowEls[id]); delete glowEls[id]; } });
    ST.teams.forEach(function (t) {
      var d = glowEls[t.id];
      if (!d) { d = document.createElement('div'); d.className = 'sqglow'; wrap.appendChild(d); glowEls[t.id] = d; }
      var n = disp[t.id], sq = BOARD.patratele[Math.max(0, Math.min(48, n))];
      if (!n || !sq || !sq.cutie) { d.style.display = 'none'; return; } // START găzduiește oricâte echipe: fără contur
      var c = sq.cutie;
      d.style.display = 'block';
      d.style.left = c[0] + 'px'; d.style.top = c[1] + 'px'; d.style.width = (c[2] - c[0]) + 'px'; d.style.height = (c[3] - c[1]) + 'px';
      d.style.setProperty('--tc', t.culoare);
    });
  }
  function layoutTokens(order) {
    layoutGlows();
    var atStart = order.filter(function (id) { return disp[id] === 0; });
    var slots = [[-64, -21], [0, -21], [64, -21], [-64, 25], [0, 25], [64, 25]];
    var counts = {};
    order.forEach(function (id) {
      var t = U.teamById(ST, id); if (!t) return;
      var e = tokEls[id], p = sqPos(disp[id]), small = false, x = p.x, y = p.y, size = 74;
      if (disp[id] === 0) {
        var k = atStart.indexOf(id), sl = slots[k % 6]; x += sl[0]; y += sl[1]; size = 46; small = true;
      } else {
        // siguranță: dacă (temporar, în animație) două monede sunt pe aceeași pătrățică, le decalăm
        var key = disp[id]; counts[key] = (counts[key] || 0) + 1;
        if (counts[key] > 1) { x += 34 * (counts[key] - 1); y -= 10; }
      }
      var active = ST.activeTeam === id && ['turn', 'choose', 'casti', 'countdown', 'play'].indexOf(ST.phase) >= 0;
      e.style.left = x + 'px'; e.style.top = y + 'px';
      var hopping = e.className.indexOf(' hop') >= 0;
      e.className = 'tok' + (small ? ' small' : '') + (active ? ' active' : '') + (hopping ? ' hop' : '');
      e.style.zIndex = active ? 9 : 5;
      var lbl = U.teamCoinLabel(ST, t);
      var html = U.coin(t.culoare, lbl, size) + '<span class="tname" style="--tc:' + t.culoare + '">' + esc(t.nume.replace('Echipa ', '').toUpperCase()) + '</span>';
      if (e._h !== html) { e.innerHTML = html; e._h = html; }
    });
  }

  function teamHead(t, perfNick) {
    return '<div class="st-team" style="--tc:' + t.culoare + '">' + U.coin(t.culoare, U.teamCoinLabel(ST, t), 96) +
      '<div><div class="t1">' + esc(t.nume.toUpperCase()) + '</div><div class="t2">' + (perfNick ? 'joacă: ' + esc(perfNick) : '') + '</div></div></div>';
  }
  function sqChip(r) {
    var lbl = r.square === 0 ? 'START' : r.square;
    return '<div class="sq-chip ' + (r.culoare === 'ALB' ? 'alb' : 'negru') + '">' + lbl + '<small>' + (r.culoare === 'ALB' ? 'cartonaș ALB' : 'cartonaș NEGRU') + '</small></div>';
  }
  function standings() {
    var ts = ST.teams.slice().sort(function (a, b) { return b.pos - a.pos; });
    return '<div class="standings">' + ts.map(function (t) {
      return '<span class="sd">' + U.coin(t.culoare, U.teamCoinLabel(ST, t), 38) + '<span style="color:' + t.culoare + '">' + esc(t.nume.replace('Echipa ', '')) + '</span>&nbsp;· ' + (t.pos === 0 ? 'START' : t.pos >= 48 ? 'FINISH' : 'pătr. ' + t.pos) + '</span>';
    }).join('') + '</div>';
  }
  function renderStrip() {
    var el = $('strip'), r = ST.round, h = '';
    if (!r || ST.phase === 'order' || ST.phase === 'win') {
      h = '<div class="st-mid"><div class="st-big">' + (ST.phase === 'win' ? 'Avem un câștigător!' : ST.phase === 'order' ? 'Ordinea echipelor e pe ecran…' : 'DU-TE BĂ!') + '</div><div class="st-sub">' + standings() + '</div></div>';
      el.className = 'idle'; if (el._h !== h) { el.innerHTML = h; el._h = h; } return;
    }
    var t = U.teamById(ST, r.teamId);
    var big = '', sub = '';
    var modeHtml = r.mode ? U.modeBadge(r.mode) : '';
    var totiHtml = r.toti ? U.modeBadge('TOȚI JOACĂ') : '';
    var bonusTag = r.bonus ? '<span class="bonus-tag">RUNDĂ BONUS!</span>' : '';
    if (ST.phase === 'turn') {
      big = r.bonus ? bonusTag + 'Trage cartonașul!' : r.toti ? totiHtml + ' TOȚI JOACĂ!' : (r.forcedMode ? U.modeBadge(r.forcedMode) + ' obligatoriu' : 'Trage cartonașul!');
      sub = '<b>' + esc(r.performer) + '</b>, apasă „TRAGE CARTONAȘUL” pe telefon.' + (r.bonus ? ' Runda bonus: toți pot apăsa PARTIKIPĂ; dacă ghicește o echipă adversă, ea +2, ' + esc(t.nume) + ' +1.' : r.toti ? ' La final, toți pot apăsa PARTIKIPĂ.' : '');
    } else if (ST.phase === 'choose') {
      big = bonusTag + 'CARTONAȘ TIP B · alege modul…';
      sub = '<b>' + esc(r.performer) + '</b> alege: MIMEAZĂ, DESENEAZĂ sau EXPLICĂ. Cronometrul pornește după alegere.';
    } else if (ST.phase === 'casti') {
      // melodia NU apare pe TV: doar modul și cine cântă
      big = bonusTag + modeHtml + (r.toti && !r.bonus ? ' + TOȚI JOACĂ' : '') + ' · ' + (r.casti === 'asteapta' ? '🎧 Își pune căștile…' : 'Cu căști sau fără?');
      sub = '<b>' + esc(r.performer) + '</b> ' + (r.casti === 'asteapta' ? 'își pune căștile. Cronometrul pornește când apasă „Am pus căștile”.' : 'alege pe telefon: „Conectează căștile” sau „Fără căști”.');
    } else if (ST.phase === 'countdown') {
      big = bonusTag + modeHtml + (r.toti && !r.bonus ? ' + TOȚI JOACĂ' : '') + ' · Pregătiți-vă!';
      sub = 'Cartonaș ' + (r.culoare === 'ALB' ? 'ALB' : 'NEGRU') + ' · Tip ' + r.tip;
    } else if (ST.phase === 'play') {
      big = bonusTag + modeHtml + (r.toti ? ' <span style="color:var(--yellow)">' + (r.bonus ? 'PARTIKIPĂ!' : 'TOȚI JOACĂ – PARTIKIPĂ!') + '</span>' : '');
      if (r.claim) {
        sub = '<span class="claimbox">' + esc(r.claim.nick) + (r.claim.via === 'partikipa' ? ' a apăsat PARTIKIPĂ și răspunde!' : ' zice că a ghicit!') + '</span> Validare: <b>' + r.claim.yes.length + '/2</b> „Corect”' + (r.claim.no.length ? ' · ' + r.claim.no.length + ' „Greșit”' : '');
      } else {
        sub = (r.mode === 'FREDONEAZĂ' && r.casti === 'on' ? '🎧 <b>' + esc(r.performer) + '</b> cântă cu căștile pe urechi. ' : '') + (r.toti ? 'Toată lumea poate ghici! Primul care apasă PARTIKIPĂ răspunde.' : r.solo ? 'Toți ceilalți pot ghici! Răspunsul se spune cu voce tare: +1 pentru ambele echipe.' : 'Ghicește doar <b>' + esc(t.nume) + '</b>. Răspunsul se spune cu voce tare.');
        if (r.locked && r.locked.length) sub += ' Au greșit: ' + r.locked.map(function (id) { var p = U.playerById(ST, id); return p ? esc(p.nick) : ''; }).join(', ') + '.';
      }
      sub += '<div class="tbar"><i style="width:' + Math.max(0, Math.min(100, r.timeLeft / ST.timp * 100)) + '%"></i></div>';
    } else if (ST.phase === 'result') {
      var up = ST.upcoming || {};
      var nt = U.teamById(ST, up.teamId);
      var np = up.performerId ? U.playerById(ST, up.performerId) : null;
      big = r.outcome && r.outcome.type === 'nimeni' ? 'Nimeni n-a ghicit!' : r.outcome && r.outcome.type === 'sarit' ? 'Rundă sărită' : 'Rundă câștigată!';
      sub = (nt ? '<div>Urmează: ' + (up.bonus ? '<span class="claimbox">RUNDĂ BONUS</span> pentru ' : '') + '<b style="color:' + nt.culoare + '">' + esc(nt.nume) + '</b>' + (np ? ' · joacă <b>' + esc(np.nick) + '</b>' : '') + '. Dați note și raportați de pe telefon.</div>' : '');
    }
    h = teamHead(t, r.performer) + '<div class="st-mid"><div class="st-big">' + big + '</div><div class="st-sub">' + sub + '</div></div><div class="st-right">' + sqChip(r) + '</div>';
    el.className = 'on';
    if (el._h !== h) { el.innerHTML = h; el._h = h; }
  }

  /* ---------- panou lateral: bonus, echipe, top jucători ---------- */
  function renderSide() {
    var r = ST.round, live = r && ['turn', 'choose', 'casti', 'countdown', 'play'].indexOf(ST.phase) >= 0;
    $('bonus-banner').className = live && r.bonus ? 'on' : '';
    var ts = ST.teams.slice().sort(function (a, b) { return b.pos - a.pos || b.puncte - a.puncte; });
    var h = '<div class="sd-h">ECHIPE</div>' + ts.map(function (t) {
      var act = ST.activeTeam === t.id && live;
      return '<div class="sd-row' + (act ? ' act' : '') + '" style="--tc:' + t.culoare + '">' + U.coin(t.culoare, U.teamCoinLabel(ST, t), 40) + '<span class="nm">' + esc(t.nume.replace('Echipa ', '').toUpperCase()) + '</span><span class="ps"><b>' + (t.pos === 0 ? 'START' : t.pos >= 48 ? 'FINISH' : t.pos) + '</b>' + t.puncte + ' p</span></div>';
    }).join('');
    if ($('side-teams')._h !== h) { $('side-teams').innerHTML = h; $('side-teams')._h = h; }
    var lb = ST.leaderboard.slice(0, 6);
    var h2 = lb.length ? '<div class="sd-h">CLASAMENT</div>' + lb.map(function (p, i) {
      var t = U.teamById(ST, p.teamId);
      return '<div class="tp-row"><span class="i">' + (i + 1) + '.</span>' + U.coin(t ? t.culoare : '#777', U.initial(p), 26) + '<span class="nk">' + esc(p.nick) + '</span><span class="pt">' + p.puncte + ' p</span>' + (p.medie != null ? '<span>★' + p.medie + '</span>' : '') + '<span class="bd">' + p.insigne.slice(-3).map(function (b) { return b.emoji; }).join('') + '</span></div>';
    }).join('') : '';
    if ($('side-top')._h !== h2) { $('side-top').innerHTML = h2; $('side-top')._h = h2; }
  }

  /* ---------- desen live ---------- */
  var cv = $('dp-canvas'), ctx = cv.getContext('2d');
  function clearCanvas() { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); }
  var curAspect = 1;
  function setAspect(a) {
    a = +a || 1; if (Math.abs(a - curAspect) < 0.001) return; curAspect = a;
    // zona de desen pe TV: maxim 940×700 (coordonatele arenei), cu proporțiile ecranului de pe telefon
    var W = 1700, H = 980, w = W, h = W / a; if (h > H) { h = H; w = H * a; }
    cv.width = Math.round(1000 * Math.min(1, a)); cv.height = Math.round(1000 * Math.min(1, 1 / a));
    cv.style.width = Math.round(w) + 'px'; cv.style.height = Math.round(h) + 'px';
    clearCanvas(); strokes.forEach(paint);
  }
  function paint(s) { U.drawStroke(ctx, s, cv.width, cv.height); }
  clearCanvas();
  function renderDraw() {
    var r = ST.round, on = r && r.mode === 'DESENEAZĂ' && (ST.phase === 'play' || ST.phase === 'countdown');
    $('draw-panel').className = on ? 'on' : '';
    if (r && r.mode === 'DESENEAZĂ' && drawRound !== r.n) {
      drawRound = r.n; strokes = []; curAspect = 0; setAspect(r.drawAspect || 1);
      socket.emit('draw:sync', {}, function (d) { if (d && d.n === r.n) { strokes = d.strokes; curAspect = 0; setAspect(d.a || 1); } });
    }
    if (on) {
      if (r.drawAspect) setAspect(r.drawAspect);
      var t = U.teamById(ST, r.teamId);
      $('dp-who').innerHTML = '<span style="color:' + t.culoare + '">' + esc(r.performer) + '</span> desenează';
    }
  }

  /* ---------- popup ---------- */
  function showPopup(html, dark, ms) {
    var p = $('popup'); p.innerHTML = '<div class="pop' + (dark === 'bonus' ? ' bonus' : dark === 'stop' ? ' stop' : dark ? ' dark' : '') + '">' + html + '</div>'; p.className = 'on';
    clearTimeout(popupTimer); if (ms) popupTimer = setTimeout(hidePopup, ms);
  }
  function hidePopup() { $('popup').className = ''; clearTimeout(popupTimer); }
  function teamName(id) { var t = U.teamById(ST, id); return t ? t.nume : ''; }
  function movesHtml(moves) {
    return '<div class="moves">' + moves.map(function (m) {
      var t = U.teamById(ST, m.teamId); var d = m.to - m.from;
      var lbl = m.tip === 'impins' ? 'împinsă înapoi la ' + (m.to === 0 ? 'START' : m.to) : (d > 0 ? '+' + d : '') + ' → ' + (m.to >= 48 ? 'FINISH' : m.to);
      return '<span class="mv">' + U.coin(t.culoare, U.teamCoinLabel(ST, t), 50) + '<span style="color:' + (m.tip === 'impins' ? '#e8261f' : 'inherit') + '">' + esc(t.nume) + ' ' + lbl + '</span></span>';
    }).join('') + '</div>';
  }
  function lbTable(n) {
    return '<table class="lbt">' + ST.leaderboard.slice(0, n).map(function (p, i) {
      var t = U.teamById(ST, p.teamId);
      return '<tr><td class="n">' + (i + 1) + '.</td><td>' + U.coin(t ? t.culoare : '#777', U.initial(p), 38) + '</td><td>' + esc(p.nick) + '</td><td class="n">' + p.puncte + ' p</td><td>' + (p.medie != null ? '★ ' + p.medie : '') + '</td><td class="bdg">' + p.insigne.map(function (b) { return b.emoji; }).join(' ') + '</td></tr>';
    }).join('') + '</table>';
  }
  function renderPopup() {
    var r = ST.round, key = ST.phase + ':' + (r ? r.n : 0);
    if (ST.phase === 'order') {
      if (lastPopupKey === key) return; lastPopupKey = key;
      showPopup('<h1>ORDINEA ECHIPELOR</h1><p>Aleasă la întâmplare de aplicație. Toate pleacă de pe START.</p><div class="order-list">' + ST.order.map(function (id, i) {
        var t = U.teamById(ST, id);
        return '<div class="order-item" style="animation-delay:' + (i * 0.35) + 's"><span class="num">#' + (i + 1) + '</span>' + U.coin(t.culoare, (i + 1), 110) + '<span class="nm" style="color:' + t.culoare + ';text-shadow:2px 2px 0 #000">' + esc(t.nume.toUpperCase()) + '</span><span class="mb">' + t.members.map(function (m) { var p = U.playerById(ST, m); return p ? esc(p.nick) : ''; }).join(', ') + '</span></div>';
      }).join('') + '</div>', false, 0);
      return;
    }
    if (ST.phase === 'turn' && r && r.bonus) {
      var kb = 'bonus:' + r.n; if (lastPopupKey === kb) return; lastPopupKey = kb;
      var bt = U.teamById(ST, r.teamId);
      showPopup('<h1>RUNDĂ BONUS!</h1><h2><span style="color:var(--yellow)">' + esc(bt.nume.toUpperCase()) + '</span> a ghicit și mai joacă o rundă!</h2><p>Joacă <b>' + esc(r.performer) + '</b>. Toți pot apăsa PARTIKIPĂ: dacă ghicește o echipă adversă, ea +2 și ' + esc(bt.nume) + ' +1.</p>', 'bonus', 4500);
      return;
    }
    if (ST.phase === 'countdown') {
      var k2 = key + ':' + r.countdown; if (lastPopupKey === k2) return; lastPopupKey = k2;
      showPopup((r.mode ? '<div style="font-size:52px;margin-bottom:10px">' + U.modeBadge(r.mode) + '</div>' : '') + '<div class="countdown">' + r.countdown + '</div><h2>' + esc(r.performer) + ' – ' + esc(teamName(r.teamId)) + '</h2>', false, 0);
      return;
    }
    // FREDONEAZĂ: cineva a apăsat AM GHICIT / PARTIKIPĂ -> mesaj mare pentru cel care cântă
    if (ST.phase === 'play' && r && r.mode === 'FREDONEAZĂ' && r.claim) {
      var ks = 'stop:' + r.n + ':' + r.claim.playerId + ':' + (r.locked || []).length; if (lastPopupKey === ks) return; lastPopupKey = ks;
      showPopup('<h1>STOP! NU MAI CÂNTA!</h1><h2>' + esc(r.claim.nick) + ' a apăsat ' + (r.claim.via === 'partikipa' ? 'PARTIKIPĂ' : 'AM GHICIT') + '!</h2><p>' + esc(r.performer) + ', ' + (r.casti === 'on' ? 'scoate căștile și ' : '') + 'ascultă răspunsul.</p>', 'stop', 0);
      return;
    }
    if (ST.phase === 'result' && r && r.outcome) {
      if (lastPopupKey === key) return; lastPopupKey = key;
      var o = r.outcome;
      var bn = o.bonusNext ? '<div class="bonus-next">URMEAZĂ: RUNDĂ BONUS pentru ' + esc(teamName(r.teamId)) + '!</div>' : '';
      if (o.type === 'nimeni') {
        showPopup('<h1>NIMENI!</h1><div class="scold">' + esc(o.mesaj) + '</div><p>Nu se mișcă nimeni. Rușine, rușine!</p>', true, 9000);
      } else if (o.type === 'ghicit-adversar') {
        showPopup('<h1>GHICIT!</h1><h2>' + esc(o.guesserNick) + ' (' + esc(teamName(o.guesserTeam)) + ') a ghicit cartonașul lui ' + esc(r.performer) + '!</h2>' + movesHtml(o.moves) + bn, false, 7000);
      } else if (o.type === 'furat') {
        showPopup('<h1>FURAT!</h1><h2>' + esc(o.guesserNick) + ' (' + esc(teamName(o.guesserTeam)) + ') a ghicit ' + (r.bonus ? 'în RUNDA BONUS' : 'la TOȚI JOACĂ') + '!</h2>' + movesHtml(o.moves), false, 8000);
      } else if (o.type === 'ghicit') {
        showPopup('<h1>GHICIT!</h1><h2>' + esc(o.guesserNick) + ' a ghicit cartonașul lui ' + esc(r.performer) + '!</h2>' + movesHtml(o.moves) + bn, false, 7000);
      } else {
        showPopup('<h1>RUNDĂ SĂRITĂ</h1><p>Adminul a sărit peste rundă.</p>', true, 4000);
      }
      return;
    }
    if (ST.phase === 'win') {
      var k3 = key + ':' + ST.resetIn;
      if (lastPopupKey === k3) return;
      var first = lastPopupKey.indexOf('win:') !== 0; lastPopupKey = k3;
      var w = U.teamById(ST, ST.winner);
      showPopup('<h1>' + esc(w.nume.toUpperCase()) + ' A CÂȘTIGAT!</h1><div style="margin:18px 0">' + U.coin(w.culoare, '🏆', 150) + '</div><h2>Ați ajuns primii la FINISH. Respect, maidanezi!</h2>' + lbTable(6) + '<p>Jocul se resetează în ' + ST.resetIn + ' s.</p>', false, 0);
      if (first) confetti(w.culoare);
      return;
    }
    if (ST.phase !== 'result') { hidePopup(); lastPopupKey = key; }
  }
  function confetti(c) {
    var box = $('confetti'), cols = [c, '#ffd60a', '#e8261f', '#1f6bff', '#9b30ff', '#18b24a', '#fff'];
    for (var i = 0; i < 160; i++) {
      var d = document.createElement('div'); d.className = 'cf';
      d.style.left = Math.random() * 1920 + 'px'; d.style.background = cols[i % cols.length];
      d.style.animationDuration = (2.5 + Math.random() * 3) + 's'; d.style.animationDelay = (Math.random() * 2) + 's';
      box.appendChild(d);
    }
    setTimeout(function () { box.innerHTML = ''; }, 8000);
  }

  /* ---------- evenimente ---------- */
  // o singură notificare pe ecran odată (coadă), ca să nu acopere popup-urile
  var tq = [], tBusy = false;
  function toast(html, ms) { tq.push([html, ms]); if (tq.length > 12) tq.shift(); if (!tBusy) nextToast(); }
  function nextToast() {
    var it = tq.shift(); if (!it) { tBusy = false; return; }
    tBusy = true;
    var d = document.createElement('div'); d.className = 'toast'; d.innerHTML = it[0]; $('toasts').innerHTML = ''; $('toasts').appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); nextToast(); }, Math.min(it[1] || 4000, tq.length ? 2600 : 6000));
  }
  window.__dtb = { get st() { return ST; }, get board() { return BOARD; } };
  function onEvent(name, d) {
    if (name === 'insigna') toast('<span class="em">' + d.insigna.emoji + '</span><div><b>' + esc(d.nick) + ': ' + esc(d.insigna.nume) + '</b><span>' + esc(d.insigna.desc) + '</span></div>', 7000);
    else if (name === 'gresit') toast('<span class="em">❌</span><div><b>' + esc(d.nick) + ' a greșit!</b><span>' + (d.toti ? 'PARTIKIPĂ se deblochează pentru ceilalți.' : 'Mai încercați!') + '</span></div>', 3500);
    else if (name === 'mod-ales') toast('<span class="em">👉</span><div><b>' + esc(d.nick) + ' a ales ' + esc(d.mode) + '!</b><span>Cronometrul pornește imediat.</span></div>', 3500);
    else if (name === 'bonus') toast('<span class="em">🎁</span><div><b>RUNDĂ BONUS!</b><span>' + esc(teamName(d.teamId)) + ' mai joacă o dată. PARTIKIPĂ pentru toți!</span></div>', 4000);
    else if (name === 'raport') toast('<span class="em">🚩</span><div><b>Cartonaș raportat</b><span>' + esc(d.nick) + ' a trimis un raport adminului.</span></div>', 3000);
  }
})();
