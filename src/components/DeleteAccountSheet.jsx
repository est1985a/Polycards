import { useEffect, useRef, useState } from 'react';
import { colors, fontBody, btnDanger, btnPrimary } from '../styles/theme';
import { ConfirmLine } from './ClassPage';
import SheetFrame from './SheetFrame';
import { lossLines, runDeletion, DONE_AUTO_CLOSE_MS } from '../lib/accountDeletion';
import { t } from '../i18n';

// The teacher note: shown instead of the button in Settings, and here if the server refuses.
export function TeacherDeleteNote() {
  return <p style={{ margin: 0, fontSize: 15, color: colors.text, overflowWrap: "anywhere" }}>{t("account.teacherNote")}</p>;
}

// What the sheet shows (stateless, so tests can render every step).
// phase: 'form' | 'deleting' | 'done' | 'teacher'. ticked: 元に戻せないことがわかりました. confirming: the
// 本当に削除しますか？ line is open. error: an i18n key. counts: { cards, rank, avatars } (null = unknown).
export function DeleteAccountBody({
  phase = "form", ticked = false, confirming = false, error = null, counts = {}, inClass = false,
  onTick = () => {}, onAsk = () => {}, onCancelAsk = () => {}, onDelete = () => {}, onOk = () => {},
}) {
  if (phase === "teacher") return <div style={{ paddingBottom: 8 }}><TeacherDeleteNote /></div>;
  if (phase === "done") {
    return (
      <div style={{ display: "grid", gap: 16, paddingBottom: 8 }}>
        <p role="status" style={{ margin: 0, fontSize: 16, fontWeight: 700, color: colors.text }}>{t("deleteAccount.done")}</p>
        <button type="button" onClick={onOk} style={{ ...btnPrimary, minHeight: 48 }} data-delete-ok="">{t("deleteAccount.ok")}</button>
      </div>
    );
  }
  const deleting = phase === "deleting";
  return (
    <div style={{ display: "grid", gap: 14, paddingBottom: 8 }}>
      <p style={{ margin: 0, fontSize: 15, color: colors.text }}>{t("deleteAccount.lossIntro")}</p>
      <ul style={{ margin: 0, paddingLeft: 22, display: "grid", gap: 4, fontSize: 15, color: colors.text }}>
        {lossLines(counts).map((line) => <li key={line.key}>{t(line.key, line.vars)}</li>)}
      </ul>
      <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: colors.danger }}>{t("deleteAccount.cantUndo")}</p>
      {inClass && <p style={{ margin: 0, fontSize: 15, color: colors.gold }}>{t("deleteAccount.classNote")}</p>}
      <label style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, fontSize: 15, fontWeight: 700, color: colors.text, cursor: deleting ? "default" : "pointer" }}>
        <input
          type="checkbox"
          checked={ticked}
          disabled={deleting}
          onChange={(e) => onTick(e.target.checked)}
          style={{ width: 22, height: 22, margin: 0, accentColor: colors.danger, flexShrink: 0 }}
        />
        <span>{t("deleteAccount.understand")}</span>
      </label>
      {confirming ? (
        <ConfirmLine
          text={t("deleteAccount.confirm")} yesLabel={t("deleteAccount.yes")} danger
          busy={deleting} onYes={onDelete} onCancel={onCancelAsk}
        />
      ) : (
        <button
          type="button"
          onClick={onAsk}
          disabled={!ticked || deleting}
          data-delete-button=""
          style={{ ...btnDanger, minHeight: 48, fontFamily: fontBody, opacity: !ticked || deleting ? 0.45 : 1, cursor: !ticked || deleting ? "default" : "pointer" }}
        >
          {t("deleteAccount.button")}
        </button>
      )}
      {deleting && <p role="status" style={{ margin: 0, fontSize: 14, color: colors.muted }}>{t("deleteAccount.deleting")}</p>}
      {error && <p role="alert" style={{ margin: 0, fontSize: 14, color: colors.danger }}>{t(error)}</p>}
    </div>
  );
}

// アカウントを削除 (from Settings). onDelete(): deleteMyAccount(); onDeleted(): sign out and clean up
// (App); onClose(): only while nothing is happening. teacher: the teacher note instead of the form
// (also when the teacher check arrives after the sheet opened, e.g. right after sign-in from the
// /delete-account page).
export default function DeleteAccountSheet({ counts, inClass = false, teacher = false, onDelete, onDeleted, onClose }) {
  const [phase, setPhase] = useState(teacher ? "teacher" : "form");
  const [ticked, setTicked] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(null);
  const finished = useRef(false);
  const latestDeleted = useRef(onDeleted);
  useEffect(() => { latestDeleted.current = onDeleted; });

  // OK, or the timer below: only once.
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    latestDeleted.current();
  };
  // The done message signs out by itself after a few seconds.
  useEffect(() => {
    if (phase !== "done") return undefined;
    const timer = setTimeout(() => {
      if (finished.current) return;
      finished.current = true;
      latestDeleted.current();
    }, DONE_AUTO_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  async function remove() {
    setError(null);
    setPhase("deleting");
    const next = await runDeletion(onDelete);
    setPhase(next.phase);
    setError(next.error);
    setConfirming(false);
  }

  const locked = phase === "deleting" || phase === "done";
  return (
    <SheetFrame titleId="delete-account-title" title={t("deleteAccount.title")} onClose={onClose} locked={locked}>
      <DeleteAccountBody
        phase={teacher && phase === "form" ? "teacher" : phase} ticked={ticked} confirming={confirming} error={error} counts={counts} inClass={inClass}
        onTick={(on) => { setTicked(on); if (!on) setConfirming(false); }}
        onAsk={() => { setError(null); setConfirming(true); }}
        onCancelAsk={() => setConfirming(false)}
        onDelete={remove}
        onOk={finish}
      />
    </SheetFrame>
  );
}
