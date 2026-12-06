// The landing page (src/components/landing/): what a signed-out visitor sees. Pure helpers.

// The footer's pages: the privacy policy and terms (/privacy, /terms: LegalPage), contact (an email)
// and account deletion (/delete-account). A null value hides its link: the footer leaves it out, the
// sign-in box leaves out the terms sentence (it needs both pages) and the beta box uses the text
// without お問い合わせ. Tests pass their own objects.
export const LANDING_LINKS = {
  privacy: '/privacy', terms: '/terms', contact: 'mailto:polyvocards@gmail.com', deleteAccount: '/delete-account',
};

// The public legal pages (vercel.json rewrites them to the app; shown signed in or out):
// '/privacy' → 'privacy', '/terms' → 'terms' (a trailing slash is fine), anything else → null.
export function legalPageFor(pathname) {
  const m = /^\/(privacy|terms)\/?$/.exec(pathname ?? '');
  return m ? m[1] : null;
}

// Which screen App shows:
//  'wait'    getSession() hasn't answered yet (or the 5 s fallback hasn't passed): only the page
//            background, so a signed-in student never sees the landing page flash by.
//  'app'     signed in (always, even if the session arrives after the fallback).
//  'login'   signed out with a live quiz code waiting (a /live/CODE link from the teacher's QR code):
//            only the sign-in box, never the whole landing page in the middle of a lesson.
//  'landing' signed out.
export function authScreen({ authChecked, session, liveCode = null }) {
  if (session) return 'app';
  if (!authChecked) return 'wait';
  return liveCode ? 'login' : 'landing';
}

// How long App waits for getSession() / onAuthStateChange before showing the landing page anyway.
export const AUTH_WAIT_MS = 5000;

// Footer links that exist, in order: [{ key, href }].
export function footerLinks(links = LANDING_LINKS) {
  return ['privacy', 'terms', 'contact', 'deleteAccount'].filter((key) => links[key]).map((key) => ({ key, href: links[key] }));
}

// The "by signing in you agree to …" sentence needs both pages.
export function showTerms(links = LANDING_LINKS) {
  return !!(links.terms && links.privacy);
}

// The beta box's text: with "tell us through the contact page" only when that page exists.
export function betaTextKey(links = LANDING_LINKS) {
  return links.contact ? 'landing.beta.body' : 'landing.beta.bodyNoContact';
}

// The lazy landing page failed to load (an old tab after a new deploy, a flaky connection): reload
// the page once, then show a message with a reload button. The flag lives in sessionStorage so it
// can't loop; it is cleared once the landing page has loaded.
export const LANDING_RELOAD_KEY = 'polycards.landingReload';
export function chunkErrorAction(storage) {
  try {
    if (storage?.getItem(LANDING_RELOAD_KEY)) return 'message';
    storage?.setItem(LANDING_RELOAD_KEY, '1');
    return 'reload';
  } catch {
    return 'message'; // storage blocked: never risk a reload loop
  }
}
export function clearChunkReload(storage) {
  try { storage?.removeItem(LANDING_RELOAD_KEY); } catch { /* storage blocked */ }
}

// This tab's sessionStorage, or null when site data is blocked.
export function sessionStore() {
  try { return window.sessionStorage; } catch { return null; }
}

// The legal pages' 戻る (LegalPage): 'back' (history.back()) when the visitor came from a Polyvo page
// in this tab (same-origin referrer and something to go back to), else 'home' (the link's own "/"):
// opened directly, from a QR code, from another site, or in a new tab (history length 1).
export function legalBackTarget(referrer, origin, historyLength) {
  if (!referrer || !(historyLength > 1)) return 'home';
  try {
    return new URL(referrer).origin === origin ? 'back' : 'home';
  } catch {
    return 'home';
  }
}

// A plain left click: no ⌘ / Ctrl / Shift / Alt (those open a new tab or window), not already handled.
export function isPlainClick(e) {
  return !!e && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.defaultPrevented;
}

// A table-of-contents link on the legal pages: scroll to the section and put its #id in the address
// with replaceState, so jumping between sections adds no history entries (戻る then leaves the page in
// one tap). scrollIntoView() without a behavior follows the page's smooth scroll / reduce motion
// rules. Focus moves to the section, like a normal anchor jump. false = no such section (the click is
// left to the browser).
export function jumpToSection(id, doc, hist) {
  const el = doc?.getElementById(id);
  if (!el) return false;
  el.scrollIntoView();
  try { hist?.replaceState(hist.state, '', `#${id}`); } catch { /* address not updated: fine */ }
  el.focus?.({ preventScroll: true });
  return true;
}

// Settings → プライバシーポリシー / 利用規約 opens /privacy?from=settings; the legal page's 戻る then
// links to /?open=settings, which App reads once (signed in) to open Settings again. Settings is
// in-app state with no address of its own, so without this a reload would land on My Deck.
export const OPEN_SETTINGS = 'settings';
export function legalHref(href, from) {
  return from ? `${href}?from=${encodeURIComponent(from)}` : href;
}
// Where the legal page's 戻る link points: '/?open=settings' when opened from Settings, else '/'.
export function legalReturnHref(search) {
  return new URLSearchParams(search ?? '').get('from') === OPEN_SETTINGS ? `/?open=${OPEN_SETTINGS}` : '/';
}
// App, once signed in: true when the address asks to open Settings (?open=settings on the front page).
export function wantsSettings(pathname, search) {
  return pathname === '/' && new URLSearchParams(search ?? '').get('open') === OPEN_SETTINGS;
}

// Scroll memory for the landing and legal pages (useScrollMemory.js). The app first waits for the
// sign-in check and loads the page lazily, so the browser's own restore on Back finds a page that is
// too short and gives up (back from /privacy landed at the top). The scroll position is kept in the
// page's own history entry (history.state) when leaving, and put back once the page has drawn.
export const SCROLL_STATE_KEY = 'polyvoScrollY';
// history.state with the scroll position added (other keys kept; a non-object state is replaced).
export function withScrollY(state, y) {
  const base = state && typeof state === 'object' && !Array.isArray(state) ? state : {};
  return { ...base, [SCROLL_STATE_KEY]: Math.max(0, Math.round(y || 0)) };
}
// The position to restore: only when the page was reached with Back / Forward, and only once.
export function scrollToRestore(state, navigationType) {
  if (navigationType !== 'back_forward') return null;
  const y = state && typeof state === 'object' ? state[SCROLL_STATE_KEY] : null;
  return Number.isFinite(y) && y > 0 ? y : null;
}
