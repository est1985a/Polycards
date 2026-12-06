// Tests for the landing page's rules (src/lib/landing.js). Run with: npm test
import { describe, it, expect } from 'vitest';
import { withScrollY, scrollToRestore, SCROLL_STATE_KEY, legalHref, legalReturnHref, wantsSettings, legalBackTarget, isPlainClick, jumpToSection, authScreen, footerLinks, showTerms, betaTextKey, chunkErrorAction, clearChunkReload, LANDING_LINKS, LANDING_RELOAD_KEY, AUTH_WAIT_MS } from './landing';

const session = { user: { id: 'u1' } };

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
}

describe('authScreen', () => {
  it('shows nothing (only the background) before getSession() has answered', () => {
    expect(authScreen({ authChecked: false, session: null })).toBe('wait');
    expect(authScreen({ authChecked: false, session: null, liveCode: 'ABC234' })).toBe('wait');
  });

  it('signed out: the landing page', () => {
    expect(authScreen({ authChecked: true, session: null })).toBe('landing');
  });

  it('signed in: always the app, never the landing page', () => {
    expect(authScreen({ authChecked: true, session })).toBe('app');
    expect(authScreen({ authChecked: false, session })).toBe('app'); // a session after the 5 s fallback
    expect(authScreen({ authChecked: true, session, liveCode: 'ABC234' })).toBe('app');
  });

  it('signed out with a live quiz code waiting: only the sign-in box', () => {
    expect(authScreen({ authChecked: true, session: null, liveCode: 'ABC234' })).toBe('login');
  });

  it('waits 5 seconds at most', () => {
    expect(AUTH_WAIT_MS).toBe(5000);
  });
});

describe('links that do not exist yet', () => {
  const none = { privacy: null, terms: null, contact: null };
  const all = { privacy: '/privacy', terms: '/terms', contact: '/contact', deleteAccount: '/delete-account' };

  it('all three pages are still missing (January)', () => {
    expect(LANDING_LINKS).toEqual({
      privacy: '/privacy', terms: '/terms', contact: 'mailto:polyvocards@gmail.com', deleteAccount: '/delete-account',
    });
    expect(showTerms()).toBe(true);
    expect(betaTextKey()).toBe('landing.beta.body');
  });

  it('footer: only the pages that exist, in order', () => {
    expect(footerLinks(none)).toEqual([]);
    expect(footerLinks({ ...none, terms: '/terms' })).toEqual([{ key: 'terms', href: '/terms' }]);
    expect(footerLinks(all).map((l) => l.key)).toEqual(['privacy', 'terms', 'contact', 'deleteAccount']);
  });

  it('terms sentence: only with both pages', () => {
    expect(showTerms(none)).toBe(false);
    expect(showTerms({ ...none, terms: '/terms' })).toBe(false);
    expect(showTerms({ ...none, privacy: '/privacy' })).toBe(false);
    expect(showTerms(all)).toBe(true);
  });

  it('beta text: お問い合わせ only with a contact page', () => {
    expect(betaTextKey(none)).toBe('landing.beta.bodyNoContact');
    expect(betaTextKey(all)).toBe('landing.beta.body');
  });
});

describe('chunkErrorAction', () => {
  it('reloads once, then shows the message (never a loop)', () => {
    const storage = memoryStorage();
    expect(chunkErrorAction(storage)).toBe('reload');
    expect(storage.getItem(LANDING_RELOAD_KEY)).toBe('1');
    expect(chunkErrorAction(storage)).toBe('message');
    expect(chunkErrorAction(storage)).toBe('message');
  });

  it('can reload again once the page has loaded', () => {
    const storage = memoryStorage();
    chunkErrorAction(storage);
    clearChunkReload(storage);
    expect(chunkErrorAction(storage)).toBe('reload');
  });

  it('never reloads when storage is blocked', () => {
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(chunkErrorAction(blocked)).toBe('message');
  });
});

describe("legalBackTarget (the legal pages' 戻る)", () => {
  const origin = 'https://www.polyvocards.com';
  it('goes back to a Polyvo page in this tab', () => {
    expect(legalBackTarget('https://www.polyvocards.com/', origin, 3)).toBe('back');
    expect(legalBackTarget('https://www.polyvocards.com/terms', origin, 2)).toBe('back');
  });
  it('goes home when there is nothing to go back to or the visitor came from elsewhere', () => {
    expect(legalBackTarget('https://www.polyvocards.com/', origin, 1)).toBe('home'); // a new tab
    expect(legalBackTarget('', origin, 3)).toBe('home');
    expect(legalBackTarget(undefined, origin, 3)).toBe('home');
    expect(legalBackTarget('https://www.google.com/', origin, 3)).toBe('home');
    expect(legalBackTarget('http://www.polyvocards.com/', origin, 3)).toBe('home');
    expect(legalBackTarget('https://polyvocards.com/', origin, 3)).toBe('home');
    expect(legalBackTarget('not a url', origin, 3)).toBe('home');
  });
});

