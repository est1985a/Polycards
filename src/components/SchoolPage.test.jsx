// Tests for the 学校 page in the 先生 tab (static render; taps can't run here). Run with: npm test
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import SchoolPage, { RequestRow, SchoolTeacherRow, TeacherAreaSwitch } from './SchoolPage';
import SchoolStudents, { SchoolStudentInfo } from './SchoolStudents';
import TeacherArea from './TeacherArea';
import { SheetBox } from './SheetFrame';
import { prepareStudents } from '../lib/schoolStudents';
import { TEACHER_START } from '../lib/classes';
import { setLang } from '../i18n';

const noop = async () => {};
const school = { id: 's1', name: '龍谷中学校・高等学校', prefecture: 'saga', school_type: 'jhs_hs', auto_approve_domain: false };
const teachers = [
  { user_id: 't1', display_name: 'アンドレ先生', role: 'admin', is_me: true, class_count: 3 },
  { user_id: 't2', display_name: '山田先生', role: 'teacher', is_me: false, class_count: 1 },
];
const requests = [{ user_id: 'r1', display_name: '佐藤先生', account_name: 'Sato Hanako', email: 'sato@ryukokurg.ed.jp', requested_at: '2026-11-09T01:00:00Z' }];
const page = (data) => renderToStaticMarkup(
  <SchoolPage data={data} onDecide={noop} onSetAdmin={noop} onRemove={noop} onAutoApprove={noop} />,
);

describe('SchoolPage', () => {
  it('an admin sees the school, its domain, the auto-approve switch (off) with its note, requests and teachers', () => {
    const h = page({ school, domains: ['ryukokurg.ed.jp'], is_admin: true, teachers, requests });
    expect(h).toContain('龍谷中学校・高等学校');
    expect(h).toContain('佐賀県・中高一貫校');
    expect(h).toContain('確認済みドメイン：@ryukokurg.ed.jp');
    expect(h).toMatch(/role="switch" aria-checked="false"[^>]*>.*同じドメインの先生を自動で承認/);
    expect(h).toContain('⚠ 生徒も同じドメインのメールアドレスを使う学校では、オンにしないでください。');
    expect(h).not.toContain('生徒がこのドメインのメールアドレスを使っていないことを確認しましたか？');
    expect(h).toContain('参加リクエスト');
    expect(h).toContain('data-school-request="r1"');
    expect(h).toContain('sato@ryukokurg.ed.jp');
    expect(h).toContain('11月9日にリクエスト');
    expect(h).toContain('先生（2）');
    expect(h).toContain('管理者');
  });

  it('the warning stays while the switch is on (no confirm needed to turn it off)', () => {
    const h = page({ school: { ...school, auto_approve_domain: true }, domains: ['ryukokurg.ed.jp'], is_admin: true, teachers, requests: [] });
    expect(h).toMatch(/role="switch" aria-checked="true"/);
    expect(h).toContain('data-auto-approve-note');
    expect(h).not.toContain('>オンにする<');
  });

  it('a teacher who is not an admin sees no requests, no switch and no buttons', () => {
    const h = page({ school, domains: ['ryukokurg.ed.jp'], is_admin: false, teachers, requests: [] });
    expect(h).not.toContain('参加リクエスト');
    expect(h).not.toContain('role="switch"');
    expect(h).not.toContain('学校から外す');
    expect(h).not.toContain('管理者にする');
  });

  it('a school with no verified domain says so, and has no auto-approve switch', () => {
    const h = page({ school, domains: [], is_admin: true, teachers, requests: [] });
    expect(h).toContain('確認済みドメイン：なし（名簿を貼り付けると、全員が招待になります）');
    expect(h).not.toContain('role="switch"');
    expect(h).toContain('承認待ちのリクエストはありません。');
  });

  it('loading', () => {
    expect(page(null)).toContain('読み込み中');
  });
});

