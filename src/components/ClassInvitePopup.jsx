import { useEffect, useRef, useState } from 'react';
import { colors, fontDisplay, fontBody, btnPrimary } from '../styles/theme';
import { ghostSmall } from '../styles/forms';
import { ErrorText } from './ClassFields';
import { t } from '../i18n';

// The card (tests render it as plain markup). invite: one my_class_invites() row
// ({ id, class_name, school_name, teacher_name (null when the teacher's account is gone) }).
// step: 'ask' (参加する / 参加しない) | 'decline' (the small confirm). error: a message after a
// failed 参加する (the invite expired, was cancelled, the class was archived): only とじる is left.
export function ClassInviteCard({
  invite, step = "ask", error = null, busy = false, firstRef = null,
  onJoin = () => {}, onDecline = () => {}, onConfirmDecline = () => {}, onBack = () => {}, onClose = () => {},
}) {
  const title = invite.teacher_name
    ? t("classInvite.title", { teacher: invite.teacher_name, name: invite.class_name })
    : t("classInvite.titleNoTeacher", { name: invite.class_name });
  const big = { ...btnPrimary, minHeight: 48, fontSize: 17, fontWeight: 700, borderRadius: 14, opacity: busy ? 0.6 : 1 };
  return (
    <div
      key={`${invite.id}|${step}`}
      className="gacha-reveal-in"
      style={{
        width: "100%", maxWidth: 400, boxSizing: "border-box", textAlign: "center",
        background: colors.surface, border: `2px solid ${colors.accent}`, borderRadius: 24, padding: 24,
        boxShadow: `0 0 36px color-mix(in srgb, ${colors.accent} 40%, transparent)`, display: "grid", gap: 14,
      }}
    >
      <div aria-hidden="true" style={{ fontSize: 56, lineHeight: 1 }}>🏫</div>
      <h2 style={{ margin: 0, fontFamily: fontDisplay, fontWeight: 700, fontSize: 22, color: colors.text, overflowWrap: "anywhere" }}>{title}</h2>
      {invite.school_name && <div data-invite-school="" style={{ fontSize: 14, color: colors.muted, overflowWrap: "anywhere" }}>{invite.school_name}</div>}

      {error ? (
        <>
          <ErrorText>{error}</ErrorText>
          <button ref={firstRef} onClick={onClose} style={big}>{t("classInvite.close")}</button>
        </>
      ) : step === "decline" ? (
        <div role="group" aria-label={t("classInvite.declineConfirm")} style={{ display: "grid", gap: 12 }}>
          <p style={{ margin: 0, fontSize: 15, color: colors.text }}>{t("classInvite.declineConfirm")}</p>
          <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
            <button ref={firstRef} onClick={onBack} disabled={busy} style={ghostSmall}>{t("classInvite.back")}</button>
            <button onClick={onConfirmDecline} disabled={busy} style={{ ...ghostSmall, color: colors.danger, opacity: busy ? 0.6 : 1 }}>
              {busy ? "…" : t("classInvite.decline")}
            </button>
          </div>
        </div>
      ) : (
        <>
          <p style={{ margin: 0, fontSize: 14, color: colors.muted }}>{t("classInvite.note")}</p>
          <button ref={firstRef} onClick={onJoin} disabled={busy} style={big}>{busy ? "…" : t("classInvite.join")}</button>
          <button onClick={onDecline} disabled={busy} style={{ ...ghostSmall, justifySelf: "center" }}>{t("classInvite.decline")}</button>
        </>
      )}
    </div>
  );
}

// After sign-in, one invite at a time (my_class_invites()): 「{先生}の「{クラス}」に参加しますか？」 with
// 参加する / 参加しない (which asks once). No × and no Escape: the student chooses, or closes the app
// and is asked again next time. onAccept(invite) / onDecline(invite) return promises and throw on a
// database error (shown in the card); onDismiss(invite): とじる after an error.
export default function ClassInvitePopup({ invite, onAccept, onDecline, onDismiss }) {
  const [step, setStep] = useState("ask");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const firstRef = useRef(null);
  useEffect(() => {
    firstRef.current?.focus({ preventScroll: true });
  }, [step, error]);

  async function run(fn) {
    setBusy(true);
    try {
      await fn(invite);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog" aria-modal="true" aria-label={t("classInvite.label")}
      style={{
        position: "fixed", inset: 0, zIndex: 40, overflowY: "auto",
        background: `color-mix(in srgb, ${colors.bg} 94%, transparent)`,
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16, boxSizing: "border-box",
        fontFamily: fontBody, color: colors.text,
      }}
    >
      <ClassInviteCard
        invite={invite} step={step} error={error} busy={busy} firstRef={firstRef}
        onJoin={() => run(onAccept)}
        onDecline={() => setStep("decline")}
        onConfirmDecline={() => run(onDecline)}
        onBack={() => setStep("ask")}
        onClose={() => onDismiss(invite)}
      />
    </div>
  );
}
