import { colors } from '../styles/theme';
import { t } from '../i18n';

// 効果音 switch (review top row and the games): a round music-note button, the same look as the
// 自動再生 switch (AutoPlayToggle). On = accent fill; off = muted with a slash. The same setting as
// 効果音 in Settings (App's sfxOn / changeSfx, saved on the device), so the two always match.
export default function SfxToggle({ on = true, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={t("settings.sfx")}
      title={t("settings.sfx")}
      className="sound-toggle"
      onClick={() => onChange(!on)}
      style={{
        width: 44, height: 44, flexShrink: 0, padding: 0, borderRadius: 999, cursor: "pointer",
        display: "inline-flex", alignItems: "center", justifyContent: "center",
        background: on ? colors.accent : colors.surface, color: on ? colors.accentInk : colors.muted,
        border: `2px solid ${on ? colors.accent : colors.line}`,
      }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 17.5V6l10-2v11.5" />
        <path d="M9 9.5l10-2" />
        <circle cx="6.5" cy="17.5" r="2.5" />
        <circle cx="16.5" cy="15.5" r="2.5" />
        {!on && <path data-slash="" d="M3.5 3.5l17 17" />}
      </svg>
    </button>
  );
}
