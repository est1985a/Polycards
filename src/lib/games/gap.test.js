import { describe, it, expect } from 'vitest';
import { gapBase, formCardKind, formsOf, gapForms, findGap, gapUsable, gapAccepted, gapOptions, gapStart, gapPick, gapTyped, gapGiveUp, gapAdvance, gapCheck, gapModeFrom, loadGapMode, saveGapMode, gapGameId, inSentence } from './gap';
import { gameWord } from './words';
import { setupGame, bestIdFor } from './play';
import { isBetter } from './scoring';
import { BEST_GAME_IDS, SCORE_GAMES, GAME_IDS } from './config';
import { seededRandom } from './random';

let n = 0;
const w = (english, japanese, example_en, extra = {}) => gameWord({
  id: `w${n++}`, english, japanese, alt_answers: [], audio_path: null, pos: null,
  example_en, example_ja: '日本語の例文。', ...extra,
});
const sentence = (q) => q.parts.map((p) => (p.gap ? '___' : p.text)).join('');

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

describe('the English to look for', () => {
  it('drops optional parts, a leading / trailing ... ~ ～ and a final period', () => {
    expect(gapBase('look (at)')).toBe('look');
    expect(gapBase('in front of [the]')).toBe('in front of');
    expect(gapBase('... ago')).toBe('ago');
    expect(gapBase('look forward to ...')).toBe('look forward to');
    expect(gapBase('～ years old')).toBe('years old');
    expect(gapBase('Goodbye.')).toBe('Goodbye');
    expect(gapBase('Mr.')).toBe('Mr');
  });

  it('a pattern with a gap inside it is not one word: null', () => {
    expect(gapBase('remind ... of ...')).toBe(null);
    expect(gapBase('name ... after ~')).toBe(null);
    expect(gapBase('cut ... down / cut down ...')).toBe(null);
    expect(gapBase('')).toBe(null);
  });
});

describe('finding the gap', () => {
  it('the word itself, case-insensitive, at the start of a sentence too', () => {
    const q = findGap(w('apple', 'りんご', 'Apples are red. I like this apple.', { pos: 'noun' }));
    expect(q).toMatchObject({ kind: 'base', answer: 'apple', hint: null });
    expect(sentence(q)).toBe('Apples are red. I like this ___.');
    const cap = findGap(w('run', '走る', 'Run to the station!'));
    expect(cap).toMatchObject({ kind: 'base', answer: 'run' });
    expect(sentence(cap)).toBe('___ to the station!');
  });

  it('every place the word appears is blanked, the rest kept exactly', () => {
    const q = findGap(w('dog', '犬', 'My dog likes your dog’s toy, dog-lover.'));
    expect(sentence(q)).toBe('My ___ likes your ___’s toy, dog-lover.');
  });

  it('whole words only: never "cat" in "catch" or "cats"-less sentences', () => {
    expect(findGap(w('cat', '猫', 'I can catch the ball.'))).toBe(null);
    expect(inSentence('I can catch it.', 'cat')).toBe(false);
    expect(inSentence('A cat-like smile.', 'cat')).toBe(false);
    expect(inSentence('The Cat sat.', 'cat')).toBe(true);
  });

  it('the saved forms: plural, past, past participle, -ing, third person', () => {
    expect(findGap(w('dog', '犬', 'Two dogs ran.', { plural: 'dogs' }))).toMatchObject({ kind: 'plural', answer: 'dogs', hint: 'dog' });
    const verb = { verb_past: 'ran', verb_pp: 'run', verb_ing: 'running', verb_third: 'runs' };
    expect(findGap(w('run', '走る', 'I ran home.', verb))).toMatchObject({ kind: 'past', answer: 'ran', hint: 'run' });
    expect(findGap(w('eat', '食べる', 'I have eaten lunch.', { verb_past: 'ate', verb_pp: 'eaten' }))).toMatchObject({ kind: 'pp', answer: 'eaten', hint: 'eat' });
    expect(findGap(w('run', '走る', 'She is running.', verb))).toMatchObject({ kind: 'ing', answer: 'running' });
    expect(findGap(w('run', '走る', 'He runs fast.', verb))).toMatchObject({ kind: 'third', answer: 'runs' });
  });

  it('a form the same as the word itself gets no hint; "was / were" is two forms', () => {
    expect(findGap(w('cut', '切る', 'I cut it.', { verb_past: 'cut', verb_pp: 'cut' }))).toMatchObject({ kind: 'base', hint: null });
    expect(findGap(w('be', '～である', 'They were happy.', { verb_past: 'was / were' }))).toMatchObject({ kind: 'past', answer: 'were', hint: 'be' });
  });

  it('no spelling rules: a form that is not saved is not looked for', () => {
    expect(findGap(w('dog', '犬', 'Two dogs ran.'))).toBe(null);
    expect(findGap(w('play', '遊ぶ', 'We played.'))).toBe(null);
  });

  it('a form card (ate 「食べた（eatの過去形）」) is its own form: kind past, no hint', () => {
    const ate = w('ate', '食べた（eatの過去形）', 'I ate rice balls.', { pos: 'verb' });
    expect(ate.formKind).toBe('past');
    expect(findGap(ate)).toMatchObject({ kind: 'past', answer: 'ate', hint: null });
    expect(formCardKind('begin（始める）の過去分詞')).toBe('pp');
    expect(formCardKind('建てた（buildの過去形・過去分詞）')).toBe('past');
    expect(formCardKind('過去形もread')).toBe(null);
    expect(formsOf(ate, 'base')).toEqual([]);
    expect(formsOf(ate, 'past')).toEqual(['ate']);
    expect(gapForms(ate)).toEqual([{ kind: 'past', text: 'ate' }]);
    const built = w('built', '建てた（buildの過去形・過去分詞）', 'It was built.');
    expect(formsOf(built, 'pp')).toEqual(['built']);
  });

  it('phrase patterns and words without both example sentences are left out', () => {
    const words = [
      w('do one’s best', 'ベストをつくす', 'I always do my best.'),
      w('remind ... of ...', '思い出させる', 'This reminds me of home.'),
      w('book', '本', null),
      w('pen', 'ペン', 'A pen.', { example_ja: null }),
      w('look forward to ...', '楽しみにする', 'I look forward to the trip.'),
    ];
    expect(gapUsable(words).map((x) => x.en)).toEqual(['look forward to ...']);
    expect(findGap(words[4])).toMatchObject({ answer: 'look forward to' });
  });
});

