(() => {
'use strict';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem('jkp.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('jkp.' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};
const rand = n => {
  if (window.crypto && crypto.getRandomValues) { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; }
  return Math.floor(Math.random() * n);
};
const pad = (n, l = 2) => String(n).padStart(l, '0');

/* ======================= Stage scaling ======================= */
const stage = $('#stage');
function fit() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `translate(${(innerWidth - 1920 * s) / 2}px, ${(innerHeight - 1080 * s) / 2}px) scale(${s})`;
}
addEventListener('resize', fit); fit();

/* ======================= Hand icons ======================= */
const SV = 'viewBox="0 0 100 100" fill="#14030a" stroke="currentColor" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
const HANDS = {
  rock: { jp: 'グー', en: 'ROCK', svg: `<svg ${SV}>
    <path d="M28 46 V66 Q28 84 46 84 H58 Q74 84 74 66 V46 Z"/>
    <rect x="28" y="26" width="12" height="26" rx="6"/><rect x="40" y="22" width="12" height="28" rx="6"/>
    <rect x="52" y="24" width="12" height="26" rx="6"/><rect x="64" y="30" width="11" height="22" rx="5.5"/>
    <rect x="24" y="50" width="36" height="12" rx="6"/></svg>` },
  paper: { jp: 'パー', en: 'PAPER', svg: `<svg ${SV}>
    <rect x="26" y="26" width="10" height="34" rx="5"/><rect x="37" y="14" width="10" height="44" rx="5"/>
    <rect x="48" y="12" width="10" height="46" rx="5"/><rect x="59" y="18" width="10" height="40" rx="5"/>
    <rect x="12" y="46" width="10" height="28" rx="5" transform="rotate(-40 17 60)"/>
    <rect x="24" y="50" width="46" height="36" rx="14"/></svg>` },
  scissors: { jp: 'チョキ', en: 'SCISSORS', svg: `<svg ${SV}>
    <rect x="33" y="8" width="11" height="46" rx="5.5" transform="rotate(-16 39 52)"/>
    <rect x="54" y="8" width="11" height="46" rx="5.5" transform="rotate(16 59 52)"/>
    <rect x="28" y="48" width="44" height="38" rx="14"/>
    <path d="M42 62 H64 M42 72 H62" fill="none"/>
    <rect x="22" y="58" width="24" height="11" rx="5.5"/></svg>` },
};
$$('.hcard[data-hand]').forEach(el => {
  const h = HANDS[el.dataset.hand];
  el.innerHTML = `<span class="tl">${h.jp}</span>${h.svg}<span class="jp">${h.jp}</span><span class="en">${h.en}</span>`;
});

/* ======================= Sound (synthesized) ======================= */
let actx = null, muted = store.get('muted', false);
function ac() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function tone(freq, dur = .1, type = 'square', vol = .08, slide = null, delay = 0) {
  if (muted) return; const a = ac(); if (!a) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02);
}
function noise(dur = .4, vol = .15, from = 4000, to = 300, delay = 0) {
  if (muted) return; const a = ac(); if (!a) return;
  const t = a.currentTime + delay, len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  src.connect(f).connect(g).connect(a.destination); src.start(t);
}
const sfx = {
  tick: p => tone(700 + p * 700, .05, 'square', .05),
  lock: () => { tone(180, .5, 'sawtooth', .12, 60); tone(880, .25, 'triangle', .12); tone(1320, .35, 'triangle', .09, null, .08); noise(.5, .12, 6000, 400); },
  whoosh: () => noise(.45, .1, 600, 5000),
  beep: () => tone(880, .18, 'sine', .14),
  go: () => { tone(110, .8, 'sawtooth', .16, 40); noise(.7, .18, 3000, 200); tone(660, .4, 'triangle', .1); },
  pop: () => tone(520, .12, 'triangle', .12, 900),
  call: n => tone([392, 523, 784][n], n === 2 ? .45 : .22, 'square', .1),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .25, 'triangle', .12, null, i * .09)),
  draw: () => { tone(330, .2, 'triangle', .1); tone(311, .3, 'triangle', .1, null, .18); },
  fanfare: () => { [523, 523, 523, 659, 784, 1047].forEach((f, i) => tone(f, i === 5 ? .9 : .18, 'triangle', .13, null, [0, .14, .28, .42, .62, .82][i])); noise(1.2, .1, 8000, 1500, .9); },
  // ---- drama kit (power cut, final round, winner reveal) ----
  tapeStop: () => [523, 659, 784, 1047].forEach(f => tone(f, .9, 'triangle', .07, f / 12)),
  heart: (delay = 0) => { tone(68, .16, 'sine', .45, 40, delay); tone(58, .22, 'sine', .35, 34, delay + .17); },
  boom: () => { tone(55, 1.6, 'sine', .5, 28); tone(110, 1, 'sawtooth', .16, 40); noise(1.1, .28, 2500, 60); },
  glitch: () => { for (let t = 0; t < .7; t += .03 + Math.random() * .07) { tone(150 + Math.random() * 1900, .04, 'square', .05, 80 + Math.random() * 2400, t); noise(.05, .12, 7000, 1500, t); } },
  buzz: () => [0, .1, .16, .3, .38].forEach(d => tone(118, .05, 'square', .05, null, d)),
  taiko: n => {
    tone(95, .55, 'sine', .45, 42); noise(.18, .14, 900, 120);
    tone([294, 330, 523][n], n === 2 ? .7 : .35, 'square', .07);
    if (n === 2) noise(1.4, .22, 9000, 1800, .02); // crash on ぽん
  },
  drumroll: (dur = 2) => {
    for (let t = 0; t < dur; t += .045) noise(.05, .03 + .13 * (t / dur), 3500, 1800, t);
    for (let t = 0; t < dur; t += .18) tone(80, .15, 'sine', .08 + .25 * (t / dur), 50, t);
  },
};
// Small Gift sounds: soft sine bells and bubbles, the gentle opposite of the Jankenpon synth hits.
const sfxSoft = {
  tick: p => tone(1050 + p * 500, .07, 'sine', .07),
  lock: () => [784, 988, 1175].forEach((f, i) => tone(f, .45, 'sine', .1, null, i * .07)),
  whoosh: () => tone(500, .25, 'sine', .05, 900),
  pop: () => tone(600, .12, 'sine', .1, 1100),
  win: () => [1047, 1319].forEach((f, i) => tone(f, .5, 'sine', .09, null, i * .1)),
  fanfare: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i === 6 ? 1.1 : .28, 'sine', .11, null, i * .13)),
};


/* ======================= Lucky Draw music =======================
   The groove itself lives in js/music.js. Synthesizing it live keeps hundreds of oscillators and a 25 ms
   scheduler running for as long as the board is up, so it is also rendered once into an audio buffer in the
   background (a few seconds, off the main thread). Until that is ready the live synth plays; then the buffer
   takes over at the same place in the song with a short crossfade, and from then on it is just a looped sample.
   Three 16 s loops are rendered: loop 0 is the opening, loops 1–2 (the hook moves up an octave every other
   time) are the part that repeats.
   One master gain lets it fade in/out and duck under the name draw and the finale. */
