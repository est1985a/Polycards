// The rules of the pack editor (先生 → 学校 → パック).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  PACK_LIMITS, PASTE_MAX, cleanText, cleanEnglish, posFromText, splitAlternates, splitCells, parsePackPaste, packEntry, buildPackIndex,
  replaceEntry, lookAlikes, wordRow, typedRow, suggestedForms, checkRow, checkPack, packPayload, checkWordFields, entryFields, packSignature,
  existingWord, packErrorText, madeText, editedText, saveWarnings,
} from './packCheck';

const sql = readFileSync(new URL('../../supabase/polyvo-school-packs-2.sql', import.meta.url), 'utf8');

const word = (id, english, japanese, extra = {}) => packEntry({ id, english, japanese, pos: 'noun', school_id: null, alt_answers: [], ...extra });
const LIBRARY = [
  word('l1', 'borrow', '借りる', { pos: 'verb', example_en: 'Can I borrow it?', example_ja: '借りてもいい？' }),
  word('l2', 'apply', '適用する', { pos: 'verb' }),
  word('l3', 'pretty', 'かわいい、きれい', { pos: 'adjective' }),
  word('l4', 'necessary', '必要な', { pos: 'adjective' }),
  word('l5', 'park', '公園'),
  word('l6', 'park', '駐車する', { pos: 'verb' }),
  word('l7', 'book', '本'),
  word('l8', 'shop', '店'),
];
const SCHOOL = [word('s1', 'homeroom', 'ホームルーム', { school_id: 'A' }), word('s2', 'borrow', '貸してもらう', { school_id: 'A', pos: 'verb' })];
const index = buildPackIndex([...LIBRARY, ...SCHOOL]);
const typed = (english, japanese, extra) => typedRow({ english, japanese, ...extra });
const check = (...args) => checkRow(typed(...args), index);

describe('the numbers and codes are the same as in the database', () => {
  it('limits', () => {
    const setting = (key) => Number(sql.match(new RegExp(`when '${key}'\\s+then (\\d+)`))[1]);
    expect(PACK_LIMITS).toEqual({
      words: setting('pack_words'), daily: setting('daily_words'), name: setting('name_chars'),
      word: setting('word_chars'), example: setting('example_chars'), alts: setting('alt_answers'),
    });
  });

  it('problem codes: every code of clean_pack_word() can come up here too', () => {
    const body = sql.slice(sql.indexOf('function public.clean_pack_word('), sql.indexOf('-- 3. Who may do it'));
    const codes = new Set([...body.matchAll(/(?:then|v_bad :=) '([a-z_]+)'/g)].map((m) => m[1]));
    const long = 'a'.repeat(81);
    const found = new Set([
      typed('', ''), typed(long, '長'.repeat(81)), typed('犬', 'いぬ'), typed('zzz', 'ズ', { exampleEn: 'x' }),
      typed('zzz', 'ズ', { exampleEn: 'x'.repeat(301), exampleJa: 'x' }), typed('zzz', 'ズ', { alts: `${long}; いぬ` }),
      typed('zzz', 'ズ', { alts: 'a;b;c;d;e;f;g;h;i;j;k' }), typed('zzz', 'ズ', { pos: 'verb', past: long, pp: 'いぬ' }),
    ].flatMap((row) => checkRow(row, index).problems));
    expect(codes.size).toBe(13);
    expect([...codes].filter((c) => !found.has(c))).toEqual([]);
  });
});

describe('cleaning', () => {
  it('spaces and invisible characters', () => {
    expect(cleanText('  look\u3000 at\u200b\n me ')).toBe('look at me');
    expect(cleanText(null)).toBe('');
  });
  it('English: full-width letters, curly quotes, dots', () => {
    expect(cleanEnglish('Ｄｏｎ’ｔ “ｇｏ”…')).toBe('Don\'t "go"...');
    expect(cleanEnglish('（am） interested')).toBe('(am) interested');
  });
  it('品詞: keys, Japanese names, anything else', () => {
    expect(posFromText(' Verb ')).toBe('verb');
    expect(posFromText('動詞')).toBe('verb');
    expect(posFromText('助動詞')).toBe('auxiliary');
    expect(posFromText('auxiliary verb')).toBe('auxiliary');
    expect(posFromText('形')).toBe('');
    expect(posFromText('')).toBe('');
  });
  it('other answers: ; and ；, no repeats, never the main word', () => {
    expect(splitAlternates('cute； lovely ; Cute;pretty;', 'Pretty')).toEqual(['cute', 'lovely']);
  });
});

