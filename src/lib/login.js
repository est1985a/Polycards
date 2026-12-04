// Username/password sign-in for test accounts (made by tools/create-test-users.mjs).
// A username becomes an email on a fake domain: "aiden" -> aiden@polycards.test

import { t } from '../i18n';

export const TEST_EMAIL_DOMAIN = 'polycards.test';

// Sign-in messages (login.* in src/i18n): the sign-in box follows the landing page's language.
// An error shown in the sign-in box: { key } for our own messages ('failed' | 'sessionExpired'),
// or { text } for a message Supabase sent (a failed Google sign-in start).
export const LOGIN_FAILED = { key: 'failed' };
export const SESSION_EXPIRED = { key: 'sessionExpired' };
export function authErrorText(error) {
  if (!error) return null;
  return error.key ? t(`login.${error.key}`) : error.text ?? null;
}

// Google sign-in that came back with an error (Supabase sends the student back to the site with
// error / error_code / error_description in the address). The sign-in box shows one of these
// as a notice above the Google button.
//  expired: "OAuth state not found or expired" / "OAuth state has expired": the sign-in page was left
//    open too long (over about 15 minutes), or the student went back to Google's account page after
//    signing in and chose the account again (seen in the logs on 2026-11-04 / 05).
//  cancelled: the student pressed キャンセル on Google's page.
export const OAUTH_NOTICE_KINDS = ['expired', 'cancelled', 'other'];
export function oauthNotice(kind) {
  if (!OAUTH_NOTICE_KINDS.includes(kind)) return null;
  return { title: t(`login.oauth.${kind}.title`), body: t(`login.oauth.${kind}.body`) };
}

const OAUTH_ERROR_KEYS = ['error', 'error_code', 'error_description'];
const STATE_ERROR_CODES = ['bad_oauth_state', 'bad_oauth_callback', 'flow_state_expired', 'flow_state_not_found'];

// Both the query (?error=…) and the hash (#error=…), because Supabase may use either.
function urlParams(href) {
  const url = new URL(href);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
  return { url, query: url.searchParams, hash };
}

// Which notice a sign-in error in the address needs: 'expired' | 'cancelled' | 'other', or null
// when the address has no sign-in error.
export function oauthErrorFromUrl(href) {
  let parts;
  try { parts = urlParams(href); } catch { return null; }
  const get = (key) => parts.query.get(key) ?? parts.hash.get(key);
  const error = get('error');
  const code = get('error_code');
  const description = get('error_description');
  if (!error && !code && !description) return null;
  if (STATE_ERROR_CODES.includes(code) || /oauth state|flow state/i.test(description ?? '')) return 'expired';
  if (error === 'access_denied') return 'cancelled';
  return 'other';
}

// The same address without the sign-in error, so a reload doesn't show the notice again.
// Everything else (path, other parameters) is kept.
export function cleanOAuthErrorUrl(href) {
  const { url, query, hash } = urlParams(href);
  for (const key of OAUTH_ERROR_KEYS) { query.delete(key); hash.delete(key); }
  const rest = hash.toString();
  url.hash = rest ? `#${rest}` : '';
  return url.pathname + url.search + url.hash;
}

// Trimmed and lowercased; the test domain is added unless it is already a full email.
export function testLoginEmail(username) {
  const name = String(username ?? '').trim().toLowerCase();
  return name.includes('@') ? name : `${name}@${TEST_EMAIL_DOMAIN}`;
}

// Name shown in the account menu: the username of a test account, otherwise the Google name,
// otherwise the email.
export function accountName(user) {
  const m = user?.user_metadata || {};
  return m.username || m.full_name || m.name || user?.email || "?";
}
