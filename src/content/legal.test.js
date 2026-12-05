import { describe, it, expect } from 'vitest';
import { LEGAL, LEGAL_EFFECTIVE_DATE, effectiveDateLine, inlineParts, allText, legalDoc } from './legal';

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
    expect(LEGAL_EFFECTIVE_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(effectiveDateLine('ja', '2026-12-07')).toBe('制定日：2026年12月7日');
    expect(effectiveDateLine('en', '2026-12-07')).toBe('Effective date: December 7, 2026');
    expect(effectiveDateLine('ja')).not.toMatch(/〇|__/);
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
