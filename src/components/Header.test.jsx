// Tests for the header. Run with: npm test
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import Header, { GachaButton, AccountMenu, AccountButton } from './Header';
import { accountName } from '../lib/login';
import { themes } from '../themes';

describe('Header', () => {
  it('the logo is a "My Deck" (マイデッキ) button at least 44 px tall', () => {
    for (const variant of ['band', 'compact']) {
      const html = renderToStaticMarkup(<Header variant={variant} user={null} onHome={() => {}} />);
      expect(html).toMatch(/<h1[^>]*><button[^>]*aria-label="マイデッキ"/);
      expect(html).toContain('min-height:44px');
      expect(html).toMatch(/color:var\(--accentText\)[^>]*>Poly<\/span><span[^>]*color:var\(--text\)[^>]*>vo</);
      expect(html).not.toContain('Polycards');
    }
  });

  it('the top row sits above the sticky and fixed layers (so the account menu is on top), below the pop-ups', () => {
    const html = renderToStaticMarkup(<Header user={null} onHome={() => {}} />);
    const z = Number(html.match(/position:relative;z-index:(\d+)/)[1]);
    expect(z).toBeGreaterThan(10); // word list bar 5, drill button and tabs 10
    expect(z).toBeLessThan(30); // pop-ups 30, gacha reveal 40
  });

  it('the logo is always in Midnight colors, whatever the theme', () => {
    const html = renderToStaticMarkup(<Header user={null} onHome={() => {}} />);
    expect(html).toMatch(new RegExp(`<svg[^>]*style="[^"]*--accent:${themes.midnight.colors.accent};`));
    expect(html).toContain(`--danger:${themes.midnight.colors.danger}`);
  });
});

describe('GachaButton', () => {
  it('no tickets: accent outline and icon, no badge', () => {
    const html = renderToStaticMarkup(<GachaButton tickets={0} onOpen={() => {}} />);
    expect(html).toContain('border:2px solid var(--accent)');
    expect(html).toContain('color:var(--accent)');
    expect(html).not.toContain('data-badge');
    expect(html).toContain('aria-label="ガチャ"');
  });

  it('tickets waiting: gold outline and icon, and a badge with the number', () => {
    const html = renderToStaticMarkup(<GachaButton tickets={3} onOpen={() => {}} />);
    expect(html).toContain('border:2px solid var(--gold)');
    expect(html).toMatch(/data-badge=""[^>]*>3<\/span>/);
    expect(html).toContain('ガチャ (券 3枚)');
  });

  it('shows the mini gacha machine: tone outline and base, capsules in Midnight colors', () => {
    const h = renderToStaticMarkup(<GachaButton tickets={2} onOpen={() => {}} />);
    expect(h).toContain('data-icon="gacha-machine"');
    expect(h).toMatch(/stroke="currentColor"/);
    expect(h).toContain('--danger:#ff4f9a'); // Midnight pink on the capsules
  });
  it('pulses only when asked and tickets are waiting', () => {
    expect(renderToStaticMarkup(<GachaButton tickets={2} pulse onOpen={() => {}} />)).toContain('gacha-pulse');
    expect(renderToStaticMarkup(<GachaButton tickets={0} pulse onOpen={() => {}} />)).not.toContain('gacha-pulse');
    expect(renderToStaticMarkup(<GachaButton tickets={2} onOpen={() => {}} />)).not.toContain('gacha-pulse');
  });

  it('is shown next to the account button only when signed in', () => {
    const user = { email: 'a@b.c', user_metadata: {} };
    expect(renderToStaticMarkup(<Header user={user} gacha={{ tickets: 1 }} onHome={() => {}} />)).toContain('ガチャ (券 1枚)');
    expect(renderToStaticMarkup(<Header user={null} onHome={() => {}} />)).not.toContain('ガチャ');
  });
});

