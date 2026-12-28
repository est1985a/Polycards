// Tests for the school's packs in the 先生 tab: the list, the editor and its parts (static render; taps
// can't run here, they were checked with Playwright). Run with: npm test
import { describe, it, expect, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import SchoolPage from './SchoolPage';
import SchoolPacks from './SchoolPacks';
import PackEditor, { SaveBar } from './PackEditor';
import PackRows, { PackNotes } from './PackRows';
import { SchoolWordForm, WordView } from './PackWordSheet';
import { buildPackIndex, checkPack, packEntry, typedRow, wordRow } from '../lib/packCheck';
import { setLang } from '../i18n';

const noop = () => {};
const raw = (id, english, japanese, extra = {}) => ({ id, english, japanese, pos: 'noun', school_id: null, alt_answers: [], ...extra });
const WORDS = [
  raw('l1', 'borrow', '借りる', { pos: 'verb', example_en: 'Can I borrow it?', example_ja: '借りてもいい？' }),
  raw('l2', 'apply', '適用する', { pos: 'verb' }),
  raw('l3', 'necessary', '必要な', { pos: 'adjective' }),
  raw('s1', 'homeroom', 'ホームルーム', { school_id: 'A' }),
];
const index = buildPackIndex(WORDS.map(packEntry));
const word = (id) => index.entries.find((e) => e.wordId === id);
const html = renderToStaticMarkup;
const checked = (rows, extra = {}) => checkPack({ name: 'A', rows, index, wordsLeft: 100, ...extra });
const list = (rows, props = {}) => html(<PackRows rows={rows} checks={checked(rows).checks} onOpen={noop} onChange={noop} onRemove={noop} {...props} />);

afterEach(() => setLang('ja'));

describe('the パック choice', () => {
  const page = (props) => html(<SchoolPage data={null} view="packs" onView={noop} students={<b>STUDENTS</b>} packs={<b>PACKS</b>} {...props} />);
  it('shows only at a school where packs are switched on', () => {
    expect(page({ showPacks: true })).toMatch(/aria-pressed="true"[^>]*>パック</);
    expect(page({ showPacks: true })).toContain('PACKS');
  });
  it('anywhere else: no choice and no new text, even if the view was still "packs"', () => {
    const h = page({ showPacks: false });
    expect(h).not.toContain('パック');
    expect(h).not.toContain('PACKS');
  });
});

describe('the pack list', () => {
  const packs = [{ deck_id: 'd1', name: 'Crown 2 Lesson 1', word_count: 12, made_by: '山田先生', made_at: '2026-12-20T03:00:00Z', edited_by: '佐藤先生', edited_at: '2026-12-22T03:00:00Z' }];
  it('name, words, who made and changed it, the words left today', () => {
    const h = html(<SchoolPacks data={{ packs, words_left: 97 }} note="N" onOpen={noop} onMake={noop} />);
    for (const text of ['学校のパック（1）', 'Crown 2 Lesson 1', '12語', '作成：山田先生 · 12月20日', '最終変更：佐藤先生 · 12月22日', '＋ パックを作る']) expect(h).toContain(text);
    expect(h).toContain('97');
  });
  it('empty and loading', () => {
    expect(html(<SchoolPacks data={{ packs: [], words_left: 100 }} onOpen={noop} onMake={noop} />)).toContain('まだ学校のパックがありません。');
    expect(html(<SchoolPacks data={null} />)).toContain('読み込み中');
  });
});

describe('the word list', () => {
  const rows = [
    wordRow(word('l1')), typedRow({ english: 'apply', japanese: '申し込む', pos: 'verb' }), typedRow({ english: 'neccessary', japanese: '必要な', pos: 'adjective' }),
    typedRow({ english: 'borrow', japanese: '借りる' }), wordRow(word('s1')), typedRow({ english: 'zigzag', japanese: 'ジグザグ' }),
  ];
  it('each word has its status, wide and on a phone', () => {
    for (const wide of [true, false]) {
      expect([...list(rows, { wide }).matchAll(/data-pack-row="(\w+)"/g)].map((m) => m[1])).toEqual(['library', 'check', 'new', 'repeat', 'school', 'check']);
    }
  });
  it('same English: a choice, nothing chosen yet', () => {
    const h = list([rows[1]]);
    expect(h).toContain('同じ英語の単語があります。同じ意味ですか？');
    expect(h.match(/type="radio"/g)).toHaveLength(2);
    expect(h).not.toContain('checked');
  });
  it('a typo is offered once, not again as "the same Japanese"', () => {
    const h = list([rows[2]]);
    expect(h).toContain('もしかして：necessary？');
    expect(h).not.toContain('同じ日本語の単語');
  });
  it('only a new word has a 品詞 picker, and problems are never in the danger color', () => {
    expect(list([rows[0]])).not.toContain('<select');
    const h = list([rows[5]]);
    expect(h).toContain('<select');
    expect(h).toContain('品詞を選んでください');
    expect(h).not.toContain('var(--danger)');
  });
  it('nothing to say = no notes', () => {
    expect(html(<PackNotes id="x" check={checked([rows[0]]).checks[0]} onChoose={noop} onUseSpelling={noop} />)).toBe('');
  });
});

describe('the save bar', () => {
  const bar = (props) => html(<SaveBar pack={checked([wordRow(word('l1'))])} wordsLeft={100} changed busy={false} onSave={noop} onConfirm={noop} onCancel={noop} {...props} />);
  const off = (h) => /<button[^>]*disabled=""[^>]*>保存する/.test(h);
  it('on when something changed and every word is fine', () => {
    expect(off(bar())).toBe(false);
    expect(off(bar({ changed: false }))).toBe(true);
    expect(bar({ busy: true })).toMatch(/<button[^>]*disabled=""/);
  });
  it('off with the reason; on a phone the reason takes the place of the counts', () => {
    const pack = checked([typedRow({ english: 'zigzag', japanese: 'ジグザグ' })]);
    expect(off(bar({ pack }))).toBe(true);
    expect(bar({ pack })).toContain('data-pack-block="check"');
    expect(bar({ pack })).not.toContain('ライブラリ');
    expect(bar({ pack, wide: true })).toContain('ライブラリ');
  });
  it('the warnings only after 保存する was pressed, with one more question', () => {
    expect(bar({ warnings: ['W1'] })).not.toContain('W1');
    const h = bar({ warnings: ['W1', 'W2'], asking: true });
    expect(h.match(/data-pack-warning/g)).toHaveLength(2);
    expect(h).toContain('このまま保存する');
    expect(h).toContain('キャンセル');
  });
});

describe('the editor', () => {
  const pack = { deck_id: 'd1', name: 'Crown 2', last_seen: 'x', made_by: '山田先生', made_at: '2026-12-20T03:00:00Z', edited_at: null, students: 2, classes: ['1年A組'], words: [WORDS[0], WORDS[3]] };
  const editor = (p) => html(<PackEditor pack={p} words={WORDS} wordsLeft={100} onSave={noop} onDelete={noop} onUpdateWord={noop} onBack={noop} />);
  it('a new pack: empty, nothing to delete', () => {
    const h = editor(null);
    expect(h).toContain('パックを作る');
    expect(h).toContain('0 / 50語');
    expect(h).not.toContain('パックを削除');
  });
  it('an existing pack: its words, no warning before a word is added, 保存する off', () => {
    const h = editor(pack);
    expect(h).toContain('value="Crown 2"');
    expect(h).toContain('data-pack-row="library"');
    expect(h).toContain('data-pack-row="school"');
    expect(h).toContain('2 / 50語');
    expect(h).toContain('パックを削除');
    expect(h).not.toContain('data-pack-warning');
    expect(h).toMatch(/disabled=""[^>]*>保存する/);
  });
  it('in English', () => {
    setLang('en');
    const h = editor(pack);
    expect(h).toContain('Edit pack');
    expect(h).toContain('School Packs');
  });
});

describe('one word', () => {
  it('a library word can only be looked at', () => {
    const h = html(<WordView word={word('l1')} />);
    expect(h).toContain('Can I borrow it?');
    expect(h).toContain('ライブラリの単語は変更できません。');
    expect(h).not.toMatch(/<input|<textarea|<select/);
  });
  it('a school word can be fixed; when the pair already exists, that word is offered', () => {
    expect(html(<SchoolWordForm word={word('s1')} onSave={noop} onUse={noop} />)).toContain('value="homeroom"');
    const h = html(<SchoolWordForm word={word('s1')} onSave={noop} onUse={noop} initialExists={word('l1')} />);
    expect(h).toContain('borrow');
    expect(h).toContain('この単語を使う');
  });
});
