// Tests for the course card on My Deck (one state at a time) and Settings → コース.
import { describe, it, expect, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import CourseCard, { CourseNote } from './CourseCard';
import { CourseSection } from './SettingsScreen';
import { setLang } from '../i18n';

const level = { id: 'L2', name: '標準の単語 / Intermediate', index: 2, pack_count: 56 };
const current = { id: 'D7', name: 'Intermediate 7', index_in_level: 7, in_my_deck: true };
const next = { deck_id: 'D8', name: 'Intermediate 8', in_my_deck: false };
const running = (extra = {}) => ({ level, current, next, ready: false, ready_share: 0.4, due_count: 0, blocked_by_backlog: false, complete: false, paused: false, ...extra });
const render = (status, props = {}) => renderToStaticMarkup(
  <CourseCard status={status} onLevelCheck={() => {}} onClose={() => {}} onAdd={() => {}} onResume={() => {}} {...props} />,
);

afterEach(() => setLang('ja'));

describe('CourseCard', () => {
  it('shows nothing without a status, for a closed card, and for a teacher without a course', () => {
    expect(render(null)).toBe('');
    expect(render({ level: null, course_invite_closed_at: 'x' })).toBe('');
    expect(render({ level: null, is_teacher: true })).toBe('');
  });

  it('no course: コースを選ぼう with レベルチェック and 閉じる', () => {
    const html = render({ level: null, invite: false });
    expect(html).toContain('コースを選ぼう');
    expect(html).toContain('レベルチェック');
    expect(html).toContain('閉じる');
    expect(html).toContain('data-tour="course"');
  });

  it('existing students: the invite (the tour button only when given)', () => {
    const html = render({ level: null, invite: true });
    expect(html).toContain('新機能：コース');
    expect(html).toContain('レベルチェックで、自分にぴったりのコースを選べます。');
    expect(html).toContain('やってみる');
    expect(html).not.toContain('ツアーを見る');
    expect(render({ level: null, invite: true }, { onTour: () => {} })).toContain('ツアーを見る');
  });

  it('in progress: level, pack number, the bar and the add-now link', () => {
    const html = render(running());
    expect(html).toContain('標準の単語');
    expect(html).not.toContain('Intermediate</span>');
    expect(html).toContain('Intermediate 7 / 56');
    expect(html).toContain('次のパックまで 50%');
    expect(html).toContain('aria-valuenow="50"');
    expect(html).toContain('今すぐ次のパックを追加');
    // not while the backlog guard is on, and not before the first review
    expect(render(running({ blocked_by_backlog: true }))).not.toContain('今すぐ次のパックを追加');
    expect(render(running(), { reviewed: false })).not.toContain('今すぐ次のパックを追加');
  });

  it('ready, blocked, paused, re-add, complete', () => {
    const ready = render(running({ ready: true }));
    expect(ready).toContain('次のパックが届きました！');
    expect(ready).toContain('Intermediate 8');
    expect(ready).toContain('＋ 追加する');
    expect(render(running({ ready: true, blocked_by_backlog: true, due_count: 34 }))).toContain('先に復習しよう（復習待ち 34枚）');
    const paused = render(running({ paused: true }));
    expect(paused).toContain('一時停止中');
    expect(paused).toContain('再開');
    const readd = render(running({ current: { ...current, in_my_deck: false } }));
    expect(readd).toContain('「Intermediate 7」がマイデッキにありません');
    expect(readd).toContain('＋ 追加する');
    expect(render(running({ complete: true, next: null }))).toContain('コース完了！');
  });

  it('English level names in English mode', () => {
    setLang('en');
    expect(render(running())).toContain('Course · Intermediate');
  });
});

describe('CourseNote', () => {
  const note = (n) => renderToStaticMarkup(<CourseNote note={n} />);
  it('one skipped pack, two, and more than two', () => {
    expect(note({ skipped: ['Beginner 3'] })).toContain('Beginner 3 の単語はもう全部持っているので、とばしました。');
    expect(note({ skipped: ['Beginner 3', 'Beginner 4'] })).toContain('Beginner 3、Beginner 4 の単語はもう全部持っているので、とばしました。');
    expect(note({ skipped: ['Beginner 3', 'Beginner 4', 'Beginner 5', 'Beginner 6'] }))
      .toContain('Beginner 3、Beginner 4 ほか2パックの単語はもう全部持っているので、とばしました。');
  });
  it('a level clear', () => {
    const html = note({ skipped: [], levelClear: { from: '基本の単語 / Beginner', to: '標準の単語 / Intermediate' } });
    expect(html).toContain('基本の単語 クリア！');
    expect(html).toContain('次は 標準の単語 です。');
  });
  it('nothing to say', () => {
    expect(note(null)).toBe('');
    expect(note({ skipped: [] })).toBe('');
  });
});

describe('Settings → コース', () => {
  const section = (status) => renderToStaticMarkup(<CourseSection course={{ status, onChangeLevel() {}, onTogglePause() {}, onLevelCheck() {} }} />);
  it('hidden without the course feature', () => {
    expect(renderToStaticMarkup(<CourseSection course={null} />)).toBe('');
  });
  it('a running course: level, pack, change / pause / level check again', () => {
    const html = section(running());
    expect(html).toContain('標準の単語');
    expect(html).toContain('Intermediate 7 / 56');
    expect(html).toContain('レベルを変える');
    expect(html).toContain('>一時停止</button>');
    expect(html).toContain('レベルチェックをもう一度');
    expect(section(running({ paused: true }))).toContain('再開');
  });
  it('no course yet', () => {
    const html = section({ level: null });
    expect(html).toContain('コースはまだ選んでいません。');
    expect(html).not.toContain('>一時停止</button>');
  });
});
