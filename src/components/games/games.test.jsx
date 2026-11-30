// Screens of the practice games, rendered as markup (no DOM, like the other screen tests).
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('../../lib/api', () => ({
  fetchDeckWords: vi.fn(), fetchGameWordsMyDeck: vi.fn(), fetchGameWordsSingle: vi.fn(), fetchGameBests: vi.fn(), saveGameResult: vi.fn(),
}));

const GameWordChooser = (await import('./GameWordChooser')).default;
const GameBrowse = (await import('./GameBrowse')).default;
const { ReadyPanel, GameResult } = await import('./GameScreen');
const { MatchBoard } = await import('./MatchRush');
const { AnswerRow } = await import('./Scramble');
const { OptionButton } = await import('./ListeningPick');
const { GamePickerBody } = await import('./GamePickerSheet');
const MyCardsTab = (await import('../MyCardsTab')).default;
const { matchStart, buildBoards } = await import('../../lib/games/match');
const { scrambleStart } = await import('../../lib/games/scramble');
const { seededRandom } = await import('../../lib/games/random');

const cache = { pack: () => new Promise(() => {}), myDeck: () => new Promise(() => {}) };
const decks = [{ id: 'd1', name: 'Unit 1', units: { name: 'Unit 1', textbooks: { name: 'New Horizon 1' } } }, { id: 'd2', name: 'Unit 2' }];
const chooser = (props = {}) => renderToStaticMarkup(
  <GameWordChooser game="match" myDecks={decks} choice={{ ticked: [], random: false }} cache={cache}
    onToggle={() => {}} onRandom={() => {}} onBrowse={() => {}} onStart={() => {}} onBack={() => {}} {...props} />,
);

describe('単語をえらぶ', () => {
  it('My Packs first, then other packs and Random from My Deck, with N/5', () => {
    const h = chooser();
    expect(h).toContain('単語をえらぶ');
    expect(h).toContain('パックは5つまで');
    expect(h).toContain('0/5');
    expect(h.indexOf('追加したパック')).toBeLessThan(h.indexOf('他のパックから選ぶ'));
    expect(h.indexOf('他のパックから選ぶ')).toBeLessThan(h.indexOf('マイデッキからランダム'));
    expect(h).toContain('New Horizon 1 · Unit 1');
  });

  it('スタート is disabled until something is chosen', () => {
    expect(chooser()).toMatch(/<button type="button" disabled=""[^>]*>スタート</);
  });

  it('counts every ticked pack, also ones found while browsing (shown in their own list)', () => {
    const h = chooser({ choice: { ticked: [{ id: 'd1', name: 'Unit 1' }, { id: 'x9', name: 'Beginner 3' }], random: false } });
    expect(h).toContain('2/5');
    expect(h).toContain('Beginner 3');
    expect(h.match(/aria-checked="true"/g)).toHaveLength(2);
    // two packs = a mix: bests are not saved
    expect(h).toContain('ベストは1つのパックで遊んだときだけ記録されます');
  });

  it('at 5 packs the others can\'t be ticked', () => {
    const ticked = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, name: `P${id}` }));
    const h = chooser({ choice: { ticked, random: false } });
    expect(h).toContain('5/5');
    expect(h).toMatch(/aria-checked="false" aria-label="Unit 1をえらぶ" disabled=""/);
  });

  it('shows the 追加した単語 row and each pack\'s best for this game', () => {
    const h = chooser({ singleWordCount: 3, bests: { d1: { score: 0, ms: 42345 } } });
    expect(h).toContain('追加した単語');
    expect(h).toContain('ベスト 42.3秒');
    const l = chooser({ game: 'listening', bests: { d1: { score: 8, ms: 60000 } } });
    expect(l).toContain('ベスト 正解 8');
  });

  it('Random from My Deck unticks the packs on screen and says bests aren\'t saved', () => {
    const h = chooser({ choice: { ticked: [{ id: 'd1', name: 'Unit 1' }], random: true } });
    expect(h).toMatch(/role="checkbox" aria-checked="true"[^>]*>.*マイデッキからランダム/);
    expect(h).toContain('ベストは1つのパックで遊んだときだけ記録されます');
  });

  it('always says games don\'t change My Deck levels', () => {
    expect(chooser()).toContain('ゲームの結果はマイデッキのレベルに影響しません');
  });
});

describe('他のパックから選ぶ', () => {
  it('shows ticked packs as 選択中 and the N/5 count', () => {
    const h = renderToStaticMarkup(
      <GameBrowse textbooks={[]} collections={[]} loading={false} path={{ screen: 'hub', level: 'JHS' }} onNavigate={() => {}}
        ticked={[{ id: 'd1', name: 'Unit 1' }]} onToggle={() => {}} onDone={() => {}} />,
    );
    expect(h).toContain('1/5');
    expect(h).toContain('えらびおわる');
    expect(h).toContain('教科書パック');
  });
});

