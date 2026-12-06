// RigForge Tuner – web version.
// A port of the Android app (PitchDetector.kt, Tuning.kt, Chime.kt, TunerScreen.kt, IntonationScreen.kt).
'use strict';

// =====================================================================================
// Pitch detection: YIN on a ~12 kHz copy of the input, plus the stabiliser and pluck
// detection from the Android version.
// =====================================================================================
class PitchDetector {
  constructor() {
    this.WINDOW = 1024; this.MAX_TAU = 480; this.HOP = 256;
    this.HISTORY = 5; this.AGREE_CENTS = 35; this.ONSET_BLANK = 4;
    this.quietRms = 0.004;
    this.ring = new Float32Array(this.WINDOW);
    this.frame = new Float32Array(this.WINDOW);
    this.diff = new Float32Array(this.MAX_TAU + 2);
    this.history = []; this.frequency = 0; this.level = 0; this.onsets = 0;
    this.prepare(48000);
  }
  prepare(sr) {
    this.decimation = Math.max(1, Math.round(sr / 12000));
    this.rate = sr / this.decimation;
    this.ring.fill(0); this.pos = 0; this.hop = 0; this.accCount = 0;
    this.acc = 0; this.lp1 = 0; this.lp2 = 0;
    this.frequency = 0; this.level = 0; this.history = [];
    this.silentFrames = 0; this.prevRms = 0; this.blankFrames = 0;
  }
  push(d) {
    for (let i = 0; i < d.length; i++) {
      // gentle low-pass, then average down to ~12 kHz
      this.lp1 += 0.25 * (d[i] - this.lp1);
      this.lp2 += 0.25 * (this.lp1 - this.lp2);
      this.acc += this.lp2;
      if (++this.accCount === this.decimation) {
        this.ring[this.pos] = this.acc / this.decimation;
        this.pos = (this.pos + 1) % this.WINDOW;
        this.acc = 0; this.accCount = 0;
        if (++this.hop >= this.HOP) { this.hop = 0; this.analyse(); }
      }
    }
  }
  analyse() {
    const W = this.WINDOW, M = this.MAX_TAU, f = this.frame, diff = this.diff;
    let energy = 0;
    for (let j = 0; j < W; j++) { const v = this.ring[(this.pos + j) % W]; f[j] = v; energy += v * v; }
    const rms = Math.sqrt(energy / W);
    this.level = rms;
    if (rms < this.quietRms) { this.prevRms = rms; this.accept(0); return; }

    // a new pluck: skip ~85 ms so the pick attack isn't measured
    const onset = this.prevRms < this.quietRms || rms > this.prevRms * 2;
    this.prevRms = rms;
    if (onset) { this.blankFrames = this.ONSET_BLANK; this.history = []; this.onsets++; }
    if (this.blankFrames > 0) { this.blankFrames--; return; }

    const w = W - M;
    diff[0] = 1;
    let running = 0;
    for (let tau = 1; tau <= M; tau++) {
      let sum = 0;
      for (let j = 0; j < w; j++) { const delta = f[j] - f[j + tau]; sum += delta * delta; }
      running += sum;
      diff[tau] = running > 0 ? sum * tau / running : 1;   // cumulative mean normalised
    }
    const minTau = Math.max(2, Math.floor(this.rate / 1200));
    let best = -1;
    for (let tau = minTau; tau < M; tau++) {
      if (diff[tau] < 0.15) {
        while (tau + 1 < M && diff[tau + 1] < diff[tau]) tau++;
        best = tau; break;
      }
    }
    if (best < 0) {   // no clear dip: take the deepest if it's still reasonably periodic
      let minVal = 1;
      for (let t = minTau; t < M; t++) if (diff[t] < minVal) { minVal = diff[t]; best = t; }
      if (minVal > 0.3) best = -1;
    }
    if (best < 0) { this.accept(0); return; }
    const a = diff[best - 1], b = diff[best], c = diff[best + 1];
    const denom = a - 2 * b + c;
    const shift = Math.abs(denom) > 1e-9 ? 0.5 * (a - c) / denom : 0;
    this.accept(this.rate / (best + Math.max(-1, Math.min(1, shift))));
  }
  // only lets a pitch through when most of the last few readings agree
  accept(raw) {
    if (raw <= 0) {
      if (++this.silentFrames >= 6) { this.history = []; this.frequency = 0; }
      return;
    }
    this.silentFrames = 0;
    this.history.push(raw);
    if (this.history.length > this.HISTORY) this.history.shift();
    if (this.history.length < 3) return;
    const sorted = [...this.history].sort((x, y) => x - y);
    const median = sorted[Math.floor(sorted.length / 2)];
    const agreeing = this.history.filter(v => Math.abs(1200 * Math.log2(v / median)) < this.AGREE_CENTS);
    if (agreeing.length >= 3) this.frequency = agreeing.reduce((s, v) => s + v, 0) / agreeing.length;
  }
}

