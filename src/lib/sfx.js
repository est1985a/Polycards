// Sound effects, made in code with the Web Audio API (short retro arcade bleeps): no sound files,
// no licenses. One shared AudioContext and one master gain (quiet by default).
// - iPads only allow sound after a tap: unlockSfx() creates / resumes the context inside a tap.
// - setSfxEnabled(false) (the 効果音 switch) makes every sound do nothing.
// - Never over the word audio (speech.js): a sound asked for while a word is playing (or about to)
//   is skipped, and a sound still ringing when a word starts fades out in 15 ms. The word is never
//   delayed or cut.
// - A new sound stops the one still ringing, so sounds never pile up.
// Nothing here ever throws (like speech.js).
//
// Each sound is a list of notes (pure data, see SOUNDS, tested in sfx.test.js):
//   { kind: "tone", type, freq, freqEnd?, start, dur, peak, attack? }
//   { kind: "noise", start, dur, peak, attack?, filter: { type, q, freq, freqEnd? } }
// start / dur in seconds; the note fades out exponentially to silence at start + dur.
import { speechBusy, onSpeechStart } from './speech';
import { saveSfx } from './settings';

export const MASTER_GAIN = 0.4; // Andre's classroom level from /sfx-test (2026-12-22)
export const ANSWER_MAX_S = 0.15; // answer sounds: never longer than this
export const SOUND_MAX_S = 1.5;   // any sound
const FADE_S = 0.015;

const tone = (freq, start, dur, peak, extra = {}) => ({ kind: "tone", type: "triangle", freq, start, dur, peak, ...extra });
const sine = (freq, start, dur, peak, extra = {}) => tone(freq, start, dur, peak, { type: "sine", ...extra });

// Notes (Hz).
const N = {
  G5: 784, C6: 1046.5, E6: 1318.5, G6: 1568, C7: 2093, E7: 2637, G7: 3136, C8: 4186,
  C5: 523.25, E5: 659.25,
};

// Super rare: a bell chime with shimmer (Andre's demo page).
function bellChime() {
  const notes = [];
  [N.C6, N.G6, N.C7].forEach((f, i) => {
    const start = i * 0.09;
    notes.push(sine(f, start, 0.9, 0.18, { attack: 0.005 }));
    notes.push(sine(f * 2, start, 0.5, 0.05, { attack: 0.005 }));
  });
  [N.E7, N.G7, N.C8, N.G7, N.C8].forEach((f, i) => notes.push(tone(f, i * 0.05, 0.12, 0.07, { attack: 0.005 })));
  return notes;
}

// Secret: the biggest. A rising arpeggio, then a ringing chord with shimmer.
function secretFanfare() {
  const notes = [N.C5, N.E5, N.G5, N.C6, N.E6, N.G6, N.C7].map((f, i) => sine(f, i * 0.07, 0.6, 0.12));
  [N.C6, N.G6, N.C7, N.E7].forEach((f) => notes.push(sine(f, 0.55, 0.9, 0.11, { attack: 0.01 })));
  [N.E7, N.G7, N.C8, N.G7, N.C8, N.E7, N.G7, N.C8].forEach((f, i) => notes.push(tone(f, 0.55 + i * 0.06, 0.12, 0.05, { attack: 0.005 })));
  return notes;
}

