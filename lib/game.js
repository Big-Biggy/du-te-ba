'use strict';
// DU-TE BĂ! – logica jocului (server-autoritar). Fără I/O de rețea: serverul apelează metodele și
// primește notificări prin this.onChange() / this.onEvent(nume, date).
const crypto = require('crypto');
const INSIGNE = require('./insigne');
const MESAJE = require('./mesaje');

const FINISH = 48;
const TIMP_RUNDA = 100;
const NUMARATOARE = 3;
const RESET_DUPA_VICTORIE = 45; // secunde
const CULORI = [
  { id: 'rosu', nume: 'Roșie', hex: '#e8261f' },
  { id: 'galben', nume: 'Galbenă', hex: '#ffd400' },
  { id: 'albastru', nume: 'Albastră', hex: '#1f6bff' },
  { id: 'mov', nume: 'Mov', hex: '#9b30ff' },
  { id: 'portocaliu', nume: 'Portocalie', hex: '#f27a00' },
  { id: 'verde', nume: 'Verde', hex: '#18b24a' }
];
const MODURI_B = ['MIMEAZĂ', 'DESENEAZĂ', 'EXPLICĂ'];
const ADMIN_NICK = 'Biggy'; // porecla rezervată: Biggy e mereu admin
function pinHash(pin, salt) { return crypto.createHash('sha256').update(salt + ':' + pin).digest('hex'); }

function rid() { return crypto.randomBytes(6).toString('hex'); }
function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function cardKey(c) { return c.serie + '#' + c.nr; }
function parseB(text) {
  const m = text.match(/MIMEAZĂ:\s*([\s\S]*?)\s*DESENEAZĂ:\s*([\s\S]*?)\s*EXPLICĂ:\s*([\s\S]*)$/);
  if (!m) return null;
  const items = s => s.split(';').map(x => x.trim().replace(/[.\s]+$/, '')).filter(Boolean);
  return { 'MIMEAZĂ': items(m[1]), 'DESENEAZĂ': items(m[2]), 'EXPLICĂ': items(m[3]) };
}
function emptyStats() {
  return { puncte: 0, ghiciri: 0, ghiciriExplica: 0, runde: 0, rundePerformer: 0,
    perf: { 'MIMEAZĂ': 0, 'DESENEAZĂ': 0, 'EXPLICĂ': 0, 'FREDONEAZĂ': 0 },
    partikipaPrimul: 0, ghicitDeCoechipieri: 0, rundeCuToti5: 0, note: {}, insigne: [] };
}

class Game {
  constructor(opts) {
    this.board = opts.board;            // config/tabla.json
    this.cards = opts.cards;            // config/cartonase.json
    this.store = opts.store;
    this.rnd = opts.random || Math.random;
    this.timeScale = opts.timeScale || 1; // pentru teste (accelerare)
    this.onChange = () => {};
    this.onEvent = () => {};
    this.players = new Map();
    this.adminId = null;
    this.teams = [];
    this.options = { cartofOprit: false };
    this._resetGameState();
    this.phase = 'lobby';
  }

  // ---------------------------------------------------------------- utilitare
  _resetGameState() {
    this.order = [];
    this.turnIdx = -1;
    this.roundNo = 0;
    this.round = null;
    this.lastRound = null;
    this.winner = null;
    this.used = new Set();
    this.log = [];
    this.gameStartedAt = null;
    this.pendingBonus = false;
    this._clearTimer();
    for (const p of this.players.values()) p.stats = emptyStats();
    for (const t of this.teams) { t.pos = 0; t.perfIdx = Math.floor(this.rnd() * Math.max(1, t.members.length)); t.puncte = 0; }
  }
  _clearTimer() { if (this._timer) clearInterval(this._timer); this._timer = null; if (this._timeout) clearTimeout(this._timeout); this._timeout = null; }
  _changed() { this.onChange(); }
  err(msg) { const e = new Error(msg); e.userMessage = msg; throw e; }
  team(id) { return this.teams.find(t => t.id === id); }
  teamOf(pid) { const p = this.players.get(pid); return p && p.teamId ? this.team(p.teamId) : null; }
  activeTeam() { return this.order.length ? this.team(this.order[this.turnIdx]) : null; }
  square(n) { return this.board.patratele[Math.max(0, Math.min(FINISH, n))]; }
  nickOf(pid) { const p = this.players.get(pid); return p ? p.nick : '?'; }