// =====================================================================================
// Tunings (same list and parser as RigForge)
// =====================================================================================
const PRESETS = [
  { name: 'Chromatic (any note)', notes: [] },
  { name: 'E Standard', notes: [40, 45, 50, 55, 59, 64] },
  { name: 'Eb Standard (half step down)', notes: [39, 44, 49, 54, 58, 63], flats: true },
  { name: 'D Standard', notes: [38, 43, 48, 53, 57, 62] },
  { name: 'C Standard', notes: [36, 41, 46, 51, 55, 60] },
  { name: 'B Standard', notes: [35, 40, 45, 50, 54, 59] },
  { name: 'Drop D', notes: [38, 45, 50, 55, 59, 64] },
  { name: 'Drop C#', notes: [37, 44, 49, 54, 58, 63] },
  { name: 'Drop C', notes: [36, 43, 48, 53, 57, 62] },
  { name: 'Drop B', notes: [35, 42, 47, 52, 56, 61] },
  { name: 'DADGAD', notes: [38, 45, 50, 55, 57, 62] },
  { name: 'Open G', notes: [38, 43, 50, 55, 59, 62] },
  { name: 'Open D', notes: [38, 45, 50, 54, 57, 62] },
  { name: 'Open E', notes: [40, 47, 52, 56, 59, 64] },
  { name: 'Open A', notes: [40, 45, 52, 57, 61, 64] },
  { name: 'Open C', notes: [36, 43, 48, 55, 60, 64] },
  { name: '7-String Standard', notes: [35, 40, 45, 50, 55, 59, 64] },
  { name: 'Bass Standard (4-string)', notes: [28, 33, 38, 43] },
  { name: 'Bass Drop D (4-string)', notes: [26, 33, 38, 43] },
];
const GROUPS = [['Standard', [1, 2, 3, 4, 5]], ['Drop', [6, 7, 8, 9]], ['Open & alternate', [10, 11, 12, 13, 14, 15]], ['7-string & bass', [16, 17, 18]]];
const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

function noteName(midi, withOctave = false, flats = false) {
  const n = (flats ? FLATS : SHARPS)[((midi % 12) + 12) % 12];
  return withOctave ? n + (Math.floor(midi / 12) - 1) : n;
}
function parseTuning(text) {
  const s = text.replace(/♯/g, '#').replace(/♭/g, 'b').trim();
  if (!s) return { error: 'Type the notes from the lowest string to the highest, e.g. D A D G B E' };
  const base = [9, 11, 0, 2, 4, 5, 7];   // A B C D E F G
  const out = []; let i = 0, prev = -1;
  while (i < s.length) {
    const c = s[i];
    if (' ,-/|'.includes(c)) { i++; continue; }
    const up = c.toUpperCase();
    if (up < 'A' || up > 'G') return { error: `"${c}" isn't a note name. Use A-G, with # or b for sharps and flats.` };
    let pc = base[up.charCodeAt(0) - 65]; i++;
    if (s[i] === '#') { pc++; i++; } else if (s[i] === 'b') { pc--; i++; }
    let octave = null;
    const m = /^-?\d+/.exec(s.slice(i));
    if (m && !(m[0].startsWith('-') && m[0].length === 1)) { octave = parseInt(m[0], 10); i += m[0].length; }
    let midi;
    if (octave !== null) midi = (octave + 1) * 12 + pc;
    else if (prev < 0) { midi = 40 + ((((pc - 4) % 12) + 18) % 12) - 6; if (midi > 45) midi -= 12; }
    else midi = prev + 1 + ((((pc - (prev + 1)) % 12) + 12) % 12);
    if (midi < 16 || midi > 96) return { error: "That note is outside a guitar or bass's range." };
    out.push(midi); prev = midi;
    if (out.length > 12) return { error: "That's more than 12 strings." };
  }
  if (out.length < 2) return { error: 'Give at least two strings, lowest first, e.g. D A D G B E' };
  return { notes: out };
}
const usesFlats = t => /[A-Ga-g]b/.test(t.replace(/♭/g, 'b'));
const formatNotes = (notes, flats) => notes.map(n => noteName(n, false, flats)).join(' ');

// Hz -> nearest string (or note) and cents; sticks with the previous string unless another is clearly closer
function read(hz, tuning, ref, locked, prevString) {
  if (!(hz >= 20 && hz <= 2000)) return { valid: false };
  const midi = 69 + 12 * Math.log2(hz / ref);
  const heard = Math.round(midi);
  let stringIndex = -1, target;
  if (!tuning.notes.length) target = heard;
  else if (locked >= 0 && locked < tuning.notes.length) { stringIndex = locked; target = tuning.notes[locked]; }
  else {
    let best = 1e9, idx = 0;
    tuning.notes.forEach((n, i) => { const d = Math.abs(midi - n); if (d < best) { best = d; idx = i; } });
    if (prevString >= 0 && prevString < tuning.notes.length && prevString !== idx) {
      const pd = Math.abs(midi - tuning.notes[prevString]);
      if (pd - best < 1 && pd < 3) idx = prevString;
    }
    stringIndex = idx; target = tuning.notes[idx];
  }
  return { valid: true, targetNote: target, stringIndex, cents: (midi - target) * 100, heardNote: heard };
}

