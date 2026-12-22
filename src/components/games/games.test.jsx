// Screens of the practice games, rendered as markup (no DOM, like the other screen tests).
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('../../lib/api', () => ({
  fetchDeckWords: vi.fn(), fetchGameWordsMyDeck: vi.fn(), fetchGameWordsSingle: vi.fn(), fetchGameBests: vi.fn(), saveGameResult: vi.fn(),
}));

const GameWordChooser = (await import('./GameWordChooser')).default;
const { default: GameScreen, ReadyPanel, GameResult } = await import('./GameScreen');
const { MatchBoard } = await import('./MatchRush');
const { AnswerRow } = await import('./Scramble');
const { OptionButton } = await import('./ListeningPick');
const { default: Memory } = await import('./Memory');
const { memoryStart } = await import('../../lib/games/memory');
const { SpeedQuestion } = await import('./SpeedQuiz');
const { default: PosSort, PosBin } = await import('./PosSort');
const { posSortStart } = await import('../../lib/games/possort');
const { default: WordRain, RainModeSwitch } = await import('./WordRain');
const { rainStart, typedCatches } = await import('../../lib/games/rain');
const { speedStart } = await import('../../lib/games/speed');
const { default: FillGap, GapSentence } = await import('./FillGap');
const { gapStart, findGap } = await import('../../lib/games/gap');
const { gameWord } = await import('../../lib/games/words');
const { setLang } = await import('../../i18n');
const { GamePickerBody } = await import('./GamePickerSheet');
const MyCardsTab = (await import('../MyCardsTab')).default;
const { matchStart, buildBoards } = await import('../../lib/games/match');
const { scrambleStart } = await import('../../lib/games/scramble');
const { seededRandom } = await import('../../lib/games/random');

const cache = { pack: () => new Promise(() => {}), myDeck: () => new Promise(() => {}) };
const decks = [{ id: 'd1', name: 'Unit 1', units: { name: 'Unit 1', textbooks: { name: 'New Horizon 1' } } }, { id: 'd2', name: 'Unit 2' }];
const chooser = (props = {}) => renderToStaticMarkup(
  <GameWordChooser game="match" myDecks={decks} ticked={[]} cache={cache} tab="mine" libPath={{ screen: 'hub', level: 'JHS' }}
    onToggle={() => {}} onTab={() => {}} onLibNavigate={() => {}} onStart={() => {}} onBack={() => {}} {...props} />,
);

