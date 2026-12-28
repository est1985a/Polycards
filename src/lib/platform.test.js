// Tests for src/lib/platform.js (opened from the Android app?). Run with: npm test
import { describe, it, expect } from 'vitest';
import { detectAndroidApp, rememberAndroidApp, isAndroidApp, withoutAppParam, ANDROID_APP_KEY } from './platform';

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
}
const brokenStorage = {
  getItem: () => { throw new Error('blocked'); },
  setItem: () => { throw new Error('blocked'); },
};

describe('detectAndroidApp', () => {
  it('sees the start URL ?app=android', () => {
    expect(detectAndroidApp({ search: '?app=android' })).toBe(true);
    expect(detectAndroidApp({ search: '?open=settings&app=android' })).toBe(true);
  });

  it("sees the Android app's referrer", () => {
    expect(detectAndroidApp({ referrer: 'android-app://com.polyvocards.app' })).toBe(true);
    expect(detectAndroidApp({ referrer: 'android-app://com.polyvocards.app/' })).toBe(true);
  });

  it('ignores everything else', () => {
    expect(detectAndroidApp()).toBe(false);
    expect(detectAndroidApp({ search: '', referrer: '' })).toBe(false);
    expect(detectAndroidApp({ search: '?app=ios' })).toBe(false);
    expect(detectAndroidApp({ search: '?app=android2' })).toBe(false);
    expect(detectAndroidApp({ referrer: 'https://www.polyvocards.com/' })).toBe(false);
    expect(detectAndroidApp({ referrer: 'android-app://com.google.android.gm/' })).toBe(false);
    expect(detectAndroidApp({ referrer: 'android-app://com.polyvocards.app.fake/' })).toBe(false);
  });
});

describe('rememberAndroidApp / isAndroidApp', () => {
  it('remembers the app for the tab', () => {
    const storage = memoryStorage();
    expect(isAndroidApp(storage)).toBe(false);
    expect(rememberAndroidApp(storage, { search: '?app=android' })).toBe(true);
    expect(storage.getItem(ANDROID_APP_KEY)).toBe('1');
    expect(isAndroidApp(storage)).toBe(true);
    // A later load in the same tab (after Google sign-in) has no ?app=android but keeps the flag.
    expect(rememberAndroidApp(storage, { search: '', referrer: 'https://accounts.google.com/' })).toBe(false);
    expect(isAndroidApp(storage)).toBe(true);
  });

  it('saves nothing for a normal browser visit', () => {
    const storage = memoryStorage();
    rememberAndroidApp(storage, { search: '', referrer: '' });
    expect(storage.getItem(ANDROID_APP_KEY)).toBe(null);
  });

  it('never throws when storage is blocked or missing', () => {
    expect(() => rememberAndroidApp(brokenStorage, { search: '?app=android' })).not.toThrow();
    expect(isAndroidApp(brokenStorage)).toBe(false);
    expect(isAndroidApp(null)).toBe(false);
    expect(rememberAndroidApp(null, { search: '?app=android' })).toBe(true);
  });
});

describe('withoutAppParam', () => {
  it('removes only app=, keeping the path, other parameters and the hash', () => {
    expect(withoutAppParam('https://www.polyvocards.com/?app=android')).toBe('/');
    expect(withoutAppParam('https://www.polyvocards.com/?app=android&open=settings#x')).toBe('/?open=settings#x');
    expect(withoutAppParam('https://www.polyvocards.com/privacy?a=1&app=android')).toBe('/privacy?a=1');
  });

  it('returns null when there is nothing to remove', () => {
    expect(withoutAppParam('https://www.polyvocards.com/')).toBe(null);
    expect(withoutAppParam('https://www.polyvocards.com/?open=settings')).toBe(null);
    expect(withoutAppParam('not a url')).toBe(null);
  });
});
