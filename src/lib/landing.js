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
