// The Deck Import Tool only ever touches library words and packs: a word a teacher added for their
// school (words.school_id, supabase/polyvo-school-packs-1.sql) must never be reused, changed or linked
// into a library pack. Run with: npm test
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../tools/deck-import-tool.html', import.meta.url), 'utf8');
const code = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const tool = new Function(`${code}\nreturn { analyze };`)();

// One file that uses every column, so every kind of statement is in the SQL.
const FILE = [
  'deck,collection,english,japanese,reading,alt_answers,example_en,example_ja,pos,speak_as,countable,plural,verb_past,verb_pp,verb_ing,verb_third',
  'D1,Test,dog,犬,いぬ,puppy,I have a dog.,犬を飼っています。,noun,,countable,dogs,,,,',
  'D1,Test,read,読む,よむ,,I read a book.,本を読みます。,verb,reed,,,read,read,reading,reads',
].join('\n');

const statements = (sql) => sql.split(/;\s*\n/).map((s) => s.replace(/^\s*--.*$/gm, '').trim()).filter(Boolean);

describe('import tool: library words only', () => {
  for (const overwriteExamples of [false, true]) {
    it(`every statement on words leaves school words alone (overwrite examples: ${overwriteExamples})`, () => {
      const r = tool.analyze(FILE, null, { overwriteExamples });
      expect(r.issues.filter((i) => i.sev === 'error')).toHaveLength(0);
      const onWords = statements(r.sql).filter((s) => /public\.words\b/.test(s));
      const kinds = ['insert into public.words', 'set pos', 'set reading', 'countable = ', 'set speak_as', 'example_en = ', 'alt_answers = ', 'public.deck_words'];
      for (const kind of kinds) expect(onWords.some((s) => s.includes(kind)), kind).toBe(true);
      for (const s of onWords) expect(s, s.slice(0, 80)).toContain('school_id is null');
    });
  }

  it('the insert names the library index (without this Postgres refuses it)', () => {
    const { sql } = tool.analyze(FILE, null);
    expect(sql).toContain('on conflict (lower(btrim(english)), btrim(japanese)) where school_id is null do nothing;');
    expect(sql).not.toMatch(/btrim\(japanese\)\) do nothing/);
    const index = readFileSync(new URL('../supabase/polyvo-school-packs-1.sql', import.meta.url), 'utf8');
    expect(index).toMatch(/words_library_pair[\s\S]{0,120}\(lower\(btrim\(english\)\), btrim\(japanese\)\)\s+where school_id is null/i);
  });

  it('the check query counts library packs only', () => {
    expect(tool.analyze(FILE, null).checkSql).toContain('d.school_id is null');
  });
});
