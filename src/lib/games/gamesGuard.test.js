// The practice games are practice only: they must never save answers, card levels, the answer log,
// tickets, EXP or weekly-ranking reviews. The only thing they may save is a personal best
// (saveGameResult). This file checks the game code in two ways:
//   1. by reading every game file: no forbidden names, no direct Supabase use, and api imports
//      only from an allow-list;
//   2. by playing every game with lib/api replaced by spies: the forbidden functions are never called.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ALLOWED_API = ['fetchDeckWords', 'fetchGameWordsMyDeck', 'fetchGameWordsSingle', 'fetchGameBests', 'saveGameResult'];
const FORBIDDEN_API = ['recordAnswer', 'holdAnswer', 'flushHeldAnswer', 'dropHeldAnswer', 'addDeckToMyCards', 'addWordToMyCards',
  'restoreMasteredCard', 'claimTrainingReward', 'recordTrainingCompletion', 'pullGacha', 'awardTickets'];

const root = new URL('../../', import.meta.url).pathname;
const gameFiles = ['lib/games', 'components/games']
  .flatMap((dir) => readdirSync(join(root, dir)).map((f) => join(dir, f)))
  .filter((f) => /\.jsx?$/.test(f) && !f.includes('.test.'));

// Code only: comments removed (they may say what the games never do).
const code = (file) => readFileSync(join(root, file), 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('game code never reaches the SRS, the answer log or tickets', () => {
  it('finds the game files', () => {
    expect(gameFiles.length).toBeGreaterThan(10);
  });

  it.each(gameFiles)('%s uses no forbidden names', (file) => {
    const src = code(file);
    for (const name of [...FORBIDDEN_API, 'record_answer', 'answer_log', 'user_cards', 'user_gacha', 'ticket_gifts', 'supabaseClient', 'supabase.']) {
      expect(src.includes(name), `${file} mentions ${name}`).toBe(false);
    }
  });

  it.each(gameFiles)('%s imports only allowed api functions', (file) => {
    const src = code(file);
    const imports = [...src.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"][./]*\/?(?:lib\/)?api['"]/g)];
    for (const m of imports) {
      const names = m[1].split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean);
      for (const n of names) expect(ALLOWED_API, `${file} imports ${n}`).toContain(n);
    }
    expect(/import\s+\*\s+as\s+\w+\s+from\s+['"][./]*\/?(?:lib\/)?api['"]/.test(src), `${file} imports all of api`).toBe(false);
  });
});

// Every api function a game could reach, as a spy.
const spies = Object.fromEntries([...ALLOWED_API, ...FORBIDDEN_API].map((n) => [n, vi.fn()]));
vi.mock('../api', () => spies);
vi.mock('../speech', () => ({ speakWord: vi.fn(), stopSpeaking: vi.fn() }));

const word = (i, extra = {}) => ({ id: `w${i}`, english: `word${i}`, japanese: `ことば${i}`, alt_answers: [], audio_path: `w${i}.mp3`, pos: 'noun',
  example_en: `I like word${i} a lot.`, example_ja: `ことば${i}が好きです。`, ...extra });

