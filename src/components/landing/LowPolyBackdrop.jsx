import { colors, mix, tintDark } from '../../styles/theme';

// A few large, faint low-poly triangles behind the top of the page, a little darker than the
// background. Purely decorative.
const TRIANGLES = [
  ["0,0 520,0 180,380", 34],
  ["520,0 980,0 700,300", 26],
  ["180,380 520,0 700,300", 18],
  ["980,0 1440,0 1240,420", 30],
  ["700,300 980,0 1240,420", 14],
  ["0,0 180,380 0,620", 22],
  ["1240,420 1440,0 1440,700", 20],
  ["700,300 1240,420 960,640", 10],
];

export default function LowPolyBackdrop() {
  return (
    <svg
      aria-hidden="true" viewBox="0 0 1440 700" preserveAspectRatio="xMidYMin slice"
      style={{ position: "absolute", inset: "0 0 auto 0", width: "100%", height: 700, pointerEvents: "none", zIndex: 0 }}
    >
      {TRIANGLES.map(([points, pct]) => (
        <polygon key={points} points={points} fill={mix(tintDark, colors.bg, pct)} />
      ))}
    </svg>
  );
}
