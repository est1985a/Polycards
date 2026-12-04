import { useState } from 'react';
import { colors, fontDisplay } from '../styles/theme';
import { parseRosterPaste, rosterPayload, previewRows, previewSummary, ROSTER_MAX_ROWS } from '../lib/rosterPaste';
import { domainsLabel } from '../lib/schools';
import { quotaText, inviteOverLimit } from '../lib/invites';
import SheetFrame from './SheetFrame';
import { ErrorText, DuplicateNumberTag } from './ClassFields';
import { inputStyle, ghostSmall, primarySmall, noAutoFix } from '../styles/forms';
import { t } from '../i18n';

// How each status pill looks (theme roles only; an error uses danger, a warning never does).
function statusStyle(status) {
  if (status === 'added_member') return { background: colors.accent, borderColor: colors.accent, color: colors.accentInk };
  if (status === 'added_pending' || status === 'updated') return { borderColor: colors.accent, color: colors.accentText };
  if (status === 'invited') return { borderColor: colors.gold, color: colors.gold };
  if (status === 'error') return { borderColor: colors.danger, color: colors.danger };
  return { borderColor: colors.line, color: colors.muted };
}

export function StatusPill({ status }) {
  return (
    <span
      data-roster-status={status}
      style={{
        display: "inline-block", padding: "2px 10px", borderRadius: 999, border: "1.5px solid", fontSize: 13, fontWeight: 700,
        lineHeight: 1.5, whiteSpace: "nowrap", ...statusStyle(status),
      }}
    >
      {t(`rosterPaste.status.${status}`)}
    </span>
  );
}

// The preview list (one row per pasted line): number, name + email (+ warnings), status.
// rows: previewRows(). domains: the school's verified domains (for an older database's
// outside-the-school reason). quota: class_invite_quota() ({ limit, used, left }) or null: shows
// 「今日の招待：あと N 件」 and, when the paste has more new invites than that, a gold warning.
// Plain markup, so tests can render it.
export function RosterPastePreview({ rows, headerSkipped = false, domains = [], quota = null }) {
  const summary = previewSummary(rows);
  const over = inviteOverLimit(rows, quota);
  return (
    <div style={{ display: "grid", gap: 10 }}>
      {quotaText(quota) && <div data-invite-quota="" style={{ fontSize: 14, fontWeight: 700, color: colors.text }}>{quotaText(quota)}</div>}
      {summary.invites > 0 && <div style={{ fontSize: 14, color: colors.muted }}>{t("rosterPaste.inviteNote")}</div>}
      {over && (
        <div role="status" data-invite-over="" style={{ fontSize: 14, fontWeight: 700, color: colors.gold }}>
          {t("rosterPaste.overLimit", { n: summary.invites, left: quota.left })}
        </div>
      )}
      {headerSkipped && <div style={{ fontSize: 14, color: colors.muted }}>{t("rosterPaste.headerSkipped")}</div>}
      <ul aria-label={t("rosterPaste.previewLabel")} style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
        {rows.map((r) => {
          // A line that couldn't be split into columns is shown as pasted (nothing in the number column).
          const unsplit = r.problems?.includes('columns');
          return (
          <li
            key={r.line}
            style={{
              display: "grid", gridTemplateColumns: "36px minmax(0, 1fr) auto", alignItems: "start", gap: 10,
              padding: "8px 12px", borderRadius: 12, background: colors.surface2,
            }}
          >
            <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 18, color: colors.gold, textAlign: "center", lineHeight: 1.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {unsplit ? "–" : r.studentNumber == null || Number.isNaN(r.studentNumber) ? (r.numberText || "–") : r.studentNumber}
            </span>
            <span style={{ minWidth: 0, display: "grid", gap: 2, overflowWrap: "anywhere" }}>
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 2 }}>
                <span style={{ fontSize: 16, fontWeight: 700, color: colors.text }}>{unsplit ? r.raw : r.realName || "–"}</span>
                {r.sameNumber && <DuplicateNumberTag />}
              </span>
              {!unsplit && <span style={{ fontSize: 13, color: colors.muted }}>{r.email || "–"}</span>}
              {r.status === 'declined' && (
                <span data-roster-declined="" style={{ fontSize: 13, color: colors.muted }}>{t("rosterPaste.declinedHint")}</span>
              )}
              {r.status === 'error' && (
                <span data-roster-reason={r.reason} style={{ fontSize: 13, color: colors.danger }}>
                  {t(`rosterPaste.reason.${r.reason}`, { domains: domainsLabel(domains) })}
                </span>
              )}
            </span>
            <StatusPill status={r.status} />
          </li>
          );
        })}
      </ul>
      {summary.errors > 0 && <div style={{ fontSize: 14, color: colors.muted }}>{t("rosterPaste.errorsSkipped")}</div>}
    </div>
  );
}

