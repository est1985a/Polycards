// All of the app's own text, in Japanese (the default language).
// Each entry is a key and its text. {name} in a text is a placeholder: the app fills it in
// (a number, a word, a date…). Keep every placeholder when writing another language.
// An entry may also be a function of the placeholders, e.g. ({ n }) => (n === 1 ? "1 card" : `${n} cards`),
// for text that changes with a number (English plurals). "" means "show nothing here".
// Not in here: word and card content from the database,
// avatar names, theme names and the direction labels ("English to Japanese" / "Japanese to English").
export default {
  // Shared: used on several screens
  "common.loading": "読み込み中…",
  "common.cancel": "キャンセル",
  "common.close": "閉じる", // read aloud for the × button of a pop-up
  "common.mastered": "Mastered", // a card that was learned for good (after Lv7)
  "common.backToDashboard": "マイデッキに戻る", // back button above the Mastered list, the word list and the review

  // Header at the top of every screen: logo button and gacha button (read aloud only)
  "header.home": "マイデッキ", // the Polyvo logo, which goes back to My Cards
  "header.gacha": "ガチャ",
  "header.gachaTickets": "ガチャ (券 {n}枚)", // gacha button when the student has {n} tickets

  // Account menu (the round button with the student's initial)
  "menu.account": "アカウント",
  "menu.accountNewTheme": "アカウント（新しいテーマがあります）", // read aloud when the dot shows (a new theme is unlocked)
  "menu.rank": "ランク {n}",
  "menu.stats": "学習の記録", // opens the stats page
  "menu.joinClass": "クラスに参加", // opens the join-a-class pop-up
  "menu.settings": "設定",
  "menu.help": "使い方", // opens the "What is Polyvo?" pop-up
  "menu.signOut": "ログアウト",
  "menu.signOutConfirm": "ログアウトしますか？",

  // Bottom tab bar
  "tabs.myCards": "マイデッキ",
  "tabs.cardSets": "単語パック",
  "tabs.training": "練習＆ゲーム",
  "tabs.class": "クラス",
  "tabs.teacher": "先生", // only for teacher accounts

  // My Cards dashboard: review button and マイデッキ list
  "myCards.startReview": "復習を始める",
  "myCards.dueTotal": "全{n}枚の復習があります", // under 復習を始める when more cards are due than one review holds
  "myCards.sessionCount": "{n}枚", // pill on the review button: cards in this review
  "myCards.nothingDue": "復習するカードはありません",
  "myCards.nextReview": "次の復習：{when}に {n}枚", // {when} is a time.* text, e.g. 2時間後 / 10月15日
  "myCards.nothingDueAlert": "今は復習するカードがありません。", // browser alert
  "myCards.mastered": "Mastered {n}", // button that opens the Mastered list; {n} = number of Mastered cards
  "myCards.myDecks": "追加したパック", // heading of the student's decks
  "myCards.sort.label": "並び順", // sort switch above the student's packs (My Deck, game chooser)
  "myCards.sort.library": "単語パック順",
  "myCards.sort.newest": "新しい順",
  "myCards.sort.oldest": "古い順",
  "myCards.sort.otherGroup": "その他", // heading for packs the library doesn't list
  "myCards.deckDue": "復習 {n}枚", // pill on a deck row: due cards in that deck
  "myCards.deckNothingDue": "今は復習なし",
  "myCards.remove": "削除", // the × on a deck row
  "myCards.removing": "削除中…",
  "myCards.removeConfirm": "「{name}」をマイデッキから削除しますか？ほかのパックに入っていない単語は、復習の記録が消えます。", // browser confirm; {name} = deck name
  "myCards.empty.heading": "まだパックがありません", // shown when no decks are added yet
  "myCards.empty.body": "「単語パック」タブで教科書のユニットを選んで、「＋ マイデッキに追加」をタップしよう。追加したカードはここで復習できます。",
  "myCards.empty.button": "単語パックを見る", // button that opens the Card Sets tab

  // Player card and level chart on My Cards
  "stats.rankLabel": "ランク", // small label above the big "Rank N"
  "stats.rank": "Rank {n}",
  "stats.points": "{n} EXP",
  "stats.spellingBonus": "スペルボーナス {n} EXP", // points earned by correct spelling in typing mode
  "stats.openCollection": "ポリアバター図鑑を開く", // aria-label of the avatar on the player card
  "stats.toNextRank": "次のランクまで",
  "stats.toNextRankLeft": "あと{value}", // {value} = stats.toNextRankValue, in bold
  "stats.toNextRankValue": "{n} EXP → Rank {rank}", // points still needed, then the next rank
  "stats.chartTitle": "レベル別カード数",
  "stats.chartTotal": "全部で {n}枚",
  "stats.chartLevel": "Lv{n}", // label under each bar
  "stats.chartNote": "Lv7 のカードは約4か月後に復習。正解するとマスター！",
  // Stats page (学習の記録). Effort only: never accuracy.
  "stats.open": "学習の記録を見る", // aria-label of the player card (tapping it opens the stats page)
  "stats.openHint": "記録を見る", // small hint at the bottom right of the player card, followed by ›
  // My Deck: the streak strip in the player card (StreakStrip.jsx) and the personal-best toast.
  "dashStats.streak": "{n}日連続",
  "dashStats.today": "今日 {n}回",
  "dashStats.notYetToday": "今日まだ",
  "dashStats.start": "今日から連続記録をスタート！",
  "bestToast.day": "自己ベスト更新！（1日）",
  "bestToast.week": "自己ベスト更新！（1週間）",
  "bestToast.both": "自己ベスト更新！（1日・1週間）",
  "stats.pageTitle": "学習の記録",
  "stats.streakDays": "{n}日連続", // {n} = the streak, in big numbers
  "stats.streakBest": "ベスト {n}日",
  "stats.streakKeep": "今日も復習して記録をのばそう！", // streak alive, today not done yet
  "stats.streakStart": "今日から始めよう！", // no streak
  "stats.bestsTitle": "自己ベスト", // stats page card: most reviews in a day / week / month
  "stats.bestDay": "1日",
  "stats.bestWeek": "1週間", // Monday–Sunday, the same week as the class ranking
  "stats.bestMonth": "1か月",
  "stats.bestReviews": "{n}回", // the record, in big numbers
  "stats.shortDate": "{month}/{day}", // when a record was set (this year)
  "stats.shortDateYear": "{year}/{month}/{day}", // when a record was set (another year)
  "stats.bestWeekRange": "{start}–{end}", // {start} / {end} = stats.shortDate or stats.shortDateYear
  "stats.currentDay": "今日 {n}回",
  "stats.currentWeek": "今週 {n}回",
  "stats.currentMonth": "今月 {n}回",
  "stats.newBest": "自己ベスト！", // gold tag when the current day / week / month is the record
  "stats.calendarTitle": "勉強した日",
  "stats.monthTitle": "{year}年{month}月", // the month shown by the calendar and the chart; {month} is 1–12
  "stats.prevMonth": "前の月",
  "stats.nextMonth": "次の月",
  "stats.weekday0": "日", // calendar weekday row, Sunday first
  "stats.weekday1": "月",
  "stats.weekday2": "火",
  "stats.weekday3": "水",
  "stats.weekday4": "木",
  "stats.weekday5": "金",
  "stats.weekday6": "土",
  "stats.monthStudied": "この月は{n}日勉強しました",
  "stats.date": "{month}月{day}日", // {date} in stats.dayDetail
  "stats.dayDetail": "{date}：{n}回", // shown when a day is tapped
  "stats.chartMonthTitle": "復習回数", // followed by the month name
  "stats.monthReviews": "この月の復習回数：{n}回",
  "stats.less": "少ない", // calendar legend
  "stats.more": "多い",
  "stats.totalsTitle": "これまでの合計",
  "stats.totalReviews": "復習回数",
  "stats.totalDays": "勉強した日",
  "stats.totalSpelled": "スペル正解",
  "stats.totalMastered": "マスターしたカード",
  "stats.troubleTitle": "苦手な単語",
  "stats.troubleNote": "最近30日で「まだ」「わからない」が多かった単語",
  "stats.troubleCount": "{n}回", // how many times the word was missed
  "stats.troubleEmpty": "苦手な単語はありません。すごい！",
  "stats.empty": "まだ記録がありません。マイデッキで復習すると、ここに記録が出ます。",

  // 答え方 switch (My Cards and settings): how Japanese → English cards are answered
  "answerMode.title": "答え方（日本語 → English）",
  "answerMode.label": "答え方", // read aloud for the switch
  "answerMode.tap": "タップ", // answer with the buttons (tap 答えを見る, then まだ / わかった)
  "answerMode.tap.note": "答えを見て、「わかった」か「まだ」で答えます",
  "answerMode.typing": "タイピング",
  "answerMode.typing.note": "英語をタイプして答えます。正しいスペルで +1 EXP",
  "answerMode.handwriting": "手書き",
  "answerMode.handwriting.note": "英語を手書きで答えます。正しく書けたら +1 EXP",

  // Review and Card Sets drill: the study card and the answer area
  "review.questionEn2jp": "この単語は日本語で何と言いますか？",
  "review.questionJp2en": "この単語は英語で何と言いますか？",
  "review.progress": "覚えた: {cleared} ・ 残り: {left}", // top right: cards done and cards left
  "review.defaultName": "復習", // review title when it isn't one deck
  "review.launchCount": "{n}枚", // review deal-in: this session's cards, shown during the shuffle
  "review.launchCheer": "がんばろう！", // review deal-in: the Polyavatar's speech bubble
  "review.tapToFlip": "タップしてめくる", // pulsing hint on the front of the card
  "speech.listen": "発音を聞く", // aria-label of the speaker button (cards and word list)
  "review.answerPill": "答え", // small label on the back of the card
  "review.levelChip": "Lv {n}", // the card's level, top right of the card
  "review.levelUp": "Lv {n}!", // floats up after a correct answer
  "review.levelUpMastered": "Mastered!", // floats up when a Lv7 card becomes Mastered
  "review.showAnswer": "答えを見る",
  "review.notYet.en": "Still learning", // English line of the "not yet" answer button
  "review.notYet.ja": "まだ", // Japanese line of the same button (under the English, in Japanese mode)
  "review.gotIt.en": "I knew it", // English line of the "I knew it" answer button
  "review.gotIt.ja": "わかった", // Japanese line of the same button
  "review.notYetNote": "「まだ」でも大丈夫！すぐにまた出てきます", // under the two answer buttons
  "review.typingLabel": "英語で答えを入力", // read aloud for the typing box
  "review.typingPlaceholder": "English", // gray text in the empty typing box
  "review.otherMeaning": "それも正しい意味ですが、この単語ではありません。もう一度！", // typed another word with the same meaning; one more try
  "review.dontKnow": "わからない",
  "review.checking": "確認中…", // while checking a typed answer
  "review.submit": "答える",
  "review.correct": "✓ 正解！", // typed with the right spelling
  "review.close": "おしい！", // typed one letter off
  "review.yourAnswer": "あなたの答え: {answer}",
  "review.rightAnswer": "正しい答え: {answer}",
  "review.textbookAnswer": "教科書の答え: {answer}", // an alternate answer was accepted
  "review.spellBonus": "スペル +1 EXP", // floats up: one bonus point for the right spelling
  "review.next": "次へ",
  "review.previousCard": "前のカード", // label of the chip showing the last card's answer
  "review.undo": "元に戻す", // button on that chip: takes back the last まだ / わかった
  "review.undoAria": "前のカードの答えを元に戻す", // aria-label of that button
  "review.autoPlayOn": "自動再生オン", // hint under the review's sound switches (SoundToggles)
  "review.autoPlayOff": "自動再生オフ",
  "review.sfxOn": "効果音オン",
  "review.sfxOff": "効果音オフ",
  "review.allCleared": "全部クリアしました！", // end of a review or drill
  "review.continue": "続けて復習する（{n}枚）", // 全部クリア panel: starts the next set of the same review
  "review.moreDue": "いま復習できるカード：全{n}枚",
  "review.nothingMoreDue": "今は復習するカードはありません",

  // 手書き answer mode (Apple Pencil) in reviews
  "handwriting.hint": "1マスに1文字ずつ書いてください",
  "handwriting.boxLabel": "{n}文字目", // read aloud for each letter box: "letter number {n}"
  "handwriting.clear": "消す", // erase the selected box
  "handwriting.undo": "戻す", // undo the last stroke
  "handwriting.submit": "答える",
  "handwriting.reading": "読み取り中…", // while the app reads the handwriting
  "handwriting.loading": "準備中…", // the letter boxes wait until the letter model is ready
  "handwriting.read": "読み取り: {answer}", // what the app read in the boxes
  "handwriting.lenient": "「{target}」が「{read}」に見えるかも。気をつけて書こう！", // e.g. the i looks like an l
  "handwriting.unavailable": "手書きの準備ができませんでした。今回はタイピングで答えてください。",

  // Letter practice (れんしゅう？ under a red / orange box after a handwriting answer)
  "practice.chip": "れんしゅう？",
  "practice.chipAria": "「{letter}」をれんしゅうする",
  "practice.title": "「{letter}」をれんしゅうしよう",
  "practice.caseSwitch": "大文字・小文字", // B ⇄ b switch (aria-label)
  "practice.guideAria": "「{letter}」の書き順",
  "practice.replay": "もう一度見る", // play the stroke order again
  "practice.boxLabel": "れんしゅう {n}マス目",
  "practice.clear": "消す",
  "practice.close": "とじる",
  "practice.loading": "準備中…",
  "practice.unavailable": "手書きの準備ができませんでした",
  "practice.done": "できた！", // all 4 boxes green
  "practice.again": "もう一回",
  "practice.nextLetter": "次の文字へ", // Training tab only: go on to the next letter

  // Training tab (トレーニング)
  "training.title": "練習",
  "training.abc.title": "ABCを書こう",
  "training.abc.description": "アルファベットを書く練習",
  "training.abc.pencil": "1マスに1文字ずつ書こう",
  "training.abc.capitals": "大文字",
  "training.abc.small": "小文字",
  "training.abc.doneCount": "{n} / 26 できた", // letters completed this visit
  "training.abc.doneAria": "{letter}（できた）", // read aloud for a completed letter
  "training.prev": "前の文字",
  "training.next": "次の文字",

  // 練習＆ゲーム: the practice games (reviewed by Andre 2026-12-28)
  "games.title": "ゲーム",
  "games.subtitle": "ゲームで練習",
  "games.button": "ゲーム", // small button on a pack's word list, next to おためしドリル
  "games.match.name": "マッチラッシュ",
  "games.match.description": "英語と日本語のペアをできるだけ速くタップしよう！",
  "games.listening.name": "リスニング",
  "games.listening.description": "音声を聞いて、正しい意味を選ぼう！",
  "games.scramble.name": "並べかえ",
  "games.scramble.description": "文字を並べかえて英単語をつくろう！",
  "games.memory.name": "神経衰弱",
  "games.memory.description": "カードをめくって、英語と日本語のペアを見つけよう！",
  "games.memory.pairs": "ペア {n} / {total}", // Memory progress
  "games.memory.cardAria": "カード {n}（うら）", // read aloud for a face-down card
  "games.speed.name": "スピードクイズ",
  "games.speed.description": "60秒で、英単語の意味をできるだけたくさん答えよう！",
  "games.timeLeft": "のこり時間", // read aloud for Speed Quiz's countdown
  "games.possort.name": "品詞ソート",
  "games.possort.description": "単語を正しい品詞のグループに分けよう！",
  "games.possort.help": "品詞の説明を見る", // aria-label of the (?) button
  "games.possort.binsLabel": "品詞のグループ", // read aloud for the bins
  "games.rain.name": "ワードレイン",
  "games.rain.description": "落ちてくる意味に合う英単語を答えよう！",
  "games.rain.modeLabel": "答え方", // タップ / タイピング switch on the ready screen
  "games.rain.lives": "ライフ {n}", // read aloud for the hearts
  "games.rain.typeHere": "英語でタイプ", // placeholder of the typing box
  "games.gap.name": "穴うめ",
  "games.gap.description": "日本語訳を見て、例文の空らんに入る英単語を答えよう！",
  "games.gap.modeLabel": "答え方", // タップ / タイピング switch on the ready screen
  "games.gap.typeHere": "空らんの英語をタイプ", // placeholder of the typing box
  "games.gap.close": "おしい！もう一度", // a close spelling, one more try
  "games.gap.blank": "空らん", // read aloud for the gap in the sentence
  "games.gap.hint": "もとの形：{word}", // read aloud for the small (run) under the gap
  "games.choose.title": "単語を選ぶ",
  "games.choose.limit": "パックは5つまで",
  "games.choose.count": "{n}/5",
  "games.choose.myPacks": "追加したパック",
  "games.otherPacksTab": "他のパック",
  "games.choose.randomPlay": "マイデッキからランダムで遊ぶ",
  "games.choose.tabsLabel": "パックの種類", // read aloud for the 追加したパック | 他のパック switch
  "games.choose.untickAria": "{name}をはずす", // × on a ticked-pack chip
  "games.choose.selected": "選択中", // badge on a ticked pack while browsing
  "games.choose.noPacks": "まだパックを追加していません",
  "games.choose.tickAria": "{name}を選ぶ", // checkbox label
  "games.start": "スタート",
  "games.notEnough": "単語が足りません",
  "games.bestNote": "ベストは1つのパックで遊んだときだけ記録されます",
  "games.noLevels": "ゲームの結果はマイデッキのレベルに影響しません",
  "games.time": "タイム",
  "games.correct": "正解",
  "games.hint": "ヒント",
  "games.best": "ベスト",
  "games.newBest": "ベスト更新！",
  "games.again": "もう一度",
  "games.back": "戻る",
  "games.seconds": "{n}秒", // a time, e.g. 42.3秒
  "games.penalty": "+{n}秒", // Match Rush wrong pair / Scramble hint
  "games.score": "{n} / {total}", // correct answers out of the questions
  "games.wordCount": "{n}語", // how many words the game uses
  "games.board": "ボード {n} / {total}", // Match Rush board number
  "games.question": "{n} / {total}", // question number
  "games.replay": "もう一度聞く", // Listening Pick replay button
  "games.right": "正解！",
  "games.wrong": "ざんねん…",
  "games.next": "次へ",
  "games.scrambleWrong": "ちがうみたい。タイルをタップして戻そう",
  "games.loadFailed": "単語を読み込めませんでした。もう一度ためしてね",
  "games.openFor": "{name}でゲーム", // aria-label of the game button on a My Deck pack row
  "games.pickerTitle": "ゲームで練習",
  "games.quit": "やめる", // leave a game before it ends
  "games.source.random": "マイデッキからランダム",
  "games.source.mix": "{n}つのパック", // a mix of packs
  // ABC ticket rewards (supabase/polycards-training-rewards.sql): one for A–Z, one for a–z
  "training.reward.locked": "26文字ぜんぶできたら ガチャ券1枚！",
  "training.reward.ready": "26文字ぜんぶできた！",
  "training.reward.claim": "ガチャ券をもらう",
  "training.reward.claiming": "もらっています…",
  "training.reward.claimed": "ガチャ券ゲット済み！",
  "training.reward.justGot": "+1 ガチャ券！",
  "training.reward.toGacha": "ガチャへ",
  "training.reward.pill": "ガチャ券×{n}", // Training menu: tickets still to win
  "training.reward.pillDone": "ゲット済み",
  "training.reward.pillAria": "ガチャ券があと{n}枚もらえます",
  "training.reward.pillDoneAria": "ガチャ券はぜんぶゲット済みです",
  "practice.hint.shape": "お手本をよく見て、もう一度書いてみよう",
  "practice.hint.ascender": "{letter} のたて線は、いちばん上の線までのばそう",
  "practice.hint.tail": "下の線までのばそう",
  "practice.hint.small": "小文字の {letter} は2本目と3本目の線のあいだに書こう",
  "practice.hint.capital": "大文字は上の線から3本目の線までの高さで書こう",
  "practice.hint.baseline": "赤い線の上にのせよう",
  "practice.hint.capitalI": "大文字の I は上と下に短い横線を書こう",
  "practice.hint.dot": "{letter} の点をわすれずに、2本目の線より上に書こう",
  "practice.hint.erase": "書き直すときは「消す」をタップしてね", // under every hint
  "practice.hint.retry": "もう一度書いてね", // a box that couldn't be read (slow or failed)
  // One line per stroke under the stroke-order guide
  "practice.stroke.down": "上から下へまっすぐ",
  "practice.stroke.across": "左から右へまっすぐ",
  "practice.stroke.barTop": "上の線に短い横線",
  "practice.stroke.barBottom": "赤い線に短い横線",
  "practice.stroke.slantDownLeft": "左下へななめに",
  "practice.stroke.slantDownRight": "右下へななめに",
  "practice.stroke.slantUpRight": "右上へななめに",
  "practice.stroke.bumps": "右に2つふくらませる",
  "practice.stroke.bowlRight": "右に大きくふくらませる",
  "practice.stroke.bowlThenLeg": "右にふくらませて、右下へ",
  "practice.stroke.cLeft": "右上から左回りに",
  "practice.stroke.circleLeft": "上から左回りにひと回り",
  "practice.stroke.gShape": "左回りに書いて、内側へ横線",
  "practice.stroke.downHookLeft": "下へおりて、左へまげる",
  "practice.stroke.downThenRight": "下へおりて、右へ",
  "practice.stroke.uShape": "下へおりて、丸く右へ上がる",
  "practice.stroke.vee": "右下へおりて、右上へ上がる",
  "practice.stroke.doubleVee": "下・上・下・上とつづけて",
  "practice.stroke.zShape": "右へ、左下へ、右へ",
  "practice.stroke.sShape": "右上からSの形に",
  "practice.stroke.circleThenDown": "左回りに丸く書いて、下へまっすぐ",
  "practice.stroke.circleThenUpDown": "左回りに丸く書いて、上まで上がり、下へ",
  "practice.stroke.circleThenHook": "左回りに丸く書いて、下へおりて左へまげる",
  "practice.stroke.downThenRound": "下へおりて、もどって右に丸く",
  "practice.stroke.eShape": "右へ横線、そのまま左回りに",
  "practice.stroke.hookDown": "右上から曲がって、下へ",
  "practice.stroke.dot": "点を打つ",
  "practice.stroke.angle": "左へななめにおりて、右下へ",
  "practice.stroke.downThenHump": "下へおりて、もどって山を1つ",
  "practice.stroke.downThenTwoHumps": "下へおりて、もどって山を2つ",
  "practice.stroke.downThenShoulder": "下へおりて、もどって右へ少し",
  "practice.stroke.downCurveRight": "下へおりて、右へ曲げる",
  "practice.stroke.uThenDown": "下へおりて丸く上がり、まっすぐ下へ",

  // Back of the card: example sentence
  "wordInfo.example": "例文",

  // Mastered list (opened from the Mastered button on My Cards)
  "mastered.restore": "復習に戻す", // put a Mastered card back into reviews
  "mastered.restoreConfirm": "復習に戻しますか？",
  "mastered.restoreYes": "戻す",
  "mastered.empty": "まだマスターしたカードはありません",

  // Review plan pop-up (tap the review button when nothing is due)
  "reviewPlan.title": "復習の予定",
  "reviewPlan.today": "今日",
  "reviewPlan.tomorrow": "明日",
  "reviewPlan.todayEmpty": "今日はもう復習はありません",
  "reviewPlan.tomorrowEmpty": "明日の復習はありません",
  "reviewPlan.total": "合計 {n}枚", // cards that day
  "reviewPlan.hourCount": "+{n}枚", // cards coming due in that hour
  "reviewPlan.runningTotal": "計{n}枚", // cards waiting by that hour, counted from now

  // Card Sets tab: hub, textbook / unit / deck lists, add-to-My-Cards
  "cardSets.title": "Word Packs",
  "cardSets.titleJa": "単語パック", // small Japanese line next to the title
  "cardSets.hubIntro": "教科書パックは授業で習う単語、セレクトパックはテーマ別の単語です。パックを開いて単語を見てから、マイデッキに追加しよう！",
  "cardSets.textbooks": "Textbook Packs",
  "cardSets.textbooksLabel": "教科書パック",
  "cardSets.textbooksNote": "教科書のユニットごとにまとめた単語セット",
  "cardSets.tests": "Select Packs",
  "cardSets.testsLabel": "セレクトパック",
  "cardSets.testsNote": "テーマや目的別の単語セット",
  "cardSets.comingSoon": "準備中 — Coming soon",
  "cardSets.comingSoonNote": "英検などのセットは、もうすぐ追加されます。",
  "cardSets.loading": "ライブラリを読み込み中…",
  "cardSets.levelSwitchLabel": "School level", // read aloud for the 中学 / 高校 switch
  "cardSets.levelJHS": "中学 · JHS",
  "cardSets.levelHS": "高校 · HS",
  "cardSets.levelOther": "その他",
  "cardSets.noTextbooks": "まだ教科書がありません。",
  "cardSets.noUnits": "まだユニットがありません。",
  "cardSets.noDecks": "まだパックがありません。",
  "cardSets.unitCount": "{n} ユニット",
  "cardSets.deckCount": "{n}パック",
  "cardSets.wordCount": "{n}語",
  "cardSets.addedBadge": "追加済み", // pill on a deck already in My Cards
  "cardSets.add": "＋ マイデッキに追加",
  "cardSets.addCounts": "＋ マイデッキに追加（新しい単語 {new} · 所持済み {owned}）", // when some words are already owned (words, not cards)
  "cardSets.addAllOwned": "＋ マイデッキに追加（ぜんぶ所持済み）", // when every word is already owned
  "cardSets.adding": "追加中…",
  "cardSets.added": "✓ マイデッキに追加済み",
  "cardSets.goToMyDeck": "マイデッキへ ›", // word list's main button once the deck is added
  "cardSets.deckEmpty": "このパックにはまだカードがありません。", // browser alert
  "cardSets.signInToAdd": "マイデッキに追加するには、ログインしてください。", // browser alert

  // Pack opening after Add to My Cards (PackOpening.jsx). Counts are words, not cards.
  "pack.dialog": "パックを開けています", // read aloud for the pop-up
  "pack.tapToSkip": "タップでスキップ",
  "pack.owned": "所持済み", // on a grayed card the student already has
  "pack.more": "ほか {n}語", // under the fan when the pack has more words than are shown
  "pack.deckLabel": "マイデッキ", // under the deck the new cards fly into
  "pack.addedLine": "{n}語をマイデッキに追加しました！",
  "pack.addedPlain": "マイデッキに追加しました！", // when the owned check failed
  "pack.ownedLine": "{n}語はもう持っているので、追加しませんでした。今までの進み具合はそのままです。",
  "pack.ownedList": "もう持っている単語",
  "pack.allOwned": "このパックの単語は、ぜんぶもう持っています！",
  "pack.allOwnedNote": "同じ単語が2回追加されることはありません。",
  "pack.reviewNow": "今すぐ復習する", // main button: review this pack's new words now
  "pack.goToMyDeck": "マイデッキへ", // main button when every word was already owned
  "pack.later": "あとで", // closes the pop-up and stays on the pack

  // Word list of a Card Sets deck (before the drill)
  "wordList.wordCount": "{n}語",
  "wordList.hideSwitch": "日本語をかくす", // switch that covers the Japanese words
  "wordList.tapToShow": "タップで表示", // on a covered Japanese word
  "wordList.showWord": "日本語を見る: {word}", // read aloud; {word} = the English word
  "wordList.hideWord": "日本語をかくす: {word}", // read aloud; {word} = the English word
  "wordList.owned": "所持済み", // small tag on a word the student already has (only before the deck is added)
  "wordList.startDrill": "おためしドリル", // small button: the drill saves nothing, so it is only a try

  // Gacha screen and the pull result
  "gacha.title": "ガチャ",
  "gacha.collectionButtonAria": "ポリアバター図鑑 {owned} / {total}", // read aloud for the arcade button that opens the collection: owned / all
  "gacha.tickets": "ガチャ券",
  "gacha.ticketCount": "× {n}",
  "gacha.pull": "ガチャを回す",
  "gacha.pulling": "回しています…",
  "gacha.noTicketsNote": "ガチャ券がありません。復習してガチャ券をもらおう！",
  "gacha.ticketTomorrow": "今日のガチャ券はゲット！ 次の券は明日もらえます", // today's review ticket is already earned
  "gacha.toNextTicket": "次のガチャ券まで あと {n}回",
  "gacha.perTicket": "カードを{n}回復習するごとに 1枚（1日1枚まで）", // one ticket per {n} reviews, at most one a day
  "gacha.spellToNext": "スペルのガチャ券まで あと {n} EXP",
  "gacha.spellPerTicket": "スペルボーナス {n} EXPごとに 1枚", // spelling tickets have no daily cap
  "gacha.odds": "出る確率", // heading of the chance boxes
  "gacha.percent": "{n}%",
  "gacha.noRepeats": "同じポリアバターは出ません。毎回新しいポリアバター！",
  "gacha.event.limited": "期間限定", // pill on the event sign by the gacha machine
  // One set of keys per event (the key from EVENT_SERIES in gacha.js).
  "gacha.event.sign.halloween2026": "ハロウィンのポリアバターが{month}月{day}日までガチャに登場中！", // event sign; {month} is 1–12, the last day (Japan time)
  "gacha.event.sign.christmas2026": "クリスマスのポリアバターが{month}月{day}日までガチャに登場中！", // same pattern as Halloween
  "gacha.event.shareTitle.halloween2026": "ハロウィン 2026", // odds box: chance the Polyavatar comes from the event set
  "gacha.event.shareTitle.christmas2026": "クリスマス 2026",
  "gacha.event.shareNote.halloween2026": "ハロウィンのポリアバターが出る確率", // under that box
  "gacha.event.shareNote.christmas2026": "クリスマスのポリアバターが出る確率", // same pattern as Halloween
  "gacha.result": "ガチャの結果", // read aloud for the result pop-up
  "gacha.tapToSkip": "タップでスキップ", // under the capsule animation
  "gacha.new": "NEW!",
  "gacha.avatar": "ポリアバター", // small label above the avatar's name
  "gacha.avatarFallback": "ポリアバター", // read aloud for an avatar picture with no name
  "gacha.starterAvatarLabel": "ポリアバター", // read aloud for the starter cat picture
  "gacha.equip": "つける", // wear this avatar
  "gacha.equipping": "つけています…",
  "gacha.wearing": "使用中", // this avatar is being worn
  "gacha.again": "もう一回 {left}", // pull again; {left} = gacha.ticketsLeft, in small text
  "gacha.ticketsLeft": "(のこり 券 {n}枚)",
  "gacha.close": "閉じる",

  // Avatar collection (ポリアバター図鑑)
  "collection.back": "ガチャ",
  "collection.backToDashboard": "戻る", // back button when the collection was opened from the player card
  "collection.title": "ポリアバター図鑑",
  "collection.wornAvatar": "使用中のポリアバター", // heading of the summary panel
  "collection.notOwned": "まだ持っていないポリアバター", // read aloud for a dark silhouette tile
  "collection.silhouetteLabel": "？", // read aloud for a silhouette picture
  "collection.wornLabel": "{nameJa} ({nameEn}) 使用中", // read aloud for the avatar being worn
  "collection.equipLabel": "{nameJa} ({nameEn}) をつける", // read aloud for an owned avatar: tap to wear it
  "collection.tapToEnlarge": "タップで大きく", // hint under the worn Polyavatar in the summary panel
  "collection.viewLarge": "{nameJa} ({nameEn}) を大きく見る", // read aloud for the worn Polyavatar: tap to see it large
  "collection.viewerLabel": "ポリアバターを大きく見る", // read aloud for the large-view pop-up
  "collection.obtainedOn": "入手日：{year}年{month}月{day}日", // date the Polyavatar was obtained (Japan time); {month} is 1–12
  "collection.specialSeries": "スペシャル", // heading of the Special Polyavatars section
  "collection.specialIntro": "ランク80から10ランクごとにゲット", // next to the Special heading
  "collection.specialHow": "ランク{n}になるとゲット！", // a Special not reached yet
  "collection.series.halloween2026": "ハロウィン 2026", // heading of the Halloween 2026 event section
  "collection.series.christmas2026": "クリスマス 2026", // heading of the Christmas 2026 event section
  "collection.eventEnded": "期間終了", // small tag on the heading of an event section whose event is over
  "collection.seriesOwned": "{n}体", // count of an ended event section: only how many the student owns
  // read aloud for the small event mark next to 入手日 in the large view
  "collection.eventMarkLabel.halloween2026": "ハロウィン 2026 イベントのポリアバター",
  "collection.eventMarkLabel.christmas2026": "クリスマス 2026 イベントのポリアバター", // same pattern as Halloween

  // Rarity names (gacha screen, result, collection)
  "rarity.normal": "ノーマル",
  "rarity.rare": "レア",
  "rarity.superRare": "スーパーレア",
  "rarity.secret": "シークレット",
  "rarity.special": "スペシャル", // Special Polyavatars (Rank 80, 90 … 120; never from the gacha)

  // Settings screen (設定)
  "settings.back": "戻る",
  "settings.title": "設定",
  "settings.themes": "テーマ",
  "settings.themesFailed": "テーマを読み込めませんでした",
  "settings.themeLocked": "ランク {n} になると使えます", // after tapping a locked theme
  "settings.study": "学習", // section with session size and 答え方
  "settings.sessionSize": "1回の枚数", // how many cards one review has
  "settings.sessionSizeOption": "{n}枚", // the 10 / 20 / 30 choices
  "settings.sessionSizeNote": "1回の復習で出てくるカードの数",
  // only on a device where a pen has written in a letter box (from then on fingers only select a box)
  "settings.penReset": "指でも書けるようにする",
  "settings.penResetNote": "もう一度ペンで書くと、また指では書けなくなります。",
  "settings.penResetDone": "指でも書けるようになりました。",
  "settings.display": "表示", // section with reduce motion
  "settings.classes": "クラス", // section listing the classes the student is in
  "settings.noClasses": "まだクラスに入っていません",
  "settings.classesFailed": "クラスを読み込めませんでした",
  "settings.reduceMotion": "カードの動きを減らす",
  "settings.reduceMotionNote": "カードをめくる動きやキラキラを止めます",
  "settings.speech": "音", // section: auto-play, slow speech, sound effects
  "settings.autoPlay": "自動再生",
  "settings.autoPlayNote": "英語が出たときに自動で読み上げます",
  "settings.slowSpeech": "ゆっくり",
  "settings.slowSpeechNote": "ゆっくり読み上げます",
  "settings.sfx": "効果音",
  "settings.sfxNote": "答えたときやパック、ガチャで小さな音が鳴ります",
  "settings.language": "言語 / Language", // same text in every language, so a student can always find the way back
  "settings.languageJa": "日本語", // same text in every language
  "settings.languageEn": "English", // same text in every language

  // Themes: status lines on the tiles, the small preview, and the unlock pop-up
  "themes.fromStart": "はじめから", // available from the start
  "themes.unlockedAt": "ランク {n} で解放済み", // unlocked (at rank {n})
  "themes.unlocksAt": "ランク {n} で解放", // still locked: unlocks at rank {n}
  "themes.tileLabel": "{name}（{status}）", // read aloud for a tile; {status} = one of the three lines above
  "themes.previewLabel": "{name} のプレビュー", // read aloud for a theme picture
  "themes.previewRank": "ランク", // inside the tiny preview picture
  "themes.previewNotYet": "まだ", // inside the tiny preview picture
  "themes.previewGotIt": "わかった", // inside the tiny preview picture
  "themes.rankReached": "ランク {n} 達成！",
  "themes.newTheme": "新しいテーマ「{name}」が解放されました",
  "themes.others": "ほかにも {n} つのテーマが解放されています",
  "themes.useNow": "今すぐ使う",
  "themes.saving": "保存中…",
  "themes.later": "あとで",
  // Rank-up pop-up (RankUpSheet.jsx)
  "rankUp.title": "ランクアップ！",
  "rankUp.congrats": "おめでとう！ランクが上がりました",
  "rankUp.newTheme": "新しいテーマをゲット！",
  "rankUp.newThemeName": "テーマ「{name}」",
  "rankUp.moreThemes": "ほかにも {n} つのテーマをゲット",
  "rankUp.newSpecial": "スペシャルポリアバターをゲット！",
  "rankUp.nextReward": "あと{n}ランクで次のごほうび",
  "rankUp.nextTheme": "テーマ「{name}」（ランク{rank}）",
  "rankUp.nextSpecial": "スペシャルポリアバター（ランク{rank}）",
  "rankUp.allDone": "すべてのごほうびをゲットしました！これからも続けよう",
  "rankUp.saving": "保存中…",

  // "What is Polyvo?" pop-up (button at the top of My Cards; also 使い方 in the account menu)
  "about.button": "Polyvoとは？",
  "about.buttonLabel": "Polyvoとは？", // read aloud for the button
  "about.title": "Polyvoとは？",
  "about.subtitle": "ポリボのしくみ",
  "about.wordListSource": "単語リストの出典", // label above the CEFR-J citation at the bottom of the pop-up
  "about.intro.p1": "英単語をカードで覚えるアプリです。パックを集めて、自分だけのデッキを育てよう！",
  "about.packs.heading": "パックを選ぶ",
  "about.packs.p1": "「単語パック」タブで単語のパックを選びます。教科書パックは教科書のユニットごと、セレクトパックはテーマや目的別の単語です。",
  "about.packs.p2": "パックを開いて「＋ マイデッキに追加」をタップ。もう持っている単語は「所持済み」になり、二重には入りません。",
  "about.review.heading": "マイデッキで復習",
  "about.review.before": "毎日「マイデッキ」で復習しよう。「わかった」をタップするとカードのレベルが上がり、次に出てくるまでの時間がのびます。", // above the level chips
  "about.review.after": "「まだ」をタップするとレベルが少し下がって、早めにまた出てきます。まちがえても大丈夫。思い出そうとすること自体が勉強です。", // below the level chips
  "about.review.keys": "キーボードでも復習できます：↵ か スペースでめくる、← か 1 で「まだ」、→ か 2 で「わかった」、⌫ か ⌘Z（Ctrl+Z）で元に戻す、P で発音。", // keyboard shortcuts, src/lib/reviewKeys.js
  "about.ladderLabel": "レベルと次の復習まで", // read aloud for the row of level chips
  "about.ladderLevel": "Lv{n}", // one level chip (followed by its wait, a time.wait* text)
  "about.ladderMastered": "Mastered!", // last chip
  "about.honest.heading": "正直に答えよう",
  "about.honest.p1": "「わかった」「まだ」は正直に選ぼう。うそをついても得はしません。ガチャ券は、正解の数ではなく復習した回数でもらえます。",
  "about.modes.heading": "答え方を選ぶ",
  "about.modes.p1": "日本語 → English のカードは、答え方を選べます。マイデッキ、設定、復習の画面で切り替えられます（復習中もOK）。",
  "about.modes.tap": "タップ：答えを見て「わかった」か「まだ」を選ぶ",
  "about.modes.typing": "タイピング：英語をタイプして答える",
  "about.modes.handwriting": "手書き：英語を書いて答える。ペンでも指でもOK（一度ペンで書くと、その端末ではペンだけで書けます）。「れんしゅう？」で文字の練習もできます",
  "about.modes.p2": "スペルが正しいとボーナス +1 EXP！🔊 をタップすると発音が聞けます。",
  "about.modes.keys": "タイピングでは、↵ で答える、Shift+↵ で「わからない」、↵ か → で「次へ」。", // keyboard shortcuts
  "about.exp.heading": "EXPとランク",
  "about.exp.p1": "復習してカードのレベルが上がると、EXPがたまってランクが上がります。ランクは下がりません。",
  "about.exp.p2": "ランクが上がると、新しいテーマが使えるようになります（設定 → テーマで変更）。",
  // The numbers in about.tickets.p1 (カードを100回復習, 1日1枚, 150 EXP, ランク10ごと) are typed by hand.
  // Update them here and in en.js if gacha_setting('reviews_per_ticket') (or the daily cap),
  // gacha_setting('spelling_points_per_ticket') or the rank tickets change in Supabase.
  "about.tickets.heading": "ガチャ券とポリアバター",
  "about.tickets.p1": "ガチャ券は、カードを100回復習するごと（1日1枚まで）、スペルボーナス150 EXPごと、ランクが10上がるごとにもらえます。先生からもらえることもあります。ガチャを回して、ポリアバターを集めよう！",
  "about.tickets.p2": "スペシャルポリアバターは、ランク80から10ランクごとにゲットできます。",
  "about.training.heading": "練習＆ゲーム", // was トレーニング (tab renamed 2026-11-30)
  "about.training.p1": "「練習＆ゲーム」タブで、アルファベットの書き方を練習できます。",
  "about.training.p2": "大文字・小文字をそれぞれ26文字ぜんぶ書けたら、ガチャ券が1枚ずつもらえます。",
  "about.training.p3": "ゲーム（マッチラッシュ・リスニング・並べかえ・神経衰弱・スピードクイズ・穴うめ・品詞ソート・ワードレイン）で、パックの単語を楽しく練習できます。ゲームの結果はマイデッキのレベルに影響しません。",
  "about.class.heading": "クラス",
  "about.class.p1": "メニューの「クラスに参加」で、先生から聞いた参加コードを入力すると、先生のクラスに入れます。",
  "about.class.p2": "「クラス」タブで、今週のクラスランキング（タイピング・手書きで正しく答えた数、ニックネームで表示、月曜日にリセット）や、先生からの課題が見られます。",
  "about.stats.heading": "学習の記録",
  "about.stats.p1": "マイデッキの上にある、ランクとEXPのカードをタップすると、学習カレンダーや記録が見られます（メニューの「学習の記録」からも）。",
  "about.tips.heading": "上手に使うコツ",
  "about.tips.1": "毎日少しずつやろう。1回は{sessionSize}枚まで（設定で変えられます）。", // {sessionSize} = the student's 1回の枚数 (10, 20 or 30)
  "about.tips.2": "答えを見る前に、本気で思い出そう",
  "about.tips.3": "English → 日本語 と 日本語 → English は別のカードです",
  "about.more.summary": "もっと詳しく", // the closed part at the bottom (forgetting curve, research)
  "about.forgetting.heading": "忘れるのはふつうのこと",
  "about.forgetting.p1": "新しく覚えた単語は、何もしないと数日でほとんど忘れてしまいます。これは「忘却曲線」と言って、だれにでも起こることです。でも、忘れそうになったときにもう一度思い出すと、記憶は前よりずっと長く残ります。",
  "about.science.heading": "研究でわかっていること",
  "about.science.p1": "Polyvoは、研究で効果が確かめられている2つの方法を使っています。",
  "about.science.spaced": "時間をあけて復習する（Spaced repetition）：時間をあけて何回か復習する。一度にたくさんやるより、よく覚えられます。",
  "about.science.retrieval": "思い出す練習（Retrieval practice）：答えを見る前に、頭の中で思い出す。ただ読むだけより、記憶に残ります。",

  // 先生用ガイド: below the student part of the pop-up, only for teacher accounts (src/content/teacherGuide.js).
  // Button names are quoted exactly as the teacher screens show them; update both if a label changes.
  "teacherGuide.title": "先生用ガイド",
  "teacherGuide.subtitle": "先生のアカウントだけに表示されます",
  "teacherGuide.open": "先生用ガイド", // pill on the teacher class list
  "teacherGuide.create.heading": "クラスを作って、生徒に参加してもらう",
  "teacherGuide.create.1": "「先生」タブ →「＋ クラスを作る」→ クラス名と年度を入れて「作る」。",
  "teacherGuide.create.2": "クラスを開くと参加コード（6文字）が出ます。「コピー」で配るか、「大きく表示」でプロジェクターに映します。",
  "teacherGuide.create.3": "生徒は、メニュー →「クラスに参加」→ コードを入力 → 本名・出席番号 → クラスでのニックネーム →「参加する」。（「クラス」タブの「＋ クラスに参加」からも参加できます。）",
  "teacherGuide.home.heading": "クラス一覧：全クラスのようす",
  "teacherGuide.home.p1": "「先生」タブを開くと、クラスごとに、7日間に学習した生徒の人数、期限が近い課題、答え方を確認したほうがいいかもしれない生徒の人数（金色の旗）が見られます。",
  "teacherGuide.home.p2": "課題は、期限の7日前から7日後まで表示されます。全員が完了すると消えます。クラスをタップすると、くわしいようすが見られます。",
  "teacherGuide.search.heading": "生徒を検索して追加する",
  "teacherGuide.search.1": "クラスを開いて「名簿」→「＋ 生徒を追加」。",
  "teacherGuide.search.2": "ユーザー名・名前・メールで検索します（2文字以上）。一度もログインしていない生徒と、この学校のクラスにまだいない生徒は見つかりません（参加コードか名簿の貼り付けで参加してもらいます）。",
  "teacherGuide.search.3": "「選ぶ」→ 本名と出席番号を入れて「追加」。",
  "teacherGuide.roster.heading": "名簿：本名と出席番号",
  "teacherGuide.roster.p1": "「名簿」で生徒の「編集」をタップすると、本名・出席番号・ニックネームを直せます。「外す」でクラスから外せます。",
  "teacherGuide.roster.p2": "出席番号は、そのクラスの先生だけが見られます。本名は、この学校のほかの先生も「学校」→「生徒」で見られます。クラスメイトに見えるのはニックネームだけです。",
  "teacherGuide.roster.p3": "出席番号が同じ生徒がいると、番号の横に金色の「!」が出ます。",
  "teacherGuide.paste.heading": "名簿を貼り付け：ログインで自動参加",
  "teacherGuide.paste.1": "「名簿」で「＋ 名簿を貼り付け」をタップします。",
  "teacherGuide.paste.2": "ExcelやGoogleスプレッドシートから「出席番号・名前・メールアドレス」の3列をコピーして貼り付け、「確認する」をタップします。",
  "teacherGuide.paste.3": "確認の表で状態（自動で参加・すぐ追加・招待・エラーなど）を見てから「名簿に追加」をタップします。",
  "teacherGuide.paste.p1": "まだログインしていない生徒は名簿に「未ログイン」と出ます。学校のGoogleアカウントで初めてログインすると自動でクラスに入り、生徒はニックネームを決めるだけです。すでにログインしたことがある生徒は、すぐクラスに入ります。",
  "teacherGuide.paste.p2": "参加コードもこれまでどおり使えます。",
  "teacherGuide.invite.heading": "招待：学校のドメイン以外のメールアドレス",
  "teacherGuide.invite.p1": "名簿を貼り付けると、学校の確認済みドメイン以外のメールアドレスは「招待」になります（確認済みドメインがない学校では全員が招待です）。学校のドメインのメールアドレスを使う生徒は、これまでどおり自動でクラスに入ります。",
  "teacherGuide.invite.1": "メールは送られません。生徒には、そのメールアドレスでPolyvoにログインして「参加する」をタップするように伝えてください。",
  "teacherGuide.invite.2": "メールアドレスは、生徒のアドレスとまったく同じように入力してください（Gmailの「.」も含めて）。",
  "teacherGuide.invite.3": "招待の期限は30日です。「辞退」や「期限切れ」になったら、「名簿」の「招待」で「再招待」をタップします。",
  "teacherGuide.invite.4": "招待は1校につき1日100件までです（日本時間の0時にリセット）。取り消しても件数は戻りません。",
  "teacherGuide.invite.p2": "生徒が「参加する」をタップするまでは、その生徒は名簿に入らず、先生も学習の記録を見ることはできません。",
  "teacherGuide.student.heading": "生徒の記録と「答え方のようす」",
  "teacherGuide.student.p1": "「名簿」か「一覧」で生徒の名前をタップすると、その生徒のページが開きます。ランク、レベル別のカード数、学習カレンダーなど、生徒本人の「学習の記録」と同じ内容です（学習量だけで、正答率は出ません）。",
  "teacherGuide.student.p2": "下の「答え方のようす」は、日本語 → English のカードの答え方を見るヒントです（30日間）。",
  "teacherGuide.honesty.gap": "タップで「わかった」を選んだ割合と、スペル正解の割合をくらべます。差が30ポイント以上だと「確認したほうがいいかも」と出ます。",
  "teacherGuide.honesty.speed": "カードが出てから1秒未満でめくった「わかった」が50%以上のときも、「確認したほうがいいかも」と出ます。",
  "teacherGuide.honesty.data": "それぞれ30回分の答えがたまるまでは「データ不足」です。",
  "teacherGuide.honesty.note": "これはヒントで、証拠ではありません。スペルは「わかる」より難しいので、少しの差はふつうです。気になるときは本人と話してみてください。",
  "teacherGuide.overview.heading": "一覧と、よく間違えた単語",
  "teacherGuide.overview.p1": "クラスを開いて「一覧」：生徒ごとの最終学習、復習回数、学習日数、連続日数、ランクなどが見られます。7日間・30日間を切り替えられ、見出しをタップすると並べ替えられます。",
  "teacherGuide.overview.p2": "その期間に復習していない生徒には「未学習」、答え方を確認したほうがいい生徒には金色の旗が付きます。",
  "teacherGuide.overview.p3": "「よく間違えた単語」は、生徒が初めて答えたときに「まだ」「わからない」だった単語です。単語をタップすると間違えた生徒が見られ、「コピー」で単語リストをコピーできます（小テストの準備に）。",
  "teacherGuide.assign.heading": "課題（パックを出す）",
  "teacherGuide.assign.1": "クラスを開いて「課題」→「＋ 課題を出す」→ 単語パックを選ぶ。先生のマイデッキには追加されません。",
  "teacherGuide.assign.2": "期限とメモ（どちらもなくてもOK）を決めて「課題を出す」。",
  "teacherGuide.assign.3": "課題をタップすると、生徒ごとの状態が見られます：未追加・学習中（%）・完了。",
  "teacherGuide.assign.p1": "生徒の「クラス」タブに課題が出て、タブに点が付きます。生徒は ① マイデッキに追加 → ② マイデッキで復習 → ③ 完了 と進みます。「完了」は、すべてのカードに1回以上正解したという意味で、「覚えた」という意味ではありません。",
  "teacherGuide.award.heading": "ガチャ券を贈る",
  "teacherGuide.award.1": "「名簿」で生徒にチェックを入れる（「全員を選ぶ」もあります）→「ガチャ券を贈る」。生徒のページからも贈れます。",
  "teacherGuide.award.2": "枚数（1〜10枚）とメッセージ（60文字まで、なくてもOK）を決めて「次へ」→「贈る」。",
  "teacherGuide.award.3": "生徒が次にアプリを開くと、メッセージ付きでお知らせが出ます。贈った記録はクラスの「最近のガチャ券」に残ります。",
  "teacherGuide.ranking.heading": "クラスのランキング",
  "teacherGuide.ranking.p1": "クラスを開いて「ランキング」→「生徒にランキングを表示」のスイッチでオン・オフします。オフでも先生には見えます。",
  "teacherGuide.ranking.p2": "今週（月曜〜日曜）、「タイピング」と「手書き」で正しいスペルで答えた数の順位をつけます。タップで答えた数は入らないので、速くタップするだけでは上がれません。復習回数は横に小さく表示します。同じ数のときは、先にその数に届いた生徒が上です。表示はニックネームだけです。ニックネームがない生徒と、0語の生徒は出ません。",
  "teacherGuide.csv.heading": "CSVで保存",
  "teacherGuide.csv.p1": "「CSVで保存」は3か所にあります。",
  "teacherGuide.csv.overview": "一覧：番号、名前、ニックネーム、最終学習、復習回数、学習日数、連続、ランク、カード、ガチャ券、要確認",
  "teacherGuide.csv.assignment": "課題のページ：生徒ごとの状態、進み具合（%）、Lv1以上のカード、全カード、マイデッキに追加したか",
  "teacherGuide.csv.awards": "最近のガチャ券：日時、先生、枚数、人数、生徒、メッセージ",
  "teacherGuide.csv.p2": "ExcelやNumbersで開けます。",
  "teacherGuide.school.heading": "学校のページ：先生・生徒・管理者",
  "teacherGuide.school.p1": "「先生」タブの上の「クラス｜学校」で「学校」をタップすると、学校名、確認済みドメイン、学校の先生の一覧が見られます。",
  "teacherGuide.school.p2": "新しい先生は、メニューの「先生として登録」から学校をさがして参加をリクエストします。管理者には「学校（1）」のように件数が出ます。「参加リクエスト」で「承認する」か「却下する」をタップしてください。承認されると、その先生に「先生」タブが表示されます。",
  "teacherGuide.school.p3": "管理者は、先生の一覧で「管理者にする」「管理者を外す」「学校から外す」ができます。管理者は1人以上必要です。学校から外した先生はその学校のクラスと生徒の一覧を見られなくなり、担当の先生がいなくなるクラスは、外した管理者が引き継ぎます。",
  "teacherGuide.school.p4": "「同じドメインの先生を自動で承認」（管理者だけに表示）をオンにすると、学校のドメインのGoogleアカウントの先生は、リクエストしてすぐ先生になります。生徒も同じドメインを使う学校では、生徒が先生として登録できてしまうので、オフのままにしてください。",
  "teacherGuide.school.p5": "「生徒」に切り替えると、この学校のクラスにいる生徒全員の名前、クラス、最終学習が見られます（アーカイブしたクラスは入りません）。名前で検索したり、クラスを選んだりできます。担当クラスの生徒をタップすると、その生徒のページが開きます。ほかの生徒をタップすると、担当の先生がわかります。",
  "teacherGuide.tips.heading": "先生へのヒント",
  "teacherGuide.tips.1": "今の単元の教科書パックを、マイデッキに追加するよう声をかけましょう。課題にすると、だれが追加したか見られます。",
  "teacherGuide.tips.2": "「わかった」「まだ」を正直に選ぶと復習がうまく働く、と生徒に伝えましょう。ガチャ券は正解の数ではなく、復習した回数でもらえます。",
  "teacherGuide.tips.3": "参加コードは「大きく表示」でプロジェクターに映すと便利です。",
  "teacherGuide.tips.4": "年度が終わったら、クラスをアーカイブしましょう（あとで元に戻せます）。",

  // Times and dates (Japan time): the 次の復習 line and the level ladder
  "time.minutesLater": "{n}分後", // in {n} minutes
  "time.hoursLater": "{n}時間後", // in {n} hours
  "time.monthDay": "{month}月{day}日", // a date like 10月15日; {month} is 1–12
  "time.waitHours": "{n}時間", // how long a level waits: {n} hours
  "time.waitDays": "{n}日", // {n} days
  "time.waitOneWeek": "1週間",
  "time.waitTwoWeeks": "2週間",
  "time.waitMonths": "{n}か月", // {n} months

  // 先生 tab (teacher accounts only): class list
  "teacher.title": "クラス",
  "teacher.createClass": "＋ クラスを作る",
  "teacher.className": "クラス名",
  "teacher.classNamePlaceholder": "例：1年A組",
  "teacher.schoolYear": "年度",
  "teacher.schoolYearValue": "{n}年度", // e.g. 2026年度
  "teacher.create": "作る",
  "teacher.creating": "作成中…",
  "teacher.showArchived": "アーカイブしたクラスを表示",
  "teacher.noClasses": "まだクラスがありません。「＋ クラスを作る」から始めましょう。",
  "teacher.noArchived": "アーカイブしたクラスはありません",
  "teacher.studentCount": "{n}人", // number of students in a class
  "teacher.archivedBadge": "アーカイブ",
  "teacher.backToClasses": "クラス一覧", // back button on a class page

  // 先生 tab: one class
  "teacher.roster": "生徒",
  "teacher.addStudent": "＋ 生徒を追加",
  "teacher.noStudents": "まだ生徒がいません。参加コードを生徒に伝えるか、「＋ 生徒を追加」で追加してください。",
  "teacher.colNumber": "番号",
  "teacher.colName": "名前",
  "teacher.colAccount": "アカウント",
  "teacher.edit": "編集",
  "teacher.editStudent": "{name}さんを編集", // read aloud
  "teacher.save": "保存",
  "teacher.saving": "保存中…",
  "teacher.remove": "外す",
  "teacher.removeConfirm": "{name}さんをこのクラスから外しますか？",
  "teacher.realName": "本名",
  "teacher.studentNumber": "出席番号",
  "teacher.studentNumberHint": "1〜99（なくてもOK）",
  "teacher.joinCode": "参加コード",
  "teacher.joinCodeHelp": "生徒はメニューの「クラスに参加」で、このコードを入力します。",
  "teacher.copy": "コピー",
  "teacher.copied": "コピーしました",
  "teacher.copyFailed": "コピーできませんでした",
  "teacher.showLarge": "大きく表示",
  "teacher.newCode": "新しいコードにする",
  "teacher.newCodeConfirm": "新しいコードにしますか？今のコードは使えなくなります。",
  "teacher.newCodeYes": "新しくする",
  "teacher.joinCodeFor": "{name} の参加コード", // title of the big join-code screen
  "teacher.joinSteps": "メニュー → クラスに参加 → コードを入力", // under the big code
  "teacher.close": "閉じる",
  "teacher.teachers": "先生",
  "teacher.you": "（あなた）",
  "teacher.removeTeacher": "{name}を先生から外す",
  "teacher.removeTeacherConfirm": "{name} をこのクラスの担当から外しますか？生徒のデータは消えません。",
  "teacher.leaveClassConfirm": "このクラスの担当から外れますか？外れると、このクラスは見られなくなります。",
  "teacher.leaveClass": "外れる",
  "teacher.sameNumber": "出席番号が同じ生徒がいます",
  "teacher.duplicateNumberTag": "番号重複",
  "teacher.numberTakenConfirm": "出席番号{n}は、すでに{name}さんが使っています。このまま保存しますか？",
  "teacher.saveAnyway": "保存する",
  "teacher.goBack": "戻る",
  "teacher.addTeacher": "＋ 先生を追加",
  "teacher.editClass": "クラス名・年度を変更",
  "teacher.archive": "このクラスをアーカイブ",
  "teacher.archiveConfirm": "アーカイブしますか？生徒はこのクラスに参加できなくなり、クラス一覧から消えます。あとで元に戻せます。",
  "teacher.archiveYes": "アーカイブする",
  "teacher.unarchive": "アーカイブを解除",
  "teacher.archivedNote": "このクラスはアーカイブ中です。生徒は参加できません。",

  // 先生 tab: the search pop-up (add a student / a co-teacher)
  "teacher.searchStudentTitle": "生徒を追加",
  "teacher.searchTeacherTitle": "先生を追加",
  "teacher.searchLabel": "ユーザー名・名前・メールで検索",
  "teacher.searchHint": "2文字以上入力してください",
  "teacher.searching": "検索中…",
  "teacher.noResults": "見つかりませんでした",
  "teacher.resultsLimited": "20件まで表示しています。もっと詳しく入力してください。",
  "teacher.inClass": "追加済み",
  "teacher.teacherBadge": "先生",
  "teacher.choose": "選ぶ",
  "teacher.add": "追加",
  "teacher.adding": "追加中…",
  "teacher.addingStudent": "{name} を追加", // heading of the real name / number form
  "teacher.backToSearch": "検索に戻る",

  // Join a class (students, from the account menu)
  "joinClass.title": "クラスに参加",
  "joinClass.codeLabel": "参加コード（6文字）",
  "joinClass.codeHint": "先生から聞いたコードを入力してください。",
  "joinClass.next": "次へ",
  "joinClass.checking": "確認中…",
  "joinClass.classFound": "クラス：{name}",
  "joinClass.realName": "本名",
  "joinClass.realNamePlaceholder": "例：山田 太郎",
  "joinClass.studentNumber": "出席番号",
  "joinClass.privacyNote": "この学校の先生は、あなたの本名・クラス・最後に学習した日を見られます。出席番号と学習の記録を見られるのは、このクラスの先生だけです。クラスメイトには見えません（ランキングにはニックネームが出ます）。",
  "joinClass.back": "戻る",
  "joinClass.confirm": "「{name}」に参加しますか？",
  "joinClass.confirmName": "名前：{name}",
  "joinClass.confirmNumber": "出席番号：{n}",
  "joinClass.confirmNoNumber": "出席番号：なし",
  "joinClass.join": "参加する",
  "joinClass.joining": "参加中…",
  "joinClass.done": "「{name}」に参加しました！",
  "joinClass.ok": "OK",

  // クラス tab (supabase/polycards-class-tab.sql)
  "joinClass.nicknameStep": "クラスでのニックネームを決めよう",
  "joinClass.confirmNickname": "ニックネーム：{name}",
  "nickname.label": "ニックネーム（12文字まで）",
  "nickname.note": "クラスのランキングで、クラスメイトに表示されます",
  "nickname.placeholder": "例：たろう",
  "nickname.count": "{n}/12", // characters typed, read aloud with the field
  "nickname.sheetTitle": "ニックネームを変更",
  "nickname.save": "保存",
  "nickname.saving": "保存中…",
  "nickname.cancel": "キャンセル",
  "classTab.noClassTitle": "まだクラスに入っていません",
  "classTab.noClassText": "先生から参加コードをもらったら、ここからクラスに参加できます。",
  "classTab.noClassSchoolAccount": "学校のGoogleアカウントでログインしているか確認してください。",
  "classTab.join": "＋ クラスに参加",
  "classTab.pickerLabel": "クラスを選ぶ", // read aloud: the class picker
  "classTab.teachers": "先生：{names}",
  "classTab.teachersMany": "先生：{names}", // a class with 2 or more teachers
  "classTab.teacherSeparator": "、",
  "classTab.nickname": "ニックネーム：{name}",
  "classTab.changeNickname": "変更",
  "classTab.changeNicknameAria": "ニックネームを変更", // read aloud
  "classTab.chooseTitle": "ニックネームを決めよう",
  "classTab.chooseText": "ランキングに出るには、まずこのクラスでのニックネームを決めてください。本名はクラスメイトには見えません。",
  "classTab.chooseSave": "決める",
  "classTab.leaderboardOff": "今はランキングはお休みです",
  "classTab.loadFailed": "クラスを読み込めませんでした",
  "leaderboard.title": "今週のランキング",
  "leaderboard.resets": "月曜日にリセット",
  "leaderboard.rank": "{n}位",
  "leaderboard.reviews": "{n}回",
  "leaderboard.you": "あなた", // small badge on the student's own row
  "leaderboard.myPlace": "あなたは {rank}位（{n}回）",
  "leaderboard.myZero": "今週はまだ0回。1回でもランキングに入れます！",
  "leaderboard.empty": "今週はまだだれも復習していません。最初の1人になろう！",
  // Ranking modes: the main boards count correct spellings typed / handwritten (first answers only).
  "leaderboard.typingTitle": "タイピング",
  "leaderboard.handwritingTitle": "手書き",
  "leaderboard.typingHint": "正しいスペルでタイプした数",
  "leaderboard.handwritingHint": "正しく書けた数",
  "leaderboard.reviewsTitle": "復習回数", // small side panel
  "leaderboard.words": "{n}語",
  "leaderboard.myPlaceWords": "あなたは {rank}位（{n}語）",
  // {deck} = tabs.myCards, {setting} = answerMode.title, {mode} = answerMode.typing / .handwriting (the on-screen labels)
  "leaderboard.myZeroTyping": "今週はまだ0語。「{deck}」の「{setting}」で「{mode}」を選んで、正しいスペルで答えるとランキングに入れます。復習画面の右上でも切りかえられます。",
  "leaderboard.myZeroHandwriting": "今週はまだ0語。「{deck}」の「{setting}」で「{mode}」を選んで、正しく書くとランキングに入れます。復習画面の右上でも切りかえられます。",
  "leaderboard.myPlaceShort": "あなた：{rank}位（{n}回）",
  "leaderboard.myZeroShort": "あなた：今週はまだ0回",
  "leaderboard.tiedMore": "＋{n}人 同点",
  "leaderboard.emptyMode": "今週はまだだれもいません。最初の1人になろう！",
  "leaderboard.emptyReviews": "まだだれもいません",
  "leaderboard.lastWeek": "先週のトップ3",
  "leaderboard.avatarAlt": "ポリアバター",
  "leaderboard.switch": "生徒にランキングを表示", // teacher: the class's switch
  "leaderboard.teacherOff": "ランキングはオフです。生徒には表示されていません。",
  "leaderboard.teacherNote": "「タイピング」と「手書き」で、今週（月曜〜日曜）正しいスペルで答えた数の順位をつけます（タップの答えは入りません）。復習回数は小さく表示します。ニックネームがない生徒と0語の生徒は出ません。",
  "classView.leaderboard": "ランキング",
  "teacher.nicknameValue": "ニックネーム：{name}",
  "teacher.noNickname": "ニックネーム未設定",
  "teacher.leaversTitle": "ぬけた生徒",
  "teacher.leaverLine": "{name} — {date}にぬけました",
  // Pre-filled rosters (名簿を貼り付け, supabase/polycards-roster-prefill.sql)
  "teacher.pasteRoster": "＋ 名簿を貼り付け",
  "teacher.rosterTitlePending": "{title} ({n} + 未ログイン {p})",
  "teacher.studentCountPending": "{n}人 + 未ログイン {p}",
  // Class-card summary (Schools Phase 3, teacher_home())
  "teacher.card.active": "7日間に学習した生徒：{a}／{n}人",
  "teacher.card.due": "課題：{date}まで・完了 {done}／{total}人",
  "teacher.card.dueToday": "課題：今日まで・完了 {done}／{total}人",
  "teacher.card.overdue": "課題：期限すぎ（{date}）・完了 {done}／{total}人",
  "teacher.card.more": "ほか{n}件",
  "teacher.card.flags": "確認したほうがいいかも：{n}人",
  "teacher.card.note": "「学習した生徒」は、7日間に1回以上復習した生徒の人数です。旗マークは、答え方を確認したほうがいいかもしれない生徒の人数です。クラスを開くと、どの生徒か見られます。",
  "teacher.pendingTag": "未ログイン",
  "teacher.pendingTagHint": "まだログインしていません。学校のGoogleアカウントでログインすると、自動でこのクラスに入ります。",
  "teacher.email": "メールアドレス",
  "teacher.editPending": "{name} の名簿を編集", // read aloud
  "teacher.removePendingConfirm": "{name} を名簿から外しますか？",
  "teacher.invitesTitle": "招待 ({n})",
  "teacher.invitesHint": "メールは送られません。生徒がこのメールアドレスでPolyvoにログインして「参加する」をタップすると、クラスに入ります。招待の期限は30日です。",
  "teacher.editInvite": "{name} への招待を編集",
  "teacher.cancelInvite": "取り消す",
  "teacher.keepInvite": "取り消さない",
  "teacher.resendInvite": "再招待",
  "teacher.cancelInviteConfirm": "{name} への招待を取り消しますか？",
  "rosterPaste.title": "名簿を貼り付け",
  "rosterPaste.intro": "ExcelやGoogleスプレッドシートから「出席番号・名前・メールアドレス」の3列をコピーして、ここに貼り付けてください。CSVでも大丈夫です。",
  "rosterPaste.note": "学校のドメインのメールアドレスを使う生徒は、学校のGoogleアカウントでログインすると自動でこのクラスに入ります。それ以外のアドレスは招待になり、生徒が「参加する」をタップするとクラスに入ります。参加コードもこれまでどおり使えます。",
  "rosterPaste.noteNoDomain": "全員が招待になります（メールは送られません）。生徒がこのメールアドレスでPolyvoにログインして「参加する」をタップすると、クラスに入ります。参加コードもこれまでどおり使えます。",
  "rosterPaste.oneLine": "1人だけなら「1 山田 太郎 taro@example.com」のように1行で入力できます。",
  "rosterPaste.label": "貼り付ける名簿", // read aloud: the text box
  "rosterPaste.placeholder": "1\t山田 太郎\ttaro.yamada@example.ed.jp\n2\t佐藤 花子\thanako.sato@example.ed.jp",
  "rosterPaste.check": "確認する",
  "rosterPaste.checking": "確認中…",
  "rosterPaste.empty": "生徒の行が見つかりません。出席番号・名前・メールアドレスの3列を貼り付けてください。",
  "rosterPaste.tooMany": "一度に貼り付けられるのは{n}行までです。分けて貼り付けてください。",
  "rosterPaste.headerSkipped": "1行目は見出しとして読み飛ばしました。",
  "rosterPaste.previewLabel": "確認", // read aloud: the preview list
  "rosterPaste.colNumber": "番号",
  "rosterPaste.colName": "名前",
  "rosterPaste.colStatus": "状態",
  "rosterPaste.status.unchecked": "—",
  "rosterPaste.status.added_pending": "自動で参加",
  "rosterPaste.status.added_member": "すぐ追加（ログイン済み）",
  "rosterPaste.status.already_member": "すでにクラスにいる",
  "rosterPaste.status.updated": "更新",
  "rosterPaste.status.error": "エラー",
  "rosterPaste.status.invited": "招待",
  "rosterPaste.status.declined": "辞退",
  "rosterPaste.declinedHint": "この生徒は招待を辞退しました。もう一度招待するときは、「名簿」の「招待」で「再招待」をタップしてください。",
  "rosterPaste.inviteNote": "「招待」の生徒にメールは送られません。生徒がこのメールアドレスでPolyvoにログインして「参加する」をタップすると、クラスに入ります。",
  "rosterPaste.overLimit": "新しい招待が{n}件ありますが、今日はあと{left}件しか招待できません。行を減らすか、明日もう一度貼り付けてください。",
  "rosterPaste.reason.columns": "列が足りません。1行に「出席番号・名前・メールアドレス」を入れてください",
  "rosterPaste.reason.number": "出席番号は1〜99（空でもOK）",
  "rosterPaste.reason.name": "名前は1〜40文字",
  "rosterPaste.reason.noName": "名前がありません（出席番号・名前・メールアドレスの順に）",
  "rosterPaste.reason.email": "メールアドレスの形が正しくありません",
  "rosterPaste.reason.duplicateEmail": "同じメールアドレスが2回以上あります",
  "rosterPaste.reason.alreadyClaimed": "この生徒のアカウントは削除されています。もう一度ログインしてもらってから貼り付けるか、参加コードで参加してもらってください",
  "rosterPaste.reason.other": "追加できません",
  "rosterPaste.reason.outsideSchool": "学校のアドレス（{domains}）ではないので、追加できません",
  "rosterPaste.errorsSkipped": "エラーの行は追加されません。",
  "rosterPaste.edit": "貼り付けを直す",
  "rosterPaste.save": "名簿に追加（{n}人）",
  "rosterPaste.saving": "追加中…",
  "rosterPaste.doneTitle": "名簿に追加しました",
  "rosterPaste.doneCounts": "自動で参加 {pending}人・すぐ追加 {member}人・更新 {updated}人・招待 {invited}人",
  "rosterPaste.doneErrors": "エラーで追加しなかった行：{n}",
  "rosterPaste.close": "閉じる",
  // 招待 (Schools Phase 2) (reviewed by Andre, 2026-12-04)
  "invites.status.pending": "招待中・期限 {date}",
  "invites.status.expired": "期限切れ",
  "invites.status.declined": "辞退",
  "invites.status.accepted": "参加済み",
  "invites.quotaLeft": "今日の招待：あと {n} 件",
  "rosterJoin.label": "クラスに入りました", // read aloud: the pop-up
  "rosterJoin.title": "{name}に入りました！",
  "rosterJoin.text": "先生が名簿に入れてくれました。本名と出席番号は、先生だけに見えます。",
  "rosterJoin.next": "次へ",
  "rosterJoin.nicknameTitle": "ニックネームを決めよう",
  "rosterJoin.nicknameText": "{name}のランキングでは、本名ではなくニックネームが表示されます。",
  "rosterJoin.save": "決める",
  // クラスへの招待 (Schools Phase 2) (reviewed by Andre, 2026-12-04)
  "classInvite.label": "クラスへの招待",
  "classInvite.title": "{teacher}の「{name}」に参加しますか？",
  "classInvite.titleNoTeacher": "「{name}」に参加しますか？",
  "classInvite.note": "参加すると、このクラスの先生があなたの学習の記録を見られるようになります。この学校のほかの先生は、あなたの名前・クラス・最後に学習した日を見られます。",
  "classInvite.join": "参加する",
  "classInvite.decline": "参加しない",
  "classInvite.declineConfirm": "参加しない場合、先生がもう一度招待するまで、この招待は表示されません。",
  "classInvite.back": "戻る",
  "classInvite.close": "閉じる",
  "teacher.nicknameLabel": "ニックネーム",
  "teacher.nicknameHint": "空にすると、生徒にもう一度決めてもらいます",
  "errors.nicknameTaken": "そのニックネームはもう使われています。ほかのニックネームにしてください",
  "errors.badNickname": "ニックネームは1〜12文字で入力してください",

  // 先生 tab: one student's page (teacher view)
  "studentPage.open": "{name}さんのページを開く", // read aloud: the name on a roster row
  "studentPage.number": "出席番号 {n}",
  "studentPage.lastStudied": "最後の学習：{when}",
  "studentPage.lastSignIn": "最後のログイン：{when}", // when there is no study yet
  "studentPage.neverActive": "まだ学習していません",
  "studentPage.dateTime": "{date} {time}", // e.g. 10月30日 18:05 (Japan time)
  "studentPage.tickets": "ガチャ券",
  "studentPage.ticketCount": "{n}枚",
  "studentPage.packsTitle": "追加したパック",
  "studentPage.noPacks": "まだパックを追加していません",
  "studentPage.awardsTitle": "もらったガチャ券",
  "studentPage.noAwards": "まだありません",
  "studentPage.statsTitle": "学習の記録",
  "studentPage.noStudy": "まだ学習の記録がありません",

  // 先生 tab: giving tickets
  "award.give": "ガチャ券を贈る",
  "award.giveCount": "ガチャ券を贈る（{n}人）", // roster button with {n} students selected
  "award.selectAll": "全員を選ぶ",
  "award.clearSelection": "選択を解除",
  "award.select": "{name}さんを選ぶ", // read aloud: a roster checkbox
  "award.to": "贈る相手：{names}",
  "award.nameSeparator": "、", // between two names in award.to
  "award.toMany": "贈る相手：{n}人",
  "award.amount": "枚数",
  "award.less": "1枚へらす", // read aloud: the − button
  "award.more": "1枚ふやす", // read aloud: the ＋ button
  "award.message": "メッセージ（なくてもOK）",
  "award.messagePlaceholder": "例：よくがんばったね！",
  "award.messageCount": "{n}/60",
  "award.next": "次へ",
  "award.confirm": "{students}人 × {amount}枚（合計 {total}枚）を贈りますか？",
  "award.back": "戻る",
  "award.send": "贈る",
  "award.sending": "贈っています…",
  "award.done": "ガチャ券を贈りました！",
  "award.ok": "OK",
  "award.historyTitle": "最近のガチャ券",
  "award.historyEmpty": "まだガチャ券を贈っていません",
  "award.amountBadge": "×{n}",
  "award.studentCount": "{n}人",
  "award.andMore": "ほか{n}人",

  // Pop-up for the student when a teacher gave tickets ({name} already includes 先生, e.g. アンドレ先生)
  "awardPopup.label": "先生からのガチャ券", // read aloud
  "awardPopup.title": "{name}からガチャ券×{n}！",
  "awardPopup.titleMany": "先生からガチャ券×{n}！", // tickets from more than one teacher
  "awardPopup.message": "{name}：{text}",
  "awardPopup.toGacha": "ガチャへ",
  "awardPopup.close": "閉じる",

  // 先生 tab, Phase 3: class overview (一覧), class trouble words, honesty hint. Teacher-only.
  "classView.label": "表示", // read aloud: the 一覧 / 名簿 switch
  "classView.overview": "一覧",
  "classView.roster": "名簿",
  "overview.title": "学習のようす",
  "overview.periodLabel": "期間", // read aloud: the 7日間 / 30日間 switch
  "overview.period": "{n}日間",
  "overview.col.number": "番号",
  "overview.col.name": "名前",
  "overview.col.lastStudied": "最終学習",
  "overview.col.reviews": "復習回数",
  "overview.col.studyDays": "学習日数",
  "overview.col.streak": "連続",
  "overview.col.rank": "ランク",
  "overview.col.cards": "カード",
  "overview.col.tickets": "ガチャ券",
  "overview.col.flag": "答え方のヒント", // read aloud: the flag column
  "overview.today": "今日",
  "overview.yesterday": "昨日",
  "overview.daysAgo": "{n}日前",
  "overview.never": "—",
  "overview.unstudied": "未学習",
  "overview.flag": "確認したほうがいいかも",
  "overview.note": "復習回数と学習日数は{n}日間の数、ほかは今の数です。旗マークは答え方を確認したほうがいいかもしれない生徒です（名前をタップすると詳しく見られます）。",
  "classTrouble.title": "よく間違えた単語（{n}日間）",
  "classTrouble.empty": "この期間によく間違えた単語はありません",
  "classTrouble.note": "初めての答えが「まだ」「わからない」だった単語です。マイデッキにあって、まだマスターしていない単語だけ数えます。",
  "classTrouble.students": "{n}人",
  "classTrouble.misses": "計{n}回",
  "classTrouble.missCount": "×{n}",
  "classTrouble.copy": "コピー",
  "honesty.title": "答え方のようす（{n}日間）",
  "honesty.gapLabel": "タップとスペル（日本語 → English のカード）",
  "honesty.gapLine": "タップで「わかった」{tap}% ／ スペル正解 {typed}%",
  "honesty.gapPoints": "差 {n}ポイント",
  "honesty.gapCounts": "タップ {tap}回・スペル {typed}回",
  "honesty.gapNotEnough": "データ不足（タップ {tap}回・スペル {typed}回。タップ{minTap}回・スペル{minTyped}回必要です）",
  "honesty.speedLabel": "めくる速さ（日本語 → English のカード）",
  "honesty.speedLine": "{sec}秒未満でめくった「わかった」：{n}%",
  "honesty.speedCounts": "{timed}回中{fast}回",
  "honesty.speedNotEnough": "データ不足（時間を記録した「わかった」{timed}回。{min}回必要です）",
  "honesty.speedSince": "速さは、この機能を入れた日から記録しています。",
  "honesty.flag": "確認したほうがいいかも",
  "honesty.noFlag": "特に気になるところはありません",
  "honesty.note": "これはヒントで、証拠ではありません。スペルは「わかる」より難しいので、少しの差はふつうです。気になるときは本人と話してみてください。",

  // Card reports (ReportFlag.jsx, ReportHost.jsx): the flag on a card and the report pop-up.
  // The reason names are Andre's; the rest reviewed by Andre 2026-12-28.
  "report.flag": "このカードの問題を報告", // read aloud for the flag button
  "report.title": "問題を報告",
  "report.reasonLabel": "どんな問題？",
  "report.reason.spelling": "スペルがまちがっている",
  "report.reason.meaning": "意味がちがう",
  "report.reason.example": "例文がおかしい",
  "report.reason.accept_answer": "わたしの答えも正しいはず",
  "report.reason.handwriting": "手書きが正しく読まれない",
  "report.reason.audio": "音声がおかしい",
  "report.reason.pos": "品詞がちがう",
  "report.reason.display": "表示がおかしい",
  "report.reason.other": "その他",
  "report.yourAnswer": "あなたの答え", // pre-filled with what was typed or written
  "report.whatAnswer": "どんな答え？", // tap mode: nothing typed, so the student writes it
  "report.noteLabel": "くわしく（書かなくてもOK）",
  "report.count": "{n}/{max}",
  "report.attachShot": "スクリーンショットを付ける",
  "report.shotAlt": "スクリーンショット",
  "report.choosePhoto": "写真を選ぶ",
  "report.photoFailed": "この写真は使えませんでした",
  "report.send": "送る",
  "report.sending": "送信中…",
  "report.sent": "ありがとう！報告しました",
  "report.alreadyReported": "もう報告してあるよ。ありがとう！",

  // Error messages (pop-ups and red text)
  "errors.saveFailed": "保存できませんでした", // a review answer couldn't be saved
  "errors.trainingRewardNotComplete": "まだ26文字ぜんぶ保存されていません。少し待ってからもう一度タップしてね",
  "errors.trainingRewardFailed": "ガチャ券をもらえませんでした。もう一度タップしてね",
  "errors.reportLimit": "今日はもう報告できません。また明日送ってね！", // 20 reports a day
  "errors.reportFailed": "報告を送れませんでした。もう一度ためしてね",
  "errors.reportOpenFailed": "報告の画面を開けませんでした。もう一度ためしてね", // the sheet's code couldn't download
  "errors.cardNotFound": "このカードは見つかりませんでした",
  "errors.wordNotFound": "この単語は見つかりませんでした",
  "errors.notSignedIn": "ログインしてください",
  "errors.noTickets": "ガチャ券がありません",
  "errors.collectionComplete": "全部そろいました！新しいポリアバターをお楽しみに", // the student has every avatar
  "errors.notOwned": "このポリアバターはまだ持っていません",
  "errors.themeLocked": "このテーマはまだ使えません",
  "errors.gachaFailed": "ガチャを読み込めませんでした ({detail})", // {detail} = the technical error, in English
  "errors.notTeacher": "先生のアカウントだけが使えます",
  "errors.notClassTeacher": "このクラスの先生ではありません",
  "errors.badJoinCode": "コードが見つかりません。もう一度確かめてね",
  "errors.classArchived": "このクラスにはもう参加できません",
  "errors.alreadyMember": "もうこのクラスに入っています",
  "errors.joinCodeLocked": "コードを何回もまちがえたので、少し待ってね。{time} からもう一度ためせます。", // {time} = 18:05 (Japan time)
  "errors.notMember": "この生徒はクラスにいません",
  "errors.badClassName": "クラス名を入力してください（40文字まで）",
  "errors.badSchoolYear": "年度は4けたの数字で入力してください（例：2026）",
  "errors.badRealName": "名前を入力してください（40文字まで）",
  "errors.badStudentNumber": "出席番号は1〜99の数字で入力してください",
  "errors.queryTooShort": "2文字以上入力してください",
  "errors.userNotFound": "アカウントが見つかりません",
  "errors.targetNotTeacher": "この人は先生のアカウントではありません",
  "errors.lastTeacher": "最後の先生は外せません。先に別の先生を追加してください。",
  "errors.teacherNotInClass": "この先生はもうこのクラスにいません。",
  "errors.alreadyTeacher": "もうこのクラスの先生です",
  "errors.badAmount": "ガチャ券は1〜10枚で選んでください",
  "errors.messageTooLong": "メッセージは60文字までです",
  "errors.noStudents": "生徒を選んでください",
  "errors.classFailed": "うまくいきませんでした ({detail})", // {detail} = the technical error, in English

  // Parts of speech (品詞): the chip on cards / word list / Mastered list and its pop-up (PosSheet.jsx).
  // label = the chip and the pop-up heading; other = the name in the other language, small after it.
  "pos.title": "品詞とは？",
  "pos.subtitle": "ことばのグループ分け",
  "pos.chipAria": "品詞：{label}（説明を見る）", // read aloud for the chip
  "pos.label.noun": "名詞",
  "pos.label.verb": "動詞",
  "pos.label.adjective": "形容詞",
  "pos.label.adverb": "副詞",
  "pos.label.preposition": "前置詞",
  "pos.label.pronoun": "代名詞",
  "pos.label.conjunction": "接続詞",
  "pos.label.auxiliary": "助動詞",
  "pos.label.article": "冠詞",
  "pos.label.interjection": "間投詞",
  "pos.label.number": "数詞",
  "pos.label.phrase": "表現",
  "pos.other.noun": "noun",
  "pos.other.verb": "verb",
  "pos.other.adjective": "adjective",
  "pos.other.adverb": "adverb",
  "pos.other.preposition": "preposition",
  "pos.other.pronoun": "pronoun",
  "pos.other.conjunction": "conjunction",
  "pos.other.auxiliary": "auxiliary verb",
  "pos.other.article": "article",
  "pos.other.interjection": "interjection",
  "pos.other.number": "number",
  "pos.other.phrase": "phrase",
  "pos.desc.noun": "人・もの・ことの名前を表すことば。",
  "pos.desc.verb": "「〜する」など、動きや状態を表すことば。",
  "pos.desc.adjective": "人やもののようすや性質を表すことば。",
  "pos.desc.adverb": "動詞や形容詞などをくわしく説明することば。",
  "pos.desc.preposition": "名詞の前に置いて、場所や時などを表すことば。",
  "pos.desc.pronoun": "名詞の代わりに使うことば。",
  "pos.desc.conjunction": "ことばとことば、文と文をつなぐことば。",
  "pos.desc.auxiliary": "動詞の前に置いて、意味をつけ加えることば。",
  "pos.desc.article": "名詞の前につける a / an / the のこと。",
  "pos.desc.interjection": "おどろきや気持ちを表すことば。",
  "pos.desc.number": "数や順番を表すことば。",
  "pos.desc.phrase": "2語以上で1つの意味になる言い方。",

  // Teacher area, Phase 4: assigned packs (課題) and CSV files
  "classView.assignments": "課題",
  "tabs.classDot": "新しい課題があります", // read aloud: the dot on the クラス tab
  "errors.alreadyAssigned": "このパックはもうこのクラスの課題になっています",
  "errors.assignmentNotFound": "この課題は見つかりませんでした（削除されたかもしれません）",
  "errors.deckNotFound": "このパックは見つかりませんでした",
  "errors.noteTooLong": "メモは60文字までです",
  "errors.badDueDate": "期限の日付が正しくありません",
  "errors.tooManyRosterRows": "一度に追加できるのは200行までです",
  "errors.noRosterRows": "追加する行がありません",
  "errors.badRosterRows": "貼り付けた内容を読み取れませんでした",
  "errors.badEmail": "メールアドレスの形が正しくありません",
  "errors.rosterEntryNotFound": "この行はもうありません（生徒がログインしたかもしれません）",
  "errors.rosterEmailTaken": "このメールアドレスはもう名簿にあります",
  // Schools (supabase/polyvo-schools-phase1.sql)
  "errors.googleOnly": "先生の登録には、Googleアカウントでのログインが必要です。",
  "errors.alreadyInSchool": "すでに学校に登録しているか、承認待ちのリクエストがあります。",
  "errors.schoolNotFound": "学校が見つかりません。",
  "errors.schoolExists": "同じ都道府県に同じ名前の学校がすでにあります。学校をさがして「参加をリクエスト」してください。",
  "errors.badSchoolName": "学校名は2〜60文字で入力してください。",
  "errors.badSchoolKana": "ふりがなは、ひらがなかカタカナで入力してください（60文字まで）。",
  "errors.badPrefecture": "都道府県を選んでください。",
  "errors.badSchoolType": "学校の種類を選んでください。",
  "errors.badDisplayName": "表示名は1〜20文字で入力してください。",
  "errors.noRequest": "取り消せるリクエストがありません。",
  "errors.requestNotFound": "このリクエストはもうありません。",
  "errors.notSchoolAdmin": "学校の管理者だけができる操作です。",
  "errors.teacherNotInSchool": "この先生はもうこの学校にいません。",
  "errors.lastAdmin": "最後の管理者は外せません。先に別の先生を管理者にしてください。",
  "errors.notPlatformAdmin": "Polyvoの管理者だけができる操作です。",
  "errors.schoolNotPending": "この学校はもう承認または却下されています。",
  "errors.badDomain": "ドメインの形が正しくありません（例：school.ed.jp）。",
  "errors.freeMailDomain": "Gmailや携帯電話会社などのドメインは、学校のドメインにできません。",
  "errors.domainTaken": "このドメインはほかの学校で使われています。",
  "errors.schoolNotVerified": "この学校には確認済みのドメインがないため、この設定はオンにできません。",
  "errors.studentNotInSchool": "追加できるのは、この学校のクラスにいる生徒だけです。新しい生徒には参加コードで参加してもらってください。",
  "errors.outsideSchoolDomain": "学校のドメインのメールアドレスではありません。",
  "errors.inviteNotFound": "この招待はもう使えません。",
  "errors.inviteExpired": "この招待は期限が切れています。先生にもう一度招待してもらってね。",
  "errors.inviteLimit": "今日の招待の上限（1校100件）に達しました。明日また招待できます。",
  // ライブクイズ / Live Quiz errors (approved by Andre, 2026-11-30)
  "errors.notInClass": "このクラスのメンバーではありません。先生に参加コードを聞いてね。",
  "errors.liveQuizNotFound": "このコードのライブクイズは見つかりませんでした。コードをもう一度確かめてね。",
  "errors.liveQuizFinished": "このライブクイズはもう終わりました。",
  "errors.liveRemoved": "このライブクイズには参加できません。",
  "errors.liveNeedsNickname": "先にクラスのニックネームを決めてね。",
  "errors.liveNotPlaying": "今は答えられません。",
  "errors.liveNotInQuiz": "このライブクイズに参加していません。",
  "errors.liveAlreadyStarted": "このライブクイズはもう始まっています。",
  "errors.liveNoPlayers": "まだだれも参加していません。",
  "errors.livePlayerNotFound": "この生徒はもうライブクイズにいません。",
  "errors.liveBadPacks": "パックを1〜5つ選んでください。",
  "errors.liveNotEnoughWords": "単語が足りません。8語以上必要です。",
  "errors.liveFailed": "うまくいきませんでした。もう一度ためしてね。",
  // Due dates and status (teacher and student)
  "assignment.overdue": "期限すぎ",
  "assignment.dueToday": "今日まで",
  "assignment.dueIn": "あと{n}日",
  "assignment.dueOn": "{date}まで", // {date} = stats.date
  "assignment.noDue": "期限なし",
  "assignment.status.notAdded": "未追加",
  "assignment.status.learning": "学習中",
  "assignment.status.done": "完了",
  "assignment.percent": "{n}%",
  // Teacher: the 課題 view, choosing a pack, one assignment
  "assign.title": "課題",
  "assign.new": "＋ 課題を出す",
  "assign.empty": "課題はまだありません。「＋ 課題を出す」で単語パックを選べます。",
  "assign.archivedNote": "アーカイブしたクラスには課題を出せません。",
  "assign.summary": "完了 {done}／{total}人・追加済み {started}人",
  "assign.open": "「{name}」の進み具合を見る", // read aloud: an assignment row
  "assign.by": "{name}が出題",
  "assign.pickTitle": "課題にするパックを選ぶ",
  "assign.pickNote": "パックをタップすると、期限とメモを決める画面に進みます。あなたのマイデッキには追加されません。",
  "assign.assignedBadge": "出題済み", // pill on a pack this class already has as an assignment
  "assign.backToPick": "パックを選び直す",
  "assign.formTitle": "課題を出す",
  "assign.dueLabel": "期限（なくてもOK）",
  "assign.clearDue": "期限なし",
  "assign.noteLabel": "メモ（なくてもOK）",
  "assign.notePlaceholder": "例：金曜日の小テストに出ます",
  "assign.noteCount": "{n}/60",
  "assign.studentsNote": "生徒の「クラス」タブに表示されます。",
  "assign.submit": "課題を出す",
  "assign.delete": "削除",
  "assign.deleteConfirm": "この課題を削除しますか？生徒のマイデッキからは消えません。",
  "assign.tableTitle": "生徒ごとの進み具合",
  "assign.col.number": "番号",
  "assign.col.name": "名前",
  "assign.col.status": "状態",
  "assign.col.cards": "カード", // wide screens: learned / all cards
  "assign.legend": "未追加：マイデッキにまだ追加していない　学習中：追加して復習中　完了：すべてのカードに1回以上正解", // never 学習済み / 覚えた: 完了 only means every card is Lv1+
  "myAssign.guide": "① マイデッキに追加 → ② マイデッキで復習 → ③ 完了！",
  "myAssign.viewWords": "単語を見る",
  "common.backToClass": "クラスに戻る", // back button above a pack's word list opened from the クラス tab
  "assign.progressNote": "進み具合 = Lv1以上になったカード ÷ パックの全カード（英→日と日→英）。ほかのパックで学習した単語も数えます。",
  "assign.statusAria": "{status} {n}%", // read aloud: a progress bar
  // Student: the 課題 section of the クラス tab
  "myAssign.title": "課題",
  "myAssign.note": "「{note}」",
  "myAssign.review": "復習する",
  "myAssign.reviewCount": "復習する（{n}枚）",
  "myAssign.progressAria": "進み具合 {n}%",
  "myAssign.showDone": "完了した課題をすべて表示（{n}）",
  "myAssign.hideDone": "完了した課題をかくす",
  // CSV files (always in Japanese, whatever the language setting)
  "csv.save": "CSVで保存",
  "csv.failed": "CSVを作れませんでした",
  "csv.kind.overview": "一覧",
  "csv.kind.assignment": "課題",
  "csv.kind.awards": "ガチャ券",
  "csv.overview.number": "番号",
  "csv.overview.name": "名前",
  "csv.overview.nickname": "ニックネーム",
  "csv.overview.lastStudied": "最終学習",
  "csv.overview.reviews": "復習回数（{n}日）",
  "csv.overview.studyDays": "学習日数（{n}日）",
  "csv.overview.streak": "連続",
  "csv.overview.rank": "ランク",
  "csv.overview.cards": "カード",
  "csv.overview.tickets": "ガチャ券",
  "csv.overview.flag": "要確認",
  "csv.assignment.number": "番号",
  "csv.assignment.name": "名前",
  "csv.assignment.nickname": "ニックネーム",
  "csv.assignment.status": "状態",
  "csv.assignment.percent": "進み具合（%）",
  "csv.assignment.learned": "Lv1以上のカード",
  "csv.assignment.total": "全カード",
  "csv.assignment.added": "マイデッキ追加",
  "csv.awards.date": "日時",
  "csv.awards.teacher": "先生",
  "csv.awards.amount": "枚数",
  "csv.awards.students": "人数",
  "csv.awards.names": "生徒",
  "csv.awards.message": "メッセージ",
  "csv.yes": "はい",
  "csv.no": "いいえ",
  "csv.nameSeparator": "、",

  // Dictionary: the search box in the header and the word pop-up (DictionarySearch.jsx, WordSheet.jsx)
  "dictionary.open": "辞書", // the magnifier button on phones (read aloud)
  "dictionary.label": "辞書で単語をさがす", // the search box (read aloud)
  "dictionary.placeholder": "単語をさがす（英語・日本語）",
  "dictionary.locked": "答えを見てから使えます", // during a review, while the question shows
  "dictionary.noResults": "見つかりませんでした",
  "dictionary.loadFailed": "辞書を読み込めませんでした",
  "dictionary.results": "{n}件", // read aloud when suggestions change
  "dictionary.sheetLabel": "単語：{english}", // the pop-up (read aloud)
  "dictionary.wordFailed": "この単語のくわしい情報を読み込めませんでした",
  "dictionary.baseForm": "もとの形",
  "dictionary.otherMeanings": "ほかの意味",
  "dictionary.related": "同じ意味の単語",
  "dictionary.packs": "この単語が入っているパック",
  "dictionary.packsLocked": "復習中はパックを開けません",
  "dictionary.inMyDeck": "マイデッキにあります",
  "dictionary.notInMyDeck": "まだマイデッキにありません",
  "dictionary.previous": "前の単語",
  // Dictionary phase 2: adding one word to My Deck
  "dictionary.adding": "追加中…",
  "dictionary.singleTag": "辞書から追加", // small tag after ✓ マイデッキにあります for a word added on its own
  "dictionary.removeWord": "外す", // removes a word added on its own
  "dictionary.removeWordConfirm": "「{english}」をマイデッキから外しますか？追加したパックに入っていない単語は、復習の記録が消えます。",
  "dictionary.addFailed": "追加できませんでした",
  "dictionary.removeFailed": "外せませんでした",
  "myCards.singleWords": "追加した単語", // the My Deck row for words added from the dictionary
  "myCards.singleWordsCount": "{n}語・辞書から追加",
  "myCards.removeSingleWordsConfirm": "追加した単語（{n}語）をすべてマイデッキから外しますか？追加したパックに入っていない単語は、復習の記録が消えます。", // browser confirm
  // Dictionary phase 3: countable / uncountable nouns and verb forms (CountableChip.jsx, WordSheet.jsx). Text reviewed by Andre 2026-12-28.
  "countable.label.countable": "数えられる",
  "countable.label.uncountable": "数えられない",
  "countable.label.both": "数えられる・数えられない",
  "countable.label.plural": "常に複数形",
  "countable.chipAria": "「{label}」の説明を見る", // the chip (read aloud)
  "countable.title": "数えられる名詞・数えられない名詞",
  "countable.desc.countable": "1つ、2つと数えられる名詞です。1つのときは a / an をつけ、2つ以上は複数形にします。",
  "countable.desc.uncountable": "数えられない名詞です。a / an はつけず、複数形もありません。量は some や a lot of などで表します。",
  "countable.desc.both": "意味によって、数えられるときと数えられないときがある名詞です。",
  "countable.desc.plural": "いつも複数形で使う名詞です。1つ、2つと数えるときは a pair of を使います。",
  "countable.example.countable": "a dog → two dogs",
  "countable.example.uncountable": "water, information",
  "countable.example.both": "paper（紙）／ a paper（新聞）",
  "countable.example.plural": "jeans → a pair of jeans",
  "dictionary.plural": "複数形",
  "dictionary.verbForms": "動詞の形",
  "verbForm.base": "原形",
  "verbForm.past": "過去形",
  "verbForm.pp": "過去分詞",
  "verbForm.ing": "ing形",
  "verbForm.third": "3単現",
  // Schools (supabase/polyvo-schools-phase1.sql): prefectures and school types
  "schools.pref.hokkaido": "北海道",
  "schools.pref.aomori": "青森県",
  "schools.pref.iwate": "岩手県",
  "schools.pref.miyagi": "宮城県",
  "schools.pref.akita": "秋田県",
  "schools.pref.yamagata": "山形県",
  "schools.pref.fukushima": "福島県",
  "schools.pref.ibaraki": "茨城県",
  "schools.pref.tochigi": "栃木県",
  "schools.pref.gunma": "群馬県",
  "schools.pref.saitama": "埼玉県",
  "schools.pref.chiba": "千葉県",
  "schools.pref.tokyo": "東京都",
  "schools.pref.kanagawa": "神奈川県",
  "schools.pref.niigata": "新潟県",
  "schools.pref.toyama": "富山県",
  "schools.pref.ishikawa": "石川県",
  "schools.pref.fukui": "福井県",
  "schools.pref.yamanashi": "山梨県",
  "schools.pref.nagano": "長野県",
  "schools.pref.gifu": "岐阜県",
  "schools.pref.shizuoka": "静岡県",
  "schools.pref.aichi": "愛知県",
  "schools.pref.mie": "三重県",
  "schools.pref.shiga": "滋賀県",
  "schools.pref.kyoto": "京都府",
  "schools.pref.osaka": "大阪府",
  "schools.pref.hyogo": "兵庫県",
  "schools.pref.nara": "奈良県",
  "schools.pref.wakayama": "和歌山県",
  "schools.pref.tottori": "鳥取県",
  "schools.pref.shimane": "島根県",
  "schools.pref.okayama": "岡山県",
  "schools.pref.hiroshima": "広島県",
  "schools.pref.yamaguchi": "山口県",
  "schools.pref.tokushima": "徳島県",
  "schools.pref.kagawa": "香川県",
  "schools.pref.ehime": "愛媛県",
  "schools.pref.kochi": "高知県",
  "schools.pref.fukuoka": "福岡県",
  "schools.pref.saga": "佐賀県",
  "schools.pref.nagasaki": "長崎県",
  "schools.pref.kumamoto": "熊本県",
  "schools.pref.oita": "大分県",
  "schools.pref.miyazaki": "宮崎県",
  "schools.pref.kagoshima": "鹿児島県",
  "schools.pref.okinawa": "沖縄県",
  "schools.pref.overseas_other": "海外・その他",
  "schools.type.jhs": "中学校",
  "schools.type.hs": "高等学校",
  "schools.type.jhs_hs": "中高一貫校",
  "schools.type.elementary": "小学校",
  "schools.type.other": "その他",
  // Schools Phase 1: account menu, 先生として登録, 学校 page, Polyvo管理
  "menu.registerTeacher": "先生として登録",
  "menu.pendingSchool": "承認待ち：{name}",
  "menu.cancelRequest": "キャンセル",
  "menu.cancelRequestConfirm": "リクエストを取り消しますか？",
  "menu.cancelRequestYes": "取り消す",
  "menu.back": "戻る",
  "menu.admin": "Polyvo管理",
  "signup.title": "先生として登録",
  "signup.intro": "学校をさがして、参加をリクエストしてください。承認されると「先生」タブが表示されます。",
  "signup.schoolSearch": "学校名",
  "signup.searchPlaceholder": "例：〇〇中学校",
  "signup.prefecture": "都道府県",
  "signup.anyPrefecture": "すべての都道府県",
  "signup.search": "さがす",
  "signup.searching": "さがしています…",
  "signup.results": "見つかった学校",
  "signup.noResults": "見つかりませんでした。",
  "signup.choose": "選ぶ",
  "signup.notFound": "見つからない場合",
  "signup.registerNew": "新しい学校を登録",
  "signup.schoolLine": "{prefecture}・{type}",
  "signup.displayName": "表示名",
  "signup.displayNameHint": "生徒に見える名前です（例：山田先生）。20文字まで。",
  "signup.displayNamePlaceholder": "例：山田先生",
  "signup.request": "参加をリクエスト",
  "signup.sending": "送信中…",
  "signup.back": "戻る",
  "signup.schoolName": "学校名",
  "signup.schoolNameHint": "正式な名前で入力してください（例：〇〇市立〇〇中学校）。",
  "signup.schoolKana": "ふりがな（任意）",
  "signup.schoolType": "学校の種類",
  "signup.choosePlaceholder": "選んでください",
  "signup.next": "次へ",
  "signup.similarTitle": "この学校ではありませんか？",
  "signup.similarNone": "どれでもない：新しく登録する",
  "signup.registerSubmit": "学校を登録する",
  "signup.newSchoolNote": "新しい学校は、Polyvoの管理者が確認してから使えるようになります。登録したあなたが、その学校の管理者になります。",
  "signup.requestSent": "リクエストを送りました。承認されると「先生」タブが表示されます。",
  "signup.approved": "{school}の先生として登録しました！",
  "signup.schoolSent": "新しい学校の登録を送りました。Polyvoの管理者が確認します。承認されると「先生」タブが表示されます。",
  "signup.close": "閉じる",
  "school.switchLabel": "先生の画面",
  "school.tabClasses": "クラス",
  "school.tabSchool": "学校",
  "school.tabSchoolRequests": "学校（{n}）",
  "school.domains": "確認済みドメイン：{domains}",
  "school.noDomains": "確認済みドメイン：なし（名簿を貼り付けると、全員が招待になります）",
  "school.autoApprove": "同じドメインの先生を自動で承認",
  "school.autoApproveNote": "⚠ 生徒も同じドメインのメールアドレスを使う学校では、オンにしないでください。オンにすると、生徒も「先生として登録」から先生になれてしまい、学校の生徒全員の名前を見られるようになります。",
  "school.autoApproveConfirm": "生徒がこのドメインのメールアドレスを使っていないことを確認しましたか？",
  "school.autoApproveYes": "オンにする",
  "school.requests": "参加リクエスト",
  "school.noRequests": "承認待ちのリクエストはありません。",
  "school.requestedOn": "{date}にリクエスト",
  "school.approve": "承認する",
  "school.decline": "却下する",
  "school.declineConfirm": "{name}のリクエストを却下しますか？",
  "school.teachers": "先生（{n}）",
  "school.adminBadge": "管理者",
  "school.me": "あなた",
  "school.classCount": "クラス {n}",
  "school.makeAdmin": "管理者にする",
  "school.removeAdmin": "管理者を外す",
  "school.remove": "学校から外す",
  "school.removeConfirm": "{name}を学校から外しますか？担当クラスと学校の生徒の一覧は見られなくなります。",
  "school.adminNote": "管理者は、参加リクエストの承認と先生の管理ができます。",
  "school.requestsNote": "承認すると、その先生は、この学校の生徒全員の名前・クラス・最終学習を見られるようになります。",
  // 学校 → 生徒: the all-school student list (Schools Phase 3, school_students())
  "school.viewLabel": "学校の画面", // read aloud: the 先生 | 生徒 switch
  "school.viewTeachers": "先生",
  "school.viewStudents": "生徒",
  "school.students.title": "学校の生徒（{n}）",
  "school.students.note": "今のクラスに入っている生徒です。くわしい学習の記録は、担当クラスの先生だけが見られます。",
  "school.students.search": "名前で検索",
  "school.students.classFilter": "クラス",
  "school.students.allClasses": "すべてのクラス",
  "school.students.mine": "担当",
  "school.students.empty": "この学校のクラスには、まだ生徒がいません。",
  "school.students.back": "学校の生徒",
  "school.students.openInfo": "{name}さんの情報を見る", // read aloud: the name on a row
  "school.students.teachers": "担当の先生",
  "school.students.popupNote": "くわしい学習の記録は、担当クラスの先生だけが見られます。",
  "admin.title": "Polyvo管理",
  "admin.pending": "承認待ちの学校",
  "admin.noPending": "承認待ちの学校はありません。",
  "admin.all": "すべての学校",
  "admin.registeredBy": "登録：{name}",
  "admin.registeredOn": "{date}に登録",
  "admin.domainsLabel": "確認済みドメイン（任意）",
  "admin.domainsHint": "例：school.ed.jp。複数のときはカンマで区切ります。Gmailや携帯電話会社のドメインは使えません。",
  "admin.badDomains": "形が正しくないドメインがあります：{list}",
  "admin.approve": "承認する",
  "admin.decline": "却下する",
  "admin.declineConfirm": "「{name}」の登録を却下しますか？",
  "admin.status.pending": "承認待ち",
  "admin.status.approved": "承認済み",
  "admin.status.declined": "却下",
  "admin.counts": "先生 {teachers}・クラス {classes}・リクエスト {requests}",
  "admin.editDomains": "ドメインを編集",
  "admin.save": "保存",
  "admin.noAdmin": "管理者がいません",
  "teacher.searchSchoolOnly": "この学校のクラスにいる生徒だけが見つかります。新しい生徒には参加コードで参加してもらってください。",
  // ライブクイズ / Live Quiz (Andre's wording: title, create, start, end, join, enterCode, waiting, joined,
  // goalPoints, goalClear, right, wrong, combo, winner, place, giveTicket, awardMessage; the rest reviewed by Andre 2026-12-28)
  "live.title": "ライブクイズ",
  "live.create": "ライブクイズを作る",
  "live.start": "スタート",
  "live.end": "終了する",
  "live.join": "ライブクイズに参加",
  "live.enterCode": "コードを入力",
  "live.waiting": "先生がスタートするまで待ってね",
  "live.joined": "{n}人参加中",
  "live.goalPoints": "先に {n} 点取った人の勝ち！",
  "live.goalClear": "全部のカードをクリアした人の勝ち！",
  "live.right": "正解！",
  "live.wrong": "ざんねん…",
  "live.combo": "コンボ",
  "live.winner": "優勝！",
  "live.place": "あなたは {n} 位",
  "live.giveTicket": "優勝者にガチャ券を贈る",
  "live.awardMessage": "ライブクイズ優勝おめでとう！",
  "live.intro": "クラスで早押しレース！パックを選んでコードを出すと、生徒がタブレットやスマホで参加します。",
  "live.noStudy": "ライブクイズはゲームです。カードのレベルや学習の記録は変わりません。",
  "live.setup.class": "クラス",
  "live.setup.classOption": "{name}（{year}）",
  "live.setup.noClasses": "クラスがありません。先にクラスを作ってください。",
  "live.setup.packs": "パック（{n}/5）",
  "live.setup.packsHint": "下のパックをタップして選びます（5つまで）。",
  "live.setup.direction": "出題",
  "live.direction.jp2en": "日本語 → English",
  "live.direction.en2jp": "English → 日本語",
  "live.direction.mixed": "ミックス",
  "live.setup.goal": "ゴール",
  "live.goal.points": "{n}点",
  "live.goal.clear": "全部クリア",
  "live.setup.wordCount": "{n}語",
  "live.setup.counting": "単語を数えています…",
  "live.setup.countFailed": "単語を数えられませんでした。",
  "live.setup.tooFew": "8語以上必要です（いま{n}語）。",
  "live.setup.shortWords": "次の単語は、正解とかぶらない選択肢を3つ用意できません：{list}。パックを足すか、変えてください。",
  "live.setup.untickAria": "{name}をはずす",
  "live.setup.selected": "選択中",
  "live.creating": "作っています…",
  "live.resume": "進行中のライブクイズを開く",
  "live.scanOrType": "QRコードを読むか、アカウントメニューの「ライブクイズに参加」でコードを入力してね",
  "live.qrLabel": "ライブクイズに参加するQRコード",
  "live.codeLabel": "コード",
  "live.qrTapHint": "タップで拡大", // under the lobby QR code
  "live.qrEnlarge": "QRコードを全画面で表示", // aria-label of the lobby QR button
  "live.qrClose": "閉じる", // × of the big QR code
  "live.copyLink": "参加リンクをコピー", // aria-label of the address button
  "live.copied": "コピーしました",
  "live.copyFailed": "コピーできませんでした",
  "live.noPlayersYet": "参加を待っています…",
  "live.removeAria": "{name}を外す",
  "live.removeConfirm": "外す",
  "live.starting": "スタート中…",
  "live.endConfirm": "ライブクイズを終了しますか？今いちばん点数が高い人が優勝です。",
  "live.ending": "終了中…",
  "live.finished": "終了！",
  "live.endedTimeout": "時間切れで終わりました。",
  "live.endedTeacher": "先生が終了しました。",
  "live.noWinner": "優勝者はいません。",
  "live.newQuiz": "新しいライブクイズ",
  "live.polling": "接続が不安定なので、3秒ごとに更新しています。",
  "live.points": "{n}点",
  "live.progress": "{n} / {total}",
  "live.morePlayers": "ほか{n}人",
  "live.leave": "やめる",
  "live.codeHint": "先生の画面に出ている6文字のコード",
  "live.next": "次へ",
  "live.checking": "確認中…",
  "live.nicknameNote": "ライブクイズでは、クラスのニックネームが表示されます。",
  "live.joinAs": "{name}として参加",
  "live.joinButton": "参加する",
  "live.lockedAria": "少し待ってね",
  "live.score": "スコア",
  "live.correctCount": "正解 {n}",
  "live.yourAnswer": "答えを選んでね",
  "live.optionsLabel": "答えの選択肢",
  "live.backToMyDeck": "マイデッキへ",
  "live.podiumLabel": "表彰台",
  "live.raceLabel": "レースの順位",
  "live.correctLabel": "正解",
  "live.bestCombo": "ベストコンボ",

  // Course (コース): the card on My Deck, the next-pack pop-up, the level picker, Settings → コース
  // (supabase/polyvo-course.sql). Text reviewed by Andre 2026-12-28.
  "course.title": "コース",
  "course.chooseTitle": "コースを選ぼう",
  "course.inviteTitle": "新機能：コース",
  "course.inviteBody": "レベルチェックで、自分にぴったりのコースを選べます。",
  "course.tryIt": "やってみる",
  "course.levelCheck": "レベルチェック",
  "course.showTour": "ツアーを見る",
  "course.close": "閉じる",
  "course.packPosition": "{pack} / {total}", // "Intermediate 7 / 56"
  "course.toNext": "次のパックまで {n}%",
  "course.toNextAria": "次のパックまでの進み具合", // read aloud for the bar
  "course.addNow": "今すぐ次のパックを追加",
  "course.readyTitle": "次のパックが届きました！",
  "course.add": "＋ 追加する",
  "course.adding": "追加中…",
  "course.blocked": "先に復習しよう（復習待ち {n}枚）",
  "course.paused": "一時停止中",
  "course.resume": "再開",
  "course.complete": "コース完了！今あるパックはすべて追加しました。新しいパックが届いたらお知らせします。",
  "course.readdBody": "「{pack}」がマイデッキにありません。もう一度追加できます。", // the current pack was removed
  "course.levelClear": "{level} クリア！",
  "course.levelNext": "次は {level} です。",
  "course.skipOne": "{pack} の単語はもう全部持っているので、とばしました。",
  "course.skipMany": "{packs} ほか{n}パックの単語はもう全部持っているので、とばしました。",
  "course.listSeparator": "、", // between pack names in the skip note
  "course.offerTitle": "次のパックの準備ができました！",
  "course.offerBody": "{pack} をマイデッキに追加しますか？",
  "course.later": "あとで",
  "course.levelSheetTitle": "レベルを選ぶ",
  "course.recommended": "おすすめ", // tag on the level the level check picked
  "course.currentLevel": "いまのレベル", // tag on the level of the running course
  "course.packCount": "{n}パック",
  "course.levelDesc.beginner": "小学校〜中1レベルのよく使う単語",
  "course.levelDesc.intermediate": "中2〜中3レベルの単語",
  "course.levelDesc.advanced": "高校レベルの単語",
  "course.levelDesc.expert": "高校上級レベルの単語",
  "course.changeConfirm": "{level} のパック1から始めます。マイデッキのカードやパックは消えません。いいですか？",
  "course.startLevel": "このレベルにする",
  "settings.course": "コース",
  "settings.courseNone": "コースはまだ選んでいません。",
  "settings.courseChangeLevel": "レベルを変える",
  "settings.courseChooseLevel": "レベルを選ぶ",
  "settings.coursePause": "一時停止",
  "settings.courseRetest": "レベルチェックをもう一度",
  "settings.courseNote": "レベルを変えたり一時停止したりしても、マイデッキのカードやパックは消えません。",

  // Account deletion (Settings → アカウント, DeleteAccountSheet). Reviewed by Andre (2026-12-05).
  "settings.account": "アカウント", // section with the email and アカウントを削除
  "account.delete": "アカウントを削除",
  "account.teacherNote": "先生のアカウントを削除するときは、polyvocards@gmail.com までご連絡ください。",
  "deleteAccount.title": "アカウントを削除",
  "deleteAccount.lossIntro": "削除すると、次のものがすべて消えます。",
  "deleteAccount.lossCards": "マイデッキのカード（{n}枚）とレベル",
  "deleteAccount.lossCardsNoCount": "マイデッキのカードとレベル",
  "deleteAccount.lossRank": "ランク {n} と EXP",
  "deleteAccount.lossRankNoCount": "ランクと EXP",
  "deleteAccount.lossAvatars": "ポリアバター（{n}体）とガチャ券",
  "deleteAccount.lossAvatarsNoCount": "ポリアバターとガチャ券",
  "deleteAccount.lossStudy": "学習の記録",
  "deleteAccount.lossClasses": "参加しているクラス",
  "deleteAccount.cantUndo": "削除すると、元に戻すことはできません。",
  "deleteAccount.classNote": "削除する前に、クラスの先生に相談してね。",
  "deleteAccount.understand": "元に戻せないことがわかりました",
  "deleteAccount.button": "アカウントを削除する",
  "deleteAccount.confirm": "本当に削除しますか？",
  "deleteAccount.yes": "削除する",
  "deleteAccount.deleting": "削除中…",
  "deleteAccount.done": "アカウントを削除しました。ご利用ありがとうございました。",
  "deleteAccount.ok": "OK",
  "deleteAccount.failed": "削除できませんでした。もう一度試してね。",
  "errors.courseFailed": "コースの操作ができませんでした。もう一度ためしてね。",
  "errors.courseNotStarted": "コースがまだ始まっていません。",
  "errors.coursePaused": "コースは一時停止中です。",
  "errors.courseNotNextPack": "このパックは今は追加できません。画面を更新してね。",
  "errors.courseBacklog": "復習待ちのカードが多いので、先に復習しよう。",

  // First-run flow and the level check (src/components/Onboarding.jsx). Text reviewed by Andre 2026-12-28.
  "onboarding.welcomeTitle": "Polyvoへようこそ！",
  "onboarding.welcomeBody": "英単語をカードで覚えるアプリです。まず、あなたにぴったりのコースを見つけよう。",
  "onboarding.begin": "はじめる",
  "onboarding.endTitle": "さっそく最初の復習をしよう！",
  "onboarding.review": "復習する",
  "onboarding.later": "あとで",
  "placement.title": "レベルチェック",
  "placement.intro": "英単語の意味を選んでね。わからないときは「わからない」をタップしよう。テストではないので、成績には関係ありません。（約2分）",
  "placement.start": "スタート",
  "placement.pickSelf": "自分でレベルを選ぶ",
  "placement.question": "この単語の意味は？",
  "placement.dontKnow": "わからない",
  "placement.progress": "{level}  {n} / {total}", // e.g. 基本の単語 2 / 5 (the question number within the level)
  "placement.optionsLabel": "答えの選択肢", // read aloud
  "placement.loading": "問題を用意しています…",
  "placement.loadFailed": "問題を読み込めませんでした。",
  "placement.retry": "もう一度",
  "placement.resultTitle": "あなたにおすすめのコース",
  "placement.startCourse": "このコースではじめる",
  "placement.otherLevel": "ほかのレベルにする",
  "placement.later": "あとで",
  "pack.continue": "次へ", // the pack opening's only button during the first-run flow
  "about.course.heading": "コース",
  "about.course.p1": "コースを選ぶと、覚えた分だけ次のパックが届きます。設定からレベルを変えたり、一時停止したりできます。",

  // Spotlight tour of the dashboard (SpotlightTour.jsx) and the gacha hint. Text reviewed by Andre 2026-12-28.
  "tour.review": "ここから復習！毎日少しずつ続けるのが、いちばんの近道です。",
  "tour.course": "コースの進み具合です。カードを覚えてくると、次のパックが届きます。",
  "tour.cardSets": "教科書の単語やテーマ別のパックはここ。好きなパックも追加できます。",
  "tour.player": "復習するとEXPがたまって、ランクが上がります。",
  "tour.training": "ゲームで単語を練習しよう。",
  "tour.class": "クラスの課題やランキングはここ。",
  "tour.about": "わからないことがあったら、ここを見てね。",
  "tour.gachaHint": "ガチャ券ゲット！ここでガチャを回して、ポリアバターを手に入れよう。",
  "tour.next": "次へ",
  "tour.skip": "スキップ",
  "tour.finish": "はじめよう！",
  "tour.ok": "OK", // the gacha hint's only button
  "tour.label": "ツアー", // read aloud: the bubble's name
  "tour.stepOf": "{n} / {total}", // read aloud for the step dots
  "menu.replayTour": "ツアーをもう一度",

  // Sign-in box (LoginScreen.jsx, on the landing page). Was always Japanese before 2026-12-04.
  "login.title": "ログインして始めよう",
  "login.google": "Google でログイン", // Google's own Japanese label for its sign-in button
  "login.note": "学校のアカウントでも、ふだんのアカウントでも使えます。",
  "login.terms": "ログインすると{terms}と{privacy}に同意したことになります。", // {terms} / {privacy}: links
  "login.termsLink": "利用規約",
  "login.privacyLink": "プライバシーポリシー",
  "login.testLogin": "テスト用ログイン",
  "login.username": "ユーザー名",
  "login.password": "パスワード",
  "login.submit": "ログイン",
  "login.submitting": "ログイン中…",
  "login.failed": "ユーザー名かパスワードが違います",
  "login.sessionExpired": "ログインの期限が切れました。もう一度ログインしてください。",
  "login.oauth.expired.title": "ログインの時間が切れました",
  "login.oauth.expired.body": "ログインの画面を長く開いたままにしたか、前の画面に戻ったためです。下の「Google でログイン」をもう一度タップしてください。",
  "login.oauth.cancelled.title": "ログインがキャンセルされました",
  "login.oauth.cancelled.body": "もう一度ためすときは、下の「Google でログイン」をタップしてください。",
  "login.oauth.other.title": "ログインできませんでした",
  "login.oauth.other.body": "もう一度「Google でログイン」をタップしてください。何回やってもできないときは、先生に知らせてください。",

  // Landing page (src/components/landing/), shown to signed-out visitors
  "landing.liveLogin": "ライブクイズに参加するには、ログインしてください。", // a /live/CODE link opened while signed out
  // /delete-account (DeleteAccountPage). Reviewed by Andre (2026-12-05).
  "deletePage.title": "アカウントの削除",
  "deletePage.howTitle": "削除のしかた",
  "deletePage.how": "Polyvoにログインして、右上のアイコンをタップし、「設定」→「アカウントを削除」から削除できます。",
  "deletePage.start": "ログインして削除する",
  "deletePage.whatTitle": "削除されるもの・残るもの",
  "deletePage.what1": "アカウントと、学習の記録・マイデッキのカード・ポリアバター・ガチャ券・設定などのデータは、すべてすぐに削除されます。元に戻すことはできません。",
  "deletePage.what2": "先生が登録したクラス名簿の情報（氏名・出席番号・メールアドレス）は学校の情報として残り、先生が削除できます。",
  "deletePage.what3": "削除した情報は、暗号化したバックアップに通常30日ほど残り、その後削除されます。",
  "deletePage.contactTitle": "ログインできないとき・先生のアカウント",
  "deletePage.contact": "{email} まで、アカウントのメールアドレスを書いてご連絡ください。本人確認のうえ、30日以内に削除します。",
  "landing.loadFailed": "ページを読み込めませんでした。",
  "landing.reload": "再読み込み",
  "landing.nav.label": "ページの案内", // read aloud: the header links
  "landing.nav.features": "できること",
  "landing.nav.how": "はじめかた",
  "landing.nav.teachers": "先生の方へ",
  "landing.beta": "ベータ版",
  "landing.hero.line1": "英単語を、",
  "landing.hero.line2": "{em}覚えよう。", // {em}: landing.hero.em in mint
  "landing.hero.em": "毎日たのしく",
  "landing.hero.body": "Polyvo（ポリボ）は、カードで英単語を覚えるアプリです。パックを集めて自分だけのデッキを育て、毎日の復習でランクアップ。ポリアバターも集めよう！",
  "landing.mock.label": "Polyvoの画面の例", // read aloud: a made-up example screen
  "landing.mock.reviewBar": "マイデッキ ・ 復習",
  "landing.mock.direction": "English → 日本語", // same in both languages
  "landing.mock.answer": "覚えている、思い出す", // card content: Japanese in both languages
  "landing.mock.notYet": "まだ",
  "landing.mock.gotIt": "わかった",
  "landing.mock.rank": "ランク {n}",
  "landing.features.label": "FEATURES", // same in both languages
  "landing.features.title": "Polyvoでできること",
  "landing.f1.title": "毎日の復習でレベルアップ",
  "landing.f1.body": "「わかった」でカードのレベルが上がり、次に出てくるまでの時間がのびます。「まだ」なら早めにもう一度。忘れかけたころに出てくるので、しっかり身につきます。",
  "landing.f2.title": "パックを開けて、デッキを育てる",
  "landing.f2.body": "教科書の単元ごとの教科書パックと、コア単語やテスト対策のセレクトパック。もう持っている単語は二重に入りません。",
  "landing.f2.new": "NEW", // same in both languages
  "landing.f2.owned": "所持済み",
  "landing.f3.title": "自分に合ったコース",
  "landing.f3.body": "かんたんなレベルチェックで、ちょうどいいレベルから始められます。覚えた分だけ、次のパックが届きます。",
  "landing.f3.course": "あなたのコース",
  "landing.f3.checked": "レベルチェック済み",
  "landing.f3.toNext": "次のパックまで {n}%",
  "landing.f4.title": "3つの答え方",
  "landing.f4.body": "タップ、タイピング、手書きから選べます。スペルが正しいとボーナスEXP。音声ボタンで発音も聞けます。",
  "landing.f4.prompt": "りんご", // card content: Japanese in both languages
  "landing.f4.hint": "「l」が「1」に見えるかも？",
  "landing.f5.title": "ガチャ券でポリアバターを集める",
  "landing.f5.body": "ガチャ券は正解の数ではなく、復習した回数でもらえます。だから正直に答えるのがいちばん。季節限定のポリアバターも登場します。",
  "landing.f5.tickets": "ガチャ券 ×{n}",
  "landing.f6.title": "練習＆ゲーム",
  "landing.f6.body": "マッチラッシュ、リスニング、ワードレインなど8つのゲームで、パックの単語を楽しく練習。アルファベットの書き方練習もあります。",
  "landing.f6.game": "マッチラッシュ",
  "landing.f6.run": "走る", // card content: Japanese in both languages
  "landing.f6.cat": "ねこ", // card content
  "landing.f6.river": "川", // card content
  "landing.extras.label": "ほかにも", // read aloud: the list of small pills under the features
  "landing.extras.1": "学習カレンダーと記録",
  "landing.extras.2": "英和・和英の辞書検索",
  "landing.extras.3": "英単語の発音音声",
  "landing.extras.4": "ランクで増える10のテーマ",
  "landing.extras.5": "クラスの週間ランキング",
  "landing.extras.6": "iPad・パソコン・スマホ対応",
  "landing.how.label": "HOW IT WORKS", // same in both languages
  "landing.how.title": "はじめかた",
  "landing.how.1.title": "ログイン",
  "landing.how.1.body": "学校のアカウントでも、ふだんのアカウントでもOK。ニックネームを決めたら準備完了。",
  "landing.how.2.title": "パックを選ぶ",
  "landing.how.2.body": "コースのおすすめか、好きなパックを開けて「＋ マイデッキに追加」。",
  "landing.how.3.title": "毎日少しずつ復習",
  "landing.how.3.body": "1回10〜30枚。続けるほどEXPがたまり、ランクが上がります。",
  "landing.how.science": "Polyvoは、研究で効果が確かめられている「間隔をあけた復習」と「思い出す練習」を使っています。",
  "landing.teachers.label": "FOR TEACHERS", // same in both languages
  "landing.teachers.title": "先生の方へ",
  "landing.teachers.body": "先生のアカウントには「先生」タブがつきます。クラスを作って、生徒の学習を見守りましょう。",
  "landing.teachers.1": "クラスと名簿：名簿を貼り付けるだけで生徒が自動でクラスに",
  "landing.teachers.2": "課題：パックを選んで期限つきで出せる",
  "landing.teachers.3": "学習状況の一覧と、クラスの苦手な単語",
  "landing.teachers.4": "がんばった生徒にガチャ券をプレゼント",
  "landing.teachers.5": "ライブクイズ：QRコードで参加する授業用クイズ",
  "landing.teachers.guide": "先生向けの詳しい案内（近日公開）",
  "landing.teachers.mockTitle": "2026 中1-A ・ 一覧",
  "landing.teachers.days7": "7日間",
  "landing.teachers.days30": "30日間",
  "landing.teachers.colNumber": "番号",
  "landing.teachers.colName": "名前",
  "landing.teachers.colReviews": "復習",
  "landing.teachers.colRank": "ランク",
  "landing.teachers.colLast": "最後の学習",
  "landing.teachers.student": "生徒 {x}", // made-up students: 生徒 A, 生徒 B …
  "landing.teachers.today": "今日",
  "landing.teachers.daysAgo": "{n}日前",
  "landing.teachers.notStudied": "未学習",
  "landing.teachers.trouble": "クラスの苦手な単語：borrow ・ through ・ weather",
  "landing.beta.title": "ただいまベータ版です",
  "landing.beta.body": "Polyvoはただいまベータ版で、毎日少しずつよくなっています。使ってみた感想や気づいたことは、ページ下の「お問い合わせ」から教えてください。",
  "landing.beta.bodyNoContact": "Polyvoはただいまベータ版で、毎日少しずつよくなっています。使ってみた感想や気づいたことを、ぜひ教えてください。", // while there is no contact page
  "landing.beta.start": "さっそく始める",
  "landing.footer.privacy": "プライバシーポリシー",
  "landing.footer.terms": "利用規約",
  "landing.footer.contact": "お問い合わせ", // opens an email to polyvocards@gmail.com
  "landing.footer.deleteAccount": "アカウントの削除",
  "landing.footer.copyright": "© 2026 Polyvo", // same in both languages
  // /privacy and /terms (LegalPage.jsx; the text itself is in src/content/legal.js)
  "legal.privacyTitle": "プライバシーポリシー", // page title: 〇〇 | Polyvo
  "legal.termsTitle": "利用規約",
  "legal.tocLabel": "目次",
  "legal.linksLabel": "プライバシーポリシーと利用規約", // Settings → アカウント and the account menu
  // School packs, the teacher's side (先生 → 学校 → パック). Drafts, not yet checked by Andre.
  "school.viewPacks": "パック", // the third choice of the 先生 | 生徒 switch
  "schoolPacks.title": "学校のパック（{n}）",
  "schoolPacks.back": "学校のパック", // back button of the pack editor
  "schoolPacks.empty": "まだ学校のパックがありません。",
  "schoolPacks.make": "＋ パックを作る",
  "schoolPacks.wordsLeft": "今日の新しい単語：あと {n} 語",
  "schoolPacks.made": "作成：{name} · {date}",
  "schoolPacks.madeNoName": "作成：{date}", // the maker's account is gone
  "schoolPacks.edited": "最終変更：{name} · {date}",
  "schoolPacks.editedNoName": "最終変更：{date}",
  "schoolPacks.saved": "「{name}」を保存しました。",
  "schoolPacks.deleted": "「{name}」を削除しました。",
  "schoolPacks.newTitle": "パックを作る",
  "schoolPacks.editTitle": "パックの編集",
  "schoolPacks.name": "パックの名前",
  "schoolPacks.paste": "表計算から貼り付け",
  "schoolPacks.addWord": "＋ 1語追加",
  "schoolPacks.count": "{n} / {max}語",
  "schoolPacks.toCheck": "確認が必要 {n}",
  "schoolPacks.listLabel": "単語のリスト", // read aloud
  "schoolPacks.listEmpty": "まだ単語がありません。貼り付けるか、1語ずつ追加してください。",
  "schoolPacks.colExample": "例", // column: has an example sentence
  "schoolPacks.colStatus": "状態",
  "schoolPacks.hasExample": "例文あり", // read aloud for the ✓
  "schoolPacks.status.library": "ライブラリの単語",
  "schoolPacks.status.school": "学校の単語",
  "schoolPacks.status.new": "新しい単語",
  "schoolPacks.status.check": "確認してください",
  "schoolPacks.status.repeat": "同じ単語",
  "schoolPacks.choosePos": "選ぶ", // 品詞 not chosen yet
  "schoolPacks.sameEnglish": "同じ英語の単語があります。同じ意味ですか？",
  "schoolPacks.useWord": "この単語を使う",
  "schoolPacks.newMeaning": "新しい意味として追加",
  "schoolPacks.typo": "もしかして：{word}？",
  "schoolPacks.note.sameEnglishList": "このリストに、同じ英語の単語があります：{words}",
  "schoolPacks.note.sameJapanese": "同じ日本語の単語があります：{words}",
  "schoolPacks.note.exampleWord": "例文に「{word}」が見つかりません。",
  "schoolPacks.note.repeat": "同じ単語が上にもあります。保存するのは1回だけです。",
  "schoolPacks.reason.no_english": "英語を入れてください",
  "schoolPacks.reason.no_japanese": "日本語を入れてください",
  "schoolPacks.reason.english_long": "英語は80文字までです",
  "schoolPacks.reason.japanese_long": "日本語は80文字までです",
  "schoolPacks.reason.english_japanese": "英語の欄に日本語が入っています",
  "schoolPacks.reason.no_pos": "品詞を選んでください",
  "schoolPacks.reason.example_pair": "例文は、英語と日本語の両方を入れてください",
  "schoolPacks.reason.example_long": "例文は300文字までです",
  "schoolPacks.reason.alt_long": "ほかの答えは、1つ80文字までです",
  "schoolPacks.reason.alt_japanese": "ほかの答えは英語で入れてください",
  "schoolPacks.reason.alt_many": "ほかの答えは10個までです",
  "schoolPacks.reason.form_long": "動詞の形は80文字までです",
  "schoolPacks.reason.form_japanese": "動詞の形は英語で入れてください",
  "schoolPacks.rowError": "{n}番の単語：{text}", // an answer from the database about one row
  "schoolPacks.listComma": "、", // between class names or words in one line
  "schoolPacks.summary": "新しい単語 {fresh} · ライブラリ {library} · 学校 {school}",
  "schoolPacks.block.name": "パックの名前を入れてください。",
  "schoolPacks.block.nameLong": "パックの名前は40文字までです。",
  "schoolPacks.block.empty": "単語を追加してください。",
  "schoolPacks.block.tooMany": "1つのパックは50語までです。",
  "schoolPacks.block.check": "「確認してください」の単語を見てください。",
  "schoolPacks.block.limit": "新しい単語は、学校全体で1日100語までです。",
  "schoolPacks.save": "保存する（{n}語）",
  "schoolPacks.saving": "保存中…",
  "schoolPacks.saveAnyway": "このまま保存する", // after the two warnings below
  "schoolPacks.studentsWarn": "このパックは{n}人の生徒が使っています。追加した単語は、生徒のマイデッキにも入ります。",
  "schoolPacks.assignedWarn": "このパックは課題に出ています（{classes}）。単語を追加すると、「完了」の生徒が「学習中」に戻ることがあります。",
  "schoolPacks.leave": "保存していない変更があります。保存しないで移動しますか？",
  "schoolPacks.rights": "教科書などの文章をそのまま写さないでください。",
  "schoolPacks.remove": "{word} をリストから外す", // read aloud for ×
  "schoolPacks.edit": "{word} を開く", // read aloud: the word on a row
  "schoolPacks.delete": "パックを削除",
  "schoolPacks.deleteConfirm": "このパックを削除しますか？生徒のマイデッキからは消えません。",
  "schoolPacks.deleteYes": "削除する",
  "schoolPacks.pasteSheet.intro": "ExcelやGoogleスプレッドシートのセルをコピーして、ここに貼り付けてください。",
  "schoolPacks.pasteSheet.columns": "列の順番：英語、日本語、品詞、例文（英語）、例文（日本語）、ほかの答え（；で区切る）。英語と日本語だけでも大丈夫です。",
  "schoolPacks.pasteSheet.label": "単語のリストを貼り付け", // read aloud
  "schoolPacks.pasteSheet.add": "リストに追加",
  "schoolPacks.pasteSheet.empty": "単語が見つかりませんでした。",
  "schoolPacks.pasteSheet.tooMany": "一度に貼り付けられるのは200行までです。",
  "schoolPacks.wordSheet.addTitle": "単語を追加",
  "schoolPacks.wordSheet.editTitle": "単語を編集",
  "schoolPacks.wordSheet.english": "英語",
  "schoolPacks.wordSheet.japanese": "日本語",
  "schoolPacks.wordSheet.pos": "品詞",
  "schoolPacks.wordSheet.exampleEn": "例文（英語）",
  "schoolPacks.wordSheet.exampleJa": "例文（日本語）",
  "schoolPacks.wordSheet.alts": "ほかの答え",
  "schoolPacks.wordSheet.altsHint": "タイピングで正解にする英語です。；で区切ってください。",
  "schoolPacks.wordSheet.optional": "なくても大丈夫です",
  "schoolPacks.wordSheet.formsHint": "自動で入れた形です。まちがっていたら直してください。",
  "schoolPacks.wordSheet.add": "追加する",
  "schoolPacks.wordSheet.done": "決定",
  "schoolPacks.wordSheet.save": "保存する",
  "schoolPacks.wordSheet.libraryNote": "ライブラリの単語は変更できません。",
  "schoolPacks.wordSheet.schoolNote": "すぐに保存されます。この単語を使っている学校のほかのパックでも変わります。",
  "schoolPacks.wordSheet.exists": "この単語はもうあります：{english} – {japanese}",
  "errors.schoolPacksOff": "この学校では、まだ学校のパックを使えません。",
  "errors.packAssigned": "課題に出ているので削除できません。先に課題を削除してください：{classes}",
  "errors.packChanged": "ほかの先生がこのパックを変更しました。開き直してください。",
  "errors.badPackWord": "保存できない単語があります。",
  "errors.wordExists": "この単語はもうあります。",
};