const music = (() => {
  const VOL = .3, LOOP = 16, RATE = 44100;
  let master = null, on = false, buffer = null, rendering = false;
  let t0 = 0, src = null;                         // song start time, looping buffer source
  let timer = null, groove = null, liveGain = null; // live synth, only while the buffer is not ready
  // The rendered groove is kept in IndexedDB, keyed by the synth's source, so the few seconds of rendering
  // (one busy CPU core) happen once per browser instead of on every page load.
  const KEY = (() => { let h = 0; for (const ch of String(window.LuckyMusic && LuckyMusic.create) + RATE) h = (h * 31 + ch.charCodeAt(0)) | 0; return 'groove:' + h; })();
  const db = () => new Promise((res, rej) => {
    const r = indexedDB.open('jkp-cache', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('audio');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const cacheGet = () => db().then(d => new Promise((res, rej) => { const q = d.transaction('audio').objectStore('audio').get(KEY); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }));
  const cachePut = data => db().then(d => { const st = d.transaction('audio', 'readwrite').objectStore('audio'); st.clear(); st.put(data, KEY); }).catch(() => {});
  const ready = b => { buffer = b; if (on && timer) swap(); };
  function render() {
    if (buffer || rendering || !window.LuckyMusic) return;
    rendering = true;
    cacheGet().then(data => {
      if (!(data instanceof Float32Array) || data.length !== RATE * LOOP * 3) throw 0;
      const b = new AudioBuffer({ length: data.length, sampleRate: RATE }); b.copyToChannel(data, 0); ready(b);
    }).catch(renderNow);
  }
  function renderNow() {
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Offline) return;
    try {
      const off = new Offline(1, RATE * LOOP * 3, RATE);
      LuckyMusic.create(off, off.destination, 0).tick(LOOP * 3);
      // Rendered in 1 s slices that stop when the page is left: the browser waits for a running render before it
      // lets go of the page, so without this a reload during the render would hang for several seconds.
      let leaving = false;
      addEventListener('pagehide', () => { leaving = true; });
      for (let t = 1; t < LOOP * 3; t++) off.suspend(t).then(() => { if (!leaving) off.resume(); });
      off.startRendering().then(b => { ready(b); cachePut(b.getChannelData(0).slice()); }).catch(() => {});
    } catch { /* no offline rendering: the live synth keeps playing */ }
  }
  // where the song is at time t: the opening loop once, then loops 1–2 round and round
  const offsetAt = t => { const e = Math.max(0, t - t0); return e < LOOP * 3 ? e : LOOP + (e - LOOP) % (LOOP * 2); };
  function playBuffer(at, fadeIn) {
    const a = actx, g = a.createGain();
    src = a.createBufferSource(); src.buffer = buffer; src.loop = true; src.loopStart = LOOP; src.loopEnd = LOOP * 3;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + fadeIn);
    src.connect(g).connect(master); src.start(at, offsetAt(at));
  }
  function stopLive() { clearInterval(timer); timer = null; groove = null; }
  // live synth → rendered buffer: both are the same song at the same position, so a 40 ms crossfade is inaudible
  function swap() {
    const at = Math.max(actx.currentTime + .25, t0 + .05), lg = liveGain;
    groove.tick(at + .06); stopLive();
    lg.gain.setValueAtTime(1, at); lg.gain.linearRampToValueAtTime(0, at + .04);
    setTimeout(() => lg.disconnect(), 2000);
    playBuffer(at, .04);
  }
  return {
    prepare: render,
    start() {
      if (on || muted || !window.LuckyMusic) return;
      const a = ac(); if (!a) return;
      on = true;
      master = a.createGain(); master.connect(a.destination);
      master.gain.setValueAtTime(.0001, a.currentTime); master.gain.exponentialRampToValueAtTime(VOL, a.currentTime + 1.5);
      t0 = a.currentTime + .1;
      if (buffer) { playBuffer(t0, .005); return; }
      liveGain = a.createGain(); liveGain.connect(master);
      groove = LuckyMusic.create(a, liveGain, t0);
      const g = groove, tick = () => g.tick(a.currentTime + .2);
      timer = setInterval(tick, 25); tick();
      render();
    },
    stop(fade = .8) {
      if (!on) return;
      on = false; stopLive();
      const g = master, t = actx.currentTime;
      g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade);
      if (src) { src.stop(t + fade + .05); src = null; }
      setTimeout(() => g.disconnect(), fade * 1000 + 400);
    },
    duck(down) {
      if (!on) return;
      const t = actx.currentTime;
      master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(down ? VOL * .35 : VOL, t + (down ? .25 : .8));
    },
  };
})();
/* ======================= Jankenpon background track =======================
   audio/jankenpon-bg.wav (30 s, 128 bpm = 16 bars of 1.875 s), packed into js/jkp-track.js.
   Instead of looping the whole file, the game loops the part of the song that fits the moment,
   using the song's own build-up:
     A  bars 1–4   opening hit then calm      → introduction, drawing players
     B  bars 5–8   starts to push             → both players on stage
     D  bar  16    the drop / turnaround      → 3-2-1 countdown
     C  bars 9–12  climax, first half         → GO, match under way
     C  bars 12–15 climax peak                → someone is one win away, final round
     C+D bars 9–16                            → winner revealed
   A new part starts on the next bar line so the beat never stumbles; the countdown, GO and the
   winner reveal cut in at once. level(x) still ducks it under the calls, drumroll and silent beat. */
const jkpMusic = (() => {
  const VOL = .35, BAR = 60 / 128 * 4; // same loudness as the old whole-file player
  const PARTS = {
    intro:   [1, 4],
    build:   [5, 8],
    ready:   [16, 16, true],
    match:   [9, 12, true],
    climax:  [12, 15],
    final:   [12, 15],
    victory: [9, 16, true],
  };
  let buffer = null, loading = null, master = null, on = false, want = null;
  let curPart = null, src = null, t0 = 0;
  // Every source still sounding or still waiting for its bar line. A part switch has to fade out all of them,
  // not just the newest: otherwise a part that was due to stop on the next bar keeps playing under an instant cut.
  let live = [];
  function load() {
    if (buffer || loading || !window.JKP_TRACK) return loading;
    const a = ac(); if (!a) return null;
    const b64 = JKP_TRACK.slice(JKP_TRACK.indexOf(',') + 1), bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    loading = a.decodeAudioData(bytes.buffer).then(buf => { buffer = buf; if (on && want) play(want, true); }).catch(() => {});
    return loading;
  }
  // start part `name` looping, either at once or on the next bar line of what is playing
  function play(name, now) {
    const part = PARTS[name]; if (!part || !buffer) return;
    const a = actx, [first, last] = part, start = (first - 1) * BAR, end = last * BAR;
    let at = a.currentTime + .03;
    if (src && !now && !part[2]) {
      const bars = Math.ceil((at - t0) / BAR);
      at = t0 + bars * BAR;
    }
    fadeOutAt(at);
    const s = a.createBufferSource(), g = a.createGain(), entry = { s, g };
    s.buffer = buffer; s.loop = true; s.loopStart = start; s.loopEnd = end;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + .012);
    s.connect(g).connect(master); s.start(at, start);
    s.onended = () => { live = live.filter(x => x !== entry); };
    live.push(entry);
    src = s; t0 = at; curPart = name;
  }
  // quick fade to silence at time `at` for every live source (a source not started yet by then never plays)
  function fadeOutAt(at) {
    live.forEach(({ s, g }) => {
      g.gain.cancelScheduledValues(at - .012);
      g.gain.setValueAtTime(1, at - .012); g.gain.linearRampToValueAtTime(0, at);
      s.stop(at + .02); // a later stop() call replaces an earlier one
    });
  }
  return {
    start(fade = 1.5) {
      if (muted) return;
      const a = ac(); if (!a) return;
      if (on) { this.level(1, .6); return; }
      on = true; want = jkpSection() || 'intro';
      master = a.createGain(); master.connect(a.destination);
      master.gain.setValueAtTime(.0001, a.currentTime); master.gain.exponentialRampToValueAtTime(VOL, a.currentTime + fade);
      if (buffer) play(want, true); else load();
    },
    stop(fade = .8) {
      if (!on) return;
      on = false;
      const g = master, t = actx.currentTime;
      g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fade);
      live.forEach(({ s }) => s.stop(t + fade + .05));
      live = []; src = null; curPart = null;
      setTimeout(() => g.disconnect(), fade * 1000 + 400);
    },
    level(x, sec = .3) {
      if (!on) return;
      const t = actx.currentTime;
      master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t);
      master.gain.linearRampToValueAtTime(VOL * x, t + sec);
    },
    section(name) {
      if (!on || !name) return;
      want = name;
      // climax and final share bars 12–15: no restart when moving between them
      if (buffer && PARTS[name] !== PARTS[curPart] && !(name === 'final' && curPart === 'climax') && !(name === 'climax' && curPart === 'final')) play(name);
      else if (buffer) curPart = name;
    },
    resume() { load(); },
  };
})();
// Which part of the song fits the moment. null = keep whatever is playing.
function jkpSection() {
  switch (cur.scene) {
    case 'intro': case 'rules': case 'hands': return 'intro';
    case 'select': return cur.players[0] && cur.players[1] ? 'build' : 'intro';
    case 'ready': return $('#s-ready').classList.contains('go') ? 'match' : 'ready';
    case 'match': return cur.finished ? null : isFinal() ? 'final' : (cur.score[0] || cur.score[1]) ? 'climax' : 'match';
    case 'winner': return $('#s-winner').classList.contains('open') ? 'victory' : null;
  }
  return null;
}
const JKP_SCENES = new Set(['intro', 'select', 'rules', 'hands', 'ready', 'match', 'winner']);
function syncMusic() {
  if (mode === 'gift' && !muted && (cur.scene === 'gintro' || cur.scene === 'gboard')) music.start();
  else music.stop();
  if (mode === 'jkp' && !muted && JKP_SCENES.has(cur.scene)) jkpMusic.start();
  else jkpMusic.stop();
}

