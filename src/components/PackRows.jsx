import { colors, fontDisplay } from '../styles/theme';
import { inputStyle } from '../styles/forms';
import { POS_KEYS } from '../lib/partsOfSpeech';
import { t } from '../i18n';

// The parts of a word row in the pack editor, also used by its word pop-up (PackWordSheet).

const SHOWN = 4; // words named in one note

// ライブラリの単語 / 学校の単語 / 新しい単語 / 確認してください / 同じ単語. Never the danger color: a
// word to check is not an error yet.
export function PackPill({ status }) {
  const look = {
    library: { borderColor: colors.line, color: colors.muted },
    school: { borderColor: colors.accent, color: colors.accentText },
    new: { borderColor: colors.accent, backgroundColor: colors.accent, color: colors.accentInk },
    check: { borderColor: colors.gold, color: colors.gold },
    repeat: { borderColor: colors.line, color: colors.muted },
  }[status];
  return (
    <span data-pack-status={status} style={{ display: "inline-block", padding: "2px 10px", borderRadius: 999, border: "1.5px solid", fontSize: 13, fontWeight: 700, lineHeight: 1.5, ...look }}>
      {t(`schoolPacks.status.${status}`)}
    </span>
  );
}

// The 品詞 picker of a new word.
export function PosSelect({ value, onChange, label = null, style = null }) {
  return (
    <select aria-label={label ?? undefined} value={value} onChange={(e) => onChange(e.target.value)} style={{ ...inputStyle, ...style }}>
      <option value="">{t("schoolPacks.choosePos")}</option>
      {POS_KEYS.map((key) => <option key={key} value={key}>{t(`pos.label.${key}`)}</option>)}
    </select>
  );
}

const noteStyle = { fontSize: 14, lineHeight: 1.45, color: colors.muted, overflowWrap: "anywhere" };

