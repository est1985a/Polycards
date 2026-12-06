// Tests for the shared back button. Run with: npm test
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import BackButton, { StickyBackButton } from './BackButton';

describe('BackButton', () => {
  it('is a 44 px pill with a drawn chevron and the label, no arrow character', () => {
    const html = renderToStaticMarkup(<BackButton label="マイデッキにもどる" onClick={() => {}} />);
    expect(html).toContain('class="back-button"');
    expect(html).toContain('type="button"');
    expect(html).toContain('min-height:44px');
    expect(html).toContain('<svg');
    expect(html).toContain('>マイデッキにもどる</span>');
    expect(html).not.toContain('←');
  });

  it('uses theme colors only', () => {
    const html = renderToStaticMarkup(<BackButton label="Back" onClick={() => {}} />);
    expect(html).toContain('var(--surface2)');
    expect(html).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(/i);
  });

  it('StickyBackButton: pinned to the top while the page scrolls; only the button takes taps', () => {
    const html = renderToStaticMarkup(<StickyBackButton label="戻る" onClick={() => {}} />);
    expect(html).toContain('data-sticky-back=""');
    expect(html).toContain('position:sticky');
    expect(html).toMatch(/data-sticky-back="" style="[^"]*pointer-events:none/);
    expect(html).toContain('pointer-events:auto');
    expect(html).toContain('class="back-button"');
    expect(html).toContain('>戻る</span>');
  });
});

describe('BackButton as a link', () => {
  it('renders an <a href> with the same look when href is given, else a button', () => {
    const link = renderToStaticMarkup(<BackButton label="戻る" href="/" onClick={() => {}} />);
    expect(link).toMatch(/^<a href="\/"/);
    expect(link).toContain('class="back-button"');
    expect(link).toContain('text-decoration:none');
    expect(link).not.toContain('type="button"');
    expect(renderToStaticMarkup(<BackButton label="戻る" onClick={() => {}} />)).toMatch(/^<button type="button"/);
  });
  it('StickyBackButton passes href through and merges style into the sticky row', () => {
    const html = renderToStaticMarkup(<StickyBackButton label="戻る" href="/" style={{ maxWidth: 760 }} />);
    expect(html).toContain('position:sticky');
    expect(html).toContain('max-width:760px');
    expect(html).toContain('<a href="/"');
  });
});