describe('playing every game calls nothing but the allowed api', () => {
  beforeEach(() => {
    for (const s of Object.values(spies)) s.mockReset();
    spies.fetchDeckWords.mockResolvedValue(Array.from({ length: 12 }, (_, i) => word(i)));
    spies.fetchGameWordsMyDeck.mockResolvedValue(Array.from({ length: 12 }, (_, i) => ({ word_id: `w${i}`, level: 1, words: word(i) })));
    spies.fetchGameWordsSingle.mockResolvedValue([word(1), word(2)]);
    spies.saveGameResult.mockResolvedValue({ best_ms: 1000, best_score: 0, plays: 1, is_new_best: true });
  });

  it('loads, sets up and plays every game to the end', async () => {
    const { wordCache } = await import('./load');
    const { setupGame, playRound } = await import('./play');
    const { matchTap } = await import('./match');
    const { placeTile, isSolved, scrambleStart } = await import('./scramble');
    const { myDeckWords } = await import('./words');
    const cache = wordCache();
    const words = await cache.pack('deck-1');
    const random = myDeckWords('match', await cache.myDeck());
    expect(random.length).toBe(12);

    // Match Rush to the end, with a wrong pair
    let m = setupGame('match', words, true).start;
    const first = m.boards[0].words;
    m = matchTap(matchTap(m, 'en', first[0].id), 'jp', first[1].id);
    for (const b of m.boards) for (const w of b.words) m = matchTap(matchTap(m, 'en', w.id), 'jp', w.id);
    expect(m.done).toBe(true);

    // Listening Pick: every round played and answered
    const l = setupGame('listening', words, true);
    for (const r of l.rounds) playRound(r);
    expect(l.rounds.length).toBe(10);

    // Scramble: every word solved
    const sc = setupGame('scramble', words, true);
    for (const w of sc.words) {
      let st = scrambleStart(w.en);
      const used = new Set();
      for (const ch of st.target) {
        const tile = st.tiles.find((t) => t.ch === ch && !used.has(t.id));
        used.add(tile.id);
        st = placeTile(st, tile.id);
      }
      expect(isSolved(st)).toBe(true);
    }

    // Memory: every pair found, with a mismatch first
    const { memoryTap, memoryHide } = await import('./memory');
    let me = setupGame('memory', words, true).start;
    const [c0, c1] = me.cards.filter((c) => c.side === 'en');
    me = memoryHide(memoryTap(memoryTap(me, c0.key), c1.key));
    for (const c of me.cards.filter((x) => x.side === 'en')) {
      me = memoryTap(memoryTap(me, c.key), me.cards.find((x) => x.wordId === c.wordId && x.side === 'jp').key);
    }
    expect(me.done).toBe(true);

    // Speed Quiz: 50 questions
    const { speedStart, speedAdvance } = await import('./speed');
    let sp = speedStart(setupGame('speed', words, true).words);
    for (let k = 0; k < 50; k++) sp = speedAdvance(sp);
    expect(sp.n).toBe(51);

    // 品詞ソート: the guard words are all nouns, so add verbs to get two bins; one wrong tap, then all right
    const { posSortTap } = await import('./possort');
    const mixed = words.map((x, i) => ({ ...x, pos: i % 2 ? 'verb' : 'noun' }));
    let ps = setupGame('possort', mixed, true).start;
    ps = posSortTap(ps, ps.words[0].pos === 'noun' ? 'verb' : 'noun');
    while (!ps.done) ps = posSortTap(ps, ps.words[ps.index].pos);
    expect(ps.penaltyMs).toBe(2000);

    // Word Rain, both modes: a miss, then every word caught
    const { rainCatch, rainMiss, rainAdvance } = await import('./rain');
    for (const mode of ['tap', 'typing']) {
      let r = setupGame('rain', words, true, Math.random, { mode }).start;
      r = rainAdvance(rainMiss(r));
      while (!r.done) r = rainCatch(r);
      expect(r).toMatchObject({ lives: 2, caught: 19 });
    }

    // 穴うめ, both modes: one wrong answer, then every question right
    const { gapPick, gapTyped, gapGiveUp, gapAdvance, gapCheck } = await import('./gap');
    let g = setupGame('gap', words, true, Math.random, { mode: 'tap' }).start;
    expect(g.items.length).toBe(10);
    g = gapAdvance(gapPick(g, g.items[0].options.find((o) => o.id !== g.items[0].word.id).id));
    while (!g.done) g = gapPick(g, g.items[g.index].word.id);
    expect(g.correct).toBe(9);
    let gt = setupGame('gap', words, true, Math.random, { mode: 'typing' }).start;
    gt = gapAdvance(gapGiveUp(gt));
    while (!gt.done) gt = gapTyped(gt, gapCheck(gt.items[gt.index].question.answer, gt.items[gt.index]));
    expect(gt.correct).toBe(9);

    for (const name of FORBIDDEN_API) expect(spies[name], name).not.toHaveBeenCalled();
    expect(spies.saveGameResult).not.toHaveBeenCalled(); // only GameScreen saves, at the end
  });
});
