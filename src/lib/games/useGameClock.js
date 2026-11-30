import { useCallback, useEffect, useRef, useState } from 'react';

// Elapsed time from a list of running periods (ms). Pure, for tests.
// periods: [{ from, to }] where to null = still running; now: the current time.
export function elapsedMs(periods, now) {
  return periods.reduce((sum, p) => sum + Math.max(0, (p.to ?? now) - p.from), 0);
}

const nowMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

// The game timer: starts when start() is called (after スタート), pauses while the page is hidden
// (another app, the iPad home screen), stops with stop(). elapsed: ms, refreshed every 100 ms
// while running. read(): the exact time now.
export function useGameClock() {
  const periods = useRef([]);
  const running = useRef(false);
  const [elapsed, setElapsed] = useState(0);

  const read = useCallback(() => elapsedMs(periods.current, nowMs()), []);
  const pause = useCallback(() => {
    const last = periods.current[periods.current.length - 1];
    if (last && last.to == null) last.to = nowMs();
  }, []);
  const resume = useCallback(() => {
    if (running.current) periods.current.push({ from: nowMs(), to: null });
  }, []);
  const start = useCallback(() => {
    periods.current = [{ from: nowMs(), to: null }];
    running.current = true;
    setElapsed(0);
  }, []);
  const stop = useCallback(() => {
    pause();
    running.current = false;
    const ms = elapsedMs(periods.current, nowMs());
    setElapsed(ms);
    return ms;
  }, [pause]);

  useEffect(() => {
    const id = setInterval(() => { if (running.current) setElapsed(elapsedMs(periods.current, nowMs())); }, 100);
    const onVisible = () => (document.visibilityState === "hidden" ? pause() : resume());
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onVisible); };
  }, [pause, resume]);

  return { elapsed, start, stop, read };
}
