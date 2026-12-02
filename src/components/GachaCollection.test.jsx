// Tests for the ポリアバター図鑑 (collection). Run with: npm test
import { describe, it, expect, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import GachaCollection, { CollectionTile } from './GachaCollection';
import { setLang } from '../i18n';

const owned = { id: 2, slug: 'shiba', rarity: 'normal', series: 'Series 1', owned: true, equipped: false, name_ja: '柴犬', name_en: 'Shiba Inu', image_url: null };
const unowned = { id: 3, slug: null, rarity: 'rare', series: 'Series 1', owned: false, equipped: false, name_ja: null, name_en: null, image_url: null };
const secret = { id: 4, slug: null, rarity: 'secret', series: 'Series 1', owned: false, equipped: false, name_ja: null, name_en: null, image_url: null };

const tile = (avatar) => renderToStaticMarkup(<CollectionTile avatar={avatar} onEquip={() => {}} />);

describe('CollectionTile', () => {
  it('owned: picture and English name, tappable to wear it', () => {
    const html = tile(owned);
    expect(html).toContain('data-tile="owned"');
    expect(html).toContain('>Shiba Inu</div>');
    expect(html).not.toContain('>柴犬<');
    expect(html).toContain('aria-label="柴犬 (Shiba Inu) をつける"');
    expect(html).toMatch(/^<button/);
    expect(html).not.toContain('つけ中');
  });

  it('owned and worn: shows つけ中', () => {
    expect(tile({ ...owned, equipped: true })).toContain('つけ中');
  });

  it('not owned: a dark silhouette with no name', () => {
    const html = tile(unowned);
    expect(html).toContain('data-tile="silhouette"');
    expect(html).toContain('filter:brightness(0)');
    expect(html).not.toMatch(/^<button/);
    expect(html).not.toContain('柴犬');
    expect(html).not.toContain('Shiba Inu');
  });

  it('not owned Secret: a locked ??? tile', () => {
    const html = tile(secret);
    expect(html).toContain('data-tile="secret"');
    expect(html).toContain('???');
    expect(html).not.toContain('<svg');
  });

  it('shows the picture when image_url is set', () => {
    expect(tile({ ...owned, image_url: 'https://example.com/shiba.png' })).toContain('src="https://example.com/shiba.png"');
  });
});

describe('GachaCollection', () => {
  it('shows owned / total (missing Secrets not counted) and per-rarity counts with the Secret total hidden', () => {
    const cat = { ...owned, id: 1, slug: 'cat', name_ja: 'ネコ', name_en: 'Cat', equipped: true };
    for (const wide of [false, true]) {
      const html = renderToStaticMarkup(<GachaCollection rows={[cat, owned, unowned, secret]} onEquip={() => {}} onBack={() => {}} wide={wide} />);
      expect(html).toContain('>ガチャ</span>');
      expect(html).toContain('ポリアバター図鑑');
      expect(html).toContain('2 / 3');
      expect(html).toContain('0 / ?');
      expect(html).toContain('Series 1');
      expect(html).toContain('>Cat</div>');
    }
  });

  it('the back button follows where the collection was opened from', () => {
    const at = (from) => renderToStaticMarkup(<GachaCollection rows={[]} onEquip={() => {}} onBack={() => {}} from={from} />);
    expect(at(undefined)).toContain('>ガチャ</span>');
    expect(at('gacha')).toContain('>ガチャ</span>');
    expect(at('dashboard')).toContain('>戻る</span>');
    expect(at('dashboard')).not.toContain('>ガチャ</span>');
  });
});

describe('worn Polyavatar in the summary panel', () => {
  const cat = { ...owned, id: 1, slug: 'cat', name_ja: 'ネコ', name_en: 'Cat', equipped: true };

  it('is a button with the tap-to-enlarge hint; grid tiles stay the same', () => {
    const html = renderToStaticMarkup(<GachaCollection rows={[cat, owned]} onEquip={() => {}} onBack={() => {}} />);
    expect(html).toContain('aria-label="ネコ (Cat) を大きく見る"');
    expect(html).toContain('タップで大きく');
    expect(html).toContain('aria-label="柴犬 (Shiba Inu) をつける"');
    expect(html).not.toContain('role="dialog"');
  });

  it('no worn Polyavatar: nothing to tap', () => {
    const html = renderToStaticMarkup(<GachaCollection rows={[{ ...owned }]} onEquip={() => {}} onBack={() => {}} />);
    expect(html).not.toContain('大きく見る');
    expect(html).not.toContain('タップで大きく');
  });
});

describe('Special Polyavatars in the collection', () => {
  afterEach(() => setLang('ja'));
  const lockedSpecial = { id: 50, slug: null, rarity: 'special', series: 'Special', owned: false, equipped: false, name_ja: null, name_en: null, image_url: null, unlock_rank: 80 };
  const ownedSpecial = { id: 51, slug: 'special-silver', rarity: 'special', series: 'Special', owned: true, equipped: false, name_ja: 'ポリボ シルバー', name_en: 'Polyvo Silver', image_url: null, unlock_rank: 90 };

  it('a locked Special: silhouette and the rank that gives it', () => {
    const html = tile(lockedSpecial);
    expect(html).toContain('data-tile="special"');
    expect(html).toContain('filter:brightness(0)');
    expect(html).toContain('ランク80になるとゲット！');
    expect(html).not.toMatch(/^<button/);
    setLang('en');
    expect(tile(lockedSpecial)).toContain('Reach Rank 80 to unlock');
  });

  it('an owned Special works like any owned avatar (tap to wear it)', () => {
    const html = tile(ownedSpecial);
    expect(html).toContain('data-tile="owned"');
    expect(html).toMatch(/^<button/);
    expect(html).toContain('Polyvo Silver');
  });

  it('gets its own スペシャル section with the how-to line', () => {
    const html = renderToStaticMarkup(<GachaCollection rows={[owned, lockedSpecial, ownedSpecial]} onEquip={() => {}} onBack={() => {}} />);
    expect(html).toContain('ランク80から10ランクごとにゲット');
    expect(html).toContain('>スペシャル</h3>');
    expect(html).not.toContain('>Special</h3>');
  });
});

describe('GachaCollection: Halloween 2026', () => {
  const h = (id, rarity, isOwned) => ({
    id, slug: isOwned ? `halloween-${id}` : null, rarity, series: 'Halloween 2026', owned: isOwned, equipped: false,
    name_ja: isOwned ? 'おばけ' : null, name_en: isOwned ? 'Ghost' : null, image_url: `/avatars/halloween-${id}.svg`,
  });
  const halloween = [h(51, 'super_rare', false), h(52, 'rare', true), h(53, 'rare', false), h(54, 'normal', true), h(55, 'normal', false), h(56, 'normal', false)];

  it('has its own section after Series 1 with a translated heading, N / 6, and ★ / ★★ / ★★★', () => {
    const html = renderToStaticMarkup(<GachaCollection rows={[...halloween, owned, unowned]} onEquip={() => {}} onBack={() => {}} />);
    expect(html.indexOf('Series 1')).toBeLessThan(html.indexOf('ハロウィン 2026'));
    expect(html).toMatch(/ハロウィン 2026<\/h3><\/div><span data-series-count=""[^>]*>2 \/ 6</);
    const section = html.slice(html.indexOf('ハロウィン 2026'));
    expect(section.indexOf('★<')).toBeLessThan(section.indexOf('★★<'));
    expect(section.indexOf('★★<')).toBeLessThan(section.indexOf('★★★'));
    // Not owned yet: an ordinary silhouette (not the locked ??? tile)
    expect(section).toContain('data-tile="silhouette"');
    expect(section).not.toContain('???');
  });
});

describe('GachaCollection: events that are not running', () => {
  const ev = (series, prefix, id, rarity, isOwned) => ({
    id, slug: isOwned ? `${prefix}-${id}` : null, rarity, series, owned: isOwned, equipped: false,
    name_ja: isOwned ? 'x' : null, name_en: isOwned ? `${prefix} ${id}` : null, image_url: `/avatars/${prefix}-${id}.svg`,
  });
  const halloween = [[51, 'super_rare', true], [52, 'rare', false], [53, 'rare', false], [54, 'normal', true], [55, 'normal', false], [56, 'normal', false]]
    .map(([id, r, o]) => ev('Halloween 2026', 'halloween', id, r, o));
  const christmas = [[61, 'super_rare'], [62, 'rare'], [63, 'rare'], [64, 'normal'], [65, 'normal'], [66, 'normal']]
    .map(([id, r]) => ev('Christmas 2026', 'christmas', id, r, false));
  const status = { event: { series: 'Christmas 2026', active: true, ends_at: '2099-12-30T14:59:59+00:00', share: 50, owned: 0, total: 6 } };
  const render = (rows, st = status) => renderToStaticMarkup(<GachaCollection rows={rows} status={st} onEquip={() => {}} onBack={() => {}} />);
  const section = (html, series) => {
    const start = html.indexOf(`data-series="${series}"`);
    return start < 0 ? null : html.slice(start, html.indexOf('</section>', start));
  };

  it('Christmas: 0 / 6 silhouettes; Halloween: only the 2 owned, 期間終了 and 2体', () => {
    setLang('ja');
    const html = render([...christmas, ...halloween, owned, unowned]);
    const xmas = section(html, 'Christmas 2026');
    expect(xmas).toMatch(/クリスマス 2026<\/h3><\/div><span data-series-count=""[^>]*>0 \/ 6</);
    expect(xmas.split('data-tile="silhouette"').length - 1).toBe(6);
    expect(xmas).not.toContain('data-event-ended');
    const hw = section(html, 'Halloween 2026');
    expect(hw).toContain('data-event-ended');
    expect(hw).toContain('期間終了');
    expect(hw).toMatch(/data-series-count=""[^>]*>2体</);
    expect(hw).not.toContain('/ 6');
    expect(hw.split('data-tile="owned"').length - 1).toBe(2);
    expect(hw).not.toContain('data-tile="silhouette"');
    // Header: owned 3 (2 Halloween + Shiba) of 10 (6 Christmas + 2 Halloween + 2 Series 1)
    expect(html).toMatch(/ポリアバター図鑑<\/h2><span[^>]*>3 \/ 10</);
  });

  it('no Halloween section for a student who owns none of it', () => {
    const html = render([...christmas, ...halloween.map((r) => ({ ...r, owned: false })), owned]);
    expect(section(html, 'Halloween 2026')).toBeNull();
  });

  it('English: "Event ended" and "2 Polyavatars"', () => {
    setLang('en');
    const hw = section(render([...christmas, ...halloween, owned]), 'Halloween 2026');
    expect(hw).toContain('Event ended');
    expect(hw).toContain('2 Polyavatars');
    setLang('ja');
  });
});

describe('GachaCollection: Secrets can\'t be counted', () => {
  const sec = (id, isOwned) => ({
    id, slug: isOwned ? `secret-${id}` : null, rarity: 'secret', series: 'Series 1', owned: isOwned, equipped: false,
    name_ja: isOwned ? 'ひみつ' : null, name_en: isOwned ? `Secret ${id}` : null, image_url: null,
  });
  const render = (rows) => renderToStaticMarkup(<GachaCollection rows={rows} onEquip={() => {}} onBack={() => {}} />);
  const count = (html, s) => html.split(s).length - 1;
  // The header's owned / total (the first gold number after the title)
  const header = (html) => html.match(/ポリアバター図鑑<\/h2><span[^>]*>(\d+) \/ (\d+)</).slice(1).map(Number);

  it('0 Secrets owned: one ??? whatever the number missing, total without them', () => {
    const html = render([owned, unowned, sec(10, false), sec(11, false), sec(12, false)]);
    expect(count(html, 'data-tile="secret"')).toBe(1);
    expect(header(html)).toEqual([1, 2]);
    expect(html).toContain('0 / ?');
  });

  it('some Secrets owned: the owned ones as tiles, then one ???', () => {
    const html = render([owned, unowned, sec(10, true), sec(11, false), sec(12, false)]);
    expect(count(html, 'data-tile="secret"')).toBe(1);
    expect(html).toContain('>Secret 10</div>');
    expect(html.indexOf('>Secret 10</div>')).toBeLessThan(html.indexOf('data-tile="secret"'));
    expect(header(html)).toEqual([2, 3]);
    expect(html).toContain('1 / ?');
  });

  it('every Secret owned: no ???', () => {
    const html = render([owned, unowned, sec(10, true), sec(11, true)]);
    expect(html).not.toContain('data-tile="secret"');
    expect(html).not.toContain('???');
    expect(header(html)).toEqual([3, 4]);
  });

  it('the new database placeholder (id null, sort_order null) shows one ??? and is not tappable', () => {
    const placeholder = { ...sec(null, false), sort_order: null, obtained_at: null, unlock_rank: null };
    const html = render([owned, sec(10, true), placeholder]);
    expect(count(html, 'data-tile="secret"')).toBe(1);
    expect(html).toMatch(/<div data-tile="secret"/);
    expect(header(html)).toEqual([2, 2]);
  });
});
