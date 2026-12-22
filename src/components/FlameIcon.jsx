import { colors, mix } from '../styles/theme';

// Low-poly flame for the streak strip (decorative: the text next to it gives the number).
// lit: gold facets warmed with danger (today has reviews); otherwise muted gray shades.
// The flicker (.flame-flicker in index.css) runs only when lit and is off with reduce motion.
export default function FlameIcon({ size = 24, lit = false }) {
  const base = lit ? colors.gold : colors.muted;
  const warm = lit ? mix(colors.gold, colors.danger, 55) : mix(colors.muted, colors.surface, 75);
  const deep = lit ? mix(colors.danger, colors.gold, 70) : mix(colors.muted, colors.surface, 55);
  const light = lit ? mix(colors.gold, colors.text, 70) : mix(colors.muted, colors.text, 80);
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" data-flame={lit ? "lit" : "off"}
      className={lit ? "flame-flicker" : undefined} style={{ display: "block", flexShrink: 0 }}>
      <polygon points="12,1.5 6,10 12,9" fill={base} />
      <polygon points="12,1.5 12,9 17,7" fill={warm} />
      <polygon points="6,10 4,15.5 12,9" fill={deep} />
      <polygon points="12,9 17,7 20,14.5" fill={base} />
      <polygon points="4,15.5 12,22.5 12,9" fill={warm} />
      <polygon points="12,9 20,14.5 12,22.5" fill={deep} />
      <polygon points="12,12.5 9.5,18 12,21 14.5,18" fill={light} />
    </svg>
  );
}
