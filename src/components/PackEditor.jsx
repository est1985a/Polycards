import { useEffect, useMemo, useRef, useState } from 'react';
import { colors, fontDisplay, btnPrimary, panel, tabBarHeight } from '../styles/theme';
import { inputStyle, noAutoFix, ghostSmall, dangerSmall, primarySmall } from '../styles/forms';
import { useAction } from '../lib/useAction';
import { useMedia } from '../lib/useWide';
import { setLeaveGuard, mayLeave } from '../lib/leaveGuard';
import {
  buildPackIndex, checkPack, packEntry, packErrorText, packPayload, packSignature, replaceEntry, saveWarnings, madeText, editedText, typedRow, wordRow, PACK_LIMITS,
} from '../lib/packCheck';
import { ConfirmLine } from './ClassPage';
import { Field, ErrorText } from './ClassFields';
import BackButton from './BackButton';
import PackRows from './PackRows';
import PackPasteSheet from './PackPasteSheet';
import PackWordSheet from './PackWordSheet';
import { t } from '../i18n';

const ROOMY_QUERY = '(min-width: 1100px)'; // room for the 例 column

// The bar at the bottom of the screen: what is in the pack, why it can't be saved yet, 保存する.
// warnings: shown (with one more question) while `asking`.
export function SaveBar({ pack, wordsLeft, changed, busy, error, warnings = [], asking = false, wide = false, onSave, onConfirm, onCancel }) {
  const blocked = changed && pack.blocks.length > 0;
  const off = pack.blocks.length > 0 || !changed || busy;
  return (
    <div
      data-pack-bar=""
      style={{
        position: "sticky", bottom: tabBarHeight + 12, zIndex: 5, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8, padding: "10px 12px", borderRadius: 16,
        border: `2px solid ${colors.line}`, background: `color-mix(in srgb, ${colors.surface} 92%, transparent)`, backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)",
      }}
    >
      <ErrorText>{error}</ErrorText>
      {asking && warnings.length > 0 ? (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }}>
          {warnings.map((text) => <p key={text} data-pack-warning="" style={{ margin: 0, fontSize: 15, fontWeight: 700, color: colors.gold, overflowWrap: "anywhere" }}>{text}</p>)}
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" onClick={onCancel} disabled={busy} style={ghostSmall}>{t("common.cancel")}</button>
            <button type="button" onClick={onConfirm} disabled={busy} style={{ ...primarySmall, opacity: busy ? 0.6 : 1 }}>{busy ? t("schoolPacks.saving") : t("schoolPacks.saveAnyway")}</button>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <div style={{ flex: "1 1 220px", minWidth: 0, fontSize: 14, color: colors.muted }}>
            {/* On a phone the reason takes the place of the counts, so the bar stays low. */}
            {(wide || !blocked) && <div>{t("schoolPacks.summary", { fresh: pack.fresh, library: pack.library, school: pack.school })}</div>}
            {pack.fresh > 0 && <div>{t("schoolPacks.wordsLeft", { n: wordsLeft })}</div>}
            {blocked && (
              <div role="status" data-pack-block={pack.blocks[0]} style={{ color: colors.gold, fontWeight: 700 }}>{t(`schoolPacks.block.${pack.blocks[0]}`)}</div>
            )}
          </div>
          <button type="button" onClick={onSave} disabled={off} style={{ ...btnPrimary, flex: wide ? "0 0 auto" : "1 1 180px", minHeight: 48, fontSize: 17, fontFamily: fontDisplay, opacity: off ? 0.5 : 1 }}>
            {busy ? t("schoolPacks.saving") : t("schoolPacks.save", { n: pack.total })}
          </button>
        </div>
      )}
    </div>
  );
}

