import { colors, fontBody } from '../styles/theme';

// A pill-shaped segmented switch, the same look as LevelSwitch (used by the teacher's class page:
// 一覧 / 名簿 and 7日間 / 30日間). options: [{ value, label }]; label: read aloud for the group.
// fit: each button as wide as its label needs, with less padding (the class page's four views on a phone).
// wrap: a label may break onto two lines when the row has no room (the pack sort switch in English on a
// phone), so the switch never makes the page wider than the screen.
// rows: each label stays whole (never broken inside a word); the buttons that don't fit move onto a
// second row of the same switch (the teacher's class page views and the live quiz setup on a phone).
export default function SegmentedSwitch({ options, value, onChange, label, fit = false, wrap = false, rows = false }) {
  return (
    <div
      role="group"
      aria-label={label}
      style={{
        display: "flex", flexWrap: rows ? "wrap" : "nowrap", gap: 4, padding: 4, borderRadius: wrap || rows ? 28 : 999, minWidth: 0,
        background: colors.surface, border: `2px solid ${colors.line}`,
      }}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            onClick={() => onChange(o.value)}
            aria-pressed={selected}
            style={{
              flex: fit || rows ? "1 1 auto" : 1, minWidth: 0, minHeight: 44, padding: rows ? "4px 12px" : fit ? (wrap ? "4px 8px" : "0 8px") : "0 14px",
              borderRadius: wrap || rows ? 24 : 999, border: "none",
              background: selected ? colors.accent : "transparent", color: selected ? colors.accentInk : colors.muted,
              fontFamily: fontBody, fontWeight: 700, fontSize: 15, cursor: "pointer",
              // rows: a label only breaks (between words) if it alone is wider than the whole switch.
              ...(rows ? { whiteSpace: "normal", lineHeight: 1.15, overflowWrap: "break-word" }
                : wrap ? { whiteSpace: "normal", lineHeight: 1.15, overflowWrap: "anywhere" } : { whiteSpace: "nowrap" }),
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
