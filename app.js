/* SURM 601 study site — app logic (no framework). */
(() => {
'use strict';
const CFG = window.SURM_CONFIG || {};
const V = CFG.build || 'dev';
const FINAL = new Date(CFG.final || '2026-12-20T08:00:00+03:00');
const OSCE = new Date(CFG.osce || '2026-12-24T08:00:00+03:00');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
// decode any HTML entity already in the text (e.g. "2&ndash;3", "&gt; 7.45") before escaping, so it shows as the character (Maan's report #1, 16 Dec 2026)
const _ent = document.createElement('textarea');
const deent = s => { s = String(s ?? ''); if (s.indexOf('&') < 0) return s; _ent.innerHTML = s; return _ent.value; };
const esc = s => deent(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safe = s => esc(s).replace(/&lt;(\/?)(strong|em|b|i|sub|sup|br)\s*\/?&gt;/g, '<$1$2>').replace(/\n/g, '<br>');
const LET = 'ABCDE';
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pad = n => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const LS = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } }
};
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ago = ts => { if (!ts) return '–'; const s = (Date.now() - new Date(ts).getTime()) / 1000; if (s < 90) return 'just now'; if (s < 3600) return Math.round(s / 60) + ' min ago'; if (s < 86400) return Math.round(s / 3600) + ' h ago'; return Math.round(s / 86400) + ' d ago'; };
const main = $('#main');

/* ================= data ================= */
let M = null; const TC = {}, PC = {};
async function getJSON(u) { const r = await fetch(u + (u.includes('?') ? '&' : '?') + 'v=' + V); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }
function topic(id) { return TC[id] || (TC[id] = getJSON('data/' + id + '.json').catch(e => { delete TC[id]; throw e; })); }
function practice(id) { const t = tmeta(id); if (!t || !t.pb) return Promise.resolve([]); return PC[id] || (PC[id] = getJSON('data/practice/' + id + '.json').catch(e => { delete PC[id]; throw e; })); }
const tmeta = id => M.topics.find(t => t.id === id);
const mmeta = id => M.modules.find(m => m.id === id);
const nsec = t => (t.secs && t.secs.length) || 6;
const uniq = a => { const m = new Map(); a.forEach(x => { if (!m.has(x.id)) m.set(x.id, x); }); return [...m.values()]; };
const lecQs = d => uniq([].concat(...((d.hy ? d.hy.sections : []).concat(d.sections)).map(s => s.qs)));
const lecViva = d => uniq(((d.hy && d.hy.viva) || []).concat(d.viva || []));
const lecRapid = d => uniq(((d.hy && d.hy.rapid) || []).concat(d.rapid || []));
function normTopics() {   // a lecture whose section layout changed (long → concise) starts its reading ticks again
  if (!S || !M) return;
  for (const [id, tp] of Object.entries(S.topics)) { const t = tmeta(id); if (!t || !t.sv || tp.sv === t.sv) continue;
    if (!tp.sv && t.sv[0] === 'f') { tp.sv = t.sv; continue; }
    tp.p = []; tp.sv = t.sv; delete tp.r1; delete tp.r2; tp.last = null; }
}
const readyTopics = () => M.topics.filter(t => t.ready);

/* ================= per-person store ================= */
const DEV = LS.get('surm601:dev') || (() => { const d = Math.random().toString(36).slice(2, 10); LS.set('surm601:dev', d); return d; })();
let CODE = null, S = null;
const pkey = () => 'surm601:p:' + (CODE || 'local');
function blank(name) { return { v: 3, name: name || '', created: Date.now(), topics: {}, q: {}, cards: {}, viva: {}, xp: {}, sec: {}, tm: {}, st: {}, vc: {}, vs: {}, badges: {}, ev: {}, best: { combo: 0 }, set: { goal: 150, t: 0 }, at: Date.now() }; }
/* 16 Dec 2026: the old "Urology Overview" page became two lectures (report #2): A = urology-orientation, B = hematuria-luts.
   Old reading ticks, answers, cards and viva marks move to the new pages. It runs on every state that is loaded or merged,
   so an old copy from the server or another device is moved too (the old id no longer exists, so it is safe to repeat). */
const URO = { o: 'urology-overview', A: 'urology-orientation', B: 'hematuria-luts', pb: ['pb99', 'pb100', 'pb101', 'pb102', 'pb104', 'pb108'],
  q: {'0.0':'A0.0','0.1':'A0.1','0.2':'A0.2','1.0':'B2.0','1.1':'B2.1','1.2':'B2.2','1.3':'B2.3','2.0':'A4.0','2.1':'B7.0','2.2':'B7.1','2.3':'B7.2','2.4':'B7.3','2.5':'B7.4','3.0':'B0.0','3.1':'B0.1','3.2':'B0.2','3.3':'B0.3','3.4':'B0.4','4.0':'B1.0','4.1':'B1.1','4.2':'B1.2','4.3':'B1.3','4.4':'B1.4','4.5':'B1.5','5.0':'A1.0','5.1':'A1.1','5.2':'A1.2','5.3':'A1.3','5.4':'A1.4','5.5':'A1.5','6.0':'A2.0','6.1':'A2.1','6.2':'A2.2','6.3':'A2.3','6.4':'A2.4','7.0':'B3.0','7.1':'B3.1','7.2':'B3.2','7.3':'B3.3','7.4':'B3.4','7.5':'B3.5','8.0':'B4.0','8.1':'B4.1','8.2':'B4.2','8.3':'B4.3','8.4':'B4.4','9.0':'B5.0','9.1':'B5.1','9.2':'B5.2','9.3':'B5.3','9.4':'B5.4','10.0':'B6.0','10.1':'B6.1','10.2':'B6.2','10.3':'B6.3','10.4':'B6.4','11.0':'A3.0','11.1':'A3.1','11.2':'A3.2','11.3':'A3.3','11.4':'A3.4','11.5':'A3.5'},
  r: 'A0,B0,B1,B2,B3,B4,A1,B5,B6,B7,B8,B9,B10,B11,B12,B13,B14,B15,A2,A3,B16,A4,A5,A6,A7,B17,B18,B19,B20,B21,B22,B23,B24,B25,B26,B27,B28,B29,A8,A9'.split(','), v: 'B0,B1,B2,B3,B4,B5,B6,A3,B7,B8,A6,A1,B9,B10,B11,B12,B13,B14,B15,B16,B17,B18,A12,B19,A17,A18,A19'.split(','),
  sec: { B: [0, 2, 1, 5], A: [null, 3, 4, 5] }, sv: { A: 'h4', B: 'h4' } };
function migUro(s) {
  const O = URO.o, pre = O + '.', to = c => URO[c[0]];
  for (const k of ['q', 'cards', 'viva']) {
    const box = s[k]; if (!box) continue;
    for (const id of Object.keys(box)) {
      const v = box[id];
      if (!id.startsWith(pre)) { if (v && v.tid === O) v.tid = URO.pb.includes(id) ? URO.B : URO.A; continue; }
      const rest = id.slice(pre.length); let c = null, nid = null, mm;
      if (k === 'q' && URO.q[rest]) { c = URO.q[rest]; nid = to(c) + '.' + c.slice(1); }
      else if ((mm = /^r(\d+)$/.exec(rest)) && URO.r[mm[1]]) { c = URO.r[mm[1]]; nid = to(c) + '.r' + c.slice(1); }
      else if ((mm = /^v(\d+)$/.exec(rest)) && URO.v[mm[1]]) { c = URO.v[mm[1]]; nid = to(c) + '.v' + c.slice(1); }
      delete box[id];
      if (!nid) continue;
      if (v && typeof v === 'object' && v.tid) v.tid = to(c);
      const cur = box[nid]; if (!cur || ((v && v.t) || 0) > (cur.t || 0)) box[nid] = v;
    }
  }
  const tp = s.topics && s.topics[O];
  if (tp) {
    delete s.topics[O];
    if (tp.sv === 'h6') for (const c of ['B', 'A']) {
      const p = URO.sec[c].map(i => i == null ? 0 : ((tp.p || [])[i] || 0)), tid = URO[c], cur = s.topics[tid];
      if (cur && cur.sv === URO.sv[c]) cur.p = p.map((x, i) => Math.max(x, (cur.p || [])[i] || 0));
      else s.topics[tid] = { p, sv: URO.sv[c], seen: tp.seen, lt: tp.lt, last: null };
      if (c === 'B') for (const k of ['r1', 'r2']) if (tp[k] && !s.topics[tid][k]) s.topics[tid][k] = tp[k];
    }
  }
  return s;
}
function norm(s) { if (!s || s.v !== 3) return null; const b = blank(s.name); for (const k in b) if (s[k] === undefined) s[k] = b[k]; return migUro(s); }
function loadLocal() { const raw = LS.get(pkey()); if (!raw) return null; try { return norm(JSON.parse(raw)); } catch (e) { return null; } }
function save() { if (!S) return; S.at = Date.now(); LS.set(pkey(), JSON.stringify(S)); Sync.queue(); }
function merge(a, b) {
  a = norm(a) || blank(''); b = norm(b) || blank('');
  const o = JSON.parse(JSON.stringify(a));
  o.name = o.name || b.name; o.created = Math.min(a.created || Date.now(), b.created || Date.now());
  for (const [id, tb] of Object.entries(b.topics)) {
    const ta = o.topics[id] || (o.topics[id] = { p: [], sv: tb.sv }); const pa = ta.p || [], pb = tb.p || [];
    const cur = M && tmeta(id) ? tmeta(id).sv : null;
    if ((ta.sv || '') !== (tb.sv || '')) { if (tb.sv && tb.sv === cur) { ta.p = pb.slice(); ta.sv = tb.sv; } }
    else ta.p = Array.from({ length: Math.max(pa.length, pb.length) }, (_, i) => Math.max(pa[i] || 0, pb[i] || 0));
    ta.seen = Math.max(ta.seen || 0, tb.seen || 0);
    if ((tb.lt || 0) > (ta.lt || 0)) { ta.last = tb.last; ta.lt = tb.lt; }
    for (const k of ['r1', 'r2']) if (tb[k] && (!ta[k] || tb[k] < ta[k])) ta[k] = tb[k];
  }
  for (const k of ['q', 'cards', 'viva', 'vc', 'vs']) for (const [id, v] of Object.entries(b[k])) { const c = o[k][id]; if (!c || (v.t || 0) > (c.t || 0)) o[k][id] = v; }
  for (const [id, devs] of Object.entries(b.tm)) { const t = o.tm[id] = o.tm[id] || {}; for (const [dv, n] of Object.entries(devs)) t[dv] = Math.max(t[dv] || 0, n); }
  for (const k of ['xp', 'sec', 'st']) for (const [d, devs] of Object.entries(b[k])) { o[k][d] = o[k][d] || {}; for (const [dv, n] of Object.entries(devs)) o[k][d][dv] = Math.max(o[k][d][dv] || 0, n); }
  for (const [id, ts] of Object.entries(b.badges)) if (!o.badges[id] || ts < o.badges[id]) o.badges[id] = ts;
  for (const [k, v] of Object.entries(b.ev)) o.ev[k] = typeof v === 'number' ? Math.max(o.ev[k] || 0, v) : (o.ev[k] || v);
  o.best.combo = Math.max(o.best.combo || 0, b.best.combo || 0);
  if ((b.set.t || 0) > (o.set.t || 0)) o.set = b.set;
  o.at = Math.max(a.at || 0, b.at || 0);
  return o;
}
const TP = id => S.topics[id] || (S.topics[id] = { p: [] });

/* ================= sync with the Google Sheet ================= */
async function encode(o) {
  const j = JSON.stringify(o);
  if (window.CompressionStream) {
    try {
      const cs = new Blob([j]).stream().pipeThrough(new CompressionStream('gzip'));
      const buf = new Uint8Array(await new Response(cs).arrayBuffer()); let b = '';
      for (let i = 0; i < buf.length; i += 0x8000) b += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      return 'z:' + btoa(b);
    } catch (e) { }
  }
  return 'j:' + j;
}
async function decode(s) {
  if (!s) return null;
  if (s.startsWith('j:')) return JSON.parse(s.slice(2));
  if (s.startsWith('z:')) {
    const bin = atob(s.slice(2)); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const ds = new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip')); return JSON.parse(await new Response(ds).text());
  }
  return null;
}
async function api(a, p, keep) {
  const body = JSON.stringify(Object.assign({ a }, p || {}));
  const r = await fetch(CFG.backend, { method: 'POST', body, keepalive: !!keep && body.length < 60000, redirect: 'follow' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
const Sync = {
  state: 'local', msg: '', timer: null, busy: false, dirty: false,
  on() { return !!(CFG.backend && CODE); },
  set(st, msg) { this.state = st; this.msg = msg || ''; paintSync(); },
  queue() { if (!this.on()) return; this.dirty = true; if (this.state !== 'err') this.set('busy', 'Saving…'); clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 2500); },
  async flush(keep) {
    if (!this.on() || this.busy || !this.dirty) return;
    this.busy = true; this.dirty = false; clearTimeout(this.timer);
    try {
      const s = await encode(S); const r = await api('save', { u: CODE, s, sum: summary() }, keep);
      if (r.ok) this.set('ok'); else { this.set('err', 'Not saved to your account: ' + (r.error || 'error')); }
    } catch (e) { this.dirty = true; this.set('err', 'Offline · saved on this device, will sync later'); }
    this.busy = false; if (this.dirty && this.state !== 'err') this.queue();
  },
  async pull() {
    if (!this.on()) return;
    this.set('busy', 'Loading your progress…');
    try {
      const r = await api('load', { u: CODE });
      if (r.ok) {
        const remote = r.s ? await decode(r.s) : null;
        S = merge(S || blank(r.name), norm(remote) || blank(r.name)); S.name = r.name || S.name;
        LS.set(pkey(), JSON.stringify(S)); this.set('ok'); route(true);
      } else if (r.error === 'not found') { badLink(); this.set('err', 'Link not recognised'); }
      else this.set('err', r.error || 'error');
    } catch (e) { this.set('err', 'Offline · using this device’s copy'); }
  }
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { ltCommit(true); Sync.flush(true); } });
setInterval(() => { if (Sync.dirty && !Sync.busy) Sync.flush(); }, 60000);
// Live updates, no refresh needed: admin messages arrive within a minute; a new site version installs itself
// at a safe moment (no exam running, no popup open, 20 s without touching the page) and keeps the reading position.
let NEWV = false, LAST_INPUT = Date.now();
['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => addEventListener(ev, () => { LAST_INPUT = Date.now(); }, { passive: true }));
async function checkLive() {
  if (document.visibilityState === 'hidden') return;
  if (CODE && S) { loadAdj(); loadInfo(); }
  if (V === 'dev' || NEWV) return;
  try {
    const t = await (await fetch('index.html?nc=' + Date.now(), { cache: 'no-store' })).text();
    const m = t.match(/build: "([^"]+)"/);
    if (m && m[1] !== V) NEWV = true;
  } catch (e) {}
}
async function liveReload() {
  ltCommit(true);
  try { sessionStorage.setItem('surm601:keep', JSON.stringify({ h: location.hash, y: scrollY })); } catch (e) {}
  try { await Sync.flush(true); } catch (e) {}
  location.reload();
}
const safeToReload = () => NEWV && !RUN && $('#modal').hidden && !$('.zoom') && Date.now() - LAST_INPUT > 20000;
setInterval(checkLive, 60000);
setInterval(() => { if (document.visibilityState === 'visible' && safeToReload()) liveReload(); }, 5000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; if (NEWV && !RUN && $('#modal').hidden) liveReload(); else checkLive(); });
function restoreKeep() {   // after an automatic update, return to the same place
  let k = null; try { k = JSON.parse(sessionStorage.getItem('surm601:keep') || 'null'); sessionStorage.removeItem('surm601:keep'); } catch (e) {}
  if (k && k.h === location.hash && k.y > 0) [400, 1200].forEach(ms => setTimeout(() => window.scrollTo(0, k.y), ms));
}
function paintSync() {
  const txt = !CFG.backend || !CODE ? 'Saved on this device' : Sync.state === 'ok' ? 'Synced to your profile' : Sync.state === 'busy' ? (Sync.msg || 'Saving…') : Sync.state === 'err' ? (Sync.msg || 'Not synced') : 'Ready';
  const cls = !CFG.backend || !CODE ? '' : Sync.state === 'ok' ? 'ok' : Sync.state === 'busy' ? 'busy' : Sync.state === 'err' ? 'err' : '';
  $$('.syncline, #syncDot').forEach(e => { e.className = (e.id === 'syncDot' ? 'sync ' : 'sync syncline ') + cls; e.textContent = txt; });
}
const myLink = () => CODE ? location.origin + location.pathname + '?u=' + CODE : '';
function ensureUrl() { if (CODE && new URLSearchParams(location.search).get('u') !== CODE) history.replaceState(null, '', location.pathname + '?u=' + CODE + location.hash); }

/* ================= ranks, XP, streaks, badges ================= */
const RANKS = [[0, 'Intern', 'INT'], [250, 'Resident R1', 'R1'], [700, 'Resident R2', 'R2'], [1400, 'Resident R3', 'R3'], [2400, 'Resident R4', 'R4'],
  [3800, 'Chief Resident', 'CR'], [5600, 'Fellow', 'FEL'], [8000, 'Consultant', 'CON'], [11000, 'Professor of Surgery', 'PROF']];
function rankOf(xp) { let i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++; const n = RANKS[i + 1]; return { i, min: RANKS[i][0], name: RANKS[i][1], ab: RANKS[i][2], next: n ? n[0] : null, nextName: n ? n[1] : null }; }
const sumDev = o => o ? Object.values(o).reduce((a, b) => a + b, 0) : 0;
const dayXP = d => sumDev(S.xp[d]), daySec = d => sumDev(S.sec[d]);
let ADJ = 0;   // admin XP adjustment from data/adj.json (keyed by a hash of the profile code)
const totalXP = () => Math.max(0, Object.keys(S.xp).reduce((a, d) => a + dayXP(d), 0) + ADJ);
let ADJ_OPEN = false, ADJ_WAIT = false;
async function loadAdj() {
  if (!CODE || !(window.crypto && crypto.subtle)) { ADJ = 0; return; }
  try {
    const j = await getJSON('data/adj.json?t=' + Date.now());
    const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(CODE)))).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
    const e = j && j[h]; const x = !e ? { d: 0 } : typeof e === 'number' ? { d: e } : e;
    const done = !!(x.id && S && S.ev && S.ev['adj:' + x.id]);   // accepted once = settled on every device (ev syncs)
    const nv = done ? 0 : (Number(x.d) || 0);
    if (nv !== ADJ) { ADJ = nv; if (S) paintChrome(); }
    if (!done && x.m && x.id) adjPrompt(x);
  } catch (e) { /* keep the last known value */ }
}
/* ---------- "What's new" for everyone, and "your report is fixed" for the reporter ----------
   data/news.json: [{id, t (ms), title, items[]}]; data/notes.json: {sha256(code)[:16]: [{id, t, q, m}]}.
   Each shows once per profile (S.ev syncs across devices); never during an exam or over another window. */
let INFO_OPEN = false, INFO_WAIT = false;
async function codeHash() { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(CODE)))).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16); }
async function loadInfo() {
  if (!CODE || !S || INFO_OPEN || INFO_WAIT || !(window.crypto && crypto.subtle)) return;
  try {
    const [news, notes] = await Promise.all([getJSON('data/news.json?t=' + Date.now()).catch(() => []), getJSON('data/notes.json?t=' + Date.now()).catch(() => ({}))]);
    const mine = (((notes || {})[await codeHash()]) || []).filter(x => x.id && !S.ev['note:' + x.id]);
    if (mine.length) return infoPrompt('note', mine);
    const fresh = (Array.isArray(news) ? news : []).filter(x => x.id && !S.ev['news:' + x.id] && (x.t || 0) > (S.created || 0)).sort((a, b) => (b.t || 0) - (a.t || 0));
    if (fresh.length) return infoPrompt('news', fresh);
  } catch (e) { /* try again at the next check */ }
}
function infoPrompt(kind, list) {
  if (INFO_OPEN) return;
  if (RUN || !$('#modal').hidden || ADJ_OPEN || $('.zoom')) { INFO_WAIT = true; return setTimeout(() => { INFO_WAIT = false; loadInfo(); }, 5000); }
  INFO_OPEN = true;
  const x = list[0], many = list.length > 1;
  const html = kind === 'note'
    ? `<div class="big">✅</div><p class="eyebrow">${many ? list.length + ' reports' : 'Your report'}</p><h2>${esc(many ? 'Your reports are done' : (x.t || 'Your report is fixed'))}</h2>`
      + `<div class="info-list">${list.map(n => `<div class="info-item">${n.q ? `<p class="info-q" dir="auto">${esc(n.q)}</p>` : ''}<p>${safe(n.m || '')}</p></div>`).join('')}</div>`
      + `<p class="muted small">Thank you for helping everyone study with fewer mistakes.</p><button class="btn pri" data-close>Great 👍</button>`
    : `<div class="big">✨</div><p class="eyebrow">What's new</p><h2>${esc(x.title || 'The site was updated')}</h2>`
      + `<ul class="info-news">${(x.items || []).map(i => `<li>${safe(i)}</li>`).join('')}</ul><button class="btn pri" data-close>Got it</button>`;
  modal(html, { onclose: () => {
    const now = Date.now(); list.forEach(n => { S.ev[(kind === 'note' ? 'note:' : 'news:') + n.id] = now; });
    INFO_OPEN = false; save(); setTimeout(loadInfo, 900);
  } });
  if (kind === 'note') confetti(70);
}
function adjPrompt(x) {
  if (ADJ_OPEN || ADJ_WAIT) return;
  if (!$('#modal').hidden) { ADJ_WAIT = true; return setTimeout(() => { ADJ_WAIT = false; adjPrompt(x); }, 1500); }
  ADJ_OPEN = true;
  const m = modal(`<div class="big">📉</div><p class="eyebrow">${Math.abs(x.d)} XP</p><h2 dir="rtl">${esc(x.t || '')}</h2>`
    + `<p dir="rtl" style="text-align:right;white-space:pre-line">${esc(x.m)}</p><button class="btn pri" data-adjok data-sticky>${esc(x.b || 'موافق')}</button>`, { sticky: true });
  m.el.querySelector('[data-adjok]').onclick = () => {
    S.ev['adj:' + x.id] = Date.now(); ADJ = 0; ADJ_OPEN = false; m.close(); save(); paintChrome();
    confetti(90); toast(`+${Math.abs(x.d)} XP · رجعت لك النقاط`, 'gold');
  };
}
function streakInfo() {
  const d = new Date(); let cur = 0;
  if (!dayXP(dkey(d))) d.setDate(d.getDate() - 1);
  while (dayXP(dkey(d)) > 0) { cur++; d.setDate(d.getDate() - 1); }
  const days = Object.keys(S.xp).filter(k => dayXP(k) > 0).sort(); let best = 0, run = 0, prev = null;
  for (const k of days) { const t = new Date(k + 'T12:00:00'); run = prev && (t - prev) / 864e5 < 1.5 ? run + 1 : 1; best = Math.max(best, run); prev = t; }
  return { cur, best: Math.max(best, cur) };
}
let combo = 0, xpToast = null, xpToastN = 0, xpToastT = 0;
function award(n, why) {
  if (!S || !n) return;
  const before = totalXP(), d = dkey(), goal = S.set.goal || 150, dBefore = dayXP(d);
  (S.xp[d] = S.xp[d] || {})[DEV] = (S.xp[d][DEV] || 0) + n;
  const h = new Date().getHours(); if (h < 4) S.ev.night = 1; else if (h < 7) S.ev.dawn = 1;
  toastXP(n, why);
  if (dBefore < goal && dBefore + n >= goal) { S.xp[d][DEV] += 25; setTimeout(() => { toast('🎯 Daily goal reached · +25 XP', 'gold'); confetti(90); }, 400); }
  const r0 = rankOf(before), r1 = rankOf(totalXP());
  save(); checkBadges(); paintChrome();
  if (r1.i > r0.i) setTimeout(() => promote(r1), 700);
}
const BADGES = [
  ['first-cut', '✂️', 'First incision', 'Finish your first section', st => st.secDone >= 1],
  ['scrubbed', '🧤', 'Scrubbed in', 'Read a whole lecture once', st => st.r1 >= 1],
  ['second-look', '🔁', 'Second look', 'Read a lecture a second time', st => st.r2 >= 1],
  ['five', '📚', 'Five down', 'Read five lectures once', st => st.r1 >= 5],
  ['ward-round', '🩺', 'Ward round', 'Answer 50 questions', st => st.answered >= 50],
  ['grand-round', '🏛️', 'Grand round', 'Answer 500 questions', st => st.answered >= 500],
  ['sharp', '🎯', 'Sharp shooter', '10 correct answers in a row', () => S.best.combo >= 10],
  ['consultant-ok', '👨‍⚕️', 'The consultant nodded', 'Nail 25 consultant questions', st => st.vivaDone >= 25],
  ['on-call', '🔥', 'On call', 'Study 3 days in a row', st => st.bestStreak >= 3],
  ['week-call', '📟', 'Week on call', 'Study 7 days in a row', st => st.bestStreak >= 7],
  ['night', '🌙', 'Night shift', 'Study after midnight', () => !!S.ev.night],
  ['dawn', '🌅', 'Morning list', 'Study before 7 am', () => !!S.ev.dawn],
  ['golden', '⏱️', 'Golden hour', 'Earn 300 XP in one day', st => st.bestDay >= 300],
  ['clean', '🧽', 'Clean slate', 'Fix 20 mistakes', () => (S.ev.fixed || 0) >= 20],
  ['cards', '⚡', 'Rapid fire', 'Mark 100 recall cards as known', st => st.known >= 100],
  ['mock', '📝', 'Mock exam', 'Finish a 50-question exam simulation', () => !!S.ev.mock50],
  ['final-ready', '🏁', 'Final block covered', 'Read every final-block lecture once', st => st.fT > 0 && st.fr1 === st.fT],
  ['curriculum', '🏆', 'Twice through', 'Read every lecture twice', st => st.r2 === st.total],
];
function checkBadges() {
  const st = stats(); const got = [];
  for (const [id, icon, name, desc, test] of BADGES) if (!S.badges[id] && test(st)) { S.badges[id] = Date.now(); got.push([icon, name]); }
  if (got.length) { save(); got.forEach(([i, n], k) => setTimeout(() => { toast(`${i} Badge unlocked · ${n}`, 'gold'); confetti(70); }, 900 + k * 700)); }
}
function stats() {
  let r1 = 0, r2 = 0, fr1 = 0, fT = 0, ready = 0, units = 0, done = 0, secDone = 0;
  for (const t of M.topics) {
    if (t.nif) continue;   // not in the final: shown, but not counted in progress or pace
    const n = nsec(t), p = (S.topics[t.id] || {}).p || []; let c1 = 0, c2 = 0;
    for (let i = 0; i < n; i++) { if ((p[i] || 0) >= 1) c1++; if ((p[i] || 0) >= 2) c2++; }
    units += 2 * n; done += c1 + c2; secDone += c1;
    if (t.ready) { ready++; if (c1 === n) r1++; if (c2 === n) r2++; }
    if (t.block === 'F') { fT++; if (t.ready && c1 === n) fr1++; }
  }
  const qv = Object.values(S.q), answered = qv.length, correct = qv.filter(x => x.c).length;
  const known = Object.values(S.cards).filter(x => x.k).length, vivaDone = Object.values(S.viva).filter(x => x.s === 2).length;
  const xp = totalXP(), sk = streakInfo();
  const daysLeft = Math.max(1, Math.ceil((FINAL - Date.now()) / 864e5));
  const remaining = units - done, perDay = Math.ceil(remaining / daysLeft);
  let recent = 0; for (let i = 0; i < 3; i++) { const d = new Date(); d.setDate(d.getDate() - i); recent += daySec(dkey(d)); } recent /= 3;
  const bestDay = Math.max(0, ...Object.keys(S.xp).map(dayXP));
  let status = done === 0 ? 'Not started' : recent >= perDay * 0.9 ? 'On track' : `Behind · needs ${perDay}/day`;
  if (remaining <= 0) status = 'Finished';
  return { r1, r2, fr1, fT, ready, total: M.topics.filter(t => !t.nif).length, units, done, secDone, answered, correct, known, vivaDone, xp, streak: sk.cur, bestStreak: sk.best, daysLeft, remaining, perDay, recent, bestDay, status, todaySec: daySec(dkey()), todayXP: dayXP(dkey()) };
}
function modStats(mid) {
  const ts = M.topics.filter(t => t.module === mid); let r1 = 0, r2 = 0;
  for (const t of ts) { const p = (S.topics[t.id] || {}).p || [], n = nsec(t); if (t.ready && p.filter(x => x >= 1).length >= n) r1++; if (t.ready && p.filter(x => x >= 2).length >= n) r2++; }
  const ids = new Set(ts.map(t => t.id)); const qs = Object.values(S.q).filter(x => ids.has(x.tid));
  return { n: ts.length, r1, r2, ans: qs.length, acc: qs.length ? Math.round(100 * qs.filter(x => x.c).length / qs.length) : null };
}
function summary() {
  const st = stats(), r = rankOf(st.xp);
  const mods = M.modules.map(m => { const s = modStats(m.id); return s.n ? `${m.short || m.title} ${s.r1}/${s.n}${s.acc != null ? ' ' + s.acc + '%' : ''}` : ''; }).filter(Boolean).join(' · ');
  return { rank: r.name, xp: st.xp, streak: st.streak, r1: st.r1, r2: st.r2, answered: st.answered, correct: st.correct, status: st.status, modules: mods };
}
function topicPass(id) { const t = tmeta(id), n = nsec(t), p = (S.topics[id] || {}).p || []; return { n, c1: p.filter(x => x >= 1).length, c2: p.filter(x => x >= 2).length }; }
function dotCls(id) { const t = tmeta(id); if (!t.ready) return 'dot'; const { n, c1, c2 } = topicPass(id); return c2 >= n ? 'dot p2' : c1 >= n ? 'dot p1' : c1 > 0 ? 'dot part' : 'dot'; }