// =====================================================================================
// Settings (saved in this browser)
// =====================================================================================
const DEFAULTS = {
  preset: 1, customText: 'D A D G B E', customNotes: [38, 45, 50, 55, 59, 64], referenceHz: 440, capo: 0,
  strobe: false, soundOn: true, chime: 'BRIGHT_DING', theme: 0,
  customColours: ['#101418', '#1c232b', '#e8ecf0', '#b57fff'], sensitivity: 0.45, showHz: false,
};
let S;
try { S = Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem('rigforge-tuner') || '{}')); }
catch (e) { S = Object.assign({}, DEFAULTS); }
function save() { try { localStorage.setItem('rigforge-tuner', JSON.stringify(S)); } catch (e) { /* private mode */ } }
const quietRms = () => 0.001 * Math.pow(12, (1 - S.sensitivity) * 0.56 / 0.55);

function baseTuning() {
  if (S.preset >= 0 && S.preset < PRESETS.length) return Object.assign({ flats: false }, PRESETS[S.preset]);
  const flats = usesFlats(S.customText);
  return { name: 'Custom: ' + formatNotes(S.customNotes, flats), notes: S.customNotes, flats };
}
function currentTuning() {
  const t = baseTuning();
  return (S.capo && t.notes.length) ? Object.assign({}, t, { notes: t.notes.map(n => n + S.capo) }) : t;
}

// =====================================================================================
// Themes (RigForge's, plus the tuner's orange)
// =====================================================================================
const THEME_NAMES = ['Tuner Orange', 'Dark', 'Light', 'Midnight Blue', 'Warm Studio', 'Custom'];
const GREEN = '#5fd38a', DARK_GREEN = '#23934f';
const THEMES = [
  { bg: '#121212', panel: '#1e1e1e', border: '#333333', text: '#ffffff', dim: '#6b6b6b', accent: '#ff8a3d', good: '#3ddc84' },
  { bg: '#0f1114', panel: '#1f232a', border: '#252930', text: '#e4e7eb', dim: '#8a919b', accent: '#7fb3d5', good: GREEN },
  { bg: '#eef0f3', panel: '#ffffff', border: '#c9ced6', text: '#1c2026', dim: '#5f6773', accent: '#2f6fb3', good: DARK_GREEN },
  { bg: '#0b1020', panel: '#172040', border: '#1f2a48', text: '#dfe6f5', dim: '#8290b0', accent: '#6ea8ff', good: GREEN },
  { bg: '#15110d', panel: '#262019', border: '#33291f', text: '#efe6da', dim: '#a3968a', accent: '#e0a050', good: GREEN },
];
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgbHex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const lerpHex = (a, b, t) => { const x = hexRgb(a), y = hexRgb(b); return rgbHex(x.map((v, i) => v + (y[i] - v) * t)); };
const luminance = h => { const [r, g, b] = hexRgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
function fromColours(bg, panel, text, accent) {
  return {
    bg, panel, text, accent,
    border: lerpHex(panel, luminance(panel) > 0.5 ? '#000000' : '#ffffff', 0.12),
    dim: lerpHex(text, bg, 0.45),
    good: luminance(bg) < 0.5 ? GREEN : DARK_GREEN,
  };
}
const palette = i => i === 5 ? fromColours(...S.customColours) : THEMES[i] || THEMES[0];
function applyTheme() {
  const p = palette(S.theme), st = document.documentElement.style;
  for (const k of ['bg', 'panel', 'border', 'text', 'dim', 'accent', 'good']) st.setProperty('--' + k, p[k]);
  st.setProperty('color-scheme', luminance(p.bg) < 0.5 ? 'dark' : 'light');
  document.querySelector('meta[name=theme-color]').setAttribute('content', p.bg);
  PAL = p;
}
let PAL = THEMES[0];

// =====================================================================================
// Audio: mic in, chimes and reference tones out
// =====================================================================================
const detector = new PitchDetector();
let ctx = null, running = false, wakeLock = null;

const WORKLET = `
class Capture extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(1024); this.n = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) for (let i = 0; i < ch.length; i++) {
      this.buf[this.n++] = ch[i];
      if (this.n === 1024) { this.port.postMessage(this.buf, [this.buf.buffer]); this.buf = new Float32Array(1024); this.n = 0; }
    }
    return true;
  }
}
registerProcessor('capture', Capture);`;

async function startAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  ctx = new AC();
  await ctx.resume();
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
  });
  const src = ctx.createMediaStreamSource(stream);
  detector.prepare(ctx.sampleRate);
  detector.quietRms = quietRms();
  const sink = ctx.createGain(); sink.gain.value = 0; sink.connect(ctx.destination);
  if (ctx.audioWorklet) {
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
    await ctx.audioWorklet.addModule(url);
    const node = new AudioWorkletNode(ctx, 'capture');
    node.port.onmessage = e => detector.push(e.data);
    src.connect(node); node.connect(sink);
  } else {   // older browsers
    const sp = ctx.createScriptProcessor(1024, 1, 1);
    sp.onaudioprocess = e => detector.push(e.inputBuffer.getChannelData(0));
    src.connect(sp); sp.connect(sink);
  }
  running = true;
  keepAwake();
}
async function keepAwake() {
  try { if ('wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen'); }
  catch (e) { /* not supported or not allowed: fine */ }
}
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.visibilityState === 'visible') { ctx.resume(); keepAwake(); } else ctx.suspend();
});

