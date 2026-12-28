import { colors, fontDisplay, panel } from '../../styles/theme';
import { GAME_IDS } from '../../lib/games/config';
import { t } from '../../i18n';

// Icons of the games (current text color, decorative).
export function GameIcon({ game, size = 40 }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": true, style: { display: "block" } };
  if (game === "match") {
    return (
      <svg {...common}>
        <rect x="2.5" y="4" width="8" height="10" rx="2" fill="currentColor" opacity="0.9" />
        <rect x="13.5" y="10" width="8" height="10" rx="2" fill="currentColor" opacity="0.55" />
        <path d="M13 3.5l-2.2 5h3l-2 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (game === "listening") {
    return (
      <svg {...common}>
        <path d="M5 13v-1a7 7 0 0 1 14 0v1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <rect x="3" y="13" width="5" height="7" rx="2" fill="currentColor" opacity="0.9" />
        <rect x="16" y="13" width="5" height="7" rx="2" fill="currentColor" opacity="0.9" />
      </svg>
    );
  }
  if (game === "rain") {
    return (
      <svg {...common}>
        <path d="M5 2.5v4M12 1.5v3M19 2.5v4M8.5 8v2.5M15.5 8v2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
        <rect x="5" y="11.5" width="14" height="7" rx="2" fill="currentColor" opacity="0.9" />
        <path d="M8.5 15h7" stroke={colors.surface} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M3 22h18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="2.5 2" />
      </svg>
    );
  }
  if (game === "gap") {
    return (
      <svg {...common}>
        <path d="M2.5 9h4M17.5 9h4M2.5 16h8M15 16h6.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
        <rect x="8" y="5" width="8" height="8" rx="1.8" fill="currentColor" opacity="0.9" />
        <path d="M10.5 10.5h3" stroke={colors.surface} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M11.5 19.5h2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (game === "possort") {
    return (
      <svg {...common}>
        <rect x="8" y="1.5" width="8" height="6" rx="1.5" fill="currentColor" opacity="0.9" transform="rotate(-10 12 4.5)" />
        <path d="M12 9.5v2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M2.5 13.5h5.5l-.8 8H3.3zM9.25 13.5h5.5l-.8 8h-3.9zM16 13.5h5.5l-.8 8h-3.9z" fill="currentColor" opacity="0.55" />
        <path d="M2.5 13.5h5.5M9.25 13.5h5.5M16 13.5h5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (game === "speed") {
    return (
      <svg {...common}>
        <circle cx="12" cy="13.5" r="8" fill="currentColor" opacity="0.3" />
        <circle cx="12" cy="13.5" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 13.5V8.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M12 13.5l3.2 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M9.5 2.5h5M12 2.5v3M19 5.5l1.6 1.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (game === "memory") {
    return (
      <svg {...common}>
        <rect x="2.5" y="5" width="9" height="13" rx="2" fill="currentColor" opacity="0.55" transform="rotate(-6 7 11.5)" />
        <path d="M4.6 8.2l4.4 6.2M9 8.2l-4.4 6.2" stroke={colors.surface} strokeWidth="1.3" strokeLinecap="round" opacity="0.8" transform="rotate(-6 7 11.5)" />
        <rect x="12.5" y="6" width="9" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" transform="rotate(6 17 12.5)" />
        <path d="M15 12.5h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" transform="rotate(6 17 12.5)" />
        <path d="M17 2.5v1.6M20.6 3.6l-1 1.2M13.4 3.6l1 1.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="2" y="7" width="6" height="7" rx="1.5" fill="currentColor" opacity="0.9" transform="rotate(-8 5 10.5)" />
      <rect x="9" y="6" width="6" height="7" rx="1.5" fill="currentColor" opacity="0.6" />
      <rect x="16" y="7" width="6" height="7" rx="1.5" fill="currentColor" opacity="0.9" transform="rotate(8 19 10.5)" />
      <path d="M4 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

// A small game-controller icon (My Deck pack rows).
export function ControllerIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ display: "block" }}>
      <path d="M7 7h10a5 5 0 0 1 4.6 7l-1 2.3a2.5 2.5 0 0 1-4.2.6L14.6 15H9.4l-1.8 1.9a2.5 2.5 0 0 1-4.2-.6l-1-2.3A5 5 0 0 1 7 7z" fill="currentColor" opacity="0.9" />
      <path d="M7.5 9.5v3M6 11h3" stroke={colors.surface} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="16" cy="10" r="1.1" fill={colors.surface} />
      <circle cx="17.6" cy="12.2" r="1.1" fill={colors.surface} />
    </svg>
  );
}

// One big tile per game: icon, name, one-line description. onPick(gameId).
// compact: the smaller version used in the game picker pop-up. stacked: icon above the text,
// centered (three tiles side by side on wide screens, so names never break mid-word).
export function GameTile({ game, onPick, compact = false, stacked = false }) {
  const icon = (
    <span style={{ flex: "none", width: compact ? 52 : 64, height: compact ? 52 : 64, borderRadius: 16, display: "grid", placeItems: "center", background: colors.surface2, color: colors.gold }}>
      <GameIcon game={game} size={compact ? 32 : 40} />
    </span>
  );
  // Stacked tiles are a quarter of the row: a long name (Part-of-Speech Sort) may wrap between words,
  // never inside one.
  const name = (
    <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: compact ? 18 : 20, ...(stacked ? { textWrap: "balance", overflowWrap: "normal", wordBreak: "keep-all" } : { overflowWrap: "break-word" }) }}>
      {t(`games.${game}.name`)}
    </span>
  );
  const description = <span style={{ fontSize: 14, color: colors.muted }}>{t(`games.${game}.description`)}</span>;
  if (stacked) {
    return (
      <button
        type="button"
        onClick={() => onPick(game)}
        style={{
          ...panel, display: "grid", justifyItems: "center", alignContent: "start", gap: 8, minHeight: 170, width: "100%",
          textAlign: "center", cursor: "pointer", color: colors.text, borderColor: colors.gold, padding: "18px 14px",
        }}
      >
        {icon}{name}{description}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onPick(game)}
      style={{
        ...panel, display: "flex", alignItems: "center", gap: compact ? 12 : 16, minHeight: compact ? 76 : 96, width: "100%",
        textAlign: "left", cursor: "pointer", color: colors.text, borderColor: colors.gold,
      }}
    >
      {icon}
      <span style={{ display: "grid", gap: 4, minWidth: 0 }}>{name}{description}</span>
      <span aria-hidden="true" style={{ marginLeft: "auto", fontSize: 24, color: colors.muted }}>›</span>
    </button>
  );
}

// The tiles: one column, or stacked tiles four to a row on wide screens (4 + 3).
export function GameTileList({ onPick, wide = false, compact = false }) {
  const row = wide && !compact;
  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: row ? "repeat(4, minmax(0, 1fr))" : "minmax(0, 1fr)" }}>
      {GAME_IDS.map((g) => <GameTile key={g} game={g} onPick={onPick} compact={compact} stacked={row} />)}
    </div>
  );
}
