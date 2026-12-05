// Tests for the landing page's rules (src/lib/landing.js). Run with: npm test
import { describe, it, expect } from 'vitest';
import { authScreen, footerLinks, showTerms, betaTextKey, chunkErrorAction, clearChunkReload, LANDING_LINKS, LANDING_RELOAD_KEY, AUTH_WAIT_MS } from './landing';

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
