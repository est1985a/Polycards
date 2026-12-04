// Tests for the sign-in screen and its test-account login form. Run with: npm test
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import LoginScreen from './LoginScreen';
import { oauthNotice } from '../lib/login';
import { setLang } from '../i18n';

const noop = () => {};

describe('LoginScreen', () => {
  it('keeps Google sign-in as the main button, with the G logo and the note', () => {
    const html = renderToStaticMarkup(<LoginScreen onGoogleLogin={noop} onPasswordLogin={noop} />);
    expect(html).toContain('id="login"');
    expect(html).toContain('ログインして始めよう');
    expect(html).toContain('Google でログイン');
    expect(html).toContain('src="/google-g.svg"');
    expect(html).toContain('学校のアカウントでも、ふだんのアカウントでも使えます。');
    expect(html).not.toMatch(/Googleアカウント/);
    expect(html.indexOf('Google でログイン')).toBeLessThan(html.indexOf('テスト用ログイン'));
  });

  it('shows the terms sentence only when both pages exist', () => {
    const none = renderToStaticMarkup(<LoginScreen onGoogleLogin={noop} onPasswordLogin={noop} links={{ privacy: null, terms: null, contact: null }} />);
    expect(none).not.toContain('利用規約');
    const half = renderToStaticMarkup(<LoginScreen onGoogleLogin={noop} onPasswordLogin={noop} links={{ privacy: '/privacy', terms: null, contact: null }} />);
    expect(half).not.toContain('利用規約');
    const both = renderToStaticMarkup(<LoginScreen onGoogleLogin={noop} onPasswordLogin={noop} links={{ privacy: '/privacy', terms: '/terms', contact: null }} />);
    expect(both).toContain('href="/terms"');
    expect(both).toContain('href="/privacy"');
    expect(both).toContain('に同意したことになります');
  });

  it('follows the language', () => {
    setLang('en');
    const html = renderToStaticMarkup(<LoginScreen onGoogleLogin={noop} onPasswordLogin={noop} />);
    setLang('ja');
    expect(html).toContain('Sign in with Google');
    expect(html).toContain('Test login');
  });

  it('starts with the test login collapsed', () => {
    const html = renderToStaticMarkup(<LoginScreen onGoogleLogin={noop} onPasswordLogin={noop} />);
    expect(html).toContain('テスト用ログイン');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('<form');
    expect(html).not.toContain('type="password"');
  });

  it('shows the username and password form when opened', () => {
    const html = renderToStaticMarkup(<LoginScreen onGoogleLogin={noop} onPasswordLogin={noop} initialOpen />);
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('ユーザー名');
    expect(html).toContain('パスワード');
    expect(html).toContain('type="password"');
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>ログイン<\/button>/);
  });

  it('turns off auto-capitalize, auto-correct and spell check on both inputs', () => {
    const html = renderToStaticMarkup(<LoginScreen onGoogleLogin={noop} onPasswordLogin={noop} initialOpen />);
    const inputs = html.match(/<input[^>]*>/g);
    expect(inputs).toHaveLength(2);
    for (const input of inputs) {
      expect(input).toContain('autoCapitalize="off"');
      expect(input).toContain('autoCorrect="off"');
      expect(input).toContain('spellCheck="false"');
    }
  });

  it('disables ログイン until something is typed', () => {
    const html = renderToStaticMarkup(<LoginScreen onGoogleLogin={noop} onPasswordLogin={noop} initialOpen />);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
  });

  it('shows the error message', () => {
    const html = renderToStaticMarkup(
      <LoginScreen error="ユーザー名かパスワードが違います" onGoogleLogin={noop} onPasswordLogin={noop} />
    );
    expect(html).toContain('ユーザー名かパスワードが違います');
  });

  it('has no sign-up or password reset', () => {
    const html = renderToStaticMarkup(<LoginScreen onGoogleLogin={noop} onPasswordLogin={noop} initialOpen />);
    expect(html).not.toMatch(/sign up|新規登録|パスワードを忘れ|reset/i);
  });

  it('shows a sign-in notice above the Google button', () => {
    const notice = oauthNotice('expired');
    const html = renderToStaticMarkup(<LoginScreen notice={notice} onGoogleLogin={noop} onPasswordLogin={noop} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain(notice.title);
    expect(html.indexOf(notice.title)).toBeLessThan(html.lastIndexOf('src="/google-g.svg"'));
  });

  it('shows no notice by default', () => {
    const html = renderToStaticMarkup(<LoginScreen onGoogleLogin={noop} onPasswordLogin={noop} />);
    expect(html).not.toContain('role="alert"');
  });
});