/* ================= UI helpers ================= */
function toast(msg, cls) { const e = document.createElement('div'); e.className = 'toast ' + (cls || ''); e.innerHTML = msg; $('#toasts').appendChild(e); setTimeout(() => e.remove(), 2600); return e; }
function toastXP(n, why) {
  const now = Date.now();
  if (xpToast && xpToast.isConnected && now - xpToastT < 1800) { xpToastN += n; } else { xpToastN = n; xpToast = toast(''); }
  xpToastT = now; xpToast.innerHTML = `<span class="x">+${xpToastN} XP</span>${esc(why || '')}`;
  clearTimeout(xpToast._t); xpToast._t = setTimeout(() => xpToast && xpToast.remove(), 2400);
}
function modal(html, opts = {}) {
  const m = $('#modal'), c = $('#modalCard'); c.innerHTML = html; m.hidden = false;
  const close = () => { m.hidden = true; c.innerHTML = ''; if (opts.onclose) opts.onclose(); };
  m.onclick = e => { if (e.target === m && !opts.sticky) close(); };
  $$('[data-close]', c).forEach(b => b.addEventListener('click', close));
  const f = $('input, button', c); if (f) setTimeout(() => f.focus(), 50);
  return { el: c, close };
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#modal').hidden && !$('#modal [data-sticky]')) { const b = $('#modal [data-close]'); if (b) b.click(); else $('#modal').hidden = true; } const z = $('.zoom'); if (z) z.remove(); closeRail(); } });
function promote(r) { confetti(160); modal(`<div class="insignia">${r.ab}</div><p class="eyebrow">Promotion</p><h2>${esc(r.name)}</h2><p>You have reached ${esc(r.name)}. ${r.next ? `Next: ${esc(r.nextName)} at ${r.next.toLocaleString()} XP.` : 'The top of the ladder.'}</p><button class="btn pri" data-close>Back to work</button>`); }
function confetti(n = 120) {
  if (REDUCE) return;
  const c = document.createElement('canvas'); c.className = 'confetti'; c.width = innerWidth * devicePixelRatio; c.height = innerHeight * devicePixelRatio; c.style.width = '100%'; c.style.height = '100%';
  document.body.appendChild(c); const x = c.getContext('2d'); x.scale(devicePixelRatio, devicePixelRatio);
  const cols = ['#0f6b5f', '#4fc1ac', '#f6d77a', '#c99316', '#ffffff', '#7fe0cb', '#e86f4d'];
  const P = Array.from({ length: n }, () => ({ x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight * .35, vx: (Math.random() - .5) * 13, vy: -Math.random() * 13 - 4, s: 5 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: cols[n % 7 + Math.floor(Math.random() * 7) % 7] }));
  P.forEach((p, i) => p.c = cols[i % cols.length]);
  const t0 = performance.now();
  (function f(t) {
    x.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of P) { p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); }
    if (t - t0 < 2400) requestAnimationFrame(f); else c.remove();
  })(t0);
}
function ring(pct, size = 64, stroke = 7, label = '', color = 'var(--accent)') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct || 0));
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--ring-bg)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - p)).toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>${label ? `<text x="50%" y="50%" text-anchor="middle" dominant-baseline="central">${label}</text>` : ''}</svg>`;
}
const bar = (pct, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.round(Math.max(0, Math.min(1, pct || 0)) * 100)}%"></i></div>`;
function greet() { const h = new Date().getHours(); return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
const firstName = () => (S && S.name ? S.name.split(/\s+/)[0] : '');

/* ================= chrome: rail, top bar ================= */
function paintChrome() {
  if (!M) return;
  const h = location.hash.slice(1) || 'home', cur = /^[tf]-/.test(h) ? h.slice(2).split('/')[0] : '';
  const f = ($('#search').value || '').toLowerCase().trim();
  $('#toc').innerHTML = M.modules.map(m => {
    const ts = M.topics.filter(t => t.module === m.id);
    const hits = ts.map(t => { if (!f) return [t, null]; const inT = (t.title + ' ' + (t.lecturer || '')).toLowerCase().includes(f); const sh = (t.secs || []).find(s => s.toLowerCase().includes(f)); return inT || sh ? [t, inT ? null : sh] : null; }).filter(Boolean);
    if (!hits.length) return '';
    const ms = S ? modStats(m.id) : { r1: 0, n: ts.length };
    const shut = !f && LS.get('surm601:fold:' + m.id) === '1';
    return `<div class="mod-g"><button class="mod-h" data-fold="${m.id}" aria-expanded="${!shut}">${esc(m.title)}<span>${ms.r1}/${ms.n}</span></button><ul ${shut ? 'hidden' : ''}>${hits.map(([t, sh]) =>
      `<li><a href="#t-${t.id}" class="${t.ready ? '' : 'soon'} ${cur === t.id ? 'on' : ''}"><span class="${S ? dotCls(t.id) : 'dot'}"></span><span>${esc(t.title)}${sh ? `<span class="hit">§ ${esc(sh)}</span>` : ''}</span>${t.nif ? '<small class="nif">not in final</small>' : t.ready ? '' : '<small>soon</small>'}</a></li>`).join('')}</ul></div>`;
  }).join('') || '<p class="small muted" style="padding:8px">No match.</p>';
  const r = h.split('/')[0];
  $$('.rail-nav a, .tabbar a').forEach(a => a.classList.toggle('on', a.dataset.r === r));
  if (S) {
    const xp = totalXP(), rk = rankOf(xp), sk = streakInfo();
    $('#meMini').innerHTML = `<div class="who">${esc(S.name || 'You')}<span>${rk.ab} · ${xp.toLocaleString()} XP</span></div>${bar(rk.next ? (xp - rk.min) / (rk.next - rk.min) : 1, 'gold')}<div class="small muted">${sk.cur ? `🔥 ${sk.cur}-day streak` : 'Start a streak today'} · today ${dayXP(dkey())}/${S.set.goal} XP</div>`;
    const tb = $('#tbXp'); tb.hidden = false; tb.textContent = `${sk.cur ? '🔥' + sk.cur + ' · ' : ''}${xp.toLocaleString()} XP`;
    const nm = Object.values(S.q).filter(x => !x.c).length; $('#nMis').textContent = nm || '';
  }
  paintSync();
}
function openRail() { $('#rail').classList.add('open'); $('#scrim').hidden = false; $('#menuBtn').setAttribute('aria-expanded', 'true'); }
function closeRail() { $('#rail').classList.remove('open'); $('#scrim').hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false'); }
$('#menuBtn').addEventListener('click', openRail);
// desktop: hide or show the side menu for a wider page (student ticket 6, 21 Dec); remembered on this device
function railOff(on) { document.body.classList.toggle('rail-off', on); try { on ? localStorage.setItem('surm601:railoff', '1') : localStorage.removeItem('surm601:railoff'); } catch (e) { /* storage blocked */ } }
try { if (localStorage.getItem('surm601:railoff')) document.body.classList.add('rail-off'); } catch (e) { /* storage blocked */ }
$('#railHide').addEventListener('click', () => railOff(true));
$('#railShow').addEventListener('click', () => railOff(false));
$('#scrim').addEventListener('click', closeRail);
$('#search').addEventListener('input', paintChrome);
$('#toc').addEventListener('click', e => {
  const b = e.target.closest('[data-fold]'); if (!b) return;
  const ul = b.nextElementSibling, shut = !ul.hidden; ul.hidden = shut; b.setAttribute('aria-expanded', String(!shut)); LS.set('surm601:fold:' + b.dataset.fold, shut ? '1' : '0');
});

/* ================= question rendering ================= */
function qHTML(q, num, tid, opt = {}) {
  const st = opt.fresh ? null : S.q[q.id], done = !!st;
  return `<div class="q ${done ? 'done' : ''} ${done && !st.c ? 'missed' : ''} ${opt.live === false ? '' : 'live'}" data-id="${esc(q.id)}" data-ans="${q.ans}" data-tid="${esc(tid)}">
<p class="stem"><b>${num}</b>${safe(q.stem)}</p>
<div class="opts">${q.opts.map((o, i) => `<button class="opt ${i === q.ans ? 'key' : ''} ${done && i === q.ans ? 'right' : ''} ${done && i === st.a && !st.c ? 'wrong' : ''}" data-i="${i}"><i>${LET[i]}</i><span>${safe(o)}</span></button>`).join('')}</div>
<div class="exp"><b>Answer ${LET[q.ans]}.</b> ${safe(q.exp)}</div>
${opt.from ? `<p class="from">From <a href="#t-${esc(tid)}">${esc(tmeta(tid).title)}</a></p>` : ''}
${done && opt.live !== false ? '<div class="qtools"><button class="btn sm ghost retry">Try again</button></div>' : ''}</div>`;
}
function record(q, i, tid) {
  const prev = S.q[q.id], c = i === q.ans ? 1 : 0;
  S.q[q.id] = { a: i, c, n: (prev ? prev.n : 0) + 1, t: Date.now(), tid };
  if (c) { combo++; if (combo > (S.best.combo || 0)) S.best.combo = combo; } else combo = 0;
  if (prev && !prev.c && c) S.ev.fixed = (S.ev.fixed || 0) + 1;
  const xp = !prev ? (c ? 5 : 1) : (c ? 2 : 0);
  if (xp) award(xp, c ? (combo >= 3 ? `Correct · ${combo} in a row` : 'Correct') : 'Answered'); else { save(); paintChrome(); }
  return c;
}
function revealQ(box, i) {
  const a = +box.dataset.ans; box.classList.add('done'); if (i !== a) box.classList.add('missed');
  $$('.opt', box)[a].classList.add('right'); if (i !== a) $$('.opt', box)[i].classList.add('wrong');
}
function liveQClick(e) {
  const box = e.target.closest('.q.live'); if (!box) return false;
  if (e.target.closest('.retry')) { delete S.q[box.dataset.id]; save(); box.classList.remove('done', 'missed'); $$('.opt', box).forEach(o => o.classList.remove('right', 'wrong')); e.target.closest('.qtools').remove(); paintChrome(); return true; }
  const b = e.target.closest('.opt'); if (!b || box.classList.contains('done')) return !!b;
  const i = +b.dataset.i, q = { id: box.dataset.id, ans: +box.dataset.ans };
  record(q, i, box.dataset.tid); revealQ(box, i);
  box.insertAdjacentHTML('beforeend', '<div class="qtools"><button class="btn sm ghost retry">Try again</button></div>');
  return true;
}

/* ================= viva (consultant's questions) ================= */
const VSTAT = ['Missed', 'Partly', 'Nailed'];
function vivaHTML(v, tid, opt = {}) {
  const st = S.viva[v.id];
  return `<div class="vq ${opt.open ? 'open' : ''}" data-id="${esc(v.id)}" data-tid="${esc(tid)}">
<div class="vh"><span class="who" aria-hidden="true">Dr</span><div><span class="vt ${v.type === 'practical' ? 'pr' : ''}">${v.type === 'practical' ? 'Practical' : 'Theory'}${opt.from ? ' · ' + esc(tmeta(tid).title) : ''}</span><p>${safe(v.q)}</p></div>${st ? `<span class="vstat s${st.s}">${VSTAT[st.s]}</span>` : ''}</div>
${opt.open ? '' : '<div class="vbtns"><button class="btn sm reveal">Show the model answer</button></div>'}
<div class="va">${v.a}</div>
<div class="rate"><span class="small muted">How did you answer?</span>${[0, 1, 2].map(s => `<button class="btn sm ${st && st.s === s ? 'on' : ''}" data-s="${s}">${VSTAT[s]}</button>`).join('')}</div></div>`;
}
function rateViva(box, s) {
  const id = box.dataset.id, prev = S.viva[id];
  S.viva[id] = { s, t: Date.now(), tid: box.dataset.tid };
  if (!prev) award([1, 2, 4][s], s === 2 ? 'The consultant nodded' : s === 1 ? 'Partly there' : 'Noted for review'); else { save(); paintChrome(); }
  $$('.rate .btn', box).forEach(b => b.classList.toggle('on', +b.dataset.s === s));
  const old = $('.vstat', box); const tag = `<span class="vstat s${s}">${VSTAT[s]}</span>`;
  if (old) old.outerHTML = tag; else $('.vh', box).insertAdjacentHTML('beforeend', tag);
  checkBadges();
}

/* ================= global clicks ================= */
document.addEventListener('click', e => {
  const ab = e.target.closest('abbr'); const pop = $('#pop');
  if (ab) { pop.textContent = ab.textContent + ' — ' + ab.dataset.a; pop.hidden = false; const r = ab.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, r.left)) + 'px'; pop.style.top = (r.bottom + 8 + pop.offsetHeight > innerHeight ? r.top - pop.offsetHeight - 8 : r.bottom + 8) + 'px'; return; }
  if (!pop.hidden) pop.hidden = true;
  if (liveQClick(e)) return;
  const im = e.target.closest('figure img'); if (im) { const z = document.createElement('div'); z.className = im.classList.contains('dgm') ? 'zoom dz' : 'zoom'; z.innerHTML = `<img src="${im.getAttribute('src')}" alt="">`; z.addEventListener('click', () => z.remove()); document.body.appendChild(z); return; }
  const vb = e.target.closest('.vq'); if (vb && !vb.closest('.runner')) {
    if (e.target.closest('.reveal')) { vb.classList.add('open'); e.target.closest('.vbtns').remove(); return; }
    const rb = e.target.closest('.rate .btn'); if (rb) { rateViva(vb, +rb.dataset.s); return; }
  }
  const rc = e.target.closest('.rc'); if (rc) {
    if (!rc.classList.contains('flip')) rc.classList.add('flip');
    else { const k = !rc.classList.contains('known'); rc.classList.toggle('known', k); const prev = S.cards[rc.dataset.id]; S.cards[rc.dataset.id] = { k: k ? 1 : 0, t: Date.now() }; if (k && !prev) award(2, 'Card known'); else { save(); paintChrome(); } }
    return;
  }
  const mk = e.target.closest('.mark'); if (mk) { markSection(mk.dataset.tid, +mk.dataset.i, +mk.dataset.pass); return; }
  const jp = e.target.closest('[data-jump]'); if (jp) { e.preventDefault(); const s = document.getElementById(jp.dataset.jump); if (s) s.scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth' }); closeRail(); }
});
window.addEventListener('scroll', () => { const p = $('#pop'); if (!p.hidden) p.hidden = true; }, { passive: true });

/* ================= welcome & profiles ================= */
function welcome(msg) {
  document.body.classList.add('bare');
  const R = readyTopics(), nq = R.reduce((a, t) => a + (t.nq || 0), 0) + M.topics.reduce((a, t) => a + (t.pb || 0), 0), nv = R.reduce((a, t) => a + (t.nv || 0), 0);
  main.innerHTML = `<div class="welcome"><div class="wel-card">
<section class="wel-hero"><p class="eyebrow" style="color:#7fe0cb">SURM 601 · University of Jeddah</p><h1>Surgery,<br>read twice,<br>remembered.</h1>
<p>Every lecture of the course, essentials first: the high-yield points, the images that matter and a ward-round check after every section, all checked against the standard references. The full detail is one tap away when you need it.</p>
<div class="wel-stats"><div><b>${M.topics.length}</b><span>lectures</span></div><div><b>${nq.toLocaleString()}</b><span>MCQs</span></div><div><b>${nv ? nv.toLocaleString() : '—'}</b><span>consultant questions</span></div></div>
<ul class="wel-feat"><li>Your own progress, on every device</li><li>Ranks from Intern to Professor, streaks and badges</li><li>Ward-round mode and an exam simulator</li></ul></section>
<section class="wel-form"><h2>Start your study profile</h2><p class="muted small" style="margin:0">${CFG.backend ? 'You will get a private link. Open it on your phone or laptop and you continue exactly where you stopped.' : 'Your progress is saved in this browser.'}</p>
<form id="regf" class="field" style="gap:12px"><label class="field">Your name<input id="regName" required maxlength="40" autocomplete="name" placeholder="e.g. Ahmed"></label><button class="btn pri" type="submit">Create my profile</button><p class="err" id="regErr">${esc(msg || '')}</p></form>
${CFG.backend ? `<div class="or">already have a personal link?</div><form id="codef" class="row"><input id="codeIn" class="field" style="flex:1;font:16px var(--display);padding:12px;border-radius:11px;border:1px solid var(--line);background:var(--bg);color:var(--fg)" placeholder="Paste your link or code"><button class="btn" type="submit">Open</button></form>` : ''}
</section></div></div>`;
  $('#regf').addEventListener('submit', async e => {
    e.preventDefault(); const name = $('#regName').value.trim(); if (!name) return;
    const btn = $('#regf button'); btn.disabled = true; btn.textContent = 'Creating…';
    if (CFG.backend) {
      try { const r = await api('register', { name }); if (!r.ok) throw new Error(r.error); CODE = r.code; LS.set('surm601:active', CODE); S = blank(r.name); save(); ensureUrl(); document.body.classList.remove('bare'); route(); setTimeout(() => linkModal(true), 300); }
      catch (err) { btn.disabled = false; btn.textContent = 'Create my profile'; $('#regErr').textContent = 'Could not reach the server. Check your connection and try again.'; }
    } else { CODE = null; S = blank(name); save(); document.body.classList.remove('bare'); route(); }
  });
  const cf = $('#codef'); if (cf) cf.addEventListener('submit', e => {
    e.preventDefault(); const v = $('#codeIn').value.trim(); const m = v.match(/[?&]u=([a-z0-9]{8,20})/) || v.match(/^([a-z0-9]{8,20})$/);
    if (!m) { $('#regErr').textContent = 'That does not look like a personal link.'; return; }
    location.href = location.pathname + '?u=' + m[1] + '#home';
  });
}
function badLink() {
  modal(`<div class="big">🔗</div><h2>This link isn’t recognised</h2><p>The personal link may be incomplete. Ask the person who shared the site for the main link, or create your own profile.</p><div class="row" style="justify-content:center"><button class="btn pri" id="mkNew">Create my own profile</button></div>`, { sticky: true });
  $('#mkNew').onclick = () => { LS.del('surm601:active'); location.href = location.pathname + '#home'; };
}
async function qrSVG(text) {
  if (!window.qrcode) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}
function linkModal(first) {
  const L = myLink();
  const m = modal(`${first ? '<div class="big">🎉</div>' : ''}<p class="eyebrow">${first ? 'Welcome, ' + esc(firstName()) : 'Your personal link'}</p><h2>${first ? 'Your profile is ready' : 'Open your progress anywhere'}</h2>
<p>Keep this link. It is yours only: open it on your phone or laptop and you continue where you stopped. Don’t share it — share the main site link instead.</p>
<div class="linkbox"><code>${esc(L)}</code><button class="btn sm" id="cpL">Copy</button></div>
<div style="display:grid;place-items:center;margin:16px 0"><div class="qr" id="qrBox"><span class="small muted">QR…</span></div><span class="small muted" style="margin-top:6px">Scan with your phone camera</span></div>
<p class="small">On iPhone: open the link in Safari → Share → <b>Add to Home Screen</b> for an app icon.</p><button class="btn pri" data-close>Start studying</button>`);
  $('#cpL').onclick = async () => { try { await navigator.clipboard.writeText(L); toast('Link copied'); } catch (e) { toast('Select the link and copy it'); } };
  qrSVG(L).then(svg => { const b = $('#qrBox'); if (b) b.innerHTML = svg; }).catch(() => { const b = $('#qrBox'); if (b) b.remove(); });
}
let syncBusy = false;
async function enableSync() {
  if (!CFG.backend || CODE || syncBusy) return;
  syncBusy = true;
  try {
    const r = await api('register', { name: S.name || 'Student' }); if (!r.ok) throw 0;
    const local = S; LS.del(pkey()); CODE = r.code; LS.set('surm601:active', CODE); S = local; save(); ensureUrl(); Sync.dirty = true; Sync.flush(); linkModal(true); route();
  } catch (e) { toast('Could not reach the server'); }
  finally { syncBusy = false; }
}

/* ================= router ================= */
let cleanup = [];
function clearPage() { cleanup.forEach(f => { try { f(); } catch (e) { } }); cleanup = []; $('#readbar i').style.width = '0'; }
async function route(soft) {
  if (!M) return;
  const h = decodeURIComponent(location.hash.slice(1)) || 'home';
  if (h === 'admin') { document.body.classList.remove('bare'); clearPage(); main.innerHTML = adminView(); bindAdmin(); paintChrome(); return; }
  if (!S) { clearPage(); welcome(); return; }
  document.body.classList.remove('bare');
  const isT = /^[tf]-/.test(h); normTopics();
  if (soft && isT) { paintChrome(); return; }      // don't yank the reader when sync arrives
  if (soft && (h === 'exam' || h === 'round' || h === 'cards' || h.startsWith('viva')) && RUN) { paintChrome(); return; }
  clearPage(); closeRail(); RUN = null;
  const keepScroll = soft ? scrollY : 0;
  try {
    if (isT && h.slice(2).split('/')[0] === URO.o) { location.replace('#t-' + URO.B); return; }   // old links to the retired page
    if (isT) { const [id, s] = h.slice(2).split('/'); await topicView(id, s, h[0] === 'f'); }
    else if (h === 'round') roundSetup();
    else if (h === 'exam') examSetup();
    else if (h === 'cards') cardsSetup();
    else if (h === 'viva') await vivaHome();
    else if (h === 'viva/learn' || h.startsWith('viva/learn#') || h === 'viva/frames') await vivaLearn();
    else if (h === 'viva/study' || h === 'viva/study/past') await vivaStudy(h.endsWith('/past'));
    else if (h === 'viva/sheet') await vivaQuick();
    else if (h === 'viva/ref') await vivaRef();
    else if (h === 'viva/rapid') await vivaRapid();
    else if (h === 'viva/test' || h === 'viva/test/past') { if (h.endsWith('/past')) LS.set('surm601:vf', 'past'); await vivaTest(); }
    else if (h.startsWith('viva/s/')) await vivaSheet(h.slice(7));
    else if (h === 'viva/mock') await vivaMock();
    else if (h === 'viva/sprint') await vivaSprint();
    else if (h === 'viva/danger') await vivaDanger();
    else if (h.startsWith('viva/c/')) await vivaCase(h.slice(7));
    else if (h === 'atelier' || h.startsWith('atelier/')) { if (!SC_ON) { location.replace('#home'); return; } if (h === 'atelier') await atelierHome(); else await atelierPiece(h.slice(8)); }
    else if (h === 'mistakes') await mistakesView();
    else if (h === 'me') meView();
    else homeView();
  } catch (err) { console.error(err); main.innerHTML = `<div class="col"><div class="ph"><h1>Couldn’t open this page</h1><p class="lead">Check your connection and reload.</p></div></div>`; }
  paintChrome();
  const t = isT ? tmeta(h.slice(2).split('/')[0]) : null;
  $('#tbTitle').textContent = t ? t.title : ({ round: 'Ward round', exam: 'Exam simulator', cards: 'Rapid recall', mistakes: 'My mistakes', me: 'My progress', atelier: 'Your atelier' }[h] || (h.startsWith('atelier') ? 'Your atelier' : '') || (h.startsWith('viva') ? 'Viva practice' : '') || 'SURM 601');
  if (!isT || !h.includes('/')) window.scrollTo(0, keepScroll);
}
window.addEventListener('hashchange', () => route());

/* ================= dashboard ================= */
// after finishing a lecture: the next unread lecture in the same system, in sidebar order (Raed 15 Dec 2026)
function nextInModule(id, pass) {
  const t = tmeta(id); if (!t) return null;
  const ts = readyTopics().filter(x => x.module === t.module && !x.nif), k = ts.findIndex(x => x.id === id);
  for (const x of ts.slice(k + 1).concat(ts.slice(0, Math.max(0, k)))) {
    const p = (S.topics[x.id] || {}).p || [];
    if (pass === 2 && p.filter(v => v >= 1).length < nsec(x)) continue;
    for (let i = 0; i < nsec(x); i++) if ((p[i] || 0) < pass) return { t: x, i, pass };
  }
  return null;
}
function nextUp(k = 4) {
  const out = [];
  const order = readyTopics().filter(t => !t.nif).map((t, k) => { const { n, c1, c2 } = topicPass(t.id), seen = (S.topics[t.id] || {}).seen || 0; const started = (c1 > 0 && c1 < n) || (c1 >= n && c2 > 0 && c2 < n); return { t, k, w: started ? -seen : k }; }).sort((a, b) => (a.w < 0 || b.w < 0) ? a.w - b.w : a.k - b.k).map(x => x.t);
  for (const pass of [1, 2]) for (const t of order) {
    const p = (S.topics[t.id] || {}).p || [];
    if (pass === 2 && p.filter(x => x >= 1).length < nsec(t)) continue;
    for (let i = 0; i < nsec(t) && out.length < k; i++) if ((p[i] || 0) < pass) out.push({ t, i, pass });
    if (out.length >= k) return out;
  }
  return out;
}
function heatmap(weeks = 14) {
  const end = new Date(); end.setHours(12, 0, 0, 0); const start = new Date(end); start.setDate(end.getDate() - end.getDay() - 7 * (weeks - 1));
  const lv = x => x <= 0 ? 0 : x < 40 ? 1 : x < 120 ? 2 : x < 250 ? 3 : 4; let cells = '';
  for (let i = 0; i < weeks * 7; i++) { const d = new Date(start); d.setDate(start.getDate() + i); const k = dkey(d), x = dayXP(k), fut = d > end;
    cells += `<i class="${fut ? 'fut' : 'h' + lv(x)} ${k === dkey() ? 'today' : ''}" title="${k}: ${x} XP, ${daySec(k)} sections"></i>`; }
  return `<div class="heat" role="img" aria-label="Study activity over the last ${weeks} weeks">${cells}</div><div class="heat-leg">Less <i style="background:var(--sunk)"></i><i style="background:color-mix(in srgb,var(--accent) 28%,var(--sunk))"></i><i style="background:color-mix(in srgb,var(--accent) 52%,var(--sunk))"></i><i style="background:color-mix(in srgb,var(--accent) 76%,var(--sunk))"></i><i style="background:var(--accent)"></i> More</div>`;
}
function homeView() {
  const st = stats(), rk = rankOf(st.xp), now = Date.now();
  const dF = Math.max(0, Math.ceil((FINAL - now) / 864e5)), dO = Math.max(0, Math.ceil((OSCE - now) / 864e5));
  const goal = S.set.goal || 150, nx = nextUp(4);
  const last = Object.entries(S.topics).filter(([k, v]) => v.seen && tmeta(k) && tmeta(k).ready).sort((a, b) => b[1].seen - a[1].seen)[0];
  const lt = last && tmeta(last[0]);
  const mis = Object.values(S.q).filter(x => !x.c).length;
  const acc = st.answered ? st.correct / st.answered : 0;
  main.innerHTML = `<div class="wrap">
<div class="card qs-home"><span class="qs-home-i" aria-hidden="true">📄</span><div class="qs-home-t"><b class="ui">Quick viva sheet: all 12 topics</b><small>What to say in every case, when to give what, and every procedure with its cases.</small></div><div class="qs-home-b"><a class="btn pri" href="#viva/sheet">Open</a>${qsBtn('')}</div></div>
<section class="hero">
 <div class="hero-top"><div><p class="hello">${greet()}${firstName() ? ', ' + esc(firstName()) : ''}</p><h1>${st.done === 0 ? 'Let’s scrub in.' : st.status === 'On track' ? 'You’re on track.' : st.status === 'Finished' ? 'Course complete.' : 'Keep the pace up.'}</h1>
  <div class="rankline"><span class="insignia">${rk.ab}</span><div><b>${esc(rk.name)}</b>${st.xp.toLocaleString()} XP${rk.next ? ` · ${(rk.next - st.xp).toLocaleString()} to ${esc(rk.nextName)}` : ''}</div></div>
  <div class="xpbar">${bar(rk.next ? (st.xp - rk.min) / (rk.next - rk.min) : 1)}<small><span>${esc(rk.ab)}</span><span>${rk.next ? esc(RANKS[rk.i + 1][2]) : '★'}</span></small></div></div>
  ${now < FINAL ? `<div class="count"><b>${dF}</b><span>days to the final · ${FINAL.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><div class="osce">OSCE in ${dO} days</div></div>` : `<div class="count"><b>${dO}</b><span>day${dO === 1 ? '' : 's'} to the OSCE · ${OSCE.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span><a class="osce" href="#viva" style="color:inherit">🎙 Viva practice →</a></div>`}</div>
 <div class="hero-stats">
  <div class="hs"><span class="flame ${st.streak ? '' : 'off'}">🔥</span><div><span class="big">${st.streak}</span><small>day streak · best ${st.bestStreak}</small></div></div>
  <div class="hs">${ring(st.todayXP / goal, 46, 6, '', '#ffffff')}<div><span class="big">${st.todayXP}</span><small>of ${goal} XP today</small></div></div>
  <div class="hs">${ring(st.done / st.units, 46, 6, '', '#f6d77a')}<div><span class="big">${Math.round(100 * st.done / st.units)}%</span><small>of both readings done</small></div></div>
  <div class="hs">${ring(acc, 46, 6, '', '#7fe0cb')}<div><span class="big">${st.answered ? Math.round(100 * acc) + '%' : '–'}</span><small>${st.answered} questions answered</small></div></div>
 </div>
</section>
${CFG.backend && !CODE ? `<div class="card" style="margin-top:16px;display:flex;gap:14px;align-items:center;flex-wrap:wrap"><div style="flex:1"><b class="ui">Turn on sync</b><p class="small muted" style="margin:2px 0 0">Get a personal link so your progress follows you to every device.</p></div><button class="btn pri" id="goSync">Get my link</button></div>` : ''}
${!SC_ON ? '' : (() => { const a = M.modules.map(m => scMod(m.id)), np = a.reduce((s, x) => s + x.parts.length, 0), nc = a.reduce((s, x) => s + x.parts.filter(p => p.p > 0).length, 0), ng = a.reduce((s, x) => s + x.nDone, 0);
  return `<a class="card sc-home" href="#atelier"><span class="sc-home-i" aria-hidden="true">🏛</span><span><b class="ui">Your atelier</b><small>${nc ? `${nc} of ${np} marble parts carved · ${ng} gold seam${ng === 1 ? '' : 's'}` : 'Every lecture you read carves a marble piece'}</small></span><span class="go">Open →</span></a>`; })()}
<div class="grid2">
 <section class="card"><div class="plan-top"><div><h2>Today’s plan</h2><p class="sub" style="margin:0">${st.remaining > 0 ? `To finish both readings by the final: about <b>${Math.max(1, Math.round(st.perDay / (st.units / 2 / st.total)))} lecture readings</b> a day (≈${st.perDay} sections). Today: ${st.todaySec} sections.` : 'Both readings done. Now drill the questions.'}</p></div>${ring(st.todaySec / Math.max(1, st.perDay), 74, 8, `${st.todaySec}/${st.perDay}`)}</div>
  ${nx.length ? `<ul class="nextlist">${nx.map(x => `<li><a href="#t-${x.t.id}/s${x.i}"><span class="pass">${x.pass === 1 ? '1st' : '2nd'}</span><span>${esc(x.t.secs[x.i])}<small>${esc(x.t.title)}</small></span><span class="go">→</span></a></li>`).join('')}</ul>` : ''}
  <div class="row" style="margin-top:14px">${lt ? `<a class="btn pri" href="#t-${lt.id}${last[1].last ? '/' + last[1].last : ''}">Continue: ${esc(lt.title)}</a>` : nx[0] ? `<a class="btn pri" href="#t-${nx[0].t.id}">Start reading</a>` : ''}${now >= FINAL ? '<a class="btn" href="#viva">🎙 Viva practice</a>' : ''}<a class="btn" href="#round">🩺 Ward round</a>${mis ? `<a class="btn" href="#mistakes">↺ ${mis} mistakes</a>` : ''}</div>
 </section>
 <section class="card"><h2>Where you stand</h2><p class="sub">${st.ready} of ${st.total} lectures are written so far; the rest appear as they are finished.</p>
  <div class="mstats">
   <div class="mstat"><div class="lbl">First reading<b>${st.r1}/${st.total}</b></div>${bar(st.r1 / st.total)}</div>
   <div class="mstat"><div class="lbl">Second reading<b>${st.r2}/${st.total}</b></div>${bar(st.r2 / st.total, 'gold')}</div>
   <div class="mstat"><div class="lbl">Final-block lectures<b>${st.fr1}/${st.fT}</b></div>${bar(st.fr1 / Math.max(1, st.fT))}</div>
   <div class="mstat"><div class="lbl">Consultant questions nailed<b>${st.vivaDone}</b></div>${bar(st.vivaDone / Math.max(1, readyTopics().reduce((a, t) => a + (t.nv || 0), 0)), 'gold')}</div>
  </div>
  <h2 style="margin-top:20px;font-size:16px">Study log</h2>${heatmap()}
 </section>
</div>
<div class="sec-h"><h2>The course</h2><span class="small muted"><span class="dot"></span> not read · <span class="dot p1"></span> once · <span class="dot p2"></span> twice</span></div>
<div class="mods">${M.modules.map(m => { const ts = M.topics.filter(t => t.module === m.id); if (!ts.length) return ''; const ms = modStats(m.id);
  return `<section class="mod"><h3>${esc(m.title)}<span>${ms.r1}/${ms.n} read${ms.acc != null ? ' · ' + ms.acc + '%' : ''}</span></h3><div class="dualbar">${bar(ms.r1 / ms.n)}${bar(ms.r2 / ms.n, 'b2')}</div><ul>${ts.map(t => {
    const mine = Object.values(S.q).filter(x => x.tid === t.id), a = mine.length ? Math.round(100 * mine.filter(x => x.c).length / mine.length) : null;
    return `<li><a href="#t-${t.id}" class="${t.ready ? '' : 'soon'}"><span class="${dotCls(t.id)}"></span><b>${esc(t.title)}</b><span>${t.nif ? '<span class="chip nif">not in final</span>' : !t.ready ? '<span class="chip">soon</span>' : a != null ? `<span class="chip ${a >= 70 ? 'acc' : 'low'}">${a}%</span>` : t.block === 'F' ? '<span class="chip f">final</span>' : ''}</span></a></li>`; }).join('')}</ul></section>`; }).join('')}</div>
<div class="sec-h"><h2>Badges</h2><span class="small muted">${Object.keys(S.badges).length}/${BADGES.length}</span></div>
<div class="badges">${BADGES.map(([id, icon, name, desc]) => `<div class="badge ${S.badges[id] ? '' : 'locked'}"><div class="bi">${icon}</div><b>${esc(name)}</b><small>${esc(desc)}</small></div>`).join('')}</div>
<p class="foot">Written from the UJ SURM 601 lecture slides and study guide, checked against Bailey &amp; Love 28e, Schwartz 11e, Sabiston 21e, ATLS and current guidelines. Where a slide disagrees with the reference, the page gives the reference version and names it.</p>
</div>`;
  const gs = $('#goSync'); if (gs) gs.onclick = enableSync;
}

/* ================= lecture reader ================= */
function passBoxes(id) {
  const { n, c1, c2 } = topicPass(id);
  return `<div class="pass ${c1 >= n ? 'done' : ''}"><div class="lbl">First reading<b>${c1}/${n}</b></div>${bar(c1 / n)}</div><div class="pass p2 ${c2 >= n ? 'done' : ''}"><div class="lbl">Second reading<b>${c2}/${n}</b></div>${bar(c2 / n, 'gold')}</div>`;
}
function markHTML(id, i) {
  const tp = TP(id), p = tp.p[i] || 0, { n, c1 } = topicPass(id);
  if (p >= 2) return `<button class="btn sm done" disabled>✓✓ Read twice</button><span class="sp"></span><span class="muted">Section complete</span>`;
  if (p === 1 && c1 < n) return `<button class="btn sm done" disabled>✓ Read once</button><span class="sp"></span><span class="muted">The second reading opens when you finish this lecture once</span>`;
  if (p === 1) return `<button class="btn sm mark" data-tid="${id}" data-i="${i}" data-pass="2">✓✓ Mark second reading · +10 XP</button><span class="sp"></span><span class="muted">Second reading</span>`;
  return `<button class="btn pri sm mark" data-tid="${id}" data-i="${i}" data-pass="1">✓ Mark section read · +15 XP</button><span class="sp"></span><span class="muted">First reading</span>`;
}
function tickCls(id, i) { const p = (TP(id).p[i] || 0); return p >= 2 ? 'tick t2' : p >= 1 ? 'tick t1' : 'tick'; }
function markSection(id, i, pass) {
  const tp = TP(id); if ((tp.p[i] || 0) >= pass) return; tp.sv = tmeta(id).sv;
  const before = topicPass(id); tp.p[i] = pass; const d = dkey(); (S.sec[d] = S.sec[d] || {})[DEV] = (S.sec[d][DEV] || 0) + 1;
  award(pass === 1 ? 15 : 10, pass === 1 ? 'Section read' : 'Second reading');
  const after = topicPass(id), t = tmeta(id);
  const finished = (pass === 1 && before.c1 < after.n && after.c1 >= after.n) || (pass === 2 && before.c2 < after.n && after.c2 >= after.n);
  if (finished) { tp['r' + pass] = Date.now(); setTimeout(() => { award(50, pass === 1 ? 'Lecture read' : 'Lecture read twice'); confetti(150);
    const nx = nextInModule(id, pass) || nextUp(1)[0]; modal(`<div class="big">${pass === 1 ? '🧤' : '🏅'}</div><p class="eyebrow">${pass === 1 ? 'First reading complete' : 'Second reading complete'}</p><h2>${esc(t.title)}</h2><p>${pass === 1 ? 'Every section read once. The second reading is now open for this lecture.' : 'Read twice. Now test it in the exam simulator and on the ward round.'}</p>${SC_ON ? `<p class="small">🏛 ${pass === 1 ? 'Its part of your marble piece is finished and its gold seam is filled.' : 'Its marble part is now polished.'} <a href="#atelier/${t.module}" data-close>See it in your atelier</a></p>` : ''}<div class="row" style="justify-content:center">${nx ? `<a class="btn pri" href="#t-${nx.t.id}/s${nx.i}" data-close>Next: ${esc(nx.t.title)}</a>` : ''}<a class="btn" href="#round" data-close>Ward round</a></div>`); }, 500); }
  $$('.markrow').forEach(r => { r.innerHTML = markHTML(id, +r.dataset.i); });
  const pb = $('#passbox'); if (pb) pb.innerHTML = passBoxes(id);
  $$('.otp a[data-jump]').forEach((a, k) => { const tk = $('.tick', a); if (tk) tk.className = tickCls(id, k); });
  save(); paintChrome();
}
let showAll = LS.get('surm601:showall') === '1';
async function topicView(id, jump, wantFull) {
  const t = tmeta(id);
  if (!t) { main.innerHTML = `<div class="col"><div class="ph"><h1>Not found</h1></div></div>`; return; }
  if (!t.ready) {
    main.innerHTML = `<div class="col"><div class="lec-head"><div class="chips"><span class="chip">${esc(mmeta(t.module).title)}</span>${t.block === 'F' ? '<span class="chip f">Final block</span>' : ''}</div><h1>${esc(t.title)}</h1><div class="meta">${t.lecturer ? `<span><b>${esc(t.lecturer)}</b></span>` : ''}</div></div>
<div class="card" style="margin-top:20px"><h2>Being written now</h2><p class="sub">This lecture is in preparation and appears here as soon as it passes its checks.</p>${t.pb ? `<a class="btn" href="#exam">Practise its ${t.pb} bank questions in the exam simulator</a>` : ''}</div></div>`;
    return;
  }
  main.innerHTML = `<div class="loading"><div class="pulse"></div><p>Opening ${esc(t.title)}…</p></div>`;
  const d = await topic(id); const tp = TP(id); tp.seen = Date.now();
  const R = readyTopics(), ix = R.findIndex(x => x.id === id), pv = R[ix - 1], nx = R[ix + 1];
  const conc = !!d.hy && !wantFull, full = !!d.hy && wantFull, V = conc ? d.hy : d, secsV = V.sections, base = conc || !d.hy ? 't-' : 'f-';
  const mins = Math.max(5, Math.round(((full ? t.fwords : t.words) || 3000) / (conc ? 170 : 190))); let qn = 0;
  const nQ = conc ? secsV.reduce((n, s) => n + s.qs.length, 0) : t.nq;
  const pb = t.pb ? await practice(id).catch(() => []) : [];
  main.innerHTML = `<div class="reader ${showAll ? 'showall' : ''}" id="reader"><article id="art">
${t.nif ? '<div class="nifbar"><b>Not in the final</b><span>This lecture is not on the final checklist (20 and 24 Dec). It stays here for reference.</span></div>' : ''}<header class="lec-head"><div class="chips"><span class="chip">${esc(mmeta(t.module).title)}</span>${t.nif ? '<span class="chip nif">Not in the final</span>' : ''}<span class="chip ref">Checked against references</span>${conc ? '<span class="chip ess">Essentials</span>' : ''}${full ? '<span class="chip full">Full detail · التفصيل الكامل</span>' : ''}</div>
<h1>${esc(d.title)}</h1><div class="meta">${d.lecturer ? `<span><b>${esc(d.lecturer)}</b></span>` : ''}<span>${esc(d.source)}</span><span>~${mins} min</span><span>${nQ} MCQs</span>${V.viva && V.viva.length ? `<span>${V.viva.length} consultant questions</span>` : ''}</div></header>
${full ? `<a class="fullbar" href="#t-${id}"><b>← Back to the essentials</b><span>You are in the full detail. Your reading ticks live on the essentials page.</span></a>` : `<div class="passbox" id="passbox">${passBoxes(id)}</div>`}
${conc ? `<div class="bigpic"><p class="eyebrow">The big picture</p>${d.hy.big}</div>` : `<p class="summary">${safe(d.summary)}</p>`}
<div class="studybar"><label class="toggle"><input type="checkbox" id="saT" ${showAll ? 'checked' : ''}> Show all answers</label><a class="btn sm ghost" href="#${base}${id}" data-jump="viva">🩺 Consultant’s questions</a>${conc && t.full ? `<a class="btn sm fullbtn" href="#f-${id}">📖 التفصيل الكامل</a>` : ''}<span class="sp"></span><span class="muted small" id="where"></span></div>
${secsV.map((s, i) => `<section class="lsec ${/^at the bedside/i.test(s.title) ? 'bedside' : ''}" id="s${i}"><h2><span class="n">${/^at the bedside/i.test(s.title) ? '🩺' : i + 1}</span><span>${esc(s.title)}</span></h2><div class="body">${s.html}</div>
${s.qs.length ? `<div class="qblock"><header>Ward-round check<span>${s.qs.length} question${s.qs.length > 1 ? 's' : ''}</span></header>${s.qs.map(q => qHTML(q, ++qn, id)).join('')}</div>` : ''}
${full ? '' : `<div class="markrow" data-i="${i}">${markHTML(id, i)}</div><button type="button" class="rep-link" data-rep="${i}">⚑ Report an error in this section</button>`}</section>`).join('')}
${conc && d.hy.lock.length ? `<section class="lsec lockin" id="lock"><h2><span class="n">🔒</span><span>Lock it in</span></h2><p class="muted small">Say each line out loud. If one doesn’t come back, reopen its section.</p><ol class="lockl">${d.hy.lock.map(x => `<li>${x}</li>`).join('')}</ol></section>` : ''}
${V.viva && V.viva.length ? `<section class="lsec" id="viva"><h2><span class="n">Dr</span><span>The consultant’s questions</span></h2><p class="muted small">What you’ll be asked on the round, in clinic or in the OSCE. Answer out loud first, then open the model answer and grade yourself.</p><div class="viva">${V.viva.map(v => vivaHTML(v, id)).join('')}</div></section>` : ''}
<section class="lsec" id="rapid"><h2><span class="n">⚡</span><span>Rapid recall</span></h2><p class="muted small">Tap a card to see the answer, tap again to mark it known.</p><div class="cards">${V.rapid.map(c => { const k = S.cards[c.id]; return `<button class="rc ${k && k.k ? 'known' : ''}" data-id="${esc(c.id)}"><span>${safe(c.q)}</span><span class="a">${safe(c.a)}</span></button>`; }).join('')}</div></section>
${conc && t.full ? `<a class="fullcta" href="#f-${id}"><span class="ic">📖</span><span><b>التفصيل الكامل · Full detail</b><small>The complete lecture: every slide figure, the long explanations, all ${t.nq} MCQs and ${t.nv} consultant questions. Open it when a point needs more depth.</small></span><span class="go">→</span></a>` : ''}
${pb.length ? `<details class="more" id="pbank"><summary>Extra practice · ${pb.length} questions from the course bank</summary><div class="inner">${pb.map((q, k) => qHTML(q, 'P' + (k + 1), id)).join('')}</div></details>` : ''}
${Object.keys(d.abbr || {}).length ? `<details class="more"><summary>Abbreviations · ${Object.keys(d.abbr).length}</summary><div class="inner"><ul class="abl">${Object.entries(d.abbr).sort().map(([k, v]) => `<li><b>${esc(k)}</b>${esc(v)}</li>`).join('')}</ul></div></details>` : ''}
${(d.refs || []).length ? `<details class="more"><summary>References</summary><div class="inner"><ul class="refs">${d.refs.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div></details>` : ''}
<nav class="pn">${pv ? `<a href="#t-${pv.id}"><span>← Previous</span>${esc(pv.title)}</a>` : '<span></span>'}${nx ? `<a class="nx" href="#t-${nx.id}"><span>Next →</span>${esc(nx.title)}</a>` : ''}</nav>
</article>
<aside class="otp">${ltSide()}<h4>${full ? 'Full detail' : 'On this page'}</h4><ol>${secsV.map((s, i) => `<li><a href="#${base}${id}" data-jump="s${i}"><span class="${full ? 'tick' : tickCls(id, i)}"></span><span>${esc(s.title)}</span></a></li>`).join('')}${conc && d.hy.lock.length ? `<li><a href="#t-${id}" data-jump="lock"><span>🔒</span><span>Lock it in</span></a></li>` : ''}${V.viva && V.viva.length ? `<li><a href="#${base}${id}" data-jump="viva"><span>🩺</span><span>Consultant’s questions</span></a></li>` : ''}<li><a href="#${base}${id}" data-jump="rapid"><span>⚡</span><span>Rapid recall</span></a></li>${conc && t.full ? `<li><a href="#f-${id}"><span>📖</span><span>التفصيل الكامل</span></a></li>` : ''}</ol></aside></div>`;
  $('#saT').addEventListener('change', e => { showAll = e.target.checked; LS.set('surm601:showall', showAll ? '1' : '0'); $('#reader').classList.toggle('showall', showAll); });
  // reading position + progress bar
  const secs = $$('.lsec[id^="s"]'); const links = $$('.otp a[data-jump]');
  const onScroll = () => {
    const h = document.documentElement, max = h.scrollHeight - innerHeight; $('#readbar i').style.width = (max > 0 ? Math.min(100, 100 * scrollY / max) : 0) + '%';
    let cur = 0; for (let k = 0; k < secs.length; k++) if (secs[k].getBoundingClientRect().top < innerHeight * 0.35) cur = k;
    links.forEach((a, k) => a.classList.toggle('cur', k === cur));
    if (secs[cur]) { const w = $('#where'); if (w) w.textContent = `§${cur + 1} of ${secs.length}`; if (!full && tp.last !== 's' + cur) { tp.last = 's' + cur; tp.lt = Date.now(); LS.set(pkey(), JSON.stringify(S)); } }
  };
  window.addEventListener('scroll', onScroll, { passive: true }); cleanup.push(() => window.removeEventListener('scroll', onScroll));
  if (jump) { const el = document.getElementById(jump.replace(/^(\d+)$/, 's$1')); if (el) requestAnimationFrame(() => el.scrollIntoView()); } else window.scrollTo(0, 0);
  onScroll(); save();
  ltStart(id); cleanup.push(ltStop);
}

/* ================= runners: exam simulator, ward round, recall deck ================= */
let RUN = null, TIMER = null;
cleanup.push(() => clearInterval(TIMER));
function scopePicker(name, filter) {
  const ts = M.topics.filter(filter);
  return `<div class="modpick">${M.modules.map(m => { const mt = ts.filter(t => t.module === m.id); if (!mt.length) return '';
    return `<div><div class="mh">${esc(m.title)}<button type="button" class="btn sm ghost" data-modall="${m.id}">all</button></div><div class="chips">${mt.map(t => `<label><input type="checkbox" name="${name}" value="${t.id}" data-m="${m.id}" data-b="${t.block}" data-nif="${t.nif ? 1 : ''}">${esc(t.title)}${t.nif ? ' <span class="nifx">✕</span>' : ''}</label>`).join('')}</div></div>`; }).join('')}</div>`;
}
function bindScope(f, name) {
  f.addEventListener('click', e => { const b = e.target.closest('[data-modall]'); if (!b) return; const boxes = $$(`input[name=${name}][data-m="${b.dataset.modall}"]`, f); const on = boxes.some(x => !x.checked); boxes.forEach(x => x.checked = on); });
  $$('[data-pick]', f).forEach(b => b.addEventListener('click', () => { const v = b.dataset.pick; $$(`input[name=${name}]`, f).forEach(x => x.checked = v === 'all' || (v === 'F' && !x.dataset.nif)); }));
}
const pickRow = `<div class="row" style="margin-bottom:12px"><button type="button" class="btn sm" data-pick="all">Whole course</button><button type="button" class="btn sm" data-pick="F">In the final</button><button type="button" class="btn sm" data-pick="none">Clear</button></div>`;

function examSetup() {
  main.innerHTML = `<div class="col"><div class="ph"><p class="eyebrow">Exam simulator</p><h1>Sit a mock paper</h1><p class="lead">Single-best-answer questions like the SMLE and the UJ final. Tutor mode shows the answer after each question; exam mode is timed and marks at the end.</p></div>
<form class="setup" id="exf">
<fieldset><legend>Lectures</legend>${pickRow}${scopePicker('t', t => t.ready || t.pb)}</fieldset>
<fieldset><legend>Mode</legend><div class="chips"><label><input type="radio" name="mode" value="tutor" checked>Tutor · answer after each question</label><label><input type="radio" name="mode" value="exam">Exam · timed, 72 s per question</label></div></fieldset>
<fieldset><legend>Questions</legend><div class="chips"><label><input type="checkbox" name="src" value="lec" checked>Lecture questions</label><label><input type="checkbox" name="src" value="pb" checked>Course question bank</label></div>
<div class="chips" style="margin-top:10px"><label><input type="radio" name="w" value="new" checked>Unanswered first</label><label><input type="radio" name="w" value="any">Any</label><label><input type="radio" name="w" value="wrong">Only my mistakes</label></div>
<div class="chips" style="margin-top:10px">${[10, 25, 50, 100].map((x, i) => `<label><input type="radio" name="n" value="${x}" ${i === 1 ? 'checked' : ''}>${x} questions</label>`).join('')}</div></fieldset>
<div class="row"><button class="btn pri" type="submit">Start</button><span class="err" id="exErr"></span></div></form></div>`;
  const f = $('#exf'); bindScope(f, 't');
  f.addEventListener('submit', async e => {
    e.preventDefault(); const ids = $$('input[name=t]:checked', f).map(x => x.value), src = $$('input[name=src]:checked', f).map(x => x.value);
    const mode = $('input[name=mode]:checked', f).value, w = $('input[name=w]:checked', f).value, n = +$('input[name=n]:checked', f).value;
    if (!ids.length) { $('#exErr').textContent = 'Pick at least one lecture.'; return; }
    $('#exErr').textContent = 'Loading questions…'; let pool = [];
    for (const id of ids) { const t = tmeta(id);
      if (src.includes('lec') && t.ready) { const d = await topic(id); lecQs(d).forEach(q => pool.push({ ...q, tid: id })); }
      if (src.includes('pb') && t.pb) (await practice(id)).forEach(q => pool.push({ ...q, tid: id })); }
    if (w === 'wrong') pool = pool.filter(q => S.q[q.id] && !S.q[q.id].c);
    shuffle(pool); if (w === 'new') pool.sort((a, b) => (S.q[a.id] ? 1 : 0) - (S.q[b.id] ? 1 : 0));
    pool = pool.slice(0, n); if (!pool.length) { $('#exErr').textContent = 'No questions match.'; return; }
    startExam(pool, mode);
  });
}
function startExam(pool, mode) {
  RUN = { kind: 'exam', pool, mode, i: 0, ans: {}, flag: {}, t0: Date.now(), limit: mode === 'exam' ? pool.length * 72 : 0, done: false };
  clearInterval(TIMER); if (RUN.limit) { TIMER = setInterval(tick, 1000); cleanup.push(() => clearInterval(TIMER)); }
  drawExam();
}
function tick() { if (!RUN || RUN.kind !== 'exam' || RUN.done) return clearInterval(TIMER); if (!RUN.limit) return; const left = RUN.limit - Math.floor((Date.now() - RUN.t0) / 1000); const el = $('#timer'); if (el) { el.textContent = `${Math.floor(Math.max(0, left) / 60)}:${pad(Math.max(0, left) % 60)}`; el.classList.toggle('low', left < 60); } if (left <= 0) { clearInterval(TIMER); finishExam(); } }
function drawExam() {
  const R = RUN, q = R.pool[R.i], t = tmeta(q.tid), a = R.ans[q.id], tutorDone = R.mode === 'tutor' && a != null;
  main.innerHTML = `<div class="runner"><div class="runtop"><span>Question ${R.i + 1} of ${R.pool.length} · ${esc(t.title)}</span>${R.limit ? '<span class="timer" id="timer">…</span>' : `<span>${Object.keys(R.ans).length} answered</span>`}</div>
${bar(Object.keys(R.ans).length / R.pool.length)}
${R.mode === 'exam' ? `<div class="qnav">${R.pool.map((x, k) => `<button data-go="${k}" class="${R.ans[x.id] != null ? 'ans' : ''} ${k === R.i ? 'cur' : ''} ${R.flag[x.id] ? 'flag' : ''}">${k + 1}</button>`).join('')}</div>` : '<div style="height:14px"></div>'}
<div class="card" id="qcard"><div class="q ${tutorDone ? 'done' : ''} ${tutorDone && a !== q.ans ? 'missed' : ''}" data-ans="${q.ans}"><p class="stem"><b>${R.i + 1}</b>${safe(q.stem)}</p><div class="opts">${q.opts.map((o, k) => `<button class="opt ${R.mode === 'exam' && a === k ? 'sel' : ''} ${tutorDone && k === q.ans ? 'right' : ''} ${tutorDone && k === a && a !== q.ans ? 'wrong' : ''}" data-k="${k}"><i>${LET[k]}</i><span>${safe(o)}</span></button>`).join('')}</div><div class="exp"><b>Answer ${LET[q.ans]}.</b> ${safe(q.exp)}</div></div></div>
<div class="row" style="margin-top:16px;justify-content:space-between"><div class="row">${R.i > 0 ? '<button class="btn" id="prev">← Back</button>' : ''}${R.mode === 'exam' ? `<button class="btn ghost" id="flag">${R.flag[q.id] ? '★ Flagged' : '☆ Flag'}</button>` : ''}</div>
<div class="row"><button class="btn ghost" id="end">${R.mode === 'exam' ? 'Submit paper' : 'End'}</button><button class="btn pri" id="next" ${R.mode === 'tutor' && a == null ? 'disabled' : ''}>${R.i + 1 < R.pool.length ? 'Next →' : 'Finish'}</button></div></div></div>`;
  tick();
  $('#qcard').addEventListener('click', e => { const b = e.target.closest('.opt'); if (!b) return; const k = +b.dataset.k;
    if (R.mode === 'exam') { R.ans[q.id] = k; drawExam(); return; }
    if (R.ans[q.id] != null) return; R.ans[q.id] = k; record(q, k, q.tid); drawExam(); });
  const go = k => { R.i = k; drawExam(); window.scrollTo(0, 0); };
  main.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(+b.dataset.go));
  const pv = $('#prev'); if (pv) pv.onclick = () => go(R.i - 1);
  const fl = $('#flag'); if (fl) fl.onclick = () => { R.flag[q.id] = !R.flag[q.id]; drawExam(); };
  $('#next').onclick = () => R.i + 1 < R.pool.length ? go(R.i + 1) : finishExam();
  $('#end').onclick = () => { if (R.mode === 'exam' && Object.keys(R.ans).length < R.pool.length && !R.confirmEnd) { R.confirmEnd = true; $('#end').textContent = `${R.pool.length - Object.keys(R.ans).length} unanswered · submit anyway?`; return; } finishExam(); };
}
function finishExam() {
  const R = RUN; if (!R || R.done) return; R.done = true; clearInterval(TIMER);
  if (R.mode === 'exam') R.pool.forEach(q => { if (R.ans[q.id] != null) record(q, R.ans[q.id], q.tid); });
  if (R.mode === 'tutor') R.pool = R.pool.filter(q => R.ans[q.id] != null);
  const n = R.pool.length, c = R.pool.filter(q => R.ans[q.id] === q.ans).length, mins = Math.round((Date.now() - R.t0) / 60000);
  if (n >= 50) { S.ev.mock50 = 1; save(); checkBadges(); }
  const by = {}; R.pool.forEach(q => { const m = tmeta(q.tid).module; (by[m] = by[m] || [0, 0]); by[m][1]++; if (R.ans[q.id] === q.ans) by[m][0]++; });
  const pct = n ? c / n : 0; if (pct >= .8 && n >= 10) confetti(140);
  main.innerHTML = `<div class="runner"><p class="eyebrow">${R.mode === 'exam' ? 'Paper marked' : 'Session finished'}</p>
<div class="result">${ring(pct, 150, 14, Math.round(pct * 100) + '%', pct >= .7 ? 'var(--good)' : pct >= .5 ? 'var(--gold)' : 'var(--bad)')}<div><div class="score">${c}/${n}</div><p class="muted">${mins < 1 ? '< 1' : mins} min · ${pct >= .85 ? 'Distinction territory.' : pct >= .7 ? 'Solid pass. Push the weak modules.' : pct >= .5 ? 'Borderline. Re-read the weak lectures.' : 'Go back to the reading for these.'}</p><div class="row"><a class="btn pri" href="#exam" id="again">New paper</a>${n - c ? '<a class="btn" href="#mistakes">Review mistakes</a>' : ''}</div></div></div>
<div class="card"><h2>By module</h2><div class="bk">${Object.entries(by).map(([m, [a, b]]) => `<div><div class="lbl">${esc(mmeta(m).title)}<b>${a}/${b}</b></div>${bar(a / b, a / b < .6 ? '' : 'gold')}</div>`).join('')}</div></div>
<div class="qblock" style="margin-top:20px"><header>Review<span>answers under each question</span></header>${R.pool.map((q, k) => { const a = R.ans[q.id];
  return `<div class="q done ${a !== q.ans ? 'missed' : ''}"><p class="stem"><b>${k + 1}</b>${safe(q.stem)}</p><div class="opts">${q.opts.map((o, j) => `<div class="opt ${j === q.ans ? 'right' : ''} ${j === a && a !== q.ans ? 'wrong' : ''}"><i>${LET[j]}</i><span>${safe(o)}</span></div>`).join('')}</div><div class="exp"><b>Answer ${LET[q.ans]}.</b> ${safe(q.exp)}</div><p class="from">From <a href="#t-${q.tid}">${esc(tmeta(q.tid).title)}</a>${a == null ? ' · not answered' : ''}</p></div>`; }).join('')}</div></div>`;
  $('#again').onclick = e => { e.preventDefault(); RUN = null; examSetup(); };
  window.scrollTo(0, 0);
}

function roundSetup() {
  main.innerHTML = `<div class="col"><div class="ph"><p class="eyebrow">Ward round</p><h1>The consultant is asking</h1><p class="lead">Questions you get on a round, in clinic, in theatre or in the OSCE — theory and practical. Say your answer out loud, then open the model answer and be honest with the grade.</p></div>
<form class="setup" id="rdf"><fieldset><legend>Lectures</legend>${pickRow}${scopePicker('t', t => t.ready && t.nv)}</fieldset>
<fieldset><legend>Type</legend><div class="chips"><label><input type="radio" name="ty" value="all" checked>Theory and practical</label><label><input type="radio" name="ty" value="practical">Practical only</label><label><input type="radio" name="ty" value="theory">Theory only</label></div>
<div class="chips" style="margin-top:10px"><label><input type="radio" name="w" value="weak" checked>My weak ones first</label><label><input type="radio" name="w" value="any">Random</label></div>
<div class="chips" style="margin-top:10px">${[5, 10, 20].map((x, i) => `<label><input type="radio" name="n" value="${x}" ${i === 1 ? 'checked' : ''}>${x} questions</label>`).join('')}</div></fieldset>
<div class="row"><button class="btn pri" type="submit">Start the round</button><span class="err" id="rdErr">${readyTopics().some(t => t.nv) ? '' : 'Consultant questions are being added to the lectures now.'}</span></div></form></div>`;
  const f = $('#rdf'); bindScope(f, 't');
  f.addEventListener('submit', async e => {
    e.preventDefault(); const ids = $$('input[name=t]:checked', f).map(x => x.value), ty = $('input[name=ty]:checked', f).value, w = $('input[name=w]:checked', f).value, n = +$('input[name=n]:checked', f).value;
    if (!ids.length) { $('#rdErr').textContent = 'Pick at least one lecture.'; return; }
    let pool = []; for (const id of ids) { const d = await topic(id); lecViva(d).forEach(v => { if (ty === 'all' || v.type === ty) pool.push({ ...v, tid: id }); }); }
    shuffle(pool); if (w === 'weak') pool.sort((a, b) => ((S.viva[a.id] || { s: -1 }).s) - ((S.viva[b.id] || { s: -1 }).s));
    pool = pool.slice(0, n); if (!pool.length) { $('#rdErr').textContent = 'No consultant questions in those lectures yet.'; return; }
    RUN = { kind: 'round', pool, i: 0, res: [] }; drawRound();
  });
}
function drawRound() {
  const R = RUN, v = R.pool[R.i];
  main.innerHTML = `<div class="runner"><div class="runtop"><span>Question ${R.i + 1} of ${R.pool.length}</span><span>${esc(tmeta(v.tid).title)}</span></div>${bar(R.i / R.pool.length)}<div style="height:16px"></div>${vivaHTML(v, v.tid)}
<div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn ghost" id="rEnd">End round</button><button class="btn pri" id="rNext" disabled>${R.i + 1 < R.pool.length ? 'Next question →' : 'Finish'}</button></div></div>`;
  const box = $('.vq');
  box.addEventListener('click', e => { if (e.target.closest('.reveal')) { box.classList.add('open'); e.target.closest('.vbtns').remove(); } const rb = e.target.closest('.rate .btn'); if (rb) { rateViva(box, +rb.dataset.s); R.res[R.i] = +rb.dataset.s; $('#rNext').disabled = false; } });
  $('#rNext').onclick = () => { if (R.i + 1 < R.pool.length) { R.i++; drawRound(); window.scrollTo(0, 0); } else endRound(); };
  $('#rEnd').onclick = endRound;
}
function endRound() {
  const R = RUN, r = R.res.filter(x => x != null), c = [0, 1, 2].map(s => r.filter(x => x === s).length);
  if (r.length && c[2] === r.length) confetti(140);
  main.innerHTML = `<div class="runner"><p class="eyebrow">Round over</p><h1 style="font-size:40px;margin:6px 0 10px">${c[2] === r.length && r.length ? 'The consultant is impressed.' : c[2] >= c[0] ? 'Good round.' : 'Tough round — that’s how you learn.'}</h1>
<div class="grid3" style="margin:18px 0"><div class="card"><div class="score" style="color:var(--good)">${c[2]}</div><p class="muted">nailed</p></div><div class="card"><div class="score" style="color:var(--warn)">${c[1]}</div><p class="muted">partly</p></div><div class="card"><div class="score" style="color:var(--bad)">${c[0]}</div><p class="muted">missed</p></div></div>
<div class="row"><a class="btn pri" href="#round" id="rAgain">Another round</a><a class="btn" href="#home">Dashboard</a></div>
<div class="viva" style="margin-top:22px">${R.pool.slice(0, Math.max(r.length, 1)).map(v => vivaHTML(v, v.tid, { open: true, from: true })).join('')}</div></div>`;
  $('#rAgain').onclick = e => { e.preventDefault(); RUN = null; roundSetup(); };
  window.scrollTo(0, 0);
}

function cardsSetup() {
  main.innerHTML = `<div class="col"><div class="ph"><p class="eyebrow">Rapid recall</p><h1>Flash through the must-knows</h1><p class="lead">Numbers, classifications, first steps and investigations of choice. Cards you don’t know come back first.</p></div>
<form class="setup" id="cdf"><fieldset><legend>Lectures</legend>${pickRow}${scopePicker('t', t => t.ready)}</fieldset>
<fieldset><legend>Deck</legend><div class="chips"><label><input type="radio" name="w" value="unk" checked>Not known yet</label><label><input type="radio" name="w" value="all">All cards</label></div>
<div class="chips" style="margin-top:10px">${[20, 40, 80].map((x, i) => `<label><input type="radio" name="n" value="${x}" ${i === 0 ? 'checked' : ''}>${x} cards</label>`).join('')}</div></fieldset>
<div class="row"><button class="btn pri" type="submit">Deal the cards</button><span class="err" id="cdErr"></span></div></form></div>`;
  const f = $('#cdf'); bindScope(f, 't');
  f.addEventListener('submit', async e => {
    e.preventDefault(); const ids = $$('input[name=t]:checked', f).map(x => x.value), w = $('input[name=w]:checked', f).value, n = +$('input[name=n]:checked', f).value;
    if (!ids.length) { $('#cdErr').textContent = 'Pick at least one lecture.'; return; }
    let pool = []; for (const id of ids) lecRapid(await topic(id)).forEach(c => pool.push({ ...c, tid: id }));
    if (w === 'unk') pool = pool.filter(c => !(S.cards[c.id] && S.cards[c.id].k));
    shuffle(pool); pool = pool.slice(0, n); if (!pool.length) { $('#cdErr').textContent = 'You know every card in these lectures. Pick “All cards”.'; return; }
    RUN = { kind: 'cards', pool, i: 0, k: 0 }; drawCard();
  });
}
function drawCard() {
  const R = RUN, c = R.pool[R.i];
  main.innerHTML = `<div class="runner"><div class="runtop"><span>Card ${R.i + 1} of ${R.pool.length}</span><span>${R.k} known</span></div>${bar(R.i / R.pool.length)}
<div class="deck"><div class="flash" id="flash" tabindex="0" role="button" aria-label="Flip card"><div class="face"><span class="k">${esc(tmeta(c.tid).title)}</span><p>${safe(c.q)}</p></div><div class="face back"><span class="k">Answer</span><p>${safe(c.a)}</p></div></div>
<div class="deckbtns"><button class="btn no" id="cNo">✗ Didn’t know</button><button class="btn yes" id="cYes">✓ Knew it</button></div><p class="small muted" style="text-align:center">Tap the card to flip · keys: space, 1, 2</p></div></div>`;
  const fl = $('#flash'); fl.onclick = () => fl.classList.toggle('flipped');
  const ans = k => { const prev = S.cards[c.id]; S.cards[c.id] = { k: k ? 1 : 0, t: Date.now() }; if (k) R.k++; if (k && !(prev && prev.k)) award(2, 'Card known'); else { save(); paintChrome(); } if (!k) R.pool.push(c);
    if (R.i + 1 < R.pool.length && R.i < 300) { R.i++; drawCard(); } else { confetti(100); main.innerHTML = `<div class="runner"><p class="eyebrow">Deck finished</p><h1 style="font-size:40px">${R.k} cards known</h1><div class="row"><a class="btn pri" href="#cards" id="cAgain">Another deck</a><a class="btn" href="#home">Dashboard</a></div></div>`; $('#cAgain').onclick = e => { e.preventDefault(); RUN = null; cardsSetup(); }; } };
  $('#cNo').onclick = () => ans(false); $('#cYes').onclick = () => ans(true);
  const kh = e => { if (!RUN || RUN.kind !== 'cards' || e.target.closest('input,textarea')) return; if (e.key === ' ') { e.preventDefault(); fl.classList.toggle('flipped'); } if (e.key === '1') ans(false); if (e.key === '2') ans(true); };
  document.addEventListener('keydown', kh); cleanup.push(() => document.removeEventListener('keydown', kh));
  const old = cleanup.length; void old;
}

/* ================= mistakes ================= */
async function mistakesView() {
  const wrong = Object.entries(S.q).filter(([k, v]) => !v.c); const byT = {};
  wrong.forEach(([k, v]) => { (byT[v.tid] = byT[v.tid] || new Set()).add(k); });
  let html = '', n = 0; const all = [];
  for (const t of M.topics) { const set = byT[t.id]; if (!set) continue; const qs = [];
    if (t.ready) lecQs(await topic(t.id)).forEach(q => { if (set.has(q.id)) qs.push(q); });
    if (t.pb) (await practice(t.id)).forEach(q => { if (set.has(q.id)) qs.push(q); });
    qs.forEach(q => all.push({ ...q, tid: t.id }));
    if (qs.length) html += `<div class="qblock"><header><a href="#t-${t.id}" style="color:inherit">${esc(t.title)}</a><span>${qs.length}</span></header>${qs.map(q => qHTML(q, ++n, t.id, { fresh: true })).join('')}</div>`; }
  main.innerHTML = `<div class="col"><div class="ph"><p class="eyebrow">My mistakes</p><h1>${all.length} question${all.length === 1 ? '' : 's'} to fix</h1><p class="lead">Every question you got wrong, waiting for a second try. Answer it right and it leaves this list.</p></div>
${all.length ? `<div class="row" style="margin:10px 0 18px"><button class="btn pri" id="redo">Retry them as a quiz</button></div>` : '<div class="card"><h2>Nothing here 🎉</h2><p class="sub">Wrong answers collect here automatically.</p></div>'}${html}</div>`;
  const r = $('#redo'); if (r) r.onclick = () => { startExam(shuffle(all).slice(0, 100), 'tutor'); };
}

/* ================= my progress ================= */
function meView() {
  const st = stats(), rk = rankOf(st.xp);
  main.innerHTML = `<div class="wrap"><div class="ph"><p class="eyebrow">My progress</p><h1>${esc(S.name || 'You')}</h1><p class="lead">${esc(rk.name)} · ${st.xp.toLocaleString()} XP · ${st.status}</p></div>
<div class="grid2">
<section class="card"><h2>Your personal link</h2><p class="sub">${CODE ? 'Open it on any device to continue. Keep it to yourself.' : CFG.backend ? 'Sync is off for this profile.' : 'Progress is kept in this browser.'}</p>
${CODE ? `<div class="linkbox"><code>${esc(myLink())}</code><button class="btn sm" id="cpL2">Copy</button></div><div class="row" style="margin-top:12px"><button class="btn" id="showQR">Show QR code</button><button class="btn ghost" id="syncNow">Sync now</button></div>` : CFG.backend ? '<button class="btn pri" id="goSync2">Get my personal link</button>' : ''}
<p style="margin-top:12px"><span class="sync syncline"></span></p></section>
<section class="card"><h2>Settings</h2><p class="sub">Daily goal and appearance</p>
<div class="field">Daily XP goal<div class="chips">${[80, 150, 250, 400].map(g => `<label><input type="radio" name="goal" value="${g}" ${S.set.goal === g ? 'checked' : ''}>${g}</label>`).join('')}</div></div>
<div class="field" style="margin-top:12px">Theme<div class="chips">${[['', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<label><input type="radio" name="theme" value="${v}" ${(LS.get('surm601:theme') || '') === v ? 'checked' : ''}>${l}</label>`).join('')}</div></div>
<div class="row" style="margin-top:16px"><button class="btn ghost sm" id="notMe">Not ${esc(firstName() || 'you')}? Switch profile</button></div></section></div>
<div class="sec-h"><h2>Lecture by lecture</h2></div>
<div class="card" style="padding:0;overflow:auto"><table class="ptable"><thead><tr><th>Lecture</th><th>1st</th><th>2nd</th><th>MCQs</th><th>Correct</th><th>Consultant</th></tr></thead><tbody>${M.topics.map(t => {
  const p = topicPass(t.id), mine = Object.values(S.q).filter(x => x.tid === t.id), c = mine.filter(x => x.c).length, vv = Object.values(S.viva).filter(x => x.tid === t.id);
  return `<tr><td><a href="#t-${t.id}">${esc(t.title)}</a>${t.ready ? '' : ' <span class="chip">soon</span>'}</td><td class="n">${t.ready ? p.c1 + '/' + p.n : '–'}</td><td class="n">${t.ready ? p.c2 + '/' + p.n : '–'}</td><td class="n">${mine.length}</td><td class="n">${mine.length ? Math.round(100 * c / mine.length) + '%' : '–'}</td><td class="n">${vv.length ? vv.filter(x => x.s === 2).length + '/' + vv.length : '–'}</td></tr>`; }).join('')}</tbody></table></div>
<div class="sec-h"><h2>Badges</h2><span class="small muted">${Object.keys(S.badges).length}/${BADGES.length}</span></div>
<div class="badges">${BADGES.map(([id, icon, name, desc]) => `<div class="badge ${S.badges[id] ? '' : 'locked'}"><div class="bi">${icon}</div><b>${esc(name)}</b><small>${S.badges[id] ? 'Earned ' + new Date(S.badges[id]).toLocaleDateString('en-GB') : esc(desc)}</small></div>`).join('')}</div>
<div class="sec-h"><h2>Backup</h2></div>
<div class="card"><p class="sub">A backup code holds all your progress. Paste it into another browser to merge it there.</p><div class="row"><button class="btn" id="mkCode">Copy backup code</button></div><textarea id="impT" placeholder="Paste a backup code here" style="margin-top:12px"></textarea><div class="row" style="margin-top:8px"><button class="btn" id="impB">Merge this code</button><span class="sp"></span><button class="btn ghost sm" id="resetB" style="color:var(--bad)">Reset all my progress</button></div></div></div>`;
  $$('input[name=goal]').forEach(r => r.onchange = () => { S.set = { goal: +r.value, t: Date.now() }; save(); paintChrome(); });
  $$('input[name=theme]').forEach(r => r.onchange = () => { if (r.value) { document.documentElement.dataset.theme = r.value; LS.set('surm601:theme', r.value); } else { delete document.documentElement.dataset.theme; LS.del('surm601:theme'); } });
  const cp = $('#cpL2'); if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText(myLink()); toast('Link copied'); } catch (e) { toast('Select the link and copy it'); } };
  const sq = $('#showQR'); if (sq) sq.onclick = () => linkModal(false);
  const sn = $('#syncNow'); if (sn) sn.onclick = () => { Sync.dirty = true; Sync.flush(); };
  const gs = $('#goSync2'); if (gs) gs.onclick = enableSync;
  $('#notMe').onclick = () => { Sync.flush(); LS.del('surm601:active'); CODE = null; S = null; history.replaceState(null, '', location.pathname); route(); };
  $('#mkCode').onclick = async () => { const code = await encode(S); try { await navigator.clipboard.writeText(code); toast('Backup code copied'); } catch (e) { $('#impT').value = code; $('#impT').select(); toast('Select and copy the code'); } };
  $('#impB').onclick = async () => { try { const x = norm(await decode($('#impT').value.trim())); if (!x) throw 0; S = merge(S, x); save(); toast('Progress merged'); route(); } catch (e) { toast('That code is not valid'); } };
  let armed = false; $('#resetB').onclick = e => { if (!armed) { armed = true; e.target.textContent = 'Press again to erase everything'; return; } const nm = S.name; S = blank(nm); save(); toast('Progress reset'); route(); };
  paintSync();
}


/* ================= reports (tickets) ================= */
// Anyone can send a note, a site problem or an error in the content, with an optional screenshot (Raed 15 Dec 2026)
const TKT_TYPES = [['content', '❌', 'Error in the content'], ['site', '🛠️', 'Site problem'], ['idea', '💡', 'Note or suggestion']];
function tktContext(secIdx) {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home', m = /^[tf]-([^/]+)/.exec(h);
  if (!m) return { lec: '', sec: '' };
  const t = tmeta(m[1]); let i = secIdx;
  if (i == null) { const on = $('.otp a.cur'); if (on) i = +on.dataset.jump.slice(1); }
  const name = t && i != null && t.secs && t.secs[i] ? t.secs[i] : '';
  return { lec: t ? t.title : m[1], sec: name ? `§${i + 1} ${name}` : '' };
}
async function shrinkImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    let w = img.naturalWidth, h = img.naturalHeight; const max = 1600;
    if (Math.max(w, h) > max) { const k = max / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
    let q = 0.82, d = c.toDataURL('image/jpeg', q);
    while (d.length > 1100000 && q > 0.4) { q -= 0.12; d = c.toDataURL('image/jpeg', q); }
    return d;
  } finally { URL.revokeObjectURL(url); }
}
function openReport(secIdx) {
  const ctx = tktContext(secIdx); let type = ctx.lec ? 'content' : 'site', img = '';
  const m = modal(`<div class="tkt"><div class="big">⚑</div><p class="eyebrow">Report a problem</p><h2>Tell us what’s wrong</h2>
<p>A mistake in a lecture, something not working, or a suggestion: every report is read and fixed if needed. A screenshot shows us the exact place.</p>
<div class="tkt-types" role="radiogroup" aria-label="Type of report">${TKT_TYPES.map(([k, ic, l]) => `<button type="button" class="tkt-type${k === type ? ' on' : ''}" data-type="${k}" role="radio" aria-checked="${k === type}"><span>${ic}</span>${l}</button>`).join('')}</div>
${ctx.lec ? `<p class="tkt-where">📍 ${esc(ctx.lec)}${ctx.sec ? ' · ' + esc(ctx.sec) : ''}</p>` : ''}
<label class="tkt-l" for="tktMsg">Describe it</label>
<textarea id="tktMsg" rows="5" maxlength="3000" dir="auto" placeholder="What is wrong, and what should it be? Arabic or English is fine."></textarea>
<div class="tkt-shot"><label class="btn sm" for="tktFile">📷 Add a screenshot</label><input id="tktFile" type="file" accept="image/*" hidden><span class="muted" id="tktHint">Optional. On a computer you can also paste a screenshot here.</span></div>
<div id="tktPrev"></div><p class="tkt-err" id="tktErr" role="alert"></p>
<div class="tkt-btns"><button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn pri" id="tktSend">Send report</button></div></div>`);
  const c = m.el, err = $('#tktErr', c), prev = $('#tktPrev', c);
  $$('.tkt-type', c).forEach(b => b.addEventListener('click', () => { type = b.dataset.type; $$('.tkt-type', c).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); }));
  const attach = async f => {
    if (!f || !/^image\//.test(f.type)) { err.textContent = 'That file is not an image.'; return; }
    err.textContent = ''; prev.innerHTML = '<p class="muted">Preparing the screenshot…</p>';
    try { img = await shrinkImage(f); prev.innerHTML = `<div class="tkt-prev"><img src="${img}" alt="Screenshot to send"><button type="button" class="btn sm" id="tktRm">Remove</button></div>`; $('#tktRm', c).onclick = () => { img = ''; prev.innerHTML = ''; $('#tktFile', c).value = ''; }; }
    catch (e) { img = ''; prev.innerHTML = ''; err.textContent = 'Could not read that image. Try another one.'; }
  };
  $('#tktFile', c).addEventListener('change', e => attach(e.target.files[0]));
  c.addEventListener('paste', e => { const f = [...(e.clipboardData ? e.clipboardData.files : [])].find(x => /^image\//.test(x.type)); if (f) { e.preventDefault(); attach(f); } });
  $('#tktSend', c).addEventListener('click', async () => {
    const msg = $('#tktMsg', c).value.trim(), btn = $('#tktSend', c);
    if (msg.length < 3 && !img) { err.textContent = 'Write a few words, or add a screenshot.'; $('#tktMsg', c).focus(); return; }
    if (!CFG.backend) { err.textContent = 'Reports can’t be sent from this copy of the site.'; return; }
    btn.disabled = true; btn.textContent = 'Sending…'; err.textContent = '';
    try {
      const r = await api('ticket', { c: CODE || '', t: { type, msg, img, lec: ctx.lec, sec: ctx.sec, url: location.origin + location.pathname + location.hash,
        dev: `${innerWidth}×${innerHeight} · ${navigator.userAgent.slice(0, 160)}` } });
      if (!r.ok) throw new Error(r.error || 'failed');
      c.innerHTML = `<div class="big">✅</div><p class="eyebrow">Report received</p><h2>Thank you</h2><p>Your report is number <b>#${r.id}</b>. It will be checked and fixed if needed.</p><button type="button" class="btn pri" data-close>Close</button>`;
      $$('[data-close]', c).forEach(b => b.addEventListener('click', m.close));
    } catch (e) {
      btn.disabled = false; btn.textContent = 'Send report';
      err.textContent = e.message === 'image' ? 'The screenshot is too large. Try a smaller one.' : e.message === 'limit' ? 'Too many reports today. Please try again tomorrow.' : 'Could not send. Check your connection and try again.';
    }
  });
}
(() => {   // the always-visible button
  const b = document.createElement('button'); b.type = 'button'; b.id = 'fabReport'; b.className = 'fab-report';
  b.innerHTML = '<span aria-hidden="true">⚑</span> Report a problem'; b.addEventListener('click', () => openReport()); document.body.appendChild(b);
  document.addEventListener('click', e => { const r = e.target.closest('[data-rep]'); if (r) openReport(+r.dataset.rep); });
})();
function adminTickets(T, k) {
  if (!T || !T.length) return '<h2 style="margin-top:28px">Reports</h2><p class="muted">No reports yet.</p>';
  const shut = s => s === 'Done' || s === 'Declined' || s === 'Deferred';   // Declined / Deferred: closed by the ticket committee (22 Dec)
  const open = T.filter(t => !shut(t.status)).length, ic = Object.fromEntries(TKT_TYPES.map(([a, b, l]) => [a, b + ' ' + l]));
  return `<h2 style="margin-top:28px">Reports <span class="chip">${open} open</span></h2><div class="tkt-list">${T.slice().reverse().map(t => `<div class="card tkt-item${shut(t.status) ? ' done' : ''}" data-id="${t.id}">
<div class="tkt-h"><b>#${t.id}</b>${t.status === 'Declined' || t.status === 'Deferred' ? `<span class="chip">${t.status}</span>` : ''}<span>${esc(ic[t.type] || t.type || '')}</span><span>${esc(t.name || '')}</span><span class="muted">${t.time ? new Date(t.time).toLocaleString() : ''}</span></div>
${t.lec ? `<p class="tkt-where">📍 ${t.url && t.url.includes('#') ? `<a href="${esc('#' + t.url.split('#')[1])}">${esc(t.lec)}</a>` : esc(t.lec)}${t.sec ? ' · ' + esc(t.sec) : ''}</p>` : ''}
<p class="tkt-msg" dir="auto">${esc(t.msg || '')}</p><div class="tkt-img"></div>
<div class="tkt-btns">${t.img ? '<button type="button" class="btn sm" data-timg>📷 Show screenshot</button>' : ''}<button type="button" class="btn sm" data-tset="${shut(t.status) ? 'Open' : 'Done'}">${shut(t.status) ? 'Reopen' : '✓ Mark done'}</button></div></div>`).join('')}</div>`;
}
function bindTickets(k) {
  $$('.tkt-item [data-timg]').forEach(b => b.addEventListener('click', async () => {
    const it = b.closest('.tkt-item'); b.disabled = true; b.textContent = 'Loading…';
    try { const r = await api('ticket_img', { k, id: +it.dataset.id }); if (r.ok && r.img) { $('.tkt-img', it).innerHTML = `<img src="${r.img}" alt="Screenshot of report #${it.dataset.id}">`; b.remove(); } else { b.textContent = 'No screenshot'; } }
    catch (e) { b.disabled = false; b.textContent = '📷 Show screenshot'; }
  }));
  $$('.tkt-item [data-tset]').forEach(b => b.addEventListener('click', async () => {
    const it = b.closest('.tkt-item'), st = b.dataset.tset; b.disabled = true;
    try { const r = await api('ticket_set', { k, id: +it.dataset.id, status: st }); if (r.ok) { it.classList.toggle('done', st === 'Done'); b.dataset.tset = st === 'Done' ? 'Open' : 'Done'; b.textContent = st === 'Done' ? 'Reopen' : '✓ Mark done'; } }
    finally { b.disabled = false; }
  }));
}
const SC_ON = false;   // Raed, 22 Dec 16:57: atelier hidden until its rework (set true to bring it back)
/* ================= your atelier (Raed, 22 Dec 2026: «موضوع المجسم حق المذاكرة»; chosen by the committee: Gold Seams) =================
   Every module is a white-marble piece and every lecture carves its own part of it. Reading carves: each section ticked
   carves its share, and the lecture timer chips away between ticks (at most 90% of one section's share without its tick,
   so an open tab alone carves very little). Finishing the first reading fills that part's gold seam, a key landmark of the
   lecture (kintsugi); the second reading polishes it. Private, no penalties, nothing decays. Earlier reading counts.
   Shapes: content/sculpt/<module>.glsl (raymarched SDF marble), engine content/sculpt/engine.frag → data/sculpt.json. */
let SCD = null;
async function scData() { if (!SCD) SCD = await getJSON('data/sculpt.json'); return SCD; }
function scLec(id) {
  const t = tmeta(id); if (!t || !t.ready) return { p: 0, done: false, pol: 0, sec: 0, c1: 0, n: 0, live: false };
  const { n, c1, c2 } = topicPass(id), tp = S.topics[id] || {};
  const full = String(tp.sv || t.sv || '')[0] === 'f';
  const T = Math.min(150, Math.max(15, ((full ? t.fwords : t.words) || t.words || 2000) / 120)) * 60;   // seconds for a careful first reading
  const sec = sumDev(S.tm[id]);
  const chip = c1 < n ? Math.min(0.9, Math.max(0, (sec - c1 / n * T) / (T / n))) : 0;
  return { p: Math.min(1, (c1 + chip) / n), done: c1 >= n, pol: c2 / n, sec, c1, n, live: !t.nif };
}
function scMod(mid) {
  const parts = M.topics.filter(t => t.module === mid).map(t => Object.assign({ id: t.id, t }, scLec(t.id)));
  let live = parts.filter(x => x.live && x.t.ready); if (!live.length) live = parts.filter(x => x.t.ready);   // a module that is all 'not in final' still counts its own lectures
  return { parts, P: live.length ? live.reduce((a, x) => a + x.p, 0) / live.length : 0,
    done: live.length > 0 && live.every(x => x.done), nDone: parts.filter(x => x.done).length, sec: parts.reduce((a, x) => a + x.sec, 0) };
}
const scState = ms => ({ parts: ms.parts.map(x => x.p), gold: ms.parts.map(x => x.done ? 1 : 0) });
const scSig = (mid, st) => mid + ':' + st.parts.map(v => Math.round(v * 40)).join('') + ':' + st.gold.join('');
const scHours = s => { const m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60 ? (m % 60) + ' min' : ''); };

/* ---- the marble engine: one WebGL canvas, one shader per piece, drawn only when something changes ---- */
const SC = { gl: null, cv: null, buf: null, progs: {}, fail: false, thumbs: {}, hq: true };
function scGL() {
  if (SC.gl && !SC.gl.isContextLost()) return SC.gl;
  if (SC.fail) return null;
  const cv = SC.cv || document.createElement('canvas'); cv.className = 'sc-cv';
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: true });
  if (!gl) { SC.fail = true; return null; }
  if (!SC.cv) cv.addEventListener('webglcontextlost', e => { e.preventDefault(); SC.progs = {}; SC.gl = null; });
  SC.cv = cv; SC.gl = gl; SC.progs = {};
  const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT); SC.hp = !!(hp && hp.precision > 0);
  SC.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, SC.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  return gl;
}
function scProg(mid, hq) {
  const key = mid + (hq ? ':h' : ':l'); if (SC.progs[key]) return SC.progs[key];
  const gl = SC.gl, pc = SCD && SCD.pieces[mid]; if (!gl || !pc) return null;
  const src = SCD.frag.replace('precision highp float;', (SC.hp ? 'precision highp float;' : 'precision mediump float;') + '\n#define HQ ' + (hq ? 1 : 0) + '\n').replace('//@PIECE@', pc.glsl);
  const sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, src)); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  const u = {}; ['uRes', 'uRot', 'uZoom', 'uC1', 'uC2', 'uC3', 'uPart', 'uGold'].forEach(n => { u[n] = gl.getUniformLocation(pr, n); });
  return (SC.progs[key] = { pr, u });
}
const scSS = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function scDraw(mid, st, px, angle, hq, zoom) {   // draws the piece into SC.cv (px × px); returns the frame time in ms, or -1
  const gl = scGL(); if (!gl) return -1;
  const P = scProg(mid, hq); if (!P) return -1;
  const t0 = performance.now();
  if (SC.cv.width !== px) { SC.cv.width = px; SC.cv.height = px; }
  gl.viewport(0, 0, px, px); gl.useProgram(P.pr);
  const pm = Math.max(0, ...st.parts), f9 = a => { const r = new Float32Array(9); a.forEach((v, k) => { if (k < 9) r[k] = v; }); return r; };
  gl.uniform2f(P.u.uRes, px, px); gl.uniform2f(P.u.uRot, Math.cos(angle), Math.sin(angle)); gl.uniform1f(P.u.uZoom, zoom || 1);
  gl.uniform4f(P.u.uC1, 0, 0, 0, 0); gl.uniform2f(P.u.uC3, 0, 0);
  gl.uniform4f(P.u.uC2, 0.96 - 1.96 * Math.min(1, Math.max(0, (pm - 0.02) / 0.6)), 0, scSS(0.02, 0.15, pm) * (1 - scSS(0.88, 0.98, pm)), 0.2 * scSS(0, 0.22, pm));
  gl.uniform1fv(P.u.uPart, f9(st.parts)); gl.uniform1fv(P.u.uGold, f9(st.gold));
  gl.bindBuffer(gl.ARRAY_BUFFER, SC.buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const px1 = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1);   // waits for the GPU: the real cost
  return performance.now() - t0;
}
const scDpr = () => Math.min(window.devicePixelRatio || 1, 2);
async function scThumbs(jobs) {   // gallery pictures, one piece per frame so the page stays responsive
  for (const j of jobs) {
    const key = scSig(j.mid, j.st);
    if (!SC.lsT) { try { SC.lsT = JSON.parse(localStorage.getItem('surm601:scth') || '{}'); } catch (e) { SC.lsT = {}; } }
    if (!SC.thumbs[key] && SC.lsT[j.mid] && SC.lsT[j.mid][0] === key + ':' + V) SC.thumbs[key] = SC.lsT[j.mid][1];   // drawn on an earlier visit
    if (SC.thumbs[key]) { j.img.src = SC.thumbs[key]; j.img.closest('.sc-card').classList.add('ready'); continue; }
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
    if (!j.img.isConnected) return;
    try { if (scDraw(j.mid, j.st, Math.round(190 * scDpr()), j.ang || 0, false, 1.3) < 0) return; SC.thumbs[key] = SC.cv.toDataURL('image/jpeg', 0.82); j.img.src = SC.thumbs[key]; j.img.closest('.sc-card').classList.add('ready');
      SC.lsT[j.mid] = [key + ':' + V, SC.thumbs[key]]; try { localStorage.setItem('surm601:scth', JSON.stringify(SC.lsT)); } catch (e) { /* storage full: draw again next time */ } }
    catch (e) { console.warn('sculpt', j.mid, e); }
  }
}