export const SOUNDS = {
  // Review answers (all under ANSWER_MAX_S).
  correct: () => [tone(N.G6, 0, 0.07, 0.18, { attack: 0.003 })],
  spelling: () => [tone(N.G6, 0, 0.06, 0.18, { attack: 0.003 }), tone(N.C7, 0.05, 0.07, 0.18, { attack: 0.003 })],
  miss: () => [sine(220, 0, 0.12, 0.16, { freqEnd: 170, attack: 0.01 })],
  // Games: a wrong answer, a short low "bu-bu" (never in reviews or the live quiz, which use miss).
  wrong: () => [tone(180, 0, 0.06, 0.16, { attack: 0.003 }), tone(150, 0.07, 0.07, 0.16, { attack: 0.003 })],
  // Pack opening: a fast rising "zip" (Andre's demo page), then soft pops as cards fly in.
  tear: () => [{ kind: "noise", start: 0, dur: 0.18, peak: 0.3, attack: 0.02, filter: { type: "bandpass", q: 6, freq: 800, freqEnd: 9000 } }],
  cardsIn: () => [900, 1100, 1300, 1500].map((f, i) => sine(f, i * 0.08, 0.08, 0.1, { freqEnd: f * 0.6, attack: 0.003 })),
  // Gacha: the capsule drops, then the reveal by rarity.
  capsule: () => [tone(600, 0, 0.25, 0.12, { freqEnd: 200, attack: 0.01 }), sine(1000, 0.3, 0.08, 0.12, { freqEnd: 1600, attack: 0.003 })],
  revealNormal: () => [tone(N.E6, 0, 0.25, 0.14), tone(1760, 0.08, 0.3, 0.12)],
  revealRare: () => [N.C6, N.E6, N.G6].map((f, i) => tone(f, i * 0.08, 0.35, 0.14)),
  revealSuperRare: bellChime,
  revealSecret: secretFanfare,
  // Pop-ups.
  rankUp: () => [
    tone(N.G5, 0, 0.12, 0.14), tone(N.C6, 0.12, 0.12, 0.14), tone(N.E6, 0.24, 0.12, 0.14),
    tone(N.G6, 0.36, 0.6, 0.15), sine(N.C6, 0.36, 0.6, 0.08), sine(N.E6, 0.36, 0.6, 0.08),
  ],
  themeUnlock: () => [N.E6, N.G6, N.C7].map((f, i) => sine(f, i * 0.1, 0.4, 0.14)),
  // New personal best (games' ベスト更新！ and the dashboard 自己ベスト更新！ toast).
  newBest: () => [
    tone(N.C6, 0, 0.1, 0.15), tone(N.E6, 0.08, 0.1, 0.15), tone(N.G6, 0.16, 0.1, 0.15),
    tone(N.C7, 0.24, 0.35, 0.15), sine(N.C8, 0.24, 0.15, 0.05),
  ],
  // A game or live quiz finished.
  finish: () => [tone(N.G5, 0, 0.15, 0.14), tone(N.C6, 0.14, 0.35, 0.14)],
};

export const ANSWER_SOUNDS = ["correct", "spelling", "miss", "wrong"];

// Where the last note has faded out (seconds after the start).
export function soundLength(notes) {
  return notes.reduce((end, n) => Math.max(end, n.start + n.dur), 0);
}

// The sound for a gacha reveal of this rarity (special is never pulled: the rank-up sound).
export function revealSoundName(rarity) {
  return { rare: "revealRare", super_rare: "revealSuperRare", secret: "revealSecret", special: "rankUp" }[rarity] || "revealNormal";
}

// --- the engine ---

let win = typeof window !== "undefined" ? window : undefined;
let enabled = true;
let ctx = null;
let master = null;
let level = MASTER_GAIN;
let noiseBuffer = null;
let current = null; // { bus }: the sound still ringing

function contextClass() {
  try {
    return win?.AudioContext || win?.webkitAudioContext || null;
  } catch {
    return null;
  }
}

function context(create) {
  if (ctx || !create) return ctx;
  const Ctx = contextClass();
  if (!Ctx) return null;
  try {
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = level;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
    master = null;
  }
  return ctx;
}

function resume() {
  try {
    if (ctx && ctx.state !== "running") ctx.resume?.()?.catch?.(() => {});
  } catch {
    // ignore
  }
}

// The 効果音 switch.
export function setSfxEnabled(on) {
  enabled = !!on;
  if (!enabled) stopSfx();
}

// The 効果音 switch (Settings, the review's top row, the games): saves it on the device and turns
// the sounds on / off, so every switch stays in step.
export function setSfxSetting(storage, on) {
  saveSfx(storage, on);
  setSfxEnabled(on);
}

export function sfxEnabled() {
  return enabled;
}

// Master volume, 0–1 (the test page's slider).
export function setSfxVolume(value) {
  const v = Number(value);
  if (!Number.isFinite(v)) return;
  level = Math.min(1, Math.max(0, v));
  try {
    if (master) master.gain.value = level;
  } catch {
    // ignore
  }
}

export function sfxVolume() {
  return level;
}

// The context's state for the test page: "none", "suspended", "running", "interrupted" or "closed".
export function sfxState() {
  try {
    return ctx?.state || "none";
  } catch {
    return "none";
  }
}