describe('reading a paste', () => {
  it('tabs, a header row, blank lines, the column order', () => {
    const p = parsePackPaste('英語\t日本語\t品詞\nborrow\t借りる\t動詞\tCan I borrow it?\t借りてもいい？\tuse; get\r\n\r\n\t\t\napply\t申し込む');
    expect(p.headerSkipped).toBe(true);
    expect(p.rows).toHaveLength(2);
    expect(p.rows[0]).toMatchObject({ english: 'borrow', japanese: '借りる', pos: 'verb', exampleEn: 'Can I borrow it?', exampleJa: '借りてもいい？', alts: 'use; get' });
    expect(p.rows[1]).toMatchObject({ english: 'apply', japanese: '申し込む', pos: '', past: null });
  });
  it('a word that only looks like a header stays', () => {
    expect(parsePackPaste('English\t英語').rows).toHaveLength(1);
    expect(parsePackPaste('word\t単語').rows).toHaveLength(1);
    expect(parsePackPaste('Word\tMeaning\ndog\t犬').rows).toHaveLength(1);
  });
  it('CSV and quoted cells, with a line break inside', () => {
    expect(splitCells('"well, then",では\n"a ""b""",c')).toEqual([['well, then', 'では'], ['a "b"', 'c']]);
    expect(splitCells('dog\t"犬\nいぬ"\tx')).toEqual([['dog', '犬\nいぬ', 'x']]);
    expect(splitCells('"Hello" he said\tx')).toEqual([['"Hello" he said', 'x']]);
    expect(splitCells('')).toEqual([['']]);
  });
  it('a line typed by hand', () => {
    expect(parsePackPaste('look at 見る').rows[0]).toMatchObject({ english: 'look at', japanese: '見る' });
    expect(parsePackPaste('borrow').rows[0]).toMatchObject({ english: 'borrow', japanese: '' });
    expect(parsePackPaste('犬').rows[0]).toMatchObject({ english: '犬', japanese: '' });
  });
  it('too many lines; 51 words still come in, so the editor can say why they can\'t be saved', () => {
    const lines = (n) => Array.from({ length: n }, (_, i) => `word${i}\t語${i}`).join('\n');
    expect(parsePackPaste(lines(PASTE_MAX + 1))).toMatchObject({ rows: [], tooMany: true });
    expect(parsePackPaste(lines(51)).rows).toHaveLength(51);
    expect(parsePackPaste('  \n').rows).toEqual([]);
  });
});