// What to look at in one word: what stops it from being saved (gold), the same-English question with
// its choices, もしかして … and the other notes. check: checkRow(). hide: problem codes not shown yet.
// onChoose('new' | word id); onUseSpelling(word): the word もしかして names replaces the English.
export function PackNotes({ id, check, hide = [], onChoose, onUseSpelling }) {
  const problems = check.problems.filter((p) => p !== 'same_english' && !hide.includes(p));
  const list = (words) => words.slice(0, SHOWN).join(t("schoolPacks.listComma"));
  const typo = check.notes.find((n) => n.code === 'look_alike');
  // The word もしかして already names isn't named again as "the same Japanese".
  const others = check.notes
    .filter((n) => !['look_alike', 'same_english'].includes(n.code))
    .map((n) => (n.code === 'same_japanese' && typo ? { ...n, words: n.words.filter((w) => w !== typo.words[0]) } : n))
    .filter((n) => n.words.length > 0);
  if (problems.length === 0 && check.same.length === 0 && check.notes.length === 0 && !check.repeat) return null;
  const choices = [...check.same.map((w) => ({ value: w.wordId, text: `${w.english} – ${w.japanese}`, label: t("schoolPacks.useWord") })), { value: 'new', label: t("schoolPacks.newMeaning") }];
  return (
    <div data-pack-notes="" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, justifyItems: "start" }}>
      {check.repeat && <span style={noteStyle}>{t("schoolPacks.note.repeat")}</span>}
      {problems.map((p) => <span key={p} data-pack-problem={p} style={{ ...noteStyle, color: colors.gold, fontWeight: 700 }}>{t(`schoolPacks.reason.${p}`)}</span>)}
      {check.same.length > 0 && !check.repeat && (
        <fieldset style={{ margin: 0, padding: 0, border: "none", minWidth: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 2 }}>
          <legend style={{ ...noteStyle, padding: 0, color: check.chosen ? colors.muted : colors.gold, fontWeight: check.chosen ? 400 : 700 }}>{t("schoolPacks.sameEnglish")}</legend>
          {choices.map((c) => (
            <label key={c.value} style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 44, fontSize: 15, color: colors.text, cursor: "pointer", overflowWrap: "anywhere" }}>
              <input
                type="radio" name={`same-${id}`} checked={check.chosen === c.value} onChange={() => onChoose(c.value)}
                style={{ width: 20, height: 20, flexShrink: 0, margin: 0, accentColor: colors.accent }}
              />
              <span style={{ minWidth: 0 }}>
                {c.label}
                {c.text && <span style={{ color: colors.muted }}>{` (${c.text})`}</span>}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {typo && !check.repeat && (
        <button type="button" onClick={() => onUseSpelling(typo.words[0])}
          style={{ minHeight: 44, padding: 0, background: "none", border: "none", textAlign: "left", fontFamily: "inherit", fontSize: 14, fontWeight: 700, color: colors.accentText, textDecoration: "underline", cursor: "pointer", overflowWrap: "anywhere" }}>
          {t("schoolPacks.typo", { word: typo.words[0] })}
        </button>
      )}
      {!check.repeat && others.map((n) => (
        <span key={n.code} style={noteStyle}>
          {n.code === 'same_japanese' ? t("schoolPacks.note.sameJapanese", { words: list(n.words) })
            : n.code === 'same_english_list' ? t("schoolPacks.note.sameEnglishList", { words: list(n.words) })
              : t("schoolPacks.note.exampleWord", { word: n.words[0] })}
        </span>
      ))}
    </div>
  );
}

// The words of a pack. Wide: a table look (# · English · Japanese · 品詞 · 例 · 状態 · ×; 例 only when
// `roomy`); phone: cards. Tapping the word opens it (onOpen(row)); × takes it off the list.
// rows / checks: the same order (checkPack()). onChange(key, patch of { fields, choice }).
export default function PackRows({ rows, checks, wide = false, roomy = false, onOpen, onChange, onRemove }) {
  const columns = roomy ? "36px minmax(0, 1.1fr) minmax(0, 1.3fr) 130px 40px 150px 44px" : "32px minmax(0, 1fr) minmax(0, 1.2fr) 124px 142px 44px";
  const head = { fontSize: 13, fontWeight: 700, color: colors.muted };
  return (
    <div>
      {wide && (
        <div aria-hidden="true" style={{ display: "grid", gridTemplateColumns: columns, columnGap: 10, padding: "0 12px 6px" }}>
          <span style={{ ...head, textAlign: "center" }}>#</span>
          <span style={head}>{t("schoolPacks.wordSheet.english")}</span>
          <span style={head}>{t("schoolPacks.wordSheet.japanese")}</span>
          <span style={head}>{t("schoolPacks.wordSheet.pos")}</span>
          {roomy && <span style={{ ...head, textAlign: "center" }}>{t("schoolPacks.colExample")}</span>}
          <span style={head}>{t("schoolPacks.colStatus")}</span>
        </div>
      )}
      <ol aria-label={t("schoolPacks.listLabel")} style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6 }}>
        {rows.map((row, i) => {
          const check = checks[i];
          const shown = check.word ?? check.fields; // the word that will be in the pack
          const english = shown.english || "–";
          const japanese = shown.japanese || "–";
          const status = check.repeat ? 'repeat' : check.status;
          const posLabel = shown.pos ? t(`pos.label.${shown.pos}`) : "–";
          const name = english === "–" ? japanese : english;
          const pos = check.word ? <span style={{ fontSize: 14, color: colors.muted }}>{posLabel}</span> : (
            <PosSelect
              value={shown.pos} label={`${t("schoolPacks.wordSheet.pos")}: ${name}`} onChange={(value) => onChange(row.key, { fields: { ...row.fields, pos: value } })}
              style={{ padding: "6px 8px", width: wide ? "100%" : "auto", maxWidth: "100%", fontSize: 15, border: `1px solid ${check.problems.includes('no_pos') ? colors.gold : colors.line}` }}
            />
          );
          const example = shown.exampleEn && (
            <span role="img" aria-label={t("schoolPacks.hasExample")} style={{ textAlign: "center", color: colors.accentText, fontWeight: 700 }}>✓</span>
          );
          const remove = (
            <button type="button" aria-label={t("schoolPacks.remove", { word: name })} onClick={() => onRemove(row.key)}
              style={{ width: 44, height: 44, padding: 0, background: "none", border: "none", color: colors.muted, fontSize: 24, lineHeight: 1, cursor: "pointer" }}>
              ×
            </button>
          );
          const number = <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 16, color: colors.gold, textAlign: "center" }}>{i + 1}</span>;
          const enText = <span style={{ fontSize: 17, fontWeight: 700, color: colors.text }} lang="en">{english}</span>;
          const jaText = <span style={{ fontSize: 16, color: colors.text }}>{japanese}</span>;
          const open = { minWidth: 0, minHeight: 44, padding: 0, background: "none", border: "none", textAlign: "left", fontFamily: "inherit", cursor: "pointer", overflowWrap: "anywhere" };
          const openProps = { type: "button", onClick: () => onOpen(row), "aria-label": `${t("schoolPacks.edit", { word: name })} (${japanese})` };
          const notes = (
            <PackNotes
              id={row.key} check={check}
              onChoose={(choice) => onChange(row.key, { choice })}
              onUseSpelling={(word) => onChange(row.key, { fields: { ...row.fields, english: word }, choice: null })}
            />
          );
          const box = { background: colors.surface2, borderRadius: 12, border: `1.5px solid ${status === 'check' ? colors.gold : "transparent"}`, opacity: status === 'repeat' ? 0.7 : 1 };
          return wide ? (
            <li key={row.key} data-pack-row={status} style={{ ...box, padding: "4px 12px" }}>
              <div style={{ display: "grid", gridTemplateColumns: columns, columnGap: 10, alignItems: "center" }}>
                {number}
                <button {...openProps} style={{ ...open, gridColumn: "span 2", display: "grid", gridTemplateColumns: roomy ? "minmax(0, 1.1fr) minmax(0, 1.3fr)" : "minmax(0, 1fr) minmax(0, 1.2fr)", columnGap: 10, alignItems: "center" }}>
                  {enText}{jaText}
                </button>
                {pos}
                {roomy && (example || <span />)}
                <span><PackPill status={status} /></span>
                {remove}
              </div>
              <div style={{ paddingLeft: 42 }}>{notes}</div>
            </li>
          ) : (
            <li key={row.key} data-pack-row={status} style={{ ...box, padding: "6px 4px 10px 12px", display: "grid", gridTemplateColumns: "minmax(0, 1fr) 44px", columnGap: 4 }}>
              <button {...openProps} style={{ ...open, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", alignContent: "center", gap: 2 }}>
                <span>{number} {enText}</span>
                {jaText}
              </button>
              {remove}
              <div style={{ gridColumn: "1 / -1", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8, paddingTop: 6, paddingRight: 8 }}>
                <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>{pos}<PackPill status={status} /></span>
                {notes}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
