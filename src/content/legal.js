// The privacy policy (/privacy) and terms of use (/terms), Japanese and English, shown by
// src/components/landing/LegalPage.jsx.
//
// This is Andre's final legal text, word for word. Never reword, fix or translate anything here
// on your own: a change must follow Andre's documents, and any change to a document's text needs
// a new date in LEGAL_DATES (revised = the day the change goes live). Japanese is the main version; the English
// intro says the Japanese wins if they differ. Japanese says ログイン, never サインイン.
//
// Shape: LEGAL[doc][lang] = { title, intro, sections: [{ heading, blocks }] }, where a block is
// { type: 'p', text }, { type: 'ol' | 'ul', items: [text] } or { type: 'table', head: [text],
// rows: [[text]] }. Text may contain **bold** and [text](url) (inlineParts() turns them into
// parts; no markdown library). Links to our own pages are relative (/privacy).
//
// This file holds Japanese on purpose (legal text, like word content), so it is on the guard
// test's allow list (src/i18n/guard.test.js).

// Each document's dates: effective = 制定日 / Effective date, revised = 改定日 / Revised (the day the
// latest change went live; none = never revised). The privacy policy's revised date also appears in
// its section 12 change history (a test checks they match), so change both together.
export const LEGAL_DATES = {
  privacy: { effective: '2026-12-07', revised: '2026-12-28' },
  terms: { effective: '2026-12-07' },
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// '2026-12-27' → 「2026年12月27日」 / "December 27, 2026".
export function legalDateText(lang, date) {
  const [y, m, d] = date.split('-').map(Number);
  return lang === 'en' ? `${MONTHS[m - 1]} ${d}, ${y}` : `${y}年${m}月${d}日`;
}

// 「制定日：2026年12月7日」 / "Effective date: December 7, 2026".
export function effectiveDateLine(lang, date) {
  return lang === 'en' ? `Effective date: ${legalDateText(lang, date)}` : `制定日：${legalDateText(lang, date)}`;
}

// The line under a document's title: 「制定日：2026年12月7日 改定日：2026年12月27日」 (a full-width space between) /
// "Effective date: December 7, 2026 · Revised: December 27, 2026" (no revised part when never revised).
export function legalDateLine(doc, lang) {
  const { effective, revised } = LEGAL_DATES[doc];
  const line = effectiveDateLine(lang, effective);
  if (!revised) return line;
  return lang === 'en'
    ? `${line} · Revised: ${legalDateText(lang, revised)}`
    : `${line}\u3000改定日：${legalDateText(lang, revised)}`;
}

// "a **b** [c](d)" → [{ text: 'a ' }, { text: 'b', bold: true }, { text: ' ' }, { text: 'c', href: 'd' }].
export function inlineParts(str) {
  const parts = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m;
  while ((m = re.exec(str)) !== null) {
    if (m.index > last) parts.push({ text: str.slice(last, m.index) });
    if (m[1] !== undefined) parts.push({ text: m[1], bold: true });
    else parts.push({ text: m[2], href: m[3] });
    last = re.lastIndex;
  }
  if (last < str.length) parts.push({ text: str.slice(last) });
  return parts;
}

// Every string of a document (title, intro, headings, blocks), for tests.
export function allText(doc) {
  const out = [doc.title, doc.intro];
  for (const s of doc.sections) {
    out.push(s.heading);
    for (const b of s.blocks) {
      if (b.type === 'p') out.push(b.text);
      else if (b.type === 'table') out.push(...b.head, ...b.rows.flat());
      else out.push(...b.items);
    }
  }
  return out;
}

const SITE = '[https://www.polyvocards.com](https://www.polyvocards.com/)';
const MAIL = '[polyvocards@gmail.com](mailto:polyvocards@gmail.com)';

const p = (text) => ({ type: 'p', text });
const ol = (...items) => ({ type: 'ol', items });
const ul = (...items) => ({ type: 'ul', items });
const table = (head, ...rows) => ({ type: 'table', head, rows });

const privacyJa = {
  title: 'Polyvo プライバシーポリシー',
  intro: `Polyvo 運営者（以下「運営者」）は、英単語学習アプリ「Polyvo（ポリボ）」（${SITE} 、以下「本サービス」）の利用者の個人情報を、個人情報の保護に関する法律（個人情報保護法）その他の法令にしたがい、以下のとおり取り扱います。`,
  sections: [
    { heading: '1. 運営者', blocks: [ul(
      '名称：Polyvo 運営者 Andre Shorthouse（個人）',
      '住所：ご請求があれば、遅滞なくお知らせします。',
      `お問い合わせ：${MAIL}`,
    )] },
    { heading: '2. 取得する情報', blocks: [
      ol(
        '**アカウントの情報**：Googleアカウントでログインした場合、Googleから提供される氏名、メールアドレス、プロフィール画像のURL。テスト用アカウントの場合は、ユーザー名。',
        '**学校・クラスの情報**：先生が登録する生徒の氏名、出席番号、クラス、招待用のメールアドレス。生徒が決めるニックネーム。先生の表示名、所属する学校、学校での役割。',
        '**学習の記録**：復習の結果（「わかった」「まだ」など）、入力した答え、答え方（タップ・タイピング・手書き）、答えるまでの時間、カードのレベル、日ごとの学習量、ゲームや練習の記録、レベルチェックとコースの記録。',
        '**アプリ内の記録**：ポリアバター、ガチャ券、テーマ、設定、先生から贈られたガチャ券とメッセージ、課題の進み具合。',
        '**報告の内容**：カードの間違いなどを報告したときの理由、コメント、その時の画面のスクリーンショット。',
        '**技術的な情報**：IPアドレス、ブラウザの種類、アクセス日時などのサーバーの記録。',
      ),
      p('手書きの文字は端末の中で読み取ります。書いた文字の画像そのものは送信・保存しません（読み取った答えのみ記録します）。位置情報、連絡先、端末内の写真などは取得しません。'),
    ] },
    { heading: '3. 利用目的', blocks: [
      ol(
        '本サービスの提供（ログイン、学習の記録、復習のスケジュール、ポリアバターやガチャなどの機能）',
        '先生が担当クラスの生徒の学習状況を確認し、指導に役立てるため。また、同じ学校の先生が生徒の一覧（氏名、クラス、最後に学習した日）を確認し、協力して指導するため',
        'クラスのランキングやライブクイズの表示（ニックネームのみ）',
        'お問い合わせや報告への対応、不具合の修正',
        '不正な利用の防止と安全の確保',
        '本サービスの改善（個人が特定されない形での集計）',
        '本サービスに関する大切なお知らせ',
      ),
      p('広告には利用しません。また、個人情報を販売することはありません。'),
    ] },
    { heading: '4. 情報を見ることができる人', blocks: [table(
      ['見る人', '見られる情報'],
      ['本人', '自分の学習の記録、ポリアバター、設定など'],
      ['所属クラスの先生', '生徒の氏名、メールアドレス、出席番号、ニックネーム、学習の記録、課題の進み具合'],
      ['所属学校の先生', '学校の生徒の氏名（アカウントの名前を含む）、クラス、最後に学習した日。学校に所属する先生の一覧'],
      ['所属学校の管理者（先生）', '「所属学校の先生」と同じ情報に加えて、参加をリクエストした先生の氏名とメールアドレス'],
      ['同じクラスの生徒', 'ニックネームとランキング（先生がランキングをオンにしている場合のみ）。氏名と出席番号は見えません'],
      ['ライブクイズの参加者', 'ニックネーム、ポリアバター、得点'],
      ['運営者', '運営、サポート、不具合の修正に必要な範囲'],
    )] },
    { heading: '5. 第三者への提供', blocks: [
      p('次の場合を除き、本人の同意なく個人情報を第三者に提供しません。'),
      ol(
        '法令に基づく場合',
        '人の生命、身体または財産の保護のために必要で、本人の同意を得ることが難しい場合',
        '国の機関などが法令の定める事務を行うことに協力する必要がある場合',
        '次の項目のとおり、業務の一部を外部に委託する場合',
      ),
    ] },
    { heading: '6. 外部サービスの利用（外国にある事業者を含む）', blocks: [
      p('本サービスは、次の外部サービスを利用しています。いずれも米国の事業者です。'),
      table(
        ['サービス', '事業者', '用途'],
        ['Supabase', 'Supabase, Inc.（米国）', 'データベース、ログイン、ファイルの保存。データは日本（東京）のサーバーに保存されます'],
        ['Vercel', 'Vercel Inc.（米国）', 'ウェブサイトの配信、アクセスの記録'],
        ['Googleログイン', 'Google LLC（米国）', 'Googleアカウントでのログイン'],
        ['Google Fonts', 'Google LLC（米国）', '文字（フォント）の表示。表示のためにIPアドレスがGoogleに送られます'],
        ['Claude', 'Anthropic, PBC（米国）', '運営者がデータベースの確認・管理作業や、ニックネームの確認に使うことがあります。AIの学習に使われない設定で利用します'],
      ),
      p('米国の個人情報保護の制度については、個人情報保護委員会が公表している情報をご覧ください。運営者は、各事業者の個人情報の取り扱いを確認したうえで、これらのサービスを利用しています。'),
    ] },
    { heading: '7. 安全管理のための措置', blocks: [ol(
      '通信はすべて暗号化（HTTPS）しています。',
      'データベースでは、本人と権限のある先生だけが情報を見られるようにアクセスを制限しています。',
      '管理者の権限は運営者に限り、作業の範囲を必要最小限にしています。',
      '外国にある事業者を利用するにあたり、その国の制度を把握したうえで安全管理を行っています。',
      'データが失われたときに備えて、データベースのバックアップ（控え）を週に1回作成し、暗号化して運営者のパソコンに保管します。',
    )] },
    { heading: '8. 保存期間と削除', blocks: [p(
      'アカウントがある間、情報を保存します。アカウントは、本サービスの「設定」→「アカウントを削除」から、いつでも削除できます。削除すると、アカウント、学習の記録、ポリアバター、報告のスクリーンショットなどがすぐに削除され、元に戻すことはできません。ログインできない場合や先生のアカウントの場合は、お問い合わせ先にご連絡ください。本人確認のうえ、30日以内に削除します。削除した情報は、暗号化したバックアップに通常30日ほど残り、その後削除されます。バックアップは、失われたデータの復旧にだけ使います。なお、先生が登録したクラス名簿の情報（氏名・出席番号・メールアドレス）は学校の情報として残り、先生が削除できます。くわしい解答の記録は、1年を過ぎたものから削除することがあります（日ごとの学習量や合計は残ります）。',
    )] },
    { heading: '9. 開示・訂正・削除などのご請求', blocks: [p(
      '本人（未成年の場合は保護者を含む）は、保有個人データの利用目的の通知、開示、訂正、追加、削除、利用の停止、第三者への提供の停止などを請求できます。お問い合わせ先までメールでご連絡ください。本人確認をしたうえで、遅滞なく対応します。生徒の方は、クラスの先生を通じてご相談いただくこともできます。',
    )] },
    { heading: '10. 未成年の方の利用', blocks: [p(
      '18歳未満の方は、学校の授業・活動として、または保護者の同意を得たうえで本サービスを利用してください。学校で利用する場合、利用者とそのご家庭へのお知らせは、各学校の方法で行っていただくようお願いしています。',
    )] },
    { heading: '11. ブラウザへの保存（Cookie など）', blocks: [p(
      'ログインの状態と一部の設定を、ブラウザの保存領域（localStorage など）に保存します。広告や行動追跡のための Cookie は使用していません。',
    )] },
    { heading: '12. このポリシーの変更', blocks: [p(
      '法令の改正やサービスの変更に合わせて、このポリシーを変更することがあります。大切な変更は、本サービスの中またはウェブサイトでお知らせします。',
    ), p(
      '改定の記録：2026年12月27日　同じ学校の先生が見られる情報を追加し、クラスの先生と学校の管理者が見られる情報の説明をくわしくしました（3、4）。',
    ), p(
      '改定の記録：2026年12月28日　バックアップの作成と保管期間を追加しました（7、8）。',
    )] },
    { heading: '13. お問い合わせ', blocks: [p(
      `このポリシーや個人情報の取り扱いについてのお問い合わせは、${MAIL} までご連絡ください。`,
    )] },
  ],
};

const privacyEn = {
  title: 'Polyvo Privacy Policy',
  intro: `The Polyvo operator ("we") handles the personal information of users of the English vocabulary app Polyvo (${SITE}, "the Service") as described below, in line with Japan's Act on the Protection of Personal Information (APPI) and other laws. If the Japanese and English versions differ, the Japanese version takes priority.`,
  sections: [
    { heading: '1. Who we are', blocks: [ul(
      'Operator: Polyvo operator Andre Shorthouse (individual)',
      'Address: provided without delay on request.',
      `Contact: ${MAIL}`,
    )] },
    { heading: '2. Information we collect', blocks: [
      ol(
        '**Account information**: if you sign in with Google, the name, email address and profile picture URL that Google provides. For test accounts, the username.',
        '**School and class information**: students\' names, student numbers (出席番号), classes and invite email addresses entered by teachers; the nickname a student chooses; a teacher\'s display name, school and role at the school.',
        '**Study records**: review results ("I knew it," "Still learning" and so on), answers you type, how you answered (tap, typing or writing), how long you took, card levels, daily study totals, game and practice records, and level check and course records.',
        '**In-app records**: Polyavatars, gacha tickets, themes, settings, gacha tickets and messages given by teachers, and assignment progress.',
        '**Reports**: when you report a problem with a card, the reason, your comment and a screenshot of the screen at that moment.',
        '**Technical information**: server logs such as IP address, browser type and access time.',
      ),
      p('Handwriting is read on your device. The picture of what you write is never sent or saved; only the recognized answer is recorded. We do not collect your location, contacts or the photos on your device.'),
    ] },
    { heading: '3. How we use it', blocks: [
      ol(
        'To provide the Service (sign-in, study records, review schedules, and features such as Polyavatars and the gacha)',
        'So teachers can check their students\' study and use it in their teaching, and so teachers at the same school can see a list of students (name, class and the day they last studied) and support them together',
        'To show class rankings and Live Quiz results (nicknames only)',
        'To answer questions and reports and to fix problems',
        'To prevent misuse and keep the Service secure',
        'To improve the Service (using totals that do not identify anyone)',
        'To send important notices about the Service',
      ),
      p('We do not use your information for advertising, and we never sell it.'),
    ] },
    { heading: '4. Who can see your information', blocks: [table(
      ['Who', 'What they can see'],
      ['You', 'Your own study records, Polyavatars, settings and so on'],
      ['Your class\'s teachers', 'Students\' names, email addresses, student numbers, nicknames, study records and assignment progress'],
      ['Teachers at your school', 'The names (including account names), classes and last study day of the school\'s students, and the list of the school\'s teachers'],
      ['Your school\'s admins (teachers)', 'The same as teachers at the school, plus the names and email addresses of teachers who ask to join'],
      ['Classmates', 'Nicknames and the class ranking, only when the teacher has turned the ranking on. Names and student numbers are never shown'],
      ['Live Quiz players', 'Nickname, Polyavatar and score'],
      ['The operator', 'Only what is needed to run the Service, give support and fix problems'],
    )] },
    { heading: '5. Sharing with third parties', blocks: [
      p('We do not share your personal information with third parties without your consent, except:'),
      ol(
        'When required by law',
        'When needed to protect someone\'s life, body or property and it is hard to get your consent',
        'When we need to cooperate with a government body carrying out duties set by law',
        'When we entrust part of our work to the service providers listed in section 6',
      ),
    ] },
    { heading: '6. Service providers (including providers outside Japan)', blocks: [
      p('The Service uses the following providers, all based in the United States.'),
      table(
        ['Service', 'Company', 'Used for'],
        ['Supabase', 'Supabase, Inc. (USA)', 'Database, sign-in and file storage. Data is stored on servers in Tokyo, Japan'],
        ['Vercel', 'Vercel Inc. (USA)', 'Delivering the website and keeping access logs'],
        ['Google sign-in', 'Google LLC (USA)', 'Signing in with a Google account'],
        ['Google Fonts', 'Google LLC (USA)', 'Showing the app\'s fonts; your IP address is sent to Google to load them'],
        ['Claude', 'Anthropic, PBC (USA)', 'Used by the operator to check and manage the database and to check nicknames, with settings that keep the data out of AI training'],
      ),
      p('For information on the United States\' personal information protection system, see the information published by Japan\'s Personal Information Protection Commission. We use these providers after checking how each one handles personal information.'),
    ] },
    { heading: '7. How we keep your information safe', blocks: [ol(
      'All connections are encrypted (HTTPS).',
      'Access to the database is restricted so that only you and teachers with permission can see your information.',
      'Admin access is limited to the operator and kept to what each task needs.',
      'When using providers outside Japan, we take the laws of their countries into account in our security measures.',
      'In case data is lost, we make a backup copy of the database once a week and keep it, encrypted, on the operator\'s computer.',
    )] },
    { heading: '8. How long we keep it', blocks: [p(
      'We keep your information while your account exists. You can delete your account at any time in the Service under Settings → "Delete account." This immediately deletes your account, study records, Polyavatars, report screenshots and other data, and it cannot be undone. If you can\'t sign in, or for teacher accounts, email us; we will confirm your identity and delete it within 30 days. Deleted information usually stays in our encrypted backups for about 30 days and is then deleted. We use the backups only to recover lost data. Class roster details entered by a teacher (name, student number, email address) are school records and stay until the teacher removes them. Detailed answer records older than one year may be deleted (daily and all-time totals are kept).',
    )] },
    { heading: '9. Your rights', blocks: [p(
      'You (or your guardian, if you are under 18) can ask us to tell you how your data is used, show it to you, correct or add to it, delete it, stop using it, or stop sharing it with third parties. Email us at the contact address. We will confirm your identity and respond without delay. Students can also ask through their class teacher.',
    )] },
    { heading: '10. Users under 18', blocks: [p(
      'If you are under 18, use the Service as part of your school\'s classes or activities, or with your guardian\'s consent. When a school uses the Service, we ask the school to inform students and their families in its own way.',
    )] },
    { heading: '11. Browser storage (cookies and similar)', blocks: [p(
      'We save your sign-in session and some settings in your browser\'s storage (such as localStorage). We do not use cookies for advertising or tracking.',
    )] },
    { heading: '12. Changes to this policy', blocks: [p(
      'We may change this policy when laws or the Service change. We will announce important changes in the Service or on the website.',
    ), p(
      'Change history: December 27, 2026: added what teachers at the same school can see, and described in more detail what class teachers and school admins can see (sections 3 and 4).',
    ), p(
      'Change history: December 28, 2026: added how we make backups and how long we keep them (sections 7 and 8).',
    )] },
    { heading: '13. Contact', blocks: [p(
      `For questions about this policy or how we handle personal information, email ${MAIL}.`,
    )] },
  ],
};

const termsJa = {
  title: 'Polyvo 利用規約',
  intro: `この利用規約（以下「本規約」）は、Polyvo 運営者 Andre Shorthouse（以下「運営者」）が提供する英単語学習アプリ「Polyvo（ポリボ）」（${SITE} 、以下「本サービス」）を使うときのルールです。`,
  sections: [
    { heading: '1. この規約について', blocks: [ol(
      '本サービスを使う方（以下「利用者」）は、本規約と[プライバシーポリシー](/privacy)に同意したうえで本サービスを使ってください。ログインした時点で、本規約に同意したものとします。',
      '18歳未満の方は、学校の授業・活動として、または保護者の同意を得たうえで本サービスを使ってください。',
      '本サービスは現在ベータ版です。機能や内容は、よりよくするために変わることがあります。',
    )] },
    { heading: '2. アカウント', blocks: [ol(
      '利用者は、自分のアカウントを自分だけで使ってください。ほかの人に貸したり、ほかの人のアカウントを使ったりしないでください。',
      'アカウントの管理は利用者の責任で行ってください。ほかの人に使われたおそれがあるときは、すぐに運営者または先生に知らせてください。',
      'アカウントは、設定画面からいつでも削除できます。くわしくは[プライバシーポリシー](/privacy)をご覧ください。',
    )] },
    { heading: '3. 学校と先生の利用', blocks: [ol(
      '先生のアカウントは、学校の管理者（先生）または運営者の承認を受けて使うことができます。',
      '先生は、所属する学校の決まりにしたがって、生徒の氏名・出席番号・メールアドレスなどを登録してください。',
      '先生は、本サービスで知った生徒の情報を、授業や指導の目的にだけ使ってください。',
      '学校の管理者は、その学校の先生の承認や管理を、責任をもって行ってください。',
    )] },
    { heading: '4. してはいけないこと', blocks: [
      p('本サービスでは、次のことをしてはいけません。'),
      ol(
        'うその情報を登録すること、ほかの人になりすますこと',
        'ほかの人をきずつけたり、いやな気持ちにさせたりするニックネームやメッセージを使うこと',
        'ほかの人のアカウントを使うこと、ほかの人の情報を勝手に集めること',
        '本サービスのサーバーや仕組みに負担をかけたり、こわしたりしようとすること、不具合をわざと悪用すること',
        'プログラムなどを使って、単語データ・音声・画像（ポリアバターなど）を大量にコピーすること',
        '運営者の許可なく、本サービスやその内容を商売に使うこと',
        '法律や学校の決まりに反すること',
        'そのほか、運営者が不適切と判断すること',
      ),
    ] },
    { heading: '5. ニックネームとメッセージ', blocks: [p(
      'クラスのニックネームは、同じクラスの生徒に見えます。ふさわしくないニックネームやメッセージは、先生または運営者が変更・削除することがあります。',
    )] },
    { heading: '6. 本サービスの内容の権利', blocks: [ol(
      '本サービスのプログラム、デザイン、ポリアバター、単語の訳・例文・音声などの権利は、運営者または正当な権利をもつ人にあります。',
      '利用者は、本サービスの内容を、自分の学習や授業のために使うことができます。それ以外の目的でコピー・配布・公開することはできません。',
      '単語の一部は、CEFR-J Wordlist をもとにしています（くわしくはウェブサイトの表示をご覧ください）。',
    )] },
    { heading: '7. ガチャ券とポリアバター', blocks: [ol(
      'ガチャ券、ポリアバター、EXP、ランク、テーマなどは、本サービスの中だけで使えるものです。お金の価値はありません。',
      'これらを買ったり、売ったり、ほかの人とやりとりしたりすることはできません。',
      'ガチャの内容や確率、イベントの期間などは、変更することがあります。',
      'アカウントを削除すると、これらもすべて消えます。',
    )] },
    { heading: '8. 料金', blocks: [p(
      '有料の機能を始めるときは、事前に本サービスの中またはウェブサイトでお知らせし、料金と条件を示します。利用者が同意しないかぎり、料金が発生することはありません。',
    )] },
    { heading: '9. サービスの変更・停止・終了', blocks: [ol(
      '運営者は、本サービスの内容を変更したり、点検や不具合の対応のために一時的に止めたりすることがあります。',
      '運営者は、本サービスを終了することがあります。その場合は、できるだけ早くお知らせします。',
    )] },
    { heading: '10. 利用の停止', blocks: [p(
      '利用者が本規約に反したときは、運営者はその利用者の利用を止めたり、アカウントを削除したりすることがあります。',
    )] },
    { heading: '11. 個人情報', blocks: [p(
      '個人情報の取り扱いは、[プライバシーポリシー](/privacy)に定めるとおりです。',
    )] },
    { heading: '12. 責任について', blocks: [ol(
      '運営者は、本サービスがよりよく使えるよう努めますが、学習の成果や、不具合がないことを保証するものではありません。',
      '本サービスの利用によって利用者に損害が生じた場合で、それが運営者の軽い過失によるときは、運営者が賠償する損害は、直接かつ通常の損害に限ります。運営者の故意または重大な過失による場合は、この限りではありません。',
    )] },
    { heading: '13. 規約の変更', blocks: [p(
      '運営者は、必要に応じて本規約を変更することがあります。変更するときは、変更の内容と開始日を、事前に本サービスの中またはウェブサイトでお知らせします。',
    )] },
    { heading: '14. 準拠法と裁判所', blocks: [p(
      '本規約は日本の法律にしたがいます。本サービスについて争いが起きたときは、佐賀地方裁判所を第一審の専属的合意管轄裁判所とします。',
    )] },
    { heading: '15. お問い合わせ', blocks: [p(
      `本規約についてのお問い合わせは、${MAIL} までご連絡ください。`,
    )] },
  ],
};

const termsEn = {
  title: 'Polyvo Terms of Use',
  intro: `These terms of use ("these Terms") are the rules for using the English vocabulary app Polyvo (${SITE}, "the Service"), run by the Polyvo operator Andre Shorthouse ("we"). If the Japanese and English versions differ, the Japanese version takes priority.`,
  sections: [
    { heading: '1. About these Terms', blocks: [ol(
      'Everyone who uses the Service ("users") must agree to these Terms and the [Privacy Policy](/privacy). Signing in means you agree to these Terms.',
      'If you are under 18, use the Service as part of your school\'s classes or activities, or with your guardian\'s consent.',
      'The Service is in beta. Features and content may change as we improve it.',
    )] },
    { heading: '2. Your account', blocks: [ol(
      'Use only your own account. Don\'t lend it to anyone or use someone else\'s.',
      'You are responsible for looking after your account. If you think someone else has used it, tell us or your teacher right away.',
      'You can delete your account at any time in Settings. See the [Privacy Policy](/privacy) for details.',
    )] },
    { heading: '3. Schools and teachers', blocks: [ol(
      'Teacher accounts can be used once a school admin (a teacher) or we approve them.',
      'Teachers register students\' names, student numbers, email addresses and other details following their own school\'s rules.',
      'Teachers use what they learn about students through the Service only for teaching and guidance.',
      'School admins are responsible for approving and managing their school\'s teachers.',
    )] },
    { heading: '4. What you must not do', blocks: [
      p('When using the Service, you must not:'),
      ol(
        'Register false information or pretend to be someone else',
        'Use nicknames or messages that hurt or upset other people',
        'Use other people\'s accounts or collect other people\'s information without permission',
        'Overload, damage or try to break the Service\'s servers or systems, or deliberately take advantage of bugs',
        'Use programs or other tools to copy large amounts of word data, audio or images (including Polyavatars)',
        'Use the Service or its content for business without our permission',
        'Break the law or your school\'s rules',
        'Do anything else we judge to be inappropriate',
      ),
    ] },
    { heading: '5. Nicknames and messages', blocks: [p(
      'Your class nickname is shown to students in the same class. Teachers or we may change or remove nicknames and messages that aren\'t appropriate.',
    )] },
    { heading: '6. Rights to the Service\'s content', blocks: [ol(
      'The rights to the Service\'s software, design, Polyavatars, word translations, example sentences, audio and other content belong to us or to their rightful owners.',
      'You may use the Service\'s content for your own study or teaching. You may not copy, share or publish it for any other purpose.',
      'Some words are based on the CEFR-J Wordlist (see the credit on the website).',
    )] },
    { heading: '7. Gacha tickets and Polyavatars', blocks: [ol(
      'Gacha tickets, Polyavatars, EXP, Rank, themes and similar items can only be used inside the Service. They have no money value.',
      'They can\'t be bought, sold or traded with other people.',
      'We may change what the gacha contains, its chances and event periods.',
      'If you delete your account, these are all deleted too.',
    )] },
    { heading: '8. Fees', blocks: [p(
      'If we start any paid features, we will announce them in advance in the Service or on the website, with their price and conditions. You will never be charged unless you agree.',
    )] },
    { heading: '9. Changes, pauses and ending the Service', blocks: [ol(
      'We may change the Service, or pause it for maintenance or to fix problems.',
      'We may end the Service. If we do, we will let you know as early as we can.',
    )] },
    { heading: '10. Stopping use', blocks: [p(
      'If a user breaks these Terms, we may stop that user\'s access or delete their account.',
    )] },
    { heading: '11. Personal information', blocks: [p(
      'We handle personal information as described in the [Privacy Policy](/privacy).',
    )] },
    { heading: '12. Responsibility', blocks: [ol(
      'We work to make the Service better, but we don\'t guarantee learning results or that the Service will be free of problems.',
      'If using the Service causes a user harm and it was due to our minor negligence, we are only liable for direct and ordinary damage. This limit does not apply if the harm was caused on purpose or by our gross negligence.',
    )] },
    { heading: '13. Changes to these Terms', blocks: [p(
      'We may change these Terms when needed. Before a change, we will announce what is changing and when it starts, in the Service or on the website.',
    )] },
    { heading: '14. Governing law and court', blocks: [p(
      'These Terms are governed by the laws of Japan. Any dispute about the Service will be handled by the Saga District Court as the exclusive court of first instance.',
    )] },
    { heading: '15. Contact', blocks: [p(
      `For questions about these Terms, email ${MAIL}.`,
    )] },
  ],
};

export const LEGAL = {
  privacy: { ja: privacyJa, en: privacyEn },
  terms: { ja: termsJa, en: termsEn },
};

// The document in a language (English for 'en', else Japanese).
export function legalDoc(doc, lang) {
  return LEGAL[doc][lang === 'en' ? 'en' : 'ja'];
}
