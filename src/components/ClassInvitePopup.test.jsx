// Tests for the student's class-invite pop-up (static render; taps can't run here). Run with: npm test
import { describe, it, expect, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ClassInviteCard } from './ClassInvitePopup';
import { setLang } from '../i18n';

afterEach(() => setLang('ja'));

const INVITE = { id: 'e1', class_name: '1年A組', school_name: '〇〇中学校', teacher_name: '山田先生' };

describe('ClassInviteCard', () => {
  it('asks with the teacher, the class and the school on a small line', () => {
    const h = renderToStaticMarkup(<ClassInviteCard invite={INVITE} />);
    expect(h).toContain('山田先生の「1年A組」に参加しますか？');
    expect(h).toContain('data-invite-school');
    expect(h).toContain('〇〇中学校');
    expect(h).toContain('>参加する<');
    expect(h).toContain('>参加しない<');
    expect(h).toContain('先生があなたの学習の記録を見られるようになります');
  });

  it('no teacher (account gone): only the class', () => {
    const h = renderToStaticMarkup(<ClassInviteCard invite={{ ...INVITE, teacher_name: null }} />);
    expect(h).toContain('「1年A組」に参加しますか？');
    expect(h).not.toContain('null');
  });

  it('参加しない asks once, with 戻る', () => {
    const h = renderToStaticMarkup(<ClassInviteCard invite={INVITE} step="decline" />);
    expect(h).toContain('参加しない場合、先生がもう一度招待するまで、この招待は表示されません。');
    expect(h).toContain('>戻る<');
    expect(h).toContain('>参加しない<');
    expect(h).not.toContain('>参加する<');
  });

  it('after an error only 閉じる is left', () => {
    const h = renderToStaticMarkup(<ClassInviteCard invite={INVITE} error="この招待は期限が切れています。" />);
    expect(h).toContain('この招待は期限が切れています。');
    expect(h).toContain('>閉じる<');
    expect(h).not.toContain('>参加する<');
  });

  it('never shows anything the teacher typed (the card only gets class, school and teacher)', () => {
    const h = renderToStaticMarkup(<ClassInviteCard invite={{ ...INVITE, real_name: '秘密 太郎', email: 'x@gmail.com' }} />);
    expect(h).not.toContain('秘密 太郎');
    expect(h).not.toContain('x@gmail.com');
  });

  it('English', () => {
    setLang('en');
    const h = renderToStaticMarkup(<ClassInviteCard invite={INVITE} />);
    expect(h).toContain('Join 山田先生&#x27;s class &quot;1年A組&quot;?');
    expect(h).toContain('>Join<');
    expect(h).toContain('>Don&#x27;t join<');
  });
});
