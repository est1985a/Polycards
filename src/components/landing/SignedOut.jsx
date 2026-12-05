import LandingPage from './LandingPage';
import LiveLogin from './LiveLogin';
import DeleteAccountPage from './DeleteAccountPage';
import LegalPage from './LegalPage';

// The lazy-loaded signed-out screens (App: React.lazy), so signed-in students never download them.
// mode: 'landing' | 'login' (authScreen() in src/lib/landing.js), or a public page also shown to a
// signed-in visitor: 'deleteAccount' (/delete-account) or 'privacy' / 'terms' (/privacy, /terms).
export default function SignedOut({ mode, ...props }) {
  if (mode === "deleteAccount") return <DeleteAccountPage {...props} />;
  if (mode === "privacy" || mode === "terms") return <LegalPage doc={mode} lang={props.lang} onLangChange={props.onLangChange} />;
  return mode === "login" ? <LiveLogin {...props} /> : <LandingPage {...props} />;
}
