// School packs (先生 → 学校 → パック): the rules of the pack editor. Pure functions.
// The database checks everything again when a pack is saved (clean_pack_word() and
// save_school_pack() in supabase/polyvo-school-packs-2.sql): the numbers and the problem codes here
// are the same as there (packCheck.test.js reads the SQL file). The codes shared with the Deck
// Import Tool are kept in step by scripts/packCheckTool.test.js.
import { jaSegments, normalizeJa, pastFormBases, highlightParts } from './dictionary';
import { spellingDistance } from './spelling';
import { posKey, POS_KEYS } from './partsOfSpeech';
import { verbForms } from './wordForms';
import { dateText } from './classes';
import { t, tJa } from '../i18n';

// = school_pack_setting() in the SQL.
export const PACK_LIMITS = { words: 50, daily: 100, name: 40, word: 80, example: 300, alts: 10 };
export const PASTE_MAX = 200; // lines in one paste (a pack still holds only 50 words)
export const FORM_KEYS = ['past', 'pp', 'ing', 'third'];
export const EMPTY_FIELDS = {
  english: '', japanese: '', pos: '', exampleEn: '', exampleJa: '', alts: '',
  past: null, pp: null, ing: null, third: null, // null = not touched: the suggested form is used
};

// --- Cleaning (the same as clean_pack_text() / clean_pack_english()) ---
const INVISIBLE = new RegExp('[\\u00ad\\u200b-\\u200f\\u202a-\\u202e\\u2060-\\u2069\\ufeff]', 'g');
const SPACES = new RegExp('[\\0-\\u0020\\u007f-\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]+', 'g');
const JAPANESE = /[\u3040-\u30ff\u3400-\u9fff\uff66-\uff9f]/;

// Invisible characters go, every kind of space becomes one normal space.
export function cleanText(text) {
  return String(text ?? '').replace(INVISIBLE, '').replace(SPACES, ' ').trim();
}

// English also gets normal letters, quotes and dots instead of full-width and curly ones.
export function cleanEnglish(text) {
  return cleanText(String(text ?? '')
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u2026/g, '...')
    .replace(/[\uff01-\uff3a\uff41-\uff5a]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)));
}

const chars = (text) => Array.from(text).length;

// 'verb', 'Verb', '動詞' or 'auxiliary verb' → the key; '' for anything else.
export function posFromText(text) {
  const value = cleanEnglish(text).toLowerCase();
  if (!value) return '';
  if (value === 'auxiliary verb') return 'auxiliary';
  return posKey(value) ?? POS_KEYS.find((key) => tJa(`pos.label.${key}`) === value) ?? '';
}