/* ======================= Guests ======================= */
// Split one line on tab, |, ; or , but not inside double quotes, so a CSV cell like "Phòng A, B" stays whole.
function splitCells(line) {
  const out = []; let cell = '', quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && '\t|;,'.includes(ch)) { out.push(cell); cell = ''; }
    else cell += ch;
  }
  out.push(cell);
  return out;
}
function parseGuests(text) {
  const rows = [];
  String(text || '').replace(/^﻿/, '').split(/\r?\n/).forEach(raw => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const parts = splitCells(line).map(s => s.trim()).filter(Boolean);
    if (!parts.length) return;
    let no = null, name, note = '';
    if (parts.length >= 2 && /^(no\.?\s*)?\d+$/i.test(parts[0])) { no = parts[0].replace(/\D/g, ''); name = parts[1]; note = parts[2] || ''; }
    else { name = parts[0]; note = parts[1] || ''; }
    if (/^(stt|no|số|tên|họ tên|ho ten|name|full name)$/i.test(name)) return; // header row
    rows.push({ no: no && +no, name, note });
  });
  // Auto-numbered rows take the next number not already given explicitly, so numbers never collide.
  const taken = new Set(rows.filter(r => r.no).map(r => r.no));
  const out = [], seen = new Set();
  let next = 1;
  rows.forEach(r => {
    let n = r.no;
    if (!n) { while (taken.has(next)) next++; n = next; taken.add(n); }
    const no = pad(n, 3), id = no + '|' + r.name;
    if (seen.has(id)) return;
    seen.add(id); out.push({ id, no, name: r.name, note: r.note });
  });
  return out;
}
let guestText = store.get('guestText', null) ?? (window.GUEST_LIST || '');
let guests = parseGuests(guestText);
let played = new Set(store.get('played', []));
// No-shows drawn for Jankenpon: always left out, whatever the "exclude" option says (like giftAbsent for Small Gift).
let absent = new Set(store.get('absent', []));
let history = store.get('history', []);
const opts = Object.assign({ exclude: true, rules: false, hints: true, giftCount: 15 }, store.get('opts', {}));
delete opts.fixedP2; // left over from a removed "pinned Player 02" test setting
let gameNo = store.get('gameNo', 1);
// Small Gift has its own pool: winners and absentees of this game only.
let giftSlots = store.get('giftSlots', []);
let giftAbsent = new Set(store.get('giftAbsent', []));
// The person just drawn who has not picked a gift box yet, and the order boxes were taken in (for "absent" undo).
let giftPending = store.get('giftPending', null);
let giftOrder = store.get('giftOrder', null) || giftSlots.map((g, i) => g ? i : -1).filter(i => i >= 0);
let giftTyped = ''; // number typed by the operator while the winner is choosing
let giftShown = -1; // box just given out, shown in the GIFT badge until the next draw
// Show order: Small Gift opens the night, Jankenpon (the big prize) follows.
// So the game always starts on Small Gift until every gift on the board has been handed out.
let mode = giftSlots.slice(0, opts.giftCount).filter(Boolean).length < opts.giftCount ? 'gift' : 'jkp';
const save = () => {
  store.set('played', [...played]); store.set('absent', [...absent]); store.set('history', history); store.set('opts', opts); store.set('gameNo', gameNo);
  store.set('giftSlots', giftSlots); store.set('giftAbsent', [...giftAbsent]);
  store.set('giftPending', giftPending); store.set('giftOrder', giftOrder);
};
// Jankenpon pool. Small Gift winners are always left out (one prize per person);
// no-shows are always left out; people who already played are left out only while the "exclude" option is on.
const available = () => { const won = giftWonIds(); return guests.filter(g => !won.has(g.id) && !absent.has(g.id) && !(opts.exclude && played.has(g.id))); };

/* ======================= State & timers ======================= */
const cur = { scene: null, players: [null, null], score: [0, 0], rounds: [], busy: false, calling: false, judging: false, finished: false, recorded: false };
let timers = [];
const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
const order = () => mode === 'gift' ? ['gintro', 'gboard'] : opts.rules ? ['intro', 'select', 'rules', 'hands', 'ready', 'match', 'winner'] : ['intro', 'select', 'ready', 'match', 'winner'];

/* ======================= Overlays ======================= */
const subEl = $('#subtitle');
function sub(text) {
  subEl.classList.remove('show');
  if (!text) return;
  later(() => { subEl.firstElementChild.textContent = text; subEl.classList.add('show'); }, 180);
}
const subs = list => list.forEach(([ms, t]) => later(() => sub(t), ms));
function retrigger(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
const flash = () => retrigger($('#flash'), 'go');
const slash = () => retrigger($('#slash'), 'go');
function hint(html) { $('#hint').innerHTML = html || ''; }
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }
function fitText(el, base, min, lines = 2) {
  let s = base; el.style.fontSize = s + 'px';
  const lh = parseFloat(getComputedStyle(el).lineHeight) / s || 1.15;
  while (s > min && (el.scrollHeight > s * lh * lines + 6 || el.scrollWidth > el.clientWidth + 2)) { s -= 3; el.style.fontSize = s + 'px'; }
}

/* ======================= Scene engine ======================= */
function goto(name, withSlash = true) {
  if (cur.busy) return;
  clearTimers();
  sub(''); hint('');
  if (withSlash && cur.scene) { if (mode === 'gift') sfxSoft.whoosh(); else { slash(); sfx.whoosh(); } }
  $$('.scene').forEach(s => s.classList.remove('active', 'open', 'go', 'calling', 'judging', 'resulting', 'complete'));
  cur.scene = name;
  const el = $('#s-' + name);
  void el.offsetWidth;
  el.classList.add('active');
  syncMusic();
  (enter[name] || (() => {}))();
  updateUI();
}
function step(dir) {
  if (cur.busy) return;
  const o = order(); let i = o.indexOf(cur.scene);
  if (i < 0) i = o.indexOf('select');
  const target = o[i + dir];
  if (!target) return;
  if (dir > 0 && cur.scene === 'select') {
    if (!cur.players[0] || !cur.players[1]) { toast('Cần quay đủ 2 người chơi trước khi tiếp tục.'); return; }
    commitPlayers();
  }
  if (dir > 0 && cur.scene === 'match' && !cur.finished) { toast('Chưa có người thắng 2 hiệp.'); return; }
  goto(target);
}

const enter = {
  gintro() {
    const n = opts.giftCount;
    $('#giTag').textContent = `${n} GIFTS · ${n} LUCKY PEOPLE`;
    $('#giBoxes').innerHTML = Array.from({ length: 5 }, (_, i) => `<div class="gicon" style="--d:${.1 + i * .12}s"><i></i><i></i></div>`).join('');
    [100, 220, 340, 460, 580].forEach(ms => later(sfxSoft.pop, ms));
    subs([[600, 'Next up: the lucky draw.'], [2600, n === 1 ? 'One gift. One lucky person.' : `${n} gifts. ${n} lucky people.`]]);
    hint('<kbd>Space</kbd> mở bảng quà');
  },
  gboard() {
    // The Lucky Draw → Jankenpon clips (~27 MB) start loading only here, the one scene they're played from,
    // so a page that never reaches the board never downloads them. The board stays up for minutes: plenty of time.
    $$('.miko-clip').forEach(v => { if (v.preload !== 'auto') { v.preload = 'auto'; v.load(); } });
    renderBoard();
    if (!giftLeft()) $('#s-gboard').classList.add('complete');
    giftHint();
  },
  intro() {
    subs([[700, 'Welcome, players.'], [3300, 'A new game is about to begin.']]);
    hint('<kbd>Space</kbd> bắt đầu');
  },
  select() {
    renderSelect();
    if (!cur.players[0]) sub('Two of you will be chosen at random,');
    else if (cur.players[1]) sub('and called to the stage.');
    selectHint();
  },
  rules() {
    subs([[300, 'The rules are simple.'], [1400, 'Best of three.'], [3300, 'First to two wins.']]);
    [2400, 2800].forEach(ms => later(sfx.pop, ms));
  },
  hands() {
    subs([[200, 'Rock.'], [800, 'Paper.'], [1400, 'Scissors.'], [2400, 'Rock. Paper. Scissors.']]);
    [250, 850, 1450].forEach(ms => later(sfx.pop, ms));
  },
  ready() {
    const s = $('#s-ready'), n = $('#readyN'), bar = $('.ready-bar i');
    s.classList.remove('go');
    bar.style.transition = 'none'; bar.style.transform = 'scaleX(1)';
    void bar.offsetWidth;
    bar.style.transition = 'transform 2.7s linear'; bar.style.transform = 'scaleX(0)';
    sub('Are you ready?');
    [3, 2, 1].forEach((v, i) => later(() => { n.textContent = v; retrigger(n, 'pop'); sfx.beep(); }, i * 900));
    later(startGo, 2700);
    hint('<kbd>Space</kbd> vào trận');
  },
  match() {
    if (!cur.players[0] || !cur.players[1]) { later(() => goto('select'), 0); return; }
    cur.calling = false; cur.judging = false;
    $('#jkpWord').textContent = ''; $('#jkpSub').textContent = '';
    renderMatch();
    matchHint();
  },
  winner() {
    const w = cur.players[cur.score[0] >= 2 ? 0 : 1];
    if (!w) { later(() => goto('match'), 0); return; }
    const nm = $('#wName'); nm.textContent = w.name;
    $('#wNum').textContent = 'No.' + w.no + (w.note ? ' · ' + w.note : '');
    fitText(nm, 110, 50);
    // Reveal: gift drops and rattles under a 2s drumroll, the roll cuts dead,
    // 0.8s of silence with the stage dimmed, then the lid bursts open with the name.
    // Locked (busy) until the reveal so a stray Space can't skip to a new game.
    const s = $('#s-winner');
    cur.busy = true; updateUI();
    s.classList.add('rolling');
    sfx.drumroll(2); jkpMusic.level(.2);
    sub('And the winner is…');
    later(() => { s.classList.remove('rolling'); s.classList.add('hush'); sub(''); jkpMusic.level(0, .08); }, 2000);
    later(() => {
      cur.busy = false;
      s.classList.remove('hush'); s.classList.add('open');
      flash(); sfx.fanfare(); jkpMusic.level(.7, .5); later(() => jkpMusic.level(1, 1.5), 2500);
      hint('<kbd>Space</kbd> / <kbd>N</kbd> ván mới'); updateUI();
    }, 2800);
    later(() => confettiBurst(), 3000);
    later(() => confettiRain(), 3700);
    subs([[4000, 'The winner takes home a special gift.'], [6500, '']]);
    if (!cur.recorded) {
      cur.recorded = true;
      const d = new Date();
      history.push({ game: gameNo, p1: cur.players[0].name, p2: cur.players[1].name, winner: w.name, score: cur.score.join('-'), at: `${pad(d.getHours())}:${pad(d.getMinutes())}` });
      save();
    }
  },
};
function startGo() { $('#s-ready').classList.add('go'); sfx.go(); flash(); sub('Let the game begin.'); updateUI(); }

