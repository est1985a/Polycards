import { useEffect } from 'react';
import { withScrollY, scrollToRestore } from '../../lib/landing';

// Restores once per page load (a later remount, e.g. after signing out, never jumps).
let restoredThisLoad = false;
// How long to wait for the page to grow tall enough (lazy pictures, fonts) before scrolling anyway.
const RESTORE_WAIT_MS = 1500;

function navigationType() {
  try { return performance.getEntriesByType('navigation')[0]?.type ?? null; } catch { return null; }
}

// The landing page and the legal pages: remember the scroll position in this page's history entry
// when leaving (pagehide, or a tap on a link), and on Back put it back once the page is tall enough.
// The browser's own restore is turned off while the page shows (it would scroll the half-drawn page).
export default function useScrollMemory() {
  useEffect(() => {
    const hist = window.history;
    const save = () => {
      try { hist.replaceState(withScrollY(hist.state, window.scrollY), ''); } catch { /* not saved: fine */ }
    };
    const onClick = (e) => { if (e.target?.closest?.('a[href]')) save(); };
    window.addEventListener('pagehide', save);
    document.addEventListener('click', onClick, true);
    const before = 'scrollRestoration' in hist ? hist.scrollRestoration : null;
    if (before) hist.scrollRestoration = 'manual';

    let frame = 0;
    const target = restoredThisLoad ? null : scrollToRestore(hist.state, navigationType());
    restoredThisLoad = true;
    if (target != null) {
      const start = performance.now();
      const tryScroll = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        if (max >= target || performance.now() - start > RESTORE_WAIT_MS) {
          // instant: the landing page has scroll-behavior: smooth, which would animate the jump.
          window.scrollTo({ top: Math.min(target, Math.max(0, max)), behavior: 'instant' });
          return;
        }
        frame = requestAnimationFrame(tryScroll);
      };
      tryScroll();
    }
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pagehide', save);
      document.removeEventListener('click', onClick, true);
      if (before) hist.scrollRestoration = before;
    };
  }, []);
}
