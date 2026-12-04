import { colors, fontDisplay, fontBody } from '../../styles/theme';
import { t } from '../../i18n';
import LogoMark from '../LogoMark';
import { Wordmark } from '../Header';

// 日本語 | English: the same device language setting as the app (settings.js), so a visitor who
// picks English and signs in gets the app in English. Both labels are the same in every language.
export function LangSwitch({ lang, onChange }) {
  const choices = [["ja", t("settings.languageJa")], ["en", t("settings.languageEn")]];
  return (
    <div
      role="group" aria-label={t("settings.language")} className="landing-lang"
      style={{ display: "inline-flex", padding: 3, borderRadius: 999, border: `1px solid ${colors.line}`, background: colors.surface }}
    >
      {choices.map(([code, label]) => {
        const selected = code === lang;
        return (
          <button
            key={code} type="button" lang={code} aria-pressed={selected} onClick={() => onChange(code)}
            style={{
              minHeight: 44, minWidth: 44, padding: "0 14px", borderRadius: 999, border: "none", cursor: "pointer",
              fontFamily: fontBody, fontSize: 14, fontWeight: 700,
              background: selected ? colors.surface2 : "transparent",
              color: selected ? colors.text : colors.muted,
            }}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

const NAV = [["features", "landing.nav.features"], ["how", "landing.nav.how"], ["teachers", "landing.nav.teachers"]];

// Logo (back to the top), the section links and the language switch. On phones the links move to
// a second row (.landing-nav in index.css). Other pages (/delete-account): nav={false} and the logo
// goes to the front page (brandHref "/").
export default function LandingHeader({ lang, onLangChange, nav = true, brandHref = "#top" }) {
  return (
    <header className="landing-inner landing-header">
      <a
        href={brandHref} className="landing-brand"
        style={{ display: "inline-flex", alignItems: "center", gap: 10, minHeight: 44, textDecoration: "none" }}
      >
        <LogoMark height={30} />
        <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 24, letterSpacing: "0.02em" }}><Wordmark /></span>
      </a>
      {nav && (
        <nav aria-label={t("landing.nav.label")} className="landing-nav">
          {NAV.map(([id, key]) => (
            <a key={id} href={`#${id}`} className="landing-nav-link">{t(key)}</a>
          ))}
        </nav>
      )}
      {!nav && <span aria-hidden="true" style={{ flex: "1 1 0" }} />}
      <LangSwitch lang={lang} onChange={onLangChange} />
    </header>
  );
}
