// The public /privacy and /terms pages. Run with: npm test
import { describe, it, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { setLang } from '../../i18n';
import SignedOut from './SignedOut';
import { legalPageFor } from '../../lib/landing';
import { LEGAL, effectiveDateLine } from '../../content/legal';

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
        expect(html).toContain(esc(effectiveDateLine(lang)));
        for (const s of d.sections) expect(html).toContain(esc(s.heading));
        // one table-of-contents link per section
        expect(html.match(/class="legal-toc-link"/g)).toHaveLength(d.sections.length);
        expect(html).toContain('landing-footer');
        expect(html).toContain('--bg:');
      });
    }
  }

  it('draws tables inside a sideways-scrolling box, and links as links', () => {
    const html = render('privacy', 'ja');
    expect(html).toContain('class="legal-table-wrap"');
    expect(html).toContain('href="mailto:polyvocards@gmail.com"');
    expect(render('terms', 'en')).toContain('href="/privacy"');
  });
});