describe('wrong choices', () => {
  const verbs = () => [
    w('play', '遊ぶ', 'We play.', { pos: 'verb', verb_past: 'played' }),
    w('walk', '歩く', 'We walk.', { pos: 'verb', verb_past: 'walked' }),
    w('jump', '跳ぶ', 'We jump.', { pos: 'verb', verb_past: 'jumped' }),
    w('swim', '泳ぐ', 'We swim.', { pos: 'verb', verb_past: 'swam' }),
    w('sing', '歌う', 'We sing.', { pos: 'verb' }), // no saved past: never a past choice
    w('apple', 'りんご', 'An apple.', { pos: 'noun', plural: 'apples' }),
  ];

  it('are in the same form as the answer (ran → other verbs’ past forms)', () => {
    const run = w('run', '走る', 'I ran home.', { pos: 'verb', verb_past: 'ran' });
    const pool = [run, ...verbs()];
    const q = findGap(run);
    for (let seed = 1; seed < 20; seed++) {
      const opts = gapOptions(run, q, pool, seededRandom(seed));
      expect(opts).toHaveLength(4);
      expect(opts.find((o) => o.id === run.id).text).toBe('ran');
      for (const o of opts) expect(['ran', 'played', 'walked', 'jumped', 'swam']).toContain(o.text);
    }
  });

  it('never a form that appears in the sentence, the answer itself or an accepted alternate', () => {
    const pretty = w('pretty', 'かわいい', 'The cute cat is pretty, not big.', { pos: 'adjective', alt_answers: ['cute'] });
    const pool = [pretty,
      w('cute', 'キュートな', 'So cute.', { pos: 'adjective' }),
      w('big', '大きい', 'Big.', { pos: 'adjective' }),
      w('small', '小さい', 'Small.', { pos: 'adjective' }),
      w('tall', '高い', 'Tall.', { pos: 'adjective' }),
      w('new', '新しい', 'New.', { pos: 'adjective' }),
      w('old', '古い', 'Old.', { pos: 'adjective' })];
    for (let seed = 1; seed < 20; seed++) {
      const texts = gapOptions(pretty, findGap(pretty), pool, seededRandom(seed)).map((o) => o.text);
      expect(texts).not.toContain('cute');
      expect(texts).not.toContain('big');
      expect(new Set(texts).size).toBe(4);
    }
  });

  it('null when 3 can’t be found; tap mode then skips that word, typing still asks it', () => {
    const run = w('run', '走る', 'I ran home.', { pos: 'verb', verb_past: 'ran' });
    const few = [run, ...verbs().slice(0, 2), ...verbs().slice(4)];
    expect(gapOptions(run, findGap(run), few, seededRandom(1))).toBe(null);
    const nouns = ['cat', 'dog', 'cup', 'bag'].map((e, i) => w(e, `名詞${i}`, `A ${e}.`, { pos: 'noun' }));
    const all = [run, ...nouns];
    expect(gapStart([run, ...nouns], all, 'tap', seededRandom(1)).items.map((i) => i.word.en)).toEqual(['cat', 'dog', 'cup', 'bag']);
    expect(gapStart([run, ...nouns], all, 'typing', seededRandom(1)).items.map((i) => i.word.en)).toEqual(['run', 'cat', 'dog', 'cup', 'bag']);
  });
});

