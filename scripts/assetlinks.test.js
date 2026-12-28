// Tests for public/.well-known/assetlinks.json (Digital Asset Links): it lets the Android app
// (android/, package com.polyvocards.app) open www.polyvocards.com full screen without an
// address bar. Run with: npm test
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const links = JSON.parse(readFileSync(new URL('../public/.well-known/assetlinks.json', import.meta.url), 'utf8'));
const SHA256 = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;

describe('assetlinks.json', () => {
  it('trusts the Polyvo Android app for every URL of the site', () => {
    expect(links).toHaveLength(1);
    expect(links[0].relation).toEqual(['delegate_permission/common.handle_all_urls']);
    expect(links[0].target).toMatchObject({ namespace: 'android_app', package_name: 'com.polyvocards.app' });
  });

  it('lists only real SHA-256 fingerprints (no placeholder), no duplicates', () => {
    const prints = links[0].target.sha256_cert_fingerprints;
    expect(prints.length).toBeGreaterThan(0);
    for (const print of prints) expect(print, print).toMatch(SHA256);
    expect(new Set(prints).size).toBe(prints.length);
  });

  it("matches the upload key's fingerprint in android/twa-manifest.json", () => {
    const twa = JSON.parse(readFileSync(new URL('../android/twa-manifest.json', import.meta.url), 'utf8'));
    const prints = links[0].target.sha256_cert_fingerprints;
    for (const { value } of twa.fingerprints || []) expect(prints).toContain(value);
  });
});

describe('android/twa-manifest.json', () => {
  const twa = JSON.parse(readFileSync(new URL('../android/twa-manifest.json', import.meta.url), 'utf8'));

  it('opens www.polyvocards.com as com.polyvocards.app, with the Custom Tabs fallback', () => {
    expect(twa).toMatchObject({
      packageId: 'com.polyvocards.app', host: 'www.polyvocards.com', name: 'Polyvo', launcherName: 'Polyvo',
      startUrl: '/?app=android', fallbackType: 'customtabs', enableNotifications: false, display: 'standalone',
    });
    expect(twa.features?.playBilling?.enabled ?? false).toBe(false);
    expect(twa.features?.locationDelegation?.enabled ?? false).toBe(false);
  });

  it('uses Midnight (#15122b) for every bar and the splash', () => {
    for (const key of ['themeColor', 'themeColorDark', 'navigationColor', 'navigationColorDark', 'backgroundColor']) {
      expect(twa[key].toLowerCase(), key).toBe('#15122b');
    }
  });

  it('keeps the signing key outside the repo, with no user name or password in the file', () => {
    expect(twa.signingKey.path).toBe('../../polyvo-keys/polyvo-upload.keystore');
    const text = JSON.stringify(twa).toLowerCase();
    expect(text).not.toMatch(/\/users\/|password/);
  });
});