/* ======================= Player select ======================= */
function renderSelect() {
  [0, 1].forEach(i => {
    const c = $('#pc' + i), p = cur.players[i];
    c.classList.remove('spinning');
    c.classList.toggle('locked', !!p);
    c.querySelector('.pname').textContent = p ? p.name : '';
    c.querySelector('.pnum').textContent = p ? 'No.' + p.no : 'No.---';
    if (p) fitText(c.querySelector('.pname'), 52, 26);
  });
  $('#s-select').classList.toggle('both', !!(cur.players[0] && cur.players[1]));
  const left = available().filter(g => !cur.players.some(p => p && p.id === g.id)).length;
  $('#poolInfo').textContent = `${left} / ${guests.length} KHÁCH MỜI`;
}
function selectHint() {
  if (cur.players[0] && cur.players[1]) hint('<kbd>Space</kbd> tiếp tục · <kbd>Backspace</kbd> Player 02 vắng, quay lại · bấm vào thẻ để đổi người đó');
  else hint(`<kbd>Space</kbd> quay tên Player 0${cur.players[0] ? 2 : 1}`);
}
function spin(i) {
  if (cur.busy || cur.scene !== 'select') return;
  const other = cur.players[1 - i];
  const pool = available().filter(g => !(other && g.id === other.id));
  if (!pool.length) { toast('Không còn ai để quay. Nhấn S để thêm khách mời hoặc cho mọi người quay lại.'); return; }
  const pick = pool[rand(pool.length)];
  const card = $('#pc' + i), nameEl = card.querySelector('.pname'), numEl = card.querySelector('.pnum');
  cur.busy = true; cur.players[i] = null; jkpMusic.level(.6);
  $('#s-select').classList.remove('both');
  card.classList.remove('locked'); card.classList.add('spinning');
  hint('');
  const show = g => {
    nameEl.textContent = g.name; numEl.textContent = 'No.' + g.no;
    fitText(nameEl, 52, 26);
    retrigger(nameEl, 'jump'); retrigger(numEl, 'jump');
  };
  const dur = 4300 + Math.random() * 700, t0 = performance.now();
  let last = null;
  const tickFn = () => {
    const p = Math.min((performance.now() - t0) / dur, 1);
    if (p >= 1) return land();
    let g;
    if (pool.length === 1) g = pool[0];
    else do { g = pool[rand(pool.length)]; } while (g === last);
    last = g; show(g); sfx.tick(p);
    setTimeout(tickFn, 38 + Math.pow(p, 2.4) * 480);
  };
  const land = () => {
    show(pick);
    card.classList.remove('spinning');
    void card.offsetWidth;
    card.classList.add('locked');
    cur.players[i] = pick; cur.busy = false; jkpMusic.level(1, .8);
    flash(); sfx.lock();
    renderSelect();
    if (cur.players[0] && cur.players[1]) { later(() => sfx.go(), 500); sub('and called to the stage.'); }
    selectHint(); updateUI();
  };
  tickFn();
  updateUI();
}
// Mark a drawn player absent and draw someone else for that seat.
// Backspace passes no seat: it takes the player drawn last. Clicking a card passes that card's seat.
function respin(seat) {
  if (cur.busy || cur.scene !== 'select') return;
  const i = seat != null ? seat : cur.players[1] ? 1 : cur.players[0] ? 0 : -1;
  if (i < 0) { spin(0); return; }
  const p = cur.players[i];
  if (!p) { spin(i); return; }
  absent.add(p.id); save();
  toast(`Bỏ qua ${p.name} (vắng mặt), đang quay lại…`);
  cur.players[i] = null;
  renderSelect();
  spin(i);
}
function commitPlayers() { cur.players.forEach(p => p && played.add(p.id)); save(); }
$$('.pcard').forEach((c, i) => c.addEventListener('click', async () => {
  if (cur.scene !== 'select' || cur.busy) return;
  const p = cur.players[i];
  if (!p) { spin(i); return; }
  // A drawn player's card: the only way to replace Player 01 once both are on stage.
  if (!await ask(`${p.name} vắng mặt? Quay người khác cho Player 0${i + 1}.`)) return;
  if (cur.scene === 'select' && !cur.busy && cur.players[i] === p) respin(i);
}));

/* ======================= Match ======================= */
function renderMatch() {
  [0, 1].forEach(i => {
    const side = $('#ms' + i), p = cur.players[i];
    const nm = side.querySelector('.mname'); nm.textContent = p.name;
    fitText(nm, 62, 30);
    side.querySelector('.mnum').textContent = 'No.' + p.no + (p.note ? ' · ' + p.note : '');
    side.querySelectorAll('.mdots i').forEach((d, k) => d.classList.toggle('on', k < cur.score[i]));
    side.classList.toggle('lead', cur.score[i] > cur.score[1 - i]);
    side.classList.toggle('won', cur.score[i] >= 2);
  });
  $('#roundTitle').textContent = cur.finished ? 'GAME SET' : isFinal() ? 'FINAL ROUND' : 'ROUND ' + (cur.rounds.length + 1);
  $('#s-match').classList.toggle('final', isFinal());
}
const isFinal = () => !cur.finished && cur.score[0] === 1 && cur.score[1] === 1;
function matchHint() {
  if (cur.finished) hint('<kbd>Space</kbd> trao giải');
  else if (cur.judging) hint('<kbd>1</kbd> Player 01 thắng · <kbd>2</kbd> Player 02 thắng · <kbd>0</kbd> hoà · <kbd>Space</kbd> hô lại');
  else hint('<kbd>Space</kbd> hô じゃんけんぽん · <kbd>U</kbd> huỷ hiệp vừa ghi');
}
function callJKP() {
  if (cur.calling || cur.finished) return;
  const s = $('#s-match'), w = $('#jkpWord'), sb = $('#jkpSub');
  cur.calling = true; cur.judging = false;
  s.classList.remove('judging'); s.classList.add('calling');
  hint(''); sub('');
  const words = [['じゃん', 'JAN'], ['けん', 'KEN'], ['ぽん!', 'PON!']];
  // Final round (1–1): slower, heavier taiko calls with a heartbeat between them, and a screen shake on ぽん.
  const fin = isFinal(), gap = fin ? 1100 : 700;
  jkpMusic.level(fin ? .25 : .55);
  if (fin) [0, 1].forEach(k => sfx.heart((k * gap + gap / 2) / 1000));
  words.forEach(([jp, en], k) => later(() => {
    w.textContent = jp; sb.textContent = en;
    w.classList.toggle('pon', k === 2);
    retrigger(w, 'hit'); fin ? sfx.taiko(k) : sfx.call(k);
    if (k === 2) { retrigger($('.rays'), 'on'); flash(); sub('Jan! Ken! Pon!'); if (fin) retrigger(s, 'shake'); }
  }, k * gap));
  later(() => { cur.calling = false; cur.judging = true; s.classList.add('judging'); matchHint(); updateUI(); jkpMusic.level(1, .8); }, fin ? 2 * gap + 900 : 1900);
  updateUI();
}
function result(p) {
  if (cur.scene !== 'match' || cur.calling || cur.finished || !cur.judging) return;
  const s = $('#s-match'), r = $('#roundResult');
  cur.judging = false; s.classList.remove('judging', 'calling');
  $('#jkpWord').textContent = ''; $('#jkpSub').textContent = '';
  if (p < 0) {
    r.innerHTML = 'DRAW<small>あいこでしょ!</small>';
    sfx.draw(); sub('Draw! Again!');
  } else {
    cur.score[p]++; cur.rounds.push(p);
    r.innerHTML = `${esc(cur.players[p].name)}<small>ROUND ${cur.rounds.length} · WIN</small>`;
    sfx.win(); flash();
    if (cur.score[p] >= 2) { cur.finished = true; later(() => goto('winner'), 2200); }
    renderMatch();
  }
  retrigger(r, 'show');
  s.classList.add('resulting');
  later(() => s.classList.remove('resulting'), 1800);
  matchHint(); updateUI();
}
function undo() {
  if (cur.scene !== 'match' || !cur.rounds.length || cur.calling) return;
  clearTimers();
  const p = cur.rounds.pop(); cur.score[p]--; cur.finished = false;
  // The winner was already written to history: drop that entry so the replayed result is recorded instead.
  if (cur.recorded) {
    if (history.length && history[history.length - 1].game === gameNo) history.pop();
    cur.recorded = false; save();
  }
  const s = $('#s-match'), r = $('#roundResult');
  s.classList.remove('resulting'); r.classList.remove('show');
  renderMatch(); matchHint(); updateUI();
  toast('Đã huỷ kết quả hiệp vừa ghi.');
}
$$('.mwin').forEach(b => b.addEventListener('click', () => result(+b.dataset.p)));
$('.mdraw').addEventListener('click', () => result(-1));

