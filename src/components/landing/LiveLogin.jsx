import { useEffect } from 'react';
import { colors, fontDisplay } from '../../styles/theme';
import { themes, themeVars } from '../../themes';
import { t } from '../../i18n';
import { LANDING_LINKS, clearChunkReload, sessionStore } from '../../lib/landing';
import LogoMark from '../LogoMark';
import { Wordmark } from '../Header';
import LoginScreen from '../LoginScreen';

// A signed-out student opened the teacher's live quiz link (/live/CODE): only the sign-in box, never
// the whole landing page in the middle of a lesson. After sign-in the usual join pop-up opens.
export default function LiveLogin({ login, links = LANDING_LINKS }) {
  useEffect(() => { clearChunkReload(sessionStore()); }, []);
  return (
    <div className="landing landing-live" style={themeVars(themes.midnight)}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
        <LogoMark height={34} />
        <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 28 }}><Wordmark /></span>
      </span>
      <p style={{ color: colors.text, fontSize: 16, fontWeight: 700, lineHeight: 1.6, margin: 0, textAlign: "center" }}>{t("landing.liveLogin")}</p>
      <LoginScreen {...login} links={links} />
    </div>
  );
}
