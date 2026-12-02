import { useState } from 'react';
import { colors, btnPrimary, btnGhost } from '../styles/theme';
import SheetFrame from './SheetFrame';
import { t } from '../i18n';

// 次のパックの準備ができました！ The course's next pack, offered once a day (course_mark 'offer').
// onAdd() returns a promise (the pack opening follows); onLater closes.
export default function CourseOfferSheet({ pack, onAdd, onLater }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function add() {
    setBusy(true); setError("");
    try {
      await onAdd();
    } catch (e) {
      setError(e.message || t("errors.courseFailed"));
      setBusy(false);
    }
  }
  return (
    <SheetFrame titleId="course-offer-title" title={t("course.offerTitle")} onClose={onLater}>
      <div style={{ display: "grid", gap: 16, paddingBottom: 8 }}>
        <p style={{ margin: 0, fontSize: 16, color: colors.text }}>{t("course.offerBody", { pack })}</p>
        {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: colors.danger }}>{error}</p>}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap" }}>
          <button onClick={onLater} disabled={busy} style={{ ...btnGhost, minHeight: 48, padding: "0 18px" }}>{t("course.later")}</button>
          <button onClick={add} disabled={busy} style={{ ...btnPrimary, minHeight: 48, padding: "0 20px", fontWeight: 700 }}>
            {busy ? t("course.adding") : t("course.add")}
          </button>
        </div>
      </div>
    </SheetFrame>
  );
}
