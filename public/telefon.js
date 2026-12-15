/* DU-TE BĂ! – aplicația de pe telefon */
(function () {
  'use strict';
  const U = window.DTBU, esc = U.esc;
  const $ = (s) => document.querySelector(s);
  const LS = { get: (k) => { try { return JSON.parse(localStorage.getItem('dtb_' + k)); } catch (e) { return null; } }, set: (k, v) => localStorage.setItem('dtb_' + k, JSON.stringify(v)), del: (k) => localStorage.removeItem('dtb_' + k) };
  const SYMS = ['😈', '🍆', '🍑', '🍒', '🔥', '💋', '🍺', '🍷', '🎲', '👑', '🦄', '🐷', '🐸', '🤡', '👻', '💀', '🌶️', '🍌', '🥒', '🐓', '🎸', '⚡', '💎', '🍕'];
  const MOTIVE = ['Prea complicat', 'Nu are sens', 'Traducerea', 'Nu e destul de explicit', 'Prea greu de ghicit', 'Dublură', 'Altceva'];

  let ST = null, ME = null, tab = 'joc', ui = { sym: '', joinErr: '', reportOpen: false, motive: [], reportSent: 0, adminSec: 'rapoarte', drawHiddenN: -1, dovCard: false };
  let lastKey = '';
  const socket = io({ transports: ['websocket', 'polling'] });

  // ------------------------------------------------------------ conexiune
  socket.on('connect', () => {
    $('#offline').style.display = 'none';
    socket.emit('hello', { role: 'phone' });
    const cred = LS.get('cred');
    if (cred && LS.get('18')) socket.emit('join', cred, (r) => { if (!r.ok) { ui.joinErr = r.error; LS.del('cred'); } render(true); });
  });
  socket.on('disconnect', () => { $('#offline').style.display = 'block'; });
  socket.on('state', (st) => { ST = st; ME = st.me || null; render(); });
  socket.on('kicked', () => { LS.del('cred'); ME = null; toast('Adminul te-a scos din joc.', true); render(true); });
  socket.on('ev', (e) => onEvent(e.name, e.data));
  socket.on('draw:stroke', (s) => { if (liveCanvas) U.drawStroke(liveCanvas.getContext('2d'), s, liveCanvas.width, liveCanvas.height); liveStrokes.push(s); });
  socket.on('draw:clear', () => { liveStrokes = []; if (liveCanvas) clearC(liveCanvas); });
  socket.on('draw:aspect', (d) => { if (ST && ST.round && d && d.a) { ST.round.drawAspect = d.a; if (!ME || !ME.isPerformer) render(true); } });

  function act(type, data) {
    return new Promise((res) => socket.emit('act', Object.assign({ type }, data || {}), (r) => { if (!r || !r.ok) toast((r && r.error) || 'Eroare', true); res(r || {}); }));
  }
  function toast(msg, isErr) {
    const d = document.createElement('div'); d.textContent = msg; if (isErr) d.className = 'e';
    $('#toast').appendChild(d); setTimeout(() => d.remove(), isErr ? 3500 : 2500);
  }
  function vibrate(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} }
  function onEvent(name, d) {
    if (!ME) return;
    if (name === 'insigna') { toast(d.insigna.emoji + ' ' + d.nick + ': ' + d.insigna.nume); if (d.nick === ME.nick) vibrate([60, 40, 60]); }
    if (name === 'claim') vibrate(120);
    if (name === 'gresit') toast('❌ ' + d.nick + ' a greșit!' + (d.toti ? ' PARTIKIPĂ e liber din nou.' : ''));
    if (name === 'bonus') { toast('⭐ RUNDĂ BONUS pentru ' + ((team(d.teamId) || {}).nume || '') + '! PARTIKIPĂ pentru toți.'); vibrate([80, 50, 80]); }
    if (name === 'mod-ales') toast('👉 ' + d.nick + ' a ales ' + d.mode);
  }

  // ------------------------------------------------------------ randare
  function team(id) { return ST && U.teamById(ST, id); }
  function player(id) { return ST && U.playerById(ST, id); }
  function myTeam() { return ME && ME.teamId ? team(ME.teamId) : null; }
  function myCoin(size) { const t = myTeam(); return U.coin(t ? t.culoare : '#6b6478', U.initial(ME), size || 38); }

  function render(force) {
    const gate = !LS.get('18');
    let key, html, scroll = false;
    if (gate) { key = 'gate'; html = viewGate(); renderTop(false); renderTabs(false); }
    else if (!ME) { key = 'join:' + ui.joinErr + ':' + ui.sym; html = viewJoin(); renderTop(false); renderTabs(false); }
    else {
      renderTop(true); renderTabs(true);
      const v = tab === 'clasament' ? viewLeaderboard() : tab === 'admin' && ME.isAdmin ? viewAdmin() : tab === 'eu' ? viewMe() : viewGame();
      key = v.key; html = v.html; scroll = tab !== 'joc';
    }
    key += ':' + scroll + ':' + ui.reportOpen;
    if (force || key !== lastKey) {
      const saved = saveInputs();
      const m = $('#main');
      m.className = scroll ? 'scroll' : 'fit';
      m.innerHTML = '<div class="view" id="view">' + html + '</div>' + (ui.reportOpen && ST && ST.round && ST.round.card ? reportSheet() : ''); lastKey = key;
      restoreInputs(saved); mountDynamic(); fitView();
    }
    renderDrawOverlay();
    updateLive();
    ytSync();
  }
  // ------------------------------------------------------------ totul pe un singur ecran (fără scroll)
  function sizeFlex() {
    document.querySelectorAll('#view .flexfit').forEach((slot) => {
      const inner = slot.firstElementChild; if (!inner) return;
      const a = +slot.dataset.aspect || 1, maxW = +slot.dataset.maxw || 9999;
      inner.style.width = '10px'; // ca slotul să-și ia înălțimea liberă
      const w = Math.max(40, Math.min(slot.clientWidth, slot.clientHeight * a, maxW));
      inner.style.width = Math.floor(w) + 'px';
      if (inner.classList.contains('dtb-card')) DTB.fit(inner);
    });
  }
  function fitView() {
    const v = document.getElementById('view'), m = $('#main'); if (!v) return;
    v.style.zoom = ''; v.style.height = '';
    if (m.classList.contains('scroll')) return;
    const H = m.clientHeight; let z = 1;
    v.style.height = H + 'px'; sizeFlex();
    for (let i = 0; i < 5; i++) {
      const need = v.scrollHeight, have = v.clientHeight;
      if (need <= have + 1) break;
      z = Math.max(0.75, z * have / need * 0.99);
      v.style.zoom = z; v.style.height = (H / z) + 'px'; sizeFlex();
    }
    v.dataset.zoom = z.toFixed(3);
  }
  window.addEventListener('resize', () => { fitView(); sizeDrawCanvas(); ytPlace(); });
  function saveInputs() { const o = {}; document.querySelectorAll('#main input[id],#main textarea[id]').forEach((e) => { o[e.id] = { v: e.value, f: document.activeElement === e }; }); return o; }
  function restoreInputs(o) { Object.keys(o).forEach((id) => { const e = document.getElementById(id); if (e && e.type !== 'hidden') { if (!e.value) e.value = o[id].v; if (o[id].f) e.focus(); } }); }

  function renderTop(show) {
    if (!show) { $('#top').innerHTML = '<div class="logo">DU-TE <b>BĂ!</b></div>'; return; }
    const t = myTeam();
    const h = '<div class="logo">DU-TE <b>BĂ!</b></div><div class="me"><div>' + esc(ME.nick) + (ME.isAdmin ? ' <span class="badge-adm">ADMIN</span>' : '') +
      '<small>' + (t ? '<span style="color:' + t.culoare + '">' + esc(t.nume) + '</span>' + (ST.phase !== 'lobby' ? ' · ' + (t.pos === 0 ? 'START' : 'pătr. ' + t.pos) : '') : 'fără echipă') + '</small></div>' + myCoin(30) + '</div>';
    if ($('#top')._h !== h) { $('#top').innerHTML = h; $('#top')._h = h; }
  }
  function renderTabs(show) {
    const hd = $('#tabhandle');
    if (!show) { $('#tabs').innerHTML = ''; hd.style.display = 'none'; document.body.classList.remove('tabs-open'); return; }
    hd.style.display = '';
    const reps = ME.isAdmin && ST.admin ? ST.admin.rapoarte.filter((r) => !r.inService).length : 0;
    const tabs = [['joc', '🎲', 'Joc'], ['clasament', '🏆', 'Clasament'], ['eu', '😎', 'Eu']];
    if (ME.isAdmin) tabs.push(['admin', '🛠️', 'Admin' + (reps ? '<span class="dot">' + reps + '</span>' : '')]);
    const h = tabs.map((t) => '<button data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '"><i>' + t[1] + '</i>' + t[2] + '</button>').join('');
    if ($('#tabs')._h !== h) { $('#tabs').innerHTML = h; $('#tabs')._h = h; }
    const cur = tabs.find((t) => t[0] === tab) || tabs[0];
    const hh = '<span class="arr">' + (document.body.classList.contains('tabs-open') ? '▼' : '▲') + '</span> ' + cur[1] + ' MENIU' + (reps ? '<span class="dot">' + reps + '</span>' : '');
    if (hd._h !== hh) { hd.innerHTML = hh; hd._h = hh; }
  }
  function toggleTabs(open) {
    document.body.classList.toggle('tabs-open', open);
    renderTabs(true);
  }

  // ------------------------------------------------------------ ecrane de intrare
  function viewGate() {
    return '<div class="gate"><img class="cover-p gate-cover" src="/img/coperta-portret.png" alt="DU-TE BĂ! – Maidanu\' de hârjoneală">' +
      '<div><span class="big18">18+</span></div><div class="panel"><h3>Doar pentru adulți</h3><p>Jocul conține umor explicit, aluzii sexuale și limbaj de maidan. Intră doar dacă ai împlinit 18 ani și ești de acord cu asta.</p>' +
      '<button class="btn red" data-act="gate18">AM PESTE 18 ANI</button><button class="btn ghost" data-act="gateNo" style="color:#15131c;border-color:#15131c">Nu am 18 ani</button></div></div>';
  }
  function viewJoin() {
    const cred = LS.get('cred') || {};
    return '<div class="center join-cover"><img class="cover-p small" src="/img/coperta-portret.png" alt="DU-TE BĂ!"></div>' +
      '<div class="panel joinp"><h3>Intră pe maidan</h3>' + (ui.joinErr ? '<div class="err">' + esc(ui.joinErr) + '</div>' : '') +
      '<label for="nick">Porecla ta</label><input id="nick" maxlength="16" autocomplete="off" placeholder="ex. Oana" value="' + esc(cred.nick || '') + '">' +
      '<label for="pin">PIN de 4 cifre (ca să revii dacă ieși)</label><input id="pin" class="pin" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="••••">' +
      '<label>Simbol pe monedă (opțional)</label><div class="syms"><button class="none ' + (!ui.sym ? 'on' : '') + '" data-act="sym" data-v="">Fără (inițiala)</button>' +
      SYMS.map((s) => '<button class="' + (ui.sym === s ? 'on' : '') + '" data-act="sym" data-v="' + s + '">' + s + '</button>').join('') + '</div>' +
      '<label for="symc">…sau scrie-ți simbolul (1–2 caractere)</label><input id="symc" maxlength="4" autocomplete="off" placeholder="ex. 🦊 sau XO">' +
      '<button class="btn red" data-act="join">INTRĂ ÎN JOC</button><p class="muted center note">Adminul e mereu <b>Biggy</b> (porecla e rezervată, cu PIN).</p></div>';
  }

  // ------------------------------------------------------------ JOC
  function teamHead(t, perfNick, extra) {
    return '<div class="turninfo">' + U.coin(t.culoare, U.teamCoinLabel(ST, t), 40) + '<div><div class="t1" style="color:' + t.culoare + ';text-shadow:2px 2px 0 #000">' + esc(t.nume.toUpperCase()) + '</div><div class="t2">' + (perfNick ? 'joacă: ' + esc(perfNick) : '') + (extra || '') + '</div></div></div>';
  }
  function sqInfo(r) {
    return (r.square === 0 ? 'START' : 'pătrățica ' + r.square) + ' · cartonaș ' + (r.culoare === 'ALB' ? 'ALB' : 'NEGRU') + (r.icon ? ' · ' + r.icon : '');
  }
  function bonusBanner(r, small) {
    return r && r.bonus ? '<div class="bonus-ph' + (small ? ' sm' : '') + '">RUNDĂ BONUS!<small>PARTIKIPĂ pentru toți</small></div>' : '';
  }
  function cardSlot(maxw) { return '<div class="cardwrap flexfit" id="cardslot" data-aspect="' + (390 / 700) + '" data-maxw="' + (maxw || 760) + '"></div>'; }
  function viewGame() {
    const st = ST, r = st.round, ph = st.phase;
    if (ph === 'lobby') return ME.isAdmin ? viewBuilder() : viewLobbyWait();
    if (ph === 'order') {
      return { key: 'order', html: '<div class="panel"><h3>Ordinea echipelor</h3><p class="muted">Aleasă la întâmplare. Toate echipele pleacă de pe START.</p>' +
        st.order.map((id, i) => { const t = team(id); return '<div class="ord"><span class="n">#' + (i + 1) + '</span>' + U.coin(t.culoare, i + 1, 32) + '<span style="flex:1;min-width:0">' + esc(t.nume) + '<br><small class="muted">' + t.members.map((m) => esc((player(m) || {}).nick || '')).join(', ') + '</small></span></div>'; }).join('') +
        (ME.teamId ? '<button class="btn red" data-act="skipOrder">ÎNCEPEM!</button>' : '') + '</div>' };
    }
    if (ph === 'win') return viewWin();
    if (!r) return { key: 'none', html: '<p>Se încarcă…</p>' };
    const t = team(r.teamId), amPerf = ME.isPerformer, mine = ME.teamId === r.teamId;
    const head = bonusBanner(r) + '<div class="panel dark head">' + teamHead(t, r.performer) + '<p class="muted l sq">Runda ' + r.n + ' · ' + sqInfo(r) + '</p></div>';
    let key = ph + ':' + r.n + ':' + (amPerf ? 'P' : 'O') + ':' + (r.mode || '') + ':' + !!r.bonus;
    let h = '';
    if (ph === 'turn') {
      if (amPerf) {
        h = head + '<div class="panel center"><span class="tag">' + (r.bonus ? 'Joci din nou!' : 'E rândul tău!') + '</span><p>' +
          (r.bonus ? '<b>RUNDĂ BONUS!</b> Joci tot tu pentru echipă, dar ghicește oricine apasă primul PARTIKIPĂ. Adversar ghicește: +2 lor, +1 vouă.' : r.toti ? '<b>TOȚI JOACĂ!</b> Joci tu, iar toți ceilalți pot apăsa PARTIKIPĂ.' : r.forcedMode ? 'Pătrățică cu iconiță: modul e <b>' + esc(r.forcedMode) + '</b>.' : 'Trage un cartonaș ' + (r.culoare === 'ALB' ? 'ALB' : 'NEGRU') + '. Doar tu îl vezi.') +
          '</p><button class="btn red mega" data-act="draw">TRAGE CARTONAȘUL</button></div>';
      } else {
        h = head + '<div class="panel center"><p><b>' + esc(r.performer) + '</b> trage cartonașul…</p>' + (r.bonus ? '<p><b>RUNDĂ BONUS!</b> Ghicește oricine: pregătește degetul pentru PARTIKIPĂ!' + (mine ? '' : ' Dacă ghicești tu: +2 pentru echipa ta.') + '</p>' : mine ? '<p>Fii atent: ghicești pentru echipa ta!</p>' : r.toti ? '<p><b>TOȚI JOACĂ!</b> Pregătește degetul pentru PARTIKIPĂ!</p>' : '<p>Nu e rândul echipei tale. Poți valida răspunsurile și da note.</p>') + '</div>';
      }
      if (ME.isAdmin && !amPerf) h += '<button class="btn ghost" data-act="giveUp">Sari peste rundă (admin)</button>';
      return { key, html: h };
    }
    if (ph === 'choose') {
      if (amPerf) {
        h = bonusBanner(r, true) + '<div class="panel center tight"><span class="tag">Cartonaș Tip B</span><p>Alege modul: atinge un rând sau un buton. Cronometrul pornește după alegere.</p></div>' +
          cardSlot(800) + '<div class="pickbtns">' +
          ['MIMEAZĂ', 'DESENEAZĂ', 'EXPLICĂ'].map((m) => '<button class="btn ' + (m === 'MIMEAZĂ' ? 'red' : m === 'DESENEAZĂ' ? 'blue' : 'orange') + '" data-act="choose" data-mode="' + m + '">' + m + '</button>').join('') + '</div>';
      } else h = head + '<div class="panel center"><p><b>' + esc(r.performer) + '</b> a tras un cartonaș Tip B și alege modul: MIMEAZĂ, DESENEAZĂ sau EXPLICĂ.</p></div>';
      return { key, html: h };
    }
    if (ph === 'casti') return viewCasti(r, t, amPerf, mine, head, key);
    if (ph === 'countdown') {
      if (amPerf) h = bonusBanner(r, true) + '<div class="mega-wait"><div class="tag">Pornim în…</div><div class="big js-cd">' + r.countdown + '</div></div>' + cardSlot(800);
      else h = head + '<div class="mega-wait">' + U.modeBadge(r.mode) + '<div class="big js-cd">' + r.countdown + '</div><p>' + (r.bonus ? 'RUNDĂ BONUS – pregătiți PARTIKIPĂ!' : r.toti ? 'TOȚI JOACĂ – pregătiți PARTIKIPĂ!' : mine ? 'Echipa ta ghicește!' : 'Ghicește ' + esc(t.nume) + '.') + '</p></div>';
      return { key, html: h };
    }
    if (ph === 'play') return viewPlay(r, t, amPerf, mine, head);
    if (ph === 'result') return viewResult(r, t, amPerf);
    return { key: 'x', html: '' };
  }

  // ------------------------------------------------------------ FREDONEAZĂ cu căști
  function ytSlotHtml(note) { return '<div class="ytslot" id="ytslot"></div>' + (note ? '<p class="center muted l yt-note">' + note + '</p>' : ''); }
  function stopSingHtml(r) {
    return '<div class="stopsing">STOP! NU MAI CÂNTA!<small>' + esc(r.claim.nick) + ' a apăsat ' + (r.claim.via === 'partikipa' ? 'PARTIKIPĂ' : 'AM GHICIT') + '. Ascultă răspunsul.</small></div>';
  }
  function viewCasti(r, t, amPerf, mine, head, key) {
    key += ':' + (r.casti || '-') + ':' + YT.ready + YT.failed;
    let h = '';
    if (!amPerf) {
      h = head + '<div class="mega-wait">' + U.modeBadge('FREDONEAZĂ') + '<p><b>' + esc(r.performer) + '</b> ' + (r.casti === 'asteapta' ? 'își pune căștile… Cronometrul pornește când e gata.' : 'alege: cu căști sau fără căști.') + '</p><p class="muted l">' + (r.toti ? 'TOȚI JOACĂ – pregătiți PARTIKIPĂ!' : mine ? 'Echipa ta ghicește!' : 'Ghicește ' + esc(t.nume) + '.') + '</p></div>';
      if (ME.isAdmin) h += '<button class="btn ghost" data-act="giveUp">Sari peste rundă (admin)</button>';
      return { key, html: h };
    }
    const hasVid = !!(r.card && r.card.youtube);
    if (r.casti === 'asteapta') {
      h = bonusBanner(r, true) + '<div class="panel center tight casti-p"><div class="casti-ico">🎧</div><h3>Conectează căștile</h3><p>Pune căștile (Bluetooth sau cu fir) și apasă butonul. Melodia pornește aici, în telefon, iar cronometrul pornește în aceeași clipă.</p></div>' +
        ytSlotHtml(YT.failed ? '<b>Melodia nu pornește pe acest telefon.</b> Joacă fără căști.' : '') +
        (YT.failed ? '' : '<button class="btn red mega" data-act="castiGata" ' + (YT.ready ? '' : 'disabled') + '>' + (YT.ready ? 'AM PUS CĂȘTILE' : 'Se încarcă melodia…') + '</button>') +
        '<button class="btn ' + (YT.failed ? 'red' : 'ghost') + '" data-act="casti" data-on="0">Fără căști</button>';
      return { key, html: h };
    }
    h = bonusBanner(r, true) + '<div class="panel center tight"><span class="tag">FREDONEAZĂ</span><p>Cum cânți melodia?</p></div>' +
      (hasVid ? '<button class="btn purple mega casti-btn" data-act="casti" data-on="1">🎧 Conectează căștile<small>melodia cântă în telefon, tu cânți cu ea</small></button>' : '<p class="center muted l">Melodia asta nu are video, se joacă doar fără căști.</p>') +
      '<button class="btn white mega casti-btn" data-act="casti" data-on="0">🎤 Fără căști<small>vezi versul și titlul, fredonezi din cap</small></button>' +
      '<p class="center muted l hint">Doar tu vezi melodia. Pe TV nu apare.</p>';
    return { key, html: h };
  }

  function timerHtml() { return '<div class="timer js-time"></div><div class="tbar"><i class="js-tbar"></i></div>'; }
  function claimHtml(r, amPerf) {
    const c = r.claim; if (!c) return '';
    if (c.playerId === ME.id) {
      return '<div class="claim"><div class="q">Spune răspunsul cu voce tare! 🗣️</div><div class="votes">Validare: ' + c.yes.length + '/2 „Corect” (inclusiv tu)' + (c.no.length ? ' · ' + c.no.length + ' „Greșit”' : '') + '</div><button class="btn white small" data-act="cancelClaim">Am greșit, retrag</button></div>';
    }
    const voted = c.yesIds.includes(ME.id) || c.noIds.includes(ME.id);
    return '<div class="claim"><div class="q">' + esc(c.nick) + (c.via === 'partikipa' ? ' a apăsat PARTIKIPĂ!' : ' zice că a ghicit!') + ' Corect?</div>' +
      (voted ? '<div class="votes">Ai votat. ' + c.yes.length + '/2 „Corect”</div>' :
        '<div class="row"><button class="btn green small" data-act="vote" data-ok="1">✔ CORECT</button><button class="btn red small" data-act="vote" data-ok="0">✖ GREȘIT</button></div><div class="votes">Validare: ' + c.yes.length + '/2' + (amPerf ? ' · „Greșit” de la tine respinge imediat' : '') + '</div>') + '</div>';
  }
  function starsHtml(r) {
    return '<div class="stars">' + [1, 2, 3, 4, 5].map((n) => '<button class="' + (r.myRating >= n ? 'on' : '') + '" data-act="rate" data-n="' + n + '" aria-label="Nota ' + n + '">⭐</button>').join('') + '</div>';
  }
  function ratingHtml(r) {
    if (ME.isPerformer || !r.mode) return '';
    return '<div class="ratebox"><span>Notează-l pe ' + esc(r.performer) + '</span>' + starsHtml(r) + '</div>';
  }
  function viewPlay(r, t, amPerf, mine, head) {
    const c = r.claim;
    let key = 'play:' + r.n + ':' + (amPerf ? 'P' : 'O') + ':' + (r.casti || '') + ':' + (c ? c.playerId + c.yes.length + c.no.length + (c.yesIds.includes(ME.id) || c.noIds.includes(ME.id)) : '-') + ':' + r.locked.join(',') + ':' + r.myRating + ':' + (r.drawAspect || 1);
    let h = '';
    if (amPerf) {
      h = bonusBanner(r, true) + (c && r.mode === 'FREDONEAZĂ' ? stopSingHtml(r) : '') + claimHtml(r, amPerf) + timerHtml();
      if (r.mode === 'FREDONEAZĂ' && r.casti === 'on') h += ytSlotHtml(c ? '⏸ Melodia e pe pauză cât se validează răspunsul.' : '🎧 Melodia cântă în căști. Cântă odată cu ea! <button class="linkbtn" data-act="ytPlay">Nu se aude? ▶ Pornește melodia</button>');
      h += cardSlot(800);
      if (r.mode === 'DESENEAZĂ') h += '<button class="btn blue" data-act="drawOpen">✏️ ÎNAPOI LA DESEN</button>';
      h += '<p class="center muted l hint">' + (r.toti ? (r.bonus ? 'RUNDĂ BONUS: ' : 'TOȚI JOACĂ: ') + 'oricine poate apăsa PARTIKIPĂ.' : r.solo ? 'Joci singur(ă): orice adversar poate ghici. Nu spune cuvântul!' : 'Ghicește doar echipa ta. Nu spune cuvântul de pe cartonaș!') + '</p>';
      h += '<button class="btn ghost" data-act="giveUp">Ne dăm bătuți</button>';
      return { key, html: h };
    }
    h = head + (c ? claimHtml(r, false) : '') + '<div class="tline">' + (r.mode ? U.modeBadge(r.mode) : '') + '<div class="tcol">' + timerHtml() + '</div></div>';
    const isDraw = r.mode === 'DESENEAZĂ';
    if (isDraw) h += '<div class="live-mini flexfit" id="liveslot" data-aspect="' + (r.drawAspect || 1) + '"></div>';
    let a = '';
    if (c) { /* validarea e afișată sus */ }
    else if (r.toti) {
      const locked = r.locked.includes(ME.id);
      if (!ME.teamId) a = '<p class="center">Ești spectator: poți doar valida și da note.</p>';
      else a = '<button class="btn partikipa' + (isDraw ? ' sm' : '') + '" data-act="claim" data-via="partikipa" ' + (locked ? 'disabled' : '') + '>PARTIKIPĂ</button>' + (locked ? '<p class="center">Ai greșit runda asta. Lasă-i pe ceilalți.</p>' : '<p class="center hint">' + (r.bonus && !mine ? 'Ghicești tu: +2 pentru echipa ta, +1 pentru ' + esc(t.nume) + '.' : 'Primul care apasă răspunde. Validează oricare 2 jucători.') + '</p>');
    } else if (mine || r.solo) {
      a = '<button class="btn red mega" data-act="claim" data-via="ghicit">AM GHICIT!</button>' + (r.solo && !mine ? '<p class="center hint">' + esc(r.performer) + ' joacă singur(ă): poți ghici și tu! +1 echipei tale și +1 pentru ' + esc(t.nume) + '.</p>' : '<p class="center hint">Spune răspunsul cu voce tare, apoi apasă. Validează oricare 2 jucători.</p>');
    } else {
      a = '<div class="panel center"><p>Ghicește <b style="color:' + t.culoare + '">' + esc(t.nume) + '</b>. Tu validezi când cineva zice că a ghicit.</p></div>';
    }
    h += '<div class="actarea' + (isDraw ? ' compact' : '') + '">' + a + '</div>' + ratingHtml(r);
    return { key, html: h };
  }
  function drawWhat() {
    const r = ST.round, card = r.card; if (!card) return '';
    if (card.tip === 'A') return DTB._splitAnswer(card.text).q;
    const b = DTB._parseB(card.text); return b ? b['DESENEAZĂ'].join(' · ') : card.text;
  }
  const COLS = ['#111111', '#e8261f', '#1f6bff', '#18b24a', '#ff8a00', '#9b30ff', '#ff4fa3', '#7a4a1e'];
  function toolsHtml() {
    return '<div class="dov-cols">' + COLS.map((c) => '<button class="col ' + (draw.color === c && !draw.eraser ? 'on' : '') + '" style="--c:' + c + '" data-act="dcolor" data-c="' + c + '" aria-label="Culoare"></button>').join('') + '</div>' +
      '<div class="dov-tb"><button class="tb ' + (draw.size === 0.008 && !draw.eraser ? 'on' : '') + '" data-act="dsize" data-s="0.008" title="Subțire" aria-label="Subțire">●</button><button class="tb big ' + (draw.size === 0.018 && !draw.eraser ? 'on' : '') + '" data-act="dsize" data-s="0.018" title="Gros" aria-label="Gros">⬤</button>' +
      '<button class="tb ' + (draw.eraser ? 'on' : '') + '" data-act="deraser" title="Gumă" aria-label="Gumă">🧽</button><button class="tb" data-act="dundo" title="Anulează" aria-label="Anulează">↶</button><button class="tb red" data-act="dclear" title="Șterge tot" aria-label="Șterge tot">🗑️</button></div>';
  }
  function viewResult(r, t, amPerf) {
    const o = r.outcome || {};
    const up = ST.upcoming || null;
    const nt = up ? team(up.teamId) : null;
    const canNext = ME.isAdmin || amPerf || (up && ME.id === up.performerId);
    let key = 'result:' + r.n + ':' + r.myRating + ':' + ui.motive.join('|') + ':' + r.raportat + ':' + r.inService + ':' + ui.reportSent + ':' + canNext + ':' + JSON.stringify(up);
    let h = '<div class="panel outcome">';
    if (o.type === 'nimeni') h += '<div class="h">NIMENI!</div><div class="scold">' + esc(o.mesaj) + '</div><p>Nu se mișcă nimeni.</p>';
    else if (o.type === 'ghicit-adversar') h += '<div class="h">GHICIT!</div><p><b>' + esc(o.guesserNick) + '</b> (' + esc(team(o.guesserTeam).nume) + ') a ghicit: +1 pentru echipa lui și +1 pentru ' + esc(t.nume) + '.</p>';
    else if (o.type === 'furat') h += '<div class="h">FURAT!</div><p><b>' + esc(o.guesserNick) + '</b> (' + esc(team(o.guesserTeam).nume) + ') a ghicit' + (r.bonus ? ' în RUNDA BONUS' : '') + ': +2 pentru ei, +1 pentru ' + esc(t.nume) + '.</p>';
    else if (o.type === 'ghicit') h += '<div class="h">GHICIT!</div><p><b>' + esc(o.guesserNick) + '</b> a ghicit. ' + esc(t.nume) + ' avansează o pătrățică.</p>';
    else h += '<div class="h">SĂRIT</div><p>Runda a fost sărită.</p>';
    (o.moves || []).filter((m) => m.tip === 'impins').forEach((m) => { h += '<p>⬅️ ' + esc(team(m.teamId).nume) + ' a fost împinsă înapoi la ' + (m.to === 0 ? 'START' : m.to) + '.</p>'; });
    h += '</div>';
    if (up && up.bonus && nt) h += '<div class="bonus-ph sm">URMEAZĂ RUNDA BONUS!<small>tot ' + esc(nt.nume) + ' · PARTIKIPĂ pentru toți</small></div>';
    if (r.card) h += cardSlot(400);
    const rate = !ME.isPerformer && r.mode;
    if (r.card || rate) {
      h += '<div class="resrow">' + (rate ? '<div class="ratebox in"><span>Notează-l pe ' + esc(r.performer) + '</span>' + starsHtml(r) + '</div>' : '<div style="flex:1"></div>');
      if (r.card) {
        h += ui.reportSent === r.n ? '<span class="iconbtn done" title="Raport trimis" aria-label="Raport trimis">✔</span>' :
          '<button class="iconbtn" data-act="reportOpen" title="Raportează cartonașul" aria-label="Raportează cartonașul">🚩</button>';
        if (ME.isAdmin) h += '<button class="iconbtn ' + (r.inService ? 'on' : '') + '" data-act="service" data-key="' + esc(r.key) + '" data-on="' + (r.inService ? 0 : 1) + '" title="' + (r.inService ? 'În service (atinge ca să scoți)' : 'Trimite în service') + ' · raportat de ' + r.raportat + ' ori" aria-label="' + (r.inService ? 'Scoate din service' : 'Trimite în service') + '">🔧' + (r.raportat ? '<i>' + r.raportat + '</i>' : '') + '</button>';
      }
      h += '</div>';
    }
    if (canNext) h += '<button class="btn red" data-act="next">' + (up && up.bonus ? 'RUNDA BONUS ▶' : 'URMĂTOAREA RUNDĂ ▶') + '</button>';
    else h += '<p class="center muted l hint">Urmează ' + (up && up.bonus ? 'RUNDA BONUS pentru ' : '') + (nt ? esc(nt.nume) : '') + '. O pornește adminul sau cine urmează.</p>';
    return { key, html: h };
  }
  function reportSheet() {
    const r = ST.round;
    return '<div class="sheet-bg" data-act="reportOpen"></div><div class="sheet" role="dialog" aria-label="Raportează cartonașul"><h3>🚩 Raportează cartonașul</h3><div class="chips">' + MOTIVE.map((m) => '<button class="' + (ui.motive.includes(m) ? 'on' : '') + '" data-act="motiv" data-m="' + esc(m) + '">' + esc(m) + '</button>').join('') + '</div>' +
      '<textarea id="repText" maxlength="160" placeholder="Motiv scurt (opțional)"></textarea><div class="row"><button class="btn red small" data-act="reportSend">Trimite</button><button class="btn white small" data-act="reportOpen">Renunț</button></div>' +
      (ME.isAdmin ? '<p class="muted" style="font-size:13px">Admin: raportat de ' + r.raportat + ' ori. Cu 🔧 îl trimiți în service (nu mai apare în joc).</p>' : '') + '</div>';
  }
  function viewWin() {
    const w = team(ST.winner);
    const teams = ST.teams.slice().sort((a, b) => b.pos - a.pos || b.puncte - a.puncte);
    const h = '<div class="panel center winp"><div class="title" style="color:' + w.culoare + '">' + esc(w.nume.toUpperCase()) + ' A CÂȘTIGAT!</div><div class="wincoin">' + U.coin(w.culoare, '🏆', 64) + '</div><p>Jocul se resetează în <b class="js-reset">' + ST.resetIn + '</b> s. Echipele rămân, pozițiile revin la START.</p></div>' +
      (ST.round ? ratingHtml(ST.round) : '') +
      '<div class="panel tight"><div class="mini-lb">' + teams.map((t, i) => '<div class="ml"><span class="n">' + (i + 1) + '.</span>' + U.coin(t.culoare, U.teamCoinLabel(ST, t), 26) + '<span class="nm">' + esc(t.nume) + '</span><span class="v">' + (t.pos >= 48 ? 'FINISH' : t.pos === 0 ? 'START' : t.pos) + ' · ' + t.puncte + ' p</span></div>').join('') + '</div>' +
      '<div class="mini-top">' + ST.leaderboard.slice(0, 3).map((p, i) => '<span>' + ['🥇', '🥈', '🥉'][i] + ' ' + esc(p.nick) + ' <b>' + p.puncte + '</b></span>').join('') + '</div><p class="muted center" style="font-size:12px;margin:2px 0 0">Clasamentul complet e în meniu (🏆).</p></div>' +
      (ME.isAdmin ? '<button class="btn red" data-act="newGame">JOC NOU ACUM</button>' : '');
    return { key: 'win:' + (ST.round ? ST.round.myRating : '') + ':' + JSON.stringify(ST.leaderboard.map((p) => p.puncte + p.insigne.length)), html: h };
  }
  function viewLobbyWait() {
    const t = myTeam();
    let h = '<div class="panel center tight"><span class="tag">Ești pe maidan!</span><p>Salut, <b>' + esc(ME.nick) + '</b>! ' + (t ? 'Ești în <b style="color:' + t.culoare + '">' + esc(t.nume) + '</b>.' : 'Așteaptă ca adminul să te pună într-o echipă.') + '</p><p class="muted">Adminul e mereu <b>Biggy</b>: el face echipele și pornește jocul.</p>' +
      (ST.biggyPresent ? '' : '<div class="err">Biggy nu e conectat. Fără Biggy nu pornește jocul.</div>') + '</div>';
    h += teamsListHtml();
    return { key: 'lw:' + JSON.stringify([ST.players, ST.teams.map((x) => x.members), ST.biggyPresent]), html: h };
  }
  function teamsListHtml() {
    let h = '<div class="tlist">';
    ST.teams.forEach((t) => {
      h += '<div class="tl" style="--tc:' + t.culoare + '"><b style="color:' + t.culoare + '">' + esc(t.nume) + '</b> ' +
        (t.members.map((id) => { const p = player(id); return p ? '<span class="pc' + (p.online ? '' : ' off') + '">' + U.coin(t.culoare, U.initial(p), 20) + esc(p.nick) + (p.admin ? ' 👑' : '') + '</span>' : ''; }).join('') || '<span class="muted">goală</span>') + '</div>';
    });
    const free = ST.players.filter((p) => !p.teamId);
    if (free.length) h += '<div class="tl" style="--tc:#6b6478"><b>Fără echipă</b> ' + free.map((p) => '<span class="pc' + (p.online ? '' : ' off') + '">' + U.coin('#6b6478', U.initial(p), 20) + esc(p.nick) + (p.admin ? ' 👑' : '') + '</span>').join('') + '</div>';
    return h + '</div>';
  }
  function viewBuilder() {
    const n = ST.teams.length;
    let h = '<div class="panel tight"><h3>Fă echipele</h3><p class="muted">2–6 echipe, fiecare cu 1–5 jucători.</p><div class="row"><div class="countpick">' +
      [2, 3, 4, 5, 6].map((k) => '<button class="' + (n === k ? 'on' : '') + '" data-act="teamCount" data-n="' + k + '">' + k + '</button>').join('') + '</div>' +
      '<button class="btn white small shuf" data-act="shuffle" title="Împarte aleator" aria-label="Împarte aleator">🎲</button></div></div>';
    if (n) {
      h += '<div class="plist">' + ST.players.map((p) => {
        const pt = p.teamId ? team(p.teamId) : null;
        return '<div class="pl' + (p.online ? '' : ' off') + '">' + U.coin(pt ? pt.culoare : '#6b6478', U.initial(p), 26) + '<span class="nm">' + esc(p.nick) + (p.admin ? '<span class="badge-adm">ADMIN</span>' : '') + '</span><span class="tchips">' +
          ST.teams.map((t) => '<button class="tchip ' + (p.teamId === t.id ? 'on' : '') + '" style="--tc:' + t.culoare + '" title="' + esc(t.nume) + '" data-act="assign" data-p="' + p.id + '" data-t="' + t.id + '"></button>').join('') +
          '<button class="tchip none ' + (!p.teamId ? 'on' : '') + '" data-act="assign" data-p="' + p.id + '" data-t="">–</button></span>' + (p.admin ? '' : '<button class="xbtn" data-act="remove" data-p="' + p.id + '" title="Scoate" aria-label="Scoate">✖</button>') + '</div>';
      }).join('') + '</div>';
      h += '<div class="tsum">' + ST.teams.map((t) => '<span style="--tc:' + t.culoare + '"><i></i>' + esc(t.nume) + ' (' + t.members.length + ')</span>').join('') + '</div>';
    }
    h += (ST.teamError && n ? '<div class="err">' + esc(ST.teamError) + '</div>' : '') +
      '<button class="btn red" data-act="start" ' + (!n || ST.teamError ? 'disabled' : '') + '>PORNEȘTE JOCUL</button>' + (!n ? '<p class="center muted l">Alege întâi câte echipe sunt.</p>' : '');
    return { key: 'builder:' + JSON.stringify([ST.players, ST.teams.map((x) => x.members), ST.teamError]), html: h };
  }

  // ------------------------------------------------------------ clasament, eu, admin
  function lbHtml() {
    const teams = ST.teams.slice().sort((a, b) => b.pos - a.pos);
    let h = '<div class="panel"><h3>Echipe</h3><table class="lbtable"><tr><th></th><th>Echipa</th><th style="text-align:right">Poziție</th><th style="text-align:right">Puncte</th></tr>' +
      teams.map((t) => '<tr><td>' + U.coin(t.culoare, U.teamCoinLabel(ST, t), 28) + '</td><td>' + esc(t.nume) + '</td><td class="n">' + (t.pos === 0 ? 'START' : t.pos >= 48 ? 'FINISH' : t.pos) + '</td><td class="n">' + t.puncte + '</td></tr>').join('') + '</table></div>';
    h += '<div class="panel"><h3>Jucători</h3><table class="lbtable"><tr><th></th><th>Jucător</th><th style="text-align:right">Pct</th><th style="text-align:right">Ghic.</th><th style="text-align:right">Notă</th></tr>' +
      ST.leaderboard.map((p, i) => { const t = team(p.teamId); return '<tr><td>' + U.coin(t ? t.culoare : '#6b6478', U.initial(p), 28) + '</td><td>' + (i + 1) + '. ' + esc(p.nick) + '<div class="bdgs">' + p.insigne.map((b) => '<span title="' + esc(b.nume) + '">' + b.emoji + '</span>').join('') + '</div></td><td class="n">' + p.puncte + '</td><td class="n">' + p.ghiciri + '</td><td class="n">' + (p.medie != null ? '★' + p.medie + '<br><small class="muted">' + p.nrNote + ' note</small>' : '–') + '</td></tr>'; }).join('') +
      '</table><p class="muted" style="font-size:13px">Puncte: +1 când ghicești, +1 când cartonașul tău e ghicit. Nota medie e din notele 1–5 primite ca performer.</p></div>';
    return h;
  }
  function viewLeaderboard() { return { key: 'lb:' + JSON.stringify([ST.leaderboard, ST.teams.map((t) => [t.pos, t.puncte])]), html: lbHtml() }; }
  function viewMe() {
    const s = ME.stats, t = myTeam();
    const all = window.__INSIGNE || [];
    let h = '<div class="panel center">' + myCoin(80) + '<div class="title" style="color:#15131c;text-shadow:none;margin-top:10px">' + esc(ME.nick) + '</div><p>' + (t ? '<b style="color:' + t.culoare + '">' + esc(t.nume) + '</b>' : 'Fără echipă') + (ME.isAdmin ? ' · ADMIN' : '') + '</p>' +
      '<div class="kv" style="text-align:left;max-width:280px;margin:10px auto"><span>Puncte</span><b>' + s.puncte + '</b><span>Ghiciri</span><b>' + s.ghiciri + '</b><span>Runde jucate</span><b>' + s.runde + '</b><span>Runde ca performer</span><b>' + s.rundePerformer + '</b><span>Note primite</span><b>' + Object.keys(s.note).length + '</b></div></div>';
    const mine = (ST.leaderboard.find((p) => p.id === ME.id) || { insigne: [] }).insigne;
    h += '<div class="panel"><h3>Insignele tale</h3>' + (mine.length ? '<div class="allbadges">' + mine.map((b) => '<div class="bd"><span class="e">' + b.emoji + '</span><div><b>' + esc(b.nume) + '</b><span>' + esc(b.desc) + '</span></div></div>').join('') + '</div>' : '<p class="muted">Încă nimic. Joacă o rundă și apare prima!</p>') + '</div>';
    h += '<div class="panel"><h3>Mesaj pentru admin</h3><p class="muted">Idei, reclamații, ce te-a făcut să râzi. Doar adminul vede.</p><textarea id="fbText" maxlength="500" placeholder="Scrie aici…"></textarea><button class="btn small" data-act="feedback">Trimite</button></div>';
    h += '<button class="btn ghost" data-act="logout">Ieși de pe acest telefon</button><p class="center muted l" style="font-size:13px">Revii oricând cu aceeași poreclă și același PIN.</p>';
    return { key: 'me:' + JSON.stringify([s, mine.length, t && t.id, ME.isAdmin]), html: h };
  }
  function viewAdmin() {
    const A = ST.admin; if (!A) return { key: 'na', html: '' };
    const secs = [['rapoarte', 'Raportate'], ['service', 'Service'], ['feedback', 'Mesaje'], ['stat', 'Statistici'], ['jucatori', 'Jucători']];
    let h = '<div class="chips">' + secs.map((s) => '<button class="' + (ui.adminSec === s[0] ? 'on' : '') + '" data-act="asec" data-s="' + s[0] + '">' + s[1] + '</button>').join('') + '</div>';
    const S = ui.adminSec;
    if (S === 'rapoarte') {
      h += '<div class="panel"><h3>Cartonașe raportate</h3>' + (A.rapoarte.length ? A.rapoarte.map((r) => '<div class="rep"><div class="tx">' + esc(r.text) + '</div><div class="meta">' + r.culoare + ' · Tip ' + r.tip + ' · ' + esc(r.mod) + ' · raportat de ' + r.nr + ' ori</div><ul>' + r.motive.map((m) => '<li>' + esc(m) + '</li>').join('') + '</ul>' +
        '<button class="switch ' + (r.inService ? 'on' : '') + '" style="margin-top:8px" data-act="service" data-key="' + esc(r.key) + '" data-on="' + (r.inService ? 0 : 1) + '">' + (r.inService ? '✔ În service' : '🔧 Adaugă în service') + '</button></div>').join('') : '<p class="muted">Niciun cartonaș raportat.</p>') + '</div>';
    } else if (S === 'service') {
      h += '<div class="panel"><h3>Service</h3><p class="muted">Cartonașele de aici nu mai apar în joc până le scoți.</p>' + (A.service.length ? A.service.map((r) => '<div class="rep"><div class="tx">' + esc(r.text) + '</div><div class="meta">' + r.culoare + ' · Tip ' + r.tip + ' · ' + esc(r.mod) + '</div>' + (r.motive && r.motive.length ? '<ul>' + r.motive.map((m) => '<li>' + esc(m) + '</li>').join('') + '</ul>' : '') +
        '<button class="switch" style="margin-top:8px" data-act="service" data-key="' + esc(r.key) + '" data-on="0">Scoate din service</button></div>').join('') : '<p class="muted">Lista e goală.</p>') + '</div>';
    } else if (S === 'feedback') {
      h += '<div class="panel"><h3>Mesaje de la jucători</h3>' + (A.feedback.length ? A.feedback.map((f) => '<div class="rep"><div class="tx">' + esc(f.text) + '</div><div class="meta">' + esc(f.de) + ' · ' + new Date(f.la).toLocaleString('ro-RO') + '</div></div>').join('') : '<p class="muted">Niciun mesaj.</p>') + '</div>';
    } else if (S === 'stat') {
      const s = A.statistici;
      h += '<div class="panel"><h3>Statistici</h3><div class="kv"><span>Jocuri terminate</span><b>' + s.jocuri + '</b><span>Runde jucate (total)</span><b>' + s.totalRunde + '</b><span>Runde ghicite</span><b>' + s.totalGhicite + (s.totalRunde ? ' (' + Math.round(s.totalGhicite / s.totalRunde * 100) + '%)' : '') + '</b><span>Cartonașe folosite în jocul curent</span><b>' + A.folositeInJoc + ' / ' + A.totalCartonase + '</b></div>' +
        '<h3 style="margin-top:12px">Pe moduri</h3><div class="kv">' + Object.keys(s.moduri).map((m) => '<span>' + esc(m) + '</span><b>' + s.moduri[m].ghicit + '/' + s.moduri[m].jucat + '</b>').join('') + '</div>' +
        '<h3 style="margin-top:12px">Cele mai greu de ghicit</h3>' + (s.ceaMaiGrele.map((c) => '<div class="rep"><div class="tx">' + esc(c.text) + '</div><div class="meta">ghicit ' + c.ghicit + '/' + c.jucat + '</div></div>').join('') || '<p class="muted">–</p>') +
        '<h3 style="margin-top:12px">Cele mai apreciate</h3>' + (s.celeMaiApreciate.map((c) => '<div class="rep"><div class="tx">' + esc(c.text) + '</div><div class="meta">★ ' + c.medie + ' din ' + c.notaNr + ' note</div></div>').join('') || '<p class="muted">–</p>') +
        '<h3 style="margin-top:12px">Jocul curent</h3>' + (s.jocCurent.istoric.map((l) => '<div class="meta">R' + l.n + ' · ' + esc(l.team || '') + ' · ' + esc(l.perf) + ' · ' + esc(l.mode || '') + ' · ' + ({ ghicit: 'ghicit de ' + (l.guesser || ''), furat: 'furat de ' + (l.guesser || ''), nimeni: 'nimeni', sarit: 'sărit' }[l.outcome] || l.outcome) + '</div>').join('') || '<p class="muted">–</p>') +
        '<h3 style="margin-top:12px">Ultimele jocuri</h3>' + (s.ultimeleJocuri.map((j) => '<div class="meta">' + new Date(j.sfarsit).toLocaleString('ro-RO') + ' · ' + esc(j.castigator) + ' · ' + j.runde + ' runde</div>').join('') || '<p class="muted">–</p>') + '</div>';
    } else if (S === 'jucatori') {
      h += '<div class="panel"><h3>Jucători</h3><div class="plist">' + ST.players.map((p) => { const t = p.teamId ? team(p.teamId) : null; return '<div class="pl' + (p.online ? '' : ' off') + '">' + U.coin(t ? t.culoare : '#6b6478', U.initial(p), 30) + '<span class="nm">' + esc(p.nick) + (p.admin ? '<span class="badge-adm">ADMIN</span>' : '') + '<br><small class="muted">' + (p.online ? 'conectat' : 'deconectat') + '</small></span>' + (p.admin ? '<span class="badge-adm" title="Adminul e mereu Biggy">👑</span>' : '') + '</div>'; }).join('') + '</div></div>';
      h += '<div class="panel"><h3>Opțiuni</h3><p><button class="switch ' + (ST.options.cartofOprit ? '' : 'on') + '" data-act="option" data-k="cartofOprit" data-v="' + (ST.options.cartofOprit ? 0 : 1) + '">🥔 Insigna „Cartof Fierbinte”: ' + (ST.options.cartofOprit ? 'OPRITĂ' : 'PORNITĂ') + '</button></p>' +
        (ST.phase !== 'lobby' ? '<button class="btn red small" data-act="newGameAsk">Oprește jocul și revino în lobby</button>' : '') + '</div>';
    }
    return { key: 'admin:' + S + ':' + JSON.stringify([A, ST.players, ST.options, ST.phase]), html: h };
  }

  // ------------------------------------------------------------ elemente dinamice (cartonaș, canvas)
  let cardCache = { k: '', node: null };
  function mountDynamic() {
    const slot = document.getElementById('cardslot');
    const r = ST && ST.round;
    if (slot && r && r.card) {
      const picked = r.tip === 'B' && r.mode ? r.mode : null;
      const k = r.n + ':' + r.key + ':' + picked;
      if (cardCache.k !== k) { cardCache = { k, node: DTB.renderCard(r.card, { picked }) }; }
      slot.appendChild(cardCache.node);
      if (ST.phase === 'choose') cardCache.node.querySelectorAll('.dtb-row').forEach((row) => { row.onclick = () => act('choose', { mode: row.dataset.mode }); });
    }
    const ls = document.getElementById('liveslot');
    if (ls) mountLive(ls); else liveCanvas = null;
  }
  function updateLive() {
    if (!ST || !ME) return;
    const r = ST.round;
    document.querySelectorAll('.js-time').forEach((e) => { const t = r ? r.timeLeft : 60; e.textContent = (r && r.claim ? '⏸ ' : '') + t + ' SEC'; e.className = e.className.replace(/\s*(alarm|warn)/g, '') + (t <= 10 ? ' alarm' : t <= 20 ? ' warn' : ''); });
    document.querySelectorAll('.js-tbar').forEach((e) => { e.style.width = (r ? r.timeLeft / ST.timp * 100 : 100) + '%'; });
    document.querySelectorAll('.js-cd').forEach((e) => { e.textContent = r ? r.countdown : ''; });
    document.querySelectorAll('.js-reset').forEach((e) => { e.textContent = ST.resetIn; });
  }

  // desen (performer) – canvas pe tot ecranul
  const draw = { color: '#111111', size: 0.008, eraser: false, round: -1, canvas: null, aspect: 1, strokes: [], cur: null, sent: 0, timer: null };
  function clearC(c) { const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
  function drawOverlayOn() {
    const r = ST && ST.round;
    return !!(ME && r && ST.phase === 'play' && ME.isPerformer && r.mode === 'DESENEAZĂ' && ui.drawHiddenN !== r.n);
  }
  let dovKey = '';
  function renderDrawOverlay() {
    const ov = $('#drawov');
    if (!drawOverlayOn()) { if (ov.style.display !== 'none') { ov.style.display = 'none'; ov.innerHTML = ''; dovKey = ''; document.body.classList.remove('drawing'); } return; }
    const r = ST.round, c = r.claim;
    if (draw.round !== r.n || !draw.canvas) newDrawCanvas(r.n);
    const k = r.n + ':' + draw.color + draw.size + draw.eraser + ':' + (c ? c.playerId + c.yes.length + c.no.length + (c.yesIds.includes(ME.id) || c.noIds.includes(ME.id)) : '-') + ':' + ui.dovCard;
    ov.style.display = 'block'; document.body.classList.add('drawing');
    if (k !== dovKey) {
      dovKey = k;
      ov.innerHTML = '<div class="dov-stage" id="dovstage"></div>' +
        '<div class="dov-top"><button class="dov-what" data-act="dovCard" title="Arată cartonașul"><small>DESENEAZĂ · doar tu vezi</small>' + esc(drawWhat()) + '</button><div class="dov-time js-time"></div><button class="dov-done" data-act="drawDone" title="Gata, ascunde desenul" aria-label="Gata">GATA ✓</button></div>' +
        (r.bonus ? '<div class="dov-bonus">RUNDĂ BONUS!</div>' : '') +
        (c ? '<div class="dov-claim">' + claimHtml(r, true) + '</div>' : '') +
        (ui.dovCard ? '<div class="dov-card" data-act="dovCard"><div id="dovcard"></div></div>' : '') +
        '<div class="dov-tools">' + toolsHtml() + '</div>';
      $('#dovstage').appendChild(draw.canvas);
      if (ui.dovCard && r.card) { const n = DTB.renderCard(r.card, { picked: r.tip === 'B' ? r.mode : null }); n.style.width = Math.min(300, innerWidth * 0.8) + 'px'; $('#dovcard').appendChild(n); DTB.fit(n); }
      sizeDrawCanvas(); updateLive();
    }
  }
  function newDrawCanvas(n) {
    draw.round = n; draw.strokes = [];
    const vw = Math.max(200, innerWidth), vh = Math.max(200, innerHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const c = document.createElement('canvas'); c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); clearC(c); draw.canvas = c;
    draw.aspect = vw / vh;
    c.addEventListener('pointerdown', pDown); c.addEventListener('pointermove', pMove);
    c.addEventListener('pointerup', pUp); c.addEventListener('pointercancel', pUp); c.addEventListener('pointerleave', pUp);
    socket.emit('draw:aspect', { a: draw.aspect });
  }
  function sizeDrawCanvas() {
    const c = draw.canvas; if (!c || !c.parentNode) return;
    const vw = innerWidth, vh = innerHeight, a = draw.aspect;
    let w = vw, h = vw / a; if (h > vh) { h = vh; w = vh * a; }
    c.style.width = w + 'px'; c.style.height = h + 'px';
  }
  function pt(e) { const b = draw.canvas.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))]; }
  function pDown(e) {
    e.preventDefault(); draw.canvas.setPointerCapture && draw.canvas.setPointerCapture(e.pointerId);
    draw.cur = { id: Math.random().toString(36).slice(2, 9), c: draw.eraser ? '#ffffff' : draw.color, w: draw.eraser ? 0.06 : draw.size, p: [pt(e)] };
    draw.sent = 0; draw.strokes.push(draw.cur);
    U.drawStroke(draw.canvas.getContext('2d'), draw.cur, draw.canvas.width, draw.canvas.height);
    if (!draw.timer) draw.timer = setInterval(flush, 45);
  }
  function pMove(e) {
    if (!draw.cur) return; e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    const ctx = draw.canvas.getContext('2d');
    evs.forEach((ev) => { const p = pt(ev), last = draw.cur.p[draw.cur.p.length - 1]; draw.cur.p.push(p); U.drawStroke(ctx, { c: draw.cur.c, w: draw.cur.w, p: [last, p] }, draw.canvas.width, draw.canvas.height); });
  }
  function pUp() { if (!draw.cur) return; flush(); draw.cur = null; clearInterval(draw.timer); draw.timer = null; }
  function flush() {
    const s = draw.cur; if (!s) return;
    if (s.p.length <= draw.sent && draw.sent > 0) return;
    const from = Math.max(0, draw.sent - 1);
    const chunk = s.p.slice(from);
    if (!chunk.length) return;
    for (let i = 0; i < chunk.length; i += 300) socket.emit('draw:stroke', { id: s.id, c: s.c, w: s.w, p: chunk.slice(i, i + 301) });
    draw.sent = s.p.length;
  }
  function redrawAll() { clearC(draw.canvas); draw.strokes.forEach((s) => U.drawStroke(draw.canvas.getContext('2d'), s, draw.canvas.width, draw.canvas.height)); }

  // desen live (ceilalți jucători)
  let liveCanvas = null, liveStrokes = [], liveRound = -1, liveAspect = 1;
  function mountLive(slot) {
    const r = ST.round, a = r.drawAspect || 1;
    if (!liveCanvas || liveRound !== r.n || liveAspect !== a) {
      liveCanvas = document.createElement('canvas');
      liveCanvas.width = a >= 1 ? 700 : Math.round(700 * a); liveCanvas.height = a >= 1 ? Math.round(700 / a) : 700;
      liveCanvas.style.aspectRatio = String(a);
      clearC(liveCanvas);
      liveRound = r.n; liveAspect = a; liveStrokes = [];
      socket.emit('draw:sync', {}, (d) => { if (d && d.n === r.n && liveCanvas) { liveStrokes = d.strokes; clearC(liveCanvas); liveStrokes.forEach((s) => U.drawStroke(liveCanvas.getContext('2d'), s, liveCanvas.width, liveCanvas.height)); } });
    }
    slot.appendChild(liveCanvas);
  }

  // ------------------------------------------------------------ player YouTube (IFrame API) pentru FREDONEAZĂ cu căști
  // Playerul stă în #ytwrap (în afara #main, ca să nu fie distrus la rerandare) și e poziționat peste #ytslot.
  const YT = { api: false, player: null, vid: null, n: -1, ready: false, failed: false, started: false, pausedByUs: false, timeout: null };
  function ytLoadApi(cb) {
    if (window.YT && window.YT.Player) return cb();
    (window.__ytq = window.__ytq || []).push(cb);
    if (YT.api) return; YT.api = true;
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) try { prev(); } catch (e) {} (window.__ytq || []).splice(0).forEach((f) => f()); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
    s.onerror = () => { YT.api = false; YT.failed = true; render(true); };
    document.head.appendChild(s);
  }
  function ytEnsure(card, n) {
    if (YT.n === n && YT.vid === card.youtube) return;
    ytDestroy();
    YT.n = n; YT.vid = card.youtube; YT.start = card.youtubeStart | 0; YT.seeked = false; YT.ready = false; YT.failed = false; YT.started = false; YT.pausedByUs = false;
    const wrap = $('#ytwrap'); wrap.innerHTML = '<div id="ytplayer"></div>'; wrap.style.display = 'block';
    YT.timeout = setTimeout(() => { if (YT.n === n && !YT.ready) { YT.failed = true; render(true); } }, 15000);
    ytLoadApi(() => {
      if (YT.n !== n || !document.getElementById('ytplayer')) return;
      // fără controale și fără clicuri pe player (#ytwrap are pointer-events:none): nimic nu deschide aplicația YouTube
      const pv = { playsinline: 1, rel: 0, modestbranding: 1, controls: 0, fs: 0, disablekb: 1, iv_load_policy: 3, origin: location.origin };
      if (card.youtubeStart) pv.start = card.youtubeStart | 0;
      YT.player = new window.YT.Player('ytplayer', { width: '100%', height: '100%', videoId: card.youtube, playerVars: pv,
        events: { onReady: (e) => { if (YT.n !== n) return; if (YT.start) { try { e.target.cueVideoById({ videoId: card.youtube, startSeconds: YT.start }); } catch (err) {} } YT.ready = true; clearTimeout(YT.timeout); render(true); },
          onError: () => { if (YT.n !== n) return; YT.failed = true; render(true); } } });
    });
  }
  function ytDestroy() {
    clearTimeout(YT.timeout);
    if (YT.player) { try { YT.player.stopVideo(); } catch (e) {} try { YT.player.destroy(); } catch (e) {} }
    YT.player = null; YT.vid = null; YT.n = -1; YT.ready = false; YT.started = false; YT.pausedByUs = false;
    const w = $('#ytwrap'); if (w) { w.innerHTML = ''; w.style.display = 'none'; }
  }
  function ytPlace() {
    const w = $('#ytwrap'), slot = document.getElementById('ytslot');
    if (!w || w.style.display === 'none') return;
    if (!slot || tab !== 'joc') { w.classList.add('off'); return; } // ascuns, dar continuă să cânte (ex. meniul deschis)
    const b = slot.getBoundingClientRect();
    w.classList.remove('off');
    w.style.left = Math.round(b.left) + 'px'; w.style.top = Math.round(b.top) + 'px'; w.style.width = Math.round(b.width) + 'px'; w.style.height = Math.round(b.height) + 'px';
  }
  function ytSync() {
    const r = ST && ST.round;
    const on = !!(r && ME && ME.isPerformer && r.mode === 'FREDONEAZĂ' && r.card && r.card.youtube &&
      ((ST.phase === 'casti' && r.casti === 'asteapta') || (ST.phase === 'play' && r.casti === 'on')));
    if (!on) { if (YT.n !== -1) ytDestroy(); return; } // runda s-a terminat (ghicit, timp expirat, abandon): melodia se oprește
    ytEnsure(r.card, r.n);
    if (YT.player && YT.ready && ST.phase === 'play') {
      let s = -1; try { s = YT.player.getPlayerState(); } catch (e) {}
      if (r.claim) { if (s === 1 || s === 3) { try { YT.player.pauseVideo(); } catch (e) {} YT.pausedByUs = true; } } // AM GHICIT / PARTIKIPĂ: stop
      else if (YT.pausedByUs) { YT.pausedByUs = false; try { YT.player.playVideo(); } catch (e) {} } // răspuns greșit: melodia continuă
      else if (!YT.started) { YT.started = true; try { if (YT.start && !YT.seeked) { YT.player.loadVideoById({ videoId: YT.vid, startSeconds: YT.start }); YT.seeked = true; } else YT.player.playVideo(); } catch (e) {} }
    }
    requestAnimationFrame(ytPlace);
  }
  window.__dtbYT = YT;

  // ------------------------------------------------------------ clicuri
  document.addEventListener('click', async (e) => {
    const tb = e.target.closest('[data-tab]');
    if (tb) { tab = tb.dataset.tab; document.body.classList.remove('tabs-open'); render(true); window.scrollTo(0, 0); return; }
    if (e.target.closest('#tabhandle')) { toggleTabs(!document.body.classList.contains('tabs-open')); return; }
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const d = b.dataset, a = d.act;
    switch (a) {
      case 'gate18': LS.set('18', true); render(true); break;
      case 'gateNo': $('#main').innerHTML = '<div class="gate"><div class="panel"><h3>Ne pare rău!</h3><p>DU-TE BĂ! e doar pentru adulți. Pentru familie pregătim ediția ADICĂ.</p></div></div>'; break;
      case 'sym': ui.sym = d.v; document.querySelectorAll('.syms button').forEach((x) => x.classList.toggle('on', x.dataset.v === d.v)); break;
      case 'join': {
        const nick = $('#nick').value.trim(), pin = $('#pin').value.trim(), custom = $('#symc').value.trim();
        const cred = { nick, pin, sym: custom || ui.sym };
        socket.emit('join', cred, (r) => { if (r.ok) { LS.set('cred', cred); ui.joinErr = ''; tab = 'joc'; } else { ui.joinErr = r.error; } render(true); });
        break;
      }
      case 'teamCount': act('teamCount', { n: +d.n }); break;
      case 'assign': act('assign', { playerId: d.p, teamId: d.t || null }); break;
      case 'shuffle': act('shuffle'); break;
      case 'remove': if (confirm('Scoți jucătorul din joc?')) act('remove', { playerId: d.p }); break;
      case 'start': act('start'); break;
      case 'skipOrder': act('skipOrder'); break;
      case 'draw': act('draw'); break;
      case 'choose': act('choose', { mode: d.mode }); break;
      case 'casti': act('casti', { on: d.on === '1' }); break;
      case 'castiGata':
        // gestul utilizatorului: pornim melodia ACUM (sincron, în click), apoi anunțăm serverul (pornește cronometrul)
        if (YT.player && YT.ready) { try { if (YT.start) YT.player.loadVideoById({ videoId: YT.vid, startSeconds: YT.start }); else YT.player.playVideo(); YT.seeked = true; YT.started = true; } catch (err) {} }
        act('castiGata'); break;
      case 'ytPlay': if (YT.player && YT.ready) { try { if (YT.start && !YT.seeked) { YT.player.loadVideoById({ videoId: YT.vid, startSeconds: YT.start }); YT.seeked = true; } else YT.player.playVideo(); YT.started = true; } catch (err) {} } break;
      case 'claim': vibrate(80); act('claim', { via: d.via }); break;
      case 'cancelClaim': act('cancelClaim'); break;
      case 'vote': act('vote', { ok: d.ok === '1' }); break;
      case 'giveUp': if (confirm(ME.isPerformer ? 'Vă dați bătuți? Nu se mișcă nimeni.' : 'Sari peste rundă?')) act('giveUp'); break;
      case 'rate': act('rate', { nota: +d.n }); break;
      case 'reportOpen': ui.reportOpen = !ui.reportOpen; render(true); break;
      case 'motiv': ui.motive = ui.motive.includes(d.m) ? ui.motive.filter((x) => x !== d.m) : ui.motive.concat(d.m); render(true); break;
      case 'reportSend': {
        const txt = ($('#repText') || {}).value || '';
        const motiv = ui.motive.concat(txt.trim() ? [txt.trim()] : []).join('; ');
        const r = await act('report', { motiv });
        if (r.ok) { ui.reportSent = ST.round.n; ui.reportOpen = false; ui.motive = []; render(true); }
        break;
      }
      case 'service': act('service', { key: d.key, on: d.on === '1' }); break;
      case 'option': act('option', { k: d.k, v: d.v === '1' }); break;
      case 'next': act('next'); break;
      case 'newGame': act('newGame'); break;
      case 'newGameAsk': if (confirm('Oprești jocul curent și revii în lobby? Pozițiile se pierd.')) act('newGame'); break;
      case 'asec': ui.adminSec = d.s; render(true); break;
      case 'feedback': { const t = $('#fbText'); const r = await act('feedback', { text: t.value }); if (r.ok) { t.value = ''; toast('Mesaj trimis adminului. Mersi!'); } break; }
      case 'logout': if (confirm('Ieși de pe acest telefon? Revii cu aceeași poreclă și PIN.')) { socket.emit('leave'); LS.del('cred'); ME = null; render(true); } break;
      case 'drawDone': ui.drawHiddenN = ST.round ? ST.round.n : -1; ui.dovCard = false; render(true); break;
      case 'drawOpen': ui.drawHiddenN = -1; render(true); break;
      case 'dovCard': ui.dovCard = !ui.dovCard; render(true); break;
      case 'dcolor': draw.color = d.c; draw.eraser = false; render(true); break;
      case 'dsize': draw.size = +d.s; draw.eraser = false; render(true); break;
      case 'deraser': draw.eraser = !draw.eraser; render(true); break;
      case 'dclear': draw.strokes = []; clearC(draw.canvas); socket.emit('draw:clear'); break;
      case 'dundo': {
        // „Anulează” = șterge tot și retrimite tușele rămase (simplu și sigur)
        draw.strokes.pop(); redrawAll(); socket.emit('draw:clear');
        draw.strokes.forEach((s) => { for (let i = 0; i < s.p.length; i += 300) socket.emit('draw:stroke', { id: s.id, c: s.c, w: s.w, p: s.p.slice(Math.max(0, i - 1), i + 300) }); });
        break;
      }
    }
  });
  // la tastatură: Enter pe formularul de intrare
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target.id === 'pin' || e.target.id === 'nick' || e.target.id === 'symc')) { const b = document.querySelector('[data-act="join"]'); if (b) b.click(); } });
  window.__dtb = { get st() { return ST; }, get me() { return ME; } };
  render(true);
})();