  // ---------------------------------------------------------------- jucători
  join({ nick, pin, sym }) {
    nick = String(nick || '').replace(/\s+/g, ' ').trim().slice(0, 16);
    pin = String(pin || '').trim();
    sym = String(sym || '').trim();
    sym = Array.from(sym).slice(0, 2).join('');
    if (nick.length < 2) this.err('Porecla trebuie să aibă cel puțin 2 caractere.');
    if (!/^\d{4}$/.test(pin)) this.err('PIN-ul trebuie să aibă exact 4 cifre.');
    const isBiggy = nick.toLowerCase() === ADMIN_NICK.toLowerCase();
    if (isBiggy) {
      nick = ADMIN_NICK;
      const cont = this.store.adminCont;
      if (cont && cont.pinHash) {
        if (pinHash(pin, cont.salt) !== cont.pinHash) this.err('Porecla „Biggy” e rezervată adminului. PIN-ul nu se potrivește.');
      } else {
        // prima înregistrare: PIN-ul devine al lui Biggy de acum încolo (salvat ca hash în date-salvate/admin.json)
        const salt = rid();
        this.store.adminCont = { nick: ADMIN_NICK, salt, pinHash: pinHash(pin, salt), inregistrat: new Date().toISOString() };
        if (this.store.save) this.store.save('admin.json');
      }
    }
    const existing = [...this.players.values()].find(p => p.nick.toLowerCase() === nick.toLowerCase());
    if (existing) {
      if (!isBiggy && existing.pin !== pin) this.err('Porecla e deja folosită. Dacă e a ta, PIN-ul nu se potrivește.');
      if (isBiggy) existing.pin = pin;
      if (sym) existing.sym = sym;
      return existing;
    }
    const p = { id: rid(), nick, pin, sym, teamId: null, online: 0, joinedAt: Date.now(), stats: emptyStats() };
    this.players.set(p.id, p);
    if (isBiggy) this.adminId = p.id; // doar Biggy poate fi admin
    this.onEvent('jucator-nou', { nick: p.nick });
    this._changed();
    return p;
  }
  setOnline(pid, delta) { const p = this.players.get(pid); if (p) { p.online = Math.max(0, p.online + delta); this._changed(); } }
  isAdmin(pid) { return pid && pid === this.adminId; }
  _needAdmin(pid) { if (!this.isAdmin(pid)) this.err('Doar adminul poate face asta.'); }

  // ---------------------------------------------------------------- echipe (admin, în lobby)
  setTeamCount(pid, n) {
    this._needAdmin(pid); if (this.phase !== 'lobby') this.err('Echipele se fac doar înainte de joc.');
    n = Math.max(2, Math.min(6, n | 0));
    const old = this.teams;
    this.teams = CULORI.slice(0, n).map(c => old.find(t => t.id === c.id) || { id: c.id, nume: 'Echipa ' + c.nume, culoare: c.hex, members: [], pos: 0, perfIdx: 0, puncte: 0 });
    for (const p of this.players.values()) if (p.teamId && !this.team(p.teamId)) p.teamId = null;
    this._syncMembers(); this._changed();
  }
  assign(pid, playerId, teamId) {
    this._needAdmin(pid); if (this.phase !== 'lobby') this.err('Echipele se fac doar înainte de joc.');
    const p = this.players.get(playerId); if (!p) this.err('Jucător inexistent.');
    if (teamId && !this.team(teamId)) this.err('Echipă inexistentă.');
    if (teamId) { const t = this.team(teamId); if (t.members.length >= 5 && p.teamId !== teamId) this.err('O echipă are maximum 5 jucători.'); }
    p.teamId = teamId || null; this._syncMembers(); this._changed();
  }
  shuffleTeams(pid) {
    this._needAdmin(pid); if (this.phase !== 'lobby') this.err('Echipele se fac doar înainte de joc.');
    const ps = shuffle([...this.players.values()].filter(p => p.online > 0 || p.teamId), this.rnd);
    if (!this.teams.length) { const n = Math.max(2, Math.min(6, Math.floor(ps.length / 2))); this.teams = []; this.setTeamCount(pid, n); }
    const n = this.teams.length;
    ps.forEach((p, i) => { p.teamId = i < n * 5 ? this.teams[i % n].id : null; });
    this._syncMembers(); this._changed();
  }
  removePlayer(pid, playerId) {
    this._needAdmin(pid);
    if (playerId === this.adminId) this.err('Biggy (adminul) nu poate fi scos din joc.');
    if (this.phase !== 'lobby') this.err('Poți scoate jucători doar în lobby.');
    this.players.delete(playerId); this._syncMembers(); this.onEvent('kick', { playerId }); this._changed();
  }
  _syncMembers() {
    for (const t of this.teams) {
      const keep = t.members.filter(id => { const p = this.players.get(id); return p && p.teamId === t.id; });
      for (const p of this.players.values()) if (p.teamId === t.id && !keep.includes(p.id)) keep.push(p.id);
      t.members = keep;
    }
  }
  validateTeams() {
    if (this.teams.length < 2 || this.teams.length > 6) return 'Sunt necesare între 2 și 6 echipe.';
    for (const t of this.teams) {
      if (t.members.length < 1) return `${t.nume} nu are niciun jucător. Minimum 1.`;
      if (t.members.length > 5) return `${t.nume} are prea mulți jucători. Maximum 5.`;
    }
    return null;
  }