describe('rows', () => {
  it('a request: 承認する / 却下する; declining asks first', () => {
    const h = renderToStaticMarkup(<ul><RequestRow request={requests[0]} onDecide={noop} /></ul>);
    expect(h).toContain('>承認する<');
    expect(h).toContain('>却下する<');
    const ask = renderToStaticMarkup(<ul><RequestRow request={requests[0]} onDecide={noop} initialMode="decline" /></ul>);
    expect(ask).toContain('佐藤先生のリクエストを却下しますか？');
  });

  it('a teacher: admins manage others, never themselves; removing asks with the class warning', () => {
    const other = renderToStaticMarkup(<ul><SchoolTeacherRow teacher={teachers[1]} isAdmin onSetAdmin={noop} onRemove={noop} /></ul>);
    expect(other).toContain('>管理者にする<');
    expect(other).toContain('>学校から外す<');
    expect(other).toContain('クラス 1');
    const adminRow = renderToStaticMarkup(<ul><SchoolTeacherRow teacher={{ ...teachers[1], role: 'admin' }} isAdmin onSetAdmin={noop} onRemove={noop} /></ul>);
    expect(adminRow).toContain('>管理者を外す<');
    const me = renderToStaticMarkup(<ul><SchoolTeacherRow teacher={teachers[0]} isAdmin onSetAdmin={noop} onRemove={noop} /></ul>);
    expect(me).toContain('あなた');
    expect(me).not.toContain('学校から外す');
    const ask = renderToStaticMarkup(<ul><SchoolTeacherRow teacher={teachers[1]} isAdmin onSetAdmin={noop} onRemove={noop} initialMode="remove" /></ul>);
    expect(ask).toContain('山田先生を学校から外しますか？担当クラスと学校の生徒の一覧は見られなくなります。');
  });
});

describe('TeacherAreaSwitch', () => {
  it('クラス | 学校, with the number of waiting requests', () => {
    const h = renderToStaticMarkup(<TeacherAreaSwitch value="classes" onChange={() => {}} />);
    expect(h).toMatch(/aria-pressed="true"[^>]*>クラス</);
    expect(h).toContain('>学校<');
    expect(renderToStaticMarkup(<TeacherAreaSwitch value="school" onChange={() => {}} requests={2} />)).toContain('学校（2）');
  });
});

