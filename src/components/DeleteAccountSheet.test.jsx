// アカウントを削除: the Settings section and every step of the sheet. Run with: npm test
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { DeleteAccountBody } from './DeleteAccountSheet';
import { AccountSection } from './SettingsScreen';
import { setLang } from '../i18n';

const body = (props = {}) => renderToStaticMarkup(<DeleteAccountBody counts={{ cards: 120, rank: 7, avatars: 3 }} {...props} />);
const deleteButton = (html) => html.match(/<button[^>]*data-delete-button=""[^>]*>/)[0];

describe('AccountSection (Settings)', () => {
  it('a student sees the email and a red-outlined アカウントを削除 button', () => {
    const html = renderToStaticMarkup(<AccountSection account={{ email: 'student@example.ed.jp', teacher: false, onDelete: () => {} }} />);
    expect(html).toMatch(/<h3[^>]*>アカウント<\/h3>/);
    expect(html).toContain('student@example.ed.jp');
    expect(html).toContain('data-delete-account=""');
    expect(html).toContain('>アカウントを削除</button>');
    expect(html).toContain('border:2px solid var(--danger)');
  });
  it('a teacher sees only the note, no button', () => {
    const html = renderToStaticMarkup(<AccountSection account={{ email: 't@example.ed.jp', teacher: true, onDelete: () => {} }} />);
    expect(html).not.toContain('data-delete-account');
    expect(html).toContain('先生のアカウントを削除するときは、polyvocards@gmail.com までご連絡ください。');
  });
  it('nothing without an account', () => {
    expect(renderToStaticMarkup(<AccountSection account={null} />)).toBe('');
  });
});

describe('DeleteAccountBody', () => {
  it('lists what will be lost with the student\'s numbers, and the warning', () => {
    const html = body();
    for (const text of ['マイデッキのカード（120枚）とレベル', 'Rank 7・EXP', 'ポリアバター（3体）とガチャ券', '学習の記録', 'クラスへの参加']) {
      expect(html).toContain(text);
    }
    expect(html).toContain('削除すると、元に戻すことはできません。');
    expect(html).not.toContain('先生に相談してね');
  });
  it('asks students in a class to talk to their teacher first', () => {
    expect(body({ inClass: true })).toContain('クラスに入っている人は、削除する前に先生に相談してね。');
  });
  it('the delete button stays disabled until the box is ticked', () => {
    expect(deleteButton(body())).toContain('disabled=""');
    expect(deleteButton(body({ ticked: true }))).not.toContain('disabled');
    expect(body()).toContain('元に戻せないことがわかりました');
  });
  it('asks 本当に削除しますか？ before deleting', () => {
    const html = body({ ticked: true, confirming: true });
    expect(html).toContain('本当に削除しますか？');
    expect(html).toContain('>削除する</button>');
    expect(html).toContain('>キャンセル</button>');
    expect(html).not.toContain('data-delete-button');
  });
  it('while deleting: 削除中… and everything disabled', () => {
    const html = body({ phase: 'deleting', ticked: true, confirming: true });
    expect(html).toContain('削除中…');
    const buttons = html.match(/<button[^>]*>/g);
    expect(buttons.length).toBeGreaterThan(0);
    for (const b of buttons) expect(b).toContain('disabled=""');
    expect(html).toMatch(/<input[^>]*disabled=""/);
  });
  it('shows the retry message after a failure', () => {
    expect(body({ ticked: true, error: 'deleteAccount.failed' })).toContain('削除できませんでした。もう一度試してね。');
  });
  it('the teacher note when the server refuses', () => {
    const html = body({ phase: 'teacher' });
    expect(html).toContain('polyvocards@gmail.com');
    expect(html).not.toContain('data-delete-button');
  });
  it('the done message with OK', () => {
    const html = body({ phase: 'done' });
    expect(html).toContain('アカウントを削除しました。ご利用ありがとうございました。');
    expect(html).toContain('data-delete-ok=""');
  });
  it('English', () => {
    setLang('en');
    try {
      const html = body({ inClass: true });
      expect(html).toContain('Your 120 cards in My Deck and their levels');
      expect(html).toContain('Your 3 Polyavatars and your gacha tickets');
      expect(html).toContain('I understand this can&#x27;t be undone');
      expect(html).toContain('Delete my account');
      expect(body({ phase: 'done' })).toContain('Thank you for using Polyvo.');
    } finally {
      setLang('ja');
    }
  });
});