  // ---------------------------------------------------------------- start joc
  biggyPresent() { const b = this.adminId && this.players.get(this.adminId); return !!(b && b.online > 0); }
  start(pid) {
    if (!this.adminId || !this.players.get(this.adminId)) this.err('Jocul nu poate porni fără Biggy. Biggy intră cu porecla lui și pornește jocul.');
    this._needAdmin(pid);
    if (!this.biggyPresent()) this.err('Jocul nu poate porni fără Biggy conectat.');
    if (this.phase !== 'lobby') this.err('Jocul e deja pornit.');
    this._syncMembers();
    const e = this.validateTeams(); if (e) this.err(e);
    this._resetGameState();
    this.gameStartedAt = Date.now();
    this.order = shuffle(this.teams.map(t => t.id), this.rnd);
    this.turnIdx = -1;
    this.phase = 'order';
    this.onEvent('ordine', { order: this.order });
    this._changed();
    this._timeout = setTimeout(() => { if (this.phase === 'order') this.nextTurn(); }, 9000 / this.timeScale);
  }
  // admin sau oricine din echipă: trece de la ecranul de ordine
  skipOrder(pid) { if (this.phase === 'order' && this.players.get(pid)?.teamId) { this._clearTimer(); this.nextTurn(); } }

  _saveRoundRatings(r) {
    // notele pe cartonaș se adună o singură dată, când se închide runda
    if (!r || !r.key || r._noteSalvate) return;
    r._noteSalvate = true;
    const v = Object.values(r.ratings);
    const c = this.store.statistici.cartonase[r.key];
    if (v.length && c) { c.notaSuma += v.reduce((a, b) => a + b, 0); c.notaNr += v.length; this.store.save('statistici.json'); }
  }
  nextTurn() {
    this._clearTimer();
    this._saveRoundRatings(this.round);
    if (!this.order.length) return;
    if (this.round) this.lastRound = this.round;
    // RUNDA BONUS: aceeași echipă mai joacă O rundă (stil TOȚI JOACĂ), apoi trece rândul
    const bonus = !!this.pendingBonus && this.turnIdx >= 0;
    this.pendingBonus = false;
    if (!bonus) this.turnIdx = (this.turnIdx + 1) % this.order.length;
    const t = this.activeTeam();
    // performerul se rotește în echipă; îi sărim pe cei deconectați dacă se poate
    let perf = null;
    for (let k = 0; k < t.members.length; k++) {
      const id = t.members[(t.perfIdx + k) % t.members.length];
      const p = this.players.get(id);
      if (p && p.online > 0) { perf = id; t.perfIdx = (t.perfIdx + k + 1) % t.members.length; break; }
    }
    if (!perf) { perf = t.members[t.perfIdx % t.members.length]; t.perfIdx = (t.perfIdx + 1) % t.members.length; }
    this.roundNo++;
    const sq = this.square(t.pos);
    const icon = sq.iconita || null;
    this.round = {
      n: this.roundNo, teamId: t.id, performerId: perf, square: t.pos, culoare: sq.culoare,
      icon, bonus, toti: bonus || icon === 'TOȚI JOACĂ', forcedMode: icon && icon !== 'TOȚI JOACĂ' ? icon : null, drawAspect: 1,
      card: null, key: null, tip: null, mode: null, casti: null, timeLeft: TIMP_RUNDA, countdown: 0,
      claim: null, locked: [], partikipaFolosit: false, strokes: [], outcome: null, ratings: {}, startedAt: Date.now()
    };
    this.phase = 'turn';
    if (bonus) this.onEvent('bonus', { teamId: t.id, nick: this.nickOf(perf) });
    this._changed();
  }
  // cine urmează după runda curentă (pentru „Urmează: …” și butonul de rundă următoare)
  upcoming() {
    if (!this.order.length) return null;
    const bonus = !!this.pendingBonus;
    const t = this.team(this.order[bonus ? this.turnIdx : (this.turnIdx + 1) % this.order.length]);
    if (!t) return null;
    return { teamId: t.id, performerId: t.members.length ? t.members[t.perfIdx % t.members.length] : null, bonus };
  }

