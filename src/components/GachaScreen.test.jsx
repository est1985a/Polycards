// Tests for the gacha screen. Run with: npm test
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import GachaScreen, { GachaOdds, PullButton, KeepBracket } from './GachaScreen';
import GachaMachine from './GachaMachine';
import { PumpkinIcon, ChristmasTreeIcon, EventIcon } from './GachaIcons';
import { pumpkinColor, treeColor } from '../lib/gacha';
import { themes } from '../themes';
import { setLang } from '../i18n';

// The percentage shown in one rarity box.
const boxText = (html, rarity) => html.match(new RegExp(`data-rarity="${rarity}"[^>]*>(.*?)</div></div>`))[1];

describe('GachaOdds', () => {
  it('shows the odds from the status', () => {
    const html = renderToStaticMarkup(<GachaOdds odds={{ normal: 69, rare: 25, super_rare: 5, secret: 1 }} />);
    expect(boxText(html, 'normal')).toContain('69%');
    expect(boxText(html, 'rare')).toContain('25%');
    expect(boxText(html, 'super_rare')).toContain('5%');
    expect(boxText(html, 'secret')).toContain('1%');
    expect(html).toContain('出る確率');
    expect(html).toContain('同じポリアバターは出ません。毎回新しいポリアバター！');
  });

  it('follows the status when the odds change, and dims a rarity at 0%', () => {
    const html = renderToStaticMarkup(<GachaOdds odds={{ normal: 0, rare: 80.6, super_rare: 16.1, secret: 3.2 }} />);
    expect(boxText(html, 'rare')).toContain('80.6%');
    expect(html).toMatch(/data-rarity="normal" data-empty=""[^>]*opacity:0.4/);
    expect(html).not.toMatch(/data-rarity="rare" data-empty/);
  });

  it('never shows Special, which only comes from ranks, not the gacha', () => {
    const html = renderToStaticMarkup(<GachaOdds odds={{ normal: 69, rare: 25, super_rare: 5, secret: 1, special: 0 }} />);
    expect(html).not.toContain('data-rarity="special"');
    expect(html.match(/data-rarity="/g)).toHaveLength(4);
  });
});

describe('PullButton', () => {
  it('is disabled with a note when there are no tickets', () => {
    const html = renderToStaticMarkup(<PullButton tickets={0} pulling={false} onPull={() => {}} />);
    expect(html).toMatch(/<button[^>]*disabled/);
    expect(html).toContain('ガチャ券がありません');
  });

  it('is disabled while a pull is running', () => {
    const html = renderToStaticMarkup(<PullButton tickets={2} pulling onPull={() => {}} />);
    expect(html).toMatch(/<button[^>]*disabled/);
  });

  it('can be tapped when tickets are waiting', () => {
    const html = renderToStaticMarkup(<PullButton tickets={2} pulling={false} onPull={() => {}} />);
    expect(html).not.toMatch(/<button[^>]*disabled/);
    expect(html).toContain('ガチャを回す');
  });
});

describe('GachaScreen', () => {
  const status = {
    tickets: 2, owned: 4, total: 50, reviews_to_next_ticket: 30, reviews_per_ticket: 100,
    odds: { normal: 69, rare: 25, super_rare: 5, secret: 1 },
  };

  it('shows tickets, the collection link and progress to the next ticket', () => {
    for (const wide of [false, true]) {
      const html = renderToStaticMarkup(<GachaScreen status={status} pulling={false} wide={wide} />);
      expect(html).toMatch(/<button[^>]*class="collection-pill"[^>]*data-no-press=""[^>]*aria-label="ポリアバター図鑑 4 \/ 50"/);
      expect(html).toContain('ポリアバター図鑑</span>');
      expect(html).toContain('>4/50</span>');
      expect(html).toContain('× 2');
      expect(html).toMatch(/次のガチャ券まで あと .*30.*回/);
      expect(html).toContain('カードを100回復習するごとに 1枚<span style="white-space:nowrap">（1日1枚まで）</span>');
      expect(html).toContain('aria-valuenow="70"');
      expect(html).not.toContain('今日のガチャ券はゲット！');
    }
  });

  it("says the next ticket comes tomorrow once today's ticket is earned, with a full bar", () => {
    for (const wide of [false, true]) {
      const capped = { ...status, next_ticket_tomorrow: true };
      const html = renderToStaticMarkup(<GachaScreen status={capped} pulling={false} wide={wide} />);
      expect(html).toContain('今日のガチャ券はゲット！ 次の券は明日もらえます');
      expect(html).not.toContain('次のガチャ券まで');
      expect(html).toContain('aria-valuenow="100"');
      expect(html).toContain('width:100%');
      expect(html).toContain('カードを100回復習するごとに 1枚<span style="white-space:nowrap">（1日1枚まで）</span>');
    }
  });

  it('shows progress to the next spelling ticket, with no daily cap', () => {
    const spelled = { ...status, spelling_points: 120, spelling_to_next_ticket: 30, spelling_points_per_ticket: 150 };
    for (const next_ticket_tomorrow of [false, true]) {
      const html = renderToStaticMarkup(<GachaScreen status={{ ...spelled, next_ticket_tomorrow }} pulling={false} />);
      expect(html).toMatch(/スペルのガチャ券まで あと .*30.* EXP/);
      expect(html).toContain('スペルボーナス 150 EXPごとに 1枚');
      expect(html).toContain('aria-valuemax="150" aria-valuenow="120"');
      expect(html).toContain('width:80%');
    }
  });
});

describe('Halloween 2026 event', () => {
  // Far-future end so the test never expires; the end date shown comes from ends_at.
  const event = { series: 'Halloween 2026', ends_at: '2099-11-08T14:59:59+00:00', active: true, share: 50, owned: 1, total: 6 };
  const base = {
    tickets: 2, owned: 4, total: 61, reviews_per_ticket: 100, reviews_to_next_ticket: 40,
    spelling_points_per_ticket: 150, spelling_to_next_ticket: 100,
    odds: { normal: 69.3, rare: 25.1, super_rare: 5, secret: 0.5 },
  };
  const screen = (status, wide = false) => renderToStaticMarkup(<GachaScreen status={status} onPull={() => {}} onOpenCollection={() => {}} wide={wide} />);

  it('shows the 期間限定 sign with the last day and the Halloween share while the event is on', () => {
    for (const wide of [false, true]) {
      const html = screen({ ...base, event }, wide);
      expect(html).toContain('data-event-sign');
      expect(html).toContain('期間限定');
      expect(html).toContain('ハロウィンのポリアバターが11月8日までガチャに登場中！');
      expect(html).toMatch(/data-event-odds[^]*ハロウィン 2026[^]*50%/);
    }
  });

  it('shows no sign and no share once the event is over, or before the SQL is run', () => {
    for (const status of [{ ...base, event: { ...event, active: false, share: 0 } }, { ...base, event: { ...event, ends_at: '2020-01-01T00:00:00Z' } }, base]) {
      const html = screen(status);
      expect(html).not.toContain('data-event-sign');
      expect(html).not.toContain('data-event-odds');
    }
  });

  it('hides the share box when the student already has the whole set (share 0)', () => {
    const html = screen({ ...base, event: { ...event, share: 0, owned: 6 } });
    expect(html).toContain('data-event-sign');
    expect(html).not.toContain('data-event-odds');
  });

  it('has the English text too', () => {
    setLang('en');
    const html = screen({ ...base, event });
    setLang('ja');
    expect(html).toContain('Limited time');
    expect(html).toContain('Halloween Polyavatars are in the gacha until Nov 8!');
  });
});

describe('Christmas 2026 event (whichever event is running)', () => {
  const event = { series: 'Christmas 2026', starts_at: '2026-12-02T00:00:00Z', ends_at: '2099-12-30T14:59:59+00:00', active: true, share: 50, owned: 0, total: 6 };
  const base = {
    tickets: 2, owned: 4, total: 61, reviews_per_ticket: 100, reviews_to_next_ticket: 40,
    spelling_points_per_ticket: 150, spelling_to_next_ticket: 100,
    odds: { normal: 69.3, rare: 25.1, super_rare: 5, secret: 0.5 },
  };
  const screen = (status, wide = false) => renderToStaticMarkup(<GachaScreen status={status} onPull={() => {}} onOpenCollection={() => {}} wide={wide} />);

  it('shows the Christmas sign (tree, 12月30日) and the Christmas share, never Halloween', () => {
    for (const wide of [false, true]) {
      const html = screen({ ...base, event }, wide);
      expect(html).toMatch(/data-event-sign[^]*data-icon="tree"[^]*クリスマスのポリアバターが12月30日までガチャに登場中！/);
      expect(html).toMatch(/data-event-odds[^]*data-icon="tree"[^]*クリスマス 2026[^]*クリスマスのポリアバターが出る確率[^]*50%/);
      expect(html).not.toContain('ハロウィン');
      expect(html).not.toContain('data-icon="pumpkin"');
    }
  });

  it('snows only while the Christmas event runs', () => {
    expect(screen({ ...base, event })).toContain('data-snow');
    expect(screen({ ...base, event: { ...event, ends_at: '2020-01-01T00:00:00Z' } })).not.toContain('data-snow');
    expect(screen({ ...base, event: { ...event, series: 'Halloween 2026' } })).not.toContain('data-snow');
    expect(screen(base)).not.toContain('data-snow');
  });

  it('no sign and no share box when no event is running (event null)', () => {
    const html = screen({ ...base, event: null });
    expect(html).not.toContain('data-event-sign');
    expect(html).not.toContain('data-event-odds');
  });

  it('no sign for an event the app does not know', () => {
    const html = screen({ ...base, event: { ...event, series: 'Some Future Event' } });
    expect(html).not.toContain('data-event-sign');
    expect(html).not.toContain('data-event-odds');
  });

  it('has the English text too', () => {
    setLang('en');
    const html = screen({ ...base, event });
    setLang('ja');
    expect(html).toContain('Christmas Polyavatars are in the gacha until Dec 30!');
    expect(html).toContain('Chance of a Christmas Polyavatar');
  });
});

describe('ChristmasTreeIcon', () => {
  it('is always drawn in Midnight colors (green tiers, gold star) and never squashed', () => {
    const html = renderToStaticMarkup(<ChristmasTreeIcon size={32} />);
    expect(html).toContain(`--right:${themes.midnight.colors.right}`);
    expect(html).toContain(`--gold:${themes.midnight.colors.gold}`);
    expect(html).toContain('flex-shrink:0');
    expect(html).toContain('width="32"');
    expect(treeColor).toContain(themes.midnight.colors.right);
    expect(treeColor).not.toContain('var(');
  });

  it('EventIcon picks the tree for Christmas and the pumpkin for Halloween', () => {
    expect(renderToStaticMarkup(<EventIcon series="Christmas 2026" />)).toContain('data-icon="tree"');
    expect(renderToStaticMarkup(<EventIcon series="Halloween 2026" />)).toContain('data-icon="pumpkin"');
  });
});

describe('PumpkinIcon', () => {
  it('is always drawn in Midnight colors, never squashed, and both pumpkins are the same size', () => {
    const html = renderToStaticMarkup(<PumpkinIcon size={32} />);
    expect(html).toContain(`--gold:${themes.midnight.colors.gold}`);
    expect(html).toContain(`--danger:${themes.midnight.colors.danger}`);
    expect(html).toContain('flex-shrink:0');
    expect(pumpkinColor).toContain(themes.midnight.colors.gold);
    expect(pumpkinColor).not.toContain('var(');
  });
});

describe('GachaMachine', () => {
  it('is always drawn in Midnight colors, whatever the theme', () => {
    const html = renderToStaticMarkup(<GachaMachine />);
    expect(html).toMatch(new RegExp(`<svg[^>]*style="[^"]*--accent:${themes.midnight.colors.accent};`));
    expect(html).toContain(`--gold:${themes.midnight.colors.gold}`);
  });
});

describe('KeepBracket', () => {
  it('keeps the final bracket on one line in both languages', () => {
    expect(renderToStaticMarkup(<KeepBracket text="1 ticket every 100 reviews (1 a day max)" />))
      .toBe('1 ticket every 100 reviews <span style="white-space:nowrap">(1 a day max)</span>');
    expect(renderToStaticMarkup(<KeepBracket text="ガチャ券をもらう" />)).toBe('ガチャ券をもらう');
  });
});
