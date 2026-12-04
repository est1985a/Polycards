import { colors, fontDisplay } from '../../styles/theme';
import { t } from '../../i18n';
import { RARITIES } from '../../lib/gacha';
import { pill } from './styles';

// Four Polyavatars in rarity-colored tiles, the tickets waiting and the collection count. The borders
// are chosen to look good together; they don't claim these avatars' real rarities.
const TILES = [["fox", "normal"], ["dragon", "super_rare"], ["panda", "rare"], ["unicorn", "secret"]];

export default function MockPolyavatars() {
  return (
    <div style={{ display: "grid", justifyItems: "center", gap: 14 }}>
      <div style={{ display: "flex", gap: 10 }}>
        {TILES.map(([slug, rarity]) => (
          <span key={slug} style={{ width: 60, height: 60, borderRadius: 16, background: colors.surface, border: `2.5px solid ${RARITIES[rarity].color}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <img src={`/avatars/${slug}.svg`} alt="" width={48} height={48} loading="lazy" />
          </span>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
        <span style={{ ...pill(colors.gold), fontSize: 13 }}>{t("landing.f5.tickets", { n: 2 })}</span>
        <span style={{ fontSize: 13, color: colors.muted }}>
          {t("collection.title")} <span style={{ fontFamily: fontDisplay, fontWeight: 700, color: colors.text }}>23 / 50</span>
        </span>
      </div>
    </div>
  );
}
