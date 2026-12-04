import { colors } from '../../styles/theme';
import { t } from '../../i18n';
import MockClassOverview from './MockClassOverview';
import { mockBg, sectionLabel, sectionTitle, bodyText, pill } from './styles';

function CheckIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }}>
      <circle cx="12" cy="12" r="11" fill={colors.accent} />
      <path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke={colors.accentInk} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function TeachersBand() {
  return (
    <section id="teachers" className="landing-band" style={{ background: mockBg, borderTop: `1px solid ${colors.line}`, borderBottom: `1px solid ${colors.line}` }}>
      <div className="landing-inner landing-two">
        <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
          <div>
            <p style={sectionLabel(colors.gold)}>{t("landing.teachers.label")}</p>
            <h2 style={sectionTitle}>{t("landing.teachers.title")}</h2>
          </div>
          <p style={{ ...bodyText, color: colors.text }}>{t("landing.teachers.body")}</p>
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <li key={n} style={{ display: "flex", gap: 10, fontSize: 15, lineHeight: 1.6, color: colors.text }}>
                <CheckIcon />
                <span>{t(`landing.teachers.${n}`)}</span>
              </li>
            ))}
          </ul>
          {/* Not a link yet: it will open /teachers (Schools Phase 4). */}
          <span style={{ ...pill(colors.gold), justifySelf: "start", fontSize: 14, padding: "10px 18px", whiteSpace: "normal", opacity: 0.75 }}>
            {t("landing.teachers.guide")}
          </span>
        </div>
        <MockClassOverview />
      </div>
    </section>
  );
}
