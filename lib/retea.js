'use strict';
// DU-TE BĂ! v3 – alegerea adresei IP din rețeaua locală pentru codul QR.
// v4: + numele rețelei (SSID / profilul de rețea) pentru fiecare adresă, afișat pe TV lângă QR.
// Reguli: se preferă adaptorul Wi-Fi; se exclud adaptoarele VPN (NordVPN/OpenVPN/TAP/TUN),
// adresele 10.100.x (NordVPN) și adresele 169.254.x (fără rețea).
const os = require('os');

const VPN_NAME = /nordvpn|openvpn|\btap\b|\btun\b|tap-|tun-|tap windows|local area connection/i;
const VIRTUAL_NAME = /virtual|vmware|vbox|hyper-v|vethernet|wsl|docker|loopback|bluetooth|tailscale|zerotier|vpn|hamachi|radmin/i;
const WIFI_NAME = /wi-?fi|wlan|wireless|802\.11|^wl[a-z]?\d/i;
const ETH_NAME = /ethernet|^eth\d|^en\d|^en[ospx]/i;

function isV4(a) { return a && (a.family === 'IPv4' || a.family === 4); }

// Întoarce toate adresele candidate, sortate de la cea mai bună la cea mai slabă.
function candidates(nets) {
  nets = nets || os.networkInterfaces();
  const out = [];
  for (const [name, list] of Object.entries(nets || {})) {
    for (const a of list || []) {
      if (!isV4(a) || a.internal) continue;
      const ip = a.address;
      if (/^169\.254\./.test(ip)) continue;          // adaptor fără rețea
      if (/^10\.100\./.test(ip)) continue;           // NordVPN
      if (/nordvpn|openvpn/i.test(name)) continue;   // adaptor VPN
      let score = 0;
      if (/^192\.168\./.test(ip)) score += 30;
      else if (/^10\./.test(ip)) score += 20;
      else if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) score += 10;
      if (VIRTUAL_NAME.test(name) || VPN_NAME.test(name)) score -= 50;
      if (WIFI_NAME.test(name)) score += 25;         // Wi-Fi clar înaintea cablului
      else if (ETH_NAME.test(name)) score += 5;
      const kind = WIFI_NAME.test(name) ? 'Wi-Fi' : ETH_NAME.test(name) ? 'cablu' : 'altă rețea';
      out.push({ name, address: ip, score, kind });
    }
  }
  return out.sort((a, b) => b.score - a.score); // sortarea e stabilă: la scor egal rămâne ordinea sistemului
}

// Suprascriere manuală: variabila HOST_IP sau argumentul --ip 192.168.x.x / --ip=192.168.x.x
function overrideIp(env, argv) {
  env = env || process.env; argv = argv || process.argv;
  let v = (env.HOST_IP || '').trim();
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--ip' && argv[i + 1]) v = String(argv[i + 1]).trim();
    else if (/^--ip=/.test(argv[i])) v = argv[i].slice(5).trim();
  }
  if (!v) v = (env.DTB_IP || '').trim(); // compatibilitate cu versiunile vechi
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(v) ? v : null;
}


// ------------------------------------------------------------------ v4: numele rețelei
// Pentru fiecare adaptor aflăm numele rețelei la care e conectat:
//  - Windows: `netsh wlan show interfaces` (SSID-ul Wi-Fi) și PowerShell Get-NetConnectionProfile
//    (InterfaceAlias -> Name, ex. „Ethernet 2” = „Bytes Motherload”);
//  - Linux: nmcli / iwgetid; macOS: networksetup.
// Dacă nu se găsește niciun nume, TV-ul ascunde linia.
const { execFile } = require('child_process');

function defaultExec(cmd, args) {
  return new Promise((resolve) => {
    try {
      execFile(cmd, args, { timeout: 8000, windowsHide: true, maxBuffer: 1 << 20, encoding: 'utf8' }, (err, stdout) => resolve(err ? '' : String(stdout || '')));
    } catch (e) { resolve(''); }
  });
}

const NUME_GOALE = /^(unidentified network|network|identifying\.*|re[tț]ea neidentificat[aă]|re[tț]ea)$/i;
function curata(n) {
  n = String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return n && !NUME_GOALE.test(n) ? n.slice(0, 64) : '';
}

