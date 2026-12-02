import { colors, mix } from '../styles/theme';
import { themes, themeVars } from '../themes';
import { pumpkinColor, treeColor, eventSeries } from '../lib/gacha';

// Small gacha icons, drawn with the current text color (currentColor).

// Capsule: a pill split in two halves, the top half solid.
export function CapsuleIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 12a6 6 0 0 1 12 0z" fill="currentColor" />
      <path d="M6 12h12a6 6 0 0 1-12 0z" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </svg>
  );
}

// Ticket: a rectangle with a notch on each side.
export function TicketIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"
        fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"
      />
      <path d="M15 8v8" stroke="currentColor" strokeWidth="2" strokeDasharray="2 2" />
    </svg>
  );
}

// Pumpkin for the Halloween event (sign, odds, event mark). Always in Midnight colors, whatever
// the theme (like LogoMark): the body is Midnight's gold mixed with its danger (there is no orange
// role), the stem and leaf its accent. flexShrink 0 so a flex row never squashes it.
export function PumpkinIcon({ size = 22 }) {
  const body = pumpkinColor;
  const shade = mix(colors.gold, colors.danger, 50);
  return (
    <svg data-icon="pumpkin" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ ...themeVars(themes.midnight), flexShrink: 0 }}>
      <path d="M12 6.5c-1-1.8-1.2-3-.6-4.5l1.8.5c-.5 1.2-.3 2.3.3 3.6z" fill={colors.accent} />
      <path d="M13.2 5.5c1.6-1.6 3.6-1.8 5-1-1.2 1.6-3 2.2-5 1.6z" fill={colors.accent} />
      <ellipse cx="7.5" cy="14" rx="5.5" ry="7" fill={shade} />
      <ellipse cx="16.5" cy="14" rx="5.5" ry="7" fill={shade} />
      <ellipse cx="12" cy="14" rx="5" ry="7.5" fill={body} />
      <path d="M8 12.5l1.6-2 1.6 2zM12.8 12.5l1.6-2 1.6 2zM8.5 16c1.5 1.4 5.5 1.4 7 0l-1.2 1.6-1.1-.8-1.2 1-1.2-1-1.1.8z" fill={colors.bg} />
    </svg>
  );
}

// Low-poly Christmas tree for the Christmas event (sign, odds, event mark): three green tiers, each
// split into a light and a dark facet, a small trunk and a gold star. Always in Midnight colors,
// whatever the theme (like the pumpkin); flexShrink 0 so a flex row never squashes it.
export function ChristmasTreeIcon({ size = 22 }) {
  const light = treeColor;
  const dark = mix(colors.right, colors.bg, 62);
  const trunk = mix(mix(colors.gold, colors.danger, 45), colors.bg, 55);
  return (
    <svg data-icon="tree" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ ...themeVars(themes.midnight), flexShrink: 0 }}>
      <path d="M10.6 19.5h2.8V23h-2.8z" fill={trunk} />
      <path d="M12 12.5L4 20h8z" fill={light} />
      <path d="M12 12.5L20 20h-8z" fill={dark} />
      <path d="M12 8.5L5.5 15h6.5z" fill={light} />
      <path d="M12 8.5L18.5 15H12z" fill={dark} />
      <path d="M12 5L7 10.5h5z" fill={light} />
      <path d="M12 5l5 5.5h-5z" fill={dark} />
      <path d="M12 .6l1.1 2.2 2.4.3-1.8 1.6.5 2.4L12 5.9l-2.2 1.2.5-2.4-1.8-1.6 2.4-.3z" fill={colors.gold} />
    </svg>
  );
}

// The icon of an event (by avatar or series name): the pumpkin for Halloween, the tree for Christmas.
export function EventIcon({ series, size = 22 }) {
  return eventSeries(series)?.icon === 'tree' ? <ChristmasTreeIcon size={size} /> : <PumpkinIcon size={size} />;
}