  // ---------------------------------------------------------------- tragerea cartonașului
  _pickCard(culoare, tip, mode) {
    const service = new Set(this.store.service.map(s => s.key));
    const ok = c => c.culoare === culoare && c.tip === tip && (!mode || tip === 'B' || c.mod === mode) && !service.has(cardKey(c));
    let pool = this.cards.filter(c => ok(c) && !this.used.has(cardKey(c)));
    if (!pool.length) {
      // pachet epuizat (foarte puțin probabil): reamestecăm doar subsetul respectiv
      const all = this.cards.filter(ok); if (!all.length) return null;
      all.forEach(c => this.used.delete(cardKey(c))); pool = all;
    }
    return pool[Math.floor(this.rnd() * pool.length)];
  }
  draw(pid) {
    const r = this.round;
    if (this.phase !== 'turn' || !r) this.err('Nu e momentul să tragi un cartonaș.');
    if (pid !== r.performerId && !this.isAdmin(pid)) this.err('Doar jucătorul activ trage cartonașul.');
    // FREDONEAZĂ există doar pe cartonașe Tip A, deci pătrățica FREDONEAZĂ trage mereu Tip A
    const doarA = r.forcedMode === 'FREDONEAZĂ';
    let tip = doarA || this.rnd() < 0.5 ? 'A' : 'B';
    let card = this._pickCard(r.culoare, tip, r.forcedMode);
    if (!card && !doarA) { tip = tip === 'A' ? 'B' : 'A'; card = this._pickCard(r.culoare, tip, r.forcedMode); }
    if (!card) this.err('Nu mai sunt cartonașe disponibile.');
    this.used.add(cardKey(card));
    r.card = card; r.key = cardKey(card); r.tip = tip;
    if (tip === 'A' && card.mod === 'FREDONEAZĂ') { r.mode = card.mod; r.casti = null; this.phase = 'casti'; this._changed(); }
    else if (tip === 'A') { r.mode = card.mod; this._countdown(); }
    else if (r.forcedMode) { r.mode = r.forcedMode; this._countdown(); }
    else { this.phase = 'choose'; this._changed(); }
  }
  choose(pid, mode) {
    const r = this.round;
    if (this.phase !== 'choose') this.err('Nu e momentul alegerii.');
    if (pid !== r.performerId) this.err('Doar jucătorul activ alege modul.');
    if (!MODURI_B.includes(mode)) this.err('Mod necunoscut.');
    r.mode = mode;
    this.onEvent('mod-ales', { mode, nick: this.nickOf(pid) });
    this._countdown();
  }
  // FREDONEAZĂ: performerul alege „Conectează căștile” (melodia pe YouTube în telefon) sau „Fără căști” (fredonează din cap)
  casti(pid, on) {
    const r = this.round;
    if (this.phase !== 'casti' || !r) this.err('Nu e momentul pentru căști.');
    if (pid !== r.performerId) this.err('Doar jucătorul activ alege.');
    if (on) {
      if (!r.card || !r.card.youtube) this.err('Melodia asta nu are video. Joacă fără căști.');
      if (r.casti === 'asteapta') return;
      r.casti = 'asteapta'; this._changed(); return;
    }
    r.casti = 'fara';
    this._countdown();
  }
  // „Am pus căștile”: pornește melodia pe telefon și, în aceeași clipă, cronometrul rundei
  castiGata(pid) {
    const r = this.round;
    if (this.phase !== 'casti' || !r || r.casti !== 'asteapta') this.err('Nu e momentul.');
    if (pid !== r.performerId) this.err('Doar jucătorul activ.');
    r.casti = 'on';
    this._play();
  }
  _countdown() {
    const r = this.round; this.phase = 'countdown'; r.countdown = NUMARATOARE; this._changed();
    this._timer = setInterval(() => {
      r.countdown--;
      if (r.countdown <= 0) { this._clearTimer(); this._play(); } else this._changed();
    }, 1000 / this.timeScale);
  }
  _play() {
    const r = this.round; this.phase = 'play'; r.timeLeft = TIMP_RUNDA; r.playStartedAt = Date.now(); this._changed();
    this._timer = setInterval(() => {
      if (this.phase !== 'play') return;
      if (r.claim) return; // cronometrul stă pe loc cât se validează un răspuns
      r.timeLeft--;
      if (r.timeLeft <= 0) { this._clearTimer(); this._finishNoGuess('timp'); } else this._changed();
    }, 1000 / this.timeScale);
  }

  // ---------------------------------------------------------------- desen live
  stroke(pid, s) {
    const r = this.round;
    if (!r || this.phase !== 'play' || r.mode !== 'DESENEAZĂ' || pid !== r.performerId) return false;
    if (r.strokes.length > 4000) return false;
    r.strokes.push(s); return true;
  }
  setDrawAspect(pid, a) {
    const r = this.round;
    if (!r || r.mode !== 'DESENEAZĂ' || pid !== r.performerId) return false;
    a = +a; if (!(a >= 0.3 && a <= 3)) return false;
    r.drawAspect = Math.round(a * 1000) / 1000; this._changed(); return true;
  }
  clearDrawing(pid) {
    const r = this.round;
    if (!r || pid !== r.performerId) return false;
    r.strokes = []; return true;
  }

