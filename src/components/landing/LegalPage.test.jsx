// The public /privacy and /terms pages. Run with: npm test
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { setLang } from '../../i18n';
import SignedOut from './SignedOut';
import LegalPage from './LegalPage';
import { legalPageFor } from '../../lib/landing';
import { LEGAL, legalDateLine } from '../../content/legal';

const noop = () => {};
const render = (doc, lang) => {
  setLang(lang);
  return renderToStaticMarkup(<SignedOut mode={doc} lang={lang} onLangChange={noop} />);
};
// renderToStaticMarkup escapes quotes and ampersands.
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll("'", '&#x27;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

afterEach(() => setLang('ja'));

describe('the /privacy and /terms paths', () => {
  it('match with and without the trailing slash, nothing else', () => {
    expect(legalPageFor('/privacy')).toBe('privacy');
    expect(legalPageFor('/privacy/')).toBe('privacy');
    expect(legalPageFor('/terms')).toBe('terms');
    expect(legalPageFor('/terms/')).toBe('terms');
    for (const p of ['/', '', '/privacy/x', '/terms/x', '/Privacy', '/delete-account', '/live/ABC234', '/privacyy', undefined]) {
      expect(legalPageFor(p)).toBe(null);
    }
  });

  it('are rewritten to the app on Vercel', () => {
    const { rewrites } = JSON.parse(readFileSync(new URL('../../../vercel.json', import.meta.url), 'utf8'));
    for (const source of ['/privacy', '/privacy/', '/terms', '/terms/']) {
      expect(rewrites).toContainEqual({ source, destination: '/index.html' });
    }
  });
});

describe('the legal pages', () => {
  for (const doc of ['privacy', 'terms']) {
    for (const lang of ['ja', 'en']) {
      it(`${doc} in ${lang}: title, date, every heading, Midnight, footer`, () => {
        const html = render(doc, lang);
        const d = LEGAL[doc][lang];
        expect(html).toContain(`data-legal-page="${doc}"`);
        expect(html).toContain(esc(d.title));
        expect(html).toContain(esc(legalDateLine(doc, lang)));
        for (const s of d.sections) expect(html).toContain(esc(s.heading));
        // one table-of-contents link per section
        expect(html.match(/class="legal-toc-link"/g)).toHaveLength(d.sections.length);
        expect(html).toContain('landing-footer');
        expect(html).toContain('--bg:');
      });
    }
  }

  it('the privacy policy shows its revised date; the terms still only December 7', () => {
    expect(render('privacy', 'ja')).toContain('制定日：2026年12月7日　改定日：2026年12月28日');
    expect(render('privacy', 'en')).toContain('Effective date: December 7, 2026 · Revised: December 28, 2026');
    const termsJa = render('terms', 'ja');
    const termsEn = render('terms', 'en');
    expect(termsJa).toContain('制定日：2026年12月7日');
    expect(termsJa).not.toContain('改定日');
    expect(termsEn).toContain('Effective date: December 7, 2026');
    expect(termsEn).not.toContain('Revised');
  });

  it('draws tables inside a sideways-scrolling box, and links as links', () => {
    const html = render('privacy', 'ja');
    expect(html).toContain('class="legal-table-wrap"');
    expect(html).toContain('href="mailto:polyvocards@gmail.com"');
    expect(render('terms', 'en')).toContain('href="/privacy"');
  });
});

describe("the legal pages' 戻る and table of contents", () => {
  for (const doc of ['privacy', 'terms']) {
    it(`${doc}: a pinned 戻る link to the front page, in both languages`, () => {
      const ja = render(doc, 'ja');
      expect(ja).toContain('data-sticky-back=""');
      expect(ja).toMatch(/<a href="\/" class="back-button"[^>]*>[\s\S]*?>戻る<\/span>/);
      expect(ja.indexOf('data-sticky-back')).toBeLessThan(ja.indexOf('<article'));
      expect(render(doc, 'en')).toMatch(/<a href="\/" class="back-button"[^>]*>[\s\S]*?>Back<\/span>/);
    });
    it(`${doc}: TOC links stay real #links and sections can take focus`, () => {
      const html = render(doc, 'ja');
      expect(html).toContain('href="#legal-s1" class="legal-toc-link"');
      expect(html).toMatch(/<section id="legal-s1" tabindex="-1" class="legal-section"/);
    });
  }
  it('the sections leave room for the pinned button', () => {
    const css = readFileSync('src/index.css', 'utf8');
    expect(css).toContain('.legal-section { scroll-margin-top: calc(64px + env(safe-area-inset-top)); }');
  });
});

describe('戻る after opening a legal page from Settings', () => {
  it('links to /?open=settings with ?from=settings, else to /', () => {
    const page = (search) => renderToStaticMarkup(<LegalPage doc="privacy" lang="ja" onLangChange={noop} search={search} />);
    expect(page('?from=settings')).toContain('<a href="/?open=settings" class="back-button"');
    expect(page('')).toContain('<a href="/" class="back-button"');
  });
  it('App opens Settings for ?open=settings and removes it from the address', () => {
    const app = readFileSync('src/App.jsx', 'utf8');
    expect(app).toMatch(/if \(wantsSettings\(window\.location\.pathname, window\.location\.search\)\) \{\s*window\.history\.replaceState\(window\.history\.state, "", "\/"\);\s*openSettings\(\);/);
  });
});
