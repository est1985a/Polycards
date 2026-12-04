// Polyvo: delete-account (Supabase Edge Function, Deno). See supabase/functions/README.md.
//
// A signed-in student deletes their own account (Settings → アカウント → アカウントを削除).
// POST with the user's token (supabase.functions.invoke sends it) and the body { "confirm": "DELETE" }.
//   1. who is calling: auth.getUser(token) on a service-role client
//   2. account_deletion_prepare(user)  (supabase/polyvo-account-deletion.sql): refuses teachers and
//      admins (teacher_account → 403 { code: "teacher" }), returns the card report screenshot
//      paths and whether the student is in a class
//   3. auth.admin.deleteUser (a hard delete): every per-user table cascades; the trigger
//      auth_users_roster_reset puts the student's roster rows back to "not signed in yet"
//   4. remove the screenshot files from the report-screenshots bucket (a failure is only logged)
//   5. account_deletion_log(in_class, 'app'): one row with no user data (a failure is only logged)
//   → { ok: true }; anything else that goes wrong → 500 { code: "failed" }.
// The logs never contain an email, a name or a user id.
//
// Kept as ONE self-contained file (no local imports) so it can be deployed through the Supabase
// connector without the CLI.

import { createClient } from "npm:@supabase/supabase-js@2";

// Pages allowed to call this function from the browser. The real protection is the user's token
// (JWT verification is on, and the function only ever deletes the caller).
const ALLOWED_ORIGINS = [
  /^https:\/\/www\.polyvocards\.com$/,
  /^https:\/\/polyvocards\.com$/,
  /^https:\/\/polycards(-[a-z0-9-]+)?\.vercel\.app$/, // the Vercel previews
  /^http:\/\/localhost(:\d+)?$/,
  /^http:\/\/127\.0\.0\.1(:\d+)?$/,
];

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Vary": "Origin",
  };
  if (origin && ALLOWED_ORIGINS.some((re) => re.test(origin))) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
  });
}

// The service key: the legacy SUPABASE_SERVICE_ROLE_KEY, or (projects on the new API keys) the
// first key in SUPABASE_SECRET_KEYS (a JSON object of name → key).
function serviceKey(): string | null {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const first = Object.values(keys)[0];
    return typeof first === "string" ? first : null;
  } catch {
    return null;
  }
}

// Only the step and the error text: never who.
function logError(step: string, error: unknown) {
  const message = error instanceof Error ? error.message : (error as { message?: string })?.message ?? String(error);
  console.error(`delete-account: ${step} failed: ${message}`);
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (req.method !== "POST") return json({ code: "method_not_allowed" }, 405, origin);

  const url = Deno.env.get("SUPABASE_URL");
  const key = serviceKey();
  if (!url || !key) {
    logError("config", "missing SUPABASE_URL or service key");
    return json({ code: "failed" }, 500, origin);
  }
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  // 1. Who is calling.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ code: "failed" }, 401, origin);
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  const userId = userData?.user?.id;
  if (userError || !userId) {
    logError("getUser", userError ?? "no user");
    return json({ code: "failed" }, 401, origin);
  }

  // The confirmation the app sends; anything else is refused before anything happens.
  let body: { confirm?: unknown } | null = null;
  try { body = await req.json(); } catch { body = null; }
  if (body?.confirm !== "DELETE") return json({ code: "bad_request" }, 400, origin);

  try {
    // 2. Teachers / admins are refused; collect the screenshot paths.
    const { data: prep, error: prepError } = await admin.rpc("account_deletion_prepare", { p_user: userId });
    if (prepError) {
      if ((prepError.message ?? "").includes("teacher_account")) return json({ code: "teacher" }, 403, origin);
      logError("prepare", prepError);
      return json({ code: "failed" }, 500, origin);
    }
    const paths: string[] = Array.isArray(prep?.screenshots)
      ? prep.screenshots.filter((p: unknown): p is string => typeof p === "string" && p.length > 0)
      : [];
    const inClass = prep?.in_class === true;

    // 3. Delete the user (hard delete: shouldSoftDelete = false). The cascades remove the data.
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId, false);
    if (deleteError) {
      logError("deleteUser", deleteError);
      return json({ code: "failed" }, 500, origin);
    }

    // 4. The screenshot files (Storage rows can't be deleted with SQL). Already-gone files are fine.
    if (paths.length > 0) {
      const { error: removeError } = await admin.storage.from("report-screenshots").remove(paths);
      if (removeError) console.error(`delete-account: screenshot removal failed: ${paths.length} files`);
    }

    // 5. One log row (no user data).
    const { error: logRowError } = await admin.rpc("account_deletion_log", {
      p_was_student_in_class: inClass,
      p_source: "app",
    });
    if (logRowError) logError("log", logRowError);

    return json({ ok: true }, 200, origin);
  } catch (error) {
    logError("unexpected", error);
    return json({ code: "failed" }, 500, origin);
  }
});