describe('a game', () => {
  const pack = (k) => Array.from({ length: k }, (_, i) => w(`word${i}`, `ことば${i}`, `I see word${i} here.`, { pos: 'noun' }));

  it('10 questions, no word twice; a small pack uses what it has', () => {
    const big = setupGame('gap', pack(15), true, seededRandom(3), { mode: 'tap' });
    expect(big.count).toBe(10);
    expect(new Set(big.start.items.map((i) => i.word.id)).size).toBe(10);
    expect(setupGame('gap', pack(5), true, seededRandom(3), { mode: 'typing' }).count).toBe(5);
  });

  it('tap: right = +1 and the next question; wrong = the answer shows, then the next', () => {
    let s = setupGame('gap', pack(6), true, seededRandom(1), { mode: 'tap' }).start;
    s = gapPick(s, s.items[0].word.id);
    expect(s).toMatchObject({ index: 1, correct: 1, reveal: null });
    const wrongId = s.items[1].options.find((o) => o.id !== s.items[1].word.id).id;
    s = gapPick(s, wrongId);
    expect(s.reveal).toMatchObject({ picked: wrongId });
    expect(gapPick(s, s.items[1].word.id)).toBe(s); // taps wait while the answer shows
    s = gapAdvance(s);
    expect(s).toMatchObject({ index: 2, correct: 1, reveal: null });
  });

  it('typing: exact = right; close = one more try; a 2nd miss or わからない shows the answer', () => {
    let s = setupGame('gap', pack(6), true, seededRandom(1), { mode: 'typing' }).start;
    const item = () => s.items[s.index];
    s = gapTyped(s, gapCheck(item().question.answer, item()));
    expect(s.correct).toBe(1);
    s = gapTyped(s, 'close');
    expect(s).toMatchObject({ close: true, reveal: null, index: 1 });
    s = gapTyped(s, 'close');
    expect(s.reveal).not.toBe(null);
    s = gapAdvance(s);
    expect(s).toMatchObject({ index: 2, close: false });
    s = gapAdvance(gapGiveUp(s));
    expect(s).toMatchObject({ index: 3, correct: 1 });
  });

  it('typing accepts an alternate, in the sentence’s form', () => {
    const pretty = w('pretty', 'かわいい', 'The cat is pretty.', { alt_answers: ['cute'] });
    const item = { word: pretty, question: findGap(pretty) };
    expect(gapAccepted(pretty, item.question)).toEqual(['cute']);
    expect(gapCheck('cute', item)).toBe('exact');
    expect(gapCheck('Pretty', item)).toBe('exact');
    expect(gapCheck('prety', item)).toBe('close');
    const ran = w('run', '走る', 'I ran.', { verb_past: 'ran', alt_answers: ['jog'] });
    expect(gapAccepted(ran, findGap(ran))).toEqual([]); // "jog" isn't a past form
  });
});

describe('the mode and bests', () => {
  it('first comes from the review answer mode; then the saved 穴うめ choice', () => {
    expect(gapModeFrom('typing')).toBe('typing');
    expect(gapModeFrom('off')).toBe('tap');
    expect(gapModeFrom('handwriting')).toBe('tap');
    expect(loadGapMode(memStorage({ 'polycards.answerMode': 'typing' }))).toBe('typing');
    expect(loadGapMode(memStorage({ 'polycards.answerMode': 'handwriting' }))).toBe('tap');
    const s = memStorage({ 'polycards.answerMode': 'typing', 'polycards.wordRainMode': 'typing' });
    saveGapMode(s, 'tap');
    expect(loadGapMode(s)).toBe('tap');
    expect(s.getItem('polycards.answerMode')).toBe('typing');
    expect(s.getItem('polycards.wordRainMode')).toBe('typing');
    expect(loadGapMode(null)).toBe('tap');
  });

  it('gap and gap_typing are score games with their own bests', () => {
    expect(gapGameId('tap')).toBe('gap');
    expect(gapGameId('typing')).toBe('gap_typing');
    expect(GAME_IDS).toContain('gap');
    for (const id of ['gap', 'gap_typing']) {
      expect(BEST_GAME_IDS).toContain(id);
      expect(SCORE_GAMES).toContain(id);
      expect(isBetter(id, { score: 8, ms: 90000 }, { score: 7, ms: 30000 })).toBe(true);
      expect(isBetter(id, { score: 8, ms: 40000 }, { score: 8, ms: 30000 })).toBe(false);
      expect(isBetter(id, { score: 8, ms: 20000 }, { score: 8, ms: 30000 })).toBe(true);
    }
    expect(['gap', 'gap_typing']).toContain(bestIdFor('gap'));
  });
});