/* ======================= Small Gift =======================
   Flow per gift: Space draws a random name → that person picks a box on stage →
   the operator clicks the box (or types its number + Enter) → the name goes into that box. */
const giftWonIds = () => { const s = new Set(giftSlots.filter(Boolean).map(g => g.id)); if (giftPending) s.add(giftPending.id); return s; };
const giftLeft = () => { let n = 0; for (let i = 0; i < opts.giftCount; i++) if (!giftSlots[i]) n++; return n; };
function giftPool() { const won = giftWonIds(); return guests.filter(g => !won.has(g.id) && !giftAbsent.has(g.id)); }
function boardLayout(n) {
  // pick the column count that leaves the fewest empty cells, then closest to a wide 2.4:1 grid
  let best = null;
  for (let c = 1; c <= Math.min(8, n); c++) {
    const rows = Math.ceil(n / c), empty = rows * c - n, score = empty * 10 + Math.abs(c - Math.sqrt(n * 2.4));
    if (!best || score < best.score) best = { c, rows, score };
  }
  const gap = 18, W = 1600, H = 470;
  const tw = Math.min(340, (W - gap * (best.c - 1)) / best.c);
  const th = Math.min(160, (H - gap * (best.rows - 1)) / best.rows);
  return { cols: best.c, tw, th };
}
function tileHTML(i) {
  return `<div class="gtile" data-i="${i}"><span class="gno">${pad(i + 1)}</span><div class="gicon"><i></i><i></i></div><div class="gname"></div><div class="gnum"></div></div>`;
}
function fillTile(t, g) {
  t.classList.toggle('opened', !!g);
  t.querySelector('.gname').textContent = g ? g.name : '';
  t.querySelector('.gnum').textContent = g ? 'No.' + g.no : '';
  if (g) fitText(t.querySelector('.gname'), Math.min(30, Math.round(t.clientHeight * .22)), 14);
}
function showDrawn(g, line) {
  const nm = $('#gdName');
  nm.classList.remove('idle'); nm.textContent = g.name;
  $('#gdNum').textContent = 'No.' + g.no + (g.note ? ' · ' + g.note : '') + (line ? ' · ' + line : '');
}
function renderBoard() {
  const n = opts.giftCount, b = $('#gBoard'), L = boardLayout(n);
  b.style.setProperty('--cols', L.cols); b.style.setProperty('--tw', L.tw + 'px'); b.style.setProperty('--th', L.th + 'px');
  b.innerHTML = Array.from({ length: n }, (_, i) => tileHTML(i)).join('');
  $$('.gtile').forEach((t, i) => fillTile(t, giftSlots[i]));
  const d = $('#gDraw'), nm = $('#gdName');
  d.classList.remove('spinning', 'locked');
  const left = giftLeft();
  if (giftPending) { d.classList.add('locked'); showDrawn(giftPending, 'Mời chọn 1 hộp quà'); }
  else if (left) { nm.textContent = 'Nhấn Space để quay tên'; nm.classList.add('idle'); $('#gdNum').textContent = `Còn ${giftPool().length} người chưa nhận quà`; }
  else { nm.textContent = 'CONGRATULATIONS · おめでとう'; nm.classList.remove('idle'); $('#gdNum').textContent = `Đã trao đủ ${n} phần quà`; }
  $('#gLeft').textContent = `${left} / ${n} GIFTS LEFT`;
  giftShown = -1;
  giftPickUI();
}
// While someone is choosing: empty boxes are clickable, the typed number is shown in the GIFT badge.
function giftPickUI() {
  const picking = !!giftPending && !cur.busy;
  $('#s-gboard').classList.toggle('picking', picking);
  const typed = +giftTyped;
  $$('.gtile').forEach((t, i) => t.classList.toggle('chosen', picking && typed === i + 1));
  const slot = $('#gdSlot');
  slot.textContent = picking ? (giftTyped ? pad(giftTyped) : '?') : giftShown >= 0 ? pad(giftShown + 1) : '--';
  slot.classList.toggle('ask', picking && !giftTyped);
}
function giftHint() {
  if (cur.scene !== 'gboard') return;
  if (giftPending) hint('Bấm vào hộp quà người trúng chọn · hoặc gõ số rồi <kbd>Enter</kbd> · <kbd>Backspace</kbd> người vắng, quay tên khác');
  else if (giftLeft()) hint('<kbd>Space</kbd> quay tên' + (giftOrder.length ? ' · <kbd>Backspace</kbd> người vừa nhận quà vắng mặt' : ''));
  else hint('<kbd>Space</kbd> sang Jankenpon');
}
function tileCenter(t) {
  const s = stage.getBoundingClientRect(), r = t.getBoundingClientRect(), k = s.width / 1920;
  return [(r.left + r.width / 2 - s.left) / k, (r.top + r.height / 2 - s.top) / k];
}
function giftDraw() {
  if (cur.busy || cur.scene !== 'gboard') return;
  if (giftPending) { toast(`${giftPending.name} chưa chọn hộp quà. Bấm vào hộp quà, hoặc gõ số rồi Enter.`); return; }
  const n = opts.giftCount;
  if (!giftLeft()) { toast(`Đã trao đủ ${n} phần quà. Muốn quay lại từ đầu thì nhấn S → "Làm lại bảng Lucky Draw".`); return; }
  const pool = giftPool();
  if (!pool.length) { toast('Không còn ai chưa nhận quà. Nhấn S để thêm khách mời.'); return; }
  const pick = pool[rand(pool.length)];
  const d = $('#gDraw'), nm = $('#gdName'), num = $('#gdNum');
  d.classList.remove('locked'); d.classList.add('spinning'); nm.classList.remove('idle');
  giftTyped = ''; giftShown = -1; cur.busy = true; giftPickUI(); hint(''); sub(''); music.duck(true);
  const show = g => { nm.textContent = g.name; num.textContent = 'No.' + g.no + (g.note ? ' · ' + g.note : ''); retrigger(nm, 'jump'); };
  const dur = 2600 + Math.random() * 500, t0 = performance.now();
  let last = null;
  const tick = () => {
    const p = Math.min((performance.now() - t0) / dur, 1);
    if (p >= 1) return land();
    let g;
    if (pool.length === 1) g = pool[0]; else do { g = pool[rand(pool.length)]; } while (g === last);
    last = g; show(g); sfxSoft.tick(p);
    setTimeout(tick, 34 + Math.pow(p, 2.4) * 400);
  };
  const land = () => {
    d.classList.remove('spinning'); void d.offsetWidth; d.classList.add('locked');
    flash(); sfxSoft.lock();
    giftPending = pick; save(); music.duck(false);
    showDrawn(pick, 'Mời chọn 1 hộp quà'); retrigger(nm, 'jump');
    sub('Pick your gift!');
    cur.busy = false; giftPickUI(); giftHint(); updateUI();
  };
  tick(); updateUI();
}
// Put the pending person into box i (0-based).
function giftAssign(i) {
  if (cur.busy || cur.scene !== 'gboard' || !giftPending) return;
  const n = opts.giftCount;
  if (!(i >= 0 && i < n)) { toast(`Không có hộp quà số ${pad(i + 1)}. Chọn từ 01 đến ${pad(n)}.`); giftTyped = ''; giftPickUI(); updateUI(); return; }
  if (giftSlots[i]) { toast(`Hộp quà ${pad(i + 1)} đã thuộc về ${giftSlots[i].name}. Mời chọn hộp khác.`); giftTyped = ''; giftPickUI(); updateUI(); return; }
  const g = giftPending, tile = $$('.gtile')[i];
  giftSlots[i] = g; giftOrder.push(i); giftPending = null; giftTyped = ''; giftShown = i; save();
  fillTile(tile, g); retrigger(tile, 'pop'); sfxSoft.win();
  const [x, y] = tileCenter(tile); confettiBurst(x, y, 50);
  showDrawn(g, `nhận hộp quà số ${pad(i + 1)}`);
  const left = giftLeft();
  $('#gLeft').textContent = `${left} / ${n} GIFTS LEFT`;
  sub(''); giftPickUI(); giftHint(); updateUI();
  if (!left) later(giftFinale, 900);
}
function giftType(digit) {
  if (cur.busy || cur.scene !== 'gboard' || !giftPending) return;
  giftTyped = (giftTyped + digit).replace(/^0+/, '').slice(-2);
  giftPickUI(); sfxSoft.pop();
}
function giftConfirmTyped() {
  if (!giftTyped) { toast('Bấm vào hộp quà người trúng chọn, hoặc gõ số hộp rồi nhấn Enter.'); return; }
  giftAssign(+giftTyped - 1);
}
$('#gBoard').addEventListener('click', e => {
  const t = e.target.closest('.gtile'); if (!t) return;
  ac(); giftAssign(+t.dataset.i);
});
function giftFinale() {
  if (cur.scene !== 'gboard' || giftLeft()) return;
  $('#s-gboard').classList.add('complete');
  const nm = $('#gdName');
  nm.textContent = 'CONGRATULATIONS · おめでとう'; retrigger(nm, 'jump');
  $('#gdNum').textContent = `Đã trao đủ ${opts.giftCount} phần quà`;
  music.duck(true); later(() => music.duck(false), 2600);
  sfxSoft.fanfare(); confettiBurst(960, 480, 160); confettiRain();
  sub('Congratulations to all our winners!');
  giftHint();
  updateUI();
}
// Absent: if someone is waiting to choose, skip them; otherwise take back the box given out last.
// Either way the absent person is left out of Small Gift and a new name is drawn.
async function giftRedraw() {
  if (cur.busy || cur.scene !== 'gboard') return;
  if (giftPending) {
    const p = giftPending; giftAbsent.add(p.id); giftPending = null; giftTyped = ''; save();
    toast(`Bỏ qua ${p.name} (vắng mặt), đang quay tên khác…`);
  } else if (giftOrder.length) {
    // Taking back a gift already handed out can't be undone, so a stray Backspace must not do it silently.
    const last = giftOrder[giftOrder.length - 1], who = giftSlots[last];
    if (!await ask(`Thu hồi hộp quà ${pad(last + 1)} của ${who ? who.name : '(trống)'} (vắng mặt) và quay tên khác?`)) return;
    if (cur.busy || cur.scene !== 'gboard' || giftPending || giftOrder[giftOrder.length - 1] !== last) return; // state moved on while asking
    const i = giftOrder.pop(), p = giftSlots[i];
    giftSlots[i] = null; if (p) giftAbsent.add(p.id); save();
    toast(`Bỏ qua ${p ? p.name : ''} (vắng mặt), hộp quà ${pad(i + 1)} trống lại. Đang quay tên khác…`);
  } else return;
  $('#s-gboard').classList.remove('complete');
  renderBoard();
  giftDraw();
}
function switchMode() {
  if (cur.busy) return;
  // Leaving a finished gift board is the show's hand-off to the big prize: play the power cut.
  if (mode === 'gift' && cur.scene === 'gboard' && !giftLeft()) return mikoClip();
  mode = mode === 'gift' ? 'jkp' : 'gift'; save();
  goto(order()[0]);
}