  // ---------------------------------------------------------------- ghicire și validare
  // rundă „solitară”: echipa care joacă nu are niciun coechipier al performerului (echipă de 1 jucător), nu e TOȚI JOACĂ
  soloRound(r) {
    if (!r || r.toti) return false;
    const t = this.team(r.teamId);
    return !!t && t.members.filter(id => id !== r.performerId).length === 0;
  }
  claim(pid, via) {
    const r = this.round;
    if (this.phase !== 'play' || !r) this.err('Runda nu e în desfășurare.');
    if (r.claim) this.err('Altcineva răspunde acum. Așteaptă validarea.');
    if (pid === r.performerId) this.err('Tu joci cartonașul, nu poți ghici.');
    const p = this.players.get(pid); if (!p || !p.teamId) this.err('Doar jucătorii din echipe pot răspunde.');
    if (r.toti) {
      if (r.locked.includes(pid)) this.err('Ai răspuns greșit runda asta. Lasă-i pe ceilalți.');
    } else if (p.teamId !== r.teamId && !this.soloRound(r)) this.err('Nu e cartonașul echipei tale. Așteaptă TOȚI JOACĂ.');
    r.claim = { playerId: pid, via: via === 'partikipa' ? 'partikipa' : 'ghicit', yes: [pid], no: [], at: Date.now() };
    if (r.toti) { p.stats.partikipaPrimul++; r.partikipaFolosit = true; }
    this.onEvent('claim', { nick: p.nick, toti: r.toti });
    this._changed();
  }
  cancelClaim(pid) {
    const r = this.round; if (!r || !r.claim || r.claim.playerId !== pid) return;
    this._rejectClaim();
  }
  vote(pid, ok) {
    const r = this.round;
    if (this.phase !== 'play' || !r || !r.claim) this.err('Nu e nimic de validat acum.');
    const c = r.claim;
    if (pid === c.playerId) this.err('Votul tău e deja „Am ghicit”.');
    if (!this.players.get(pid)) this.err('Intră întâi în joc.');
    if (c.yes.includes(pid) || c.no.includes(pid)) this.err('Ai votat deja.');
    if (ok) c.yes.push(pid); else c.no.push(pid);
    if (c.yes.length >= 2) return this._validate();
    if (!ok && (c.no.length >= 2 || pid === r.performerId)) return this._rejectClaim();
    this._changed();
  }
  _rejectClaim() {
    const r = this.round, c = r.claim; if (!c) return;
    if (r.toti && !r.locked.includes(c.playerId)) r.locked.push(c.playerId);
    r.claim = null;
    this.onEvent('gresit', { nick: this.nickOf(c.playerId), toti: r.toti });
    // dacă nu mai are cine răspunde la TOȚI JOACĂ, runda se termină
    if (r.toti) {
      const left = [...this.players.values()].filter(p => p.teamId && p.id !== r.performerId && !r.locked.includes(p.id));
      if (!left.length) { this._clearTimer(); return this._finishNoGuess('toti-gresit'); }
    }
    this._changed();
  }
  _validate() {
    const r = this.round, c = r.claim; this._clearTimer();
    const guesser = this.players.get(c.playerId), perf = this.players.get(r.performerId);
    const active = this.team(r.teamId), gTeam = this.team(guesser.teamId);
    guesser.stats.ghiciri++; guesser.stats.puncte++;
    if (r.mode === 'EXPLICĂ') guesser.stats.ghiciriExplica++;
    if (perf) { perf.stats.puncte++; if (gTeam === active) perf.stats.ghicitDeCoechipieri++; }
    active.puncte++;
    const moves = [];
    let type = 'ghicit';
    this._move(active, 1, moves);
    if (gTeam !== active && !r.toti && this.soloRound(r)) {
      // echipă de 1 jucător (fără coechipieri): ghicește un adversar -> +1 echipa care joacă, +1 echipa celui care a ghicit
      type = 'ghicit-adversar'; gTeam.puncte += 1; this._move(gTeam, 1, moves);
    } else if (gTeam !== active) { type = 'furat'; gTeam.puncte += 2; this._move(gTeam, 2, moves); }
    r.outcome = { type, guesserId: guesser.id, guesserNick: guesser.nick, guesserTeam: gTeam.id, moves, validatedBy: c.yes.slice() };
    // echipa la rând a ghicit într-o rundă normală -> O SINGURĂ rundă bonus (nu după TOȚI JOACĂ și nu după o rundă bonus)
    if (!r.toti && !r.bonus && !this.winner) { this.pendingBonus = true; r.outcome.bonusNext = true; }
    r.claim = null;
    this._endRound();
  }
  // mutare cu regula de coliziune: echipa care era deja pe pătrățică e împinsă ÎNAPOI cu una (în lanț); START poate găzdui oricâte
  _move(team, steps, moves) {
    if (this.winner) return;
    const from = team.pos, to = Math.min(FINISH, from + steps);
    team.pos = to; moves.push({ teamId: team.id, from, to, tip: 'avans' });
    if (to >= FINISH) { this.winner = team.id; return; }
    const occ = this.teams.find(t => t !== team && t.pos === to);
    if (occ && to > 0) this._pushBack(occ, to - 1, moves, team);
  }
  _pushBack(team, p, moves, mover) {
    const from = team.pos;
    if (p <= 0) { team.pos = 0; moves.push({ teamId: team.id, from, to: 0, tip: 'impins' }); return; }
    const occ = this.teams.find(t => t !== team && t !== mover && t.pos === p);
    team.pos = p; moves.push({ teamId: team.id, from, to: p, tip: 'impins' });
    if (occ) this._pushBack(occ, p - 1, moves, mover);
  }
  giveUp(pid) {
    const r = this.round;
    if (!r || !['play', 'countdown', 'choose', 'turn', 'casti'].includes(this.phase)) this.err('Nu e nimic de abandonat.');
    if (pid !== r.performerId && !this.isAdmin(pid)) this.err('Doar jucătorul activ sau adminul.');
    this._clearTimer();
    if (this.phase === 'turn' || this.phase === 'choose' || this.phase === 'casti') { r.outcome = { type: 'sarit', moves: [] }; return this._endRound(true); }
    this._finishNoGuess('pas');
  }
  _finishNoGuess(motiv) {
    const r = this.round;
    r.claim = null;
    r.outcome = { type: 'nimeni', motiv, mesaj: MESAJE[Math.floor(this.rnd() * MESAJE.length)], moves: [] };
    this._endRound();
  }
  _endRound(skipped) {
    const r = this.round;
    this._clearTimer();
    const active = this.team(r.teamId);
    if (!skipped && r.mode) {
      const perf = this.players.get(r.performerId);
      if (perf) { perf.stats.rundePerformer++; perf.stats.perf[r.mode] = (perf.stats.perf[r.mode] || 0) + 1; }
      for (const p of this.players.values()) {
        if (!p.teamId) continue;
        if (p.teamId === active.id || r.toti) p.stats.runde++;
      }
      this._recordCardStats(r);
    }
    this.log.push({ n: r.n, bonus: !!r.bonus, team: r.teamId, perf: this.nickOf(r.performerId), mode: r.mode, tip: r.tip, key: r.key, outcome: r.outcome.type, guesser: r.outcome.guesserNick || null });
    this.phase = this.winner ? 'win' : 'result';
    this._checkBadges();
    this.onEvent('rezultat', { outcome: r.outcome });
    if (this.winner) this._onWin();
    this._changed();
  }
  _recordCardStats(r) {
    const st = this.store.statistici;
    const c = st.cartonase[r.key] || (st.cartonase[r.key] = { text: r.card.text, culoare: r.card.culoare, tip: r.card.tip, jucat: 0, ghicit: 0, furat: 0, notaSuma: 0, notaNr: 0 });
    c.jucat++; if (r.outcome.type !== 'nimeni') c.ghicit++; if (r.outcome.type === 'furat') c.furat++;
    const m = st.moduri[r.mode] || (st.moduri[r.mode] = { jucat: 0, ghicit: 0 });
    m.jucat++; if (r.outcome.type !== 'nimeni') m.ghicit++;
    st.totalRunde++; if (r.outcome.type !== 'nimeni') st.totalGhicite++;
    this.store.save('statistici.json');
  }