async function atelierHome() {
  main.innerHTML = '<div class="col"><div class="loading"><div class="pulse"></div><p>Opening your atelier…</p></div></div>';
  const D = await scData(), mods = M.modules.filter(m => D.pieces[m.id]);
  const all = mods.map(m => ({ m, ms: scMod(m.id), pc: D.pieces[m.id] }));
  const nParts = all.reduce((a, x) => a + x.ms.parts.length, 0), nGold = all.reduce((a, x) => a + x.ms.nDone, 0);
  const nDone = all.filter(x => x.ms.done).length, sec = all.reduce((a, x) => a + x.ms.sec, 0);
  const first = !S.ev['atelier:first'], carved = all.reduce((a, x) => a + x.ms.parts.filter(p => p.p > 0).length, 0);
  main.innerHTML = `<div class="col sc">
<div class="ph"><p class="eyebrow">Your atelier</p><h1>${mods.length} blocks of marble</h1>
<p class="lead">Each module is a marble piece and each lecture carves its part. Reading the lecture carves it; finishing its first reading fills the part's <b class="sc-g">gold seam</b>, a landmark worth remembering; the second reading polishes it. Nothing here is ever lost or taken away.</p></div>
${first && carved ? `<div class="card sc-first"><b>Your earlier reading has already been carving.</b> ${carved} part${carved === 1 ? '' : 's'} carved and ${nGold} gold seam${nGold === 1 ? '' : 's'} filled before the atelier opened.</div>` : ''}
${nDone === mods.length ? `<div class="card sc-atlas"><b>The Gilded Atlas.</b> Every piece is finished and every seam is gold: ${nGold} landmarks, carved in ${scHours(sec)}.</div>` : ''}
<div class="sc-sum"><div><b>${nDone}</b><small>of ${mods.length} pieces finished</small></div><div><b>${nGold}</b><small>of ${nParts} gold seams</small></div><div><b>${sec ? scHours(sec) : '0 min'}</b><small>of carving time</small></div></div>
<div class="sc-grid">${all.map(({ m, ms, pc }) => `<a class="sc-card${ms.done ? ' done' : ''}" href="#atelier/${m.id}"><div class="sc-ph"><img alt="${esc(pc.title_en)}, ${Math.round(ms.P * 100)}% carved"><span class="sc-wait">Carving…</span></div>
<b>${esc(pc.title_en)}</b><small>${esc(m.title)}</small><span class="sc-meta">${ms.nDone}/${ms.parts.length} seams${ms.done ? ' · finished' : ''}</span>${bar(ms.P)}</a>`).join('')}</div>
<p class="small muted" style="margin-top:18px">Private: no one else sees your atelier. Time counts only while a lecture is open and you are active; ticking a section as read carves the most.</p></div>`;
  if (first) { S.ev['atelier:first'] = Date.now(); save(); }
  if (!scGL()) { $$('.sc-wait').forEach(e => { e.textContent = 'Your browser cannot draw 3D here'; }); return; }
  const imgs = $$('.sc-card img');
  scThumbs(all.map((x, k) => ({ mid: x.m.id, st: scState(x.ms), img: imgs[k], ang: x.pc.angle || 0 })));   // each piece opens at the view its author designed (front = 0)
}

