// The public /delete-account page and how it hands over to the app. Run with: npm test
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { setLang } from '../../i18n';
import SignedOut from './SignedOut';
import DeleteAccountPage from './DeleteAccountPage';
import { isDeleteAccountPath, saveDeleteIntent, takeDeleteIntent, DELETE_INTENT_KEY } from '../../lib/accountDeletion';

const noop = () => {};
const login = { error: null, notice: null, onGoogleLogin: noop, onPasswordLogin: noop };
const none = { privacy: null, terms: null, contact: null };
const page = (props = {}) => renderToStaticMarkup(<DeleteAccountPage lang="ja" onLangChange={noop} login={login} links={none} {...props} />);

afterEach(() => setLang('ja'));

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}

describe('the /delete-account path', () => {
  it('matches with and without the trailing slash, nothing else', () => {
    expect(isDeleteAccountPath('/delete-account')).toBe(true);
    expect(isDeleteAccountPath('/delete-account/')).toBe(true);
    for (const p of ['/', '/delete', '/delete-account/x', '/live/ABC234', '/Delete-Account', '']) {
      expect(isDeleteAccountPath(p)).toBe(false);
    }
  });

  it('is rewritten to the app on Vercel', () => {
    const { rewrites } = JSON.parse(readFileSync(new URL('../../../vercel.json', import.meta.url), 'utf8'));
    for (const source of ['/delete-account', '/delete-account/']) {
      expect(rewrites).toContainEqual({ source, destination: '/index.html' });
    }
  });
});

describe('the intent hand-off (ログインして削除する)', () => {
  it('is kept for this tab and read only once', () => {
    const s = memoryStorage();
    expect(takeDeleteIntent(s)).toBe(false);
    saveDeleteIntent(s);
    expect(s.getItem(DELETE_INTENT_KEY)).toBe('1');
    expect(takeDeleteIntent(s)).toBe(true);
    expect(takeDeleteIntent(s)).toBe(false);
  });
  it('a blocked storage never breaks anything', () => {
    const blocked = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => {} };
    expect(() => saveDeleteIntent(blocked)).not.toThrow();
    expect(takeDeleteIntent(blocked)).toBe(false);
    expect(takeDeleteIntent(null)).toBe(false);
  });
});

describe('DeleteAccountPage', () => {
  it('explains how, what is deleted and the email contact', () => {
    const html = page();
    expect(html).toMatch(/<h1[^>]*>アカウントの削除<\/h1>/);
    expect(html).toContain('右上のアイコンをタップし、「設定」→「アカウントを削除」');
    expect(html).toContain('data-delete-start=""');
    expect(html).toContain('>ログインして削除する</button>');
    expect(html).toContain('学校の情報として残り、先生が削除できます');
    expect(html).toContain('href="mailto:polyvocards@gmail.com"');
    expect(html).toContain('30日以内に削除します');
    expect(html).toContain('<li>削除した情報は、暗号化したバックアップに通常30日ほど残り、その後削除されます。</li>');
  });
  it('the sign-in box only appears after the button', () => {
    expect(page()).not.toContain('id="login"');
  });
  it('has the language switch and the footer, but no landing-page section links', () => {
    const html = page();
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('landing-footer');
    expect(html).not.toContain('href="#features"');
    expect(html).toContain('href="/"');
  });
  it('is always in Midnight colors', () => {
    expect(page()).toMatch(/class="landing"[^>]*style="[^"]*--bg:/);
  });
  it('English', () => {
    setLang('en');
    const html = page({ lang: 'en' });
    expect(html).toContain('Delete your Polyvo account');
    expect(html).toContain('Sign in to delete');
    expect(html).toContain('<li>Deleted information usually stays in our encrypted backups for about 30 days and is then deleted.</li>');
    expect(html).toContain('href="mailto:polyvocards@gmail.com"');
  });
  it('SignedOut shows it for mode deleteAccount', () => {
    const html = renderToStaticMarkup(<SignedOut mode="deleteAccount" lang="ja" onLangChange={noop} login={login} links={none} />);
    expect(html).toContain('data-delete-page=""');
  });
  it('App opens it from the path and hands the intent over after sign-in', () => {
    const app = readFileSync(new URL('../../App.jsx', import.meta.url), 'utf8');
    expect(app).toContain('isDeleteAccountPath(window.location.pathname)');
    expect(app).toMatch(/if \(session\) openDeleteFromIntent\(\);/);
    expect(app).toContain('takeDeleteIntent(tabStorage())');
    expect(app).toContain('<SignedOut mode="deleteAccount"');
  });
});
