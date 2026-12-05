import LandingPage from './LandingPage';
import LiveLogin from './LiveLogin';
import DeleteAccountPage from './DeleteAccountPage';

// The lazy-loaded signed-out screens (App: React.lazy), so signed-in students never download them.
// mode: 'landing' | 'login' (authScreen() in src/lib/landing.js), or 'deleteAccount' (the public
// /delete-account page, also shown to a signed-in visitor).
export default function SignedOut({ mode, ...props }) {
  if (mode === "deleteAccount") return <DeleteAccountPage {...props} />;
  return mode === "login" ? <LiveLogin {...props} /> : <LandingPage {...props} />;
}
