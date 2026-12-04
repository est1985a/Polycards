import LandingPage from './LandingPage';
import LiveLogin from './LiveLogin';

// The lazy-loaded signed-out screens (App: React.lazy), so signed-in students never download them.
// mode: 'landing' | 'login' (authScreen() in src/lib/landing.js).
export default function SignedOut({ mode, ...props }) {
  return mode === "login" ? <LiveLogin {...props} /> : <LandingPage {...props} />;
}
