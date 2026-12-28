// Tests for the review button on My Cards. Run with: npm test
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import MyCardsTab, { ReviewButton, AnswerModeSwitch, AboutButton } from './MyCardsTab';
import { extraDueTotal } from '../lib/srs';

const render = (dueCount) => renderToStaticMarkup(<ReviewButton dueCount={dueCount} loading={false} onReview={() => {}} />);

describe('review button', () => {
  it('shows this round (20) in the pill and the full total under the label when more are due', () => {
    const html = render(45);
    expect(html).toContain('>20枚</span>');
    expect(html).toMatch(/全<span[^>]*>45<\/span>枚の復習があります/);
  });

  it('writes big totals with a comma', () => {
    expect(render(1200)).toMatch(/全<span[^>]*>1,200<\/span>枚/);
  });

  it('shows no total line when 20 or fewer are due', () => {
    expect(render(20)).toContain('>20枚</span>');
    expect(render(20)).not.toContain('の復習があります');
    expect(render(5)).toContain('>5枚</span>');
    expect(render(5)).not.toContain('の復習があります');
  });

  it('shows no total line when nothing is due', () => {
    const html = render(0);
    expect(html).toContain('復習するカードはありません');
    expect(html).not.toContain('の復習があります');
  });

  it('returns the total only above the session size', () => {
    expect(extraDueTotal(21)).toBe(21);
    expect(extraDueTotal(20)).toBeNull();
    expect(extraDueTotal(0)).toBeNull();
  });
});

describe('review button with another 1回の枚数', () => {
  const renderSize = (dueCount, sessionSize) =>
    renderToStaticMarkup(<ReviewButton dueCount={dueCount} loading={false} onReview={() => {}} sessionSize={sessionSize} />);

  it('caps the pill at the chosen size and shows the total only above it', () => {
    expect(renderSize(15, 10)).toContain('>10枚</span>');
    expect(renderSize(15, 10)).toMatch(/全<span[^>]*>15<\/span>枚/);
    expect(renderSize(25, 30)).toContain('>25枚</span>');
    expect(renderSize(25, 30)).not.toContain('の復習があります');
  });

  it('extraDueTotal uses the chosen size', () => {
    expect(extraDueTotal(15, 10)).toBe(15);
    expect(extraDueTotal(25, 30)).toBeNull();
  });
});

describe('wide screens', () => {
  const tab = (wide) => renderToStaticMarkup(
    <MyCardsTab
      decks={[{ id: 1, name: 'Unit 1' }, { id: 2, name: 'Unit 2' }]} dueRows={[]} nextReview={null} stats={null}
      onReview={() => {}} onOpenPlan={() => {}} onRemove={() => {}} onOpenMastered={() => {}} loading={false} removingDeckId={null}
      wide={wide}
    />
  );

  it('uses two columns, with the decks one per row', () => {
    const html = tab(true);
    expect(html).toContain('grid-template-columns:440px minmax(0, 1fr)');
    expect(html).not.toContain('repeat(2');
    expect(html).toContain('min-height:76px');
  });

  it('keeps one column on phones', () => {
    const html = tab(false);
    // one column, exactly as wide as the screen (minmax(0, 1fr)); the wide layout's 440 px column is absent
    expect(html).toContain('grid-template-columns:minmax(0, 1fr)');
    expect(html).not.toContain('440px');
    expect(html).toContain('min-height:64px');
  });
});