async function atelierPiece(mid) {
  main.innerHTML = '<div class="col"><div class="loading"><div class="pulse"></div><p>Opening the piece…</p></div></div>';
  const D = await scData(), pc = D.pieces[mid], m = M.modules.find(x => x.id === mid);
  if (!pc || !m) { location.replace('#atelier'); return; }
  const ms = scMod(mid), st = scState(ms), k = M.modules.filter(x => D.pieces[x.id]).findIndex(x => x.id === mid) + 1, tot = Object.keys(D.pieces).length;
  const row = (x, i) => { const pp = pc.parts[i] || {}, cls = x.done ? 'done' : x.p > 0 ? 'carving' : 'rough';
    return `<li class="${cls}"><div class="sc-ph2"><b>${esc(pp.part_en || x.t.title)}</b>${pp.part_ar ? `<span class="sc-ar" dir="rtl" lang="ar">${esc(pp.part_ar)}</span>` : ''}</div>
<a class="small" href="#t-${x.id}">${esc(x.t.title)}</a>${x.t.nif ? ' <small class="nif">not in final</small>' : ''}
<div class="sc-pbar">${bar(x.p)}<span>${x.done ? (x.pol >= 1 ? 'Polished' : 'Finished') : x.t.ready ? `${x.c1} of ${x.n} sections read` : 'Coming soon'}</span></div>
${pp.seam_en ? `<p class="sc-seam"><span class="sc-dot" aria-hidden="true"></span><span><b>${esc(pp.seam_en)}</b>${pp.seam_ar ? ` <span class="sc-ar" dir="rtl" lang="ar">${esc(pp.seam_ar)}</span>` : ''}${pp.seam_line ? `<br>${esc(pp.seam_line)}` : ''}</span></p>` : ''}</li>`; };
  main.innerHTML = `<div class="col sc">
<p class="crumb"><a href="#atelier">← Your atelier</a></p>
<div class="sc-view"><div class="sc-stage" id="scStage"><span class="sc-wait">Carving…</span><div class="sc-turn"><button type="button" class="btn sm" data-scr="-1" aria-label="Turn left">↺</button><button type="button" class="btn sm" data-scr="1" aria-label="Turn right">↻</button></div></div>
<div class="sc-label"><p class="eyebrow">Piece ${k} of ${tot}</p><h1>${esc(pc.title_en)}</h1>${pc.title_ar ? `<p class="sc-ar sc-arh" dir="rtl" lang="ar">${esc(pc.title_ar)}</p>` : ''}
<p class="sc-lab">White marble, gold seams<br>${esc(m.title)}<br>${ms.sec ? 'Carved in ' + scHours(ms.sec) : 'Not yet started'} · Private collection</p>
<p class="sc-st"><b>${ms.nDone}</b> of ${ms.parts.length} seams in gold · ${Math.round(ms.P * 100)}% carved</p></div></div>
<h2 class="vx-h2">Its parts: one per lecture</h2>
<ol class="sc-parts">${ms.parts.map(row).join('')}</ol>
<p class="small muted">Drag the piece to turn it. Each tick of “Mark section read” carves that lecture's part; the lecture timer chips away in between. The gold seam fills when the whole lecture has been read once, and the second reading polishes the stone.</p></div>`;
  const stage = $('#scStage');
  if (!scGL()) { $('.sc-wait', stage).textContent = 'Your browser cannot draw 3D here, but your progress is listed below.'; return; }
  stage.prepend(SC.cv); SC.cv.style.width = SC.cv.style.height = '100%';
  const a0 = pc.angle || 0, lim = a => Math.max(a0 - 1.13, Math.min(a0 + 1.13, a));   // turn up to about 65° each way: the pieces are carved to be seen from the front
  let ang = a0, raf = 0, idle = 0, autoQ = false;
  const css = () => Math.round(stage.clientWidth || 320);
  const paint = scale => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
    try { const ms2 = scDraw(mid, st, Math.max(120, Math.round(css() * scDpr() * scale)), ang, SC.hq, 1.12);
      stage.classList.add('ready');
      if (!autoQ && scale === 1) { autoQ = true; if (ms2 > 450 && SC.hq) { SC.hq = false; paint(1); } }
    } catch (e) { console.warn('sculpt', e); $('.sc-wait', stage).textContent = 'This piece could not be drawn on this device.'; } }); };
  const later = () => { clearTimeout(idle); idle = setTimeout(() => paint(1), 180); };
  paint(1);
  let drag = null;
  stage.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; drag = { x: e.clientX, a: ang }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => { if (!drag) return; ang = lim(drag.a + (e.clientX - drag.x) * 0.012); paint(0.45); later(); });
  const up = () => { if (drag) { drag = null; paint(1); } };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  $$('[data-scr]', stage).forEach(b => b.addEventListener('click', () => { ang = lim(ang + 0.5 * +b.dataset.scr); paint(1); }));
}

