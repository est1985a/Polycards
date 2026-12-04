// Account deletion (Settings → アカウント → アカウントを削除, and the public /delete-account page).
// Pure helpers; the deletion itself is the Edge Function delete-account (deleteMyAccount() in api.js).

// Teachers and admins can't delete their account in the app (Andre deletes them by email): the
// teacher check, a pending or approved school membership, or the platform admin.
// my_school_status() returns a membership only while it is pending or approved, the same rule as
// account_deletion_prepare in supabase/polyvo-account-deletion.sql.
export function isTeacherAccount({ isTeacher = false, schoolStatus = null } = {}) {
  if (isTeacher) return true;
  if (schoolStatus?.is_platform_admin) return true;
  return ['pending', 'approved'].includes(schoolStatus?.membership?.status);
}

// What will be lost, as i18n keys with their numbers ({ key, vars }). A number the app doesn't
// have yet (still loading) gives the line without it.
// cards: the student's cards (both directions); rank: the Rank; avatars: Polyavatars owned.
export function lossLines({ cards = null, rank = null, avatars = null } = {}) {
  const known = (n) => Number.isFinite(n) && n >= 0;
  return [
    known(cards) ? { key: 'deleteAccount.lossCards', vars: { n: cards, count: cards } } : { key: 'deleteAccount.lossCardsNoCount' },
    known(rank) ? { key: 'deleteAccount.lossRank', vars: { n: rank } } : { key: 'deleteAccount.lossRankNoCount' },
    known(avatars) ? { key: 'deleteAccount.lossAvatars', vars: { n: avatars, count: avatars } } : { key: 'deleteAccount.lossAvatarsNoCount' },
    { key: 'deleteAccount.lossStudy' },
    { key: 'deleteAccount.lossClasses' },
  ];
}

// The app's own keys in a Storage (localStorage / sessionStorage): everything starting with
// polycards. or polyvo. (the theme cache polycards.theme included). Supabase's own sign-in key is
// left to supabase.auth.signOut().
const APP_PREFIXES = ['polycards.', 'polyvo.'];
export function appStorageKeys(storage) {
  const keys = [];
  try {
    for (let i = 0; i < (storage?.length ?? 0); i++) {
      const key = storage.key(i);
      if (key && APP_PREFIXES.some((p) => key.startsWith(p))) keys.push(key);
    }
  } catch { /* storage blocked */ }
  return keys;
}

export function clearAppStorage(...storages) {
  for (const storage of storages) {
    for (const key of appStorageKeys(storage)) {
      try { storage.removeItem(key); } catch { /* storage blocked */ }
    }
  }
}

// The delete button: runs the deletion and says what the sheet shows next.
// → { phase: 'done' } | { phase: 'teacher' } | { phase: 'form', error: 'deleteAccount.failed' }
export async function runDeletion(deleteAccount) {
  try {
    await deleteAccount();
    return { phase: 'done', error: null };
  } catch (e) {
    if (e?.code === 'teacher') return { phase: 'teacher', error: null };
    return { phase: 'form', error: 'deleteAccount.failed' };
  }
}

// Supabase's own sign-in entry on this device (sb-<project>-auth-token).
const SUPABASE_AUTH_KEY = /^sb-[a-z0-9]+-auth-token(-code-verifier)?$/;

// After the account is gone (OK, or 5 s after the done message): sign out on this device only
// (the user no longer exists on the server) and forget everything the app kept on the device.
// signOutLocal = () => supabase.auth.signOut({ scope: 'local' }). It still calls the server, which
// answers with an error for a deleted user; supabase-js ignores 401 / 403 / 404 there, but to be
// sure the sign-in entry is also removed here, so the next visit is always signed out.
export async function finishDeletion({ signOutLocal, local = null, session = null }) {
  try {
    const result = await signOutLocal();
    if (result?.error) console.error("Local sign-out after deletion:", result.error.message);
  } catch (e) {
    console.error("Local sign-out after deletion failed:", e?.message);
  }
  clearAppStorage(local, session);
  try {
    for (let i = (local?.length ?? 0) - 1; i >= 0; i--) {
      const key = local.key(i);
      if (key && SUPABASE_AUTH_KEY.test(key)) local.removeItem(key);
    }
  } catch { /* storage blocked */ }
}

// How long the done message stays before the app signs out by itself.
export const DONE_AUTO_CLOSE_MS = 5000;

// The public page /delete-account (vercel.json rewrites it to the app; App shows the page).
export function isDeleteAccountPath(pathname) {
  return pathname === '/delete-account' || pathname === '/delete-account/';
}

// サインインして削除する on that page: remembered for this tab (sessionStorage) through the Google
// sign-in, which comes back to the front page; once signed in App opens Settings with the delete
// sheet and forgets it (take = read once and remove).
export const DELETE_INTENT_KEY = 'polycards.deleteAccount';
export function saveDeleteIntent(storage) {
  try { storage?.setItem(DELETE_INTENT_KEY, '1'); } catch { /* storage blocked */ }
}
export function takeDeleteIntent(storage) {
  try {
    const wanted = storage?.getItem(DELETE_INTENT_KEY) === '1';
    storage?.removeItem(DELETE_INTENT_KEY);
    return wanted;
  } catch {
    return false;
  }
}

// The contact address for deletions by email (teachers, or anyone who can't sign in).
export const DELETE_CONTACT_EMAIL = 'polyvocards@gmail.com';