/* Small Gift → Jankenpon "power cut"
   0–0.8s   pastel freezes and drains, sound tape-stops
   0.8–2.2s total black, only the LIVE dot, two heartbeats (1.0s, 1.6s)
   2.2s     on the next beat: slash + BOOM, neon Jankenpon flickers on.
   Uses plain setTimeout because goto() clears the `later` timers. */
function powerCut() {
  cur.busy = true; updateUI(); hint(''); sub('');
  const bo = $('#blackout');
  music.stop(.7); sfx.tapeStop(); sfx.heart(1.0); sfx.heart(1.6);
  stage.classList.add('tapestop');
  setTimeout(() => {
    bo.classList.add('on'); stage.classList.remove('tapestop');
    mode = 'jkp'; save(); updateUI(); // dark stage swaps in behind the black
  }, 800);
  setTimeout(() => {
    cur.busy = false;
    goto('intro');
    bo.classList.remove('on');
    sfx.boom(); flash();
    setTimeout(sfx.buzz, 1150); // in step with the neon title flickering on
  }, 2200);
}

/* Lucky Draw → Jankenpon: four clips played back to back
   video/miko-a.mp4           15s datamosh breakdown of the board
   video/miko-b.mp4           20s crack, hands, Miko's speech, "JANKENPON!"
   video/datamosh.mp4          5s datamosh bridge from Miko's last frame to the gameplay intro's first frame
   video/jankenpon-intro.mp4  30s gameplay introduction, ends on "GAME START"
   0–0.7s the real board glitches (CSS) while the Lucky Draw groove cuts out, then the clips in order
   (each one is preloaded and starts on the previous one's last frame, so the joins are invisible). Esc skips to the end.
   If a clip is missing or cannot play, the old power cut runs instead. */
let clipEnd = null;
function mikoClip() {
  const clips = ['#mikoClipA', '#mikoClipB', '#mikoClipC', '#mikoClipD'].map(id => $(id));
  if (clips.some(v => !v || v.error || (v.readyState === 0 && v.networkState === 3))) return powerCut();
  cur.busy = true; updateUI(); hint(''); sub('');
  music.stop(.2); sfx.glitch();
  document.body.classList.add('clip-glitch');
  let done = false;
  const stopAll = () => clips.forEach(v => { v.pause(); v.onended = null; v.classList.remove('on'); });
  clipEnd = () => {
    if (done) return; done = true; clipEnd = null;
    stopAll(); document.body.classList.remove('clip-glitch');
    mode = 'jkp'; save();
    cur.busy = false;
    goto('intro');
    sfx.boom(); flash();
    setTimeout(sfx.buzz, 1150);
  };
  const fail = () => { if (done) return; done = true; clipEnd = null; stopAll(); document.body.classList.remove('clip-glitch'); cur.busy = false; powerCut(); };
  const play = i => {
    if (done) return;
    const v = clips[i];
    v.currentTime = 0; v.muted = muted; v.volume = 1;
    v.onended = i + 1 < clips.length ? () => play(i + 1) : clipEnd;
    v.play().then(() => {
      v.classList.add('on');
      if (i) clips[i - 1].classList.remove('on'); // swap only once the next clip has a frame up
    }).catch(fail);
  };
  setTimeout(() => {
    if (done) return;
    document.body.classList.remove('clip-glitch');
    play(0);
  }, 700);
}

/* ======================= Flow actions ======================= */
function action() {
  switch (cur.scene) {
    case 'gboard': if (giftPending) giftConfirmTyped(); else if (giftLeft()) giftDraw(); else switchMode(); break;
    case 'select': {
      if (cur.busy) return;
      const i = !cur.players[0] ? 0 : !cur.players[1] ? 1 : -1;
      if (i >= 0) spin(i); else step(1);
      break;
    }
    case 'ready':
      if (!$('#s-ready').classList.contains('go')) { clearTimers(); startGo(); hint('<kbd>Space</kbd> vào trận'); }
      else step(1);
      break;
    case 'match':
      if (cur.finished) { clearTimers(); goto('winner'); } else callJKP();
      break;
    case 'winner': newGame(); break;
    default: step(1);
  }
}
function newGame() {
  if (cur.busy || mode !== 'jkp') return;
  if (cur.scene !== 'intro' && cur.scene !== 'winner' && (cur.players[0] || cur.players[1]) && !cur.recorded) {
    ask('Bỏ ván đang chơi dở và bắt đầu ván mới?').then(ok => ok && resetGame());
    return;
  }
  resetGame();
}
function resetGame() {
  if (cur.recorded || cur.players[0] || cur.players[1]) gameNo++;
  Object.assign(cur, { players: [null, null], score: [0, 0], rounds: [], calling: false, judging: false, finished: false, recorded: false });
  save(); updateUI();
  goto('select');
}