function playSamples(samples) {
  if (!ctx) return;
  const buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buf.copyToChannel(samples, 0);
  const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination); s.start();
}
const CHIMES = {
  BRIGHT_DING: { label: 'Bright ding', desc: 'The original: two high notes', ms: 320 },
  SOFT_BELL: { label: 'Soft bell', desc: 'A warm, mellow chord', ms: 600 },
  MARIMBA: { label: 'Marimba', desc: 'Two woody notes', ms: 450 },
  GENTLE_POP: { label: 'Gentle pop', desc: 'Short and subtle', ms: 140 },
};
function renderChime(key) {
  const rate = ctx.sampleRate, n = Math.floor(rate * CHIMES[key].ms / 1000), out = new Float32Array(n);
  const note = (freq, startMs, decay, level, partials) => {
    for (let i = Math.floor(rate * startMs / 1000); i < n; i++) {
      const t = (i - Math.floor(rate * startMs / 1000)) / rate;
      let v = 0;
      for (const [mult, amp] of partials) v += amp * Math.sin(2 * Math.PI * freq * mult * t) * Math.exp(-t * decay * mult);
      out[i] += v * Math.min(1, t * 300) * level;
    }
  };
  if (key === 'BRIGHT_DING') {
    note(1568, 0, 14, 0.6, [[1, 1]]);
    const split = Math.floor(n * 2 / 5); out.fill(0, split);
    note(2093, CHIMES[key].ms * 2 / 5, 14, 0.6, [[1, 1]]);
  } else if (key === 'SOFT_BELL') {
    const bell = [[1, 1], [2.76, 0.12]];
    note(523.25, 0, 5, 0.22, bell); note(659.25, 0, 5, 0.18, bell); note(783.99, 0, 5, 0.18, bell);
  } else if (key === 'MARIMBA') {
    const wood = [[1, 1], [4, 0.35], [10, 0.08]];
    note(783.99, 0, 9, 0.3, wood); note(1046.5, 150, 9, 0.3, wood);
  } else note(880, 0, 30, 0.45, [[1, 1], [2, 0.2]]);
  const fade = Math.min(n, Math.floor(rate / 100));
  for (let k = 0; k < fade; k++) out[n - 1 - k] *= k / fade;
  return out;
}
const chimeCache = {};
function playChime(key) { if (!ctx) return; playSamples(chimeCache[key] || (chimeCache[key] = renderChime(key))); }

const REF_MS = 1800;
function playReference(hz) {
  if (!ctx) return;
  const rate = ctx.sampleRate, n = Math.floor(rate * REF_MS / 1000), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / rate; let v = 0;
    for (let k = 1; k <= 8; k++) v += Math.sin(2 * Math.PI * hz * k * t) / k * Math.exp(-t * (0.8 + 0.5 * k));
    out[i] = v * Math.min(1, t * 200) * Math.min(1, (REF_MS / 1000 - t) * 8) * 0.35;
  }
  playSamples(out);
}
const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

// =====================================================================================
// Main screen
// =====================================================================================
const $ = id => document.getElementById(id);
const IN_TUNE_CENTS = 3, HOLD_MS = 600, IN_TUNE_HOLD_MS = 300, CHIME_CENTS = 5, CHIME_RESET_CENTS = 8, STROBE_PX_PER_CENT = 6;

let tuning = currentTuning();
let lockedString = -1, reading = { valid: false }, shownCents = 0, shownHz = 0, lastHeard = -1e9, now = 0;
let inTuneSince = 0, chimedNote = -1, quietUntil = 0, playingString = -1, tuned = new Set();
let strobePhase = 0, lastFrame = 0;
let intonation = null;   // state while the intonation check is open

function tuningChanged() {
  tuning = currentTuning(); tuned = new Set(); lockedString = -1; chimedNote = -1;
  $('tuning-name').textContent = baseTuning().name;
  buildStrings();
}

function buildStrings() {
  const box = $('strings'); box.innerHTML = '';
  tuning.notes.forEach((n, i) => {
    const b = document.createElement('button');
    b.className = 'string'; b.textContent = noteName(n, false, tuning.flats);
    b.addEventListener('click', () => {
      if (lockedString === i) { lockedString = -1; return; }
      lockedString = i;
      playReference(S.referenceHz * Math.pow(2, (tuning.notes[i] - 69) / 12));
      playingString = i; quietUntil = now + REF_MS + 150;
    });
    box.appendChild(b);
  });
  $('strings-area').hidden = tuning.notes.length === 0;
  $('reset-ticks').hidden = tuning.notes.length === 0;
}

