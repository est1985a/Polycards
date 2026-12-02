import { describe, it, expect, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import SnowOverlay from './SnowOverlay';

describe('SnowOverlay', () => {
  afterEach(() => { delete globalThis.window; });

  it('is a canvas that never takes taps', () => {
    const html = renderToStaticMarkup(<SnowOverlay />);
    expect(html).toContain('<canvas');
    expect(html).toContain('pointer-events:none');
    expect(html).toContain('aria-hidden="true"');
  });

  it('draws nothing with reduce motion (the app switch or the device setting)', () => {
    globalThis.window = { document: { documentElement: { getAttribute: () => 'true' } } };
    expect(renderToStaticMarkup(<SnowOverlay />)).toBe('');
    globalThis.window = { document: { documentElement: { getAttribute: () => null } }, matchMedia: () => ({ matches: true }) };
    expect(renderToStaticMarkup(<SnowOverlay />)).toBe('');
  });

});
