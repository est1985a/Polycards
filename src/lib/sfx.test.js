// Tests for the sound effects (sfx.js). Run with: npm test
import { describe, it, expect, beforeEach } from 'vitest';
import {
  SOUNDS, ANSWER_SOUNDS, ANSWER_MAX_S, SOUND_MAX_S, soundLength, revealSoundName, playSfx, setSfxEnabled,
  unlockSfx, sfxState, stopSfx, resetSfxForTests, isSfxTestPath, setSfxVolume, sfxVolume, MASTER_GAIN,
  setSfxSetting, sfxEnabled,
} from './sfx';
import { loadSfx } from './settings';

// A fake Web Audio context: counts the nodes made and the sounds started.
function fakeAudio({ throwOn = null } = {}) {
  const log = { contexts: 0, oscillators: 0, sources: 0, resumed: 0 };
  const param = () => ({
    value: 0,
    setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {},
  });
  const node = (extra = {}) => ({ connect() {}, disconnect() {}, ...extra });
  class Ctx {
    constructor() {
      if (throwOn === 'ctor') throw new Error('no');
      log.contexts++;
      this.state = 'suspended';
      this.currentTime = 0;
      this.sampleRate = 22050;
      this.destination = node();
    }
    resume() { log.resumed++; this.state = 'running'; return Promise.resolve(); }
    createGain() { return node({ gain: param() }); }
    createOscillator() {
      if (throwOn === 'osc') throw new Error('no');
      log.oscillators++;
      return node({ type: '', frequency: param(), start() {}, stop() {} });
    }
    createBufferSource() { log.sources++; return node({ start() {}, stop() {} }); }
    createBiquadFilter() { return node({ type: '', Q: param(), frequency: param() }); }
    createBuffer(ch, length) { return { getChannelData: () => new Float32Array(length) }; }
  }
  return { win: { AudioContext: Ctx }, log };
}

describe('the sounds', () => {
  it('answer sounds are all under 150 ms', () => {
    for (const name of ANSWER_SOUNDS) expect(soundLength(SOUNDS[name]())).toBeLessThanOrEqual(ANSWER_MAX_S);
  });

  it('no sound is longer than 1.5 s', () => {
    for (const [name, make] of Object.entries(SOUNDS)) {
      expect(soundLength(make()), name).toBeLessThanOrEqual(SOUND_MAX_S);
      for (const n of make()) expect(n.peak, name).toBeGreaterThan(0);
    }
  });

  it('the pack tear is the demo page zip', () => {
    const [zip] = SOUNDS.tear();
    expect(zip).toMatchObject({ kind: 'noise', start: 0, dur: 0.18, peak: 0.3, attack: 0.02 });
    expect(zip.filter).toEqual({ type: 'bandpass', q: 6, freq: 800, freqEnd: 9000 });
  });

  it('the super rare chime is the demo page bell', () => {
    const notes = SOUNDS.revealSuperRare();
    const bells = notes.filter((n) => n.type === 'sine' && n.peak === 0.18);
    expect(bells.map((n) => Math.round(n.freq))).toEqual([1047, 1568, 2093]);
    expect(bells.map((n) => n.start)).toEqual([0, 0.09, 0.18]);
    expect(bells.every((n) => n.dur === 0.9)).toBe(true);
    const octaves = notes.filter((n) => n.type === 'sine' && n.peak === 0.05);
    expect(octaves.map((n) => Math.round(n.freq))).toEqual([2093, 3136, 4186]);
    expect(octaves.every((n) => n.dur === 0.5)).toBe(true);
    const shimmer = notes.filter((n) => n.type === 'triangle');
    expect(shimmer.map((n) => n.freq)).toEqual([2637, 3136, 4186, 3136, 4186]);
    expect(shimmer.map((n) => Math.round(n.start * 100))).toEqual([0, 5, 10, 15, 20]);
    expect(shimmer.every((n) => n.dur === 0.12 && n.peak === 0.07)).toBe(true);
  });

  it('rarer Polyavatars get bigger sounds', () => {
    expect(revealSoundName('normal')).toBe('revealNormal');
    expect(revealSoundName('rare')).toBe('revealRare');
    expect(revealSoundName('super_rare')).toBe('revealSuperRare');
    expect(revealSoundName('secret')).toBe('revealSecret');
    expect(revealSoundName(undefined)).toBe('revealNormal');
    const len = (r) => soundLength(SOUNDS[revealSoundName(r)]());
    expect(len('rare')).toBeGreaterThan(len('normal'));
    expect(len('super_rare')).toBeGreaterThan(len('rare'));
    expect(len('secret')).toBeGreaterThan(len('super_rare'));
  });
});