describe('next review line (nothing due)', () => {
  const line = (nextReview, dueCount = 0) => renderToStaticMarkup(
    <ReviewButton dueCount={dueCount} loading={false} onReview={() => {}} nextReview={nextReview} onOpenPlan={() => {}} />
  );
  const soon = { text: '次の復習：2時間後に 7枚', tappable: true };

  it('shows the line under 復習するカードはありません, and the button opens the plan', () => {
    const html = line(soon);
    expect(html).toContain('復習するカードはありません');
    expect(html).toContain('次の復習：2時間後に 7枚');
    expect(html).toContain('›');
    expect(html).not.toContain('disabled');
    expect(html).toContain('aria-haspopup="dialog"');
  });

  it('shows the line but cannot be tapped when the review is after tomorrow', () => {
    const html = line({ text: '次の復習：10月20日に 7枚', tappable: false });
    expect(html).toContain('次の復習：10月20日に 7枚');
    expect(html).not.toContain('›');
    expect(html).toContain('disabled');
  });

  it('looks like before with no next review (no cards, or all Mastered)', () => {
    expect(line(null)).toBe(render(0));
  });

  it('only shows the line when nothing is due', () => {
    expect(line(soon, 5)).not.toContain('次の復習');
  });
});

describe('answer mode switch タップ / タイピング / 手書き', () => {
  const html = (mode, handwritingEnabled = true) =>
    renderToStaticMarkup(<AnswerModeSwitch mode={mode} onChange={() => {}} handwritingEnabled={handwritingEnabled} />);

  it('shows the label and the three choices', () => {
    const h = html('off');
    expect(h).toContain('答え方（日本語 → English）');
    expect(h).toContain('>タップ</button>');
    expect(h).toContain('>タイピング</button>');
    expect(h).toContain('>手書き</button>');
  });

  it('marks the chosen one and shows its note', () => {
    expect(html('off')).toMatch(/aria-pressed="true"[^>]*>タップ</);
    expect(html('typing')).toMatch(/aria-pressed="true"[^>]*>タイピング</);
    expect(html('typing')).toContain('英語をタイプして答えます。正しいスペルで +1 EXP');
    expect(html('handwriting')).toMatch(/aria-pressed="true"[^>]*>手書き</);
    expect(html('handwriting')).toContain('英語を手書きで答えます');
    expect(html('handwriting')).not.toContain('Pencil');
  });

  it('hides 手書き when handwriting is switched off', () => {
    expect(html('off', false)).not.toContain('手書き');
    expect(html('handwriting', false)).toMatch(/aria-pressed="true"[^>]*>タップ</);
  });

  it('is on My Cards', () => {
    const h = renderToStaticMarkup(<MyCardsTab decks={[]} dueRows={[]} stats={null} onReview={() => {}} answerMode="typing" />);
    expect(h).toContain('答え方（日本語 → English）');
  });
});

