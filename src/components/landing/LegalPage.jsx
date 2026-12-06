import { Fragment, useEffect } from 'react';
import { colors, fontBody } from '../../styles/theme';
import { themes, themeVars } from '../../themes';
import { t } from '../../i18n';
import { LANDING_LINKS, clearChunkReload, sessionStore, legalBackTarget, isPlainClick, jumpToSection, legalReturnHref } from '../../lib/landing';
import { legalDoc, effectiveDateLine, inlineParts } from '../../content/legal';
import LowPolyBackdrop from './LowPolyBackdrop';
import LandingHeader from './LandingHeader';
import LandingFooter from './LandingFooter';
import { StickyBackButton } from '../BackButton';
import useScrollMemory from './useScrollMemory';

const body = { color: colors.text, fontSize: 16, lineHeight: 1.8, margin: 0 };
const linkStyle = { color: colors.accentText, fontWeight: 700, overflowWrap: "anywhere" };

// **bold** and [text](url) inside a line of legal text.
export function Inline({ text }) {
  return inlineParts(text).map((part, i) => {
    if (part.href) return <a key={i} href={part.href} style={linkStyle}>{part.text}</a>;
    if (part.bold) return <strong key={i}>{part.text}</strong>;
    return <Fragment key={i}>{part.text}</Fragment>;
  });
}

function Block({ block }) {
  if (block.type === "p") return <p style={body}><Inline text={block.text} /></p>;
  if (block.type === "table") {
    return (
      <div className="legal-table-wrap">
        <table className="legal-table">
          <thead><tr>{block.head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
          <tbody>
            {block.rows.map((row, r) => (
              <tr key={r}>{row.map((cell, c) => (c === 0 ? <th key={c} scope="row"><Inline text={cell} /></th> : <td key={c}><Inline text={cell} /></td>))}</tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  const List = block.type === "ol" ? "ol" : "ul";
  return (
    <List className="legal-list" style={{ ...body, paddingLeft: 26, display: "grid", gap: 6 }}>
      {block.items.map((item, i) => <li key={i}><Inline text={item} /></li>)}
    </List>
  );
}

// /privacy and /terms: the privacy policy and terms of use (src/content/legal.js), open to
// everyone, signed in or out. Always Midnight, like the landing page. doc: 'privacy' | 'terms'.
// 戻る: a real link to "/" (front page signed out, My Deck signed in). A plain click from a Polyvo
// page goes back instead, to where the visitor was (the landing page at its scroll spot, the app).
// Opened from Settings (?from=settings): the link is "/?open=settings" and is always followed, so
// the student lands on Settings whether or not the browser kept the app in memory.
function goBack(e) {
  if (!isPlainClick(e)) return;
  if (e.currentTarget?.getAttribute("href") !== "/") return;
  if (legalBackTarget(document.referrer, window.location.origin, window.history.length) !== 'back') return;
  e.preventDefault();
  window.history.back();
}

// A table-of-contents link: scroll there without adding a history entry (see jumpToSection).
function goToSection(e, id) {
  if (!isPlainClick(e)) return;
  if (jumpToSection(id, document, window.history)) e.preventDefault();
}

export default function LegalPage({ doc, lang, onLangChange, links = LANDING_LINKS, search = typeof window === "undefined" ? "" : window.location.search }) {
  const d = legalDoc(doc, lang);
  const backHref = legalReturnHref(search);
  const pageTitle = t(doc === "terms" ? "legal.termsTitle" : "legal.privacyTitle");
  useEffect(() => { clearChunkReload(sessionStore()); }, []);
  useScrollMemory(); // /terms → /privacy → Back returns to the same spot
  useEffect(() => {
    const before = document.title;
    document.title = `${pageTitle} | Polyvo`;
    return () => { document.title = before; };
  }, [pageTitle]);

  return (
    <div id="top" className="landing" style={themeVars(themes.midnight)} data-legal-page={doc}>
      <LowPolyBackdrop />
      <div style={{ position: "relative", zIndex: 1 }}>
        <LandingHeader lang={lang} onLangChange={onLangChange} nav={false} brandHref="/" />
        <main className="landing-inner landing-section">
          <StickyBackButton href={backHref} label={t("settings.back")} onClick={goBack} style={{ maxWidth: 760, margin: "0 auto 16px" }} />
          <article lang={lang === "en" ? "en" : "ja"} style={{ maxWidth: 760, margin: "0 auto", display: "grid", gap: 28, background: colors.surface, border: `2px solid ${colors.line}`, borderRadius: 20, padding: "28px clamp(18px, 4vw, 40px)", boxSizing: "border-box" }}>
            <header style={{ display: "grid", gap: 10 }}>
              <h1 style={{ margin: 0, fontFamily: fontBody, fontWeight: 700, fontSize: "clamp(24px, 6vw, 34px)", lineHeight: 1.3, color: colors.text, textWrap: "balance" }}>{d.title}</h1>
              <p style={{ margin: 0, fontSize: 14, color: colors.muted }}>{effectiveDateLine(lang)}</p>
              <p style={body}><Inline text={d.intro} /></p>
            </header>

            <nav aria-label={t("legal.tocLabel")} className="legal-toc" style={{ background: colors.surface2, borderRadius: 14, padding: "14px 18px" }}>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 2 }}>
                {d.sections.map((s, i) => (
                  <li key={i}><a href={`#legal-s${i + 1}`} className="legal-toc-link" onClick={(e) => goToSection(e, `legal-s${i + 1}`)}>{s.heading}</a></li>
                ))}
              </ul>
            </nav>

            {d.sections.map((s, i) => (
              <section key={i} id={`legal-s${i + 1}`} tabIndex={-1} className="legal-section" style={{ display: "grid", gap: 12 }}>
                <h2 style={{ margin: 0, fontSize: 21, lineHeight: 1.4, fontWeight: 700, color: colors.text }}>{s.heading}</h2>
                {s.blocks.map((b, j) => <Block key={j} block={b} />)}
              </section>
            ))}
          </article>
        </main>
        <LandingFooter links={links} />
      </div>
    </div>
  );
}
