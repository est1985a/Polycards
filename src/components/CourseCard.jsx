import { colors, fontDisplay, panel, btnPrimary, btnGhost, btnLink, mix } from '../styles/theme';
import { cardState, nextPackPercent, skipNote } from '../lib/course';
import { localName } from '../lib/library';
import { t, getLang } from '../i18n';

// The lines shown once after a course pack was taken: skipped packs and a level clear.
// note = { skipped: [names], levelClear: { from, to } | null } (from App, after course_advance).
export function CourseNote({ note }) {
  if (!note) return null;
  const lang = getLang();
  const skip = skipNote(note.skipped);
  const lines = [];
  if (note.levelClear) {
    lines.push(<strong key="clear" style={{ color: colors.gold }}>{t("course.levelClear", { level: localName(note.levelClear.from, lang) })}</strong>);
    lines.push(<span key="next">{t("course.levelNext", { level: localName(note.levelClear.to, lang) })}</span>);
  }
  if (skip) {
    const names = skip.names.join(t("course.listSeparator"));
    lines.push(<span key="skip">{skip.more > 0 ? t("course.skipMany", { packs: names, n: skip.more, count: skip.more }) : t("course.skipOne", { pack: names })}</span>);
  }
  if (lines.length === 0) return null;
  return (
    <div role="status" style={{ display: "grid", gap: 2, fontSize: 13, color: colors.text, padding: "8px 10px", borderRadius: 12, background: colors.surface2 }}>
      {lines}
    </div>
  );
}

function Bar({ percent }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-label={t("course.toNextAria")}
      style={{ height: 10, borderRadius: 999, background: colors.surface2, overflow: "hidden" }}
    >
      <div style={{ width: `${percent}%`, height: "100%", borderRadius: 999, background: colors.accent }} />
    </div>
  );
}

const bigButton = { ...btnPrimary, minHeight: 48, padding: "0 18px", fontSize: 16, fontWeight: 700 };
const smallButton = { ...btnGhost, minHeight: 44, padding: "0 14px", fontSize: 14 };
const linkButton = { ...btnLink, minHeight: 44, padding: "0 4px", fontSize: 13 };

// The course card at the top of My Deck. status = course_status() (null = hidden).
// onLevelCheck: open the level check; onClose: hide the "choose a course" / invite card;
// onTour: show the tour (null = no button); onAdd(deckId): take that pack (the next one, or the
// current one again); onResume: un-pause; busy: an add is running; error: text under the buttons.
// reviewed: the student has done a first review (a card at Lv1+); until then there is no
// 今すぐ次のパックを追加 link, so a brand-new student can't pile up packs on day one.
export default function CourseCard({ status, note = null, busy = false, error = "", reviewed = true, onLevelCheck, onClose, onTour = null, onAdd, onResume }) {
  const state = cardState(status);
  if (state === "hidden") return null;
  const lang = getLang();
  const levelName = status.level ? localName(status.level.name, lang) : "";
  const current = status.current;
  const next = status.next;

  let body;
  if (state === "invite" || state === "none") {
    body = (
      <>
        <h3 style={{ margin: 0, fontSize: 18, color: colors.text }}>
          {state === "invite" ? t("course.inviteTitle") : t("course.chooseTitle")}
        </h3>
        <p style={{ margin: 0, fontSize: 14, color: colors.text }}>{t("course.inviteBody")}</p>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <button onClick={onLevelCheck} style={bigButton}>{state === "invite" ? t("course.tryIt") : t("course.levelCheck")}</button>
          {state === "invite" && onTour && <button onClick={onTour} style={smallButton}>{t("course.showTour")}</button>}
          <button onClick={onClose} style={linkButton}>{t("course.close")}</button>
        </div>
      </>
    );
  } else {
    const percent = nextPackPercent(status.ready_share);
    const position = current?.index_in_level && status.level?.pack_count
      ? t("course.packPosition", { pack: current.name, total: status.level.pack_count })
      : current?.name ?? "";
    body = (
      <>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: colors.muted }}>{t("course.title")} · {levelName}</span>
          {position && state !== "readd" && <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 16, color: colors.text }}>{position}</span>}
        </div>
        <CourseNote note={note} />
        {state === "progress" && (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: colors.text }}>
              <span>{t("course.toNext", { n: percent })}</span>
            </div>
            <Bar percent={percent} />
            {next && reviewed && !status.blocked_by_backlog && (
              <div>
                <button onClick={() => onAdd(next.deck_id)} disabled={busy} style={linkButton}>{t("course.addNow")}</button>
              </div>
            )}
          </>
        )}
        {state === "ready" && next && (
          <>
            <h3 style={{ margin: 0, fontSize: 18, color: colors.text }}>{t("course.readyTitle")}</h3>
            <p style={{ margin: 0, fontSize: 14, color: colors.text }}>{next.name}</p>
            <div><button onClick={() => onAdd(next.deck_id)} disabled={busy} style={bigButton}>{busy ? t("course.adding") : t("course.add")}</button></div>
          </>
        )}
        {state === "blocked" && (
          <>
            <Bar percent={100} />
            <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: colors.text }}>{t("course.blocked", { n: status.due_count, count: status.due_count })}</p>
          </>
        )}
        {state === "readd" && current && (
          <>
            <p style={{ margin: 0, fontSize: 14, color: colors.text }}>{t("course.readdBody", { pack: current.name })}</p>
            <div><button onClick={() => onAdd(current.id)} disabled={busy} style={bigButton}>{busy ? t("course.adding") : t("course.add")}</button></div>
          </>
        )}
        {state === "paused" && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: colors.muted }}>{t("course.paused")}</span>
            <button onClick={onResume} disabled={busy} style={smallButton}>{t("course.resume")}</button>
          </div>
        )}
        {state === "complete" && (
          <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: colors.gold }}>{t("course.complete")}</p>
        )}
      </>
    );
  }

  return (
    <section
      data-tour="course"
      aria-label={t("course.title")}
      data-course-state={state}
      style={{ ...panel, display: "grid", gap: 10, borderColor: state === "ready" ? colors.accent : colors.line,
        boxShadow: state === "ready" ? `0 0 16px ${mix(colors.accent, "transparent", 35)}` : "none" }}
    >
      {body}
      {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: colors.danger }}>{error}</p>}
    </section>
  );
}