describe('単語を選ぶ', () => {
  it('追加したパック follows the shared 並び順 (newest first here), 追加した単語 last', () => {
    const dated = [{ ...decks[0], added_at: '2026-11-01T00:00:00Z' }, { ...decks[1], added_at: '2026-11-02T00:00:00Z' }];
    const h = chooser({ myDecks: dated, singleWordCount: 2, packSort: 'newest' });
    expect(h).toMatch(/aria-pressed="true"[^>]*>新しい順</);
    expect(h.indexOf('>Unit 2<')).toBeLessThan(h.indexOf('>Unit 1<'));
    expect(h.lastIndexOf('追加した単語')).toBeGreaterThan(h.indexOf('>Unit 1<'));
    expect(h).not.toContain('data-pack-group');
  });
  it('header with N/5 and スタート, then Random from My Deck, then the 追加したパック | 他のパック switch', () => {
    const h = chooser();
    expect(h).toContain('単語を選ぶ');
    expect(h).toContain('0/5');
    expect(h).toMatch(/<button type="button" disabled=""[^>]*>スタート</);
    expect(h.indexOf('スタート')).toBeLessThan(h.indexOf('マイデッキからランダムで遊ぶ'));
    expect(h.indexOf('マイデッキからランダムで遊ぶ')).toBeLessThan(h.indexOf('aria-pressed="true"'));
    expect(h).toMatch(/aria-pressed="true"[^>]*>追加したパック</);
    expect(h).toMatch(/aria-pressed="false"[^>]*>他のパック</);
    expect(h).toContain('New Horizon 1 · Unit 1');
    expect(h.match(/position:sticky/g)).toHaveLength(2);
  });

  it('ticked packs show as chips with ×, also ones from the other tab; a mix says bests aren\'t saved', () => {
    const h = chooser({ ticked: [{ id: 'd1', name: 'Unit 1' }, { id: 'x9', name: 'Beginner 3', source: 'コア単語 / Core · 基本の単語 / Beginner' }] });
    expect(h).toContain('基本の単語 / Beginner </span>Beginner 3');
    expect(h).toContain('2/5');
    expect(h).toContain('aria-label="Beginner 3をはずす"');
    expect(h).toContain('aria-label="Unit 1をはずす"');
    expect(h.match(/aria-checked="true"/g)).toHaveLength(1); // Unit 1 in 追加したパック (Beginner 3 isn't in this tab)
    expect(h).toContain('ベストは1つのパックで遊んだときだけ記録されます');
  });

  it('no chips when nothing is ticked', () => {
    expect(chooser()).not.toContain('をはずす');
  });

  it('at 5 packs the others can\'t be ticked', () => {
    const ticked = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, name: `P${id}` }));
    const h = chooser({ ticked });
    expect(h).toContain('5/5');
    expect(h).toMatch(/aria-checked="false" aria-label="Unit 1を選ぶ" disabled=""/);
  });

  it('shows the 追加した単語 row and each pack\'s best for this game', () => {
    const h = chooser({ singleWordCount: 3, bests: { d1: { score: 0, ms: 42345 } } });
    expect(h).toContain('追加した単語');
    expect(h).toContain('ベスト 42.3秒');
    const l = chooser({ game: 'listening', bests: { d1: { score: 8, ms: 60000 } } });
    expect(l).toContain('ベスト 正解 8');
  });

  it('the 他のパック tab shows the Word Packs library', () => {
    const h = chooser({ tab: 'other', textbooks: [], collections: [] });
    expect(h).toMatch(/aria-pressed="true"[^>]*>他のパック</);
    expect(h).toContain('教科書パック');
    expect(h).not.toContain('New Horizon 1 · Unit 1');
  });

  it('always says games don\'t change My Deck levels', () => {
    expect(chooser()).toContain('ゲームの結果はマイデッキのレベルに影響しません');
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

  it('result: time, ベスト更新！ when the save says so, もう一度 / 戻る', () => {
    const h = renderToStaticMarkup(<GameResult game="match" result={{ score: 0, ms: 41234 }} total={12} singlePack best={{ score: 0, ms: 50000 }}
      saved={{ best_ms: 41234, best_score: 0, plays: 3, is_new_best: true }} onAgain={() => {}} onBack={() => {}} />);
    expect(h).toContain('タイム');
    expect(h).toContain('41.2秒');
    expect(h).toContain('ベスト更新！');
    expect(h).toContain('もう一度');
    expect(h).toContain('戻る');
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

describe('score games', () => {
  it('Speed Quiz result: only the count (always 60 s), and the best as 正解 N', () => {
    const h = renderToStaticMarkup(<GameResult game="speed" result={{ score: 23, ms: 60000 }} total={40} singlePack best={{ score: 25, ms: 60000 }}
      saved={{ best_ms: 60000, best_score: 25, plays: 2, is_new_best: false }} onAgain={() => {}} onBack={() => {}} />);
    expect(h).toContain('正解');
    expect(h).toContain('>23</div>');
    expect(h).not.toContain('60.0秒');
    expect(h).not.toContain('/ 40');
    expect(h).toContain('ベスト 正解 25');
  });

  it('a failed save (null, e.g. before the SQL is run) still shows the result, without ベスト更新！', () => {
    const h = renderToStaticMarkup(<GameResult game="listening" result={{ score: 7, ms: 50000 }} total={10} singlePack best={null}
      saved={null} onAgain={() => {}} onBack={() => {}} />);
    expect(h).toContain('7 / 10');
    expect(h).not.toContain('ベスト更新！');
    expect(h).toContain('もう一度');
  });

  it('the ready screen can show an extra control above スタート', () => {
    const h = renderToStaticMarkup(<ReadyPanel game="match" title="Unit 1" count={6} best={null} singlePack extra={<span id="extra-x" />} onStart={() => {}} />);
    expect(h.indexOf('extra-x')).toBeLessThan(h.indexOf('>スタート<'));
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

  it('Memory: 12 face-down cards, 4 across on wide screens, the words hidden', () => {
    const h = renderToStaticMarkup(<Memory start={memoryStart(words, seededRandom(3))} wide onProgress={() => {}} onDone={() => {}} />);
    expect(h.match(/class="memory-card"/g)).toHaveLength(12);
    expect(h).toContain('repeat(4, minmax(0, 1fr))');
    expect(h.match(/aria-pressed="false"/g)).toHaveLength(12);
    expect(h).toContain('aria-label="カード 1（うら）"');
    expect(h).not.toContain('class="memory-card-inner is-up"');
  });

  it('Speed Quiz: the English word, its 品詞 chip and 4 meanings; after a wrong pick, ✓ on the right one', () => {
    const ws = words.map((x, i) => ({ ...x, pos: i === 0 ? 'noun' : null }));
    const q = speedStart(ws, seededRandom(2)).question;
    const h = renderToStaticMarkup(<SpeedQuestion question={q} wide onPick={() => {}} />);
    expect(h).toContain(`>${q.word.en}</span>`);
    expect(h.match(/lang="ja"/g)).toHaveLength(4);
    expect(h).not.toContain('✓');
    const wrong = q.options.find((o) => o.id !== q.word.id);
    const after = renderToStaticMarkup(<SpeedQuestion question={q} chosen={wrong.id} wide onPick={() => {}} />);
    expect(after).toContain('✓');
    expect(after).toContain('ざんねん…');
  });

  it('品詞ソート: English + Japanese, a (?) button and one bin per part of speech', () => {
    const ws = [{ ...words[0], pos: 'noun' }, { ...words[1], pos: 'verb' }];
    const h = renderToStaticMarkup(<PosSort start={posSortStart(ws, ['noun', 'verb', 'adjective'])} wide onPenalty={() => {}} onProgress={() => {}} onDone={() => {}} />);
    expect(h).toContain('>word0</span>');
    expect(h).toContain('>ことば0</span>');
    expect(h).toContain('aria-label="品詞の説明を見る"');
    for (const label of ['名詞', '動詞', '形容詞']) expect(h).toContain(`>${label}</button>`);
    expect(h).toContain('repeat(3, minmax(0, 1fr))');
    expect(renderToStaticMarkup(<PosBin pos="noun" state="hint" onTap={() => {}} />)).toContain('solid');
  });

  it('Word Rain, tap: the falling meaning, 3 hearts and 4 English buttons', () => {
    const h = renderToStaticMarkup(<WordRain start={rainStart(words, words, 'tap', seededRandom(1))} wide onProgress={() => {}} onDone={() => {}} />);
    expect(h).toContain('data-rain-field');
    expect(h).toContain('aria-label="ライフ 3"');
    expect(h.match(/♥/g)).toHaveLength(3);
    expect(h.match(/<button[^>]*lang="en"/g)).toHaveLength(4);
    expect(h).not.toContain('<input');
  });

  it('Word Rain, typing: one English text box (no buttons), and an alternate answer catches the word', () => {
    const ws = [{ id: 'p', en: 'pretty', jp: 'かわいい', alts: ['cute'], pos: 'adjective', audioPath: null }, ...words.slice(1)];
    const start = rainStart(ws, ws, 'typing', seededRandom(1));
    const h = renderToStaticMarkup(<WordRain start={start} wide inputRef={{ current: null }} onProgress={() => {}} onDone={() => {}} />);
    expect(h).toMatch(/<input[^>]*autoComplete="off"/i);
    expect(h).toContain('lang="en"');
    expect(h).toContain('placeholder="英語でタイプ"');
    expect(h.match(/<button[^>]*lang="en"/g)).toBe(null);
    expect(typedCatches('cute', ws[0])).toBe(true);
    expect(typedCatches('prety', ws[0])).toBe(false);
  });

  it('Word Rain ready switch: タップ / タイピング, the chosen one pressed', () => {
    const h = renderToStaticMarkup(<RainModeSwitch mode="typing" onChange={() => {}} />);
    expect(h).toMatch(/aria-pressed="false"[^>]*>.*タップ/);
    expect(h).toMatch(/aria-pressed="true"[^>]*>.*タイピング/);
    expect(h).toContain('aria-label="答え方"');
  });

  const gapWords = ['dog', 'cat', 'bird', 'fish', 'frog'].map((e, i) => gameWord({
    id: `g${i}`, english: e, japanese: `動物${i}`, alt_answers: [], pos: 'noun', plural: `${e}s`,
    example_en: `I saw two ${e}s in the park.`, example_ja: `公園で${i}を2匹見ました。`,
  }));

  it('穴うめ, tap: the sentence with a gap, (dog) under it, the translation, 4 English choices in the same form', () => {
    const h = renderToStaticMarkup(<FillGap start={gapStart(gapWords, gapWords, 'tap', seededRandom(1))} wide onProgress={() => {}} onDone={() => {}} />);
    expect(h).toContain('data-gap');
    expect(h).toContain('aria-label="空らん"');
    expect(h).toMatch(/\((dog|cat|bird|fish|frog)\)/);
    expect(h).toContain('公園で');
    const choices = [...h.matchAll(/<button[^>]*lang="en"[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);
    expect(choices).toHaveLength(4);
    for (const c of choices) expect(c).toMatch(/s$/);
    expect(h).not.toContain('<input');
  });

  it('穴うめ, typing: one box and わからない; after answering the gap shows the word', () => {
    const h = renderToStaticMarkup(<FillGap start={gapStart(gapWords, gapWords, 'typing', seededRandom(1))} inputRef={{ current: null }} onProgress={() => {}} onDone={() => {}} />);
    expect(h).toMatch(/<input[^>]*autoComplete="off"/i);
    expect(h).toContain('placeholder="空らんの英語をタイプ"');
    expect(h).toContain('>わからない</button>');
    const q = findGap(gapWords[0]);
    expect(renderToStaticMarkup(<GapSentence question={q} filled="dogs" />)).toContain('>dogs</span>');
  });

  it('穴うめ in English mode', () => {
    setLang('en');
    try {
      const h = renderToStaticMarkup(<FillGap start={gapStart(gapWords, gapWords, 'typing', seededRandom(1))} inputRef={{ current: null }} onProgress={() => {}} onDone={() => {}} />);
      expect(h).toContain('aria-label="blank"');
      expect(h).toContain('placeholder="Type the missing word"');
      expect(renderToStaticMarkup(<ReadyPanel game="gap" title="Unit 1" count={10} singlePack onStart={() => {}} />)).toContain('Fill the Gap');
    } finally {
      setLang('ja');
    }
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
    for (const name of ['マッチラッシュ', 'リスニング', '並べかえ', '神経衰弱', 'スピードクイズ', '穴うめ', '品詞ソート', 'ワードレイン']) expect(h).toContain(name);
  });

  it('My Deck: a game button at the start of each pack row (far from ×), not on 追加した単語', () => {
    const h = renderToStaticMarkup(<MyCardsTab decks={[{ id: 'd1', name: 'Words 1' }]} singleWordCount={2} dueRows={[]} stats={null} onReview={() => {}} onGames={() => {}} />);
    expect(h.match(/aria-label="Words 1でゲーム"/g)).toHaveLength(1);
    expect(h).not.toContain('追加した単語でゲーム');
    // order in the row: game button, pack name, then × at the far end
    const game = h.indexOf('aria-label="Words 1でゲーム"');
    const name = h.indexOf('Words 1</span>', game);
    const remove = h.indexOf('aria-label="削除"', game);
    expect(game).toBeLessThan(name);
    expect(name).toBeLessThan(remove);
    expect(renderToStaticMarkup(<MyCardsTab decks={[{ id: 'd1', name: 'Words 1' }]} dueRows={[]} stats={null} onReview={() => {}} />)).not.toContain('でゲーム');
  });
});

describe('GameScreen top row: 効果音 switch only (the voice is part of the games)', () => {
  const words = ['cat', 'dog', 'sun', 'pen', 'cup'].map((en, i) => ({ id: `w${i}`, en, jp: `j${i}`, pos: 'noun' }));
  it('has the 効果音 switch with the shared value, and no 自動再生 switch', () => {
    const html = renderToStaticMarkup(
      <GameScreen game="match" title="Unit 1" baseWords={words} speech={{ autoPlay: true, slow: false }} sfx={false} onSfxChange={() => {}} onBack={() => {}} />
    );
    expect(html).toMatch(/aria-checked="false" aria-label="効果音"/);
    expect(html).not.toContain('自動再生');
  });
});
