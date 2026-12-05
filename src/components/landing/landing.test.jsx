// Tests for the landing page (signed-out visitors). Run with: npm test
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { setLang } from '../../i18n';
import LandingPage from './LandingPage';
import LiveLogin from './LiveLogin';
import SignedOut from './SignedOut';
import LandingBoundary, { LoadFailed } from './LandingBoundary';
import { CEFRJ_CITATION } from '../../content/aboutPolycards';

const noop = () => {};
const login = { error: null, notice: null, onGoogleLogin: noop, onPasswordLogin: noop };
const none = { privacy: null, terms: null, contact: null };
const all = { privacy: '/privacy', terms: '/terms', contact: '/contact', deleteAccount: '/delete-account' };
const page = (props = {}) => renderToStaticMarkup(<LandingPage lang="ja" onLangChange={noop} login={login} links={none} {...props} />);

afterEach(() => setLang('ja'));

describe('LandingPage', () => {
  it('shows the sign-in box in the hero, with the test login', () => {
    const html = page();
    expect(html).toContain('id="login"');
    expect(html).toContain('Google でログイン');
    expect(html).toContain('テスト用ログイン');
    expect(html).toContain('毎日たのしく');
    expect(html.indexOf('id="login"')).toBeLessThan(html.indexOf('id="features"'));
  });

  it('has the sections the header links jump to', () => {
    const html = page();
    for (const id of ['top', 'features', 'how', 'teachers']) expect(html).toContain(`id="${id}"`);
    for (const id of ['features', 'how', 'teachers']) expect(html).toContain(`href="#${id}"`);
  });

  it('is always in Midnight colors', () => {
    expect(page()).toContain('--bg:#15122b');
  });

  it('language switch: Japanese pressed by default; English text when English is chosen', () => {
    const ja = page();
    expect(ja).toMatch(/<button[^>]*lang="ja"[^>]*aria-pressed="true"/);
    expect(ja).toMatch(/<button[^>]*lang="en"[^>]*aria-pressed="false"/);
    setLang('en');
    const en = page({ lang: 'en' });
    expect(en).toMatch(/<button[^>]*lang="en"[^>]*aria-pressed="true"/);
    expect(en).toContain('Sign in with Google');
    expect(en).toContain('What you can do with Polyvo');
    expect(en).not.toContain('できること');
  });

  it('hides links to pages that do not exist yet', () => {
    const html = page();
    expect(html).not.toContain('プライバシーポリシー');
    expect(html).not.toContain('利用規約');
    expect(html).not.toContain('お問い合わせ');
    expect(html).toContain('ぜひ教えてください');
  });

  it('shows them once they exist', () => {
    const html = page({ links: all });
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/terms"');
    expect(html).toContain('href="/contact"');
    expect(html).toMatch(/href="\/delete-account"[^>]*>アカウントの削除</);
    expect(html.indexOf('href="/contact"')).toBeLessThan(html.indexOf('href="/delete-account"'));
    expect(html).toContain('「お問い合わせ」から教えてください');
  });

  it('uses the real pages by default (footer, terms line, beta text)', () => {
    const html = page({ links: undefined });
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="mailto:polyvocards@gmail.com"');
    expect(html).toContain('href="/delete-account"');
    expect(html).toContain('ログインすると');
    expect(html).toContain('「お問い合わせ」から教えてください');
  });

  it('has the CEFR-J credit word for word', () => {
    const html = page();
    expect(html).toContain('単語リストの出典');
    expect(html).toContain(CEFRJ_CITATION);
  });

  it('shows the real level waits and only made-up students', () => {
    const html = page();
    expect(html).toContain('4時間');
    expect(html).toContain('生徒 A');
    expect(html).toContain('未学習');
  });

  it('says nothing about price or money', () => {
    const html = page();
    expect(html).not.toMatch(/無料|料金|円|free|price/i);
  });

  it('marks the mock screens as pictures and the decorations as hidden', () => {
    const html = page();
    expect(html.match(/role="img"/g).length).toBeGreaterThanOrEqual(8); // iPad, 6 features, class overview
    expect(html).toContain('aria-hidden="true"');
  });

  it('the guide button is not a link yet', () => {
    expect(page()).not.toContain('href="/teachers"');
  });
});

describe('LiveLogin (a /live/CODE link while signed out)', () => {
  it('shows only the sign-in box and the live quiz line', () => {
    const html = renderToStaticMarkup(<LiveLogin login={login} links={none} />);
    expect(html).toContain('ライブクイズに参加するには、ログインしてください。');
    expect(html).toContain('id="login"');
    expect(html).not.toContain('id="features"');
  });

  it('SignedOut picks it for mode "login", and the landing page otherwise', () => {
    expect(renderToStaticMarkup(<SignedOut mode="login" login={login} links={none} />)).not.toContain('id="features"');
    expect(renderToStaticMarkup(<SignedOut mode="landing" lang="ja" onLangChange={noop} login={login} links={none} />)).toContain('id="features"');
  });
});

describe('LandingBoundary', () => {
  it('shows its children while nothing has failed', () => {
    expect(renderToStaticMarkup(<LandingBoundary><p>ok</p></LandingBoundary>)).toBe('<p>ok</p>');
  });

  it('marks itself failed on an error', () => {
    expect(LandingBoundary.getDerivedStateFromError(new Error('chunk'))).toEqual({ failed: true });
  });

  it('the message has a reload button', () => {
    const html = renderToStaticMarkup(<LoadFailed />);
    expect(html).toContain('ページを読み込めませんでした。');
    expect(html).toMatch(/<button[^>]*>再読み込み<\/button>/);
  });
});

describe('source rules', () => {
  const dir = new URL('./', import.meta.url);
  const files = readdirSync(dir).filter((f) => /\.jsx?$/.test(f) && !f.includes('.test.'));

  it('uses no new libraries', () => {
    for (const f of files) {
      const imports = [...readFileSync(new URL(f, dir), 'utf8').matchAll(/from '([^']+)'/g)].map((m) => m[1]);
      for (const name of imports) expect(name.startsWith('.') || name === 'react', `${f}: ${name}`).toBe(true);
    }
  });

  it('App loads the landing page lazily', () => {
    const app = readFileSync(new URL('../../App.jsx', import.meta.url), 'utf8');
    expect(app).toContain("lazy(() => import('./components/landing/SignedOut'))");
    expect(app).not.toMatch(/^import .*components\/landing\/(SignedOut|LandingPage)/m);
    expect(app).not.toMatch(/^import LoginScreen/m);
  });
});
