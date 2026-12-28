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

});