describe('checking one word', () => {
  it('exact match: the library word or the school\'s own word, capitals and spaces ignored', () => {
    expect(check(' Borrow ', '借りる')).toMatchObject({ status: 'library', word: { wordId: 'l1' }, problems: [] });
    expect(check('homeroom', 'ホームルーム')).toMatchObject({ status: 'school', word: { wordId: 's1' } });
  });
  it('the same pair in both: always the school\'s own word', () => {
    const both = buildPackIndex([word('lib', 'club day', '部活の日'), word('own', 'club day', '部活の日', { school_id: 'A' })]);
    expect(checkRow(typed('club day', '部活の日'), both).word.wordId).toBe('own');
    expect(checkRow(typed('club day', '部活のある日'), both).same.map((w) => w.wordId)).toEqual(['own']);
  });
  it('same English, another meaning: waits for a choice', () => {
    const row = typed('apply', '申し込む');
    const first = checkRow(row, index);
    expect(first).toMatchObject({ status: 'check', chosen: null, word: null });
    expect(first.problems).toEqual(['same_english']);
    expect(checkRow({ ...row, choice: 'l2' }, index)).toMatchObject({ status: 'library', word: { wordId: 'l2' }, chosen: 'l2' });
    const fresh = checkRow({ ...row, choice: 'new' }, index);
    expect(fresh).toMatchObject({ status: 'new', word: null, problems: [], chosen: 'new' });
    expect(fresh.fields).toMatchObject({ pos: 'verb', past: 'applied', ing: 'applying' });
  });
  it('an overlapping meaning is chosen by itself, and can be changed', () => {
    const row = typed('pretty', 'かわいい');
    expect(checkRow(row, index)).toMatchObject({ status: 'library', chosen: 'l3', word: { wordId: 'l3' } });
    expect(checkRow({ ...row, choice: 'new' }, index)).toMatchObject({ status: 'new', word: null });
  });
  it('a choice that no longer fits (the English was changed) is dropped', () => {
    expect(checkRow({ ...typed('book', '予約する'), choice: 'l2' }, index)).toMatchObject({ status: 'check', chosen: null });
  });
  it('品詞: needed; filled in only when words with the same English agree', () => {
    expect(check('zebra', 'シマウマ').problems).toEqual(['no_pos']);
    expect(check('zebra', 'シマウマ', { pos: 'noun' }).status).toBe('new');
    expect(checkRow({ ...typed('park', '遊び場'), choice: 'new' }, index).problems).toEqual(['no_pos']);
  });
  it('a typo: the word with the same meaning first, two swapped letters count', () => {
    expect(check('neccessary', '必要な', { pos: 'adjective' })).toMatchObject({ status: 'new', notes: [{ code: 'look_alike', words: ['necessary'] }, { code: 'same_japanese' }] });
    expect(lookAlikes(index, 'aplpy')).toEqual(['apply']);
    expect(lookAlikes(index, 'boo')).toEqual([]);
    const near = buildPackIndex([word('1', 'cook', '料理する'), word('2', 'book', '本')]);
    expect(checkRow(typed('book2', '本', { pos: 'noun' }), near).notes[0].words).toEqual(['book']);
    expect(checkRow(typed('gook', '本', { pos: 'noun' }), near).notes[0].words).toEqual(['book', 'cook']);
  });
  it('the same Japanese as another word: only a note', () => {
    expect(check('store', '店', { pos: 'noun' })).toMatchObject({ status: 'new', notes: [{ code: 'same_japanese', words: ['shop'] }] });
  });
  it('the example: a note when the word isn\'t in it; endings and verb forms count', () => {
    const notes = (en, ex, pos) => check(en, 'テスト', { pos, exampleEn: ex, exampleJa: '例' }).notes.map((n) => n.code);
    expect(notes('hike', 'We went hiking.', 'verb')).toEqual([]);
    expect(notes('undergo', 'She underwent a test.', 'verb')).toEqual([]);
    expect(notes('hike', 'I like dogs.', 'verb')).toEqual(['example_word']);
  });
  it('verb forms: suggested for one-word verbs, can be corrected or cleared', () => {
    expect(suggestedForms('go', '行く', 'verb')).toEqual({ past: 'went', pp: 'gone', ing: 'going', third: 'goes' });
    expect(suggestedForms('get up', '起きる', 'verb')).toEqual({});
    expect(suggestedForms('went', '行った（goの過去形）', 'verb')).toEqual({});
    expect(suggestedForms('dog', '犬', 'noun')).toEqual({});
    expect(check('zip', '閉める', { pos: 'verb', past: '', pp: 'zipt' }).fields).toMatchObject({ past: '', pp: 'zipt', ing: 'zipping' });
    expect(check('zebra', 'シマウマ', { pos: 'noun', past: 'zebraed' }).fields.past).toBe('');
  });
});

describe('the whole pack', () => {
  const base = { name: 'Lesson 1', index, wordsLeft: 100 };
  it('counts, and the list that is sent', () => {
    const rows = [wordRow(LIBRARY[4]), typed('borrow', '借りる'), typed('homeroom', 'ホームルーム'), typed('zebra', 'シマウマ', { pos: 'noun', alts: 'zebras' })];
    const p = checkPack({ ...base, rows, original: ['l5'] });
    expect(p).toMatchObject({ total: 4, fresh: 1, library: 2, school: 1, toCheck: 0, adding: 3, blocks: [] });
    expect(packPayload(p.checks)).toEqual([
      { word_id: 'l5' }, { word_id: 'l1' }, { word_id: 's1' },
      { english: 'zebra', japanese: 'シマウマ', pos: 'noun', example_en: '', example_ja: '', alt_answers: ['zebras'], verb_past: '', verb_pp: '', verb_ing: '', verb_third: '' },
    ]);
  });
  it('a word that is in the list twice is kept once', () => {
    const p = checkPack({ ...base, rows: [wordRow(LIBRARY[0]), typed('borrow', '借りる'), typed('zebra', 'シマウマ', { pos: 'noun' }), typed('Zebra', 'シマウマ', { pos: 'noun' })] });
    expect(p.checks.map((c) => c.repeat)).toEqual([false, true, false, true]);
    expect(p.total).toBe(2);
    expect(packPayload(p.checks)).toHaveLength(2);
  });
  it('two new words with the same English: a note', () => {
    const p = checkPack({ ...base, rows: [typed('zip', '閉める', { pos: 'verb' }), typed('zip', '元気', { pos: 'noun' })] });
    expect(p.checks[1].notes).toContainEqual({ code: 'same_english_list', words: ['閉める'] });
    expect(p.blocks).toEqual([]);
  });
  it('why it can\'t be saved', () => {
    const many = (n) => Array.from({ length: n }, (_, i) => typed(`zz${i}zz`, `語${i}`, { pos: 'noun' }));
    expect(checkPack({ ...base, name: ' ', rows: [] }).blocks).toEqual(['name', 'empty']);
    expect(checkPack({ ...base, name: 'x'.repeat(41), rows: many(1) }).blocks).toEqual(['nameLong']);
    expect(checkPack({ ...base, rows: many(50) }).blocks).toEqual([]);
    expect(checkPack({ ...base, rows: many(51) }).blocks).toEqual(['tooMany']);
    expect(checkPack({ ...base, rows: many(3), wordsLeft: 2 }).blocks).toEqual(['limit']);
    expect(checkPack({ ...base, rows: [typed('zebra', '')] }).blocks).toEqual(['check']);
  });
  it('removing words adds nothing', () => {
    expect(checkPack({ ...base, rows: [wordRow(LIBRARY[0])], original: ['l1', 'l2'] }).adding).toBe(0);
  });
  it('unsaved changes', () => {
    const rows = [wordRow(LIBRARY[0])];
    expect(packSignature('A ', [wordRow(LIBRARY[0])])).toBe(packSignature('A', rows));
    expect(packSignature('B', rows)).not.toBe(packSignature('A', rows));
    expect(packSignature('A', [...rows, typed('x', 'y')])).not.toBe(packSignature('A', rows));
  });
});