  // ---------------------------------------------------------------- note, rapoarte, service
  rate(pid, nota) {
    const r = this.round;
    if (!r || !['play', 'result', 'win'].includes(this.phase) || !r.mode) this.err('Nu e momentul pentru note.');
    if (pid === r.performerId) this.err('Nu-ți poți da notă singur. Frumos ar fi, dar nu.');
    nota = nota | 0; if (nota < 1 || nota > 5) this.err('Nota e între 1 și 5.');
    if (!this.players.get(pid)) this.err('Intră întâi în joc.');
    r.ratings[pid] = nota;
    const perf = this.players.get(r.performerId);
    if (perf) perf.stats.note[r.n + ':' + pid] = nota;
    // statistici cartonaș
    this._checkBadges();
    this._changed();
  }
  report(pid, motiv) {
    const r = (this.phase === 'turn' || this.phase === 'lobby' || this.phase === 'order') ? this.lastRound : this.round;
    if (!r || !r.card) this.err('Nu există un cartonaș de raportat acum.');
    // în timpul rundei, doar performerul vede cartonașul
    if (this.phase === 'play' || this.phase === 'choose' || this.phase === 'countdown' || this.phase === 'casti') {
      if (pid !== r.performerId) this.err('Poți raporta cartonașul după rundă, când îl vede toată lumea.');
    }
    const p = this.players.get(pid); if (!p) this.err('Intră întâi în joc.');
    const rap = { id: rid(), key: r.key, text: r.card.text, culoare: r.card.culoare, tip: r.card.tip, mod: r.card.mod,
      de: p.nick, motiv: String(motiv || '').trim().slice(0, 200), runda: r.n, la: new Date().toISOString() };
    this.store.rapoarte.unshift(rap); this.store.save('rapoarte.json');
    this.onEvent('raport', { nick: p.nick });
    this._changed();
    return rap;
  }
  feedback(pid, text) {
    const p = this.players.get(pid); if (!p) this.err('Intră întâi în joc.');
    text = String(text || '').trim().slice(0, 500); if (!text) this.err('Scrie ceva întâi.');
    this.store.feedback.unshift({ id: rid(), de: p.nick, text, la: new Date().toISOString() });
    this.store.save('feedback.json'); this._changed();
  }
  setService(pid, key, on) {
    this._needAdmin(pid);
    const s = this.store.service;
    const idx = s.findIndex(x => x.key === key);
    if (on && idx < 0) {
      const card = this.cards.find(c => cardKey(c) === key); if (!card) this.err('Cartonaș inexistent.');
      const motive = this.store.rapoarte.filter(x => x.key === key).map(x => x.motiv).filter(Boolean);
      s.unshift({ key, text: card.text, culoare: card.culoare, tip: card.tip, mod: card.mod, motive, adaugat: new Date().toISOString() });
    } else if (!on && idx >= 0) s.splice(idx, 1);
    this.store.save('service.json'); this._changed();
  }
  setOption(pid, k, v) { this._needAdmin(pid); if (k in this.options) this.options[k] = !!v; this._checkBadges(); this._changed(); }

