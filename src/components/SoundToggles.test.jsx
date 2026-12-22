// The quick sound switches in the review / games (SoundToggles, SfxToggle). Run with: npm test
import { describe, it, expect, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import SoundToggles from './SoundToggles';
import { soundHintKey, SOUND_HINT_MS } from '../lib/soundHint';
import SfxToggle from './SfxToggle';
import { setLang } from '../i18n';
import ja from '../i18n/ja';
import en from '../i18n/en';

const noop = () => {};

describe('SfxToggle', () => {
  afterEach(() => setLang('ja'));

  it('is a 44 px switch labeled like the Settings switch, with a slash only when off', () => {
    const on = renderToStaticMarkup(<SfxToggle on onChange={noop} />);
    expect(on).toMatch(/role="switch" aria-checked="true" aria-label="効果音"/);
    expect(on).toContain('class="sound-toggle"');
    expect(on).toContain('width:44px');
    expect(on).not.toContain('data-slash');
    const off = renderToStaticMarkup(<SfxToggle on={false} onChange={noop} />);
    expect(off).toContain('aria-checked="false"');
    expect(off).toContain('data-slash');
  });

  it('has an English label', () => {
    setLang('en');
    expect(renderToStaticMarkup(<SfxToggle on onChange={noop} />)).toContain('aria-label="Sound effects"');
  });
});

describe('SoundToggles', () => {
  it('shows 自動再生 only with speech and a handler, 効果音 whenever it has a handler', () => {
    const both = renderToStaticMarkup(<SoundToggles speech={{ autoPlay: true }} onAutoPlayChange={noop} sfx onSfxChange={noop} />);
    expect(both).toContain('aria-label="自動再生"');
    expect(both).toContain('aria-label="効果音"');
    const games = renderToStaticMarkup(<SoundToggles sfx={false} onSfxChange={noop} />);
    expect(games).not.toContain('自動再生');
    expect(games).toMatch(/aria-checked="false" aria-label="効果音"/);
  });

  it('the hint names the switch and its new state (both languages), for 1.5 s', () => {
    expect(soundHintKey('autoPlay', true)).toBe('review.autoPlayOn');
    expect(soundHintKey('autoPlay', false)).toBe('review.autoPlayOff');
    expect(soundHintKey('sfx', true)).toBe('review.sfxOn');
    expect(soundHintKey('sfx', false)).toBe('review.sfxOff');
    expect(ja['review.autoPlayOff']).toBe('自動再生オフ');
    expect(ja['review.sfxOff']).toBe('効果音オフ');
    expect(en['review.autoPlayOff']).toBe('Auto-play off');
    expect(en['review.sfxOff']).toBe('Sound effects off');
    expect(SOUND_HINT_MS).toBe(1500);
  });
});
