import { colors, fontDisplay } from '../../styles/theme';
import { t } from '../../i18n';
import { pill } from './styles';

// The teacher's class overview with made-up students only (生徒 A–D). Never real student data.
const ROWS = [
  { x: "A", reviews: 214, rank: 18, last: "today" },
  { x: "B", reviews: 186, rank: 15, last: "today" },
  { x: "C", reviews: 92, rank: 9, last: 2 },
  { x: "D", reviews: 0, rank: 3, last: null },
];
const COLUMNS = "24px minmax(0, 1.2fr) minmax(0, 1.15fr) minmax(0, 0.7fr) minmax(0, 1.15fr)";

function lastText(last) {
  if (last === "today") return t("landing.teachers.today");
  if (last === null) return t("landing.teachers.notStudied");
  return t("landing.teachers.daysAgo", { n: last });
}

export default function MockClassOverview() {
  // Cells wrap between words (never cut with …), so the longer English labels still read in full on a phone.
  const cell = { padding: "8px 3px", fontSize: 13, lineHeight: 1.3, textAlign: "center", alignSelf: "center", overflowWrap: "break-word" };
  const head = [
    "landing.teachers.colNumber", "landing.teachers.colName", "landing.teachers.colReviews",
    "landing.teachers.colRank", "landing.teachers.colLast",
  ];
  return (
    <div
      role="img" aria-label={t("landing.mock.label")}
      style={{ background: colors.surface, border: `1px solid ${colors.line}`, borderRadius: 20, padding: 16, display: "grid", gap: 14, minWidth: 0 }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <span style={{ fontWeight: 700, fontSize: 16, color: colors.text }}>{t("landing.teachers.mockTitle")}</span>
        <span style={{ display: "flex", gap: 6 }}>
          <span style={pill(colors.accent, true)}>{t("landing.teachers.days7")}</span>
          <span style={pill(colors.muted)}>{t("landing.teachers.days30")}</span>
        </span>
      </div>
      <div>
        <div style={{ display: "grid", gridTemplateColumns: COLUMNS, borderBottom: `1px solid ${colors.line}`, color: colors.muted, fontWeight: 700 }}>
          {head.map((key) => <span key={key} style={{ ...cell, fontSize: 11, overflowWrap: "normal" }}>{t(key)}</span>)}
        </div>
        {ROWS.map((row, i) => {
          const idle = row.last === null;
          return (
            <div key={row.x} style={{ display: "grid", gridTemplateColumns: COLUMNS, borderBottom: `1px solid ${colors.line}`, color: idle ? colors.muted : colors.text }}>
              <span style={{ ...cell, fontFamily: fontDisplay }}>{i + 1}</span>
              <span style={cell}>{t("landing.teachers.student", { x: row.x })}</span>
              <span style={{ ...cell, fontFamily: fontDisplay, fontWeight: 700 }}>{row.reviews}</span>
              <span style={{ ...cell, fontFamily: fontDisplay }}>{row.rank}</span>
              <span style={{ ...cell, color: idle ? colors.danger : cell.color, fontWeight: idle ? 700 : 400 }}>{lastText(row.last)}</span>
            </div>
          );
        })}
      </div>
      <span style={{ fontSize: 13, color: colors.muted }}>
        {t("landing.teachers.trouble")}
      </span>
    </div>
  );
}