describe('account menu', () => {
  const user = { email: 'aiden@polycards.test', user_metadata: { username: 'aiden' } };
  const menu = (props = {}) => renderToStaticMarkup(<AccountMenu user={user} rank={7} {...props} />);

  it('shows the signed-in email under the name, above the rank', () => {
    const html = renderToStaticMarkup(<AccountMenu user={{ email: 'taro.yamada@school.example.ed.jp', user_metadata: { full_name: 'Taro Yamada' } }} rank={3} />);
    expect(html).toMatch(/data-account-email=""[^>]*>taro\.yamada@school\.example\.ed\.jp</);
    expect(html).toContain('overflow-wrap:anywhere');
    expect(html.indexOf('Taro Yamada')).toBeLessThan(html.indexOf('data-account-email'));
    expect(html.indexOf('data-account-email')).toBeLessThan(html.indexOf('ランク'));
  });
  it('does not show the email twice when the name is the email', () => {
    const html = renderToStaticMarkup(<AccountMenu user={{ email: 'x@example.ed.jp', user_metadata: {} }} rank={1} />);
    expect(html).not.toContain('data-account-email');
    expect(html.split('x@example.ed.jp').length - 1).toBe(1);
  });
  it('ends with small privacy policy and terms links under ログアウト', () => {
    const html = menu();
    expect(html).toMatch(/role="menuitem" href="\/privacy"|href="\/privacy"[^>]*role="menuitem"/);
    expect(html).toContain('href="/terms"');
    expect(html.indexOf('ログアウト')).toBeLessThan(html.indexOf('href="/privacy"'));
    expect(menu({ confirming: true })).not.toContain('href="/privacy"');
  });
  it('shows the name and rank, then 設定, 使い方, a divider and ログアウト in the danger color', () => {
    const html = menu();
    expect(html).toContain('aiden');
    expect(html).toMatch(/ランク <span[^>]*>7<\/span>/);
    const order = ['aiden', '設定', '使い方', 'aria-hidden="true"', 'ログアウト'].map((t) => html.indexOf(t));
    expect(order.every((i) => i > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).toMatch(/color:var\(--danger\)[^>]*>ログアウト</);
  });

  it('lists 学習の記録 just before 設定', () => {
    const html = menu();
    const stats = html.indexOf('>学習の記録<');
    expect(stats).toBeGreaterThan(html.indexOf('aiden'));
    expect(stats).toBeLessThan(html.indexOf('>設定<'));
    expect(html).toMatch(/role="menuitem"[^>]*>学習の記録</);
  });

  it('asks before logging out', () => {
    const html = menu({ confirming: true });
    expect(html).toContain('ログアウトしますか？');
    expect(html).toMatch(/>ログアウト<\/button><button[^>]*>キャンセル</);
    expect(html).not.toContain('設定');
  });

  it('schools: 先生として登録 only for a Google account that is not a teacher', () => {
    expect(menu()).not.toContain('先生として登録');
    expect(menu({ school: { state: 'hidden' } })).not.toContain('先生として登録');
    expect(menu({ school: { state: 'teacher' } })).not.toContain('先生として登録');
    const html = menu({ school: { state: 'register' } });
    expect(html).toMatch(/role="menuitem"[^>]*>先生として登録</);
    expect(html.indexOf('>先生として登録<')).toBeLessThan(html.indexOf('>設定<'));
  });

  it('schools: a waiting request shows 承認待ち：school with キャンセル, which asks first', () => {
    const html = menu({ school: { state: 'pending', pendingName: '龍谷中学校・高等学校' } });
    expect(html).toContain('data-school-pending');
    expect(html).toContain('承認待ち：龍谷中学校・高等学校');
    expect(html).toMatch(/role="menuitem"[^>]*>キャンセル</);
    expect(html).not.toContain('先生として登録');
    const ask = menu({ school: { state: 'pending', pendingName: 'X' }, cancelConfirming: true, cancelError: 'だめでした' });
    expect(ask).toContain('リクエストを取り消しますか？');
    expect(ask).toMatch(/>取り消す<\/button><button[^>]*>戻る</);
    expect(ask).toContain('だめでした');
    expect(ask).not.toContain('>設定<');
  });

  it('schools: Polyvo管理 only for a platform admin', () => {
    expect(menu({ school: { state: 'teacher' } })).not.toContain('Polyvo管理');
    expect(menu({ school: { state: 'teacher', isPlatformAdmin: true } })).toMatch(/role="menuitem"[^>]*>Polyvo管理</);
  });

  it('picks the username, then the Google name, then the email', () => {
    expect(accountName(user)).toBe('aiden');
    expect(accountName({ email: 'x@y.z', user_metadata: { full_name: 'Andre K' } })).toBe('Andre K');
    expect(accountName({ email: 'x@y.z', user_metadata: { name: 'Andre' } })).toBe('Andre');
    expect(accountName({ email: 'x@y.z', user_metadata: {} })).toBe('x@y.z');
  });

  it('the circle keeps the initial and shows an accent dot only for new themes', () => {
    const plain = renderToStaticMarkup(<AccountButton user={user} onSignOut={() => {}} />);
    expect(plain).toMatch(/>A<\/button>/);
    expect(plain).not.toContain('data-dot');
    const dotted = renderToStaticMarkup(<AccountButton user={user} dot onSignOut={() => {}} />);
    expect(dotted).toMatch(/data-dot=""[^>]*background:var\(--accent\)/);
  });
});

describe('header band', () => {
  it('fades the triangles with a mask instead of painting the page color over the backdrop', () => {
    const html = renderToStaticMarkup(<Header variant="band" user={null} onHome={() => {}} />);
    expect(html).toContain('class="header-band-art"');
    expect(html).not.toContain('linear-gradient(to bottom, transparent, var(--bg))');
  });
});
