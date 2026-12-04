# Supabase Edge Functions

## delete-account

**What it does:** a signed-in student deletes their own Polyvo account from Settings → アカウント → アカウントを削除. The app calls it with `deleteMyAccount()` in `src/lib/api.js`, which uses `supabase.functions.invoke('delete-account', { body: { confirm: 'DELETE' } })`. That call sends the student's sign-in token. Step by step:

1. The function finds out who is calling from that token, never from the body. The body must be exactly `{ "confirm": "DELETE" }`, otherwise it answers 400.
2. It calls `account_deletion_prepare(user)` (from `supabase/polyvo-account-deletion.sql`).
   - Teachers and admins are refused: 403 `{ code: "teacher" }`. Andre deletes those accounts by email.
   - For everyone else it gets the student's card report screenshot paths, and whether they are in a class.
3. It calls `auth.admin.deleteUser(id, false)`. This is a hard delete: every per-user table cascades. The trigger `auth_users_roster_reset` puts the student's roster rows back to "not signed in yet".
4. It removes the screenshot files from the `report-screenshots` bucket. Storage rows can't be deleted with SQL, which is why this is an Edge Function at all. If removing the files fails, it only logs that (with the number of files).
5. It calls `account_deletion_log(in_class, 'app')`, which writes one row with no user data.
6. It answers `{ ok: true }`. If anything else goes wrong it answers 500 `{ code: "failed" }`.

The function's logs never contain an email, a name or a user id.

**Settings:**
- JWT verification is **on** (`verify_jwt: true`).
- Allowed origins (CORS): www.polyvocards.com, polyvocards.com, the Vercel previews (`polycards-….vercel.app`) and localhost.
- The service key comes from `SUPABASE_SERVICE_ROLE_KEY` (legacy). If that isn't set, it uses the first key in `SUPABASE_SECRET_KEYS` (the new API keys). Supabase provides both, and `SUPABASE_URL`, to every Edge Function. There are no secrets to add by hand.

**Order:**
1. Run `supabase/polyvo-account-deletion.sql` in the SQL editor.
2. Run `supabase/check-account-deletion.sql` (every row PASS).
3. Deploy this function.
4. Merge the app code.

Until the function is deployed, the アカウントを削除 button shows 削除できませんでした.

**How to deploy (no CLI):** `index.ts` is one self-contained file (its only import is `npm:@supabase/supabase-js@2`, no local files). Ask Claude in chat to deploy it with the Supabase connector:
- `deploy_edge_function`
- name `delete-account`
- entrypoint `index.ts`
- `verify_jwt: true`
- the file's contents

If the button answers 401 and the function's logs show nothing (the gateway refused the token, which can happen on projects using the new JWT signing keys), deploy it again with `verify_jwt: false`. That is still safe: the function checks the token itself with `auth.getUser(token)` and only ever deletes the caller.

After any change to the file, deploy it again the same way. With the CLI it would be `supabase functions deploy delete-account`.

**Test:** `deleteAccountFunction.test.js` (run by `npm test`) reads the source and checks:
- the confirmation;
- the order: prepare → delete → files → log;
- the teacher answer;
- the key variables;
- CORS;
- that nothing about the person is logged.
