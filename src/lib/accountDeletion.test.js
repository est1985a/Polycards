// Account deletion helpers. Run with: npm test
import { describe, it, expect, vi } from 'vitest';
import { isTeacherAccount, lossLines, appStorageKeys, clearAppStorage, runDeletion, finishDeletion } from './accountDeletion';

// A Storage stand-in with the same methods the browser's has.
function memoryStorage(entries = {}) {
  const map = new Map(Object.entries(entries));
  return {
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    keys: () => [...map.keys()],
  };
}

describe('isTeacherAccount', () => {
  it('teachers, pending / approved school members and the platform admin', () => {
    expect(isTeacherAccount({ isTeacher: true })).toBe(true);
    expect(isTeacherAccount({ schoolStatus: { is_platform_admin: true } })).toBe(true);
    expect(isTeacherAccount({ schoolStatus: { membership: { status: 'pending' } } })).toBe(true);
    expect(isTeacherAccount({ schoolStatus: { membership: { status: 'approved' } } })).toBe(true);
  });
  it('everyone else is a student (declined / removed teachers too)', () => {
    expect(isTeacherAccount({})).toBe(false);
    expect(isTeacherAccount({ isTeacher: false, schoolStatus: null })).toBe(false);
    expect(isTeacherAccount({ schoolStatus: { membership: null, is_platform_admin: false } })).toBe(false);
    expect(isTeacherAccount({ schoolStatus: { membership: { status: 'removed' } } })).toBe(false);
  });
});

describe('lossLines', () => {
  it('uses the student\'s numbers when known', () => {
    expect(lossLines({ cards: 120, rank: 7, avatars: 3 })).toEqual([
      { key: 'deleteAccount.lossCards', vars: { n: 120, count: 120 } },
      { key: 'deleteAccount.lossRank', vars: { n: 7 } },
      { key: 'deleteAccount.lossAvatars', vars: { n: 3, count: 3 } },
      { key: 'deleteAccount.lossStudy' },
      { key: 'deleteAccount.lossClasses' },
    ]);
  });
  it('leaves an unknown number out (still loading)', () => {
    expect(lossLines({}).map((l) => l.key)).toEqual([
      'deleteAccount.lossCardsNoCount', 'deleteAccount.lossRankNoCount', 'deleteAccount.lossAvatarsNoCount',
      'deleteAccount.lossStudy', 'deleteAccount.lossClasses',
    ]);
    expect(lossLines({ cards: 0 })[0]).toEqual({ key: 'deleteAccount.lossCards', vars: { n: 0, count: 0 } });
  });
});

describe('app storage', () => {
  it('finds only the app\'s own keys', () => {
    const s = memoryStorage({ 'polycards.theme': 'pizza', 'polyvo.x': '1', 'sb-abc-auth-token': 't', other: 'o' });
    expect(appStorageKeys(s).sort()).toEqual(['polycards.theme', 'polyvo.x']);
    expect(appStorageKeys(null)).toEqual([]);
  });
  it('clears them from every storage and keeps the rest', () => {
    const local = memoryStorage({ 'polycards.lang': 'en', 'polycards.packSort': 'new', keep: '1' });
    const session = memoryStorage({ 'polycards.liveCode': 'ABC234', 'polycards.dictionaryIndex': '{}' });
    clearAppStorage(local, session, null);
    expect(local.keys()).toEqual(['keep']);
    expect(session.keys()).toEqual([]);
  });
});

describe('runDeletion', () => {
  it('done when the function answers ok', async () => {
    expect(await runDeletion(async () => ({ ok: true }))).toEqual({ phase: 'done', error: null });
  });
  it('the teacher note when the server refuses a teacher account', async () => {
    const teacher = Object.assign(new Error('x'), { code: 'teacher' });
    expect(await runDeletion(async () => { throw teacher; })).toEqual({ phase: 'teacher', error: null });
  });
  it('back to the form with the retry message when it fails or is offline', async () => {
    for (const code of ['failed', 'offline', undefined]) {
      const e = Object.assign(new Error('x'), { code });
      expect(await runDeletion(async () => { throw e; })).toEqual({ phase: 'form', error: 'deleteAccount.failed' });
    }
  });
});

describe('finishDeletion', () => {
  it('signs out on this device and clears the app\'s storage', async () => {
    const signOutLocal = vi.fn(async () => ({}));
    const local = memoryStorage({ 'polycards.theme': 'pizza', 'polycards.sessionSize': '30', keep: '1' });
    const session = memoryStorage({ 'polycards.deleteAccount': '1' });
    await finishDeletion({ signOutLocal, local, session });
    expect(signOutLocal).toHaveBeenCalledTimes(1);
    expect(local.keys()).toEqual(['keep']);
    expect(session.keys()).toEqual([]);
  });
  it('also removes Supabase\'s sign-in entry, in case the sign-out call failed', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const local = memoryStorage({ 'sb-erhudovlvqynpkmtgsef-auth-token': '{}', 'polycards.lang': 'en', 'sb-other': 'x', keep: '1' });
    await finishDeletion({ signOutLocal: async () => ({ error: { message: 'session_not_found' } }), local });
    expect(local.keys().sort()).toEqual(['keep', 'sb-other']);
    error.mockRestore();
  });

  it('still clears storage when the sign-out fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const local = memoryStorage({ 'polycards.theme': 'pizza' });
    await finishDeletion({ signOutLocal: async () => { throw new Error('gone'); }, local });
    expect(local.keys()).toEqual([]);
    error.mockRestore();
  });
});
