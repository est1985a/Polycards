// The live quiz is a game: it must never save answers, card levels, the answer log, study stats,
// tickets (other than the teacher's normal award to the winner) or game bests. This file reads the
// live quiz code: no forbidden names, no direct Supabase use, and api imports only from an
// allow-list. (The api functions themselves call only live_quiz_* database functions: api.test.js.)
import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const LIVE_ALLOWED_API = [
  'liveQuizCreate', 'liveQuizHostBoard', 'liveQuizStart', 'liveQuizEnd', 'liveQuizRemovePlayer', 'liveQuizWinners',
  'liveQuizCheck', 'liveQuizJoin', 'liveQuizState', 'liveQuizAnswer', 'subscribeLive',
  'fetchDeckWords', 'awardTickets', 'setMyNickname',
];
const FORBIDDEN = [
  'recordAnswer', 'holdAnswer', 'flushHeldAnswer', 'dropHeldAnswer', 'saveGameResult', 'addDeckToMyCards', 'addWordToMyCards',
  'pullGacha', 'claimTrainingReward', 'recordTrainingCompletion',
  'record_answer', 'answer_log', 'user_cards', 'user_study_', 'user_gacha', 'ticket_gifts', 'user_game_bests',
  'supabaseClient', 'supabase.',
];

const root = new URL('../../', import.meta.url).pathname;
const liveDir = join(root, 'components/live');
const liveFiles = [
  'lib/liveQuiz.js',
  ...(existsSync(liveDir) ? readdirSync(liveDir).map((f) => join('components/live', f)) : []),
].filter((f) => /\.jsx?$/.test(f) && !f.includes('.test.'));

// Code only: comments removed (they may say what the live quiz never does).
const code = (file) => readFileSync(join(root, file), 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('live quiz code never reaches the SRS, the answer log or tickets', () => {
  it('finds the live quiz files', () => {
    expect(liveFiles).toContain('lib/liveQuiz.js');
  });

  it.each(liveFiles)('%s uses no forbidden names', (file) => {
    const src = code(file);
    for (const name of FORBIDDEN) expect(src.includes(name), `${file} mentions ${name}`).toBe(false);
  });

  it.each(liveFiles)('%s imports only allowed api functions', (file) => {
    const src = code(file);
    const imports = [...src.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"][./]*\/?(?:lib\/)?api['"]/g)];
    for (const m of imports) {
      const names = m[1].split(',').map((n) => n.trim().split(/\s+as\s+/)[0]).filter(Boolean);
      for (const n of names) expect(LIVE_ALLOWED_API, `${file} imports ${n}`).toContain(n);
    }
    expect(/import\s+\*\s+as\s+\w+\s+from\s+['"][./]*\/?(?:lib\/)?api['"]/.test(src), `${file} imports all of api`).toBe(false);
  });
});
