import { useEffect, useRef, useState } from 'react';
import { colors, btnPrimary } from '../../styles/theme';
import { themes, themeVars } from '../../themes';
import { t, tx } from '../../i18n';
import { LANDING_LINKS, clearChunkReload, sessionStore } from '../../lib/landing';
import { DELETE_CONTACT_EMAIL } from '../../lib/accountDeletion';
import { reduceMotionOn } from '../../lib/settings';
import LowPolyBackdrop from './LowPolyBackdrop';
import LandingHeader from './LandingHeader';
import LandingFooter from './LandingFooter';
import LoginScreen from '../LoginScreen';
import { bodyText, sectionTitle } from './styles';

function Block({ title, children }) {
  return (
    <section style={{ display: "grid", gap: 10 }}>
      <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: colors.text }}>{title}</h2>
      {children}
    </section>
  );
}

// /delete-account: how to delete a Polyvo account, open to everyone (Google Play asks for a web
// page). Always Midnight, like the landing page. ログインして削除する calls onStart() (App remembers
// the wish for this tab and, when signed in, opens Settings with the delete sheet); signed out, it
// also shows the sign-in box under the button.
// signedIn: someone is signed in on this device. login: LoginScreen's props.
export default function DeleteAccountPage({ lang, onLangChange, login, signedIn = false, onStart = () => {}, links = LANDING_LINKS }) {
  const [showLogin, setShowLogin] = useState(false);
  const loginRef = useRef(null);
  useEffect(() => { clearChunkReload(sessionStore()); }, []);
  // The sign-in box just appeared: bring it into view and put the focus on its first button.
  useEffect(() => {
    if (!showLogin) return;
    const box = loginRef.current;
    box?.scrollIntoView?.({ behavior: reduceMotionOn() ? "auto" : "smooth", block: "center" });
    box?.querySelector("button")?.focus({ preventScroll: true });
  }, [showLogin]);

  const start = () => {
    onStart();
    if (!signedIn) setShowLogin(true);
  };
  const mail = <a href={`mailto:${DELETE_CONTACT_EMAIL}`} style={{ color: colors.accentText, fontWeight: 700 }}>{DELETE_CONTACT_EMAIL}</a>;

  return (
    <div id="top" className="landing" style={themeVars(themes.midnight)} data-delete-page="">
      <LowPolyBackdrop />
      <div style={{ position: "relative", zIndex: 1 }}>
        <LandingHeader lang={lang} onLangChange={onLangChange} nav={false} brandHref="/" />
        <main className="landing-inner landing-section">
          <div style={{ maxWidth: 720, margin: "0 auto", display: "grid", gap: 28, background: colors.surface, border: `2px solid ${colors.line}`, borderRadius: 20, padding: "28px 24px" }}>
            <h1 style={{ ...sectionTitle, margin: 0 }}>{t("deletePage.title")}</h1>

            <Block title={t("deletePage.howTitle")}>
              <p style={bodyText}>{t("deletePage.how")}</p>
              <div>
                <button type="button" onClick={start} data-delete-start="" style={{ ...btnPrimary, minHeight: 48, padding: "0 28px", borderRadius: 999, fontSize: 16 }}>
                  {t("deletePage.start")}
                </button>
              </div>
              {showLogin && !signedIn && (
                <div ref={loginRef} style={{ display: "flex", justifyContent: "center", paddingTop: 8 }}>
                  <LoginScreen {...login} links={links} />
                </div>
              )}
            </Block>

            <Block title={t("deletePage.whatTitle")}>
              <ul style={{ ...bodyText, paddingLeft: 22, display: "grid", gap: 6 }}>
                <li>{t("deletePage.what1")}</li>
                <li>{t("deletePage.what2")}</li>
                <li>{t("deletePage.what3")}</li>
              </ul>
            </Block>

            <Block title={t("deletePage.contactTitle")}>
              <p style={bodyText}>{tx("deletePage.contact", { email: mail })}</p>
            </Block>
          </div>
        </main>
        <LandingFooter links={links} />
      </div>
    </div>
  );
}
