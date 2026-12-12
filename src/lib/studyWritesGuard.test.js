// Guard: the browser never writes the study tables (user_cards, user_decks, user_words) itself.
// Every change goes through a database function (add_pack, remove_pack, add_word, remove_words,
// restore_mastered_card, record_answer; supabase/polyvo-security-a.sql). Fails if any app file
// chains an insert / upsert / update / delete onto .from('user_cards' | 'user_decks' | 'user_words'),
// even when the call is on the next line, or reads the old `cards` table (dropped in part B).
// When this fails: add or use a SECURITY DEFINER function instead. Run with: npm test
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC = join(import.meta.dirname, '..');
const STUDY_TABLES = ['user_cards', 'user_decks', 'user_words'];

// .from( 'table' ) then, after any spaces or line breaks, .insert( / .upsert( / .update( / .delete(.
// Any quote style: ' " or `.
const WRITE = new RegExp(
  String.raw`\.from\(\s*(['"\x60])(${STUDY_TABLES.join('|')})\1\s*\)\s*\.\s*(insert|upsert|update|delete)\s*\(`,
  'g',
);
// The old per-deck table: no reads or writes at all.
const OLD_CARDS = /\.from\(\s*(['"`])cards\1\s*\)/g;

// Every problem in one file's text: [{ table, method, line }].
export function studyWrites(text) {
  const lineOf = (index) => text.slice(0, index).split('\n').length;
  const out = [];
  for (const m of text.matchAll(WRITE)) out.push({ table: m[2], method: m[3], line: lineOf(m.index) });
  for (const m of text.matchAll(OLD_CARDS)) out.push({ table: 'cards', method: 'any', line: lineOf(m.index) });
  return out;
}

function files(path) {
  if (statSync(path).isFile()) return [path];
  return readdirSync(path).flatMap((name) => files(join(path, name)));
}

describe('the guard itself', () => {
  it('catches a write on the next line, in every quote style', () => {
    const sample = [
      "const { error } = await supabase",
      "  .from('user_cards')",
      "  .upsert(rows, { ignoreDuplicates: true });",
      'await supabase.from("user_decks")',
      '  .delete().eq("deck_id", id);',
      'await supabase.from(`user_words`).insert({ word_id });',
      "await supabase.from( 'user_cards' ) . update({ level: 1 });",
    ].join('\n');
    expect(studyWrites(sample)).toEqual([
      { table: 'user_cards', method: 'upsert', line: 2 },
      { table: 'user_decks', method: 'delete', line: 4 },
      { table: 'user_words', method: 'insert', line: 6 },
      { table: 'user_cards', method: 'update', line: 7 },
    ]);
  });

  it('lets reads and the database functions through, and catches the old cards table', () => {
    const sample = [
      "await supabase\n  .from('user_cards')\n  .select('level')",
      "await supabase.rpc('add_pack', { p_deck: id })",
      "await supabase.from('user_settings').upsert(row)",
      "await supabase.from('cards').select('*')",
    ].join('\n');
    expect(studyWrites(sample)).toEqual([{ table: 'cards', method: 'any', line: 6 }]);
  });
});

describe('the app', () => {
  it('never writes user_cards, user_decks or user_words directly, and never uses the old cards table', () => {
    const problems = files(SRC)
      .filter((f) => /\.(js|jsx)$/.test(f) && !/\.test\.(js|jsx)$/.test(f))
      .flatMap((f) => studyWrites(readFileSync(f, 'utf8'))
        .map((p) => `${relative(SRC, f)}:${p.line} ${p.method} on ${p.table}`));
    expect(problems).toEqual([]);
  });
});
