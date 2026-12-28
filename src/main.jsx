import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { applyTheme, getTheme } from './themes.js'
import { loadThemeCache, loadReduceMotion, applyReduceMotion, loadLang, applyLang, devThemeOverride, loadSfx } from './lib/settings.js'
import { isHwLettersPath, isHwTestPath } from './handwriting/config.js'
import HwTestRoot from './handwriting/HwTestRoot.jsx'
import { liveCodeFromPath, saveLiveCode } from './lib/liveQuiz.js'
import { setSfxEnabled, unlockSfx } from './lib/sfx.js'
import { isAndroidApp, rememberAndroidApp, withoutAppParam } from './lib/platform.js'
import { noteSignInReturn } from './lib/backGuard.js'

// Before the first screen draws: the theme saved on this device (a copy of the account's theme,
// so it doesn't flash Midnight first; App applies the account's theme once gacha_status arrives)
// the カードの動きを減らす switch and the language (言語 / Language). In development only, ?theme=pizza in
// the URL tries a theme.
let storage = null
try { storage = window.localStorage } catch { /* blocked site data */ }
applyTheme(getTheme(devThemeOverride() || loadThemeCache(storage)))
applyReduceMotion(loadReduceMotion(storage))
applyLang(loadLang(storage))
setSfxEnabled(loadSfx(storage))

// 効果音: iPad only lets a page make sound after a tap, and suspends it again after the app was in
// the background, so every tap / key (re)starts the sound engine (nothing when it already runs or
// the switch is off).
for (const type of ['pointerup', 'touchend', 'keydown']) {
  document.addEventListener(type, unlockSfx, { capture: true, passive: true })
}

// Opened from the Android app (start URL /?app=android, or Chrome's android-app:// referrer):
// remember it for this tab (isAndroidApp() in lib/platform.js; nothing uses it yet) and take
// ?app=android out of the address. Before the live-code check, which replaces the address too.
{
  let tabStorage = null
  try { tabStorage = window.sessionStorage } catch { /* blocked site data */ }
  rememberAndroidApp(tabStorage, { search: location.search, referrer: document.referrer })
  const cleaned = withoutAppParam(location.href)
  if (cleaned) history.replaceState(history.state, '', cleaned)
  // Back from Google sign-in inside the app: App then keeps back from returning to Google's pages
  // (lib/backGuard.js). Checked here, while the address still holds the token.
  noteSignInReturn({ androidApp: isAndroidApp(tabStorage), href: location.href })
}

// /live/ABC234 (the QR code on the teacher's screen): keep the code for this tab and show the
// normal address, so signing in (which comes back to the front page) still lands in the quiz.
const liveCode = liveCodeFromPath(location.pathname)
if (liveCode) {
  let tabStorage = null
  try { tabStorage = window.sessionStorage } catch { /* blocked site data */ }
  saveLiveCode(tabStorage, liveCode)
  history.replaceState(history.state, '', '/')
}

// iPad Safari / Chrome only show :active (the press feedback in index.css) for a finger when a
// touchstart listener exists; an empty passive one is enough and never slows scrolling.
document.addEventListener('touchstart', () => {}, { passive: true })

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* /hw-test: hidden handwriting test page; /hw-letters: every letter-practice guide */}
    {isHwTestPath(location.pathname) ? <HwTestRoot />
      : isHwLettersPath(location.pathname) ? <HwTestRoot page="letters" />
      : <App />}
  </StrictMode>,
)
