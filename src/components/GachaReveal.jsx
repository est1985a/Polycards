import { useState, useEffect, useRef } from 'react';
import { colors, fontBody, btnGhost } from '../styles/theme';
import { rarityInfo, rarityGlow } from '../lib/gacha';
import AvatarShowcase from './AvatarShowcase';
import { reduceMotionOn } from '../lib/settings';
import { sfxCapsule, sfxReveal } from '../lib/sfx';
import { t, tx } from '../i18n';

const ANIMATION_MS = 2000;

// The device's Reduce Motion setting or the app's カードの動きを減らす switch: skip the capsule.
const reducedMotion = () => reduceMotionOn();

// The capsule drops, wobbles and pops open in the rarity color (classes in src/index.css).
function CapsuleDrop({ color }) {
  return (
    <div style={{ position: "relative", width: 160, height: 160 }} aria-hidden="true">
      <div className="gacha-burst" style={{ position: "absolute", inset: 0, borderRadius: "50%", background: color }} />
      <div className="gacha-capsule" style={{ position: "absolute", inset: 0 }}>
        <svg viewBox="0 0 100 100" width="160" height="160" style={{ overflow: "visible" }}>
          <g className="gacha-half-top">
            <path d="M18 50a32 32 0 0 1 64 0z" fill={color} />
            <polygon points="30,30 46,22 38,44" fill={colors.text} opacity="0.3" />
          </g>
          <g className="gacha-half-bottom">
            <path d="M18 50h64a32 32 0 0 1-64 0z" fill={`color-mix(in srgb, ${colors.text} 85%, ${colors.surface2})`} />
          </g>
        </svg>
      </div>
    </div>
  );
}

// Full-screen reveal after a pull: a short capsule animation (tap to skip), then the new avatar.
// result: { avatar, tickets_left } from gacha_pull. equipped: this avatar is already worn.
export default function GachaReveal({ result, equipped, equipping, pulling, onEquip, onAgain, onClose }) {
  const { avatar, tickets_left: ticketsLeft } = result;
  const info = rarityInfo(avatar.rarity);
  const [showCard, setShowCard] = useState(reducedMotion);

  // 効果音: the capsule as it drops, then the reveal sound for the rarity (bigger for rarer) when the
  // card shows, also after a tap-skip or with reduce motion (no capsule then). Once per pull: App
  // gives each pull its own key.
  const capsulePlayed = useRef(false);
  const revealPlayed = useRef(false);
  useEffect(() => {
    if (!showCard && !capsulePlayed.current) { capsulePlayed.current = true; sfxCapsule(); }
    if (showCard && !revealPlayed.current) { revealPlayed.current = true; sfxReveal(avatar.rarity); }
  }, [showCard, avatar.rarity]);

  useEffect(() => {
    if (showCard) return;
    const timer = setTimeout(() => setShowCard(true), ANIMATION_MS);
    return () => clearTimeout(timer);
  }, [showCard]);

  return (
    <div
      role="dialog" aria-modal="true" aria-label={t("gacha.result")} data-no-press=""
      onClick={showCard ? undefined : () => setShowCard(true)}
      style={{
        position: "fixed", inset: 0, zIndex: 40, overflowY: "auto",
        background: `color-mix(in srgb, ${colors.bg} 94%, transparent)`,
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16, boxSizing: "border-box",
        fontFamily: fontBody, color: colors.text,
      }}
    >
      {!showCard ? (
        <div style={{ display: "grid", justifyItems: "center", gap: 24, cursor: "pointer" }}>
          <CapsuleDrop color={info.color} />
          <div style={{ fontSize: 13, color: colors.muted }}>{t("gacha.tapToSkip")}</div>
        </div>
      ) : (
        <div
          className="gacha-reveal-in"
          style={{
            width: "100%", maxWidth: 380, boxSizing: "border-box", textAlign: "center",
            background: colors.surface, border: `2px solid ${info.color}`, borderRadius: 24, padding: 24,
            boxShadow: rarityGlow(avatar.rarity), display: "grid", gap: 14,
          }}
        >
          <AvatarShowcase avatar={avatar} isNew />

          <button
            onClick={() => onEquip(avatar.id)}
            disabled={equipped || equipping}
            style={{
              minHeight: 48, borderRadius: 14, border: "none", cursor: equipped ? "default" : "pointer",
              background: equipped ? colors.surface2 : colors.accent, color: equipped ? colors.muted : colors.accentInk,
              fontWeight: 700, fontSize: 17,
            }}
          >
            {equipped ? t("gacha.wearing") : equipping ? t("gacha.equipping") : t("gacha.equip")}
          </button>
          {ticketsLeft > 0 && (
            <button
              onClick={onAgain}
              disabled={pulling}
              style={{
                minHeight: 48, borderRadius: 14, border: "none", cursor: "pointer",
                background: colors.gold, color: colors.bg, fontWeight: 700, fontSize: 17,
              }}
            >
              {tx("gacha.again", { left: <span style={{ fontSize: 13 }}>{t("gacha.ticketsLeft", { n: ticketsLeft })}</span> })}
            </button>
          )}
          <button onClick={onClose} style={{ ...btnGhost, minHeight: 44 }}>{t("gacha.close")}</button>
        </div>
      )}
    </div>
  );
}