describe('the engine', () => {
  beforeEach(() => resetSfxForTests(undefined));

  it('never throws without Web Audio', () => {
    expect(playSfx('correct')).toBe(false);
    expect(() => unlockSfx()).not.toThrow();
    expect(() => stopSfx()).not.toThrow();
    expect(sfxState()).toBe('none');
  });

  it('plays a sound and resumes the context', () => {
    const { win, log } = fakeAudio();
    resetSfxForTests(win);
    expect(playSfx('spelling')).toBe(true);
    expect(log.contexts).toBe(1);
    expect(log.oscillators).toBe(2);
    expect(log.resumed).toBe(1);
    expect(sfxState()).toBe('running');
    expect(playSfx('tear')).toBe(true);
    expect(log.sources).toBe(1);
    expect(log.contexts).toBe(1); // one shared context
  });

  it('switched off: nothing is created or played', () => {
    const { win, log } = fakeAudio();
    resetSfxForTests(win);
    setSfxEnabled(false);
    unlockSfx();
    expect(playSfx('correct')).toBe(false);
    expect(log.contexts).toBe(0);
  });

  it('setSfxSetting (Settings, the review, the games) saves polycards.sfx and switches the sounds', () => {
    const { win } = fakeAudio();
    resetSfxForTests(win);
    const data = new Map();
    const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
    setSfxSetting(storage, false);
    expect(data.get('polycards.sfx')).toBe('false');
    expect(loadSfx(storage)).toBe(false);
    expect(sfxEnabled()).toBe(false);
    expect(playSfx('correct')).toBe(false);
    setSfxSetting(storage, true);
    expect(loadSfx(storage)).toBe(true);
    expect(sfxEnabled()).toBe(true);
  });

  it('never throws when Web Audio fails', () => {
    resetSfxForTests(fakeAudio({ throwOn: 'ctor' }).win);
    expect(playSfx('correct')).toBe(false);
    resetSfxForTests(fakeAudio({ throwOn: 'osc' }).win);
    expect(playSfx('correct')).toBe(false);
    expect(() => unlockSfx()).not.toThrow();
  });

  it('skips a sound while a word is playing', () => {
    const { win, log } = fakeAudio();
    win.speechSynthesis = { speaking: true, cancel() {}, speak() {} };
    win.SpeechSynthesisUtterance = function () {};
    resetSfxForTests(win);
    expect(playSfx('correct')).toBe(false);
    expect(log.oscillators).toBe(0);
    win.speechSynthesis.speaking = false;
    expect(playSfx('correct')).toBe(true);
  });

  it('keeps the volume between 0 and 1', () => {
    expect(sfxVolume()).toBe(MASTER_GAIN);
    setSfxVolume(2);
    expect(sfxVolume()).toBe(1);
    setSfxVolume('x');
    expect(sfxVolume()).toBe(1);
  });
});

describe('isSfxTestPath', () => {
  it('matches only /sfx-test', () => {
    expect(isSfxTestPath('/sfx-test')).toBe(true);
    expect(isSfxTestPath('/sfx-test/')).toBe(true);
    expect(isSfxTestPath('/')).toBe(false);
    expect(isSfxTestPath('/sfx-test/x')).toBe(false);
  });
});
