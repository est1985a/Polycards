// Phone-width rules (fix/phone-layout, 2026-12-28). jsdom can't measure widths, so these check the
// styles that keep each screen inside a 320–412 px phone. The real widths were measured with Playwright
// (document.documentElement.scrollWidth === clientWidth on every main screen). Run with: npm test
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import MyCardsTab from './MyCardsTab';
import SegmentedSwitch from './SegmentedSwitch';
import LiveQuizSetup from './live/LiveQuizSetup';
import { GameTile, GameTileList } from './games/GameTiles';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = (file) => readFileSync(fileURLToPath(new URL(file, import.meta.url)), 'utf8');

const myDeck = (wide = false) => renderToStaticMarkup(
  <MyCardsTab
    decks={[{ id: 'd1', name: 'Intermediate 12', source: 'Core · Intermediate' }, { id: 'd2', name: '5-1', source: 'Power On: English Communication 1 · Lesson 5' }]}
    dueRows={Array.from({ length: 400 }, (_, i) => ({ word_id: `w${i}`, direction: 'jp2en', words: { deck_words: [{ deck_id: 'd1' }], user_words: [] } }))}
    nextReview={null} stats={null} onReview={() => {}} onOpenPlan={() => {}} onRemove={() => {}} onOpenMastered={() => {}}
    loading={false} removingDeckId={null} wide={wide}
  />,
);

describe('My Deck on a phone', () => {
  it('limits its one column to the screen, so one long card can not widen every card', () => {
    // Without a template the implicit column grew to the widest card's minimum width (a pack row with a
    // big due count): every card ran past the right edge of a 360 px phone.
    const html = myDeck();
    expect(html.match(/display:grid;grid-template-columns:minmax\(0, 1fr\)/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it('lets the due pill move under the pack name instead of widening the row', () => {
    const html = myDeck();
    expect(html).toContain('flex-wrap:wrap');
    expect(html).toMatch(/margin-left:auto;[^"]*white-space:nowrap[^"]*">.*400/);
    expect(html).not.toContain('overflow-wrap:normal'); // the old rule that kept a long name from ever breaking
  });

  it('keeps the long textbook name from deciding the row width (only its longest word counts)', () => {
    expect(myDeck()).toContain('width:min-content;min-width:100%');
  });

  it('has no CSS rule left that overrides the pill on narrow phones', () => {
    expect(src('../index.css')).not.toContain('.deck-due');
  });
});

describe('SegmentedSwitch rows', () => {
  const opts = ['Overview', 'Roster', 'Ranking', 'Assignments'].map((v) => ({ value: v, label: v }));

  it('moves buttons onto a second row and never breaks a label inside a word', () => {
    const html = renderToStaticMarkup(<SegmentedSwitch options={opts} value="Overview" onChange={() => {}} label="views" rows />);
    expect(html).toContain('flex-wrap:wrap');
    expect(html).toContain('overflow-wrap:break-word');
    expect(html).not.toContain('overflow-wrap:anywhere');
  });

  it('stays one row without it (wide screens, other switches)', () => {
    const html = renderToStaticMarkup(<SegmentedSwitch options={opts} value="Overview" onChange={() => {}} label="views" />);
    expect(html).toContain('flex-wrap:nowrap');
    expect(html).toContain('white-space:nowrap');
  });

  it('is used by the class page views on phones', () => {
    expect(src('./ClassPage.jsx')).toMatch(/onChange=\{onView\}[^\n]*rows=\{!wide\}/);
  });
});

describe('live quiz setup on a phone', () => {
  const setup = (wide) => renderToStaticMarkup(
    <LiveQuizSetup classes={[{ id: 'c1', name: '1年A組', school_year: 2026 }]} library={[]} collections={null} onCreate={async () => {}} wide={wide} />,
  );

  it('lets the direction and goal switches flow onto more rows with whole labels', () => {
    const html = setup(false);
    expect(html.match(/role="group"[^>]*style="display:flex;flex-wrap:wrap/g)?.length).toBe(2);
    expect(html).not.toContain('overflow-wrap:anywhere');
  });

  it('keeps one-row switches on wide screens', () => {
    expect(setup(true)).not.toMatch(/role="group"[^>]*style="display:flex;flex-wrap:wrap/);
  });

  it('puts the "not study" note under the intro on phones, so the sticky bar stays small', () => {
    const phone = setup(false);
    const note = 'ライブクイズはゲームです';
    expect(phone.indexOf(note)).toBeGreaterThan(-1);
    expect(phone.indexOf(note)).toBeLessThan(phone.indexOf('ライブクイズを作る'));
    const wide = setup(true);
    expect(wide.indexOf(note)).toBeGreaterThan(wide.indexOf('ライブクイズを作る'));
  });
});

describe('games on a phone', () => {
  it('lets a long game name wrap between words in the list tiles', () => {
    const html = renderToStaticMarkup(<GameTile game="possort" onPick={() => {}} />);
    expect(html).not.toContain('white-space:nowrap');
  });

  it('limits the one-column tile lists to the screen', () => {
    expect(renderToStaticMarkup(<GameTileList onPick={() => {}} />)).toContain('grid-template-columns:minmax(0, 1fr)');
    expect(src('./TrainingTab.jsx')).toContain('wide ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)"');
  });

  it('lets the word chooser title wrap and limits its column', () => {
    const code = src('./games/GameWordChooser.jsx');
    expect(code).toContain('gridTemplateColumns: "minmax(0, 1fr)"');
    expect(code).not.toMatch(/games\.choose\.title[^\n]*nowrap|nowrap[^\n]*games\.choose\.title/);
  });
});

describe('the pack editor on a phone', () => {
  // Measured with Playwright at 320 and 390 px in both languages; this keeps the rules that made it fit.
  const files = ['./SchoolPacks.jsx', './PackEditor.jsx', './PackRows.jsx', './PackPasteSheet.jsx', './PackWordSheet.jsx'];
  it('every one-column grid is limited to the screen', () => {
    for (const file of files) expect(src(file), file).not.toMatch(/gridTemplateColumns: (wide \? [^:]+ : )?"1fr"/);
  });
  it('the 先生 | 生徒 | パック switch may use a second row', () => {
    expect(src('./SchoolPage.jsx')).toContain('rows={showPacks && !wide}');
  });
});
