// Where Polyvo is running. For now only: was it opened from the Android app (the Trusted Web
// Activity in android/, package com.polyvocards.app)? Nothing in the UI uses it yet; it is
// needed later for Google Play Billing and for hiding "install this app" hints.
//
// The Android app opens /?app=android (startUrl in android/twa-manifest.json), and Chrome gives a
// page opened by the app the referrer android-app://com.polyvocards.app (which also covers a
// verified link such as /live/CODE, where the start URL isn't used). main.jsx remembers it in
// sessionStorage (for this tab, so it survives the Google sign-in round trip) and removes
// ?app=android from the address. Pure except for the storage passed in; never throws.

export const ANDROID_PACKAGE = 'com.polyvocards.app';
export const ANDROID_APP_KEY = 'polycards.androidApp';  // sessionStorage: '1' = opened from the app
const APP_PARAM = 'app';

// True when this page load came from the Android app.
export function detectAndroidApp({ search = '', referrer = '' } = {}) {
  let fromParam = false;
  try { fromParam = new URLSearchParams(search).get(APP_PARAM) === 'android'; } catch { /* bad search */ }
  const ref = String(referrer || '');
  const fromReferrer = ref === `android-app://${ANDROID_PACKAGE}` || ref.startsWith(`android-app://${ANDROID_PACKAGE}/`);
  return fromParam || fromReferrer;
}

// Saves the flag when this load came from the app (a later load in the same tab keeps it).
export function rememberAndroidApp(storage, info) {
  if (!detectAndroidApp(info)) return false;
  try { storage?.setItem(ANDROID_APP_KEY, '1'); } catch { /* storage blocked */ }
  return true;
}

// Was Polyvo opened from the Android app in this tab?
export function isAndroidApp(storage) {
  try { return storage?.getItem(ANDROID_APP_KEY) === '1'; } catch { return false; }
}

// The address without ?app=… (other parameters and the hash kept); null when there is none,
// so main.jsx only rewrites the address when it has to.
export function withoutAppParam(href) {
  let url;
  try { url = new URL(href); } catch { return null; }
  if (!url.searchParams.has(APP_PARAM)) return null;
  url.searchParams.delete(APP_PARAM);
  return `${url.pathname}${url.search}${url.hash}`;
}
