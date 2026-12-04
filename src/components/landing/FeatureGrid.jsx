import { colors } from '../../styles/theme';
import { t } from '../../i18n';
import FeatureCard from './FeatureCard';
import MockLevelLadder from './MockLevelLadder';
import MockPackOpen from './MockPackOpen';
import MockCourse from './MockCourse';
import MockAnswerModes from './MockAnswerModes';
import MockPolyavatars from './MockPolyavatars';
import MockMatchRush from './MockMatchRush';
import { sectionLabel, sectionTitle, pill } from './styles';

// Each feature's mock screen. To show a real screenshot instead, give the entry an `image`
// (e.g. image: "/landing/review.jpg" in public/landing/).
const FEATURES = [
  { id: "f1", Mock: MockLevelLadder },
  { id: "f2", Mock: MockPackOpen },
  { id: "f3", Mock: MockCourse },
  { id: "f4", Mock: MockAnswerModes },
  { id: "f5", Mock: MockPolyavatars },
  { id: "f6", Mock: MockMatchRush },
];
const EXTRAS = [1, 2, 3, 4, 5, 6];

export default function FeatureGrid() {
  return (
    <section id="features" className="landing-inner landing-section">
      <p style={sectionLabel(colors.accentText)}>{t("landing.features.label")}</p>
      <h2 style={sectionTitle}>{t("landing.features.title")}</h2>
      <div className="landing-features">
        {FEATURES.map(({ id, Mock, image }) => (
          <FeatureCard key={id} title={t(`landing.${id}.title`)} body={t(`landing.${id}.body`)} image={image}>
            <Mock />
          </FeatureCard>
        ))}
      </div>
      <ul aria-label={t("landing.extras.label")} style={{ listStyle: "none", padding: 0, margin: "28px 0 0", display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
        {EXTRAS.map((n) => (
          <li key={n} style={{ ...pill(colors.line), color: colors.muted, fontSize: 14, fontWeight: 600, padding: "8px 16px", whiteSpace: "normal" }}>{t(`landing.extras.${n}`)}</li>
        ))}
      </ul>
    </section>
  );
}
