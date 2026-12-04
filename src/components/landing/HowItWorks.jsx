import { colors, fontDisplay } from '../../styles/theme';
import { t } from '../../i18n';
import { sectionLabel, sectionTitle, bodyText } from './styles';

const STEPS = [
  { n: 1, fill: colors.accent, ink: colors.accentInk },
  { n: 2, fill: colors.danger, ink: colors.dangerInk },
  { n: 3, fill: colors.gold, ink: colors.bg },
];

export default function HowItWorks() {
  return (
    <section id="how" className="landing-inner landing-section">
      <p style={sectionLabel(colors.danger)}>{t("landing.how.label")}</p>
      <h2 style={sectionTitle}>{t("landing.how.title")}</h2>
      <ol className="landing-steps" style={{ listStyle: "none", padding: 0 }}>
        {STEPS.map(({ n, fill, ink }) => (
          <li key={n} style={{ background: colors.surface, border: `1px solid ${colors.line}`, borderRadius: 20, padding: 22, display: "grid", gap: 10, alignContent: "start" }}>
            <span aria-hidden="true" style={{ width: 44, height: 44, borderRadius: 12, background: fill, color: ink, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: fontDisplay, fontWeight: 700, fontSize: 22 }}>{n}</span>
            <h3 style={{ fontSize: 18, fontWeight: 700, color: colors.text, margin: 0 }}>{t(`landing.how.${n}.title`)}</h3>
            <p style={{ ...bodyText, fontSize: 14 }}>{t(`landing.how.${n}.body`)}</p>
          </li>
        ))}
      </ol>
      <p style={{ ...bodyText, fontSize: 14, textAlign: "center", marginTop: 24 }}>{t("landing.how.science")}</p>
    </section>
  );
}
