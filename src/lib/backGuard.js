// Android app only: keeps the phone's back button from going back to Google's sign-in pages.
//
// Google sign-in leaves Google's own pages (account chooser …) in the app window's history, and
// Polyvo adds none of its own, so right after signing in, back went to Google's page. A page can't
// delete those entries or close the app, so instead, right after a Google sign-in, the current
// entry is marked 'base' and a 'top' entry is added on top of it; when back reaches 'base',
// 'top' is added again, so back stays on Polyvo. (To leave the app in that session: home / app
// switcher.) Both entries keep their mark in history.state, so a reload keeps the guard; a page
// reached by a link (/privacy …) has no mark and no guard. Never throws.

const MARK = 'polyvoBackGuard';
let pending = false;

// Did this load come back from Google sign-in (the token, or a sign-in error, in the address)?
export function cameFromSignIn(href) {
  let url;
  try { url = new URL(href); } catch { return false; }
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
  const has = (key) => url.searchParams.has(key) || hash.has(key);
  return has('access_token') || has('error_description') || has('error_code');
}

// main.jsx, before Supabase reads (and removes) the token: remember that the guard is needed.
export function noteSignInReturn({ androidApp, href }) {
  if (androidApp && cameFromSignIn(href)) pending = true;
  return pending;
}

// What arm should do with the current entry: 'install' (just came back from Google), 'listen'
// (a marked entry, e.g. after a reload) or 'none'.
export function guardAction(state, isPending) {
  const mark = state && typeof state === 'object' ? state[MARK] : null;
  if (mark === 'top' || mark === 'base') return mark === 'base' ? 'restore' : 'listen';
  return isPending ? 'install' : 'none';
}

function pushTop(hist, href) {
  hist.pushState({ ...(hist.state || {}), [MARK]: 'top' }, '', href);
}

// App, once getSession() has answered (Supabase has taken the token out of the address).
export function armBackGuard(win = typeof window === 'undefined' ? null : window) {
  const hist = win?.history;
  if (!hist) return false;
  try {
    const action = guardAction(hist.state, pending);
    pending = false;
    if (action === 'none') return false;
    if (action === 'install') {
      hist.replaceState({ ...(hist.state || {}), [MARK]: 'base' }, '');
      pushTop(hist, win.location.href);
    } else if (action === 'restore') {
      pushTop(hist, win.location.href);
    }
    if (!win.__polyvoBackGuard) {
      win.__polyvoBackGuard = true;
      win.addEventListener('popstate', (event) => {
        if (event.state?.[MARK] === 'base') pushTop(hist, win.location.href);
      });
    }
    return true;
  } catch {
    return false;
  }
}

// For tests only.
export function resetBackGuardForTests() { pending = false; }