describe('What is Polyvo? button', () => {
  it('is a pill with an accent outline, accent-colored text and an aria-label', () => {
    const html = renderToStaticMarkup(<AboutButton onOpen={() => {}} />);
    expect(html).toContain('aria-label="Polyvoとは？"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('border:2px solid var(--accent)');
    expect(html).toContain('color:var(--accentText)');
    expect(html).toContain('Polyvoとは？</button>');
  });

  it('sits on the My Cards dashboard', () => {
    const html = renderToStaticMarkup(<MyCardsTab decks={[]} dueRows={[]} stats={null} onReview={() => {}} />);
    expect(html).toContain('Polyvoとは？');
  });
});

describe('empty My Cards (no decks yet)', () => {
  const html = renderToStaticMarkup(<MyCardsTab decks={[]} dueRows={[]} stats={null} onReview={() => {}} />);

  it('explains in Japanese how to add a deck', () => {
    expect(html).toContain('まだパックがありません');
    expect(html).toContain('「単語パック」タブで教科書のユニットを選んで、「＋ マイデッキに追加」をタップしよう。');
    expect(html).not.toContain('Personal Rotation');
  });

  it('has a button to the Word Packs tab', () => {
    expect(html).toMatch(/<button[^>]*>単語パックを見る<\/button>/);
  });
});

describe('追加した単語 row (words added from the dictionary)', () => {
  const due = [{ word_id: 'w1', direction: 'en2jp', words: { deck_words: [{ deck_id: 'other' }], user_words: [{ word_id: 'w1' }] } }];

  it('shows one row after the packs, with the word count and due cards', () => {
    const html = renderToStaticMarkup(<MyCardsTab decks={[{ id: 'd1', name: 'Words 1' }]} singleWordCount={3} dueRows={due} stats={null} onReview={() => {}} />);
    expect(html.indexOf('追加した単語')).toBeGreaterThan(html.indexOf('Words 1'));
    expect(html).toContain('3語・辞書から追加');
    expect(html).toMatch(/追加した単語[\s\S]*復習 <span[^>]*>1<\/span>枚/);
  });

  it('replaces the empty panel when there are only single words', () => {
    const html = renderToStaticMarkup(<MyCardsTab decks={[]} singleWordCount={1} dueRows={[]} stats={null} onReview={() => {}} />);
    expect(html).toContain('追加した単語');
    expect(html).not.toContain('まだパックがありません');
  });

  it('no row without single words', () => {
    expect(renderToStaticMarkup(<MyCardsTab decks={[]} dueRows={[]} stats={null} onReview={() => {}} />)).not.toContain('追加した単語');
  });
});

describe('並び順 (sorting 追加したパック)', () => {
  const textbooks = [{ id: 'tb', name: 'New Horizon 1', school_level: 'JHS', units: [
    { id: 'u1', name: 'Unit 1', unit_order: 1, decks: [{ id: 'nh1', name: 'Unit 1' }] },
    { id: 'u2', name: 'Unit 2', unit_order: 2, decks: [{ id: 'nh2', name: 'Unit 2' }] },
  ] }];
  const collections = [{ id: 'core', name: 'コア単語 / Core', children: [{ id: 'beg', name: '基本の単語 / Beginner', children: [], decks: [{ id: 'b2', name: 'Beginner 2' }, { id: 'b10', name: 'Beginner 10' }] }], decks: [] }];
  const decks = [
    { id: 'b10', name: 'Beginner 10', added_at: '2026-11-01T00:00:00Z' },
    { id: 'nh2', name: 'Unit 2', units: { name: 'Unit 2', textbooks: { name: 'New Horizon 1' } }, added_at: '2026-11-02T00:00:00Z' },
    { id: 'b2', name: 'Beginner 2', added_at: '2026-11-03T00:00:00Z' },
    { id: 'nh1', name: 'Unit 1', units: { name: 'Unit 1', textbooks: { name: 'New Horizon 1' } }, added_at: '2026-11-04T00:00:00Z' },
  ];
  const tab = (packSort) => renderToStaticMarkup(
    <MyCardsTab decks={decks} singleWordCount={2} dueRows={[]} stats={null} onReview={() => {}} textbooks={textbooks} collections={collections} packSort={packSort} />,
  );
  const order = (h) => ['>Unit 1<', '>Unit 2<', '>Beginner 2<', '>Beginner 10<'].map((n) => h.indexOf(n));

  it('単語パック順: library order with group headings, 追加した単語 last', () => {
    const h = tab('library');
    expect(h).toMatch(/aria-pressed="true"[^>]*>単語パック順</);
    const [u1, u2, b2, b10] = order(h);
    expect(u1).toBeLessThan(u2);
    expect(u2).toBeLessThan(b2);
    expect(b2).toBeLessThan(b10);
    expect(h).toMatch(/data-pack-group=""[^>]*>New Horizon 1</);
    expect(h).toMatch(/data-pack-group=""[^>]*>コア単語 › 基本の単語</);
    expect(h.match(/data-pack-group/g)).toHaveLength(2);
    expect(h.lastIndexOf('追加した単語')).toBeGreaterThan(b10);
  });
  it('新しい順: newest first, no headings', () => {
    const h = tab('newest');
    const [u1, u2, b2, b10] = order(h);
    expect(u1).toBeLessThan(b2);
    expect(b2).toBeLessThan(u2);
    expect(u2).toBeLessThan(b10);
    expect(h).not.toContain('data-pack-group');
  });
  it('no switch with a single pack', () => {
    const h = renderToStaticMarkup(<MyCardsTab decks={[decks[0]]} dueRows={[]} stats={null} onReview={() => {}} />);
    expect(h).not.toContain('並び順');
  });
});
