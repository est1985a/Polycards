import { colors } from '../../styles/theme';
import { t, tx } from '../../i18n';
import LoginScreen from '../LoginScreen';
import IpadMock from './IpadMock';
import { pill, bodyText } from './styles';

// Left: the beta badge, heading, intro and the sign-in box. Right: the iPad. On phones they stack in
// that order, so signing in never needs scrolling past the picture.
export default function Hero({ login }) {
  return (
    <section className="landing-inner landing-hero">
      <div style={{ display: "grid", gap: 20, justifyItems: "start" }}>
        <span style={{ ...pill(colors.gold), fontSize: 13, padding: "4px 14px" }}>{t("landing.beta")}</span>
        <h1 className="landing-h1" style={{ lineHeight: 1.25, fontWeight: 700, color: colors.text, margin: 0 }}>
          <span>{t("landing.hero.line1")}</span>
          <span>
            {tx("landing.hero.line2", { em: <span style={{ color: colors.accentText }}>{t("landing.hero.em")}</span> })}
          </span>
        </h1>
        <p style={{ ...bodyText, fontSize: 16, maxWidth: 540 }}>{t("landing.hero.body")}</p>
        <LoginScreen {...login} />
      </div>
      <IpadMock />
    </section>
  );
}