describe('学校 → 生徒 (Schools Phase 3)', () => {
  const NOW = Date.parse('2027-01-12T03:00:00Z');
  const DATA = {
    classes: [
      { id: 'c1', name: '1年A組', school_year: 2026, is_mine: true, teachers: ['アンドレ先生'] },
      { id: 'c2', name: '1年B組', school_year: 2026, is_mine: false, teachers: ['山田先生', '佐藤先生'] },
    ],
    students: [
      { student_id: 's1', real_name: '上田 花', last_studied_on: '2027-01-12', class_ids: ['c1'] },
      { student_id: 's2', real_name: '加藤 次郎', last_studied_on: null, class_ids: ['c1', 'c2'] },
      { student_id: 's3', real_name: '佐藤 一郎', last_studied_on: '2027-01-02', class_ids: ['c2'] },
    ],
  };
  const list = (props = {}) => renderToStaticMarkup(
    <SchoolStudents data={DATA} onPathChange={() => {}} onOpenPage={() => {}} now={NOW} {...props} />,
  );
  const schoolData = { school, domains: ['ryukokurg.ed.jp'], is_admin: true, teachers, requests };

  it('the 先生 | 生徒 switch; 先生 = the page as before; 生徒 shows only what the caller passes', () => {
    const before = renderToStaticMarkup(<SchoolPage data={schoolData} onDecide={noop} onSetAdmin={noop} onRemove={noop} onAutoApprove={noop} />);
    expect(before).not.toContain('学校の画面');
    const tv = renderToStaticMarkup(<SchoolPage data={schoolData} onDecide={noop} onSetAdmin={noop} onRemove={noop} onAutoApprove={noop} view="teachers" onView={noop} students={<b>LIST</b>} />);
    expect(tv).toContain('aria-label="学校の画面"');
    expect(tv).toMatch(/aria-pressed="true"[^>]*>先生</);
    expect(tv).toContain('参加リクエスト');
    expect(tv).not.toContain('LIST');
    const sv = renderToStaticMarkup(<SchoolPage data={null} onDecide={noop} onSetAdmin={noop} onRemove={noop} onAutoApprove={noop} view="students" onView={noop} students={<b>LIST</b>} />);
    expect(sv).toMatch(/aria-pressed="true"[^>]*>生徒</);
    expect(sv).toContain('LIST');
    expect(sv).not.toContain('読み込み中'); // my_school() isn't needed for the list
  });

  it('the requests note only while someone is waiting', () => {
    expect(page(schoolData)).toContain('承認すると、その先生は、この学校の生徒全員の名前・クラス・最終学習を見られるようになります。');
    expect(page({ ...schoolData, requests: [] })).not.toContain('data-requests-note');
  });

  it('loading, error and empty', () => {
    expect(list({ data: null })).toContain('読み込み中');
    expect(list({ data: null, error: 'だめ' })).toContain('role="alert"');
    expect(list({ data: { classes: DATA.classes, students: [] } })).toContain('この学校のクラスには、まだ生徒がいません。');
  });

  it('the list: title, note, search, class filter, count, names, classes with 担当, last studied', () => {
    const h = list({ wide: true });
    expect(h).toContain('学校の生徒（3）');
    expect(h).toContain('今のクラスに入っている生徒です。');
    expect(h).toContain('placeholder="名前で検索"');
    expect(h).toContain('>すべてのクラス</option>');
    expect(h).toContain('>3人<');
    expect(h).toContain('aria-label="上田 花さんの情報を見る"');
    expect(h.match(/data-mine=""/g)).toHaveLength(2); // 1年A組 on s1 and s2
    expect(h).toMatch(/data-school-student="s1".*今日/);
    expect(h).toMatch(/data-school-student="s3".*1月2日/);
    expect(h).toMatch(/data-school-student="s2".*—/);
    expect(h).toContain('aria-sort="none"');
  });

  it('a saved search, class and sort are used (the server order otherwise)', () => {
    const h = list({ query: '佐藤一郎', classId: 'c2' });
    expect(h).toContain('value="佐藤一郎"');
    expect(h).toContain('>1人<');
    expect(h).not.toContain('data-school-student="s1"');
    const sorted = list({ sort: { key: 'lastStudied', dir: 'desc' } });
    expect(sorted.indexOf('s1"')).toBeLessThan(sorted.indexOf('s3"'));
    expect(sorted.indexOf('s3"')).toBeLessThan(sorted.indexOf('data-school-student="s2"'));
    expect(sorted).toContain('aria-sort="descending"');
    expect(list({ query: 'zzz' })).toContain('見つかりませんでした');
  });

  it('never an email, 出席番号 or nickname, and no CSV button', () => {
    const withExtras = { ...DATA, students: DATA.students.map((s) => ({ ...s, email: 'x@y.jp', student_number: 17, nickname: 'Nick' })) };
    for (const wide of [true, false]) {
      const h = list({ data: withExtras, wide });
      expect(h).not.toContain('@');
      expect(h).not.toContain('17');
      expect(h).not.toContain('Nick');
      expect(h).not.toContain('CSV');
    }
  });

  it('phone: one column with the classes under the name, last studied on the right', () => {
    const h = list({ wide: false });
    expect(h).not.toContain('<col style="width:38%"/>');
    expect(h).toMatch(/上田 花<\/button><span[^>]*>.*1年A組/);
  });

  it('the pop-up: classes, last studied, the teachers of each class, the note', () => {
    const row = prepareStudents(DATA).rows[1];
    const h = renderToStaticMarkup(
      <SheetBox titleId="x" title={row.real_name} onClose={noop}><SchoolStudentInfo row={row} now={NOW} /></SheetBox>,
    );
    expect(h).toContain('加藤 次郎');
    expect(h).toContain('担当の先生');
    expect(h).toContain('1年B組 — </span>山田先生 · 佐藤先生');
    expect(h).toContain('くわしい学習の記録は、担当クラスの先生だけが見られます。');
    expect(h).not.toMatch(/<button[^>]*>[^<]*(追加|Add)/);
  });

  it('student page back button: 学校の生徒 from the list, the class otherwise', () => {
    const area = (path) => renderToStaticMarkup(<TeacherArea path={path} onNavigate={noop} />);
    const fromSchool = area({ ...TEACHER_START, screen: 'student', classId: 'c1', studentId: 's1', from: 'school' });
    expect(fromSchool).toContain('学校の生徒');
    const fromClass = area({ ...TEACHER_START, screen: 'student', classId: 'c1', studentId: 's1', from: null });
    expect(fromClass).not.toContain('学校の生徒');
  });

  it('English', () => {
    setLang('en');
    try {
      const h = list({ wide: true });
      expect(h).toContain('Students at this school (3)');
      expect(h).toContain('All classes');
      expect(h).toContain('Your class');
      expect(h).toContain('See 上田 花&#x27;s details');
    } finally {
      setLang('ja');
    }
  });
});
