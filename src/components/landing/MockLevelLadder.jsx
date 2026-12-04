import { colors, fontDisplay } from '../../styles/theme';
import { levelLadder } from '../../lib/schedule';
import { levelChip } from './styles';

// The level ladder with the real waits (levelLadder() / waitLabel(), from LEVEL_HOURS).
const SHOWN = [1, 3, 5, 7];

export default function MockLevelLadder() {
  const rows = levelLadder().filter((row) => SHOWN.includes(row.level));
  return (
    <div style={{ width: "100%", maxWidth: 320, display: "grid", gap: 12 }}>
      {rows.map(({ level, label }) => (
        <div key={level} style={{ display: "grid", gridTemplateColumns: "44px 1fr 64px", alignItems: "center", gap: 10 }}>
          <span style={{ ...levelChip(level), justifyContent: "center" }}>Lv{level}</span>
          <span style={{ height: 10, borderRadius: 999, background: colors.surface2, overflow: "hidden" }}>
            <span style={{ display: "block", height: "100%", width: `${(level / 7) * 100}%`, borderRadius: 999, background: colors.level(level) }} />
          </span>
          <span style={{ fontFamily: fontDisplay, fontSize: 13, fontWeight: 600, color: colors.muted, textAlign: "right" }}>{label}</span>
        </div>
      ))}
    </div>
  );
}