function updateUI() {
  const gift = mode === 'gift';
  $('.hud-game').innerHTML = gift ? `LUCKY DRAW · ${opts.giftCount} GIFTS` : `<span id="gameNo">GAME ${pad(gameNo)}</span> · JANKENPON`;
  $('.side-l').textContent = gift ? 'ラッキードロー' : 'じゃんけんぽん';
  $('.side-r').textContent = gift ? '福引' : '一発勝負';
  $('#modeBtn').textContent = gift ? '✊ Jankenpon' : '🎁 Lucky Draw';
  $('#newGameBtn').hidden = gift;
  const b = $('#actionBtn');
  const label = {
    gintro: 'MỞ BẢNG QUÀ',
    gboard: cur.busy ? (giftLeft() ? 'ĐANG QUAY…' : '…') : giftPending ? (giftTyped ? 'CHỌN HỘP ' + pad(giftTyped) : 'CHỜ CHỌN HỘP') : giftLeft() ? 'QUAY TÊN' : 'SANG JANKENPON ▶',
    intro: 'BẮT ĐẦU',
    select: cur.busy ? 'ĐANG QUAY…' : (!cur.players[0] || !cur.players[1]) ? 'QUAY TÊN' : 'TIẾP',
    rules: 'TIẾP', hands: 'TIẾP', ready: 'VÀO TRẬN',
    match: cur.finished ? 'TRAO GIẢI' : cur.calling ? '…' : 'JAN KEN PON',
    winner: 'VÁN MỚI',
  }[cur.scene] || 'TIẾP';
  b.textContent = label;
  b.disabled = cur.busy || cur.calling;
  $('#respinBtn').disabled = cur.busy || (cur.scene === 'gboard' ? !(giftPending || giftOrder.length) : cur.scene !== 'select' || !cur.players[0]);
  $('#muteBtn').textContent = muted ? '🔇' : '🔊';
  document.body.classList.toggle('clean', !opts.hints);
  document.body.classList.toggle('gift', gift);
  document.body.classList.toggle('final', cur.scene === 'match' && isFinal());
  if (mode === 'jkp') jkpMusic.section(jkpSection());
}

/* ======================= In-page confirm ======================= */
const askEl = $('#ask');
function ask(msg) {
  return new Promise(resolve => {
    $('#askMsg').textContent = msg; askEl.hidden = false; $('#askYes').focus();
    const done = v => { askEl.hidden = true; $('#askYes').onclick = $('#askNo').onclick = null; resolve(v); };
    $('#askYes').onclick = () => done(true);
    $('#askNo').onclick = () => done(false);
  });
}

/* ======================= Settings panel ======================= */
const panel = $('#settings');
function openSettings(open = panel.hidden) {
  // Changing the guest list or the gift count under a running draw would leave the board out of step with it.
  if (open && cur.busy) { toast('Đang quay, chờ xong rồi mở cài đặt nhé.'); return; }
  panel.hidden = !open;
  if (open) {
    $('#guestText').value = guestText.trim();
    $('#optExclude').checked = opts.exclude;
    $('#optRules').checked = opts.rules;
    $('#optGiftCount').value = opts.giftCount;
    renderStats();
  }
}
function renderStats() {
  const avail = available().length;
  $('#stats').innerHTML = `<div><b>${guests.length}</b><small>KHÁCH MỜI</small></div><div><b>${avail}</b><small>JANKENPON CÒN QUAY</small></div><div><b>${opts.giftCount - giftLeft()}/${opts.giftCount}</b><small>LUCKY DRAW ĐÃ TRAO</small></div>`;
  $('#history').innerHTML = history.slice().reverse().map(h =>
    `<li value="${h.game}"><b>${esc(h.winner)}</b> thắng ${h.score} · ${esc(h.p1)} vs ${esc(h.p2)} <small>(${h.at})</small></li>`).join('');
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
$('#applyGuests').addEventListener('click', () => {
  const text = $('#guestText').value, list = parseGuests(text);
  if (!list.length) { toast('Danh sách trống, chưa lưu.'); return; }
  // State is keyed by "number|name": renumbering or renaming someone silently detaches their record, so say so.
  const ids = new Set(list.map(g => g.id));
  const lost = [...new Set([...played, ...absent, ...giftAbsent, ...giftWonIds()])].filter(id => !ids.has(id)).length;
  guestText = text; guests = list; store.set('guestText', text);
  renderStats(); if (cur.scene === 'select') renderSelect(); if (cur.scene === 'gboard') renderBoard();
  toast(lost
    ? `Đã lưu ${list.length} khách mời. Lưu ý: ${lost} người đã chơi / đã trúng / vắng mặt không còn khớp số + tên trong danh sách mới, nên có thể bị quay lại.`
    : `Đã lưu ${list.length} khách mời.`);
});
// Re-read data/guests.js from disk every time (a fresh <script> with a cache-busting query), so edits to the
// file show up without reloading the page and never come from the browser cache. Works from file:// too.
$('#loadDefault').addEventListener('click', () => {
  const sc = document.createElement('script');
  sc.src = 'data/guests.js?t=' + Date.now();
  sc.onload = () => {
    sc.remove();
    const text = (window.GUEST_LIST || '').trim();
    $('#guestText').value = text;
    toast(`Đã nạp ${parseGuests(text).length} người từ data/guests.js, nhấn "Lưu danh sách" để dùng.`);
  };
  sc.onerror = () => { sc.remove(); toast('Không đọc được data/guests.js.'); };
  document.head.appendChild(sc);
});
$('#guestFile').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => { $('#guestText').value = String(r.result).replace(/^﻿/, ''); toast(`Đã đọc ${f.name}, kiểm tra rồi nhấn "Lưu danh sách".`); };
  r.readAsText(f, 'utf-8'); e.target.value = '';
});
$('#optExclude').addEventListener('change', e => { opts.exclude = e.target.checked; save(); renderStats(); });
$('#optRules').addEventListener('change', e => { opts.rules = e.target.checked; save(); });
$('#resetPlayed').addEventListener('click', async () => { if (!await ask('Cho tất cả khách mời được quay lại từ đầu?')) return; played.clear(); absent.clear(); save(); renderStats(); if (cur.scene === 'select') renderSelect(); toast('Mọi người đều có thể được quay lại.'); });
$('#optGiftCount').addEventListener('change', e => {
  const v = Math.round(+e.target.value);
  const filled = giftSlots.filter(Boolean).length;
  if (!(v >= 1 && v <= 60)) { e.target.value = opts.giftCount; toast('Số phần quà phải từ 1 đến 60.'); return; }
  if (giftSlots.slice(v).some(Boolean)) { e.target.value = opts.giftCount; toast(`Đã trao ${filled} phần quà, không giảm xuống ${v} được. Hãy làm lại bảng trước.`); return; }
  if (giftPending && v <= giftSlots.slice(0, v).filter(Boolean).length) { e.target.value = opts.giftCount; toast(`${giftPending.name} đang chờ chọn hộp quà, không giảm xuống ${v} được.`); return; }
  opts.giftCount = v; giftSlots = giftSlots.slice(0, v); giftOrder = giftOrder.filter(i => i < v); save(); renderStats();
  if (cur.scene === 'gboard' || cur.scene === 'gintro') goto(cur.scene, false);
  toast(`Lucky Draw: ${v} phần quà.`);
});
$('#resetGift').addEventListener('click', async () => {
  if (!await ask('Xoá toàn bộ người đã trúng Lucky Draw và làm lại bảng quà từ đầu?')) return;
  giftSlots = []; giftAbsent.clear(); giftPending = null; giftOrder = []; giftTyped = ''; save(); renderStats();
  if (cur.scene === 'gboard') goto('gboard', false);
  toast('Đã làm lại bảng Lucky Draw.');
});
$('#clearHistory').addEventListener('click', async () => { if (!await ask('Xoá toàn bộ lịch sử và đặt lại số ván về 01?')) return; history = []; gameNo = 1; save(); renderStats(); updateUI(); });