// needle geometry (same as the app: ±50 cents over 140 degrees)
const NC = { x: 200, y: 190, r: 175 };
const angleFor = c => (270 + Math.max(-50, Math.min(50, c)) / 50 * 70) * Math.PI / 180;
const pt = (a, r) => [NC.x + r * Math.cos(a), NC.y + r * Math.sin(a)];
function buildNeedle() {
  const svg = $('needle');
  const a1 = pt(angleFor(-50), NC.r), a2 = pt(angleFor(50), NC.r);
  const z1 = pt(angleFor(-IN_TUNE_CENTS), NC.r), z2 = pt(angleFor(IN_TUNE_CENTS), NC.r);
  let ticks = '';
  for (let c = -50; c <= 50; c += 10) {
    const a = angleFor(c), i = pt(a, NC.r - (c === 0 ? 30 : 20)), o = pt(a, NC.r - 9);
    ticks += `<line x1="${i[0]}" y1="${i[1]}" x2="${o[0]}" y2="${o[1]}" class="${c === 0 ? 'tick0' : 'tick'}"/>`;
  }
  svg.innerHTML = `
    <path d="M${a1} A${NC.r},${NC.r} 0 0,1 ${a2}" class="scale"/>
    <path d="M${z1} A${NC.r},${NC.r} 0 0,1 ${z2}" class="zone"/>
    ${ticks}
    <line id="needle-line" x1="${NC.x}" y1="${NC.y}" x2="${NC.x}" y2="${NC.y - NC.r + 6}" class="hand"/>
    <circle id="needle-dot" cx="${NC.x}" cy="${NC.y}" r="9" class="hub"/>`;
}

function drawStrobe(cents, active, colour, dt) {
  const cv = $('strobe'), dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  strobePhase = (strobePhase + (active ? Math.max(-50, Math.min(50, cents)) : 0) * STROBE_PX_PER_CENT * dt) % 2880;
  const rows = 3, gap = 7, rowH = (h - gap * (rows - 1)) / rows, stripe = 18;
  for (let r = 0; r < rows; r++) {
    const top = r * (rowH + gap), speed = 1 << r;
    g.save();
    g.beginPath(); g.roundRect ? g.roundRect(0, top, w, rowH, 6) : g.rect(0, top, w, rowH); g.clip();
    g.fillStyle = PAL.panel; g.fillRect(0, top, w, rowH);
    g.fillStyle = active ? colour : PAL.dim; g.globalAlpha = active ? 1 : 0.4;
    const off = (((strobePhase * speed) % (stripe * 2)) + stripe * 2) % (stripe * 2);
    for (let x = off - stripe * 2; x < w; x += stripe * 2) g.fillRect(x, top, stripe, rowH);
    g.restore();
  }
}

function frame(t) {
  const dt = lastFrame ? Math.min(0.1, (t - lastFrame) / 1000) : 0; lastFrame = t; now = t;
  if (t >= quietUntil) playingString = -1;

  if (running && t >= quietUntil && !intonation) {
    const prev = reading.valid && t - lastHeard < HOLD_MS ? reading.stringIndex : -1;
    const r = read(detector.frequency, tuning, S.referenceHz, lockedString, prev);
    if (r.valid) {
      const newNote = r.targetNote !== reading.targetNote || !reading.valid || t - lastHeard > HOLD_MS;
      shownCents = newNote ? r.cents : shownCents + 0.25 * (r.cents - shownCents);
      if (newNote) { inTuneSince = 0; chimedNote = -1; }
      reading = r; shownHz = detector.frequency; lastHeard = t;
      if (Math.abs(shownCents) <= CHIME_CENTS) {
        if (!inTuneSince) inTuneSince = t;
        if (chimedNote !== r.targetNote && t - inTuneSince >= IN_TUNE_HOLD_MS) {
          chimedNote = r.targetNote;
          if (r.stringIndex >= 0) tuned.add(r.stringIndex);
          buzz(40);
          if (S.soundOn) { playChime(S.chime); quietUntil = t + CHIMES[S.chime].ms + 150; }
        }
      } else if (Math.abs(shownCents) > CHIME_RESET_CENTS) {
        inTuneSince = 0; chimedNote = -1;
        if (r.stringIndex >= 0 && Math.abs(shownCents) < 100) tuned.delete(r.stringIndex);
      }
    }
  }
  render(t, dt);
  if (intonation) intonationFrame(t);
  if (settingsOpen) settingsFrame();
  requestAnimationFrame(frame);
}

