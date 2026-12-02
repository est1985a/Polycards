// Tests for the large Polyavatar view in the ポリアバター図鑑. Run with: npm test
import { describe, it, expect, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AvatarViewerBox } from './AvatarViewer';
import { setLang } from '../i18n';

afterEach(() => setLang('ja'));

const shiba = {
  id: 2, slug: 'shiba', rarity: 'super_rare', series: 'Series 1', owned: true, equipped: true,
  name_ja: '柴犬', name_en: 'Shiba Inu', image_url: null, obtained_at: '2026-10-26T15:30:00+00:00',
};
const box = (avatar) => renderToStaticMarkup(<AvatarViewerBox avatar={avatar} onClose={() => {}} />);

describe('AvatarViewerBox', () => {
  it('shows the reveal look: rarity, names, the date in Japan time, and ×', () => {
    const html = box(shiba);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('★★★');
    expect(html).toContain('ポリアバター');
    expect(html).toContain('Shiba Inu');
    expect(html).toContain('柴犬');
    expect(html).toContain('入手日：2026年10月27日');
    expect(html).toContain('>×</button>');
    expect(html).not.toContain('NEW');
  });

  it('English mode: English name only, US-style date', () => {
    setLang('en');
    const html = box(shiba);
    expect(html).toContain('Unlocked: Oct 27, 2026');
    expect(html).not.toContain('柴犬');
  });

  it('no date: no date line', () => {
    expect(box({ ...shiba, obtained_at: null })).not.toContain('入手日');
  });

  it('marks Halloween 2026 Polyavatars with a small 2026 next to 入手日, and nothing on others', () => {
    const html = box({ ...shiba, rarity: 'rare', series: 'Halloween 2026', slug: 'halloween-ghost', name_en: 'Ghost', name_ja: 'おばけ' });
    expect(html).toMatch(/入手日：2026年10月27日[^]*data-event-mark[^]*aria-label="ハロウィン 2026 イベントのポリアバター"[^]*2026<\/span>/);
    expect(box(shiba)).not.toContain('data-event-mark');
  });

  it('marks Christmas 2026 Polyavatars with the tree and 2026', () => {
    const html = box({ ...shiba, rarity: 'normal', series: 'Christmas 2026', slug: 'christmas-tree', name_en: 'Christmas Tree', name_ja: 'クリスマスツリー' });
    expect(html).toMatch(/data-event-mark[^]*aria-label="クリスマス 2026 イベントのポリアバター"[^]*data-icon="tree"[^]*2026<\/span>/);
    expect(html).not.toContain('data-icon="pumpkin"');
  });
});