// Call inside a tap: creates or resumes the context and plays a moment of silence (iPads only
// start Web Audio from a tap). Does nothing while the switch is off.
export function unlockSfx() {
  if (!enabled) return;
  try {
    if (ctx && ctx.state === "running") return; // already unlocked: nothing to do on this tap
    if (!context(true)) return;
    resume();
    const buffer = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    // ignore
  }
}

// Fades out the sound still ringing (15 ms, so no click).
export function stopSfx() {
  const playing = current;
  current = null;
  if (!playing || !ctx) return;
  try {
    const now = ctx.currentTime;
    const gain = playing.bus.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + FADE_S);
    setTimeout(() => {
      try { playing.bus.disconnect(); } catch { /* ignore */ }
    }, 60);
  } catch {
    // ignore
  }
}

function envelope(gain, start, note) {
  const attack = note.attack ?? 0.005;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(note.peak, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + note.dur);
}

function noise() {
  if (noiseBuffer) return noiseBuffer;
  const length = Math.floor(ctx.sampleRate * 0.5);
  noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

function renderNote(note, bus, t0) {
  const start = t0 + note.start;
  const end = start + note.dur;
  const gain = ctx.createGain();
  envelope(gain, start, note);
  gain.connect(bus);
  if (note.kind === "noise") {
    const src = ctx.createBufferSource();
    src.buffer = noise();
    const filter = ctx.createBiquadFilter();
    filter.type = note.filter.type;
    filter.Q.value = note.filter.q;
    filter.frequency.setValueAtTime(note.filter.freq, start);
    if (note.filter.freqEnd) filter.frequency.exponentialRampToValueAtTime(note.filter.freqEnd, end);
    src.connect(filter);
    filter.connect(gain);
    src.start(start);
    src.stop(end + 0.02);
    return;
  }
  const osc = ctx.createOscillator();
  osc.type = note.type;
  osc.frequency.setValueAtTime(note.freq, start);
  if (note.freqEnd) osc.frequency.exponentialRampToValueAtTime(note.freqEnd, end);
  osc.connect(gain);
  osc.start(start);
  osc.stop(end + 0.02);
}

// Plays one sound by name. Returns true when it played, false when it was skipped (switch off,
// a word playing, no Web Audio).
export function playSfx(name) {
  if (!enabled) return false;
  try {
    if (speechBusy(win)) return false;
    const notes = SOUNDS[name]?.();
    if (!notes || !context(true)) return false;
    resume();
    stopSfx();
    const bus = ctx.createGain();
    bus.gain.value = 1;
    bus.connect(master);
    const t0 = ctx.currentTime + 0.005;
    for (const note of notes) renderNote(note, bus, t0);
    const playing = { bus };
    current = playing;
    setTimeout(() => {
      if (current === playing) current = null;
      try { bus.disconnect(); } catch { /* ignore */ }
    }, (soundLength(notes) + 0.2) * 1000);
    return true;
  } catch {
    return false;
  }
}

export const sfxCorrect = () => playSfx("correct");
export const sfxSpelling = () => playSfx("spelling");
export const sfxMiss = () => playSfx("miss");
export const sfxWrong = () => playSfx("wrong");
export const sfxTear = () => playSfx("tear");
export const sfxCardsIn = () => playSfx("cardsIn");
export const sfxCapsule = () => playSfx("capsule");
export const sfxReveal = (rarity) => playSfx(revealSoundName(rarity));
export const sfxRankUp = () => playSfx("rankUp");
export const sfxThemeUnlock = () => playSfx("themeUnlock");
export const sfxNewBest = () => playSfx("newBest");
export const sfxFinish = () => playSfx("finish");

// A word started making sound: fade out any sound effect still ringing.
onSpeechStart(() => stopSfx());

// The hidden test page (/sfx-test).
export function isSfxTestPath(pathname) {
  return /^\/sfx-test\/?$/.test(pathname || "");
}

// Tests only: start again with this fake window.
export function resetSfxForTests(fakeWindow) {
  win = fakeWindow;
  enabled = true;
  ctx = null;
  master = null;
  level = MASTER_GAIN;
  noiseBuffer = null;
  current = null;
}