/* ================= lecture timer (Raed, 19 Dec 2026) =================
   How long you have spent on each lecture, shown on the right. It counts only while the lecture is open, the tab is in front,
   and you have scrolled, touched, typed or moved the mouse in the last 5 minutes. Time after 1 minute without activity is
   held back: it is kept if you carry on, and dropped if 5 minutes pass, so walking away adds about 1 minute at most.
   Saved per lecture per device (S.tm) and per day (S.st), and synced across devices the same way as XP (max per device). */
const LT_IDLE = 5 * 60000, LT_GRACE = 60000;
const LT = { id: null, man: false, idle: false, conf: 0, pend: 0, sit: 0, uns: 0, last: Date.now(), act: Date.now(), prev: null, stopAt: 0 };
const ltFmt = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${pad(m)}:${pad(x)}` : `${pad(m)}:${pad(x)}`; };
function ltCommit(force) {   // move whole confirmed seconds into the saved state
  if (!S || !LT.id) return;
  const s = Math.floor(LT.conf / 1000);
  if (s > 0) {
    LT.conf -= s * 1000; LT.sit += s; LT.uns += s;
    const tm = S.tm[LT.id] || (S.tm[LT.id] = {}); tm[DEV] = (tm[DEV] || 0) + s;
    const d = dkey(), st = S.st[d] || (S.st[d] = {}); st[DEV] = (st[DEV] || 0) + s;
    S.at = Date.now(); LS.set(pkey(), JSON.stringify(S));
  }
  if (LT.uns && (force || LT.uns >= 120) && Sync.on()) { LT.uns = 0; Sync.dirty = true; }   // the 1-minute sync loop sends it
}
function ltStart(id) {   // id: a lecture id, or 'v:' + a viva case id (Raed, 23 Dec: the same counter on the viva cases)
  const now = Date.now(), same = id === LT.prev && now - LT.stopAt < 30 * 60000;   // essentials ↔ full detail (or study ↔ test) keeps the sitting
  if (!same) { LT.sit = 0; LT.man = false; }
  Object.assign(LT, { id, conf: 0, pend: 0, idle: false, act: now, last: now });
  ltPaint();
}
const ltViva = () => !!(LT.id && LT.id.startsWith('v:'));
function ltStop() { if (!LT.id) return; ltCommit(true); Object.assign(LT, { prev: LT.id, stopAt: Date.now(), id: null, pend: 0, conf: 0 }); ltPaint(); }
function ltVals() {
  const u = (LT.conf + LT.pend) / 1000;
  return { tot: sumDev(S.tm[LT.id]) + u, sit: LT.sit + u, day: sumDev(S.st[dkey()]) + u };
}
function ltSide() {   // wide screens: top of the right-hand column
  return `<div class="lt-side lt-box"><h4 data-lt-h>Time on this lecture</h4><div class="lt-big"><i class="lt-dot" aria-hidden="true"></i><span role="timer" data-lt="tot">00:00</span></div>
<dl><div><dt>This sitting</dt><dd data-lt="sit">00:00</dd></div><div><dt>Today, all study</dt><dd data-lt="day">00:00</dd></div></dl>
<div class="lt-row"><span class="lt-st"><span data-lt="st"></span></span><button type="button" class="btn sm" data-lt-act="pause">❚❚ Pause</button></div>
${SC_ON ? '<a class="lt-sc" data-ltsc href="#atelier"><span aria-hidden="true">🏛</span><span>Its marble part</span><b data-ltscv>0%</b></a>' : ''}</div>`;
}
function ltPaint() {
  const on = !!(LT.id && S); document.body.classList.toggle('lt-on', on); document.body.classList.toggle('lt-viva', on && ltViva());
  if (!on) { const m = $('#ltMore'); if (m && !m.hidden) { m.hidden = true; $('#ltFab .lt-pill').setAttribute('aria-expanded', 'false'); } return; }
  const v = ltVals(), st = LT.man ? 'man' : LT.idle ? 'idle' : 'run';
  $$('[data-lt]').forEach(e => { const k = e.dataset.lt; e.textContent = k === 'st' ? (st === 'run' ? 'Counting' : st === 'man' ? 'Paused' : 'Paused · no activity') : ltFmt(v[k]); });
  $$('.lt-box').forEach(b => { if (b.dataset.st !== st) b.dataset.st = st; });
  $$('[data-lt-act="pause"]').forEach(b => { b.textContent = LT.man ? '▶ Resume' : '❚❚ Pause'; b.setAttribute('aria-pressed', String(LT.man)); });
  const vv = ltViva(), what = vv ? 'case' : 'lecture';
  $$('[data-lt-h]').forEach(e => { e.textContent = 'Time on this ' + what; }); $$('[data-lt-l]').forEach(e => { e.textContent = 'This ' + what; });
  $$('.lt-pill').forEach(e => e.setAttribute('aria-label', `Time on this ${what}. Tap for details`));
  if (vv) return;
  const sc = scLec(LT.id), smid = (tmeta(LT.id) || {}).module;
  $$('[data-ltscv]').forEach(e => { e.textContent = sc.done ? (sc.pol >= 1 ? 'polished' : 'gold') : Math.round(sc.p * 100) + '% carved'; });
  $$('[data-ltsc]').forEach(a => { a.setAttribute('href', '#atelier/' + smid); });
}
const ltAct = () => { LT.act = Date.now(); if (LT.pend) { LT.conf += LT.pend; LT.pend = 0; } if (LT.idle) { LT.idle = false; ltPaint(); } };
['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel', 'scroll'].forEach(ev => addEventListener(ev, ltAct, { passive: true }));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { LT.last = LT.act = Date.now(); LT.idle = false; } });
addEventListener('pagehide', () => ltCommit(true));
setInterval(() => {
  const now = Date.now(), dt = Math.min(Math.max(0, now - LT.last), 5000); LT.last = now;
  if (!LT.id) return;
  if (!LT.man && document.visibilityState === 'visible') {
    const since = now - LT.act;
    if (since >= LT_IDLE) { if (!LT.idle) { LT.idle = true; LT.pend = 0; } }
    else if (since <= LT_GRACE) { LT.conf += LT.pend + dt; LT.pend = 0; }
    else LT.pend += dt;
  }
  if (LT.conf >= 15000) ltCommit();
  ltPaint();
}, 1000);
(() => {   // narrower screens: a small pill on the right, above the report button; tap it for details
  const b = document.createElement('div'); b.id = 'ltFab'; b.className = 'lt-fab lt-box';
  b.innerHTML = `<div class="lt-more" id="ltMore" hidden><p class="lt-h" data-lt-h>Time on this lecture</p>
