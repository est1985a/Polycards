// The app's pack editor (src/lib/packCheck.js) and the Deck Import Tool must find the same things in a
// word list: the same sample goes through both, and the codes are compared row by row.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildPackIndex, checkPack, packEntry, typedRow, posFromText } from '../src/lib/packCheck.js';

const html = readFileSync(new URL('../tools/deck-import-tool.html', import.meta.url), 'utf8');
const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const tool = new Function(`${code}\nreturn { analyze, POS_ALIASES, POS_KEYS };`)();

const DB = [
  ['borrow', '借りる', 'verb'], ['apply', '適用する', 'verb'], ['necessary', '必要な', 'adjective'], ['receive', '受け取る', 'verb'], ['book', '本', 'noun'],
];
const LONG = 'a'.repeat(81);
// english, japanese, pos, example_en, example_ja, alt_answers, verb_past → what both must report
const SAMPLE = [
  [['borrow', '借りる', 'verb'], []],
  [['', '犬', 'noun'], ['no_english']],
  [['dog', '', 'noun'], ['no_japanese']],
  [['zebra', 'シマウマ', '名詞'], []],
  [['zebra', 'シマウマ', 'noun'], ['repeat']],
  [['panda', 'パンダ', 'animal'], ['no_pos']],
  [['apply', '申し込む', '動詞'], ['same_english']],
  [['neccessary', '必要な', 'adjective'], ['look_alike']],
  [['recieve', '受け取る', 'verb'], ['look_alike']],
  [['cook', '料理する', 'verb'], ['look_alike']],
  [['giraffe', 'キリン', 'noun', 'I like zebras.', 'シマウマが好き。'], ['example_word']],
  [['koala', 'コアラ', 'noun', 'A koala sleeps.'], ['example_pair']],
  [['whale', 'クジラ', 'noun', `whale ${'x'.repeat(300)}`, 'クジラ'], ['example_long']],
  [['tiger', 'トラ', 'noun', '', '', LONG], ['alt_long']],
  [['eagle', 'ワシ', 'noun', '', '', 'bird; とり'], ['alt_japanese']],
  [['swim', '泳ぐ', 'verb', '', '', '', 'およいだ'], ['form_japanese']],
  [['climb', '登る', 'verb', '', '', '', LONG], ['form_long']],
  [['take care of ...', '～の世話をする', 'phrase', 'I take care of my dog.', '犬の世話をします。', 'look after'], []],
];
const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const csv = ['deck,collection,english,japanese,pos,example_en,example_ja,alt_answers,verb_past',
  ...SAMPLE.map(([r]) => ['D1', 'Test', ...[0, 1, 2, 3, 4, 5, 6].map((i) => r[i])].map(cell).join(','))].join('\n');

describe('the pack editor and the import tool find the same things', () => {
  const db = {
    words: DB.map(([english, japanese, pos]) => ({ english, japanese, pos })), speakRows: [], speakCol: true, readingRows: [], readingCol: true,
    detailRows: [], detailsCol: true, textbooks: [], units: [], decks: [], collections: [], exampleCols: true, altCols: true, posCol: true,
  };
  const result = tool.analyze(csv, db);
  const toolCodes = SAMPLE.map((_, i) => [...new Set(result.issues.filter((x) => x.row === i + 2 && x.code).map((x) => x.code))].sort());

  const index = buildPackIndex(DB.map(([english, japanese, pos], i) => packEntry({ id: `w${i}`, english, japanese, pos, school_id: null })));
  const rows = SAMPLE.map(([[english, japanese, pos, exampleEn = '', exampleJa = '', alts = '', past = null]]) => typedRow({ english, japanese, pos: posFromText(pos), exampleEn, exampleJa, alts, past: past || null }));
  // Only the app looks at these (the tool shows the same Japanese nowhere).
  const appOnly = new Set(['same_japanese', 'same_english_list']);
  const appCodes = checkPack({ name: 'x', rows, index }).checks
    .map((c) => [...new Set([...(c.repeat ? ['repeat'] : []), ...c.problems, ...c.notes.map((n) => n.code)])].filter((x) => !appOnly.has(x)).sort());

  it.each(SAMPLE.map(([r, codes], i) => [i, `${r[0] || '(blank)'} ${r[1]}`.slice(0, 30), codes]))('%i %s', (i, _name, codes) => {
    expect(toolCodes[i]).toEqual(codes);
    expect(appCodes[i]).toEqual(codes);
  });

  it('every code of the tool is in the sample', () => {
    const inTool = new Set([...code.matchAll(/, '([a-z]+_[a-z]+|repeat)'\)/g)].map((m) => m[1]));
    const inSample = new Set(SAMPLE.flatMap(([, codes]) => codes));
    expect([...inTool].filter((c) => !inSample.has(c))).toEqual([]);
    expect(inTool.size).toBeGreaterThanOrEqual(13);
  });

  it('the same names for 品詞', () => {
    for (const [name, key] of Object.entries(tool.POS_ALIASES)) expect(posFromText(name)).toBe(key);
    for (const key of tool.POS_KEYS) expect(posFromText(key)).toBe(key);
  });
});