  // ---------------------------------------------------------------- insigne
  _avg(p) {
    const v = Object.values(p.stats.note); if (v.length < 3) return null;
    return v.reduce((a, b) => a + b, 0) / v.length;
  }
  _checkBadges() {
    // „Doamne, ce-ai zis?!” – toți ceilalți jucători din echipe au dat 5 în aceeași rundă
    const r = this.round;
    if (r && r.mode && ['result', 'win'].includes(this.phase)) {
      const perf = this.players.get(r.performerId);
      const others = [...this.players.values()].filter(p => p.teamId && p.id !== r.performerId);
      if (perf && others.length >= 2 && !r._toti5 && others.every(p => r.ratings[p.id] === 5)) { r._toti5 = true; perf.stats.rundeCuToti5++; }
    }
    for (const p of this.players.values()) {
      const s = Object.assign({}, p.stats, { medie: this._avg(p) });
      for (const b of INSIGNE) {
        if (!p.stats.insigne.includes(b.id) && b.test(s, this.options)) {
          p.stats.insigne.push(b.id);
          this.onEvent('insigna', { nick: p.nick, sym: p.sym, insigna: { id: b.id, emoji: b.emoji, nume: b.nume, desc: b.desc } });
        }
      }
    }
  }

  // ---------------------------------------------------------------- final
  _onWin() {
    const t = this.team(this.winner);
    const st = this.store.statistici;
    st.jocuri.unshift({ inceput: new Date(this.gameStartedAt).toISOString(), sfarsit: new Date().toISOString(), castigator: t.nume, runde: this.roundNo,
      echipe: this.teams.map(x => ({ nume: x.nume, pozitie: x.pos, jucatori: x.members.map(id => this.nickOf(id)) })),
      clasament: this.leaderboard().map(x => ({ nick: x.nick, puncte: x.puncte, ghiciri: x.ghiciri, medie: x.medie, insigne: x.insigne.map(b => b.nume) })) });
    st.jocuri = st.jocuri.slice(0, 200);
    this.store.save('statistici.json');
    this.winAt = Date.now();
    this.resetIn = RESET_DUPA_VICTORIE;
    this._timer = setInterval(() => {
      this.resetIn--; if (this.resetIn <= 0) this.newGame(null, true); else this._changed();
    }, 1000 / this.timeScale);
  }
  next(pid) {
    if (this.phase !== 'result') this.err('Runda nu s-a încheiat încă.');
    const r = this.round;
    const up = this.upcoming();
    const nextPerf = up && up.performerId;
    if (!(this.isAdmin(pid) || pid === r.performerId || pid === nextPerf)) this.err('Runda următoare o pornește adminul, cel care a jucat sau cel care urmează.');
    this.nextTurn();
  }
  newGame(pid, auto) {
    if (!auto) this._needAdmin(pid);
    this._saveRoundRatings(this.round);
    this._resetGameState();
    this.phase = 'lobby';
    this.onEvent('joc-nou', {});
    this._changed();
  }

