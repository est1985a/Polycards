// Gacha helpers for the screens (pure functions, no database calls).
import { colors, metalColors, mix } from '../styles/theme';
import { themes } from '../themes';
import { t } from '../i18n';
import { jstDateKey } from './schedule';

// Rarities in display order. color: the theme color used for that rarity; labelKey: its name (i18n).
// 'special' = the Special Polyavatars given at Rank 80, 90 … 120 (never from the gacha).
export const RARITY_ORDER = ['normal', 'rare', 'super_rare', 'secret', 'special'];
export const RARITIES = {
  normal: { stars: '★', labelKey: 'rarity.normal', color: colors.muted },
  rare: { stars: '★★', labelKey: 'rarity.rare', color: colors.accent },
  super_rare: { stars: '★★★', labelKey: 'rarity.superRare', color: colors.gold },
  secret: { stars: '', labelKey: 'rarity.secret', color: colors.danger },
  special: { stars: '◆', labelKey: 'rarity.special', color: colors.gold },
};

// Special Polyavatars: the tier of each unlock rank (and slug special-<tier>), in order.
export const SPECIAL_TIERS = [
  { tier: 'bronze', rank: 80 },
  { tier: 'silver', rank: 90 },
  { tier: 'gold', rank: 100 },
  { tier: 'platinum', rank: 110 },
  { tier: 'diamond', rank: 120 },
];

// The tier of a Special Polyavatar (from its slug, else its unlock rank), or null.
export function specialTier(avatar) {
  if (!avatar || avatar.rarity !== 'special') return null;
  const fromSlug = typeof avatar.slug === 'string' && avatar.slug.startsWith('special-') ? avatar.slug.slice(8) : null;
  if (fromSlug && metalColors[fromSlug]) return fromSlug;
  const byRank = SPECIAL_TIERS.find((s) => s.rank === Number(avatar.unlock_rank));
  return byRank ? byRank.tier : SPECIAL_TIERS[0].tier;
}

// The metal color of a Special Polyavatar (null for every other avatar).
export function specialColor(avatar) {
  const tier = specialTier(avatar);
  return tier ? metalColors[tier] : null;
}

export function rarityInfo(rarity) {
  const info = RARITIES[rarity] || RARITIES.normal;
  return { ...info, label: t(info.labelKey) };
}

// Glow around a picture or panel of this rarity (Secret glows stronger).
export function rarityGlow(rarity) {
  const c = rarityInfo(rarity).color;
  return rarity === 'secret' ? `0 0 32px 6px ${c}` : `0 0 18px ${c}`;
}

// Twinkling stars around an owned avatar picture, per rarity (Normal gets none).
// Each sparkle: [x %, y % of the picture box (star centre, may be slightly outside 0–100),
// size as a fraction of the picture size, animation delay in seconds].
export const SPARKLES = {
  normal: [],
  rare: [[8, 14, 0.16, 0], [90, 30, 0.12, 0.6], [78, 88, 0.13, 1.2]],
  super_rare: [[6, 10, 0.22, 0], [92, 16, 0.16, 0.5], [96, 64, 0.2, 1.0], [4, 70, 0.14, 1.4], [60, -4, 0.12, 0.8]],
  secret: [[4, 8, 0.22, 0], [94, 10, 0.18, 0.4], [98, 58, 0.22, 0.8], [2, 62, 0.16, 1.2], [54, -6, 0.14, 0.3], [70, 98, 0.14, 1.0]],
  // Specials get no app sparkles: their art has its own (Gold, Diamond), so stars on top would clash.
  // AvatarPicture gives them a soft glow in their metal color instead.
  special: [],
};

export function sparkleLayout(rarity) {
  return SPARKLES[rarity] || [];
}

// Progress to the next ticket: { toNext, per, fraction } (fraction 0 to 1 for the bar).
export function ticketProgress(status) {
  const per = status?.reviews_per_ticket || 100;
  const toNext = status?.reviews_to_next_ticket ?? per;
  return { toNext, per, fraction: Math.min(1, Math.max(0, (per - toNext) / per)) };
}

// Progress to the next spelling ticket (1 per spelling_points_per_ticket bonus points, no daily cap).
export function spellingProgress(status) {
  const per = status?.spelling_points_per_ticket || 150;
  const toNext = status?.spelling_to_next_ticket ?? per;
  return { toNext, per, fraction: Math.min(1, Math.max(0, (per - toNext) / per)) };
}

