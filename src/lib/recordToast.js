// The personal-best toast after a review (自己ベスト更新！): which kinds may still show.
// A 1日 toast shows at most once per Japan day and a 1週間 toast at most once per Monday–Sunday
// week, even if the record keeps rising. Remembered on the device, per account (shared iPads):
// localStorage polycards.bestToast.<userId> = { day: 'YYYY-MM-DD', week: '<Monday YYYY-MM-DD>' }.
import { weekKey } from './studyStats';

const keyFor = (userId) => `polycards.bestToast.${userId}`;

function load(storage, userId) {
  try {
    const value = JSON.parse(storage.getItem(keyFor(userId)) || "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}

// kinds: newRecords() ('day' / 'week'). Returns the kinds not shown yet this day / week and
// remembers them. today: jstDateKey(Date.now()).
export function takeRecordToasts(storage, userId, kinds, today) {
  if (!userId || !kinds?.length) return [];
  const shown = load(storage, userId);
  const period = { day: today, week: weekKey(today) };
  const fresh = kinds.filter((kind) => shown[kind] !== period[kind]);
  if (fresh.length) {
    const next = { ...shown };
    for (const kind of fresh) next[kind] = period[kind];
    try { storage.setItem(keyFor(userId), JSON.stringify(next)); } catch { /* private mode: show anyway */ }
  }
  return fresh;
}

// The i18n key of the one toast: both records = the combined text.
export function recordToastKey(kinds) {
  if (kinds.includes("day") && kinds.includes("week")) return "bestToast.both";
  return kinds.includes("week") ? "bestToast.week" : "bestToast.day";
}
