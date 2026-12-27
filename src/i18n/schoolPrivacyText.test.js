// Schools Phase 3: every approved teacher of a school sees the names, classes and last study day
// of the school's students (学校 → 生徒). No text may still tell students or teachers that only
// a class's own teachers can see real names. Run with: npm test
import { describe, it, expect } from 'vitest';
import ja from './ja';
import en from './en';

describe('text about who sees student names (Schools Phase 3)', () => {
  it('tells students that the school\'s teachers see their name, class and last study day', () => {
    expect(ja['joinClass.privacyNote']).toContain('この学校の先生は、あなたの本名・クラス・最後に学習した日を見られます。');
    expect(ja['joinClass.privacyNote']).toContain('出席番号と学習の記録を見られるのは、このクラスの先生だけです。');
    expect(en['joinClass.privacyNote']).toContain('Teachers at this school can see your real name');
    expect(ja['classInvite.note']).toContain('この学校のほかの先生は、あなたの名前・クラス・最後に学習した日を見られます。');
    expect(en['classInvite.note']).toContain('Other teachers at this school can see your name');
    expect(en['rosterJoin.text']).toBe('Your teacher added you to the class. Only teachers can see your real name and student number.');
  });

  it('warns admins about the student list', () => {
    expect(ja['school.removeConfirm']).toBe('{name}を学校から外しますか？担当クラスと学校の生徒の一覧は見られなくなります。');
    expect(ja['school.autoApproveNote']).toContain('学校の生徒全員の名前を見られるようになります。');
    expect(en['school.autoApproveNote']).toContain('see the name of every student at the school');
  });

  it('no longer says that only class teachers see real names', () => {
    const jaText = Object.values(ja).filter((v) => typeof v === 'string').join('\n');
    const enText = Object.values(en).filter((v) => typeof v === 'string').join('\n');
    expect(jaText).not.toMatch(/本名と出席番号は、(この|その)クラスの先生だけ/);
    expect(enText).not.toMatch(/only (the )?(teachers of this class|class's teachers|your teachers) can see (your )?real names?/i);
  });
});
