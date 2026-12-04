import { Component } from 'react';
import { colors, btnPrimary } from '../../styles/theme';
import { themes, themeVars } from '../../themes';
import { t } from '../../i18n';
import { chunkErrorAction } from '../../lib/landing';

// The sign-in box lives in the lazy landing chunk, so if that file can't load (an old tab after a new
// deploy, a flaky connection) nobody could sign in. Reload the page once; if it fails again, show a
// message with a reload button (chunkErrorAction() keeps it from looping).
export function LoadFailed() {
  return (
    <div className="landing landing-live" style={themeVars(themes.midnight)} role="alert">
      <p style={{ color: colors.text, fontSize: 16, margin: 0 }}>{t("landing.loadFailed")}</p>
      <button type="button" onClick={() => window.location.reload()} style={{ ...btnPrimary, minHeight: 48, borderRadius: 999, padding: "0 28px" }}>
        {t("landing.reload")}
      </button>
    </div>
  );
}

export default class LandingBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false, showMessage: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error(error);
    let storage = null;
    try { storage = window.sessionStorage; } catch { /* storage blocked */ }
    if (chunkErrorAction(storage) === "reload") window.location.reload();
    else this.setState({ showMessage: true });
  }

  render() {
    if (this.state.showMessage) return <LoadFailed />;
    if (this.state.failed) return this.props.fallback ?? null; // reloading
    return this.props.children;
  }
}