function render(t, dt) {
  const active = reading.valid && t - lastHeard < HOLD_MS;
  const inTune = active && Math.abs(shownCents) <= IN_TUNE_CENTS;
  const colour = !active ? PAL.dim : inTune ? PAL.good : PAL.accent;
  const app = $('app'); app.style.setProperty('--state', colour);

  $('note').textContent = active ? noteName(reading.targetNote, false, tuning.flats) : '–';
  $('octave').textContent = active ? Math.floor(reading.targetNote / 12) - 1 : '';
  $('status').textContent =
    playingString >= 0 ? 'Playing reference tone…' :
    !running ? 'Tap Start to begin' :
    !active ? 'Play a string' :
    inTune ? 'In tune' :
    shownCents < -100 ? 'Way flat · tune up' : shownCents > 100 ? 'Way sharp · tune down' :
    shownCents < 0 ? 'Flat · tune up' : 'Sharp · tune down';
  $('cents').textContent = !active ? ' ' :
    Math.abs(shownCents) > 100 ? `${shownCents > 0 ? '+' : ''}${shownCents.toFixed(0)} cents · hearing ${noteName(reading.heardNote, true, tuning.flats)}` :
    `${shownCents >= 0 ? '+' : ''}${shownCents.toFixed(1)} cents`;
  $('hz').hidden = !S.showHz;
  $('hz').textContent = active ? shownHz.toFixed(2) + ' Hz' : ' ';

  $('needle').style.display = S.strobe ? 'none' : ''; $('strobe-box').hidden = !S.strobe;
  if (S.strobe) drawStrobe(shownCents, active, colour, dt);
  else {
    const a = angleFor(active ? shownCents : 0) * 180 / Math.PI - 270;
    const line = $('needle-line');
    line.setAttribute('transform', `rotate(${a} ${NC.x} ${NC.y})`);
    line.style.visibility = active ? 'visible' : 'hidden';
  }

  const btns = $('strings').children;
  for (let i = 0; i < btns.length; i++) {
    const b = btns[i];
    b.classList.toggle('lit', (active && reading.stringIndex === i) || playingString === i);
    b.classList.toggle('locked', lockedString === i);
    b.classList.toggle('tuned', tuned.has(i));
  }
  const all = tuning.notes.length && tuned.size === tuning.notes.length;
  $('hint').textContent = all ? 'All strings in tune ✓' : lockedString >= 0 ? 'Locked to one string · tap it again for auto' : 'Tap a string to hear its note and lock to it';
  $('hint').classList.toggle('done', !!all);
  $('reset-ticks').disabled = tuned.size === 0;
}

// =====================================================================================
// Pop-ups: tuning picker, custom tuning, settings, intonation check
// =====================================================================================
function openSheet(id) { $(id).hidden = false; document.body.classList.add('noscroll'); }
function closeSheet(id) { $(id).hidden = true; document.body.classList.remove('noscroll'); }
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => closeSheet(b.dataset.close)));
document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s) closeSheet(s.id); }));

function row(title, sub, selected, onClick, extraClass = '') {
  const r = document.createElement('button');
  r.className = 'row ' + extraClass + (selected ? ' selected' : '');
  r.innerHTML = `<span class="rt"><b></b><small></small></span>${selected ? '<span class="check">✓</span>' : ''}`;
  r.querySelector('b').textContent = title; r.querySelector('small').textContent = sub;
  r.addEventListener('click', onClick);
  return r;
}

function openPicker() {
  const list = $('picker-list'); list.innerHTML = '';
  list.appendChild(row('Custom tuning…', S.preset === -1 ? S.customText : 'Type your own notes', S.preset === -1, () => { closeSheet('picker'); openCustom(); }, 'highlight'));
  list.appendChild(row('Chromatic', 'Any note', S.preset === 0, () => pick(0)));
  for (const [label, idx] of GROUPS) {
    const h = document.createElement('div'); h.className = 'group'; h.textContent = label; list.appendChild(h);
    idx.forEach(i => list.appendChild(row(PRESETS[i].name, formatNotes(PRESETS[i].notes, PRESETS[i].flats), S.preset === i, () => pick(i))));
  }
  openSheet('picker');
}
function pick(i) { S.preset = i; save(); tuningChanged(); closeSheet('picker'); }

function openCustom() {
  const input = $('custom-input'); input.value = S.customText; updateCustom(); openSheet('custom');
  setTimeout(() => input.focus(), 50);
}
function updateCustom() {
  const text = $('custom-input').value, p = parseTuning(text);
  const msg = $('custom-msg');
  if (p.notes) { msg.textContent = p.notes.map(n => noteName(n, true, usesFlats(text))).join('  '); msg.className = 'ok'; }
  else { msg.textContent = p.error; msg.className = 'err'; }
  $('custom-use').disabled = !p.notes;
}
$('custom-input').addEventListener('input', updateCustom);
$('custom-use').addEventListener('click', () => {
  const p = parseTuning($('custom-input').value); if (!p.notes) return;
  S.customText = $('custom-input').value; S.customNotes = p.notes; S.preset = -1; save(); tuningChanged(); closeSheet('custom');
});