<dl><div><dt data-lt-l>This lecture</dt><dd data-lt="tot">00:00</dd></div><div><dt>This sitting</dt><dd data-lt="sit">00:00</dd></div><div><dt>Today, all study</dt><dd data-lt="day">00:00</dd></div></dl>
<div class="lt-row"><span class="lt-st"><i class="lt-dot" aria-hidden="true"></i><span data-lt="st"></span></span><button type="button" class="btn sm" data-lt-act="pause">❚❚ Pause</button></div>
${SC_ON ? '<a class="lt-sc" data-ltsc href="#atelier"><span aria-hidden="true">🏛</span><span>Its marble part</span><b data-ltscv>0%</b></a>' : ''}
<p class="lt-note">Counts while this page is open and you are active. Stops when you leave the page, switch apps, or after 5 minutes without scrolling or touching.</p></div>
<button type="button" class="lt-pill" aria-expanded="false" aria-controls="ltMore" aria-label="Time on this lecture. Tap for details"><i class="lt-dot" aria-hidden="true"></i><span role="timer" data-lt="tot">00:00</span></button>`;
  document.body.appendChild(b);
  const more = $('#ltMore', b), pill = $('.lt-pill', b), shut = () => { more.hidden = true; pill.setAttribute('aria-expanded', 'false'); };
  pill.addEventListener('click', () => { more.hidden = !more.hidden; pill.setAttribute('aria-expanded', String(!more.hidden)); });
  document.addEventListener('click', e => {
    const p = e.target.closest('[data-lt-act="pause"]');
    if (p) { LT.man = !LT.man; if (LT.man) ltCommit(); else { LT.act = Date.now(); LT.idle = false; } ltPaint(); return; }
    if (!more.hidden && !e.target.closest('#ltFab')) shut();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !more.hidden) shut(); });
})();
/* ================= viva / OSCE practice (Raed, 21 Dec 2026) =================
   The method (reviewed by a medical-education reviewer): one answer order for any case (the 5 S and frameworks F1–F8/ATLS);
   every case rehearsed ALOUD one examiner question at a time against a 40-second timer; the model answer stays hidden
   until the student says he has answered; the "core" (headings + top item, ≤ 50 words) comes first, detail only "if pushed";
   strict marking (Got = said unprompted and in time) and any unsafe answer fails the case; the answer-order hint fades after
   the first attempt; missed cases come back soon (spacing); mock viva = 4 cases in 20 minutes; examiner mode for a friend. */
let VD = null, VP = null, VM = null, VT = null, VREC = null;
const MR_OK = typeof MediaRecorder !== 'undefined' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
async function vivaData() {
  if (VD) return VD;
  VD = await getJSON('data/viva.json'); VD.byId = {}; VD.cases.forEach(c => { VD.byId[c.id] = c; });
  VD.fr = {}; (VD.frames.frames || []).forEach(f => { VD.fr[f.id] = f; });
  const FO = VD.frames.focus;   // the module head's 12 OSCE topics (Raed, 22 Dec): every other case is hidden, not deleted
  if (FO && (FO.topics || []).length) {
    const keep = new Set(FO.topics.flatMap(x => x.cases)), rn = new Set(FO.topics.flatMap(x => x.rapid || []));
    VD.allCases = VD.cases; VD.cases = VD.cases.filter(c => keep.has(c.id));
    VD.frames.rapid = (VD.frames.rapid || []).filter(q => rn.has(q.n)).concat(FO.topics.flatMap((x, k) => (x.rq || []).map(q => Object.assign({ f: k + 1 }, q))));
    const txt = c => c.steps.map(s => ((s.ask || '') + ' ' + (s.core || '')).replace(/<[^>]+>/g, ' '));
    VD.frames.scripts = (VD.frames.scripts || []).filter(x => VD.cases.some(c => c.steps.some((s, i) => (x.frames || []).includes(vFrame(s)) || (x.match && new RegExp(x.match, 'i').test(txt(c)[i])))));
    const all = VD.cases.map(c => c.stem + ' ' + c.steps.map(s => (s.ask || '') + ' ' + (s.core || '') + ' ' + (s.answer || '')).join(' ')).join(' ').replace(/<[^>]+>/g, ' ');
    VD.frames.scores = (VD.frames.scores || []).filter(s => { if ((FO.keep_scores || []).includes(s.id)) return true; try { return new RegExp('(^|[^A-Za-z])(' + s.match.join('|') + ')(?![a-z])').test(all); } catch (e) { return true; } });
  }
  return VD;
}
const VFRE = [['ATLS', /primary survey|atls/i], ['F1', /summar|present the case|opening|first impression|your impression/i], ['F2', /differential|what else|could it be|causes/i], ['F8', /classif|grade|grading|score|staging|criteria/i], ['F7', /complicat|go wrong|deteriorat/i], ['F5', /investigat|test|imaging|scan|x-ray|bloods|confirm/i], ['F4', /examin|look for/i], ['F3', /history|would you ask/i]];
const vFrame = s => s.frame || (VFRE.find(([, re]) => re.test(s.ask)) || ['F6'])[0];
const vFname = id => (VD && VD.fr[id] && VD.fr[id].name) || id;
const vSt = id => (S.vc || (S.vc = {}))[id];
const vCls = s => s == null ? '' : s >= 0.8 ? 'good' : s >= 0.5 ? 'mid' : 'low';
const vPct = s => Math.round((s || 0) * 100) + '%';
const vTier = c => c.tier || (c.asked || c.group === 'trauma' || c.steps.some(s => vFrame(s) === 'ATLS') ? 'A' : 'B');
function vDueText(t) { const m = Math.round((t - Date.now()) / 6e4); return m < 60 ? `in about ${Math.max(1, m)} minutes` : m < 24 * 60 ? `in about ${Math.round(m / 60)} hours` : `in ${Math.round(m / 1440)} day${m >= 2880 ? 's' : ''}`; }
function vNext(D, not) {   // due first (weakest first), then never practised (tier A first), then the oldest
  const now = Date.now(), cs = D.cases.filter(c => c.id !== not);
  const due = cs.filter(c => vSt(c.id) && vSt(c.id).due <= now).sort((a, b) => vSt(a.id).s - vSt(b.id).s);
  if (due.length) return due[0];
  const fresh = cs.filter(c => !vSt(c.id)).sort((a, b) => ((vRead(b.id) ? 1 : 0) - (vRead(a.id) ? 1 : 0)) || vTier(a).localeCompare(vTier(b)));
  if (fresh.length) return fresh[0];
  return cs.sort((a, b) => vSt(a.id).t - vSt(b.id).t)[0];
}

/* ---------- abbreviations in the viva (ticket 9, 21 Dec): tap an abbreviation to see what it stands for ---------- */
const VABX = {};
const VABR = {};
function vAbbr(root, extra, key) {
  if (!root || !VD) return;
  const k0 = key || '_';
  if (!VABX[k0]) {
    const m = Object.assign({}, VD.frames.abbr || {}, extra || {}), keys = Object.keys(m).sort((x, y) => y.length - x.length);
    if (!keys.length) return;
    const esc_ = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    VABX[k0] = { m, re: new RegExp('(^|[^\\w&/-])(' + keys.map(esc_).join('|') + ')(s?)(?![\\w-])', 'g') };
  }
  const { m, re } = VABX[k0];
  const R = VD.frames.abbr_rules || {};   // context rules (ticket committee, 22 Dec): e.g. IV after "grade" is a Roman numeral, K after "vitamin"
  const skip = (k, t, st, end, n) => (VABR[k] = VABR[k] || (R[k] || []).map(r => ({ b: r.b ? new RegExp(r.b) : null, a: r.a ? new RegExp(r.a) : null, cell: !!r.cell })))
    .some(r => (r.b || r.a || r.cell) && (!r.b || r.b.test(t.slice(Math.max(0, st - 40), st))) && (!r.a || r.a.test(t.slice(end, end + 30))) && (!r.cell || (!!n.parentElement.closest('td, th') && !t.slice(0, st).trim())));
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement && n.parentElement.closest('abbr, button, a, summary, script, style, input, textarea, .vx-nr, .vx-ref, .vx-refs, .vx-src') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
  nodes.forEach(n => {
    const t = n.nodeValue; re.lastIndex = 0; let mm, pos = 0, frag = null;
    while ((mm = re.exec(t))) {
      const st = mm.index + mm[1].length, k = mm[2]; if (!m[k] || skip(k, t, st, st + k.length + mm[3].length, n)) continue;
      frag = frag || document.createDocumentFragment();
      frag.append(t.slice(pos, st));
      const ab = document.createElement('abbr'); ab.dataset.a = m[k]; ab.textContent = k + mm[3]; frag.append(ab);
      pos = st + k.length + mm[3].length; re.lastIndex = pos;
    }
    if (frag) { frag.append(t.slice(pos)); n.replaceWith(frag); }
  });
}

/* ---------- score cards and normal ranges (Raed, 21 Dec 2026) ----------
   Any score, scale, classification or criteria named in a case becomes a button that opens its full table, with the sentence
   that opened it (for GCS the patient's E/V/M cells are highlighted). Lab values the examiner gives show the normal range.
   Data: content/viva/_ref_*.json → frames.scores / frames.labs. Reference page: #viva/ref. */
let VRX = null;
function vRefRx() {
  if (VRX || !VD) return VRX;
  const sc = [], lab = [];
  (VD.frames.scores || []).forEach(s => { try { sc.push({ s, re: new RegExp('(^|[^A-Za-z])(' + s.match.join('|') + ')(?![a-z])', 'g') }); } catch (e) { /* a bad pattern skips that card only */ } });
  const UNIT = '×\\s?10[⁹⁶¹²³]+/L|×\\s?10\\^?\\d+/L|mmol/L|µmol/L|umol/L|mg/dL|g/dL|g/L|U/L|IU/L|mg/L|ng/mL|µg/L|ug/L|ng/L|pmol/L|mIU/L|mU/L|mIU/mL|pg/mL|U/mL|kU/L|/mm³|/mm3|/µL|fL|mm/h|mm/hr|mL/min(?:/1\\.73\\s?m²)?|nmol/L|mEq/L|kPa|mmHg|mL/kg/h|mL/h|%|seconds|mL(?: every hour| per hour| an hour|/day|/24 ?h| in 24 hours)?';
  (VD.frames.labs || []).forEach(l => { try { lab.push({ l, re: new RegExp('(?:' + l.match + ')(?:\\s*\\([^)]{1,12}\\))?\\s*(?:of|is|was|were|at|:|=)?\\s*(?<val>[<>≤≥]?\\s?\\d[\\d,]*(?:\\.\\d+)?(?:\\s?[–-]\\s?\\d[\\d,]*(?:\\.\\d+)?)?(?!\\d|\\.\\d))(?<unit>\\s*(?:' + UNIT + '))?', 'g') }); } catch (e) { /* skip */ } });
  const sg = [];   // clinical signs with pictures (ticket 12, 22 Dec): their names in a case become buttons
  (VD.frames.signs || []).forEach(g => { try { sg.push({ g, re: new RegExp('(^|[^A-Za-z])(' + g.match + ')(?![a-z])', 'gi') }); } catch (e) { /* skip a bad pattern */ } });
  VRX = { sc, lab, sg, byId: Object.fromEntries((VD.frames.scores || []).map(s => [s.id, s])), sgById: Object.fromEntries((VD.frames.signs || []).map(g => [g.id, g])) };
  return VRX;
}
const VSGU = new WeakMap();
function vAnnot(root, o) {   // o.score: score names → buttons; o.lab: lab values → normal range after the value
  const R = vRefRx(); if (!R || !root) return;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement && n.parentElement.closest('button, a, .vx-nr, .vx-ref, summary, script, style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
  nodes.forEach(n => {
    const t = n.nodeValue, hits = [];
    if (o.score && (R.sg || []).length) {   // a sign becomes a button once per question (or stem, pitch, quick question), not at every mention
      const pe = n.parentElement, box = pe.closest('.vx-sq, .vx-mark, .vx-core') || pe.closest('.vx-stem, .vx-pitch, .vx-rqi, .vx-pearls, .vx-given, .vx-sgc, .vx-ak > li, tr') || pe.closest('li, p') || root, used = VSGU.get(box) || new Set(); VSGU.set(box, used);
      R.sg.forEach(({ g, re }) => { re.lastIndex = 0; let m; while ((m = re.exec(t))) { if (!m[2]) { re.lastIndex++; continue; } if (used.has(g.id)) break; used.add(g.id); const st = m.index + m[1].length; hits.push({ st, en: st + m[2].length, g }); break; } });
    }
    if (o.score) R.sc.forEach(({ s, re }) => { re.lastIndex = 0; let m; while ((m = re.exec(t))) { if (!m[2]) { re.lastIndex++; continue; } const st = m.index + m[1].length; hits.push({ st, en: st + m[2].length, s }); } });
    if (o.lab) R.lab.forEach(({ l, re }) => { re.lastIndex = 0; let m; while ((m = re.exec(t))) { const u = ((m.groups && m.groups.unit) || '').trim().replace(/\s+/g, ' '); const r = (l.ranges && (l.ranges[u] || l.ranges[u.replace(/\s/g, '')])) || l.default; if (r) hits.push({ st: m.index + m[0].length, en: m.index + m[0].length, r }); if (!m[0].length) re.lastIndex++; } });
    if (!hits.length) return;
    hits.sort((a, b) => a.st - b.st || (b.en - b.st) - (a.en - a.st));
    const frag = document.createDocumentFragment(); let pos = 0;
    hits.forEach(h => {
      if (h.st < pos) return;
      frag.append(t.slice(pos, h.st));
      if (h.g) { const b = document.createElement('button'); b.type = 'button'; b.className = 'vx-sign'; b.dataset.sign = h.g.id; b.title = 'See ' + h.g.name; b.textContent = t.slice(h.st, h.en); frag.append(b); pos = h.en; return; }
      if (h.s) { const b = document.createElement('button'); b.type = 'button'; b.className = 'vx-ref'; b.dataset.ref = h.s.id; b.title = 'Open the ' + h.s.name + ' table'; b.textContent = t.slice(h.st, h.en); frag.append(b); pos = h.en; }
      else { const sp = document.createElement('span'); sp.className = 'vx-nr'; sp.textContent = ' (normal ' + h.r + ')'; frag.append(sp); pos = h.st; }
    });
    frag.append(t.slice(pos)); n.replaceWith(frag);
  });
}
function vAnnotAll(root, test, c) {   // labs where the examiner gives data; score buttons in answers (and everywhere in study mode)
  if (!root || !vRefRx()) return;
  $$('.vx-stem, .vx-given' + (test ? '' : ', .vx-ask'), root).forEach(e => vAnnot(e, { lab: true }));
  if (test) $$('.vx-mark, .vx-given, .vx-pearls', root).forEach(e => vAnnot(e, { score: true }));
  else vAnnot(root, { score: true });
  if (c && root.dataset) root.dataset.vcase = c.id;
  vAbbr(root, c && c.abbr, c && c.abbr ? c.id : '_');
}
function vRefCtx(btn) {   // the sentence that opened the card
  const blk = btn.closest('li, p, td, .vx-given, .vx-core, .vx-ask') || btn.parentElement; if (!blk) return '';
  const txt = blk.textContent.replace(/\s+/g, ' ').trim(), term = btn.textContent;
  const parts = (txt.match(/[^.;!?]+[.;!?]*/g) || [txt]).map(x => x.trim()); const hit = parts.find(p => p.includes(term)) || txt;
  return hit.length > 260 ? hit.slice(Math.max(0, hit.indexOf(term) - 120), hit.indexOf(term) + 140) : hit;
}
function vRefCard(s, ctx, block) {
  return `<div class="vx-rc"><p class="eyebrow">Score · classification · criteria</p><h2>${esc(s.name)}</h2><p class="vx-rwhat">${esc(s.what)}</p>
${ctx ? `<p class="vx-rwhy"><b>Why this opened:</b> ${block ? esc(ctx).replace(esc(block), `<mark>${esc(block)}</mark>`) : esc(ctx)}</p>` : ''}
<div class="vx-tbl">${s.table}</div>
${(s.use || []).length ? `<p class="eyebrow" style="margin:12px 0 4px">How to use it</p><ul class="vx-ruse">${s.use.map(u => `<li>${esc(u)}</li>`).join('')}</ul>` : ''}
<p class="small muted vx-src">Source: ${esc(s.src)}</p></div>`;
}
function vGcsMark(el, txt) {   // highlight the patient's E, V and M in the GCS table
  const tb = $('table', el); if (!tb) return;
  [['E', 1], ['V', 2], ['M', 3]].forEach(([k, col]) => { const m = txt.match(new RegExp('\\b' + k + '\\s?([1-6])\\b')); if (!m) return;
    $$('tbody tr', tb).forEach(tr => { const c = tr.children; if (c[0] && c[0].textContent.trim() === m[1] && c[col]) c[col].classList.add('hl'); }); });
}
function vRefOpen(id, btn) {
  const R = vRefRx(), s = R && R.byId[id]; if (!s) return;
  const ctx = btn ? vRefCtx(btn) : '', md = modal(vRefCard(s, ctx, btn ? btn.textContent : '') + `<div class="row" style="margin-top:12px"><button class="btn pri" data-close>Got it</button><a class="btn" href="#viva/ref">All scores and normal values</a></div>`);
  const cid = btn && btn.closest('[data-vcase]') ? btn.closest('[data-vcase]').dataset.vcase : '', cs = cid && VD ? (VD.cases || []).find(x => x.id === cid) : null;
  const ex = Object.assign({}, cs && cs.abbr || {}, s.abbr || {});
  vAbbr(md.el, ex, Object.keys(ex).length ? 'ref:' + id + ':' + cid : '_');
  if (id === 'gcs' && btn) { const box = btn.closest('.vx-card, .vx-sq, .vx-mark, .vx-core') || btn.parentElement; vGcsMark(md.el, (box ? box.textContent : '') + ' ' + ctx); }
  $$('a', md.el).forEach(a => a.addEventListener('click', () => { $('#modal').hidden = true; }));
}
function vSignHTML(g, full) {
  const fig = (src, alt, cr, pg, sh) => src ? `<figure class="vx-sgf"><img src="${esc(src)}" alt="${esc(alt || g.name)}" loading="lazy" onerror="this.closest('figure').innerHTML='<p class=&quot;small muted&quot;>The picture could not load here.</p>'"><figcaption>${sh ? `<span class="vx-sgsh">${esc(sh)}</span>` : ''}<span class="small muted">${pg ? `<a href="${esc(pg)}" target="_blank" rel="noopener">${esc(cr || 'Source')}</a>` : esc(cr || '')}</span></figcaption></figure>` : '';
  return `<div class="vx-sgc">${full ? `<p class="eyebrow">Clinical sign</p><h2>${esc(g.name)}</h2>` : ''}${fig(g.img, g.alt, g.credit, g.page, g.shows)}${fig(g.img2, g.alt2, g.credit2, g.page2, g.shows2)}
<p><b>How:</b> ${esc(g.how)}</p><p><b>Positive:</b> ${esc(g.positive)}</p>${g.src ? `<p class="small muted">${esc(g.src)}</p>` : ''}</div>`;
}
function vSignOpen(id) {
  const R = vRefRx(), g = R && R.sgById[id]; if (!g) return;
  const md = modal(vSignHTML(g, true) + `<div class="row" style="margin-top:12px"><button class="btn pri" data-close>Got it</button><a class="btn" href="#viva/ref">All signs</a></div>`);
  md.el.classList.add('vx-sgm'); vAbbr(md.el); $$('a[href^="#"]', md.el).forEach(a => a.addEventListener('click', () => { $('#modal').hidden = true; }));
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.vx-sign'); if (!b) return; e.preventDefault(); e.stopPropagation(); vSignOpen(b.dataset.sign); }, true);
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.vx-ref'); if (!b) return; e.preventDefault(); e.stopPropagation(); vRefOpen(b.dataset.ref, b); }, true);

/* ---------- the quick viva sheet (Raed, 24 Dec 2026): one page for the 12 topics + procedures, tappable abbreviations, PDF download. Source: work/onepage ---------- */
const QS_PDF = 'data/SURM601-OSCE-quick-viva-sheet.pdf';
const qsBtn = c => `<a class="btn ${c}" href="${QS_PDF}?v=${encodeURIComponent(CFG.build || 'dev')}" download="SURM601 OSCE - Quick viva sheet and procedures - 12 topics.pdf">⬇ Download PDF</a>`;
async function vivaQuick() {
  await vivaData();
  const q = await fetch(`data/sheet.json?v=${encodeURIComponent(CFG.build || 'dev')}`).then(r => { if (!r.ok) throw new Error('sheet ' + r.status); return r.json(); });
  const tabs = [['qs1', 'The order'], ['qs2', 'When yes, when no'], ['qs3', '12 topics'], ['qs4', 'General procedures'], ['qs5', 'Special procedures']];
  main.innerHTML = `<div class="col vx qs-w"><p class="crumb"><a href="#viva">← Viva practice</a></p>
<div class="qs-hero"><p class="eyebrow">Last look before the OSCE</p><h1>Quick viva sheet</h1><p class="lead">What to say in every case, when to give what, and which procedure fits. Read the cases first. Tap any underlined abbreviation.</p>${qsBtn('')}</div>
<nav class="qs-nav" aria-label="Parts of the sheet">${tabs.map((t, i) => `<button type="button" data-t="${t[0]}"${i ? '' : ' class="on"'}>${t[1]}</button>`).join('')}</nav>
<div class="qs" id="qs">${q.html}</div><p style="margin-top:24px">${qsBtn('pri')}</p></div>`;
  const nav = $('.qs-nav'), tb = $('.topbar'), off = () => (tb && getComputedStyle(tb).position !== 'static' && tb.offsetHeight ? tb.offsetHeight : 0);
  nav.style.top = off() + 'px';
  nav.addEventListener('click', e => { const b = e.target.closest('button'); if (b) scrollTo({ top: $('#' + b.dataset.t).getBoundingClientRect().top + scrollY - off() - nav.offsetHeight - 4 }); });
  const mark = () => {
    if (!document.body.contains(nav)) { removeEventListener('scroll', mark); return; }
    let cur = tabs[0][0]; tabs.forEach(t => { if ($('#' + t[0]).getBoundingClientRect().top < off() + nav.offsetHeight + 60) cur = t[0]; });
    $$('button', nav).forEach(b => { const on = b.dataset.t === cur; if (on && !b.classList.contains('on')) nav.scrollTo({ left: b.offsetLeft - 40, behavior: 'smooth' }); b.classList.toggle('on', on); });
  };
  addEventListener('scroll', mark, { passive: true });
  vAbbr($('#qs'), q.abbr, 'sheet');
}

async function vivaRef() {
  const D = await vivaData(), sc = (D.frames.scores || []).slice().sort((a, b) => a.name.localeCompare(b.name)), labs = D.frames.labs || [];
  main.innerHTML = `<div class="col vx"><p class="crumb"><a href="#viva">← Viva practice</a></p>
<div class="ph"><p class="eyebrow">Reference</p><h1>Scores and normal values</h1><p class="lead">Every score, classification and set of criteria used in the viva cases, with its table, and the normal ranges of the lab values the examiner gives you. In a case, tap any underlined score to open its table.</p></div>
<input class="vx-rsearch" id="vxRs" type="search" placeholder="Find a score or a test (e.g. GCS, Alvarado, potassium)…" autocomplete="off">
<h2 class="vx-h2">Scores, classifications and criteria <small class="muted">${sc.length}</small></h2>
<div id="vxRl">${sc.map(s => `<details class="card vx-rd" data-id="${esc(s.id)}" data-q="${esc((s.name + ' ' + s.id).toLowerCase())}"><summary>${esc(s.name)}</summary>${vRefCard(s, '', '')}</details>`).join('')}</div>
${(D.frames.signs || []).length ? `<h2 class="vx-h2" id="signs">Clinical signs <small class="muted">${D.frames.signs.length}</small></h2><div>${D.frames.signs.map(g => `<details class="card vx-rd" data-q="${esc(g.name.toLowerCase())}"><summary>${esc(g.name)}</summary>${vSignHTML(g, false)}</details>`).join('')}</div>` : ''}
<h2 class="vx-h2" id="labs">Normal ranges (adults) <small class="muted">${labs.length}</small></h2>
<p class="small muted">Typical adult reference ranges; each lab's own range can differ slightly.</p>
<div class="vx-tbl"><table class="vx-labs"><thead><tr><th>Test</th><th>Normal range</th><th>Other units</th></tr></thead><tbody>${labs.map(l => { const other = Object.entries(l.ranges || {}).map(([, r]) => r).filter(r => r !== l.default); return `<tr data-q="${esc((l.name + ' ' + l.id).toLowerCase())}"><td>${esc(l.name)}</td><td>${esc(l.default)}</td><td>${esc([...new Set(other)].join(' · '))}</td></tr>`; }).join('')}</tbody></table></div>
</div>`;
  $('#vxRs').addEventListener('input', e => { const q = e.target.value.trim().toLowerCase();
    $$('#vxRl .vx-rd').forEach(d => { const ok = !q || d.dataset.q.includes(q); d.hidden = !ok; if (q && ok) d.open = true; });
    $$('.vx-labs tbody tr').forEach(r => { r.hidden = !!q && !r.dataset.q.includes(q); }); });
  sc.forEach(s => { if (s.abbr) $$('.vx-rd', main).filter(d => d.dataset.id === s.id).forEach(d => vAbbr(d, s.abbr, 'ref:' + s.id)); });
  vAbbr(main);
}

/* ---------- A-to-Z scripts (Raed, 21 Dec: the mock examiners want every letter: what you check and what you do) ---------- */
function vScripts(s) {   // scripts that fit a step: by its framework, or by words in the question and answer
  const L = (VD && VD.frames.scripts) || [], f = vFrame(s), t = ((s.ask || '') + ' ' + (s.core || '')).replace(/<[^>]+>/g, ' ');
  return L.filter(x => (x.frames || []).includes(f) || (x.match && new RegExp(x.match, 'i').test(t)));
}
const vScriptBtns = s => { const L = vScripts(s); return L.length ? `<div class="vx-azb">${L.map(x => `<button type="button" class="btn sm vx-az" data-az="${x.id}">📜 Full A to Z: ${esc(x.name.replace(/,? A to Z$/, ''))}</button>`).join('')}</div>` : ''; };
function vScriptHTML(x, open) {
  return `<div class="vx-sc2"><p class="eyebrow">A to Z script</p><h2>${esc(x.name)}</h2><p class="vx-rwhat">${esc(x.when)}</p>
${x.open ? `<p class="vx-azopen"><b>Start with:</b> ${esc(x.open)}</p>` : ''}<div class="vx-tbl vx-aztbl">${x.table}</div>
${x.say ? `<details class="vx-more"${open ? ' open' : ''}><summary>Say it like this</summary><div class="vx-say">${esc(x.say)}</div></details>` : ''}
<p class="small muted vx-src">Source: ${esc(x.src)}</p></div>`;
}
function vScriptOpen(id) {
  const x = ((VD && VD.frames.scripts) || []).find(y => y.id === id); if (!x) return;
  const md = modal(vScriptHTML(x, true) + `<div class="row" style="margin-top:12px"><button class="btn pri" data-close>Got it</button><a class="btn" href="#viva/learn#az">All A to Z scripts</a></div>`);
  $$('a', md.el).forEach(a => a.addEventListener('click', () => { $('#modal').hidden = true; }));
  vAnnot(md.el, { score: true }); vAbbr(md.el);
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.vx-az'); if (!b) return; e.preventDefault(); e.stopPropagation(); vScriptOpen(b.dataset.az); }, true);

/* ---------- one fixed order for every topic: pitch → cases → traps → quick questions (guide review, 21 Dec) ---------- */
const vPitch = (D, n) => ((D.frames.pitches || []).find(p => p.n === n) || {}).pitch || '';
const vRapid = (D, n) => (D.frames.rapid || []).filter(q => q.n === n);
function vTraps(cs) { const seen = new Set(), out = []; cs.forEach(c => c.steps.forEach(s => (s.danger || []).forEach(x => { const k = x.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).slice(0, 5).join(' '); if (!seen.has(k)) { seen.add(k); out.push({ x, c }); } }))); return out; }   // ticket 10: each trap keeps its case, so its situation shows
const vPitchBox = p => p ? `<div class="vx-pitch"><p class="eyebrow">Say this first, in any case of this topic</p><p>${esc(p)}</p></div>` : '';

/* ---------- learn first, then test (Raed, 21 Dec 2026: "study the cases first, then the simulator") ----------
   Stage 1 = the method (viva/learn), stage 2 = study sheets with every answer under its question (viva/study, viva/s/<id>),
   stage 3 = testing (viva/test: case by case with hidden answers, mock viva, sprint, drills). Reads are kept in S.vs. */
const vRead = id => (((S.vs || (S.vs = {}))[id]) || {}).n || 0;
function vMarkRead(id) { const r = (S.vs || (S.vs = {}))[id] || {}; S.vs[id] = { n: (r.n || 0) + 1, t: Date.now() }; save(); }
function vOrder(D) {   // study order: the 29 viva topics in the list's order (Prof. Hesham's case first), then the extra cases
  if (D.order) return D.order;
  const rk = c => (c.id === 'past-hesham-mvc-spleen' ? 0 : c.source ? 2 : 1);
  if (D.frames.focus) { const seen = new Set(), out = []; D.frames.focus.topics.forEach(x => x.cases.map(id => D.byId[id]).filter(Boolean).sort((a, b) => rk(a) - rk(b)).forEach(c => { if (!seen.has(c.id)) { seen.add(c.id); out.push(c); } })); D.rest = []; return (D.order = out); }
  const tops = D.frames.topics || [], seen = new Set(), out = [];
  const rank = c => (c.id === 'past-hesham-mvc-spleen' ? 0 : /^(vasc|plastic)-/.test(c.id) ? 3 : c.source ? 2 : 1);
  tops.forEach(t => {
    const cs = D.cases.filter(c => (c.topics || [])[0] === t.n).sort((a, b) => rank(a) - rank(b));
    cs.forEach(c => { seen.add(c.id); out.push(c); });
  });
  const rest = D.cases.filter(c => !seen.has(c.id)).sort((a, b) => a.system.localeCompare(b.system));
  D.order = out.concat(rest); D.rest = rest; return D.order;
}
// the case's own examiner marking sheet (22 Dec, modelled on the department's mock-viva forms): every named point is a mark,
// any "Never" item fails the station whatever the score
function vMarkSheet(c) {
  // Raed 22 Dec 17:06: two forms per case. (1) a blank form to test yourself: say the answer, reveal that question's marks, tick
  // what you said, get a score; (2) the filled form: the short answer to say for each question, nothing more.
  const n = c.steps.reduce((a, s) => a + (s.must || []).length, 0), dz = [...new Set(c.steps.flatMap(s => s.danger || []))];
  if (!n) return '';
  const fails = dz.length ? `<div class="vx-danger"><b>✗ Critical fails: any one fails the station</b><ul class="vx-x">${dz.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
  return `<details class="card vx-msheet" data-ms><summary>📝 Test yourself on the marking sheet (${n} marks)</summary>
<p class="small muted">Read each question, say your answer aloud, then open its marks and tick what you said. Each named point is a mark; vague headings earn nothing.</p>
<div class="vx-msstem"><p class="eyebrow">The case</p>${c.stem}</div>
<div class="vx-tbl"><table><thead><tr><th>Q</th><th>The examiner asks</th><th>Marks</th></tr></thead><tbody>${c.steps.map((s, k) => `<tr><td>${k + 1}</td><td>${esc(s.ask)}${s.given ? `<div class="vx-msgiv"><span class="small muted">The examiner hands you:</span>${s.given}</div>` : ''}</td><td><button type="button" class="btn sm" data-msq="${k}">Show ${(s.must || []).length} marks</button><ul class="vx-msl" data-msl="${k}" hidden>${(s.must || []).map(x => `<li><label><input type="checkbox" data-msc> ${esc(x)}</label></li>`).join('')}</ul></td></tr>`).join('')}</tbody></table></div>
${dz.length ? `<p><label><input type="checkbox" data-msf> I said or did one of the critical fails</label></p>` : ''}
<p class="vx-mss"><b data-mst>0 / ${n}</b> <span class="small muted" data-msv>Tick the points you said.</span></p>
<details class="vx-more"><summary>See the critical fails</summary>${fails}</details></details>
<details class="card vx-msheet vx-akey"><summary>✅ The filled form: what to say for each question</summary>
<div class="vx-msstem"><p class="eyebrow">The case</p>${c.stem}</div><ol class="vx-ak">${c.steps.map(s => `<li><p class="vx-akq">${esc(s.ask)}</p>${s.given ? `<div class="vx-msgiv"><span class="small muted">The examiner hands you:</span>${s.given}</div>` : ''}<div class="vx-aka">${s.core || s.answer}</div></li>`).join('')}</ol>${fails}</details>`;
}
function vMarkSheetWire(root) {   // the self-test form: reveal per question, live score
  const ms = $('[data-ms]', root); if (!ms) return;
  const n = $$('[data-msc]', ms).length;
  const upd = () => { const got = $$('[data-msc]:checked', ms).length, f = $('[data-msf]', ms) && $('[data-msf]', ms).checked;
    $('[data-mst]', ms).textContent = `${got} / ${n}`;
    $('[data-msv]', ms).textContent = f ? 'Critical fail: the station is failed whatever the score. Read the case again.' : got / n >= 0.8 ? 'Above expectations.' : got / n >= 0.5 ? 'As expected: add the missing points.' : got ? 'Below expectation: read the case again aloud.' : 'Tick the points you said.'; };
  ms.addEventListener('click', e => { const b = e.target.closest('[data-msq]'); if (!b) return; $(`[data-msl="${b.dataset.msq}"]`, ms).hidden = false; b.remove(); });
  ms.addEventListener('change', upd);
}
const vFocusRq = (D, k) => { const x = D.frames.focus.topics[k]; return (D.frames.rapid || []).filter(q => q.f ? q.f === k + 1 : !q.f && (x.rapid || []).includes(q.n)); };
const vFocusOf = (D, q) => { const F = D.frames.focus; if (!F) return null; const k = q.f ? q.f - 1 : F.topics.findIndex(x => (x.rapid || []).includes(q.n)); return k < 0 ? null : { n: k + 1, name: F.topics[k].name }; };
const vTopic = (D, c) => D.frames.focus ? (() => { const k = D.frames.focus.topics.findIndex(x => x.cases.includes(c.id)); if (k < 0) return null; const x = D.frames.focus.topics[k], live = x.cases.filter(id => D.byId[id]); return { n: k + 1, name: x.name, rq: vFocusRq(D, k), last: live[live.length - 1] === c.id, pt: (() => { const own = (x.pitch || []).filter(n => (c.topics || []).includes(n)); return (x.say ? [x.say] : []).concat((own.length ? own : x.say ? [] : x.pitch || []).map(n => vPitch(D, n))).filter(Boolean); })() }; })() : (D.frames.topics || []).find(t => t.n === (c.topics || [])[0]);
const vReadChip = id => { const n = vRead(id); return n ? `<span class="vx-sc ${n > 1 ? 'good' : 'mid'}">read${n > 1 ? ' ×' + n : ''}</span>` : '<span class="vx-sc new">not read</span>'; };
const vCaseMeta = c => `${c.kind === 'long' ? 'Long case' : 'Short case'} · ${c.steps.length} questions${c.id === 'past-hesham-mvc-spleen' ? ' · <span class="vx-asked">★ Prof. Hesham</span>' : c.source ? ' · <span class="vx-asked">real past case</span>' : ''}`;

