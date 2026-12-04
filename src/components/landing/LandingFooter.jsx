import { colors, fontDisplay } from '../../styles/theme';
import { t } from '../../i18n';
import LogoMark from '../LogoMark';
import { Wordmark } from '../Header';
import { footerLinks } from '../../lib/landing';
import { CEFRJ_CITATION } from '../../content/aboutPolycards';

// Logo, the pages that exist (LANDING_LINKS) and the CEFR-J credit, which the Wordlist's terms
// require word for word while the Core packs use it.
export default function LandingFooter({ links }) {
  const items = footerLinks(links);
  return (
    <footer className="landing-inner landing-footer" style={{ borderTop: `1px solid ${colors.line}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <LogoMark height={22} />
          <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 18 }}><Wordmark /></span>
        </span>
        {items.map(({ key, href }) => (
          <a key={key} href={href} className="landing-nav-link">{t(`landing.footer.${key}`)}</a>
        ))}
      </div>
      <div style={{ fontSize: 12, lineHeight: 1.7, color: colors.muted, maxWidth: 520 }}>
        <p style={{ margin: 0 }}>{t("about.wordListSource")}: <span lang="en">{CEFRJ_CITATION}</span></p>
        <p style={{ margin: 0 }}>{t("landing.footer.copyright")}</p>
      </div>
    </footer>
  );
}