// ---- settings ----
let settingsOpen = false;
function openSettings() { buildSettings(); settingsOpen = true; openSheet('settings'); }
$('settings').querySelector('[data-close]').addEventListener('click', () => { settingsOpen = false; });
function buildSettings() {
  const themes = $('theme-list'); themes.innerHTML = '';
  THEME_NAMES.forEach((name, i) => {
    const p = palette(i);
    const r = row(name, '', S.theme === i, () => { S.theme = i; save(); applyTheme(); buildSettings(); });
    const sw = document.createElement('span'); sw.className = 'swatch'; sw.style.background = p.bg;
    for (const c of [p.panel, p.text, p.accent, p.good]) { const d = document.createElement('i'); d.style.background = c; sw.appendChild(d); }
    r.prepend(sw); r.querySelector('small').remove(); themes.appendChild(r);
  });
  $('custom-colours').hidden = S.theme !== 5;
  ['bg', 'panel', 'text', 'accent'].forEach((k, i) => { $('cc-' + k).value = S.customColours[i]; });

  const chimes = $('chime-list'); chimes.innerHTML = '';
  for (const [key, c] of Object.entries(CHIMES))
    chimes.appendChild(row(c.label, c.desc, S.chime === key, () => {
      S.chime = key; save(); playChime(key); quietUntil = now + c.ms + 150; buildSettings();
    }));
  $('sound-on').checked = S.soundOn; $('show-hz').checked = S.showHz; $('sensitivity').value = S.sensitivity;
}
['bg', 'panel', 'text', 'accent'].forEach((k, i) => $('cc-' + k).addEventListener('input', e => {
  S.customColours[i] = e.target.value; save(); applyTheme();
}));
$('cc-bg').addEventListener('change', buildSettings);
$('sound-on').addEventListener('change', e => { S.soundOn = e.target.checked; save(); $('chime-main').checked = S.soundOn; });
$('show-hz').addEventListener('change', e => { S.showHz = e.target.checked; save(); });
$('sensitivity').addEventListener('input', e => { S.sensitivity = parseFloat(e.target.value); detector.quietRms = quietRms(); save(); });
function settingsFrame() {
  if ($('settings').hidden) { settingsOpen = false; return; }
  const pos = rms => Math.max(0, Math.min(1, (Math.log10(Math.max(rms, 1e-4)) + 4) / 3));
  const lvl = pos(detector.level), gate = pos(detector.quietRms);
  $('meter-fill').style.width = (lvl * 100) + '%';
  $('meter-fill').classList.toggle('over', lvl >= gate);
  $('meter-gate').style.left = (gate * 100) + '%';
}

