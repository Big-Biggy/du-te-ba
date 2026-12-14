'use strict';
// DU-TE BĂ! – server (local sau online pe Render). Pornește cu: node server.js
const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const Game = require('./lib/game');
const Store = require('./lib/store');

const VERSIUNE = 'v4';
const ROOT = __dirname;
const board = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'tabla.json'), 'utf8'));
const cards = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'cartonase.json'), 'utf8'));
const store = new Store(process.env.DTB_DATE || path.join(ROOT, 'date-salvate'));
const game = new Game({ board, cards, store, timeScale: +process.env.DTB_TIME_SCALE || 1 });

// ------------------------------------------------------------ mod online sau local
const PUBLIC_URL = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
const IS_ONLINE = !!PUBLIC_URL;

let PORT = 0;

function phoneUrl() {
  if (IS_ONLINE) return PUBLIC_URL + '/joc';
  return 'http://' + bestIp() + ':' + PORT + '/joc';
}
function tvUrl() {
  if (IS_ONLINE) return PUBLIC_URL + '/';
  return 'http://' + bestIp() + ':' + PORT + '/';
}

// Local-only helpers (disabled online)
let Retea, lanIps, numeRetea, MANUAL_IP, ales, aleasaManual, candidati, bestIp, nextIp, numePentru, netInfo;
if (!IS_ONLINE) {
  Retea = require('./lib/retea');
  lanIps = () => Retea.candidates();
  numeRetea = Retea.createNames();
  MANUAL_IP = Retea.overrideIp();
  ales = null;
  aleasaManual = false;
  candidati = () => {
    const list = lanIps();
    if (MANUAL_IP && !list.some(x => x.address === MANUAL_IP)) list.unshift({ name: 'aleasă manual', address: MANUAL_IP, score: 0, kind: 'manual' });
    return list;
  };
  bestIp = () => {
    const list = candidati();
    if (ales && (aleasaManual || list.some(x => x.address === ales))) return ales;
    return (list[0] || {}).address || 'localhost';
  };
  nextIp = () => {
    const list = candidati();
    if (list.length < 2) return bestIp();
    const i = list.findIndex(x => x.address === bestIp());
    ales = list[(i + 1) % list.length].address;
    aleasaManual = true;
    return ales;
  };
  numePentru = (x) => {
    const a = lanIps().find(c => c.address === x.address) || x;
    return numeRetea.get(a.name) || '';
  };
  netInfo = () => {
    const ip = bestIp();
    return { ip, port: PORT, phoneUrl: phoneUrl(), manual: aleasaManual || !!MANUAL_IP,
      candidati: candidati().map(x => ({ address: x.address, name: x.name, kind: x.kind, ales: x.address === ip, retea: numePentru(x) })) };
  };
  if (MANUAL_IP) { ales = MANUAL_IP; aleasaManual = true; }
} else {
  // online stubs
  bestIp = () => 'online';
  netInfo = () => ({ ip: 'online', port: PORT, phoneUrl: phoneUrl(), manual: false, candidati: [] });
  nextIp = () => {};
}