/* ======================= Controls & keyboard ======================= */
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
const cmds = {
  prev: () => step(-1), next: () => step(1), action, newgame: newGame, mode: switchMode,
  respin: () => cur.scene === 'gboard' ? giftRedraw() : respin(),
  mute: () => { muted = !muted; store.set('muted', muted); $$('.miko-clip').forEach(v => { v.muted = muted; }); updateUI(); syncMusic(); },
  full: fullscreen, settings: () => openSettings(),
};
// js/jkp-track.js loads in the background so the page starts without waiting for it.
addEventListener('jkptrack', () => { if (actx) jkpMusic.resume(); });
// Any click or tap unlocks audio (browsers block sound until the first user gesture).
addEventListener('pointerdown', () => { ac(); jkpMusic.resume(); }, true);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-cmd]'); if (!b) return;
  cmds[b.dataset.cmd]?.(); b.blur();
});
document.addEventListener('keydown', e => {
  if (!askEl.hidden) { if (e.key === 'Escape') $('#askNo').click(); return; }
  if (!panel.hidden) { if (e.key === 'Escape') openSettings(false); return; }
  if (clipEnd) { if (e.key === 'Escape') clipEnd(); e.preventDefault(); return; } // Miko's clip is playing
  if (e.target.matches('input, textarea')) return;
  if (e.repeat) return; // a held key must not run through scenes or mark several people absent
  ac(); jkpMusic.resume();
  const k = e.key;
  if (k === ' ' || k === 'Enter') { e.preventDefault(); action(); }
  else if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); step(1); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); step(-1); }
  else if (cur.scene === 'gboard' && /^\d$/.test(k)) { giftType(k); updateUI(); }
  else if (k === '1') result(0);
  else if (k === '2') result(1);
  else if (k === '0') result(-1);
  // While a gift number is being typed, Backspace/Escape edit the number instead of marking the winner absent.
  else if ((k === 'Backspace' || k === 'Escape') && cur.scene === 'gboard' && giftTyped) { e.preventDefault(); giftTyped = k === 'Escape' ? '' : giftTyped.slice(0, -1); giftPickUI(); updateUI(); }
  else if (k === 'Backspace') { e.preventDefault(); cmds.respin(); }
  else if (/^[gG]$/.test(k)) switchMode();
  else if (/^[uU]$/.test(k)) undo();
  else if (/^[nN]$/.test(k)) newGame();
  else if (/^[fF]$/.test(k)) fullscreen();
  else if (/^[mM]$/.test(k)) cmds.mute();
  else if (/^[sS]$/.test(k)) openSettings(true);
  else if (/^[hH]$/.test(k)) { opts.hints = !opts.hints; save(); updateUI(); }
});
let idleT;
const controls = $('#controls');
function wake() { controls.classList.remove('hide'); document.body.style.cursor = ''; clearTimeout(idleT); idleT = setTimeout(() => { if (!controls.matches(':hover')) { controls.classList.add('hide'); document.body.style.cursor = 'none'; } }, 2800); }
addEventListener('mousemove', wake); wake();

/* ======================= Clock ======================= */
function clock() { const d = new Date(); $('#clock').textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; }
setInterval(clock, 1000); clock();

/* ======================= Particles ======================= */
const pc = $('#particles').getContext('2d');
const dust = Array.from({ length: 80 }, () => ({ x: Math.random() * 1920, y: Math.random() * 1080, r: Math.random() * 2.2 + .6, v: Math.random() * .35 + .1, a: Math.random(), s: Math.random() * .02 + .005, k: Math.floor(Math.random() * 6) }));
const cc = $('#confetti').getContext('2d');
let bits = [];
// Small Gift uses round pastel confetti; Jankenpon keeps its gold/red neon strips.
const PASTEL = ['#ff8f7e', '#ffcf5c', '#5ccaa5', '#6db7ff', '#b49cff', '#ff9ac1'];
const piece = (p, a, b) => mode === 'gift'
  ? { c: PASTEL[rand(PASTEL.length)], round: Math.random() < .5, glow: false }
  : { c: Math.random() < p ? a : b, round: false, glow: true };
function confettiBurst(x = 960, y = 360, count = 160) {
  const k = count / 160;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, sp = (Math.random() * 16 + 4) * (.45 + .55 * k);
    bits.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 6, g: .32, r: Math.random() * 7 + 3, rot: Math.random() * 6, vr: (Math.random() - .5) * .3, life: 1, decay: .004 + Math.random() * .004, ...piece(.7, '#ffc23d', '#ff4d64') });
  }
}
function confettiRain() {
  let n = 0;
  const id = setInterval(() => {
    if ((cur.scene !== 'winner' && cur.scene !== 'gboard') || ++n > 60) return clearInterval(id);
    for (let i = 0; i < 4; i++) bits.push({ x: Math.random() * 1920, y: -20, vx: (Math.random() - .5) * 2, vy: Math.random() * 2 + 2, g: .04, r: Math.random() * 6 + 3, rot: Math.random() * 6, vr: (Math.random() - .5) * .2, life: 1, decay: .003, ...piece(.7, '#ffd76a', '#ff6b81') });
  }, 80);
}
// Neon glow drawn once into a small sprite: drawImage is far cheaper than shadowBlur on every dot.
const glowDot = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,60,85,.9)'); grd.addColorStop(.35, 'rgba(255,31,61,.45)'); grd.addColorStop(1, 'rgba(255,31,61,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 32, 32); return c;
})();
// Frame pacing: the dust is slow, so ~30fps is plenty; confetti gets ~60fps while it is flying.
// Motion is scaled by elapsed time, so speeds look the same on 60Hz and 120Hz screens.
let lastFrame = 0, confettiDrawn = false;
function frame(now) {
  requestAnimationFrame(frame);
  if (cur.scene !== 'winner' && cur.scene !== 'gboard') bits = [];
  const busy = bits.length > 0;
  if (now - lastFrame < (busy ? 15 : 32)) return;
  const dt = lastFrame ? Math.min(4, (now - lastFrame) / 16.67) : 1;
  lastFrame = now;

  pc.clearRect(0, 0, 1920, 1080);
  const soft = mode === 'gift';
  // power cut freezes the dust; the final round slows it right down
  const frozen = stage.classList.contains('tapestop'), pace = (document.body.classList.contains('final') ? .3 : 1) * dt;
  for (const d of dust) {
    if (!frozen) { d.y -= d.v * pace; d.a += d.s * pace; if (d.y < -10) { d.y = 1090; d.x = Math.random() * 1920; } }
    const o = .25 + Math.abs(Math.sin(d.a)) * .55;
    if (soft) {
      // slow pastel bubbles drifting up, a little wobble, no glow
      pc.globalAlpha = o * .55; pc.fillStyle = PASTEL[d.k];
      pc.beginPath(); pc.arc(d.x + Math.sin(d.a) * 12, d.y, d.r * 4, 0, 7); pc.fill();
    } else {
      const R = d.r + 7;
      pc.globalAlpha = o * .6; pc.drawImage(glowDot, d.x - R, d.y - R, R * 2, R * 2);
      pc.fillStyle = `rgba(255,60,85,${o})`;
      pc.beginPath(); pc.arc(d.x, d.y, d.r, 0, 7); pc.fill();
    }
  }
  pc.globalAlpha = 1;

  if (!busy && !confettiDrawn) return; // nothing on the confetti layer: skip clearing it
  cc.clearRect(0, 0, 1920, 1080);
  bits = bits.filter(b => b.life > 0 && b.y < 1120);
  const drag = Math.pow(.99, dt);
  for (const b of bits) {
    b.vy += b.g * dt; b.vx *= drag; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; b.life -= b.decay * dt;
    const a = Math.max(0, Math.min(1, b.life * 1.5));
    cc.setTransform(1, 0, 0, 1, b.x, b.y); cc.rotate(b.rot); cc.fillStyle = b.c;
    if (b.round) { cc.globalAlpha = a; cc.beginPath(); cc.arc(0, 0, b.r * .55, 0, 7); cc.fill(); }
    else {
      if (b.glow) { cc.globalAlpha = a * .3; cc.fillRect(-b.r * .8, -b.r * .55, b.r * 1.6, b.r * 1.1); } // cheap halo instead of shadowBlur
      cc.globalAlpha = a; cc.fillRect(-b.r / 2, -b.r / 4, b.r, b.r / 2);
    }
  }
  cc.setTransform(1, 0, 0, 1, 0, 0); cc.globalAlpha = 1;
  confettiDrawn = bits.length > 0;
}
requestAnimationFrame(frame);

/* ======================= Boot ======================= */
updateUI();
if (mode === 'gift') music.prepare();
goto(order()[0], false);
if (!guests.length) toast('Chưa có danh sách khách mời. Nhấn S để thêm.');
})();
