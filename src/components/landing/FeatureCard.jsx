import { colors } from '../../styles/theme';
import { t } from '../../i18n';
import { mockBg, bodyText } from './styles';

// One feature: a 210 px picture slot, then the title and text. The slot shows `image` (a real
// screenshot, e.g. /landing/review.jpg, to come) when given, else the small mock screen (children).
export default function FeatureCard({ title, body, image = null, children }) {
  return (
    <article style={{ background: colors.surface, border: `1px solid ${colors.line}`, borderRadius: 20, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <div
        role="img" aria-label={t("landing.mock.label")}
        style={{ height: 210, background: mockBg, borderBottom: `1px solid ${colors.line}`, display: "flex", alignItems: "center", justifyContent: "center", padding: image ? 0 : 18, boxSizing: "border-box", overflow: "hidden" }}
      >
        {image ? <img src={image} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : children}
      </div>
      <div style={{ padding: "18px 20px 22px", display: "grid", gap: 8 }}>
        <h3 style={{ fontSize: 18, fontWeight: 700, color: colors.text, margin: 0 }}>{title}</h3>
        <p style={{ ...bodyText, fontSize: 14 }}>{body}</p>
      </div>
    </article>
  );
}
