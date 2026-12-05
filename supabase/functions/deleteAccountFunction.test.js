// The delete-account Edge Function (Deno) can't run under vitest, so this reads its source and
// checks the rules that matter: the confirmation, the order (prepare → hard delete → files → log),
// the teacher refusal, and that nothing about the person is logged.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('./delete-account/index.ts', import.meta.url), 'utf8');
const code = src.split('\n').filter((line) => !line.trim().startsWith('//')).join('\n');

describe('delete-account Edge Function', () => {
  it('is one self-contained file (no local imports)', () => {
    const imports = [...code.matchAll(/^import .* from ["'](.+)["'];?$/gm)].map((m) => m[1]);
    expect(imports).toEqual(['npm:@supabase/supabase-js@2']);
  });

  it('only accepts POST with { confirm: "DELETE" }', () => {
    expect(code).toContain('req.method !== "POST"');
    expect(code).toContain('body?.confirm !== "DELETE"');
  });

  it('works out who is calling from the token, never from the body', () => {
    expect(code).toContain('admin.auth.getUser(token)');
    expect(code).not.toMatch(/body\?\.(user|id|email)/);
  });

  it('prepares, hard-deletes, then removes the files, then logs', () => {
    const order = [
      'rpc("account_deletion_prepare"',
      'auth.admin.deleteUser(userId, false)',
      'storage.from("report-screenshots").remove(paths)',
      'rpc("account_deletion_log"',
    ].map((s) => code.indexOf(s));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('answers a teacher account with 403 { code: "teacher" }', () => {
    expect(code).toContain('includes("teacher_account")');
    expect(code).toContain('json({ code: "teacher" }, 403, origin)');
  });

  it('uses the legacy service role key or the new secret keys', () => {
    expect(code).toContain('Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")');
    expect(code).toContain('Deno.env.get("SUPABASE_SECRET_KEYS")');
  });

  it('never logs an email, a name or the user id', () => {
    const logs = [...code.matchAll(/console\.(?:error|log|warn)\(([^;]*)\);/g)].map((m) => m[1]);
    expect(logs.length).toBeGreaterThan(0);
    for (const line of logs) expect(line).not.toMatch(/userId|email|user_metadata|full_name|\buser\b/);
    const logErrorCalls = [...code.matchAll(/logError\(([^;]*)\);/g)].map((m) => m[1]);
    for (const line of logErrorCalls) expect(line).not.toMatch(/userId|email|userData/);
  });

  it('allows the live site, the Vercel previews and localhost', () => {
    const allowed = ['https://www.polyvocards.com', 'https://polycards-git-feature-x-est1985a.vercel.app', 'http://localhost:5173'];
    const patterns = [...src.matchAll(/^\s*\/(\^.*\$)\/,/gm)].map((m) => new RegExp(m[1]));
    for (const origin of allowed) expect(patterns.some((re) => re.test(origin))).toBe(true);
    expect(patterns.some((re) => re.test('https://evil.example'))).toBe(false);
    expect(patterns.some((re) => re.test('https://polycards.vercel.app.evil.example'))).toBe(false);
  });
});