  // ---------------------------------------------------------------- vederi
  leaderboard() {
    return [...this.players.values()].filter(p => p.teamId || p.stats.puncte).map(p => {
      const m = this._avg(p), n = Object.values(p.stats.note);
      return { id: p.id, nick: p.nick, sym: p.sym, teamId: p.teamId, puncte: p.stats.puncte, ghiciri: p.stats.ghiciri,
        runde: p.stats.runde, rundePerformer: p.stats.rundePerformer, medie: m == null ? (n.length ? +(n.reduce((a, b) => a + b, 0) / n.length).toFixed(1) : null) : +m.toFixed(1),
        nrNote: n.length, insigne: p.stats.insigne.map(id => { const b = INSIGNE.find(x => x.id === id); return { id, emoji: b.emoji, nume: b.nume, desc: b.desc }; }) };
    }).sort((a, b) => b.puncte - a.puncte || b.ghiciri - a.ghiciri || (b.medie || 0) - (a.medie || 0) || a.nick.localeCompare(b.nick));
  }
  publicPlayer(p) { return { id: p.id, nick: p.nick, sym: p.sym, teamId: p.teamId, online: p.online > 0, admin: p.id === this.adminId }; }
  view(viewerId) {
    const r = this.round;
    const me = viewerId ? this.players.get(viewerId) : null;
    const isPerf = r && me && r.performerId === me.id;
    const reveal = r && r.card && (['result', 'win'].includes(this.phase) || isPerf);
    const cardPublic = r ? {
      n: r.n, teamId: r.teamId, performerId: r.performerId, performer: this.nickOf(r.performerId), square: r.square, culoare: r.culoare, icon: r.icon, toti: r.toti, bonus: !!r.bonus, drawAspect: r.drawAspect || 1,
      forcedMode: r.forcedMode, tip: r.tip, mode: r.mode, casti: r.casti || null, solo: this.soloRound(r), timeLeft: r.timeLeft, countdown: r.countdown, locked: r.locked,
      claim: r.claim ? { playerId: r.claim.playerId, nick: this.nickOf(r.claim.playerId), via: r.claim.via, yes: r.claim.yes.map(id => this.nickOf(id)), no: r.claim.no.map(id => this.nickOf(id)), yesIds: r.claim.yes, noIds: r.claim.no } : null,
      outcome: r.outcome, nrNote: Object.keys(r.ratings).length, myRating: me ? r.ratings[me.id] || 0 : 0,
      card: reveal ? r.card : null, key: reveal ? r.key : null,
      raportat: reveal ? this.store.rapoarte.filter(x => x.key === r.key).length : 0,
      inService: reveal ? this.store.service.some(s => s.key === r.key) : false
    } : null;
    const v = {
      phase: this.phase, roundNo: this.roundNo, timp: TIMP_RUNDA, finish: FINISH,
      players: [...this.players.values()].map(p => this.publicPlayer(p)),
      teams: this.teams.map(t => ({ id: t.id, nume: t.nume, culoare: t.culoare, members: t.members, pos: t.pos, puncte: t.puncte,
        nextPerformer: t.members.length ? t.members[t.perfIdx % t.members.length] : null })),
      order: this.order, turnIdx: this.turnIdx, activeTeam: this.activeTeam() ? this.activeTeam().id : null,
      round: cardPublic, winner: this.winner, resetIn: this.resetIn, teamError: this.phase === 'lobby' ? this.validateTeams() : null,
      leaderboard: this.leaderboard(), adminId: this.adminId, adminNick: ADMIN_NICK, biggyPresent: this.biggyPresent(), upcoming: this.phase === 'result' ? this.upcoming() : null, options: this.options
    };
    if (me) {
      v.me = Object.assign(this.publicPlayer(me), { stats: me.stats, isAdmin: me.id === this.adminId, isPerformer: !!isPerf });
      if (me.id === this.adminId) v.admin = this.adminView();
    }
    return v;
  }
  adminView() {
    const st = this.store.statistici;
    const cards = Object.entries(st.cartonase).map(([k, c]) => Object.assign({ key: k }, c));
    const rated = cards.filter(c => c.notaNr > 0).map(c => Object.assign(c, { medie: +(c.notaSuma / c.notaNr).toFixed(2) }));
    const byKey = {};
    for (const r of this.store.rapoarte) { (byKey[r.key] = byKey[r.key] || { key: r.key, text: r.text, culoare: r.culoare, tip: r.tip, mod: r.mod, nr: 0, motive: [] }); byKey[r.key].nr++; if (r.motiv) byKey[r.key].motive.push(r.de + ': ' + r.motiv); else byKey[r.key].motive.push(r.de + ': (fără motiv)'); }
    return {
      rapoarte: Object.values(byKey).map(x => Object.assign(x, { inService: this.store.service.some(s => s.key === x.key) })),
      service: this.store.service, feedback: this.store.feedback.slice(0, 100),
      statistici: { jocuri: st.jocuri.length, totalRunde: st.totalRunde, totalGhicite: st.totalGhicite, moduri: st.moduri,
        ultimeleJocuri: st.jocuri.slice(0, 5).map(j => ({ sfarsit: j.sfarsit, castigator: j.castigator, runde: j.runde })),
        ceaMaiGrele: cards.filter(c => c.jucat >= 1).sort((a, b) => (a.ghicit / a.jucat) - (b.ghicit / b.jucat) || b.jucat - a.jucat).slice(0, 5),
        celeMaiApreciate: rated.sort((a, b) => b.medie - a.medie).slice(0, 5),
        jocCurent: { runde: this.roundNo, istoric: this.log.slice(-15).reverse().map(l => Object.assign({}, l, { team: (this.team(l.team) || {}).nume })) } },
      totalCartonase: this.cards.length, folositeInJoc: this.used.size
    };
  }
}
Game.CULORI = CULORI; Game.ADMIN_NICK = ADMIN_NICK; Game.pinHash = pinHash; Game.FINISH = FINISH; Game.cardKey = cardKey; Game.parseB = parseB;
module.exports = Game;
