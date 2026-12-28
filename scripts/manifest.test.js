// Tests for the installable website: public/manifest.webmanifest and its icons (made by
// scripts/make-icons.mjs). Run with: npm test
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const PUBLIC = new URL('../public/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', PUBLIC), 'utf8'));

function pngInfo(file) {
  const buffer = readFileSync(new URL(file.replace(/^\//, ''), PUBLIC));
  const chunks = [];
  for (let at = 8; at < buffer.length; at += 12 + buffer.readUInt32BE(at)) chunks.push(buffer.toString('latin1', at + 4, at + 8));
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20), chunks };
}

describe('manifest.webmanifest', () => {
  it('opens the app full screen from the home screen', () => {
    expect(manifest).toMatchObject({
      name: 'Polyvo', short_name: 'Polyvo', lang: 'ja', start_url: '/', scope: '/', display: 'standalone',
      background_color: '#15122b', theme_color: '#15122b',
    });
  });

  it('has an id and a description (Android app / install prompts)', () => {
    expect(manifest.id).toBe('/');
    expect(manifest.description).toMatch(/Polyvo/);
    // Orientation stays open: iPads are used in landscape, phones in portrait.
    expect(manifest.orientation).toBeUndefined();
  });

  it('has 192 and 512 icons plus a maskable 512', () => {
    const icons = manifest.icons.map((i) => `${i.sizes} ${i.purpose}`);
    expect(icons).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
  });

  it('each icon file exists, has its size and no metadata', () => {
    for (const icon of manifest.icons) {
      const { width, height, chunks } = pngInfo(icon.src);
      expect(`${width}x${height}`).toBe(icon.sizes);
      for (const type of chunks) expect(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND'], `${icon.src}: ${type}`).toContain(type);
    }
  });

  it('is linked from index.html, next to the apple-touch-icon', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
    expect(html).toContain('<meta property="og:image" content="https://www.polyvocards.com/icon-512.png" />');
  });
});
