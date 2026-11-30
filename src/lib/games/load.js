// Loading the words for a game. Read-only: games never write anything except a personal best
// (saveGameResult, in GameScreen). See gamesGuard.test.js.
import { fetchDeckWords, fetchGameWordsMyDeck, fetchGameWordsSingle } from '../api';
import { SINGLE_WORDS_DECK } from '../srs';
import { gameWord } from './words';

// One pack's words as game words. The 追加した単語 row (SINGLE_WORDS_DECK) reads user_words.
export async function loadPackWords(id) {
  const rows = id === SINGLE_WORDS_DECK ? await fetchGameWordsSingle() : await fetchDeckWords(id);
  return rows.map(gameWord);
}

// Random from My Deck: the raw card rows; myDeckWords(game, rows) picks the words per game.
export function loadMyDeckRows() {
  return fetchGameWordsMyDeck();
}

// A cache of loaded word lists for one signed-in session (key → promise), so ticking a pack again
// or playing again doesn't load it twice. A failed load is forgotten, so the next try loads again.
export function wordCache() {
  const map = new Map();
  const get = (key, load) => {
    if (!map.has(key)) {
      const p = load();
      map.set(key, p);
      p.catch(() => map.delete(key));
    }
    return map.get(key);
  };
  return {
    pack: (id) => get(`pack:${id}`, () => loadPackWords(id)),
    myDeck: () => get("mydeck", loadMyDeckRows),
    clear: () => map.clear(),
  };
}