describe('isPlainClick', () => {
  const plain = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false };
  it('is true only for a plain left click', () => {
    expect(isPlainClick(plain)).toBe(true);
    for (const extra of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { defaultPrevented: true }]) {
      expect(isPlainClick({ ...plain, ...extra })).toBe(false);
    }
    expect(isPlainClick(null)).toBe(false);
  });
});

describe('jumpToSection (table of contents)', () => {
  const setup = () => {
    const calls = [];
    const el = { scrollIntoView: (o) => calls.push(['scroll', o]), focus: (o) => calls.push(['focus', o]) };
    const doc = { getElementById: (id) => (id === 'legal-s2' ? el : null) };
    const hist = {
      state: { k: 1 },
      replaceState: (...a) => calls.push(['replace', ...a]),
      pushState: (...a) => calls.push(['push', ...a]),
    };
    return { calls, doc, hist };
  };
  it('scrolls, replaces the address hash (no new history entry) and focuses the section', () => {
    const { calls, doc, hist } = setup();
    expect(jumpToSection('legal-s2', doc, hist)).toBe(true);
    expect(calls).toEqual([
      ['scroll', undefined],
      ['replace', { k: 1 }, '', '#legal-s2'],
      ['focus', { preventScroll: true }],
    ]);
    expect(calls.some((c) => c[0] === 'push')).toBe(false);
  });
  it('leaves the click alone when the section is missing', () => {
    const { calls, doc, hist } = setup();
    expect(jumpToSection('legal-s9', doc, hist)).toBe(false);
    expect(calls).toEqual([]);
  });
});

describe('coming back to Settings from the legal pages', () => {
  it('Settings links carry ?from=settings; other links stay plain', () => {
    expect(legalHref('/privacy', 'settings')).toBe('/privacy?from=settings');
    expect(legalHref('/terms', null)).toBe('/terms');
  });
  it('the legal page\'s 戻る links to /?open=settings only when opened from Settings', () => {
    expect(legalReturnHref('?from=settings')).toBe('/?open=settings');
    expect(legalReturnHref('')).toBe('/');
    expect(legalReturnHref(undefined)).toBe('/');
    expect(legalReturnHref('?from=elsewhere')).toBe('/');
  });
  it('App opens Settings only for ?open=settings on the front page', () => {
    expect(wantsSettings('/', '?open=settings')).toBe(true);
    expect(wantsSettings('/', '')).toBe(false);
    expect(wantsSettings('/', '?open=stats')).toBe(false);
    expect(wantsSettings('/privacy', '?open=settings')).toBe(false);
  });
});

describe('scroll memory (landing and legal pages)', () => {
  it('adds the position to history.state and keeps other keys', () => {
    expect(withScrollY({ a: 1 }, 912.4)).toEqual({ a: 1, [SCROLL_STATE_KEY]: 912 });
    expect(withScrollY(null, 300)).toEqual({ [SCROLL_STATE_KEY]: 300 });
    expect(withScrollY('text', 300)).toEqual({ [SCROLL_STATE_KEY]: 300 });
    expect(withScrollY({}, -5)).toEqual({ [SCROLL_STATE_KEY]: 0 });
  });
  it('restores only after Back / Forward, and only a real position', () => {
    expect(scrollToRestore({ [SCROLL_STATE_KEY]: 900 }, 'back_forward')).toBe(900);
    expect(scrollToRestore({ [SCROLL_STATE_KEY]: 900 }, 'navigate')).toBe(null);
    expect(scrollToRestore({ [SCROLL_STATE_KEY]: 900 }, 'reload')).toBe(null);
    expect(scrollToRestore({ [SCROLL_STATE_KEY]: 0 }, 'back_forward')).toBe(null);
    expect(scrollToRestore(null, 'back_forward')).toBe(null);
    expect(scrollToRestore({ [SCROLL_STATE_KEY]: 'x' }, 'back_forward')).toBe(null);
  });
});
