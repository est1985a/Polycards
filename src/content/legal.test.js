import { describe, it, expect } from 'vitest';
import { LEGAL, LEGAL_DATES, effectiveDateLine, legalDateLine, legalDateText, inlineParts, allText, legalDoc } from './legal';

const DOCS = ['privacy', 'terms'];
const LANGS = ['ja', 'en'];

describe('legal texts', () => {
  for (const doc of DOCS) {
    for (const lang of LANGS) {
      it(`${doc} (${lang}): every section has a heading and at least one block`, () => {
        const d = LEGAL[doc][lang];
        expect(d.title).toBeTruthy();
        expect(d.intro).toBeTruthy();
        for (const s of d.sections) {
          expect(s.heading).toBeTruthy();
          expect(s.blocks.length).toBeGreaterThan(0);
          for (const b of s.blocks) {
            if (b.type === 'p') expect(b.text).toBeTruthy();
            else if (b.type === 'table') {
              expect(b.head.length).toBeGreaterThan(0);
              for (const row of b.rows) expect(row).toHaveLength(b.head.length);
            } else {
              expect(['ol', 'ul']).toContain(b.type);
              expect(b.items.length).toBeGreaterThan(0);
            }
          }
        }
      });

      it(`${doc} (${lang}): nothing left to fill in, no old addresses`, () => {
        for (const text of allText(LEGAL[doc][lang])) {
          expect(text).not.toMatch(/【要確認】|〇日|__/);
          expect(text).not.toMatch(/\]\(https:\/\/www\.polyvocards\.com\/(privacy|terms)/);
        }
      });
    }

    it(`${doc}: Japanese and English have the same number of sections`, () => {
      expect(LEGAL[doc].ja.sections.length).toBe(LEGAL[doc].en.sections.length);
    });
  }

  it('Japanese says ログイン, never サインイン', () => {
    for (const doc of DOCS) for (const text of allText(LEGAL[doc].ja)) expect(text).not.toContain('サインイン');
  });

  it('only the English version says the Japanese one wins', () => {
    expect(LEGAL.privacy.en.intro).toContain('Japanese version takes priority');
    expect(LEGAL.terms.en.intro).toContain('Japanese version takes priority');
  });

  it('effective date line in both languages', () => {
    for (const d of Object.values(LEGAL_DATES)) {
      expect(d.effective).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (d.revised) expect(d.revised).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(effectiveDateLine('ja', '2026-12-07')).toBe('制定日：2026年12月7日');
    expect(effectiveDateLine('en', '2026-12-07')).toBe('Effective date: December 7, 2026');
  });

  it('one set of dates per document: the privacy policy is revised, the terms are not', () => {
    expect(LEGAL_DATES.privacy).toEqual({ effective: '2026-12-07', revised: '2026-12-27' });
    expect(LEGAL_DATES.terms).toEqual({ effective: '2026-12-07' });
    expect(legalDateLine('privacy', 'ja')).toBe('制定日：2026年12月7日　改定日：2026年12月27日');
    expect(legalDateLine('privacy', 'en')).toBe('Effective date: December 7, 2026 · Revised: December 27, 2026');
    expect(legalDateLine('terms', 'ja')).toBe('制定日：2026年12月7日');
    expect(legalDateLine('terms', 'en')).toBe('Effective date: December 7, 2026');
  });

  it('the change history in section 12 has the same date as LEGAL_DATES.privacy.revised', () => {
    const last = (lang) => {
      const s12 = LEGAL.privacy[lang].sections.find((s) => s.heading.startsWith('12.'));
      return s12.blocks[s12.blocks.length - 1].text;
    };
    expect(last('ja')).toMatch(new RegExp(`^改定の記録：${legalDateText('ja', LEGAL_DATES.privacy.revised)}\u3000`));
    expect(last('en')).toMatch(new RegExp(`^Change history: ${legalDateText('en', LEGAL_DATES.privacy.revised)}: `));
  });

  it('section 4: the same rows in both languages, with the school teachers row', () => {
    const table = (lang) => LEGAL.privacy[lang].sections.find((s) => s.heading.startsWith('4.')).blocks.find((b) => b.type === 'table');
    expect(table('ja').rows).toHaveLength(table('en').rows.length);
    const ja = table('ja').rows.map((r) => r[0]);
    expect(ja.indexOf('所属学校の先生')).toBe(ja.indexOf('所属クラスの先生') + 1);
    expect(ja.indexOf('所属学校の管理者（先生）')).toBe(ja.indexOf('所属学校の先生') + 1);
    const en = table('en').rows.map((r) => r[0]);
    expect(en.indexOf('Teachers at your school')).toBe(en.indexOf('Your class\'s teachers') + 1);
    expect(table('ja').rows.find((r) => r[0] === '所属学校の先生')[1]).toBe('学校の生徒の氏名（アカウントの名前を含む）、クラス、最後に学習した日。学校に所属する先生の一覧');
  });

  it('inlineParts: bold runs and links', () => {
    expect(inlineParts('a **b** c [d](/privacy).')).toEqual([
      { text: 'a ' }, { text: 'b', bold: true }, { text: ' c ' }, { text: 'd', href: '/privacy' }, { text: '.' },
    ]);
    expect(inlineParts('plain')).toEqual([{ text: 'plain' }]);
  });

  it('legalDoc picks the language, Japanese by default', () => {
    expect(legalDoc('terms', 'en')).toBe(LEGAL.terms.en);
    expect(legalDoc('terms', 'ja')).toBe(LEGAL.terms.ja);
    expect(legalDoc('terms', 'xx')).toBe(LEGAL.terms.ja);
  });
});