async function vivaHome() {
  const D = await vivaData(), now = Date.now(), n = D.cases.length;
  const read = D.cases.filter(c => vRead(c.id)).length, read2 = D.cases.filter(c => vRead(c.id) > 1).length, tested = D.cases.filter(c => vSt(c.id)).length;
  const learned = vRead('_method') > 0, dO = Math.ceil((OSCE - now) / 864e5), H = D.byId['past-hesham-mvc-spleen'];
  const order = vOrder(D), nextRead = order.find(c => !vRead(c.id)) || order.find(c => vRead(c.id) < 2) || order[0];
  main.innerHTML = `<div class="col vx">
<div class="ph"><p class="eyebrow">Viva practice${dO > 0 ? ` · OSCE in ${dO} day${dO === 1 ? '' : 's'}` : ''}</p><h1>Learn first, then test yourself</h1>
<p class="lead">Three stages, in this order: learn the answer method, study the cases until you can say the answers, and only then test yourself, case by case and in a mock viva.</p></div>
<div class="vx-stages">
 <a class="vx-stage${learned ? ' done' : ' now'}" href="#viva/learn"><b>1</b><div><h3>Learn the method</h3><p>The 5 S answer order, the 9 short frameworks with examples, how examiners ask, and how to memorise the answers.</p><span class="vx-stat">${learned ? '✓ Done · open again any time' : 'Start here · about 20 minutes'}</span></div></a>
 <a class="vx-stage${learned && read2 < n ? ' now' : ''}" href="#viva/study"><b>2</b><div><h3>Study the cases</h3><p>${n} cases under the ${D.frames.focus ? D.frames.focus.topics.length + ' OSCE topics' : '29 viva topics'}. Every question with its model answer right under it, the points that earn the marks, and what fails the case.</p><span class="vx-stat">Read ${read}/${n} · twice or more ${read2}</span></div></a>
 <a class="vx-stage" href="#viva/test"><b>3</b><div><h3>Test yourself</h3><p>After you have studied a topic: case by case aloud with the answer hidden until you have spoken, then the 20-minute mock viva.</p><span class="vx-stat">Tested ${tested}/${n}</span></div></a>
</div>
${D.frames.focus ? `<div class="card vx-focus"><p class="eyebrow">🎯 ${esc(D.frames.focus.title)}</p><p>${esc(D.frames.focus.note)}</p><ol class="vx-fl">${D.frames.focus.topics.map(x => { const cs = x.cases.map(id => D.byId[id]).filter(Boolean), r = cs.filter(c => vRead(c.id)).length; return `<li><a href="#viva/s/${cs[0] ? cs[0].id : ''}">${esc(x.name)}</a> <span class="small muted">${r}/${cs.length} read</span></li>`; }).join('')}</ol><a class="btn pri sm" href="#viva/study">Study the 12 topics</a></div>` : ''}
${H ? `<div class="vx-feat2"><b>★</b><div><h3>Prof. Hesham's case</h3><p>The case from his revision session, his questions in his order: car crash, airway, pelvis, chest, shock, FAST, spleen.</p><div class="row"><a class="btn pri sm" href="#viva/s/${H.id}">Study it</a><a class="btn sm" href="#viva/c/${H.id}">Test me on it</a>${vReadChip(H.id)}</div></div></div>` : ''}
<div class="vx-feat2 vx-past"><b>📁</b><div><h3>Real cases from previous exams (${D.cases.filter(c => c.source).length})</h3><p>The cases examiners actually asked in past batches, in their order, with the answers corrected to current guidelines.</p><div class="row"><a class="btn pri sm" href="#viva/study/past">Study them</a><a class="btn sm" href="#viva/test/past">Test me on them</a></div></div></div>
<div class="grid2 vx-cards">
 <div class="card"><p class="eyebrow">Your plan to the OSCE</p>
  <ol class="vx-plan"><li><b>Once:</b> learn the method (stage 1).</li>
  <li><b>Study topic by topic</b> (stage 2): read each case once to understand it, then again aloud until you can say the core answers. Real past cases and Prof. Hesham's case are marked.</li>
  <li><b>Test a topic only after you have studied it</b> (stage 3), then mixed cases and mock vivas, with a friend as examiner if you can.</li>
  <li><b>Exam morning (15–20 min):</b> the 5 S and the danger list once. No new cases. Sleep the night before.</li></ol>
  ${nextRead ? `<a class="btn pri" href="${learned ? '#viva/s/' + nextRead.id : '#viva/learn'}">${learned ? 'Continue studying: ' + esc(nextRead.title) : 'Start: learn the method'}</a>` : ''}</div>
 <div class="card"><p class="eyebrow">Also useful while studying</p>
  <p><a href="#viva/danger">⛔ The danger list</a>: every unsafe answer that fails a case, in one page.</p>
  ${(VD.frames.scripts || []).length ? `<p><a href="#viva/learn#az">📜 The ${VD.frames.scripts.length} A to Z scripts</a>: ${D.frames.focus ? esc(VD.frames.scripts.map(x => x.name.replace(/,? A to Z$/, '').replace(/:.*$/, '')).join(', ')) + '.' : 'trauma, traumatic arrest, shock, the unwell patient, head injury, burns; examinations (abdomen, groin, breast, thyroid, scrotum, rectal, lumps, vascular, injured limb); blood gases; catheter, NG tube, chest drain; pre-op, history, investigations, complications.'}</p>` : ''}
  <p><a href="#viva/learn#fr">The 9 frameworks</a>: the answer order for each kind of question.</p>
  <p><a href="#viva/ref">📋 Scores and normal values</a>: every score table and lab normal range used in the cases.</p>
  <p class="small muted">Your reading marks and test scores are saved to your account and move with you between devices.</p></div>
</div></div>`;
}

async function vivaLearn() {
  const D = await vivaData(), F = D.frames, m = F.master || {}, H = D.byId['past-hesham-mvc-spleen'];
  const ex = H ? [0, 2, 7].map(i => H.steps[i]).filter(Boolean) : [];
  main.innerHTML = `<div class="col vx"><p class="crumb"><a href="#viva">← Viva practice</a></p>
<div class="ph"><p class="eyebrow">Stage 1 · learn the method</p><h1>${esc(m.title || 'One order for every answer')}</h1>
<p class="lead">A viva is 4 cases in 20 minutes: long general-surgery cases and short subspecialty cases. The examiner asks short questions and hands you new data as you go. The order below lets you answer any case calmly, even one you have never seen.</p></div>
<div class="vx-master big">${(m.steps || []).map((s, i) => `<span><i>${i + 1}</i>${esc(s)}</span>`).join('')}</div>
<ol class="vx-5s">${(m.detail || []).map((x, i) => `<li><b>${esc(m.steps[i])}:</b> ${esc(x)}</li>`).join('')}</ol>
<div class="card vx-rules"><p class="eyebrow">The rules of a good viva answer</p>${(F.rules || []).map(r => `<p>• ${esc(r)}</p>`).join('')}${(F.style || []).length ? `<p class="eyebrow" style="margin-top:12px">How examiners ask (from previous batches)</p>${F.style.map(r => `<p>• ${esc(r)}</p>`).join('')}` : ''}${m.bridge ? `<p class="vx-bridge"><b>If your mind goes blank, say:</b> “${esc(m.bridge)}”</p>` : ''}</div>
${(F.scripts || []).length ? `<h2 class="vx-h2" id="az">A to Z: what the examiners want</h2>
<div class="card vx-azwhy"><p><b>From this year's mock viva:</b> examiners want the whole approach from A to Z, not just the letters. For each letter say <b>what you check</b> and <b>what you do</b>. In A you say that you hold the neck in line and put on a hard collar; in B you say how you examine the chest and what you do for a tension pneumothorax; and so on to the end.</p><p>Learn these scripts by heart, then apply them to each case: say the patient's findings in each letter.</p></div>
${(F.scripts || []).map(x => `<details class="card vx-rd vx-azd"><summary>📜 ${esc(x.name)}</summary>${vScriptHTML(x, false)}</details>`).join('')}` : ''}
${ex.length ? `<h2 class="vx-h2">Worked example: the method building real answers</h2><p class="muted">From Prof. Hesham's case. ${esc(H.stem.replace(/<[^>]+>/g, ''))}</p>
${ex.map(s => { const f = VD.fr[vFrame(s)] || { name: vFrame(s), heads: [] }; return `<div class="vx-card"><p class="vx-qn">The examiner asks</p><p class="vx-ask">${esc(s.ask)}</p>
<p class="small"><b>You think:</b> this is a <b>${esc(f.name)}</b> question, so the order is:</p><div class="vx-heads sm">${f.heads.map((h, i) => `<span><i>${i + 1}</i>${esc(h)}</span>`).join('')}</div>
<div class="vx-core"><p class="eyebrow">You say (about 40 seconds)</p>${s.core || s.answer}</div></div>`; }).join('')}` : ''}
<h2 class="vx-h2" id="fr">The 9 frameworks</h2><p class="muted">Each kind of question has its own short order. Learn the headings; the facts of each case go under them.</p>
${(F.frames || []).map(f => `<div class="card vx-frame" id="fr-${f.id}"><div class="vx-fh"><span class="vx-fid">${esc(f.id)}</span><h3>${esc(f.name)}</h3></div><p class="small muted">${esc(f.when)}</p>
<div class="vx-heads">${f.heads.map((h, i) => `<span><i>${i + 1}</i>${esc(h)}</span>`).join('')}</div><p>${esc(f.tip)}</p><p class="vx-ex"><b>Say it like this:</b> ${esc(f.example)}</p></div>`).join('')}
<h2 class="vx-h2">How to memorise the answers</h2>
<div class="card"><ol class="vx-plan">${(F.study || []).map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>
<div class="row" style="margin:18px 0 8px"><button class="btn pri" id="vxLearned">${vRead('_method') ? 'Done: go to the cases' : 'I have learned the method: go to the cases'}</button><a class="btn" href="#viva">Viva practice</a></div>
</div>`;
  vAnnot(main, { score: true }); vAbbr(main);
  $('#vxLearned').onclick = () => { if (!vRead('_method')) { vMarkRead('_method'); award(5, 'Viva method learned'); } location.hash = '#viva/study'; };
  const hh = location.hash.match(/#(fr|az)$/); if (hh) { const e = $('#' + hh[1]); if (e) setTimeout(() => e.scrollIntoView(), 50); }
}

async function vivaStudy(past) {   // past: only the real cases from previous exams (student ticket 5, 21 Dec)
  const D = await vivaData(), order = vOrder(D).filter(c => !past || c.source), n = past ? order.length : D.cases.length, read = order.filter(c => vRead(c.id)).length;
  const row = c => `<a class="vx-case" href="#viva/s/${c.id}"><div><b>${esc(c.title)}</b><span class="small muted">${vCaseMeta(c)}</span></div>${vReadChip(c.id)}</a>`;
  const FO = D.frames.focus;
  const secs = FO ? `<h2 class="vx-h2">${esc(FO.title)}</h2><p class="muted small">${esc(FO.note)}</p>` + FO.topics.map((x, k) => {
      const cs = order.filter(c => x.cases.includes(c.id)); if (!cs.length) return '';
      const r = cs.filter(c => vRead(c.id)).length, traps = vTraps(cs), rq = vFocusRq(D, k), pt = (x.say ? [x.say] : []).concat((x.pitch || []).map(n => vPitch(D, n))).filter(Boolean);
      return `<div class="vx-topic"><h3><span class="vx-tn">${k + 1}</span>${esc(x.name)} <small>${r}/${cs.length} read</small></h3>${pt.map(vPitchBox).join('')}<div class="vx-list">${cs.map(row).join('')}</div>
${traps.length ? `<details class="vx-traps"><summary>⛔ Traps in this topic (${traps.length})</summary><ul class="vx-x">${traps.map(q => `<li>${esc(q.x)} <a class="small muted" href="#viva/s/${q.c.id}">(${esc(q.c.title)})</a></li>`).join('')}</ul></details>` : ''}
${rq.length ? `<details class="vx-rq"><summary>⚡ Quick questions for this topic (${rq.length})</summary>${rq.map(q => `<div class="vx-rqi"><p class="vx-rqq">${esc(q.q)}</p><p class="vx-rqa">${esc(q.a)}</p><p class="small muted">${esc(q.src)}</p></div>`).join('')}</details>` : ''}</div>`; }).join('')
    : (D.frames.sections || []).map(([k, name]) => {
    const ts = (D.frames.topics || []).filter(t => t.sec === k).map(t => { const cs = order.filter(c => (c.topics || [])[0] === t.n); if (!cs.length) return '';
      const r = cs.filter(c => vRead(c.id)).length;
      const traps = vTraps(cs), rq = vRapid(D, t.n);
      return `<div class="vx-topic"><h3><span class="vx-tn">${t.n}</span>${esc(t.name)} <small>${r}/${cs.length} read</small></h3>${vPitchBox(vPitch(D, t.n))}<div class="vx-list">${cs.map(row).join('')}</div>
${traps.length ? `<details class="vx-traps"><summary>⛔ Traps in this topic (${traps.length})</summary><ul class="vx-x">${traps.map(q => `<li>${esc(q.x)} <a class="small muted" href="#viva/s/${q.c.id}">(${esc(q.c.title)})</a></li>`).join('')}</ul></details>` : ''}
${rq.length ? `<details class="vx-rq"><summary>⚡ Quick questions for this topic (${rq.length})</summary>${rq.map(q => `<div class="vx-rqi"><p class="vx-rqq">${esc(q.q)}</p><p class="vx-rqa">${esc(q.a)}</p><p class="small muted">${esc(q.src)}</p></div>`).join('')}</details>` : ''}</div>`; }).join('');
    return `<h2 class="vx-h2">${k}. ${esc(name)}</h2>${ts}`; }).join('');
  const rest = D.rest || [];
  main.innerHTML = `<div class="col vx"><p class="crumb"><a href="#viva">← Viva practice</a></p>
<div class="ph"><p class="eyebrow">Stage 2 · study the cases</p><h1>${past ? 'Real cases from previous exams' : 'Study the cases'}</h1>
<p class="lead">Read each case twice: once to understand why each answer follows, then aloud, saying each answer in its order. When you can say the core answers before your eyes reach them, test that topic.</p></div>
<div class="chips vx-filter" style="margin:6px 0 10px"><a class="btn sm${past ? '' : ' pri'}" href="#viva/study">All ${D.cases.length} cases</a><a class="btn sm${past ? ' pri' : ''}" href="#viva/study/past">📁 Only the ${D.cases.filter(c => c.source).length} real past-exam cases</a></div>
<p class="small"><a href="#viva/ref">📋 Scores and normal values</a>: every score table and normal range in one page.</p>
<div class="vx-prog">${bar(n ? read / n : 0, 'good')}<span class="small muted">${read} of ${n} cases read</span></div>
${vRead('_method') ? '' : D.frames.focus ? `<p class="small muted">Every case below already answers in the examiner's order, so you can start with the cases. <a href="#viva/learn">The answer method</a> (about 20 minutes) is optional.</p>` : `<p class="vx-bridge"><b>Not done yet:</b> <a href="#viva/learn">learn the method first</a> (about 20 minutes); every case below uses it.</p>`}
${secs}
${rest.length && !past ? `<h2 class="vx-h2">More cases (beyond the 29 topics)</h2><p class="muted small">Vascular, plastics, upper GI cancers and others: useful if you have time after the 29 topics.</p><div class="vx-list">${rest.map(row).join('')}</div>` : ''}
</div>`;
  $$('.vx-rq, .vx-traps, .vx-pitch', main).forEach(e => { vAnnot(e, { score: true }); vAbbr(e); });
}

async function vivaSheet(id) {
  const D = await vivaData(), c = D.byId[id], order = vOrder(D);
  if (!c) { main.innerHTML = `<div class="col"><p class="crumb"><a href="#viva/study">← Study the cases</a></p><h1>Case not found</h1></div>`; return; }
  ltStart('v:' + id); cleanup.push(ltStop);
  const i = order.indexOf(c), prev = order[i - 1], next = order[i + 1], t = vTopic(D, c), n = vRead(id);
  main.innerHTML = `<div class="col vx vx-sheet"><p class="crumb"><a href="#viva/study">← Study the cases</a>${t ? ` · ${t.n}. ${esc(t.name)}` : ''}</p>
<p class="eyebrow">${esc(c.system)} · ${c.kind === 'long' ? 'Long case' : 'Short case'}${c.source ? ' · <span class="vx-asked">real past case</span>' : ''}</p><h1>${esc(c.title)}</h1>
${c.source ? `<p class="small muted" style="margin:-4px 0 10px">From a previous exam: ${esc(c.source.replace(/^past batch:\s*/i, ''))}</p>` : ''}
<p class="small"><a href="#viva/ref">📋 Scores and normal values</a> · tap any underlined score to open its table</p>
<p class="vx-howto">${n ? `You have read this case ${n === 1 ? 'once' : n + ' times'}. Read it again aloud, saying each core answer in its order.` : 'First read: understand why each answer follows from what the examiner gives you. Then read it again aloud.'}</p>
${t ? (t.pt || [vPitch(D, t.n)]).map(vPitchBox).join('') : ''}
<div class="vx-stem"><span class="who" aria-hidden="true">Dr</span><div>${c.stem}</div></div>
${(c.frames || []).length ? `<p class="small muted">This case trains: ${c.frames.map(f => esc(vFname(f))).join(' · ')}</p>` : ''}
${c.steps.map((s, k) => { const f = VD.fr[vFrame(s)] || { name: vFrame(s), heads: [] }; return `<div class="vx-card vx-sq">
<p class="vx-qn">Question ${k + 1} of ${c.steps.length} · ${esc(f.name)}</p><p class="vx-ask">${esc(s.ask)}</p>
${s.given ? `<div class="vx-given">${s.given}</div>` : ''}
${f.heads.length ? `<div class="vx-heads sm">${f.heads.map((h, j) => `<span><i>${j + 1}</i>${esc(h)}</span>`).join('')}</div>` : ''}
<div class="vx-core"><p class="eyebrow">${vFrame(s) === 'ATLS' ? 'Your skeleton · then say the full A to Z with this patient\'s findings' : 'Say this · about 40 seconds'}</p>${s.core || s.answer}</div>
${s.core && s.answer ? `<details class="vx-more" open><summary>If the examiner pushes: the fuller answer</summary><div>${s.answer}</div></details>` : ''}
${vScriptBtns(s)}
${(s.must || []).length ? `<div class="vx-marks"><p class="eyebrow">The marks are for</p><ul>${s.must.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
${(s.danger || []).length ? `<div class="vx-danger"><b>✗ Unsafe: saying or doing any of these fails the case</b><ul class="vx-x">${s.danger.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
</div>`; }).join('')}
${(c.pearls || []).length ? `<div class="card vx-pearls"><p class="eyebrow">Examiner favourites</p><ul>${c.pearls.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>` : ''}
${vMarkSheet(c)}
${t && t.rq && t.rq.length ? `<details class="card vx-rq vx-trq"${t.last ? ' open' : ''}><summary>⚡ Also asked on ${esc(t.name)} (${t.rq.length}): say the answer, then open it</summary>${t.rq.map(q => `<details class="vx-rqi"><summary class="vx-rqq">${esc(q.q)}</summary><p class="vx-rqa">${esc(q.a)}</p><p class="small muted">${esc(q.src)}</p></details>`).join('')}</details>` : ''}
${(c.lectures || []).filter(l => tmeta(l)).length ? `<p class="small vx-more-l">Want more than the exam needs? The lecture${c.lectures.filter(l => tmeta(l)).length > 1 ? 's' : ''}: ${c.lectures.filter(l => tmeta(l)).map(l => `<a href="#t-${l}">${esc(tmeta(l).title)}</a>`).join(' · ')}</p>` : ''}
${(c.refs || []).length ? `<details class="vx-refs"><summary>References</summary><ul>${c.refs.map(r => `<li>${esc(r)}</li>`).join('')}</ul></details>` : ''}
<div class="vx-sheetbar"><button class="btn pri" id="vxRd">✓ I read it${n ? ' again' : ''}${next ? ': next case' : ''}</button><a class="btn" href="#viva/c/${c.id}">Test me on this case</a>${prev ? `<a class="btn" href="#viva/s/${prev.id}">← Previous</a>` : ''}</div>
</div>`;
  vAnnotAll($('.vx-sheet'), false, c);
  vMarkSheetWire($('.vx-sheet'));
  $('#vxRd').onclick = () => { const first = !vRead(id); vMarkRead(id); if (first) award(2, 'Viva case studied'); toast(`Read ${vRead(id) === 1 ? 'once' : vRead(id) + ' times'}`); location.hash = next ? '#viva/s/' + next.id : '#viva/study'; };
}

async function vivaTest() {
  const D = await vivaData(), now = Date.now();
  const done = D.cases.filter(c => vSt(c.id)).length, due = D.cases.filter(c => vSt(c.id) && vSt(c.id).due <= now);
  const fr = {}; D.cases.forEach(c => { const v = vSt(c.id); if (v && v.f) for (const [k, [a, mx]] of Object.entries(v.f)) { fr[k] = fr[k] || [0, 0]; fr[k][0] += a; fr[k][1] += mx; } });
  const nx = vNext(D), studied = D.cases.filter(c => vRead(c.id)).length;
  const filt = LS.get('surm601:vf') || (studied ? 'studied' : 'all');
  main.innerHTML = `<div class="col vx"><p class="crumb"><a href="#viva">← Viva practice</a></p>
<div class="ph"><p class="eyebrow">Stage 3 · test yourself</p><h1>Say it aloud, then check</h1>
<p class="lead">Test the topics you have studied. Each question: answer <b>out loud</b> in about 40 seconds, then open the model answer and mark yourself the way an examiner would. Weak cases come back for review.</p></div>
${studied ? '' : `<p class="vx-bridge"><b>You have not studied any case yet.</b> <a href="#viva/study">Study first</a>, then come back here.</p>`}
<div class="vx-steps">
 <a class="vx-step" href="#viva/c/${nx.id}"><b>1</b><div><h3>Case by case</h3><p>Next: ${esc(nx.title)}</p></div></a>
 <a class="vx-step" href="#viva/mock"><b>2</b><div><h3>Mock viva</h3><p>4 cases in 20 minutes, like the exam</p></div></a>
 <a class="vx-step" href="#viva/sprint"><b>3</b><div><h3>Skeleton sprint</h3><p>15 seconds per question: the headings only</p></div></a>
 ${(D.frames.rapid || []).length ? `<a class="vx-step" href="#viva/rapid"><b>4</b><div><h3>Quick-fire questions</h3><p>${D.frames.rapid.length} short questions; say the answer, then check</p></div></a>` : ''}
</div>
<div class="vx-tools"><a class="btn" href="#viva/danger">⛔ Danger list</a><a class="btn" href="#viva/ref">📋 Scores and normal values</a>${due.length ? `<a class="btn pri" href="#viva/c/${nx.id}">↺ ${due.length} case${due.length > 1 ? 's' : ''} due again</a>` : ''}</div>
<div class="grid2 vx-cards">
 <div class="card vx-drill" id="vxDrill"></div>
 <div class="card"><p class="eyebrow">How you answer, by part</p>${Object.keys(fr).length ? Object.keys(VD.fr).filter(k => fr[k]).map(k => { const p = fr[k][1] ? fr[k][0] / fr[k][1] : 0; return `<div class="vx-wrow"><span>${esc(vFname(k))}</span>${bar(p, vCls(p))}<b>${vPct(p)}</b></div>`; }).join('') : '<p class="small muted">After your first tested cases, this shows which part of your answers is weakest.</p>'}
 <p class="small muted" style="margin-top:8px">${done} of ${D.cases.length} cases tested.</p></div>
</div>
<div class="chips vx-filter" id="vxF">${[['studied', 'Studied, not tested'], ['all', 'All cases'], ...(D.frames.focus ? [] : [['A', 'The 29 topics']]), ['past', 'Real past cases'], ['long', 'Long cases'], ['short', 'Short cases'], ['todo', 'Not tested']].map(([k, l]) => `<label><input type="radio" name="vf" value="${k}" ${filt === k ? 'checked' : ''}>${l}</label>`).join('')}</div>
<div id="vxList">${vivaList(D, filt)}</div>
<p class="small muted" style="margin-top:18px">Practising with a friend? Open a case and switch on <b>Examiner mode</b>: your friend sees the model answer and ticks the points while you speak.</p>
</div>`;
  $('#vxF').addEventListener('change', e => { LS.set('surm601:vf', e.target.value); $('#vxList').innerHTML = vivaList(D, e.target.value); });
  vivaDrill(D);
}

function vivaList(D, f) {
  const keep = c => { const v = vSt(c.id); return f === 'all' || (f === 'A' && vTier(c) === 'A') || (f === 'long' && c.kind === 'long') || (f === 'short' && c.kind === 'short') || (f === 'asked' && c.asked) || (f === 'past' && c.source) || (f === 'studied' && vRead(c.id) && !v) || (f === 'todo' && !v); };
  const g = {}; D.cases.filter(keep).forEach(c => (g[c.system] = g[c.system] || []).push(c));
  const ks = Object.keys(g); if (!ks.length) return '<p class="muted">No cases here.</p>';
  return ks.map(k => `<h3 class="vx-g">${esc(k)} <small>${g[k].length}</small></h3><div class="vx-list">${g[k].map(c => { const v = vSt(c.id);
    return `<a class="vx-case" href="#viva/c/${c.id}"><div><b>${esc(c.title)}</b><span class="small muted">${c.kind === 'long' ? 'Long case' : 'Short case'} · ${c.steps.length} questions${vRead(c.id) ? ' · studied' : ' · not studied yet'}${c.source ? ' · <span class="vx-asked">real past case</span>' : c.asked ? ` · <span class="vx-asked">topic asked before${c.asked > 1 ? ' ×' + c.asked : ''}</span>` : ''}</span></div>${v ? `<span class="vx-sc ${v.u ? 'low' : vCls(v.s)}">${v.u ? 'unsafe' : vPct(v.s)}</span>` : '<span class="vx-sc new">new</span>'}</a>`; }).join('')}</div>`).join('');
}

function vivaDrill(D, prev) {
  const box = $('#vxDrill'); if (!box) return;
  const fs = (D.frames.frames || []).filter(f => f.heads.length >= 3 && f.id !== prev), f = fs[Math.floor(Math.random() * fs.length)];
  const order = shuffle(f.heads.map((h, i) => ({ h, i }))); let k = 0, err = 0;
  box.innerHTML = `<p class="eyebrow">Drill · tap in order, saying each word aloud</p><h3>${esc(f.name)}</h3><p class="small muted">${esc(f.when)}</p><div class="vx-tiles">${order.map(o => `<button class="btn" data-i="${o.i}">${esc(o.h)}</button>`).join('')}</div><p class="small" id="vxDm"></p>`;
  const h = e => {
    const b = e.target.closest('[data-i]'); if (!b || b.disabled) return;
    if (+b.dataset.i === k) {
      b.disabled = true; b.classList.add('ok'); b.insertAdjacentHTML('afterbegin', `<i>${k + 1}</i>`); k++;
      if (k === f.heads.length) { box.removeEventListener('click', h); $('#vxDm').innerHTML = `${err ? err + ' slip' + (err > 1 ? 's' : '') + '.' : 'Perfect.'} Now give a full answer out loud in this order for any case you know. <button class="btn sm" id="vxAgain">Next drill</button>`; $('#vxAgain').onclick = () => vivaDrill(D, f.id); if (!err) award(1, 'Answer order'); }
    } else { err++; b.classList.add('no'); setTimeout(() => b.classList.remove('no'), 450); }
  };
  box.addEventListener('click', h);
}

/* ---------- one case, one question at a time ---------- */
async function vivaCase(id) {
  const D = await vivaData(), c = D.byId[id];
  if (!c) { main.innerHTML = `<div class="col"><p class="crumb"><a href="#viva">← Viva practice</a></p><h1>Case not found</h1></div>`; return; }
  ltStart('v:' + id); cleanup.push(ltStop);
  const ex = LS.get('surm601:vxExam') === '1';
  vStart(c, { exam: ex, hint: !vSt(id) });
  vivaDraw();
}
function vStart(c, o) {
  VP = { c, i: 0, marks: c.steps.map(s => (s.must || []).map(() => null)), danger: c.steps.map(() => false), exam: !!o.exam, mock: !!o.mock, hint: !!o.hint, shown: !!o.exam && !o.mock, said: false };
  RUN = { kind: 'viva' };
}
const vStepScore = k => { const m = VP.marks[k]; return m.length ? m.reduce((a, x) => a + (x || 0), 0) / (2 * m.length) : 0; };
function vivaDraw() {
  const P = VP, c = P.c, s = c.steps[P.i], last = P.i === c.steps.length - 1;
  vStopTimer(); vDropRec();
  const fr = VD.fr[vFrame(s)];
  main.innerHTML = `<div class="col vx vx-run">
${P.mock ? vMockBar() : `<p class="crumb"><a href="#viva/test">← Test yourself</a> · <a href="#viva/s/${c.id}">study this case</a></p>`}
<div class="vx-head"><div><p class="eyebrow">${esc(c.system)} · ${c.kind === 'long' ? 'Long case' : 'Short case'}${c.source ? ' · <span class="vx-asked">real past case</span>' : c.asked ? ' · <span class="vx-asked">topic asked before</span>' : ''}</p><h1>${esc(c.title)}</h1>${c.source ? `<p class="small muted" style="margin:-4px 0 10px">From a previous exam: ${esc(c.source.replace(/^past batch:\s*/i, ''))}</p>` : ''}</div>
${P.mock ? '' : `<label class="vx-mode"><input type="checkbox" id="vxExam" ${P.exam ? 'checked' : ''}> Examiner mode</label>`}</div>
${bar(P.i / c.steps.length)}
<div class="vx-stem"><span class="who" aria-hidden="true">Dr</span><div>${c.stem}</div></div>
${P.i ? `<div class="vx-prev">${c.steps.slice(0, P.i).map((x, k) => `<div class="vx-done"><span class="vx-q">Q${k + 1}</span><span>${esc(x.ask)}</span>${P.mock ? '' : `<span class="vx-sc ${P.danger[k] ? 'low' : vCls(vStepScore(k))}">${P.danger[k] ? 'unsafe' : vPct(vStepScore(k))}</span>`}</div>`).join('')}</div>` : ''}
<div class="vx-card" id="vxStep">
 <p class="vx-qn">Question ${P.i + 1} of ${c.steps.length}</p>
 <p class="vx-ask">${esc(s.ask)}</p>
 ${s.given ? `<div class="vx-given">${s.given}</div>` : ''}
 ${P.exam && !P.mock ? `<p class="vx-exnote">Examiner: read the question aloud. Interrupt at about 30 s if the answer wanders, and ask “Why?” once. Tick “Got” only if it was said without help.</p>` : ''}
 ${fr ? `<div class="vx-hint ${P.hint ? '' : 'off'}"><button class="linkbtn" id="vxHint">${P.hint ? 'Hide' : 'Show'} the answer order</button><div class="vx-heads sm">${P.hint ? fr.heads.map((h, i) => `<span><i>${i + 1}</i>${esc(h)}</span>`).join('') : ''}</div></div>` : ''}
 ${P.shown ? vReveal(s, P.i) : vControls(c)}
</div>
<div class="row vx-nav"><button class="btn ghost" id="vxEnd">${P.mock ? 'Stop the mock' : 'End case'}</button><button class="btn pri" id="vxNext" ${P.shown || P.mock ? '' : 'disabled'}>${last ? (P.mock ? 'Mark this case →' : 'Finish the case') : 'Next question →'}</button></div>
</div>`;
  vBind(); vAnnotAll(main, true, c);
}
function vControls(c) {
  const T = VP.mock ? 0 : 40;
  return `<div class="vx-ctrl">${T ? `<div class="vx-timer" id="vxT"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.9" class="tr"/><circle cx="18" cy="18" r="15.9" class="tf" id="vxTf" pathLength="100" stroke-dasharray="100 100"/></svg><b id="vxTs">${T}</b></div>` : ''}
<div class="vx-cb"><p class="small">${VP.mock ? 'Answer out loud, then go on. You mark all the answers at the end of the case.' : 'Answer <b>out loud</b> in order: core first, about 40 seconds. Then open the model answer.'}</p>
<div class="row">${MR_OK ? '<button class="btn sm" id="vxRec">🎙 Record</button>' : ''}${VP.mock ? '' : '<button class="btn sm pri" id="vxShow">I said my answer · show me</button>'}</div><div id="vxAud"></div></div></div>`;
}
function vReveal(s, k) {
  const m = VP.marks[k], who = VP.exam ? 'the candidate' : 'you';
  return `<div class="vx-mark" data-k="${k}">
<div class="vx-core"><p class="eyebrow">${vFrame(s) === 'ATLS' ? 'Skeleton · the full answer is the A to Z with his findings' : 'Core answer · say this in about 40 s'}</p>${s.core || s.answer}</div>
${s.core && s.answer ? `<details class="vx-more"><summary>If the examiner pushes: the fuller answer</summary><div>${s.answer}</div></details>` : ''}
${vScriptBtns(s)}
<div class="vx-must"><p class="eyebrow">Marking points: what did ${who} say?</p>${(s.must || []).map((x, j) => `<div class="vx-mi" data-j="${j}"><span>${esc(x)}</span><div class="vx-mb">${[[2, '✓ Got'], [1, '½ Partly'], [0, '✗ Missed']].map(([v, l]) => `<button class="btn sm${m[j] === v ? ' on v' + v : ''}" data-v="${v}">${l}</button>`).join('')}</div></div>`).join('')}
<p class="small muted">“Got” only if it was said without help and in time.</p></div>
${(s.danger || []).length ? `<div class="vx-danger"><label><input type="checkbox" class="vx-dg" ${VP.danger[k] ? 'checked' : ''}> ${VP.exam ? 'The candidate' : 'I'} said or did one of these (an unsafe answer fails the case):</label><ul>${s.danger.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}</div>`;
}
function vBind() {
  const P = VP;
  const ex = $('#vxExam'); if (ex) ex.onchange = () => { LS.set('surm601:vxExam', ex.checked ? '1' : '0'); P.exam = ex.checked; if (ex.checked) P.shown = true; vivaDraw(); };
  const hb = $('#vxHint'); if (hb) hb.onclick = () => { P.hint = !P.hint; vivaDraw(); };
  const sh = $('#vxShow'); if (sh) sh.onclick = () => { P.shown = true; vivaDraw(); };
  if (!P.shown && !P.mock) vStartTimer(40);
  const rec = $('#vxRec'); if (rec) rec.onclick = () => vRecord(rec);
  vBindMarks($('#vxStep'));
  $('#vxNext').onclick = () => {
    if (P.i + 1 < P.c.steps.length) { P.i++; P.shown = P.exam && !P.mock; vivaDraw(); const el = $('#vxStep'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 90); }
    else if (P.mock) vMockReview(); else vivaFinish(P.c.steps.length);
  };
  $('#vxEnd').onclick = () => { if (P.mock) vMockEnd(true); else vivaFinish(P.i + (P.shown ? 1 : 0)); };
}
function vBindMarks(root) {
  if (!root) return;
  root.addEventListener('click', e => {
    const b = e.target.closest('.vx-mb .btn'); if (!b) return;
    const k = +b.closest('.vx-mark').dataset.k, j = +b.closest('.vx-mi').dataset.j;
    VP.marks[k][j] = +b.dataset.v; $$('.btn', b.parentNode).forEach(x => { x.className = 'btn sm' + (x === b ? ' on v' + x.dataset.v : ''); });
  });
  root.addEventListener('change', e => { const d = e.target.closest('.vx-dg'); if (d) VP.danger[+d.closest('.vx-mark').dataset.k] = d.checked; });
}
function vStopTimer() { if (VT) { clearInterval(VT); VT = null; } }
function vStartTimer(sec) {
  const t0 = Date.now(), f = $('#vxTf'), s = $('#vxTs'), box = $('#vxT'); if (!f) return;
  VT = setInterval(() => {
    const left = Math.max(0, sec - (Date.now() - t0) / 1000); s.textContent = Math.ceil(left); f.setAttribute('stroke-dasharray', `${(left / sec) * 100} 100`);
    if (!left) { vStopTimer(); box.classList.add('up'); s.textContent = '0'; const b = $('#vxShow'); if (b) b.classList.add('pulse'); }
  }, 250);
  cleanup.push(vStopTimer);
}
function vDropRec() { if (VREC) { VREC._drop = true; try { VREC.stop(); } catch (e) { } VREC = null; } }
async function vRecord(btn) {
  if (VREC) { VREC.stop(); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), chunks = [], mr = new MediaRecorder(stream);
    mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = () => {
      stream.getTracks().forEach(t => t.stop()); if (VREC === mr) VREC = null; if (mr._drop) return;
      const url = URL.createObjectURL(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })), a = $('#vxAud');
      if (a) a.innerHTML = `<audio controls src="${url}"></audio><p class="small muted">Listen once: was it in order, and did you sound sure? (The recording stays on this device only.)</p>`;
      if (btn.isConnected) { btn.textContent = '🎙 Record again'; btn.classList.remove('rec'); }
    };
    mr.start(); VREC = mr; btn.textContent = '■ Stop'; btn.classList.add('rec');
    cleanup.push(vDropRec);
  } catch (e) { toast('No microphone access. You can still answer out loud.'); }
}
function vCaseScore(n) { let t = 0; for (let k = 0; k < n; k++) t += vStepScore(k); return n ? t / n : 0; }
function vSave(c, n, sc, unsafe) {
  const prev = vSt(c.id), now = Date.now(), f = {};
  c.steps.slice(0, n).forEach((s, k) => { const fr = vFrame(s), m = VP.marks[k]; f[fr] = f[fr] || [0, 0]; f[fr][0] += m.reduce((a, x) => a + (x || 0), 0); f[fr][1] += 2 * m.length; });
  const good = sc >= 0.8 && !unsafe, k = good ? ((prev && prev.k) || 0) + 1 : 0;
  const gap = unsafe || sc < 0.5 ? 20 * 6e4 : !good ? 6 * 36e5 : [24, 72, 168][Math.min(k - 1, 2)] * 36e5;
  const firstToday = !prev || dkey(new Date(prev.t)) !== dkey();
  S.vc[c.id] = { s: Math.round(sc * 100) / 100, n: ((prev && prev.n) || 0) + 1, t: now, due: now + gap, k, f, u: unsafe ? 1 : 0 };
  if (firstToday) award(5 + Math.round(10 * sc), 'Viva case rehearsed'); else { save(); paintChrome(); }
  return S.vc[c.id];
}
function vStepsHTML(c, n) {
  return c.steps.slice(0, n).map((s, k) => `<div class="vx-done"><span class="vx-q">Q${k + 1}</span><span>${esc(s.ask)}<small class="muted"> · ${esc(vFname(vFrame(s)))}</small></span><span class="vx-sc ${VP.danger[k] ? 'low' : vCls(vStepScore(k))}">${VP.danger[k] ? 'unsafe' : vPct(vStepScore(k))}</span></div>`).join('');
}
function vivaFinish(n) {
  vStopTimer(); vDropRec(); const P = VP, c = P.c;
  if (!n) { RUN = null; location.hash = '#viva/test'; return; }
  const unsafe = P.danger.slice(0, n).some(Boolean), raw = vCaseScore(n), sc = unsafe ? Math.min(raw, 0.4) : raw, st = vSave(c, n, sc, unsafe);
  if (sc >= 0.8 && !unsafe) confetti(90);
  const nx = vNext(VD, c.id); RUN = null;
  main.innerHTML = `<div class="col vx"><p class="crumb"><a href="#viva/test">← Test yourself</a></p><p class="eyebrow">${esc(c.title)}</p>
<h1>${unsafe ? 'Unsafe answer: case failed' : sc >= 0.8 ? 'A confident pass' : sc >= 0.5 ? 'Borderline: one more go' : 'Not yet: it comes back soon'}</h1>
<div class="vx-big ${unsafe ? 'low' : vCls(sc)}">${vPct(sc)}</div>
<p class="muted">${unsafe ? 'One unsafe answer fails a viva case even when the rest is good. Read the danger points again. ' : ''}This case comes back ${vDueText(st.due)}.</p>
<div class="vx-sum">${vStepsHTML(c, n)}</div>
${(c.pearls || []).length ? `<div class="card vx-pearls"><p class="eyebrow">Examiner favourites</p><ul>${c.pearls.map(p => `<li>${p}</li>`).join('')}</ul></div>` : ''}
<div class="row" style="margin-top:16px"><a class="btn pri" href="#viva/c/${nx.id}">Next: ${esc(nx.title)}</a><button class="btn" id="vxRe">Repeat this case</button><a class="btn" href="#viva/s/${c.id}">Study it again</a><a class="btn" href="#viva/test">All cases</a></div></div>`;
  $('#vxRe').onclick = () => { vStart(c, { exam: P.exam, hint: false }); vivaDraw(); window.scrollTo(0, 0); };
  window.scrollTo(0, 0);
}

/* ---------- mock viva: 4 cases, 20 minutes ---------- */
async function vivaMock() {
  const D = await vivaData();
  main.innerHTML = `<div class="col vx"><p class="crumb"><a href="#viva/test">← Test yourself</a></p>
<div class="ph"><p class="eyebrow">Mock viva</p><h1>4 cases · 20 minutes</h1><p class="lead">Two general-surgery long cases and two subspecialty short cases, like the real exam. One clock for everything: about 5 minutes a case. Answer each question out loud and move on; you mark all your answers at the end of each case.</p></div>
<form class="setup" id="vxMf"><fieldset><legend>Who marks?</legend><div class="chips"><label><input type="radio" name="who" value="self" checked>I mark myself after each case</label><label><input type="radio" name="who" value="friend">A friend is the examiner (sees the answers and ticks as I speak)</label></div></fieldset>
<fieldset><legend>Cases</legend><div class="chips"><label><input type="radio" name="pick" value="weak" checked>My weakest and unpractised first</label><label><input type="radio" name="pick" value="any">Completely random</label><label><input type="radio" name="pick" value="asked">Asked-before topics and real past cases only</label></div></fieldset>
<div class="row"><button class="btn pri" type="submit">Start the clock</button><span class="err" id="vxMe"></span></div></form></div>`;
  $('#vxMf').addEventListener('submit', e => {
    e.preventDefault(); const who = $('input[name=who]:checked').value, pick = $('input[name=pick]:checked').value;
    const pool = k => { let cs = D.cases.filter(c => c.kind === k && (pick !== 'asked' || c.asked)); shuffle(cs); if (pick === 'weak') cs.sort((a, b) => (vSt(a.id) ? vSt(a.id).s + 0.01 : -1) - (vSt(b.id) ? vSt(b.id).s + 0.01 : -1)); const out = []; for (const c of cs) if (out.length < 2 && !out.some(x => x.system === c.system)) out.push(c); for (const c of cs) if (out.length < 2 && !out.includes(c)) out.push(c); return out; };
    const cases = shuffle(pool('long').concat(pool('short')));
    if (cases.length < 2) { $('#vxMe').textContent = 'Not enough cases for this choice yet.'; return; }
    VM = { cases, k: 0, t0: Date.now(), dur: 20 * 6e4, res: [], friend: who === 'friend' };
    VM.iv = setInterval(vMockTick, 1000); cleanup.push(() => clearInterval(VM && VM.iv));
    vMockCase();
  });
}
function vMockCase() { const c = VM.cases[VM.k]; vStart(c, { mock: !VM.friend, exam: VM.friend, hint: false }); if (VM.friend) { VP.mockFriend = true; } VP.mock = true; VP.shown = VM.friend; vivaDraw(); window.scrollTo(0, 0); }
function vMockBar() { return `<div class="vx-mbar"><span>Mock viva · case ${VM.k + 1} of ${VM.cases.length}</span><b id="vxMt">${vClock()}</b></div>`; }
function vClock() { const l = Math.max(0, VM.dur - (Date.now() - VM.t0)), m = Math.floor(l / 6e4), s = Math.floor(l % 6e4 / 1000); return `${m}:${pad(s)}`; }
function vMockTick() {
  if (!VM) return; const el = $('#vxMt'); if (el) { el.textContent = vClock(); el.classList.toggle('low', VM.dur - (Date.now() - VM.t0) < 3 * 6e4); }
  if (Date.now() - VM.t0 >= VM.dur && !VM.over) { VM.over = true; toast('⏱ Time is up. Mark what you answered.'); if (VP && VP.mock && !VM.reviewing) vMockReview(); }
}
function vMockReview() {
  vStopTimer(); vDropRec(); const P = VP, c = P.c, n = VM.over ? Math.min(c.steps.length, P.i + 1) : c.steps.length; VM.reviewing = true;
  main.innerHTML = `<div class="col vx vx-run">${vMockBar()}<p class="eyebrow">${esc(c.system)} · ${c.kind === 'long' ? 'Long case' : 'Short case'}</p><h1>Mark case ${VM.k + 1}: ${esc(c.title)}</h1>
<p class="muted">Be strict: “Got” only if you said it without help.</p><div id="vxRev">${c.steps.slice(0, n).map((s, k) => `<div class="vx-card"><p class="vx-qn">Question ${k + 1}</p><p class="vx-ask">${esc(s.ask)}</p>${s.given ? `<div class="vx-given">${s.given}</div>` : ''}${vReveal(s, k)}</div>`).join('')}</div>
<div class="row vx-nav"><button class="btn pri" id="vxMn">${VM.k + 1 < VM.cases.length && !VM.over ? 'Save and start the next case →' : 'See the result'}</button></div></div>`;
  vBindMarks($('#vxRev')); vAnnotAll($('#vxRev'), true);
  $('#vxMn').onclick = () => {
    const unsafe = P.danger.slice(0, n).some(Boolean), raw = vCaseScore(n), sc = unsafe ? Math.min(raw, 0.4) : raw;
    vSave(c, n, sc, unsafe); VM.res.push({ c, sc, unsafe, n }); VM.reviewing = false;
    if (VM.k + 1 < VM.cases.length && !VM.over) { VM.k++; vMockCase(); } else vMockEnd();
  };
  window.scrollTo(0, 0);
}
function vMockEnd(stopped) {
  if (!VM) return; clearInterval(VM.iv); vStopTimer(); vDropRec();
  if (stopped && !VM.res.length) { VM = null; RUN = null; location.hash = '#viva'; return; }
  const r = VM.res, avg = r.length ? r.reduce((a, x) => a + x.sc, 0) / r.length : 0, used = Math.min(VM.dur, Date.now() - VM.t0);
  const fr = {}; r.forEach(x => { const v = vSt(x.c.id); if (v && v.f) for (const [k, [a, m]] of Object.entries(v.f)) { fr[k] = fr[k] || [0, 0]; fr[k][0] += a; fr[k][1] += m; } });
  const weak = Object.entries(fr).map(([k, [a, m]]) => [k, m ? a / m : 0]).sort((a, b) => a[1] - b[1])[0];
  RUN = null; VM = null; if (avg >= 0.8) confetti(140);
  main.innerHTML = `<div class="col vx"><p class="crumb"><a href="#viva/test">← Test yourself</a></p><p class="eyebrow">Mock viva result</p>
<h1>${r.some(x => x.unsafe) ? 'An unsafe answer: fix it before the exam' : avg >= 0.8 ? 'Exam-ready on these cases' : avg >= 0.5 ? 'Close: polish the weak parts' : 'Keep rehearsing: you will get there'}</h1>
<div class="vx-big ${vCls(avg)}">${vPct(avg)}</div><p class="muted">${r.length} case${r.length === 1 ? '' : 's'} in ${Math.round(used / 6e4)} minutes.${weak ? ` Weakest part: <b>${esc(vFname(weak[0]))}</b> (${vPct(weak[1])}) → drill that framework next.` : ''}</p>
<div class="vx-sum">${r.map(x => `<a class="vx-case" href="#viva/c/${x.c.id}"><div><b>${esc(x.c.title)}</b><span class="small muted">${x.c.kind === 'long' ? 'Long case' : 'Short case'}</span></div><span class="vx-sc ${x.unsafe ? 'low' : vCls(x.sc)}">${x.unsafe ? 'unsafe' : vPct(x.sc)}</span></a>`).join('')}</div>
<div class="row" style="margin-top:16px"><a class="btn pri" href="#viva/mock">Another mock viva</a>${weak ? `<a class="btn" href="#viva/learn#fr">Review ${esc(vFname(weak[0]))}</a>` : ''}<a class="btn" href="#viva/test">Test yourself</a></div></div>`;
  window.scrollTo(0, 0);
}

/* ---------- skeleton sprint and danger list ---------- */
async function vivaRapid() {   // test stage: quick-fire questions with the answer hidden until you have spoken
  const D = await vivaData(), L = D.frames.rapid || [], tops = D.frames.topics || [];
  let pool = shuffle(L.slice()), k = 0;
  const draw = () => { const q = pool[k % pool.length], t = vFocusOf(D, q) || tops.find(x => x.n === q.n);
    $('#vxRq').innerHTML = `<p class="eyebrow">Question ${k + 1} · topic ${t ? t.n + '. ' + esc(t.name) : q.n}</p><p class="vx-ask">${esc(q.q)}</p>
<div id="vxRqA" hidden><div class="vx-core"><p class="eyebrow">Model answer</p><p>${esc(q.a)}</p></div><p class="small muted">${esc(q.src)}</p></div>
<div class="row" style="margin-top:10px"><button class="btn pri" id="vxRqS">I said my answer: show it</button><button class="btn" id="vxRqN">Next question</button></div>`;
    $('#vxRqS').onclick = () => { $('#vxRqA').hidden = false; $('#vxRqS').hidden = true; vAnnot($('#vxRqA'), { score: true }); vAbbr($('#vxRqA')); };
    vAbbr($('#vxRq .vx-ask'));
    $('#vxRqN').onclick = () => { k++; draw(); };
  };
  main.innerHTML = `<div class="col vx"><p class="crumb"><a href="#viva/test">← Test yourself</a></p>
<div class="ph"><p class="eyebrow">Quick-fire questions</p><h1>Say it, then check</h1><p class="lead">Short questions an examiner adds inside a case. Answer aloud first, then open the model answer. They come in a random order.</p></div>
<div class="card" id="vxRq"></div></div>`;
  if (L.length) draw();
}

async function vivaSprint() {
  const D = await vivaData(), pool = [];
  D.cases.forEach(c => c.steps.forEach((s, k) => { if (s.core) pool.push({ c, s, k }); }));
  shuffle(pool); const run = { pool: pool.slice(0, 10), i: 0, got: 0 }; RUN = { kind: 'viva' };
  const draw = () => {
    vStopTimer(); const x = run.pool[run.i];
    if (!x) { RUN = null; main.innerHTML = `<div class="col vx"><p class="crumb"><a href="#viva/test">← Test yourself</a></p><p class="eyebrow">Skeleton sprint</p><h1>${run.got} of ${run.pool.length} skeletons in time</h1><p class="muted">Skeletons are how an answer starts: the headings in order with the first item under each.</p><div class="row"><a class="btn pri" href="#viva/sprint" id="vxSa">Another sprint</a><a class="btn" href="#viva">Viva practice</a></div></div>`; $('#vxSa').onclick = e => { e.preventDefault(); vivaSprint(); }; if (run.got >= 7) award(3, 'Skeleton sprint'); return; }
    const fr = VD.fr[vFrame(x.s)];
    main.innerHTML = `<div class="col vx vx-run"><p class="crumb"><a href="#viva/test">← Test yourself</a> · Skeleton sprint ${run.i + 1}/${run.pool.length}</p>
<div class="vx-card"><p class="small muted">${esc(x.c.title)}</p><p class="vx-ask">${esc(x.s.ask)}</p>
<div class="vx-ctrl"><div class="vx-timer" id="vxT"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.9" class="tr"/><circle cx="18" cy="18" r="15.9" class="tf" id="vxTf" pathLength="100" stroke-dasharray="100 100"/></svg><b id="vxTs">15</b></div>
<div class="vx-cb"><p class="small">In 15 seconds, say only the <b>headings in order with the first item under each</b>${fr ? ` (${esc(fr.name)})` : ''}.</p><button class="btn sm pri" id="vxSs">Show the core</button></div></div><div id="vxSc"></div></div></div>`;
    vStartTimer(15);
    $('#vxSs').onclick = () => { vStopTimer(); $('#vxSc').innerHTML = `<div class="vx-core">${x.s.core}</div><div class="row"><button class="btn" data-g="1">✓ I had the skeleton</button><button class="btn" data-g="0">✗ Not yet</button></div>`; $('#vxSc').onclick = e => { const b = e.target.closest('[data-g]'); if (!b) return; run.got += +b.dataset.g; run.i++; draw(); window.scrollTo(0, 0); }; $('#vxSs').remove(); };
  };
  draw();
}
async function vivaDanger() {
  const D = await vivaData(), g = {};
  D.cases.forEach(c => { const ds = []; c.steps.forEach(s => (s.danger || []).forEach(d => ds.push(d))); if (ds.length) (g[c.system] = g[c.system] || []).push({ c, ds }); });
  main.innerHTML = `<div class="col vx"><p class="crumb"><a href="#viva">← Viva practice</a></p><div class="ph"><p class="eyebrow">Danger list</p><h1>What fails a viva case</h1><p class="lead">An unsafe answer fails the case even when the rest is good. Read the case, cover the list, say what you must never do, then open it.</p></div>
${Object.entries(g).map(([sys, xs]) => `<h3 class="vx-g">${esc(sys)}</h3>${xs.map(x => `<details class="card vx-dl"><summary><b>${esc(x.c.title)}</b><span class="small muted"> · ${x.ds.length} unsafe answer${x.ds.length > 1 ? 's' : ''}</span></summary><ul>${x.ds.map(d => `<li>${esc(d)}</li>`).join('')}</ul></details>`).join('')}`).join('')}</div>`;
}

/* ================= admin ================= */
function adminView() {
  return `<div class="wrap"><div class="ph"><p class="eyebrow">Admin</p><h1>Everyone’s progress</h1><p class="lead">Each person sees only their own progress; this page needs the admin key.</p></div>
<form class="row" id="admF"><input id="admK" type="password" placeholder="Admin key" value="${esc(LS.get('surm601:admin') || '')}" style="flex:1;max-width:340px;font:16px var(--display);padding:12px;border-radius:11px;border:1px solid var(--line);background:var(--surface);color:var(--fg)"><button class="btn pri">Load</button><span class="err" id="admErr"></span></form><div id="admOut" style="margin-top:20px"></div></div>`;
}
function bindAdmin() {
  const go = async () => {
    const k = $('#admK').value.trim(); if (!k) return; if (!CFG.backend) { $('#admErr').textContent = 'The backend is not configured.'; return; }
    $('#admErr').textContent = 'Loading…';
    try { const r = await api('admin', { k }); if (!r.ok) { $('#admErr').textContent = r.error === 'not allowed' ? 'Wrong key.' : r.error; return; }
      LS.set('surm601:admin', k); $('#admErr').textContent = '';
      const U = r.users.sort((a, b) => (b.xp || 0) - (a.xp || 0)), today = U.filter(u => u.last && Date.now() - new Date(u.last) < 864e5).length;
      $('#admOut').innerHTML = `<div class="grid3"><div class="card"><div class="score">${U.length}</div><p class="muted">people</p></div><div class="card"><div class="score">${today}</div><p class="muted">active in the last 24 h</p></div><div class="card"><div class="score">${U.filter(u => /On track|Finished/.test(u.status)).length}</div><p class="muted">on track</p></div></div>
<div class="card" style="padding:0;overflow:auto;margin-top:16px"><table class="ptable"><thead><tr><th>Name</th><th>Rank</th><th>XP</th><th>Streak</th><th>1st read</th><th>2nd read</th><th>Answered</th><th>Correct</th><th>Status</th><th>Last active</th></tr></thead><tbody>${U.map(u => `<tr><td><b>${esc(u.name)}</b><div class="small muted" style="max-width:420px">${esc(u.modules || '')}</div></td><td>${esc(u.rank)}</td><td class="n">${(u.xp || 0).toLocaleString()}</td><td class="n">${u.streak || 0}</td><td class="n">${u.r1 || 0}/${M.topics.length}</td><td class="n">${u.r2 || 0}/${M.topics.length}</td><td class="n">${u.answered || 0}</td><td class="n">${esc(u.acc || '–')}</td><td><span class="status ${/On track|Finished/.test(u.status) ? 'ok' : /Behind/.test(u.status) ? 'behind' : 'new'}">${esc(u.status || 'New')}</span></td><td class="n">${ago(u.last)}</td></tr>`).join('')}</tbody></table></div>` + adminTickets(r.tickets, k);
      bindTickets(k);
    } catch (e) { $('#admErr').textContent = 'Could not reach the server.'; }
  };
  $('#admF').addEventListener('submit', e => { e.preventDefault(); go(); });
  if ($('#admK').value) go();
}

/* ================= boot ================= */
async function boot() {
  try { M = await getJSON('data/manifest.json'); }
  catch (e) { main.innerHTML = '<div class="col"><div class="ph"><h1>Couldn’t load the course</h1><p class="lead">Check your connection and reload the page.</p></div></div>'; return; }
  const u = new URLSearchParams(location.search).get('u');
  if (u && /^[a-z0-9]{8,20}$/.test(u)) { CODE = u; LS.set('surm601:active', u); }
  else CODE = LS.get('surm601:active') || null;
  if (CODE && !CFG.backend) CODE = null;
  S = loadLocal();
  if (CODE) { if (!S) S = blank(''); ensureUrl(); Sync.pull().then(loadAdj).then(loadInfo); }
  restoreKeep();
  route(); paintChrome(); if (S) checkBadges();
}
boot();
})();
