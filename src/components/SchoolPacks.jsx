import { colors, fontDisplay } from '../styles/theme';
import { madeText, editedText } from '../lib/packCheck';
import { primarySmall } from '../styles/forms';
import NavRow from './NavRow';
import { t } from '../i18n';

// 先生 → 学校 → パック: the packs made at my school, newest first; tap one to edit it.
// data: fetchSchoolPacks() (null while loading). note: 「…」を保存しました。 after a save or delete.
// onOpen(deckId), onMake().
export default function SchoolPacks({ data, note = null, wide = false, onOpen, onMake }) {
  if (!data) return <div style={{ fontSize: 15, color: colors.muted }}>{t("common.loading")}</div>;
  return (
    <section style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <h2 style={{ margin: 0, minWidth: 0, fontFamily: fontDisplay, fontSize: 22, fontWeight: 700, color: colors.text }}>
          {t("schoolPacks.title", { n: data.packs.length })}
        </h2>
        <button type="button" onClick={onMake} style={{ ...primarySmall, fontSize: 15 }}>{t("schoolPacks.make")}</button>
      </div>
      <div style={{ fontSize: 14, color: colors.muted }}>{t("schoolPacks.wordsLeft", { n: data.words_left ?? 0 })}</div>
      <div role="status" style={{ fontSize: 15, fontWeight: 700, color: colors.accentText, overflowWrap: "anywhere" }}>{note}</div>
      {data.packs.length === 0 ? (
        <p style={{ margin: 0, fontSize: 15, color: colors.muted }}>{t("schoolPacks.empty")}</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: wide ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)", gap: 10, alignItems: "start" }}>
          {data.packs.map((p) => (
            <NavRow
              key={p.deck_id}
              title={p.name}
              pill={t("cardSets.wordCount", { n: p.word_count })}
              onClick={() => onOpen(p.deck_id)}
              footer={
                <span style={{ display: "grid", gap: 2, fontSize: 13, color: colors.muted, overflowWrap: "anywhere" }}>
                  <span>{madeText(p)}</span>
                  {editedText(p) && <span>{editedText(p)}</span>}
                </span>
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}