// netsh wlan show interfaces -> { 'Wi-Fi': 'World Wide Web' } (merge și pe Windows în română: „Nume”)
function parseNetsh(text) {
  const out = {};
  let iface = null;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) continue;
    const m = line.match(/^\s*([^:]+?)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].trim(), val = m[2].trim();
    if (/^(name|nume)$/i.test(key)) { iface = val; continue; }   // prima linie din fiecare bloc de interfață
    if (/^ssid$/i.test(key) && iface) { const s = curata(val); if (s) out[iface] = s; }
  }
  return out;
}

// PowerShell Get-NetConnectionProfile | Select InterfaceAlias,Name | ConvertTo-Json -> { 'Ethernet 2': 'Bytes Motherload' }
function parseProfiles(text) {
  const out = {};
  let j;
  try { j = JSON.parse(String(text || '').replace(/^\uFEFF/, '').trim() || 'null'); } catch (e) { return out; }
  if (!j) return out;
  for (const p of Array.isArray(j) ? j : [j]) {
    if (p && p.InterfaceAlias) { const s = curata(p.Name); if (s) out[String(p.InterfaceAlias)] = s; }
  }
  return out;
}

// nmcli -t -f DEVICE,CONNECTION device status  ->  wlan0:Casa  (două puncte din nume sunt scrise \:)
function parseNmcli(text) {
  const out = {};
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.match(/^((?:[^:\\]|\\.)+):((?:[^:\\]|\\.)*)$/);
    if (!m) continue;
    const dev = m[1].replace(/\\(.)/g, '$1'), con = curata(m[2].replace(/\\(.)/g, '$1'));
    if (dev && con && con !== '--') out[dev] = con;
  }
  return out;
}

async function readNames(opts) {
  opts = opts || {};
  const exec = opts.exec || defaultExec;
  const platform = opts.platform || process.env.DTB_PLATFORM || process.platform;
  const out = {};
  if (platform === 'win32') {
    const [profiles, wifi] = await Promise.all([
      exec('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Get-NetConnectionProfile | Select-Object InterfaceAlias,Name | ConvertTo-Json -Compress']),
      exec('netsh', ['wlan', 'show', 'interfaces'])
    ]);
    Object.assign(out, parseProfiles(profiles), parseNetsh(wifi));   // SSID-ul real are prioritate pentru Wi-Fi
  } else if (platform === 'darwin') {
    for (const dev of ['en0', 'en1']) {
      const t = await exec('networksetup', ['-getairportnetwork', dev]);
      const m = String(t).match(/:\s*(.+)\s*$/);
      if (m && !/not associated|off/i.test(t)) { const s = curata(m[1]); if (s) out[dev] = s; }
    }
  } else {
    Object.assign(out, parseNmcli(await exec('nmcli', ['-t', '-f', 'DEVICE,CONNECTION', 'device', 'status'])));
    const iw = await exec('iwgetid', []);
    for (const line of String(iw).split(/\r?\n/)) { const m = line.match(/^(\S+)\s+ESSID:"(.*)"/); if (m && !out[m[1]]) { const s = curata(m[2]); if (s) out[m[1]] = s; } }
  }
  return out;
}

// Ține minte numele rețelelor (citite în fundal, ca să nu blocheze serverul). get(numeAdaptor) -> text sau ''.
function createNames(opts) {
  let map = {};
  let busy = null;
  function refresh() {
    if (busy) return busy;
    busy = readNames(opts).then((m) => {
      const schimbat = JSON.stringify(m) !== JSON.stringify(map);
      map = m; return schimbat;
    }).catch(() => false).then((x) => { busy = null; return x; });
    return busy;
  }
  function get(adaptor) {
    if (!adaptor) return '';
    if (Object.prototype.hasOwnProperty.call(map, adaptor)) return map[adaptor];
    const k = Object.keys(map).find((x) => x.toLowerCase() === String(adaptor).toLowerCase());
    return k ? map[k] : '';
  }
  return { refresh, get, all: () => Object.assign({}, map) };
}

module.exports = { candidates, overrideIp, readNames, createNames, parseNetsh, parseProfiles, parseNmcli };