// Limited-time event sets: avatars.series → its i18n key (heading and event texts), the small
// event mark shown in the large viewer and its icon (EventIcon in GachaIcons.jsx). The database
// decides when an event is on (gacha_status().event = the event running now, or null). An event
// set can be pulled only during its own event; afterwards students keep and see what they own.
export const EVENT_SERIES = {
  'Halloween 2026': { key: 'halloween2026', mark: '2026', icon: 'pumpkin' },
  // snow: the gacha screen shows falling snow (SnowOverlay.jsx) while this event runs.
  'Christmas 2026': { key: 'christmas2026', mark: '2026', icon: 'tree', snow: true },
};

// The Halloween orange: Midnight's gold mixed with its danger (there is no orange theme role), the
// same in every theme. Used for the pumpkin and the borders of the event sign, odds box and mark.
export const pumpkinColor = mix(themes.midnight.colors.gold, themes.midnight.colors.danger, 72);

// The Christmas green: Midnight's right (green) with a little of its accent, the same in every theme.
// Used for the tree and the borders of the Christmas sign, odds box and mark.
export const treeColor = mix(themes.midnight.colors.right, themes.midnight.colors.accent, 75);

// The event info of an avatar (or a series name), or null for ordinary series.
export function eventSeries(avatarOrSeries) {
  const series = typeof avatarOrSeries === 'string' ? avatarOrSeries : avatarOrSeries?.series;
  return (series && EVENT_SERIES[series]) || null;
}

// The border color of an event's sign, odds box and mark.
export function eventColor(avatarOrSeries) {
  return eventSeries(avatarOrSeries)?.icon === 'tree' ? treeColor : pumpkinColor;
}

// The heading of a collection section: Special and event sets have translated names.
export function seriesTitle(series) {
  if (series === 'Special') return t('collection.specialSeries');
  const ev = eventSeries(series);
  return ev ? t(`collection.series.${ev.key}`) : series;
}

// True while the gacha event is on: the database says so and its end time hasn't passed
// (so the sign also goes away on a screen left open past the end). now: ms.
export function eventActive(status, now = Date.now()) {
  const ev = status?.event;
  if (!ev || ev.active !== true) return false;
  const end = Date.parse(ev.ends_at);
  return Number.isNaN(end) || now <= end;
}

// The series of the event running now, or null.
export function runningEventSeries(status, now = Date.now()) {
  return eventActive(status, now) ? status.event.series ?? null : null;
}

// The event shown on the gacha screen (sign and odds box): its EVENT_SERIES info, or null when no
// event is running or the app doesn't know this event (no texts for it).
export function runningEventInfo(status, now = Date.now()) {
  return eventSeries(runningEventSeries(status, now) ?? '');
}

// True when the gacha screen should show snow: the running event has snow: true in EVENT_SERIES.
// Built on eventActive(), so it stops by itself when the event ends (the database sends no event,
// or ends_at has passed on a screen left open). The one place a future event turns snow on.
export function eventSnow(status, now = Date.now()) {
  return runningEventInfo(status, now)?.snow === true;
}

// True for an event series whose event isn't running (ended, or not started yet). Only once the
// gacha status has loaded (status null = unknown = not ended), so nothing hides while loading.
export function eventEnded(series, status, now = Date.now()) {
  if (!eventSeries(series) || status == null) return false;
  return runningEventSeries(status, now) !== series;
}

// The collection rows to use: unowned rows of an event that isn't running are left out (they can't
// be pulled any more, so they never count). The database already leaves them out; this also covers
// the old gacha_collection (before polycards-christmas-2026.sql). Owned rows always stay.
export function visibleCollection(rows, status, now = Date.now()) {
  if (!rows) return rows;
  return rows.filter((r) => r.owned || !eventEnded(r.series, status, now));
}

// The last day of the event in Japan time, as { month (1–12), day }, or null.
export function eventEndDate(status) {
  const end = status?.event?.ends_at ? Date.parse(status.event.ends_at) : NaN;
  if (Number.isNaN(end)) return null;
  const [, month, day] = jstDateKey(end).split('-').map(Number);
  return { month, day };
}