// ＋ 名簿を貼り付け (teacher, class page → 名簿): paste → 確認する (the database answers for every row
// without saving: onCheck) → the preview → 名簿に追加 (onSave) → done.
// members / pending: the class's students and 未ログイン rows (for the same-number warning).
// onCheck(rows) / onSave(rows): add_roster_entries() with and without p_dry_run; both return its results.
// domains: the school's verified domains (my_school().domains): addresses on them join by
// themselves, any other address becomes an invite. loadQuota(): today's invites for the school
// (class_invite_quota(), null if unknown), loaded with each 確認する.
export default function RosterPasteSheet({ members = [], pending = [], domains = [], onCheck, onSave, onClose, loadQuota = null }) {
  const [text, setText] = useState("");
  const [step, setStep] = useState("paste"); // 'paste' | 'preview' | 'done'
  const [parsed, setParsed] = useState(null);
  const [results, setResults] = useState(null);
  const [done, setDone] = useState(null); // add_roster_entries()'s answer after saving
  const [quota, setQuota] = useState(null); // { limit, used, left } from the last 確認する
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function check() {
    const p = parseRosterPaste(text);
    setError(null);
    if (p.rows.length === 0) { setError(t("rosterPaste.empty")); return; }
    if (p.tooMany) { setError(t("rosterPaste.tooMany", { n: ROSTER_MAX_ROWS })); return; }
    const payload = rosterPayload(p);
    setBusy(true);
    try {
      const [res, q] = await Promise.all([payload.length > 0 ? onCheck(payload) : [], loadQuota ? loadQuota() : null]);
      setResults(res);
      setQuota(q);
      setParsed(p);
      setStep("preview");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true); setError(null);
    try {
      setDone(await onSave(rosterPayload(parsed)));
      setStep("done");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  let body;
  if (step === "done") {
    const count = (s) => (done || []).filter((r) => r.status === s).length;
    const errors = count("error") + (parsed?.rows.filter((r) => r.problems.length > 0).length ?? 0);
    body = (
      <div style={{ display: "grid", gap: 12 }}>
        <h3 style={{ margin: 0, fontFamily: fontDisplay, fontSize: 20, fontWeight: 700, color: colors.text }}>{t("rosterPaste.doneTitle")}</h3>
        <p style={{ margin: 0, fontSize: 16, color: colors.text }}>
          {t("rosterPaste.doneCounts", { pending: count("added_pending"), member: count("added_member"), updated: count("updated"), invited: count("invited") })}
        </p>
        {errors > 0 && <p style={{ margin: 0, fontSize: 14, color: colors.muted }}>{t("rosterPaste.doneErrors", { n: errors })}</p>}
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button onClick={onClose} style={primarySmall}>{t("rosterPaste.close")}</button>
        </div>
      </div>
    );
  } else if (step === "preview") {
    const rows = previewRows(parsed, results, members, pending);
    const n = previewSummary(rows).add;
    const blocked = n === 0 || inviteOverLimit(rows, quota);
    body = (
      <div style={{ display: "grid", gap: 12 }}>
        <RosterPastePreview rows={rows} headerSkipped={parsed.headerSkipped} domains={domains} quota={quota} />
        <ErrorText>{error}</ErrorText>
        <div style={{ display: "flex", justifyContent: "flex-end", flexWrap: "wrap", gap: 8 }}>
          <button onClick={() => { setStep("paste"); setError(null); }} disabled={busy} style={ghostSmall}>{t("rosterPaste.edit")}</button>
          <button onClick={save} disabled={busy || blocked} style={{ ...primarySmall, opacity: busy || blocked ? 0.6 : 1 }}>
            {busy ? t("rosterPaste.saving") : t("rosterPaste.save", { n, count: n })}
          </button>
        </div>
      </div>
    );
  } else {
    body = (
      <div style={{ display: "grid", gap: 12 }}>
        <p style={{ margin: 0, fontSize: 15, color: colors.text }}>{t("rosterPaste.intro")}</p>
        <p style={{ margin: 0, fontSize: 14, color: colors.muted }}>{t(domains.length > 0 ? "rosterPaste.note" : "rosterPaste.noteNoDomain")}</p>
        <p style={{ margin: 0, fontSize: 14, color: colors.muted }}>{t("rosterPaste.oneLine")}</p>
        <textarea
          aria-label={t("rosterPaste.label")} value={text} onChange={(e) => { setText(e.target.value); setError(null); }}
          placeholder={t("rosterPaste.placeholder")} rows={10} {...noAutoFix} autoCapitalize="none"
          style={{ ...inputStyle, minHeight: 200, resize: "vertical", fontSize: 15, lineHeight: 1.5, whiteSpace: "pre", overflowX: "auto" }}
        />
        <ErrorText>{error}</ErrorText>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button onClick={check} disabled={busy || text.trim() === ""} style={{ ...primarySmall, opacity: busy || text.trim() === "" ? 0.6 : 1 }}>
            {busy ? t("rosterPaste.checking") : t("rosterPaste.check")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <SheetFrame titleId="roster-paste-title" title={t("rosterPaste.title")} onClose={onClose} className="roster-paste-sheet">
      {body}
    </SheetFrame>
  );
}
