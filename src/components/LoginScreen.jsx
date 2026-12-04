import { useState } from 'react';
import { colors, btnGhost, btnLink, fontBody, mix, tintDark, googleButton } from '../styles/theme';
import { t, tx } from '../i18n';
import { LANDING_LINKS, showTerms } from '../lib/landing';

// The sign-in box, placed by the landing page (and alone for a live quiz link, see LiveLogin.jsx).
// Its text follows the landing page's language (login.* keys).

const inputStyle = {
  width: "100%", boxSizing: "border-box", minHeight: 44, padding: "10px 12px",
  borderRadius: 8, border: `1px solid ${colors.line}`, background: colors.surface2,
  color: colors.text, fontFamily: fontBody, fontSize: 16,
};
const labelStyle = { display: "grid", gap: 6, textAlign: "left", fontSize: 13, color: colors.muted };

// Typing helpers that would change a username or password on an iPad are switched off.
const noAutoFix = { autoCapitalize: "off", autoCorrect: "off", spellCheck: false };

// Google's "light" sign-in button (branding guidelines: white fill, 1 px gray border, near-black text,
// the standard four-color G, never recolored). Padding 12 / 10 / 12 px as Google specifies.
function GoogleButton({ onClick }) {
  return (
    <button
      type="button" onClick={onClick}
      style={{
        display: "flex", alignItems: "center", justifyContent: "center", gap: 10, width: "100%", minHeight: 48,
        padding: "0 12px", borderRadius: 999, border: `1px solid ${googleButton.border}`,
        background: googleButton.fill, color: googleButton.text, fontFamily: fontBody, fontSize: 15,
        fontWeight: 600, lineHeight: "20px", cursor: "pointer",
      }}
    >
      <img src="/google-g.svg" alt="" width={20} height={20} style={{ flexShrink: 0 }} />
      <span>{t("login.google")}</span>
    </button>
  );
}

// initialOpen only lets the tests see the test-login form (they can't tap the link).
// notice = { title, body } (oauthNotice() in login.js): a Google sign-in that came back with an
// error, e.g. it ran out of time. Shown calmly in gold above the Google button, not as a red error.
// error = text (authErrorText() in login.js). links: LANDING_LINKS (the tests pass their own).
export default function LoginScreen({ error, notice, onGoogleLogin, onPasswordLogin, initialOpen = false, links = LANDING_LINKS }) {
  const [open, setOpen] = useState(initialOpen);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const canSubmit = !busy && username.trim() !== "" && password !== "";

  async function handleSubmit(e) {
    e.preventDefault(); // Enter in either box submits the form
    if (!canSubmit) return;
    setBusy(true);
    try {
      await onPasswordLogin(username, password);
    } finally {
      setBusy(false);
    }
  }

  // Sign-in methods, top to bottom. Another method later = one more entry here.
  const providers = [<GoogleButton key="google" onClick={onGoogleLogin} />];
  const linkStyle = { color: colors.text, textDecoration: "underline" };

  return (
    <div
      id="login"
      style={{
        background: colors.surface, border: `1px solid ${colors.line}`, borderRadius: 20, padding: "26px 24px",
        maxWidth: 440, width: "100%", boxSizing: "border-box", textAlign: "center", display: "grid", gap: 14,
        boxShadow: `0 18px 48px ${mix(colors.bg, tintDark, 40)}`,
      }}
    >
      <h2 style={{ fontSize: 19, color: colors.text, margin: 0 }}>{t("login.title")}</h2>
      {notice && (
        <div
          role="alert"
          style={{
            border: `2px solid ${colors.gold}`, borderRadius: 12, padding: "12px 14px",
            background: colors.surface2, textAlign: "left", display: "grid", gap: 6,
          }}
        >
          <p style={{ color: colors.gold, fontWeight: 700, fontSize: 15, margin: 0 }}>{notice.title}</p>
          <p style={{ color: colors.text, fontSize: 14, lineHeight: 1.6, margin: 0 }}>{notice.body}</p>
        </div>
      )}
      {error && <p style={{ color: colors.danger, fontSize: 13, margin: 0 }}>{error}</p>}
      <div style={{ display: "grid", gap: 10 }}>{providers}</div>
      <p style={{ color: colors.muted, fontSize: 13, lineHeight: 1.6, margin: 0 }}>{t("login.note")}</p>
      {showTerms(links) && (
        <p style={{ color: colors.muted, fontSize: 12, lineHeight: 1.6, margin: 0 }}>
          {tx("login.terms", {
            terms: <a href={links.terms} style={linkStyle}>{t("login.termsLink")}</a>,
            privacy: <a href={links.privacy} style={linkStyle}>{t("login.privacyLink")}</a>,
          })}
        </p>
      )}

      <button
        type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        style={{ ...btnLink, justifySelf: "center", minHeight: 44 }}
      >
        {t("login.testLogin")}
      </button>

      {open && (
        <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
          <label style={labelStyle}>
            {t("login.username")}
            <input
              type="text" name="username" autoComplete="username" {...noAutoFix}
              value={username} onChange={(e) => setUsername(e.target.value)} style={inputStyle}
            />
          </label>
          <label style={labelStyle}>
            {t("login.password")}
            <input
              type="password" name="password" autoComplete="current-password" {...noAutoFix}
              value={password} onChange={(e) => setPassword(e.target.value)} style={inputStyle}
            />
          </label>
          <button
            type="submit" disabled={!canSubmit}
            style={{ ...btnGhost, width: "100%", minHeight: 44, opacity: canSubmit ? 1 : 0.5, cursor: canSubmit ? "pointer" : "default" }}
          >
            {busy ? t("login.submitting") : t("login.submit")}
          </button>
        </form>
      )}
    </div>
  );
}
