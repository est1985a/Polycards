import { colors, fontDisplay } from '../../styles/theme';
import { MAX_PACKS } from '../../lib/games/config';
import { deckSource } from '../../lib/library';
import CardSetsTab from '../CardSetsTab';
import BackButton from '../BackButton';
import { t } from '../../i18n';

// 他のパックから選ぶ: the Word Packs library (same screens as the 単語パック tab). Tapping a pack
// only ticks or unticks it (選択中 badge); nothing is opened or added to My Deck.
// The 5-pack limit counts every ticked pack (also My Packs and 追加した単語).
// ticked: [{ id, name }]; onToggle({ id, name, source }); onDone(): back to 単語をえらぶ.
export default function GameBrowse({ textbooks, collections, loading, path, onNavigate, ticked, onToggle, onDone }) {
  const full = ticked.length >= MAX_PACKS;
  return (
    <div style={{ display: "grid", gap: 16, textAlign: "left", width: "100%", maxWidth: 720, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <BackButton label={t("games.choose.done")} onClick={onDone} />
        <span style={{ marginLeft: "auto", textAlign: "right", fontSize: 13, color: colors.muted }}>
          <span style={{ display: "block", fontFamily: fontDisplay, fontSize: 20, fontWeight: 700, color: full ? colors.gold : colors.text }}>
            {t("games.choose.count", { n: ticked.length })}
          </span>
          {t("games.choose.limit")}
        </span>
      </div>
      <h2 style={{ margin: 0, fontFamily: fontDisplay, fontSize: 24, fontWeight: 700, color: colors.text }}>{t("games.choose.other")}</h2>
      <CardSetsTab
        textbooks={textbooks}
        loading={loading}
        collections={collections}
        path={path}
        onNavigate={onNavigate}
        onOpenDeck={(deck) => onToggle({ id: deck.id, name: deck.name, source: deckSource(path, textbooks, collections) })}
        myDeckIds={ticked.map((p) => p.id)}
        addedLabel={t("games.choose.selected")}
        hubIntro={false}
        disabled={false}
      />
    </div>
  );
}
