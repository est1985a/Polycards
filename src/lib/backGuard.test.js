// Tests for src/lib/backGuard.js (Android app: back never returns to Google's sign-in pages).
// Run with: npm test
import { describe, it, expect, beforeEach } from 'vitest';
import { cameFromSignIn, noteSignInReturn, guardAction, armBackGuard, resetBackGuardForTests } from './backGuard';

// A pretend browser tab: a list of history entries, back(), and popstate listeners.
function fakeWindow(entries) {
  const listeners = [];
  const win = {
    entries: entries.map((e) => ({ ...e })),
    index: entries.length - 1,
    get location() { return { href: win.entries[win.index].url }; },
    addEventListener: (type, fn) => { if (type === 'popstate') listeners.push(fn); },
    back() {
      if (win.index === 0) return 'closed';
      win.index -= 1;
      const entry = win.entries[win.index];
      if (entry.polyvo) for (const fn of listeners) fn({ state: entry.state });
      return entry.url;
    },
  };
  win.history = {
    get state() { return win.entries[win.index].state ?? null; },
    replaceState(state, _title, url) {
      const entry = win.entries[win.index];
      entry.state = state;
      if (url !== undefined && url !== '') entry.url = url;
    },
    pushState(state, _title, url) {
      win.entries.splice(win.index + 1);
      win.entries.push({ url: url ?? win.location.href, state, polyvo: true });
      win.index += 1;
    },
  };
  return win;
}

const GOOGLE = { url: 'https://accounts.google.com/chooser', state: null };
const POLYVO = { url: 'https://www.polyvocards.com/', state: null, polyvo: true };

beforeEach(() => resetBackGuardForTests());

describe('cameFromSignIn', () => {
  it('sees the sign-in token or a sign-in error in the address', () => {
    expect(cameFromSignIn('https://www.polyvocards.com/#access_token=abc&token_type=bearer')).toBe(true);
    expect(cameFromSignIn('https://www.polyvocards.com/?error=access_denied&error_code=x&error_description=y')).toBe(true);
    expect(cameFromSignIn('https://www.polyvocards.com/#error=server_error&error_description=z')).toBe(true);
  });

  it('ignores normal addresses', () => {
    expect(cameFromSignIn('https://www.polyvocards.com/')).toBe(false);
    expect(cameFromSignIn('https://www.polyvocards.com/?open=settings#legal-s2')).toBe(false);
    expect(cameFromSignIn('not a url')).toBe(false);
  });
});

describe('noteSignInReturn / guardAction', () => {
  it('only in the Android app', () => {
    expect(noteSignInReturn({ androidApp: false, href: 'https://www.polyvocards.com/#access_token=a' })).toBe(false);
    expect(noteSignInReturn({ androidApp: true, href: 'https://www.polyvocards.com/' })).toBe(false);
    expect(noteSignInReturn({ androidApp: true, href: 'https://www.polyvocards.com/#access_token=a' })).toBe(true);
  });

  it('installs after sign-in, listens on marked entries, else does nothing', () => {
    expect(guardAction(null, true)).toBe('install');
    expect(guardAction(null, false)).toBe('none');
    expect(guardAction({ other: 1 }, false)).toBe('none');
    expect(guardAction({ polyvoBackGuard: 'top' }, false)).toBe('listen');
    expect(guardAction({ polyvoBackGuard: 'base' }, false)).toBe('restore');
  });
});

describe('armBackGuard', () => {
  it('right after Google sign-in in the app, back stays on Polyvo instead of Google', () => {
    const win = fakeWindow([GOOGLE, POLYVO]);
    noteSignInReturn({ androidApp: true, href: 'https://www.polyvocards.com/#access_token=a' });
    expect(armBackGuard(win)).toBe(true);
    expect(win.back()).toBe('https://www.polyvocards.com/');
    expect(win.back()).toBe('https://www.polyvocards.com/');
    expect(win.back()).toBe('https://www.polyvocards.com/');
    expect(win.entries.some((e) => e.url.includes('google') && e === win.entries[win.index])).toBe(false);
  });

  it('keeps other history.state values (e.g. from the app) on both entries', () => {
    const win = fakeWindow([GOOGLE, { ...POLYVO, state: { keep: 1 } }]);
    noteSignInReturn({ androidApp: true, href: 'https://www.polyvocards.com/#access_token=a' });
    armBackGuard(win);
    expect(win.history.state).toMatchObject({ keep: 1, polyvoBackGuard: 'top' });
    expect(win.entries[1].state).toMatchObject({ keep: 1, polyvoBackGuard: 'base' });
  });

  it('is used only once per sign-in: a later page load without the mark has no guard', () => {
    const win = fakeWindow([GOOGLE, POLYVO]);
    noteSignInReturn({ androidApp: true, href: 'https://www.polyvocards.com/#access_token=a' });
    armBackGuard(win);
    const other = fakeWindow([POLYVO, { url: 'https://www.polyvocards.com/privacy', state: null, polyvo: true }]);
    expect(armBackGuard(other)).toBe(false);
    expect(other.back()).toBe('https://www.polyvocards.com/');
  });

  it('after a reload on the guarded page it still works', () => {
    const win = fakeWindow([GOOGLE, { ...POLYVO, state: { polyvoBackGuard: 'base' } }, { ...POLYVO, state: { polyvoBackGuard: 'top' } }]);
    expect(armBackGuard(win)).toBe(true);
    expect(win.back()).toBe('https://www.polyvocards.com/');
    expect(win.back()).toBe('https://www.polyvocards.com/');
  });

  it('does nothing in a normal browser visit (back works as usual)', () => {
    const win = fakeWindow([GOOGLE, POLYVO]);
    noteSignInReturn({ androidApp: false, href: 'https://www.polyvocards.com/#access_token=a' });
    expect(armBackGuard(win)).toBe(false);
    expect(win.back()).toBe('https://accounts.google.com/chooser');
  });

  it('never throws without a window', () => {
    expect(armBackGuard(null)).toBe(false);
  });
});
