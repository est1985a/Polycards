// リスニング / Listening Pick: hear the word, choose its Japanese meaning (pure functions).
import { normalizeJa } from "../dictionary.js";
import { conflicts } from "./match.js";
import { shuffleWith } from "./random.js";
import { LISTENING_OPTIONS } from "./config.js";

// The answer plus up to 3 wrong meanings from the same selection (pool), shuffled.
// No two options ever conflict (same English, same Japanese, or English in the other's alternates:
// store 店 / store 蓄える), so the options also work shown in English (Word Rain).
// Words with the same part of speech come first.
export function pickOptions(answer, pool, rng = Math.random) {
  const seen = new Set([normalizeJa(answer.jp)]);
  const chosen = [answer];
  const ok = pool.filter((w) => w.id !== answer.id && !conflicts(answer, w));
  const same = shuffleWith(ok.filter((w) => answer.pos && w.pos === answer.pos), rng);
  const rest = shuffleWith(ok.filter((w) => !(answer.pos && w.pos === answer.pos)), rng);
  const wrong = [];
  for (const w of [...same, ...rest]) {
    if (wrong.length >= LISTENING_OPTIONS - 1) break;
    const key = normalizeJa(w.jp);
    if (seen.has(key) || chosen.some((c) => conflicts(c, w))) continue;
    seen.add(key);
    chosen.push(w);
    wrong.push(w);
  }
  return shuffleWith([answer, ...wrong], rng);
}

// The rounds: [{ word, options }]. words: the words to ask (already chosen), pool: every usable
// word of the selection (wrong meanings may come from words that aren't asked).
export function buildListening(words, pool, rng = Math.random) {
  return words.map((word) => ({ word, options: pickOptions(word, pool, rng) }));
}
