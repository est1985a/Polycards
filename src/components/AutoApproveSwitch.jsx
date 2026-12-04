import { useState } from 'react';
import { colors } from '../styles/theme';
import { ConfirmLine } from './ClassPage';
import ToggleSwitch from './ToggleSwitch';
import { t } from '../i18n';

// 同じドメインの先生を自動で承認 (the school page for school admins, and Polyvo管理): the switch, the
// warning (always shown, gold), and when switching ON an inline confirm first (students on the same
// domain could otherwise become teachers). Switching OFF runs at once.
// on: the current value; busy: a save is running; onChange(next): saves it.
// initialConfirming: start with the confirm open (tests, which can't tap).
export default function AutoApproveSwitch({ on, busy = false, onChange, fontSize = 15, initialConfirming = false }) {
  const [confirming, setConfirming] = useState(initialConfirming);
  return (
    <div data-auto-approve="" style={{ display: "grid", gap: 4 }}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={busy || confirming}
        onClick={() => (on ? onChange(false) : setConfirming(true))}
        style={{
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44, padding: "0 4px",
          background: "transparent", border: "none", cursor: "pointer", fontSize, fontWeight: 700, color: colors.text, textAlign: "left",
        }}
      >
        <span>{t("school.autoApprove")}</span>
        <ToggleSwitch on={on} />
      </button>
      <span data-auto-approve-note="" style={{ fontSize: 13, fontWeight: 700, color: colors.gold }}>{t("school.autoApproveNote")}</span>
      {confirming && !on && (
        <ConfirmLine
          text={t("school.autoApproveConfirm")}
          yesLabel={t("school.autoApproveYes")}
          busy={busy}
          onCancel={() => setConfirming(false)}
          onYes={() => { setConfirming(false); onChange(true); }}
        />
      )}
    </div>
  );
}
