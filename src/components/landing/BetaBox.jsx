import { colors, btnPrimary } from '../../styles/theme';
import { t } from '../../i18n';
import { betaTextKey } from '../../lib/landing';
import { reduceMotionOn } from '../../lib/settings';
import { bodyText } from './styles';

// さっそく始める: back up to the sign-in box and put the focus on its first button (Google).
function goToLogin() {
  const box = document.getElementById("login");
  if (!box) return;
  box.scrollIntoView({ behavior: reduceMotionOn() ? "auto" : "smooth", block: "center" });
  box.querySelector("button")?.focus({ preventScroll: true });
}

export default function BetaBox({ links }) {
  return (
    <section className="landing-inner landing-section">
      <div style={{ background: colors.surface, border: `2px solid ${colors.gold}`, borderRadius: 20, padding: "28px 24px", display: "grid", gap: 14, justifyItems: "center", textAlign: "center", maxWidth: 760, margin: "0 auto" }}>
        <h2 style={{ fontSize: 22, fontWeight: 700, color: colors.gold, margin: 0 }}>{t("landing.beta.title")}</h2>
        <p style={{ ...bodyText, maxWidth: 600 }}>{t(betaTextKey(links))}</p>
        <button type="button" onClick={goToLogin} style={{ ...btnPrimary, minHeight: 48, padding: "0 28px", borderRadius: 999, fontSize: 16 }}>
          {t("landing.beta.start")}
        </button>
      </div>
    </section>
  );
}
