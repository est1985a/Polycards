import { useEffect, useRef, useState } from 'react';
import { colors } from '../styles/theme';
import AutoPlayToggle from './AutoPlayToggle';
import SfxToggle from './SfxToggle';
import { t } from '../i18n';
import { SOUND_HINT_MS, soundHintKey } from '../lib/soundHint';

// A small pill under the button just tapped, for SOUND_HINT_MS (absolutely placed, so nothing moves).
function Hint({ text }) {
  return (
    <span
      role="status"
      style={{
        position: "absolute", top: "calc(100% + 4px)", right: 0, zIndex: 6, whiteSpace: "nowrap", pointerEvents: "none",
        padding: "4px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700,
        background: colors.surface2, color: colors.text, border: `1px solid ${colors.line}`,
      }}
    >
      {text}
    </span>
  );
}

// The quick sound switches: 自動再生 (only when speech is given, i.e. the browser can speak; the
// review only, never the games) and 効果音. Both change App's settings, the same ones as in Settings.
// speech: { autoPlay } or null; onAutoPlayChange(on); sfx / onSfxChange(on).
export default function SoundToggles({ speech = null, onAutoPlayChange = null, sfx = true, onSfxChange }) {
  const [hint, setHint] = useState(null); // { which, on, id }
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const show = (which, on) => {
    clearTimeout(timer.current);
    setHint({ which, on, id: Date.now() });
    timer.current = setTimeout(() => setHint(null), SOUND_HINT_MS);
  };
  const hintFor = (which) => hint?.which === which ? <Hint key={hint.id} text={t(soundHintKey(which, hint.on))} /> : null;

  return (
    <div style={{ display: "flex", gap: 8 }}>
      {speech && onAutoPlayChange && (
        <div style={{ position: "relative" }}>
          <AutoPlayToggle on={speech.autoPlay} onChange={(on) => { onAutoPlayChange(on); show("autoPlay", on); }} />
          {hintFor("autoPlay")}
        </div>
      )}
      {onSfxChange && (
        <div style={{ position: "relative" }}>
          <SfxToggle on={sfx} onChange={(on) => { onSfxChange(on); show("sfx", on); }} />
          {hintFor("sfx")}
        </div>
      )}
    </div>
  );
}
