// Invites (Schools Phase 2, supabase/polyvo-schools-phase2-invites.sql): what the teacher's 招待
// list shows for each invite, and the paste's 「今日の招待：あと N 件」 line. Pure functions.
import { jstDateTime } from './schedule';
import { t } from '../i18n';

export const INVITE_STATES = ['pending', 'expired', 'declined', 'accepted'];

// The state of one class_invites() row. The database already says 'expired', but a row loaded
// earlier can pass its end date while the page is open, so expires_at is checked again.
// Unknown states → null.
export function inviteState(row, now = Date.now()) {
  const status = row?.status;
  if (status === 'pending' && row.expires_at && Date.parse(row.expires_at) < now) return 'expired';
  return INVITE_STATES.includes(status) ? status : null;
}

// The end date as "12/31" (Japan time), '' if missing.
export function expiryDate(at) {
  const p = jstDateTime(at);
  return p ? `${p.month}/${p.day}` : '';
}

// The status chip: { state, label, tone }. tone: 'gold' for an invite still waiting, 'muted'
// otherwise (never danger: nothing here is the teacher's mistake).
export function inviteChip(row, now = Date.now()) {
  const state = inviteState(row, now);
  if (!state) return null;
  return {
    state,
    label: t(`invites.status.${state}`, { date: expiryDate(row.expires_at) }),
    tone: state === 'pending' ? 'gold' : 'muted',
  };
}

// What the teacher can do with an invite in this state.
const ACTIONS = { pending: ['cancel', 'edit'], expired: ['resend', 'cancel'], declined: ['resend', 'cancel'], accepted: [] };
export const inviteActions = (state) => ACTIONS[state] ?? [];

// The list order: invites still open (pending, expired, declined) first, joined ones last; inside
// each group by 出席番号 (none last), then name.
export function sortInvites(rows, now = Date.now()) {
  const rank = (r) => (inviteState(r, now) === 'accepted' ? 1 : 0);
  return [...(rows || [])].sort((a, b) =>
    rank(a) - rank(b)
    || (a.student_number ?? 1000) - (b.student_number ?? 1000)
    || String(a.real_name ?? '').localeCompare(String(b.real_name ?? ''), 'ja'));
}

// 「今日の招待：あと N 件」 from class_invite_quota(); '' while it isn't known.
export function quotaText(quota) {
  if (!quota || typeof quota.left !== 'number') return '';
  return t('invites.quotaLeft', { n: quota.left, count: quota.left });
}

// How many rows of a paste preview would be sent as new invites (status 'invited').
export const newInviteCount = (rows) => (rows || []).filter((r) => r.status === 'invited').length;

// True when saving this preview would go over today's limit (the database would refuse the whole
// paste with invite_limit). False while the quota isn't known: the database still decides.
export function inviteOverLimit(rows, quota) {
  if (!quota || typeof quota.left !== 'number') return false;
  return newInviteCount(rows) > quota.left;
}
