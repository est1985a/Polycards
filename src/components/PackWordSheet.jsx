import { useEffect, useRef, useState } from 'react';
import { colors } from '../styles/theme';
import { inputStyle, noAutoFix, primarySmall, ghostSmall } from '../styles/forms';
import { useAction } from '../lib/useAction';
import { checkRow, checkWordFields, entryFields, existingWord, packErrorText, wordPayload, FORM_KEYS, EMPTY_FIELDS } from '../lib/packCheck';
import SheetFrame from './SheetFrame';
import { Field, ErrorText } from './ClassFields';
import { PackNotes, PackPill, PosSelect } from './PackRows';
import { t } from '../i18n';

const W = "schoolPacks.wordSheet.";
const BLANKS = ['no_english', 'no_japanese', 'no_pos'];
const col = { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 };

// Every field of a word. forms: the forms in effect (the suggested ones until they are changed).
// onlyMain: just English and Japanese (the word already exists, so the rest is that word's own).
export function WordFields({ fields, forms, pos, onChange, onlyMain = false, englishRef = null }) {
  const set = (key) => (e) => onChange({ ...fields, [key]: e.target.value });
  const english = { ...noAutoFix, autoCapitalize: "none", lang: "en" };
  return (
    <>
      <Field label={t(W + "english")}><input ref={englishRef} type="text" value={fields.english} onChange={set("english")} {...english} style={inputStyle} /></Field>
      <Field label={t(W + "japanese")}><input type="text" value={fields.japanese} onChange={set("japanese")} {...noAutoFix} style={inputStyle} /></Field>
      {!onlyMain && (
        <>
          <Field label={t(W + "pos")}><PosSelect value={pos} onChange={(value) => onChange({ ...fields, pos: value })} /></Field>
          <Field label={t(W + "exampleEn")} hint={t(W + "optional")}><textarea rows={2} value={fields.exampleEn} onChange={set("exampleEn")} lang="en" style={{ ...inputStyle, resize: "vertical" }} /></Field>
          <Field label={t(W + "exampleJa")}><textarea rows={2} value={fields.exampleJa} onChange={set("exampleJa")} style={{ ...inputStyle, resize: "vertical" }} /></Field>
          <p style={{ margin: 0, fontSize: 13, color: colors.gold }}>{t("schoolPacks.rights")}</p>
          <Field label={t(W + "alts")} hint={t(W + "altsHint")}><input type="text" value={fields.alts} onChange={set("alts")} {...english} style={inputStyle} /></Field>
          {pos === "verb" && (
            <fieldset style={{ margin: 0, padding: 0, border: "none", minWidth: 0 }}>
              <legend style={{ padding: 0, fontSize: 14, fontWeight: 700, color: colors.text }}>{t("dictionary.verbForms")}</legend>
              <p style={{ margin: "2px 0 8px", fontSize: 13, color: colors.muted }}>{t(W + "formsHint")}</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(130px, 100%), 1fr))", gap: 10 }}>
                {FORM_KEYS.map((key) => (
                  <Field key={key} label={t(`verbForm.${key}`)}><input type="text" value={fields[key] ?? forms[key] ?? ""} onChange={set(key)} {...english} style={inputStyle} /></Field>
                ))}
              </div>
            </fieldset>
          )}
        </>
      )}
    </>
  );
}

// A word that can only be looked at (a library word).
export function WordView({ word }) {
  const line = (label, value, lang) => value && (
    <div>
      <div style={{ fontSize: 13, fontWeight: 700, color: colors.muted }}>{label}</div>
      <div lang={lang} style={{ fontSize: 16, color: colors.text, overflowWrap: "anywhere" }}>{value}</div>
    </div>
  );
  return (
    <div style={col}>
      <div><PackPill status="library" /></div>
      {line(t(W + "english"), word.english, "en")}
      {line(t(W + "japanese"), word.japanese)}
      {line(t(W + "pos"), word.pos && t(`pos.label.${word.pos}`))}
      {line(t(W + "exampleEn"), word.exampleEn, "en")}
      {line(t(W + "exampleJa"), word.exampleJa)}
      {line(t(W + "alts"), word.alts.join("; "), "en")}
      <p style={{ margin: 0, fontSize: 14, color: colors.muted }}>{t(W + "libraryNote")}</p>
    </div>
  );
}

