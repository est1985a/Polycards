import { colors } from '../styles/theme';
import { t } from '../i18n';
import { LANDING_LINKS, legalHref } from '../lib/landing';

// プライバシーポリシー · 利用規約: two quiet links to /privacy and /terms (same tab), for Settings'
// アカウント section and the bottom of the account menu. Not main actions, so small and muted.
// menu: inside the account menu (role="menu"): a group of menuitems instead of a nav landmark.
// from: 'settings' adds ?from=settings, so the page's 戻る comes back to Settings.
export default function LegalLinks({ style, menu = false, from = null }) {
  const link = {
    display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 4px",
    fontSize: 13, color: colors.muted, textDecoration: "underline", textUnderlineOffset: 3,
  };
  const Box = menu ? "div" : "nav";
  const item = menu ? { role: "menuitem" } : {};
  return (
    <Box
      {...(menu ? { role: "group" } : {})} aria-label={t("legal.linksLabel")} data-legal-links=""
      style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0 12px", ...style }}
    >
      <a href={legalHref(LANDING_LINKS.privacy, from)} style={link} {...item}>{t("login.privacyLink")}</a>
      <a href={legalHref(LANDING_LINKS.terms, from)} style={link} {...item}>{t("login.termsLink")}</a>
    </Box>
  );
}
