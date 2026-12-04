import { colors } from '../styles/theme';
import SegmentedSwitch from './SegmentedSwitch';
import { PACK_SORTS } from '../lib/packSort';
import { t } from '../i18n';

// 並び順: 単語パック順 / 新しい順 / 古い順 above the student's own packs (My Deck and the game chooser).
export default function PackSortSwitch({ value, onChange, wide = false }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", gridColumn: "1 / -1", minWidth: 0 }}>
      <span aria-hidden="true" style={{ fontSize: 13, color: colors.muted, whiteSpace: "nowrap" }}>{t("myCards.sort.label")}</span>
      <div style={{ flex: wide ? "0 1 auto" : "1 1 0", minWidth: 0 }}>
        <SegmentedSwitch
          label={t("myCards.sort.label")}
          value={value}
          onChange={onChange}
          fit
          wrap
          options={PACK_SORTS.map((v) => ({ value: v, label: t(`myCards.sort.${v}`) }))}
        />
      </div>
    </div>
  );
}

// A small heading over a group of packs in 単語パック順 (the textbook, or the collection path).
export function PackGroupHeading({ children }) {
  return (
    <h3 data-pack-group="" style={{ gridColumn: "1 / -1", margin: "6px 0 0", fontSize: 13, fontWeight: 700, color: colors.muted, overflowWrap: "anywhere" }}>
      {children}
    </h3>
  );
}
