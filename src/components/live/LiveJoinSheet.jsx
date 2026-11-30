import { useEffect, useRef, useState } from 'react';
import { colors, fontDisplay } from '../../styles/theme';
import { inputStyle, primarySmall, noAutoFix } from '../../styles/forms';
import { liveQuizCheck, liveQuizJoin, setMyNickname } from '../../lib/api';
import { isJoinCodeShaped, normalizeJoinCode } from '../../lib/classes';
import SheetFrame from '../SheetFrame';
import { NicknameForm } from '../NicknameSheet';
import { Field, ErrorText } from '../ClassFields';
import { t } from '../../i18n';

// The steps, as plain markup (tests render each). step: 'code' | 'nickname'.
export function LiveJoinSteps({ step, code, onCode, busy, error, onSubmitCode, className, onSaveNickname }) {
  if (step === "nickname") {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <div style={{ fontSize: 13, color: colors.muted }}>{className}</div>
        <p style={{ margin: 0, fontSize: 15, color: colors.text }}>{t("live.nicknameNote")}</p>
        <NicknameForm autoFocus saveLabel={t("live.joinButton")} onSave={onSaveNickname} />
      </div>
    );
  }
  const ok = isJoinCodeShaped(code) && !busy;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ok) onSubmitCode(); }} style={{ display: "grid", gap: 12 }}>
      <Field label={t("live.enterCode")} hint={t("live.codeHint")}>
        <input
          type="text" value={code} onChange={(e) => onCode(e.target.value)} maxLength={12} autoFocus
          placeholder="ABC234" {...noAutoFix} autoCapitalize="characters"
          style={{ ...inputStyle, fontFamily: fontDisplay, fontSize: 28, letterSpacing: "0.12em", textAlign: "center" }}
        />
      </Field>
      <ErrorText>{error}</ErrorText>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button type="submit" disabled={!ok} style={{ ...primarySmall, minWidth: 120, opacity: ok ? 1 : 0.6 }}>
          {busy ? t("live.checking") : t("live.next")}
        </button>
      </div>
    </form>
  );
}

// ライブクイズに参加 (students): the code (from the account menu, or already filled in from a
// /live/CODE link and checked at once), then the class nickname if the student has none, then
// join. onJoined({ quizId, state }) once in; onClose() for ×.
export default function LiveJoinSheet({ initialCode = "", onJoined, onClose }) {
  const [code, setCode] = useState(initialCode);
  const [step, setStep] = useState("code");
  const [checked, setChecked] = useState(null); // live_quiz_check()'s answer
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const autoRan = useRef(false);

  async function join(clean) {
    const state = await liveQuizJoin(clean);
    onJoined({ quizId: state.quiz_id, state });
  }

  async function submitCode(value = code) {
    const clean = normalizeJoinCode(value);
    setBusy(true); setError(null);
    try {
      const info = await liveQuizCheck(clean);
      if (info.needs_nickname) {
        setChecked({ ...info, code: clean });
        setStep("nickname");
      } else {
        await join(clean);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  // A code from a /live/CODE link is checked straight away.
  useEffect(() => {
    if (autoRan.current || !isJoinCodeShaped(initialCode)) return;
    autoRan.current = true;
    Promise.resolve().then(() => submitCode(initialCode));
  });

  return (
    <SheetFrame titleId="live-join-title" title={t("live.join")} onClose={onClose}>
      <LiveJoinSteps
        step={step} code={code} onCode={(v) => { setCode(v); setError(null); }} busy={busy} error={error}
        onSubmitCode={() => submitCode()}
        className={checked?.class_name}
        onSaveNickname={async (nickname) => {
          await setMyNickname(checked.class_id, nickname);
          await join(checked.code);
        }}
      />
    </SheetFrame>
  );
}