// The event set's share in the odds (percent), 0 when there is no boost.
export function eventShare(status) {
  const n = Number(status?.event?.share ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// Series order in the collection: ordinary series first, then event sets, Special last.
function seriesRank(series) {
  if (series === 'Special') return 2;
  return eventSeries(series) ? 1 : 0;
}

// A Secret the student doesn't have yet. These never count toward a total, so students can't
// work out how many Secrets exist.
function missingSecret(row) {
  return row.rarity === 'secret' && !row.owned;
}

// The collection rows to show: owned and non-Secret rows as they are, and every missing Secret
// of a series replaced by ONE locked row (id null, so it can't be worn), placed last. Works with
// the old gacha_collection (one row per missing Secret) and the new one (already one placeholder).
export function collectionRows(rows) {
  const out = [];
  const lockedSeries = [];
  for (const row of rows || []) {
    if (!missingSecret(row)) out.push(row);
    else if (!lockedSeries.includes(row.series)) lockedSeries.push(row.series);
  }
  for (const series of lockedSeries) {
    out.push({
      id: null, slug: null, rarity: 'secret', series, sort_order: null, owned: false, obtained_at: null,
      equipped: false, name_ja: null, name_en: null, image_url: null, unlock_rank: null,
    });
  }
  return out;
}

// owned / total for the whole collection: total leaves out missing Secrets
// (= active non-Secret avatars + the Secrets this student owns).
export function collectionTotals(rows) {
  const counted = (rows || []).filter((r) => !missingSecret(r));
  return { owned: counted.filter((r) => r.owned).length, total: counted.length };
}

// Collection rows → [{ series, owned, total, groups: [{ rarity, avatars }] }], keeping the database
// order inside each part. Rarities go ★ → Secret in every series (event sets too).
// Missing Secrets become one ??? per series (collectionRows) and don't count in the series total.
// status (gacha_status, optional): an event that isn't running keeps only the owned rows and its
// section gets ended: true (shown with 期間終了 and only the owned count); with none owned, no section.
export function groupCollection(rows, status = null, now = Date.now()) {
  const series = [];
  for (const row of collectionRows(visibleCollection(rows, status, now))) {
    let s = series.find((x) => x.series === row.series);
    if (!s) series.push((s = { series: row.series, owned: 0, total: 0, ended: eventEnded(row.series, status, now), groups: [] }));
    if (!missingSecret(row)) s.total += 1;
    if (row.owned) s.owned += 1;
    let g = s.groups.find((x) => x.rarity === row.rarity);
    if (!g) s.groups.push((g = { rarity: row.rarity, avatars: [] }));
    g.avatars.push(row);
  }
  for (const s of series) {
    s.groups.sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity));
  }
  return series
    .map((s, i) => ({ s, i }))
    // (ended event sets after the running one)
    .sort((a, b) => seriesRank(a.s.series) - seriesRank(b.s.series) || Number(a.s.ended) - Number(b.s.ended) || a.i - b.i)
    .map(({ s }) => s);
}

// Owned / total per rarity. The Secret total is null (shown as "?") so students can't count them.
// Specials are listed only when the collection has them (before the SQL is run it has none).
export function rarityCounts(rows) {
  const hasSpecial = (rows || []).some((r) => r.rarity === 'special');
  return RARITY_ORDER.filter((rarity) => rarity !== 'special' || hasSpecial).map((rarity) => {
    const all = (rows || []).filter((r) => r.rarity === rarity);
    return {
      rarity,
      owned: all.filter((r) => r.owned).length,
      total: rarity === 'secret' ? null : all.length,
    };
  });
}

// How a collection tile looks: 'owned', 'silhouette' (not owned yet), 'special' (a Special not
// reached yet: silhouette + the rank that gives it) or 'secret' (locked ???).
export function tileState(row) {
  if (row.owned) return 'owned';
  if (row.rarity === 'special') return 'special';
  return row.rarity === 'secret' ? 'secret' : 'silhouette';
}

// Wraps an async function so a second call while the first is still running is ignored
// (a double tap on ガチャを回す only pulls once). Returns the running call's promise.
export function singleFlight(fn) {
  let running = null;
  return (...args) => {
    if (running) return running;
    running = Promise.resolve()
      .then(() => fn(...args))
      .finally(() => { running = null; });
    return running;
  };
}

// The Japan date a Polyavatar was obtained (obtained_at from gacha_collection, stored in UTC),
// as { year, month (1–12), day }, for 入手日. null when missing or not a real time.
export function obtainedDate(obtainedAt) {
  const time = obtainedAt ? Date.parse(obtainedAt) : NaN;
  if (Number.isNaN(time)) return null;
  const [year, month, day] = jstDateKey(time).split('-').map(Number);
  return { year, month, day };
}