// ------------------------------------------------------------ HTTP
const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.get('/', (req, res) => res.sendFile(path.join(ROOT, 'public', 'tv.html')));
app.get(['/joc', '/telefon', '/j'], (req, res) => res.sendFile(path.join(ROOT, 'public', 'telefon.html')));
app.get('/config/tabla.json', (req, res) => res.json(board));
app.get('/info', (req, res) => res.json({ versiune: VERSIUNE, phoneUrl: phoneUrl(), tvUrl: tvUrl(), online: IS_ONLINE, retea: netInfo() }));
app.get('/qr.svg', async (req, res) => {
  try {
    const svg = await QRCode.toString(phoneUrl(), { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0b0a10', light: '#ffffff' } });
    res.type('image/svg+xml').send(svg);
  } catch (e) { res.status(500).send(String(e)); }
});
if (!IS_ONLINE) {
  app.get('/qr/:ip.svg', async (req, res) => {
    const ip = req.params.ip;
    const ok = candidati().some(x => x.address === ip) || /^\d{1,3}(\.\d{1,3}){3}$/.test(ip);
    if (!ok) return res.status(400).send('IP invalid');
    try {
      const svg = await QRCode.toString('http://' + ip + ':' + PORT + '/joc', { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0b0a10', light: '#ffffff' } });
      res.type('image/svg+xml').send(svg);
    } catch (e) { res.status(500).send(String(e)); }
  });
}
app.use(express.static(path.join(ROOT, 'public'), { maxAge: 0 }));

const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e6, pingInterval: 10000, pingTimeout: 20000 });

// ------------------------------------------------------------ stare -> clienți
let pending = null;
function broadcast() {
  if (pending) return;
  pending = setTimeout(() => {
    pending = null;
    for (const s of io.sockets.sockets.values()) {
      if (!s.data.role) continue;
      s.emit('state', game.view(s.data.pid || null));
    }
  }, 25);
}
game.onChange = broadcast;
game.onEvent = (name, data) => {
  if (name === 'kick') {
    for (const s of io.sockets.sockets.values()) if (s.data.pid === data.playerId) { s.data.pid = null; s.emit('kicked'); }
    return;
  }
  io.emit('ev', { name, data });
};

const ACTIONS = {
  teamCount: (pid, a) => game.setTeamCount(pid, a.n),
  assign: (pid, a) => game.assign(pid, a.playerId, a.teamId),
  shuffle: (pid) => game.shuffleTeams(pid),
  remove: (pid, a) => game.removePlayer(pid, a.playerId),
  start: (pid) => game.start(pid),
  skipOrder: (pid) => game.skipOrder(pid),
  draw: (pid) => game.draw(pid),
  choose: (pid, a) => game.choose(pid, a.mode),
  casti: (pid, a) => game.casti(pid, !!a.on),
  castiGata: (pid) => game.castiGata(pid),
  claim: (pid, a) => game.claim(pid, a.via),
  cancelClaim: (pid) => game.cancelClaim(pid),
  vote: (pid, a) => game.vote(pid, !!a.ok),
  giveUp: (pid) => game.giveUp(pid),
  rate: (pid, a) => game.rate(pid, a.nota),
  report: (pid, a) => game.report(pid, a.motiv),
  feedback: (pid, a) => game.feedback(pid, a.text),
  service: (pid, a) => game.setService(pid, a.key, a.on),
  option: (pid, a) => game.setOption(pid, a.k, a.v),
  next: (pid) => game.next(pid),
  newGame: (pid) => game.newGame(pid)
};
if (process.env.DTB_DEBUG === '1') ACTIONS.debugPos = (pid, a) => { const t = game.team(a.teamId); if (t) { t.pos = a.pos; game.onChange(); } };

io.on('connection', (socket) => {
  socket.on('hello', (msg, ack) => {
    socket.data.role = msg && msg.role === 'tv' ? 'tv' : 'phone';
    socket.emit('state', game.view(socket.data.pid || null));
    if (typeof ack === 'function') ack({ ok: true, versiune: VERSIUNE, phoneUrl: phoneUrl(), retea: netInfo() });
  });
  socket.on('join', (msg, ack) => {
    try {
      const p = game.join(msg || {});
      if (socket.data.pid && socket.data.pid !== p.id) game.setOnline(socket.data.pid, -1);
      if (socket.data.pid !== p.id) { socket.data.pid = p.id; game.setOnline(p.id, +1); }
      socket.data.role = 'phone';
      broadcast();
      if (typeof ack === 'function') ack({ ok: true, id: p.id, nick: p.nick });
    } catch (e) { if (typeof ack === 'function') ack({ ok: false, error: e.userMessage || 'Eroare: ' + e.message }); }
  });
  socket.on('leave', () => { if (socket.data.pid) { game.setOnline(socket.data.pid, -1); socket.data.pid = null; broadcast(); } });
  socket.on('act', (msg, ack) => {
    const fn = msg && ACTIONS[msg.type];
    try {
      if (!fn) throw new Error('Acțiune necunoscută');
      if (!socket.data.pid) { const e = new Error('Intră întâi în joc.'); e.userMessage = e.message; throw e; }
      const r = fn(socket.data.pid, msg);
      if (typeof ack === 'function') ack({ ok: true, result: r && r.id ? { id: r.id } : null });
    } catch (e) {
      if (!e.userMessage) console.error(e);
      if (typeof ack === 'function') ack({ ok: false, error: e.userMessage || 'Eroare: ' + e.message });
    }
  });
  socket.on('draw:stroke', (s) => {
    if (!s || !Array.isArray(s.p) || s.p.length > 400) return;
    const clean = { id: String(s.id || '').slice(0, 20), c: /^#[0-9a-f]{3,8}$/i.test(s.c) ? s.c : '#111111', w: Math.max(0.002, Math.min(0.08, +s.w || 0.01)),
      p: s.p.filter(q => Array.isArray(q) && q.length === 2).map(q => [Math.max(0, Math.min(1, +q[0] || 0)), Math.max(0, Math.min(1, +q[1] || 0))]) };
    if (game.stroke(socket.data.pid, clean)) socket.broadcast.emit('draw:stroke', clean);
  });
  socket.on('draw:aspect', (a) => { if (game.setDrawAspect(socket.data.pid, a && a.a)) socket.broadcast.emit('draw:aspect', { a: game.round.drawAspect }); });
  socket.on('draw:clear', () => { if (game.clearDrawing(socket.data.pid)) io.emit('draw:clear'); });
  socket.on('draw:sync', (_, ack) => {
    const r = game.round;
    if (typeof ack === 'function') ack(r && r.mode === 'DESENEAZĂ' ? { n: r.n, strokes: r.strokes, a: r.drawAspect || 1 } : { n: r ? r.n : 0, strokes: [] });
  });
  if (!IS_ONLINE) {
    socket.on('retea:next', (_, ack) => {
      if (socket.data.role === 'tv') { nextIp(); io.emit('retea', netInfo()); }
      if (typeof ack === 'function') ack(netInfo());
    });
  }
  socket.on('disconnect', () => { if (socket.data.pid) game.setOnline(socket.data.pid, -1); });
});

// ------------------------------------------------------------ pornire
function listen(port, triesLeft) {
  server.once('error', (e) => {
    if (e.code === 'EADDRINUSE' && triesLeft > 0) { console.log(`Portul ${port} e ocupat, încerc ${port + 1}...`); listen(port + 1, triesLeft - 1); }
    else { console.error('Nu pot porni serverul:', e.message); process.exit(1); }
  });
  server.listen(port, '0.0.0.0');
}
server.once('listening', () => {
  PORT = server.address().port;
  const line = '='.repeat(64);
  console.log(line);
  console.log('  DU-TE BĂ! ' + VERSIUNE + (IS_ONLINE ? ' – ONLINE' : ' – local'));
  console.log(line);
  console.log('  TV:        ' + tvUrl());
  console.log('  Telefoane: ' + phoneUrl());
  if (!IS_ONLINE) {
    const ips = candidati();
    const alesAcum = bestIp();
    console.log('  Pe acest PC: http://localhost:' + PORT + '/');
    if (MANUAL_IP) console.log('  Adresa a fost aleasă manual (HOST_IP / --ip): ' + MANUAL_IP);
    console.log('  Adrese găsite în rețea (► = cea din codul QR):');
    for (const x of ips) console.log('   ' + (x.address === alesAcum ? '► ' : '  ') + 'http://' + x.address + ':' + PORT + '/joc   (' + x.name + (x.kind && x.kind !== x.name ? ', ' + x.kind : '') + ')');
    if (ips.length > 1) console.log('  Dacă un telefon nu se conectează: pe TV, în lobby, apasă tasta N sau butonul „altă adresă”.');
    if (!ips.length) console.log('  ATENȚIE: nu am găsit o rețea Wi-Fi/LAN. Telefoanele nu se vor putea conecta.');
    const actualizeazaNume = () => numeRetea.refresh().then(ch => { if (ch) io.emit('retea', netInfo()); });
    actualizeazaNume();
    setInterval(actualizeazaNume, 20000).unref();
    if (process.env.DTB_OPEN === '1') {
      const url = `http://localhost:${PORT}/`;
      const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}" >/dev/null 2>&1`;
      require('child_process').exec(cmd, () => {});
    }
  } else {
    console.log('  Mod ONLINE activ. PUBLIC_URL = ' + PUBLIC_URL);
  }
  console.log('  Oprește jocul cu Ctrl+C.');
  console.log(line);
});
listen(+process.env.PORT || 3000, 10);

function shutdown() { try { store.flush(); } catch (e) {} process.exit(0); }
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
module.exports = { server, game };