describe('fixing one of the school\'s words', () => {
  it('the same rules, no question about the same English', () => {
    const fields = entryFields(SCHOOL[1]);
    expect(checkWordFields(fields).problems).toEqual([]);
    expect(checkWordFields({ ...fields, japanese: '' }).problems).toEqual(['no_japanese']);
    expect(checkWordFields(fields).fields.past).toBe(''); // an empty form stays empty here
  });
  it('the list knows the word as it is now', () => {
    const next = replaceEntry(index, { ...SCHOOL[0], japanese: '朝の会' });
    expect(checkRow(typed('homeroom', '朝の会'), next).word.wordId).toBe('s1');
    expect(checkRow(typed('homeroom', 'ホームルーム'), next).word).toBe(null);
  });
});

describe('answers from the database', () => {
  const error = (code, details, message = 'M') => Object.assign(new Error(message), { code, details: details && JSON.stringify(details) });
  it('which row, and why', () => {
    expect(packErrorText(error('bad_pack_word', { row: 3, reason: 'no_pos' }))).toBe('3番の単語：品詞を選んでください');
    // The database counts the list without the repeated words; the screen numbers every row.
    expect(packErrorText(error('bad_pack_word', { row: 2, reason: 'no_pos' }), [{}, { repeat: true }, {}])).toBe('3番の単語：品詞を選んでください');
    expect(packErrorText(error('word_limit'))).toBe('M');
  });
  it('the classes that have the pack as 課題', () => {
    expect(packErrorText(error('pack_assigned', ['1年A組', '1年B組']))).toContain('1年A組、1年B組');
  });
  it('the word that already exists, else null', () => {
    expect(existingWord(error('word_exists', { word_id: 'l1', library: true, english: 'borrow', japanese: '借りる' }))).toMatchObject({ wordId: 'l1', library: true, english: 'borrow' });
    expect(existingWord(error('bad_pack_word', { row: 1 }))).toBe(null);
  });
});

describe('texts', () => {
  const made = { made_by: '山田先生', made_at: '2026-12-20T03:00:00Z' };
  it('who made it and who changed it last', () => {
    expect(madeText(made)).toBe('作成：山田先生 · 12月20日');
    expect(madeText({ ...made, made_by: null })).not.toContain('山田');
    expect(editedText({ ...made, edited_by: '山田先生', edited_at: made.made_at })).toBe(null);
    expect(editedText({ ...made, edited_by: '佐藤先生', edited_at: '2026-12-22T03:00:00Z' })).toBe('最終変更：佐藤先生 · 12月22日');
  });
  it('the warnings before saving: only when words are being added (Andre\'s wording)', () => {
    expect(saveWarnings({ adding: 0, students: 3, classes: ['1年A組'] })).toEqual([]);
    expect(saveWarnings({ adding: 1 })).toEqual([]);
    expect(saveWarnings({ adding: 2, students: 3, classes: ['1年A組', '1年B組'] })).toEqual([
      'このパックは3人の生徒が使っています。追加した単語は、生徒のマイデッキにも入ります。',
      'このパックは課題に出ています（1年A組、1年B組）。単語を追加すると、「完了」の生徒が「学習中」に戻ることがあります。',
    ]);
  });
});