// ---- intonation check ----
const STEADY_MS = 600, STEADY_CENTS = 6, GOOD_CENTS = 3;
function openIntonation() {
  const t = baseTuning();
  intonation = { notes: t.notes.length ? t.notes : PRESETS[1].notes, flats: t.flats, string: 0, results: {} };
  restartString(0); openSheet('intonation');
}
$('intonation').querySelector('[data-close]').addEventListener('click', () => { intonation = null; });
function restartString(i) {
  Object.assign(intonation, { string: i, step: 0, harmonic: null, fretted: null, live: null, steady: 0,
    startOnsets: detector.onsets, window: [], steadySince: 0 });
  buildIntonation();
}
function buildIntonation() {
  const I = intonation, box = $('into-strings'); box.innerHTML = '';
  I.notes.forEach((n, i) => {
    const r = I.results[i];
    const wrap = document.createElement('div'); wrap.className = 'into-col';
    const b = document.createElement('button'); b.className = 'string' + (i === I.string ? ' locked' : '');
    b.textContent = noteName(n, false, I.flats); b.addEventListener('click', () => restartString(i));
    const s = document.createElement('small');
    s.textContent = r == null ? ' ' : Math.abs(r) <= GOOD_CENTS ? '✓' : (r > 0 ? '+' : '') + r.toFixed(0);
    s.className = r != null && Math.abs(r) <= GOOD_CENTS ? 'good' : 'off';
    wrap.append(b, s); box.appendChild(wrap);
  });
  $('into-next').hidden = !(I.step === 2 && I.string < I.notes.length - 1);
  $('into-steps').hidden = I.step === 2; $('into-result').hidden = I.step !== 2;
  if (I.step < 2) {
    $('into-stepno').textContent = `Step ${I.step + 1} of 2`;
    $('into-instr').textContent = I.step === 0
      ? "Play the 12th-fret harmonic: rest a finger lightly on the string directly above the 12th fret wire (don't press), pick, then lift the finger."
      : 'Now press the string down properly at the 12th fret and pick it.';
    $('into-harm').textContent = I.harmonic != null ? `Harmonic: ${I.harmonic >= 0 ? '+' : ''}${I.harmonic.toFixed(1)} cents ✓` : '';
  } else {
    const d = I.fretted - I.harmonic, good = Math.abs(d) <= GOOD_CENTS;
    $('into-detail').textContent = `Harmonic ${fmt(I.harmonic)} · Fretted ${fmt(I.fretted)} cents`;
    $('into-big').textContent = good ? 'Intonation good ✓' : `${fmt(d)} cents ${d > 0 ? 'sharp' : 'flat'}`;
    $('into-big').className = good ? 'good' : 'off';
    $('into-advice').textContent = good ? 'The fretted note matches the harmonic. Nothing to adjust on this string.'
      : d > 0 ? "The fretted note is sharp, so the string is a little too short. Move this string's saddle BACK (away from the neck, towards the bridge end)."
      : "The fretted note is flat, so the string is a little too long. Move this string's saddle FORWARD (towards the neck).";
    $('into-tip').textContent = good ? '' : Math.abs(d) > 15 ? "That's a big difference: also check the string isn't old or the action very high." : 'Small turns of the saddle screw at a time.';
  }
}
const fmt = v => (v >= 0 ? '+' : '') + v.toFixed(1);
function intonationFrame(t) {
  const I = intonation; if (I.step === 2) return;
  const target = I.notes[I.string] + 12, name = noteName(target, true, I.flats);
  const targetHz = S.referenceHz * Math.pow(2, (target - 69) / 12);
  let msg;
  if (detector.onsets === I.startOnsets) msg = 'Waiting for you to pick…';
  else {
    const f = detector.frequency;
    if (f <= 0) { I.window = []; I.steadySince = 0; I.steady = 0; msg = 'Listening…'; }
    else {
      const c = 1200 * Math.log2(f / targetHz);
      if (Math.abs(c) > 100) { I.window = []; I.steadySince = 0; I.steady = 0; msg = `That's not ${name} — check the string and fret`; }
      else {
        msg = `${fmt(c)} cents from ${name}`;
        I.window.push([t, c]);
        while (I.window.length && I.window[0][0] < t - STEADY_MS) I.window.shift();
        const vals = I.window.map(w => w[1]);
        if (Math.max(...vals) - Math.min(...vals) > STEADY_CENTS || !I.steadySince) I.steadySince = t;
        I.steady = Math.min(1, (t - I.steadySince) / STEADY_MS);
        if (t - I.steadySince >= STEADY_MS) {
          const sorted = vals.sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)];
          if (I.step === 0) { I.harmonic = med; I.step = 1; }
          else { I.fretted = med; I.results[I.string] = med - I.harmonic; I.step = 2; }
          I.startOnsets = detector.onsets; I.window = []; I.steadySince = 0; I.steady = 0;
          buildIntonation(); return;
        }
      }
    }
  }
  $('into-live').textContent = msg;
  $('into-bar').style.width = (I.steady * 100) + '%';
}
$('into-retry').addEventListener('click', () => restartString(intonation.string));
$('into-next').addEventListener('click', () => restartString(intonation.string + 1));

// =====================================================================================
// Wiring up the main controls
// =====================================================================================
function updateTopBar() {
  $('ref').textContent = 'A4 ' + S.referenceHz;
  $('capo').textContent = S.capo ? 'Capo ' + S.capo : 'No capo';
  $('capo-down').disabled = S.capo <= 0; $('capo-up').disabled = S.capo >= 12;
  $('mode-needle').classList.toggle('on', !S.strobe); $('mode-strobe').classList.toggle('on', S.strobe);
  $('chime-main').checked = S.soundOn;
}
$('tuning-btn').addEventListener('click', openPicker);
$('settings-btn').addEventListener('click', openSettings);
$('ref-down').addEventListener('click', () => { S.referenceHz = Math.max(420, S.referenceHz - 1); save(); updateTopBar(); });
$('ref-up').addEventListener('click', () => { S.referenceHz = Math.min(460, S.referenceHz + 1); save(); updateTopBar(); });
$('capo-down').addEventListener('click', () => { S.capo = Math.max(0, S.capo - 1); save(); updateTopBar(); tuningChanged(); });
$('capo-up').addEventListener('click', () => { S.capo = Math.min(12, S.capo + 1); save(); updateTopBar(); tuningChanged(); });
$('mode-needle').addEventListener('click', () => { S.strobe = false; save(); updateTopBar(); });
$('mode-strobe').addEventListener('click', () => { S.strobe = true; save(); updateTopBar(); });
$('chime-main').addEventListener('change', e => { S.soundOn = e.target.checked; save(); });
$('reset-ticks').addEventListener('click', () => { tuned = new Set(); chimedNote = -1; });
$('intonation-btn').addEventListener('click', openIntonation);

$('start').addEventListener('click', async () => {
  $('start').disabled = true; $('start-msg').textContent = 'Starting…';
  try {
    await startAudio();
    $('start-box').hidden = true; $('controls-locked').classList.remove('inactive');
  } catch (e) {
    $('start').disabled = false;
    $('start-msg').textContent = e && e.name === 'NotAllowedError'
      ? "The tuner needs the microphone to hear your guitar. Allow it in your browser's site settings, then try again."
      : "Couldn't start the microphone on this device. (" + (e && e.message || e) + ')';
  }
});

applyTheme(); updateTopBar(); tuningChanged(); buildNeedle();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