// A word typed in: a new one (isNew) or a row of the list. Nothing is saved until the pack is.
function TypedWordForm({ row, index, isNew, onDone }) {
  const [draft, setDraft] = useState({ fields: row?.fields ?? EMPTY_FIELDS, choice: row?.choice ?? null });
  const [pressed, setPressed] = useState(false);
  const englishRef = useRef(null);
  useEffect(() => {
    if (!isNew) return undefined;
    const id = requestAnimationFrame(() => englishRef.current?.focus()); // after the pop-up put the focus on ×
    return () => cancelAnimationFrame(id);
  }, [isNew]);
  const check = checkRow({ key: "draft", ...draft }, index);
  function submit(e) {
    e.preventDefault();
    if (isNew && check.problems.length > 0) setPressed(true);
    else onDone(draft);
  }
  return (
    <form onSubmit={submit} style={col}>
      <div aria-live="polite"><PackPill status={check.status} /></div>
      <WordFields
        fields={draft.fields} forms={check.fields ?? {}} pos={check.fields?.pos ?? ""} onlyMain={!!check.word} englishRef={englishRef}
        onChange={(fields) => setDraft((d) => ({ fields, choice: fields.english === d.fields.english ? d.choice : null }))}
      />
      <PackNotes
        id="draft" check={check} hide={isNew && !pressed ? BLANKS : []}
        onChoose={(choice) => setDraft((d) => ({ ...d, choice }))}
        onUseSpelling={(word) => setDraft((d) => ({ fields: { ...d.fields, english: word }, choice: null }))}
      />
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button type="submit" style={primarySmall}>{t(W + (isNew ? "add" : "done"))}</button>
      </div>
    </form>
  );
}

// One of the school's own words: a fix is saved at once (onSave(fields as the database takes them)).
// When the new English + Japanese already exists, that word is offered instead (onUse(word)).
export function SchoolWordForm({ word, onSave, onUse, initialExists = null }) {
  const [fields, setFields] = useState(() => entryFields(word));
  const [exists, setExists] = useState(initialExists);
  const action = useAction();
  const check = checkWordFields(fields);
  async function submit(e) {
    e.preventDefault();
    if (check.problems.length > 0 || action.busy) return;
    setExists(null);
    await action.run(async () => {
      try {
        await onSave(wordPayload(check.fields));
      } catch (error) {
        const other = existingWord(error);
        if (other) setExists(other);
        else throw new Error(packErrorText(error), { cause: error });
      }
    });
  }
  const off = check.problems.length > 0 || action.busy;
  return (
    <form onSubmit={submit} style={col}>
      <div><PackPill status="school" /></div>
      <WordFields fields={fields} forms={{}} pos={fields.pos} onChange={(f) => { setFields(f); setExists(null); }} />
      <PackNotes id="school" check={{ ...check, same: [], notes: [], repeat: false }} />
      <p style={{ margin: 0, fontSize: 14, color: colors.muted }}>{t(W + "schoolNote")}</p>
      {exists && (
        <div role="alert" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, fontSize: 15, fontWeight: 700, color: colors.gold, overflowWrap: "anywhere" }}>
          <span style={{ flex: "1 1 200px", minWidth: 0 }}>{t(W + "exists", { english: exists.english, japanese: exists.japanese })}</span>
          <button type="button" onClick={() => onUse(exists)} style={ghostSmall}>{t("schoolPacks.useWord")}</button>
        </div>
      )}
      <ErrorText>{action.error}</ErrorText>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button type="submit" disabled={off} style={{ ...primarySmall, opacity: off ? 0.6 : 1 }}>{action.busy ? t("schoolPacks.saving") : t(W + "save")}</button>
      </div>
    </form>
  );
}

// Tapping a word in the pack editor, or ＋ 1語追加 (row null).
// onDone({ fields, choice }): a typed word; onSaveSchool(wordId, data): save a school word;
// onUse(word): use this existing word in the row instead.
export default function PackWordSheet({ row, index, onDone, onSaveSchool, onUse, onClose }) {
  // A typed row that is exactly a word that exists behaves like that word.
  const check = row && checkRow(row, index);
  const word = check?.word && check.chosen === null ? check.word : null;
  const title = word?.library ? word.english : t(W + (row ? "editTitle" : "addTitle"));
  return (
    <SheetFrame titleId="pack-word-title" title={title} onClose={onClose} className="roster-paste-sheet">
      {word?.library ? <WordView word={word} />
        : word ? <SchoolWordForm word={word} onSave={(data) => onSaveSchool(word.wordId, data)} onUse={onUse} />
          : <TypedWordForm row={row} index={index} isNew={!row} onDone={onDone} />}
    </SheetFrame>
  );
}
