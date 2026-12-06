import { useEffect } from 'react';
import { themes, themeVars } from '../../themes';
import { LANDING_LINKS, clearChunkReload, sessionStore } from '../../lib/landing';
import LowPolyBackdrop from './LowPolyBackdrop';
import LandingHeader from './LandingHeader';
import Hero from './Hero';
import FeatureGrid from './FeatureGrid';
import HowItWorks from './HowItWorks';
import TeachersBand from './TeachersBand';
import BetaBox from './BetaBox';
import LandingFooter from './LandingFooter';
import useScrollMemory from './useScrollMemory';

// What a signed-out visitor sees at www.polyvocards.com: a full-width page (outside the app's shell)
// with the sign-in box in the hero. Always in Midnight colors, whatever theme the device last used.
// login: LoginScreen's props. links: LANDING_LINKS (the tests pass their own).
export default function LandingPage({ lang, onLangChange, login, links = LANDING_LINKS }) {
  useEffect(() => { clearChunkReload(sessionStore()); }, []);
  useScrollMemory(); // Back from /privacy etc. returns to the same spot
  return (
    <div id="top" className="landing" style={themeVars(themes.midnight)}>
      <LowPolyBackdrop />
      <div style={{ position: "relative", zIndex: 1 }}>
        <LandingHeader lang={lang} onLangChange={onLangChange} />
        <main>
          <Hero login={{ ...login, links }} />
          <FeatureGrid />
          <HowItWorks />
          <TeachersBand />
          <BetaBox links={links} />
        </main>
        <LandingFooter links={links} />
      </div>
    </div>
  );
}