// "cute; pretty" → ['cute', 'pretty']: no repeats, never the main word itself.
export function splitAlternates(text, english = '') {
  const main = cleanEnglish(english).toLowerCase();
  const seen = new Set([main]);
  return cleanEnglish(text).split(';').map(cleanEnglish).filter((alt) => {
    const key = alt.toLowerCase();
    if (!alt || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// --- Reading a paste ---
// Cells copied from Excel / Google Sheets (tabs) or CSV text. A cell in quotes may hold tabs,
// commas, line breaks and "" for a quote; a quote that isn't closed at the end of a cell is just text.
export function splitCells(text) {
  const source = String(text ?? '').replace(/\r\n?/g, '\n');
  const sep = source.includes('\t') ? '\t' : ',';
  const quoted = new RegExp(`\\s*"((?:[^"]|"")*)"[^\\S\\n\\t]*(?=${sep}|\\n|$)`, 'y');
  const plain = new RegExp(`[^${sep}\\n]*`, 'y');
  const rows = [[]];
  let at = 0;
  for (;;) {
    quoted.lastIndex = at;
    let m = quoted.exec(source);
    let cell;
    if (m) cell = m[1].replace(/""/g, '"');
    else {
      plain.lastIndex = at;
      m = plain.exec(source);
      cell = m[0];
    }
    rows[rows.length - 1].push(cell);
    at += m[0].length;
    if (at >= source.length) break;
    if (source[at] === '\n') rows.push([]);
    at += 1;
  }
  return rows;
}

// The first row is a header when both its first cells name a language (英語 / 日本語 …).
const HEAD_EN = ['english', 'word', 'words', '\u82f1\u8a9e', '\u82f1\u5358\u8a9e', '\u5358\u8a9e'];
const HEAD_JA = ['japanese', 'meaning', '\u65e5\u672c\u8a9e', '\u610f\u5473', '\u548c\u8a33', '\u65e5\u672c\u8a9e\u8a33'];
const isHeader = (cells) => HEAD_EN.includes(cleanEnglish(cells[0]).toLowerCase()) && HEAD_JA.includes(cleanEnglish(cells[1]).toLowerCase());

// The pasted text → { rows: [fields], headerSkipped, tooMany }. Columns, in this order: English,
// Japanese, 品詞, example (English), example (Japanese), other answers (with ;). Only the first two
// are needed. A line typed by hand ("borrow 借りる") is split where the Japanese starts.
export function parsePackPaste(text) {
  let lines = splitCells(text).filter((cells) => cells.some((c) => cleanText(c)));
  const headerSkipped = lines.length > 0 && isHeader(lines[0]);
  if (headerSkipped) lines = lines.slice(1);
  if (lines.length > PASTE_MAX) return { rows: [], headerSkipped, tooMany: true };
  const rows = lines.map((cells) => {
    let c = cells;
    if (cells.filter((x) => cleanText(x)).length === 1) {
      const by = cleanText(cells.find((x) => cleanText(x))).match(/^([^\u3040-\u30ff\u3400-\u9fff]*[A-Za-z0-9.?!)~]) (\S.*)$/);
      const cut = by && by[0].search(/ \S*[\u3040-\u30ff\u3400-\u9fff]/);
      if (by && cut > 0) c = [by[0].slice(0, cut), by[0].slice(cut + 1)];
    }
    return {
      ...EMPTY_FIELDS,
      english: cleanEnglish(c[0]), japanese: cleanText(c[1]), pos: posFromText(c[2]),
      exampleEn: cleanEnglish(c[3]), exampleJa: cleanText(c[4]), alts: splitAlternates(c[5], c[0]).join('; '),
    };
  });
  return { rows, headerSkipped, tooMany: false };
}

// --- The words that already exist ---
// A words row (from fetchPackWords() or school_pack()) → the shape used here.
export function packEntry(word) {
  return {
    wordId: word.word_id ?? word.id,
    library: word.library ?? word.school_id == null,
    english: word.english ?? '', japanese: word.japanese ?? '', pos: posKey(word.pos) ?? '',
    exampleEn: word.example_en ?? '', exampleJa: word.example_ja ?? '', alts: word.alt_answers ?? [],
    past: word.verb_past ?? '', pp: word.verb_pp ?? '', ing: word.verb_ing ?? '', third: word.verb_third ?? '',
    packs: word.packs ?? 0,
  };
}

const pairKey = (english, japanese) => `${english.trim().toLowerCase()}\u0001${japanese.trim()}`;
const push = (map, key, value) => { const list = map.get(key); if (list) list.push(value); else map.set(key, [value]); };

// The words a pack may use, ready to look up: only library words and the school's own words are ever
// passed in (fetchPackWords()). The school's own word comes before the library's in every list.
export function buildPackIndex(entries) {
  const sorted = [...entries].sort((a, b) => Number(a.library) - Number(b.library));
  const index = { entries: sorted, byPair: new Map(), byEnglish: new Map(), byJapanese: new Map(), near: new Map() };
  for (const entry of sorted) {
    const pair = pairKey(entry.english, entry.japanese);
    if (!index.byPair.has(pair)) index.byPair.set(pair, entry);
    push(index.byEnglish, entry.english.trim().toLowerCase(), entry);
    push(index.byJapanese, normalizeJa(entry.japanese), entry);
  }
  return index;
}

// The index after one word was fixed (update_school_word()).
export const replaceEntry = (index, entry) => buildPackIndex(index.entries.map((e) => (e.wordId === entry.wordId ? entry : e)));

// Words spelled almost like this one: 1 change for 4–8 letters, 2 from 9 letters (the shorter word
// decides), two swapped letters = 1 change. Closest first. The same rule as the import tool.
function almost(a, b) {
  const shorter = Math.min(a.length, b.length);
  const max = shorter >= 9 ? 2 : shorter >= 4 ? 1 : 0;
  if (max === 0 || a === b || Math.abs(a.length - b.length) > max) return null;
  const d = spellingDistance(a, b);
  return d <= max ? d : null;
}
export function lookAlikes(index, english) {
  const word = english.toLowerCase();
  if (!index.near.has(word)) {
    const hits = [];
    for (const other of index.byEnglish.keys()) {
      const d = almost(word, other);
      if (d !== null) hits.push({ other, d });
    }
    index.near.set(word, hits.sort((a, b) => a.d - b.d || a.other.localeCompare(b.other)).map((h) => index.byEnglish.get(h.other)[0].english));
  }
  return index.near.get(word);
}

const sharesMeaning = (a, b) => { const other = jaSegments(b); return jaSegments(a).some((s) => other.includes(s)); };

// --- One row ---
// A row of the editor: { key, word } (a word already in the pack, or chosen) or { key, fields, choice }
// (typed or pasted). choice: null = nothing chosen yet, 'new' = 新しい意味として追加, else the word id of
// この単語を使う.
let nextKey = 0;
export const newKey = () => `row-${(nextKey += 1)}`;
export const wordRow = (word) => ({ key: newKey(), word });
export const typedRow = (fields) => ({ key: newKey(), fields: { ...EMPTY_FIELDS, ...fields }, choice: null });

// The verb forms suggested for a one-word verb (never for a past-form card such as 「読んだ（readの過去形）」).
export function suggestedForms(english, japanese, pos) {
  const base = english.replace(/\([^)]*\)|~|\.{2,}/g, ' ').trim();
  if (pos !== 'verb' || !/^[A-Za-z][A-Za-z'-]*$/.test(base) || pastFormBases(japanese)) return {};
  return verbForms(base) ?? {};
}

// Does the example use the word? Common endings and the word's own verb forms count too.
function exampleHasWord(example, english, forms) {
  return [english, ...forms].some((word) => word && highlightParts(example, word).some((p) => p.hit));
}

// Checks one row. status: 'library' | 'school' (word: the word it uses), 'new', 'check' (it can't be
// saved yet: problems, codes as in the SQL, or the same-English choice). notes: things to look at that
// never stop a save ({ code, words }). same: words with the same English and another meaning.
// chosen: the choice in effect (a word with an overlapping meaning is chosen by itself).
export function checkRow(row, index) {
  if (row.word) return { status: row.word.library ? 'library' : 'school', word: row.word, problems: [], notes: [], same: [], chosen: null, fields: null };
  const f = row.fields;
  const english = cleanEnglish(f.english);
  const japanese = cleanText(f.japanese);
  const alts = splitAlternates(f.alts, english);
  const exampleEn = cleanEnglish(f.exampleEn);
  const exampleJa = cleanText(f.exampleJa);
  const known = english ? index.byEnglish.get(english.toLowerCase()) ?? [] : [];

  // Exactly this word exists: it is used as it is, whatever else was typed.
  const twin = english && japanese ? index.byPair.get(pairKey(english, japanese)) : null;
  if (twin) return { status: twin.library ? 'library' : 'school', word: twin, problems: [], notes: [], same: [], chosen: null, fields: null };

  // The same English with another meaning. (When a meaning exists twice, only the school's own word.)
  const seen = new Set();
  const same = japanese ? known.filter((w) => !seen.has(w.japanese.trim()) && seen.add(w.japanese.trim())) : [];
  let chosen = row.choice;
  if (chosen !== 'new' && !same.some((w) => w.wordId === chosen)) chosen = same.find((w) => sharesMeaning(w.japanese, japanese))?.wordId ?? null;
  const picked = same.find((w) => w.wordId === chosen);
  const notes = [];
  if (same.length > 0) notes.push({ code: 'same_english', words: same.map((w) => w.english) });
  if (picked) return { status: picked.library ? 'library' : 'school', word: picked, problems: [], notes, same, chosen, fields: null };

  // A new word. 品詞 fills itself in when every word with this English has the same one.
  const knownPos = [...new Set(known.map((w) => w.pos).filter(Boolean))];
  const pos = posKey(f.pos) ?? (knownPos.length === 1 ? knownPos[0] : '');
  const suggested = suggestedForms(english, japanese, pos);
  const forms = Object.fromEntries(FORM_KEYS.map((k) => [k, pos === 'verb' ? cleanEnglish(f[k] ?? suggested[k] ?? '') : '']));
  const formList = Object.values(forms);
  const problems = [
    !english && 'no_english',
    !japanese && 'no_japanese',
    chars(english) > PACK_LIMITS.word && 'english_long',
    chars(japanese) > PACK_LIMITS.word && 'japanese_long',
    JAPANESE.test(english) && 'english_japanese',
    !pos && 'no_pos',
    (exampleEn === '') !== (exampleJa === '') && 'example_pair',
    (chars(exampleEn) > PACK_LIMITS.example || chars(exampleJa) > PACK_LIMITS.example) && 'example_long',
    alts.some((a) => chars(a) > PACK_LIMITS.word) && 'alt_long',
    alts.some((a) => JAPANESE.test(a)) && 'alt_japanese',
    alts.length > PACK_LIMITS.alts && 'alt_many',
    formList.some((a) => chars(a) > PACK_LIMITS.word) && 'form_long',
    formList.some((a) => JAPANESE.test(a)) && 'form_japanese',
  ].filter(Boolean);
  if (same.length > 0 && chosen !== 'new') problems.push('same_english');

  if (english && known.length === 0) {
    const near = lookAlikes(index, english);
    if (near.length > 0) {
      // A typo usually has the same meaning as the word it should be: that one first.
      const best = near.find((w) => index.byEnglish.get(w.toLowerCase()).some((e) => sharesMeaning(e.japanese, japanese)));
      notes.push({ code: 'look_alike', words: best ? [best, ...near.filter((w) => w !== best)] : near });
    }
  }
  if (japanese) {
    const twins = (index.byJapanese.get(normalizeJa(japanese)) ?? []).filter((w) => w.english.toLowerCase() !== english.toLowerCase());
    if (twins.length > 0) notes.push({ code: 'same_japanese', words: [...new Set(twins.map((w) => w.english))] });
  }
  if (exampleEn && english && !exampleHasWord(exampleEn, english, formList)) notes.push({ code: 'example_word', words: [english] });

  return {
    status: problems.length > 0 ? 'check' : 'new', word: null, problems, notes, same, chosen,
    fields: { english, japanese, pos, exampleEn, exampleJa, alts, ...forms },
  };
}

// --- The whole pack ---
// wordsLeft: new words the school may still make today. original: the word ids the saved pack has.
// → { checks (one per row, same order; repeat: true = the same word is already higher up),
//     total, fresh, library, school, toCheck, blocks: ['name' | 'nameLong' | 'empty' | 'tooMany' |
//     'check' | 'limit'] (why it can't be saved), adding: words that weren't in the saved pack }
export function checkPack({ name, rows, index, wordsLeft = PACK_LIMITS.daily, original = [] }) {
  const seen = new Set();
  const firstJa = new Map(); // English → the meanings of the new words higher up
  const checks = rows.map((row) => {
    const check = checkRow(row, index);
    const en = (check.word ?? check.fields).english.toLowerCase();
    const ja = (check.word ?? check.fields).japanese;
    const id = check.word ? check.word.wordId : en && ja ? pairKey(en, ja) : null;
    const repeat = id !== null && seen.has(id);
    if (id !== null) seen.add(id);
    // Two new words in this list with the same English (a note only; words that exist are asked about).
    if (!check.word && !repeat && en) {
      if (firstJa.has(en) && check.same.length === 0) check.notes.push({ code: 'same_english_list', words: [firstJa.get(en)] });
      else if (!firstJa.has(en)) firstJa.set(en, ja);
    }
    return { ...check, repeat };
  });
  const kept = checks.filter((c) => !c.repeat);
  const count = (status) => kept.filter((c) => c.status === status).length;
  const cleanName = cleanText(name);
  const fresh = kept.filter((c) => !c.word).length;
  const toCheck = count('check');
  const old = new Set(original);
  return {
    checks, total: kept.length, fresh, library: count('library'), school: count('school'), toCheck,
    adding: kept.filter((c) => !c.word || !old.has(c.word.wordId)).length,
    blocks: [
      cleanName === '' && 'name',
      chars(cleanName) > PACK_LIMITS.name && 'nameLong',
      kept.length === 0 && 'empty',
      kept.length > PACK_LIMITS.words && 'tooMany',
      toCheck > 0 && 'check',
      fresh > wordsLeft && 'limit',
    ].filter(Boolean),
  };
}

// A checked new word (checkRow().fields) → the object the database takes.
export function wordPayload(f) {
  return {
    english: f.english, japanese: f.japanese, pos: f.pos, example_en: f.exampleEn, example_ja: f.exampleJa, alt_answers: f.alts,
    verb_past: f.past, verb_pp: f.pp, verb_ing: f.ing, verb_third: f.third,
  };
}

// The whole list for save_school_pack(), in order, each word once.
export function packPayload(checks) {
  return checks.filter((c) => !c.repeat).map((c) => (c.word ? { word_id: c.word.wordId } : wordPayload(c.fields)));
}

// Editing one of the school's own words: the same checks as a new word, without the notes and the
// same-English question (its own meaning is already decided). → { problems, fields }
export function checkWordFields(fields) {
  const { problems, fields: cleaned } = checkRow({ fields, choice: 'new' }, buildPackIndex([]));
  return { problems, fields: cleaned };
}

// A word → the text of the form fields.
export const entryFields = (word) => ({
  english: word.english, japanese: word.japanese, pos: word.pos, exampleEn: word.exampleEn, exampleJa: word.exampleJa,
  alts: word.alts.join('; '), past: word.past, pp: word.pp, ing: word.ing, third: word.third,
});

// Has anything changed since the pack was opened? (name, the list, or a word being typed)
export function packSignature(name, rows) {
  return JSON.stringify([cleanText(name), rows.map((r) => (r.word ? r.word.wordId : [r.fields, r.choice]))]);
}

// --- Answers from the database ---
const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };

// The word in word_exists' detail (update_school_word()): { word_id, library, english, japanese }.
export function existingWord(error) {
  const detail = error?.code === 'word_exists' ? parse(error.details) : null;
  return detail?.word_id ? packEntry(detail) : null;
}

// The text for a failed save or delete: which word it was about (checks: the list as it was sent, so
// the number is the one on the screen), or which classes have the 課題.
export function packErrorText(error, checks = null) {
  const detail = parse(error?.details);
  if (error?.code === 'pack_assigned') return t('errors.packAssigned', { classes: Array.isArray(detail) ? detail.join(t('schoolPacks.listComma')) : '' });
  const text = error?.code === 'bad_pack_word' && detail?.reason ? t(`schoolPacks.reason.${detail.reason}`) : error?.message;
  if (!detail?.row) return text;
  const numbers = (checks ?? []).map((c, i) => (c.repeat ? null : i + 1)).filter(Boolean); // packPayload() leaves repeats out
  return t('schoolPacks.rowError', { n: numbers[detail.row - 1] ?? detail.row, text });
}

// --- Texts ---
// "作成：山田先生 · 12月20日" (without the name when that account is gone).
export function madeText(pack) {
  const date = dateText(pack.made_at);
  return pack.made_by ? t("schoolPacks.made", { name: pack.made_by, date }) : t("schoolPacks.madeNoName", { date });
}

// "最終変更：佐藤先生 · 12月22日", or null when nobody changed the pack since it was made.
export function editedText(pack) {
  if (!pack.edited_at || pack.edited_at === pack.made_at) return null;
  const date = dateText(pack.edited_at);
  return pack.edited_by ? t("schoolPacks.edited", { name: pack.edited_by, date }) : t("schoolPacks.editedNoName", { date });
}

// What a save does to students who already have the pack: shown before saving, only when words are
// being added. students: how many have it; classes: the current classes that have it as 課題.
export function saveWarnings({ adding, students = 0, classes = [] }) {
  if (adding === 0) return [];
  return [
    students > 0 && t("schoolPacks.studentsWarn", { n: students }),
    classes.length > 0 && t("schoolPacks.assignedWarn", { classes: classes.join(t("schoolPacks.listComma")) }),
  ].filter(Boolean);
}
