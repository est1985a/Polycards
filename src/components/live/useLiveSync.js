import { useEffect, useRef, useState } from 'react';
import { subscribeLive } from '../../lib/api';
import { LIVE_POLL_MS } from '../../lib/liveQuiz';

// Keeps a live quiz screen up to date: listens to one Realtime topic and, while that isn't
// connected (error, timeout, closed, or Realtime not ready yet), calls refresh() every 3 seconds.
// refresh() also runs at once, when the connection comes (back), so nothing missed in between is
// lost, and when the page comes back into view. Returns true while Realtime is connected.
export default function useLiveSync(topic, onEvent, refresh, enabled = true) {
  const [connected, setConnected] = useState(false);
  const onEventRef = useRef(onEvent);
  const refreshRef = useRef(refresh);
  useEffect(() => { onEventRef.current = onEvent; refreshRef.current = refresh; });

  useEffect(() => {
    if (!enabled || !topic) return undefined;
    const stop = subscribeLive(
      topic,
      (event, payload) => onEventRef.current(event, payload),
      (status) => setConnected(status === 'SUBSCRIBED'),
    );
    return () => { stop(); setConnected(false); };
  }, [topic, enabled]);

  // A first load straight away (and again whenever the connection comes or goes), then every
  // 3 seconds while Realtime isn't connected.
  useEffect(() => {
    if (!enabled) return undefined;
    refreshRef.current();
    if (connected) return undefined;
    const id = setInterval(() => refreshRef.current(), LIVE_POLL_MS);
    return () => clearInterval(id);
  }, [connected, enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    const onVisible = () => { if (document.visibilityState === 'visible') refreshRef.current(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [enabled]);

  return connected;
}