// The pack editor (先生 → 学校 → パック): also the preview, every word is checked while you type.
// Nothing is saved until 保存する, except a fix to one of the school's own words (its pop-up says so).
// pack: fetchSchoolPack(), or null for a new pack. words: fetchPackWords() (library + this school).
// onSave(name, rows, lastSeen), onDelete(), onUpdateWord(wordId, data): promises; the caller leaves
// the screen after a save or delete. onBack().
export default function PackEditor({ pack = null, words, wordsLeft, wide = false, onSave, onDelete, onUpdateWord, onBack }) {
  const roomy = useMedia(ROOMY_QUERY);
  const [index, setIndex] = useState(() => buildPackIndex(words.map(packEntry)));
  const [start] = useState(() => {
    const rows = (pack?.words ?? []).map((w) => wordRow(packEntry(w)));
    return { rows, signature: packSignature(pack?.name ?? "", rows), ids: rows.map((r) => r.word.wordId) };
  });
  const [name, setName] = useState(pack?.name ?? "");
  const [rows, setRows] = useState(start.rows);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [open, setOpen] = useState(null); // { row } (row null = ＋ 1語追加)
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const saving = useAction();
  const removing = useAction();

  const state = useMemo(() => checkPack({ name, rows, index, wordsLeft, original: start.ids }), [name, rows, index, wordsLeft, start]);
  const changed = packSignature(name, rows) !== start.signature;
  const warnings = saveWarnings({ adding: state.adding, students: pack?.students, classes: pack?.classes });

  // Every way out asks first while something isn't saved (App checks mayLeave()).
  const unsaved = useRef(false);
  useEffect(() => { unsaved.current = changed; }, [changed]);
  useEffect(() => {
    const stop = setLeaveGuard(() => (unsaved.current ? t("schoolPacks.leave") : null));
    const onUnload = (e) => { if (unsaved.current) e.preventDefault(); };
    window.addEventListener("beforeunload", onUnload);
    return () => { stop(); window.removeEventListener("beforeunload", onUnload); };
  }, []);

  const update = (fn) => { setRows(fn); setAsking(false); saving.clearError(); };
  const patchRow = (key, patch) => update((old) => old.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  // Puts an existing word in a row (it keeps its place).
  const putWord = (key, word) => update((old) => old.map((r) => (r.key === key ? { key, word } : r)));

  const tidy = (fn) => async () => { try { await fn(); } catch (e) { throw new Error(packErrorText(e, state.checks), { cause: e }); } };
  const save = () => saving.run(tidy(() => onSave(name, packPayload(state.checks), pack?.last_seen ?? null)));

  async function saveSchoolWord(wordId, data) {
    const saved = packEntry(await onUpdateWord(wordId, data));
    const key = open.row.key;
    setIndex((old) => replaceEntry(old, saved));
    // The word changes in every row that has it; the row it was opened from is now that word.
    setRows((old) => old.map((r) => (r.key === key || r.word?.wordId === wordId ? { key: r.key, word: saved } : r)));
    setOpen(null);
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14, paddingTop: 8, paddingBottom: 24, textAlign: "left" }}>
      <BackButton label={t("schoolPacks.back")} onClick={() => { if (mayLeave()) onBack(); }} />
      <div>
        <h2 style={{ margin: 0, fontFamily: fontDisplay, fontSize: 24, fontWeight: 700, color: colors.text }}>{t(pack ? "schoolPacks.editTitle" : "schoolPacks.newTitle")}</h2>
        {pack && (
          <p style={{ margin: "4px 0 0", fontSize: 13, color: colors.muted, overflowWrap: "anywhere" }}>
            {[madeText(pack), editedText(pack)].filter(Boolean).map((text) => <span key={text} style={{ display: "block" }}>{text}</span>)}
          </p>
        )}
      </div>
      <Field label={t("schoolPacks.name")}>
        <input type="text" value={name} onChange={(e) => { setName(e.target.value); setAsking(false); }} {...noAutoFix} style={{ ...inputStyle, fontSize: 18, maxWidth: 560 }} />
      </Field>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <button type="button" onClick={() => setPasteOpen(true)} style={{ ...ghostSmall, fontSize: 15, whiteSpace: "normal" }}>{t("schoolPacks.paste")}</button>
        <button type="button" onClick={() => setOpen({ row: null })} style={{ ...ghostSmall, fontSize: 15, whiteSpace: "normal" }}>{t("schoolPacks.addWord")}</button>
        <span data-pack-count="" style={{ marginLeft: "auto", fontSize: 15, fontWeight: 700, color: state.total > PACK_LIMITS.words ? colors.gold : colors.text }}>
          {t("schoolPacks.count", { n: state.total, max: PACK_LIMITS.words })}
          {state.toCheck > 0 && <span style={{ color: colors.gold }}>{` · ${t("schoolPacks.toCheck", { n: state.toCheck })}`}</span>}
        </span>
      </div>
      {rows.length === 0 ? (
        <p style={{ ...panel, margin: 0, fontSize: 15, color: colors.muted }}>{t("schoolPacks.listEmpty")}</p>
      ) : (
        <PackRows
          rows={rows} checks={state.checks} wide={wide} roomy={roomy}
          onOpen={(row) => setOpen({ row })} onChange={patchRow}
          onRemove={(key) => update((old) => old.filter((r) => r.key !== key))}
        />
      )}
      <SaveBar
        pack={state} wordsLeft={wordsLeft} changed={changed} busy={saving.busy} error={saving.error} warnings={warnings} asking={asking} wide={wide}
        onSave={() => { if (warnings.length > 0) setAsking(true); else save(); }} onConfirm={save} onCancel={() => setAsking(false)}
      />
      {pack && (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8, marginTop: 12 }}>
          {deleting ? (
            <ConfirmLine
              text={t("schoolPacks.deleteConfirm")} yesLabel={t("schoolPacks.deleteYes")} danger busy={removing.busy}
              onYes={() => removing.run(tidy(onDelete))} onCancel={() => { setDeleting(false); removing.clearError(); }}
            />
          ) : (
            <button type="button" onClick={() => setDeleting(true)} style={{ ...dangerSmall, justifySelf: "start" }}>{t("schoolPacks.delete")}</button>
          )}
          <ErrorText>{removing.error}</ErrorText>
        </div>
      )}
      {pasteOpen && <PackPasteSheet onClose={() => setPasteOpen(false)} onAdd={(list) => update((old) => [...old, ...list.map(typedRow)])} />}
      {open && (
        <PackWordSheet
          row={open.row} index={index} onClose={() => setOpen(null)}
          onDone={(draft) => {
            if (open.row) patchRow(open.row.key, draft);
            else update((old) => [...old, { ...typedRow(draft.fields), choice: draft.choice }]);
            setOpen(null);
          }}
          onSaveSchool={saveSchoolWord}
          onUse={(word) => { putWord(open.row.key, index.entries.find((e) => e.wordId === word.wordId) ?? word); setOpen(null); }}
        />
      )}
    </div>
  );
}