describe('ready screen and result', () => {
  it('ready: the game, the words, スタート; a single pack shows its best', () => {
    const h = renderToStaticMarkup(<ReadyPanel game="scramble" title="Unit 1" count={10} best={{ score: 0, ms: 30000 }} singlePack onStart={() => {}} />);
    expect(h).toContain('並べかえ');
    expect(h).toContain('文字を並べかえて英単語をつくろう！');
    expect(h).toContain('10語');
    expect(h).toContain('ベスト 30.0秒');
    expect(h).toContain('>スタート</button>');
    expect(h).not.toContain('ベストは1つのパック');
  });

  it('ready for a mix: no best, the note instead', () => {
    const h = renderToStaticMarkup(<ReadyPanel game="match" title="2つのパック" count={24} best={null} singlePack={false} onStart={() => {}} />);
    expect(h).toContain('ベストは1つのパックで遊んだときだけ記録されます');
  });

  it('result: time, ベスト更新！ when the save says so, もう一度 / もどる', () => {
    const h = renderToStaticMarkup(<GameResult game="match" result={{ score: 0, ms: 41234 }} total={12} singlePack best={{ score: 0, ms: 50000 }}
      saved={{ best_ms: 41234, best_score: 0, plays: 3, is_new_best: true }} onAgain={() => {}} onBack={() => {}} />);
    expect(h).toContain('タイム');
    expect(h).toContain('41.2秒');
    expect(h).toContain('ベスト更新！');
    expect(h).toContain('もう一度');
    expect(h).toContain('もどる');
  });

  it('result: not a new best shows the best; a failed save shows the old best and no ベスト更新！', () => {
    const notNew = renderToStaticMarkup(<GameResult game="match" result={{ score: 0, ms: 60000 }} total={12} singlePack best={{ score: 0, ms: 50000 }}
      saved={{ best_ms: 50000, best_score: 0, plays: 4, is_new_best: false }} onAgain={() => {}} onBack={() => {}} />);
    expect(notNew).toContain('ベスト 50.0秒');
    expect(notNew).not.toContain('ベスト更新！');
    const offline = renderToStaticMarkup(<GameResult game="match" result={{ score: 0, ms: 40000 }} total={12} singlePack best={{ score: 0, ms: 50000 }}
      saved={null} onAgain={() => {}} onBack={() => {}} />);
    expect(offline).not.toContain('ベスト更新！');
  });

  it('Listening result: correct out of total, the time under it; a mix shows only the note', () => {
    const h = renderToStaticMarkup(<GameResult game="listening" result={{ score: 8, ms: 65000 }} total={10} singlePack={false} best={null}
      saved={null} onAgain={() => {}} onBack={() => {}} />);
    expect(h).toContain('8 / 10');
    expect(h).toContain('65.0秒');
    expect(h).toContain('ベストは1つのパックで遊んだときだけ記録されます');
    expect(h).not.toContain('ベスト更新！');
  });
});

describe('game boards', () => {
  const words = Array.from({ length: 6 }, (_, i) => ({ id: `w${i}`, en: `word${i}`, jp: `ことば${i}`, alts: [], pos: null, audioPath: null }));

  it('Match Rush: 6 English and 6 Japanese tiles', () => {
    const h = renderToStaticMarkup(<MatchBoard state={matchStart(buildBoards(words, seededRandom(1)))} wide onTap={() => {}} />);
    expect(h.match(/lang="en"/g)).toHaveLength(6);
    expect(h.match(/lang="ja"/g)).toHaveLength(6);
  });

  it('Scramble: letter slots, a fixed apostrophe and a gap between words', () => {
    const h = renderToStaticMarkup(<AnswerRow state={scrambleStart("o'clock now", seededRandom(2))} size={44} solved={false} onReturn={() => {}} />);
    expect(h).toContain(">&#x27;</span>");
    expect(h.match(/border:2px dashed/g)).toHaveLength(9);
  });

  it('Listening: the right answer gets ✓ after answering', () => {
    expect(renderToStaticMarkup(<OptionButton text="犬" state="right" disabled onPick={() => {}} />)).toContain('✓');
    expect(renderToStaticMarkup(<OptionButton text="犬" state="idle" onPick={() => {}} />)).not.toContain('✓');
  });
});

describe('game picker and My Deck rows', () => {
  it('the picker: the pack, three games, and a message when there aren\'t enough words', () => {
    const h = renderToStaticMarkup(<GamePickerBody deckName="Unit 1" message="単語が足りません" onPick={() => {}} />);
    expect(h).toContain('Unit 1');
    expect(h).toContain('単語が足りません');
    for (const name of ['マッチラッシュ', 'リスニング', '並べかえ']) expect(h).toContain(name);
  });

  it('My Deck: a game button at the start of each pack row (far from ×), not on 追加した単語', () => {
    const h = renderToStaticMarkup(<MyCardsTab decks={[{ id: 'd1', name: 'Words 1' }]} singleWordCount={2} dueRows={[]} stats={null} onReview={() => {}} onGames={() => {}} />);
    expect(h.match(/aria-label="Words 1でゲーム"/g)).toHaveLength(1);
    expect(h).not.toContain('追加した単語でゲーム');
    // order in the row: game button, pack name, then × at the far end
    const game = h.indexOf('aria-label="Words 1でゲーム"');
    const name = h.indexOf('Words 1</span>', game);
    const remove = h.indexOf('aria-label="削除 (Remove)"', game);
    expect(game).toBeLessThan(name);
    expect(name).toBeLessThan(remove);
    expect(renderToStaticMarkup(<MyCardsTab decks={[{ id: 'd1', name: 'Words 1' }]} dueRows={[]} stats={null} onReview={() => {}} />)).not.toContain('でゲーム');
  });
});
