'use strict';
// Salvare simplă în fișiere JSON (fără bază de date). Supraviețuiește la repornire.
const fs = require('fs');
const path = require('path');

class Store {
  constructor(dir) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true });
    this.rapoarte = this._load('rapoarte.json', []);
    this.service = this._load('service.json', []);
    this.feedback = this._load('feedback.json', []);
    this.adminCont = this._load('admin.json', null); // { nick:'Biggy', salt, pinHash } – PIN-ul lui Biggy (doar hash)
    this.statistici = this._load('statistici.json', { jocuri: [], cartonase: {}, moduri: {}, totalRunde: 0, totalGhicite: 0 });
    this._timers = {};
  }
  _file(n) { return path.join(this.dir, n); }
  _load(n, def) {
    try { return JSON.parse(fs.readFileSync(this._file(n), 'utf8')); } catch (e) { return def; }
  }
  save(n) {
    const map = { 'admin.json': 'adminCont', 'rapoarte.json': 'rapoarte', 'service.json': 'service', 'feedback.json': 'feedback', 'statistici.json': 'statistici' };
    clearTimeout(this._timers[n]);
    this._timers[n] = setTimeout(() => this.saveNow(n, this[map[n]]), 150);
  }
  saveNow(n, data) {
    const f = this._file(n), tmp = f + '.tmp';
    try { fs.writeFileSync(tmp, JSON.stringify(data, null, 1), 'utf8'); fs.renameSync(tmp, f); }
    catch (e) { console.error('Nu pot salva', n, e.message); }
  }
  flush() {
    Object.keys(this._timers).forEach(k => clearTimeout(this._timers[k]));
    this.saveNow('rapoarte.json', this.rapoarte); this.saveNow('service.json', this.service);
    this.saveNow('feedback.json', this.feedback); this.saveNow('statistici.json', this.statistici);
    if (this.adminCont) this.saveNow('admin.json', this.adminCont);
  }
}
module.exports = Store;
