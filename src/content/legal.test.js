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
    expect(LEGAL_DATES.privacy).toEqual({ effective: '2026-12-07', revised: '2026-12-28' });
    expect(LEGAL_DATES.terms).toEqual({ effective: '2026-12-07' });
    expect(legalDateLine('privacy', 'ja')).toBe('制定日：2026年12月7日　改定日：2026年12月28日');
    expect(legalDateLine('privacy', 'en')).toBe('Effective date: December 7, 2026 · Revised: December 28, 2026');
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

  it('backups: the last item of section 7, right after "30 days" in section 8, and in the change history', () => {
    const sec = (lang, n) => LEGAL.privacy[lang].sections.find((s) => s.heading.startsWith(`${n}.`)).blocks;
    expect(sec('ja', 7)[0].items.at(-1)).toBe('データが失われたときに備えて、データベースのバックアップ（控え）を週に1回作成し、暗号化して運営者のパソコンに保管します。');
    expect(sec('en', 7)[0].items.at(-1)).toBe('In case data is lost, we make a backup copy of the database once a week and keep it, encrypted, on the operator\'s computer.');
    expect(sec('ja', 8)[0].text).toContain('30日以内に削除します。削除した情報は、暗号化したバックアップに通常30日ほど残り、その後削除されます。バックアップは、失われたデータの復旧にだけ使います。なお、先生が');
    expect(sec('en', 8)[0].text).toContain('delete it within 30 days. Deleted information usually stays in our encrypted backups for about 30 days and is then deleted. We use the backups only to recover lost data. Class roster');
    const history = (lang) => sec(lang, 12).slice(1).map((b) => b.text);
    expect(history('ja')).toHaveLength(2);
    expect(history('ja')[0]).toMatch(/^改定の記録：2026年12月27日\u3000同じ学校の先生/);
    expect(history('ja')[1]).toBe('改定の記録：2026年12月28日\u3000バックアップの作成と保管期間を追加しました（7、8）。');
    expect(history('en')).toHaveLength(2);
    expect(history('en')[0]).toMatch(/^Change history: December 27, 2026: added what teachers/);
    expect(history('en')[1]).toBe('Change history: December 28, 2026: added how we make backups and how long we keep them (sections 7 and 8).');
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
