// All of the app's own text, in English (English mode). Same keys as ja.js.
// Written for junior high school students: short sentences, everyday words, American spelling.
// {name} is a placeholder, filled in by the app. Plural entries are functions: they get the
// placeholders (plus `count`, the plain number, when {n} is a styled element) and return a text
// that still contains {n}, so the app can put the styled number in.
// An empty text ("") means "show nothing here in English mode".

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// one / many: picks the text by the number (count if given, otherwise n).
// The ending of an ordinal: 1 → st, 2 → nd, 3 → rd, 11 → th, 22 → nd.
const ordinalEnd = (n) => {
  const v = n % 100;
  return ["th", "st", "nd", "rd"][(v - 20) % 10] || ["th", "st", "nd", "rd"][v] || "th";
};

const plural = (one, many) => ({ count, n } = {}) => (Number(count ?? n) === 1 ? one : many);

export default {
  // Shared: used on several screens
  "common.loading": "Loading…",
  "common.cancel": "Cancel",
  "common.close": "Close",
  "common.mastered": "Mastered",
  "common.backToDashboard": "Back to My Deck",

  // Header at the top of every screen: logo button and gacha button (read aloud only)
  "header.home": "My Deck",
  "header.gacha": "Gacha",
  "header.gachaTickets": plural("Gacha ({n} ticket)", "Gacha ({n} tickets)"),

  // Account menu (the round button with the student's initial)
  "menu.account": "Account",
  "menu.accountNewTheme": "Account: new theme unlocked",
  "menu.rank": "Rank {n}",
  "menu.stats": "My Stats",
  "menu.joinClass": "Join a class",
  "menu.settings": "Settings",
  "menu.help": "Help",
  "menu.signOut": "Sign out",
  "menu.signOutConfirm": "Sign out?",

  // Bottom tab bar
  "tabs.myCards": "My Deck",
  "tabs.cardSets": "Word Packs",
  "tabs.training": "Train & Play",
  "tabs.class": "Class", // DRAFT
  "tabs.teacher": "Teacher",

  // My Cards dashboard: review button and My Decks list
  "myCards.startReview": "Start review",
  "myCards.dueTotal": "{n} cards to review in total",
  "myCards.sessionCount": plural("{n} card", "{n} cards"),
  "myCards.nothingDue": "No cards to review",
  "myCards.nextReview": plural("Next review: {n} card {when}", "Next review: {n} cards {when}"), // {when} = "in 2 hours" / "on Oct 24"
  "myCards.nothingDueAlert": "Nothing is due right now.",
  "myCards.mastered": "Mastered {n}",
  "myCards.myDecks": "My Packs",
  "myCards.sort.label": "Sort",
  "myCards.sort.library": "Word Packs order",
  "myCards.sort.newest": "Newest first",
  "myCards.sort.oldest": "Oldest first",
  "myCards.sort.otherGroup": "Other",
  "myCards.deckDue": "{n} to review",
  "myCards.deckNothingDue": "Nothing due",
  "myCards.remove": "Remove",
  "myCards.removing": "Removing…",
  "myCards.removeConfirm": "Remove \"{name}\" from My Deck? Words that aren't in your other packs will lose their review progress.",
  "myCards.empty.heading": "No packs yet",
  "myCards.empty.body": "Go to the Word Packs tab, choose a unit from your textbook, and tap \"+ Add to My Deck.\" Then you can review the cards here.",
  "myCards.empty.button": "Go to Word Packs",

  // Player card and level chart on My Cards
  "stats.rankLabel": "Your rank",
  "stats.rank": "Rank {n}",
  "stats.points": "{n} EXP",
  "stats.spellingBonus": "Spelling bonus {n} EXP",
  "stats.openCollection": "Open Polyavatar Collection",
  "stats.toNextRank": "Next rank",
  "stats.toNextRankLeft": "{value}",
  "stats.toNextRankValue": "{n} EXP more → Rank {rank}",
  "stats.chartTitle": "Cards by level",
  "stats.chartTotal": plural("{n} card in total", "{n} cards in total"),
  "stats.chartLevel": "Lv{n}",
  "stats.chartNote": "Lv7 cards come back in about 4 months. Get them right to master them!",
  // Stats page
  "stats.open": "Open My Stats",
  "stats.openHint": "My Stats",
  "dashStats.streak": "{n}-day streak", // DRAFT
  "dashStats.today": plural("{n} review today", "{n} reviews today"), // DRAFT
  "dashStats.notYetToday": "Not yet today", // DRAFT
  "dashStats.start": "Start your streak today!", // DRAFT
  "bestToast.day": "New personal best! (1 day)", // DRAFT
  "bestToast.week": "New personal best! (1 week)", // DRAFT
  "bestToast.both": "New personal best! (1 day, 1 week)", // DRAFT
  "stats.pageTitle": "My Stats",
  "stats.streakDays": "{n}-day streak",
  "stats.streakBest": plural("Best: {n} day", "Best: {n} days"),
  "stats.streakKeep": "Review today to keep your streak going!",
  "stats.streakStart": "Start a new streak today!",
  "stats.bestsTitle": "Personal bests", // DRAFT
  "stats.bestDay": "Day", // DRAFT
  "stats.bestWeek": "Week", // DRAFT
  "stats.bestMonth": "Month", // DRAFT
  "stats.bestReviews": plural("{n} review", "{n} reviews"), // DRAFT
  "stats.shortDate": ({ month, day } = {}) => `${MONTHS[Number(month) - 1] ?? month} ${day}`, // DRAFT
  "stats.shortDateYear": ({ year, month, day } = {}) => `${MONTHS[Number(month) - 1] ?? month} ${day}, ${year}`, // DRAFT
  "stats.bestWeekRange": "{start}–{end}", // DRAFT
  "stats.currentDay": plural("Today: {n} review", "Today: {n} reviews"), // DRAFT
  "stats.currentWeek": plural("This week: {n} review", "This week: {n} reviews"), // DRAFT
  "stats.currentMonth": plural("This month: {n} review", "This month: {n} reviews"), // DRAFT
  "stats.newBest": "Personal best!", // DRAFT
  "stats.calendarTitle": "Study days",
  "stats.monthTitle": ({ year, month } = {}) =>
    new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(Number(year), Number(month) - 1, 1)),
  "stats.prevMonth": "Previous month",
  "stats.nextMonth": "Next month",
  "stats.weekday0": "Sun",
  "stats.weekday1": "Mon",
  "stats.weekday2": "Tue",
  "stats.weekday3": "Wed",
  "stats.weekday4": "Thu",
  "stats.weekday5": "Fri",
  "stats.weekday6": "Sat",
  "stats.monthStudied": plural("Studied on {n} day this month", "Studied on {n} days this month"),
  "stats.date": ({ month, day } = {}) => `${MONTHS[Number(month) - 1] ?? month} ${day}`,
  "stats.dayDetail": plural("{date}: {n} review", "{date}: {n} reviews"),
  "stats.chartMonthTitle": "Reviews",
  "stats.monthReviews": plural("{n} review this month", "{n} reviews this month"),
  "stats.less": "Less",
  "stats.more": "More",
  "stats.totalsTitle": "All-time totals",
  "stats.totalReviews": "Reviews",
  "stats.totalDays": "Days studied",
  "stats.totalSpelled": "Spelled correctly",
  "stats.totalMastered": "Cards mastered",
  "stats.troubleTitle": "Trouble words",
  "stats.troubleNote": "Words you missed most in the last 30 days",
  "stats.troubleCount": plural("{n} time", "{n} times"),
  "stats.troubleEmpty": "No trouble words right now. Great job!",
  "stats.empty": "No stats yet. Review the cards in My Deck and your stats will show up here.",

  // How-to-answer switch (My Cards and settings)
  "answerMode.title": "How to answer (Japanese → English)",
  "answerMode.label": "How to answer",
  "answerMode.tap": "Tap",
  "answerMode.tap.note": "Look at the answer, then tap \"I knew it\" or \"Still learning.\"",
  "answerMode.typing": "Typing",
  "answerMode.typing.note": "Type the English word. Correct spelling = +1 EXP.",
  "answerMode.handwriting": "Handwriting",
  "answerMode.handwriting.note": "Write the English word by hand. Write it correctly for +1 EXP.",

  // Review and Card Sets drill: the study card and the answer area
  "review.questionEn2jp": "What is this word in Japanese?",
  "review.questionJp2en": "What is this word in English?",
  "review.progress": "Learned: {cleared} · Left: {left}",
  "review.defaultName": "Review",
  "review.launchCount": plural("{n} card", "{n} cards"),
  "review.launchCheer": "Let's go!",
  "review.tapToFlip": "Tap to flip",
  "speech.listen": "Listen",
  "review.answerPill": "Answer",
  "review.levelChip": "Lv {n}",
  "review.levelUp": "Lv {n}!",
  "review.levelUpMastered": "Mastered!",
  "review.showAnswer": "Show answer",
  "review.notYet.en": "Still learning",
  "review.notYet.ja": "", // English mode: English only
  "review.gotIt.en": "I knew it",
  "review.gotIt.ja": "", // English mode: English only
  "review.notYetNote": "\"Still learning\" is OK! You'll see this card again soon.",
  "review.typingLabel": "Type the answer in English",
  "review.typingPlaceholder": "English",
  "review.otherMeaning": "That word has the same meaning, but it's not this card's word. Try again!",
  "review.dontKnow": "I don't know",
  "review.checking": "Checking…",
  "review.submit": "Answer",
  "review.correct": "✓ Correct!",
  "review.close": "So close!",
  "review.yourAnswer": "Your answer: {answer}",
  "review.rightAnswer": "Correct answer: {answer}",
  "review.textbookAnswer": "Textbook answer: {answer}",
  "review.spellBonus": "Spelling +1 EXP",
  "review.next": "Next",
  "review.previousCard": "Previous card",
  "review.undo": "Undo",
  "review.undoAria": "Undo your answer to the previous card",
  "review.autoPlayOn": "Auto-play on", // DRAFT
  "review.autoPlayOff": "Auto-play off", // DRAFT
  "review.sfxOn": "Sound effects on", // DRAFT
  "review.sfxOff": "Sound effects off", // DRAFT
  "review.allCleared": "All done!",
  "review.continue": "Keep reviewing ({n})", // DRAFT
  "review.moreDue": "Cards to review now: {n}", // DRAFT
  "review.nothingMoreDue": "Nothing to review right now", // DRAFT

  // Handwriting answer mode (Apple Pencil) in reviews
  "handwriting.hint": "Write one letter in each box.",
  "handwriting.boxLabel": "Letter {n}",
  "handwriting.clear": "Erase",
  "handwriting.undo": "Undo",
  "handwriting.submit": "Answer",
  "handwriting.reading": "Reading…",
  "handwriting.loading": "Getting ready…", // DRAFT
  "handwriting.read": "Read as: {answer}",
  "handwriting.lenient": "Your \"{target}\" looks like \"{read}\". Write carefully!",
  "handwriting.unavailable": "Handwriting isn't ready. Please type your answer this time.",

  // Letter practice. "Practice?" and the title are Andre's; the rest are DRAFTS for Andre to check.
  "practice.chip": "Practice?",
  "practice.chipAria": "Practice \"{letter}\"",
  "practice.title": "Practice \"{letter}\"",
  "practice.caseSwitch": "Capital or small letter",
  "practice.guideAria": "How to write \"{letter}\"",
  "practice.replay": "Watch again",
  "practice.boxLabel": "Practice box {n}",
  "practice.clear": "Erase",
  "practice.close": "Close",
  "practice.loading": "Getting ready…",
  "practice.unavailable": "Handwriting isn't ready.",
  "practice.done": "You did it!",
  "practice.again": "Again",
  "practice.nextLetter": "Next letter",

  // Training tab. "Training" and "Write the ABCs" are Andre's; the rest are DRAFTS for Andre to check.
  "training.title": "Training",
  "training.abc.title": "Write the ABCs",
  "training.abc.description": "Practice writing the alphabet",
  "training.abc.pencil": "Write one letter in each box",
  "training.abc.capitals": "Capital letters",
  "training.abc.small": "Small letters",
  "training.abc.doneCount": "{n} / 26 done",
  "training.abc.doneAria": "{letter} (done)",
  "training.prev": "Previous letter",
  "training.next": "Next letter",

  // Practice games: Andre's wording; lines marked DRAFT are Claude's (Andre to check)
  "games.title": "Games",
  "games.subtitle": "Practice with games",
  "games.button": "Games",
  "games.match.name": "Match Rush",
  "games.match.description": "Tap the English–Japanese pairs as fast as you can!",
  "games.listening.name": "Listening Pick",
  "games.listening.description": "Listen and choose the right meaning!",
  "games.scramble.name": "Scramble",
  "games.scramble.description": "Put the letters in order to spell the word!",
  "games.memory.name": "Memory", // DRAFT
  "games.memory.description": "Turn over the cards and find the English and Japanese pairs!", // DRAFT
  "games.memory.pairs": "Pairs {n} / {total}", // DRAFT
  "games.memory.cardAria": "Card {n} (face down)", // DRAFT
  "games.speed.name": "Speed Quiz", // DRAFT
  "games.speed.description": "Choose the meanings of as many English words as you can in 60 seconds!", // DRAFT
  "games.timeLeft": "Time left", // DRAFT
  "games.possort.name": "Part-of-Speech Sort", // DRAFT
  "games.possort.description": "Sort the words into the right part-of-speech groups!", // DRAFT
  "games.possort.help": "What are the parts of speech?", // DRAFT
  "games.possort.binsLabel": "Part-of-speech groups", // DRAFT
  "games.rain.name": "Word Rain", // DRAFT
  "games.rain.description": "Answer with the English word before the meaning lands!", // DRAFT
  "games.rain.modeLabel": "How to answer", // DRAFT
  "games.rain.lives": plural("{n} life left", "{n} lives left"), // DRAFT
  "games.rain.typeHere": "Type in English", // DRAFT
  "games.gap.name": "Fill the Gap", // DRAFT
  "games.gap.description": "Read the Japanese and find the English word that fills the gap!", // DRAFT
  "games.gap.modeLabel": "How to answer", // DRAFT
  "games.gap.typeHere": "Type the missing word", // DRAFT
  "games.gap.close": "So close! Try again", // DRAFT
  "games.gap.blank": "blank", // DRAFT
  "games.gap.hint": "base form: {word}", // DRAFT
  "games.choose.title": "Choose your words",
  "games.choose.limit": "Up to 5 packs",
  "games.choose.count": "{n}/5",
  "games.choose.myPacks": "My Packs",
  "games.otherPacksTab": "Other Packs",
  "games.choose.randomPlay": "Play with random words from My Deck",
  "games.choose.tabsLabel": "Which packs", // DRAFT
  "games.choose.untickAria": "Remove {name}", // DRAFT
  "games.choose.selected": "Selected", // DRAFT
  "games.choose.noPacks": "You haven't added any packs yet.", // DRAFT
  "games.choose.tickAria": "Choose {name}", // DRAFT
  "games.start": "Start",
  "games.notEnough": "Not enough words for this game",
  "games.bestNote": "Your best is only saved when you play one pack.",
  "games.noLevels": "Games don't change your My Deck levels.",
  "games.time": "Time",
  "games.correct": "Correct",
  "games.hint": "Hint",
  "games.best": "Best",
  "games.newBest": "New best!",
  "games.again": "Play again",
  "games.back": "Back",
  "games.seconds": "{n} sec", // DRAFT
  "games.penalty": "+{n} sec", // DRAFT
  "games.score": "{n} / {total}",
  "games.wordCount": plural("{n} word", "{n} words"), // DRAFT
  "games.board": "Board {n} / {total}", // DRAFT
  "games.question": "{n} / {total}",
  "games.replay": "Listen again", // DRAFT
  "games.right": "Correct!", // DRAFT
  "games.wrong": "Not quite…", // DRAFT
  "games.next": "Next", // DRAFT
  "games.scrambleWrong": "Not quite. Tap a tile to send it back.", // DRAFT
  "games.loadFailed": "Couldn't load the words. Try again.", // DRAFT
  "games.openFor": "Games with {name}", // DRAFT
  "games.pickerTitle": "Practice with games",
  "games.quit": "Quit", // DRAFT
  "games.source.random": "Random from My Deck",
  "games.source.mix": plural("{n} pack", "{n} packs"), // DRAFT
  // ABC ticket rewards: all English below is a DRAFT (Andre to check)
  "training.reward.locked": "Finish all 26 letters to win 1 gacha ticket!",
  "training.reward.ready": "You finished all 26 letters!",
  "training.reward.claim": "Get your gacha ticket",
  "training.reward.claiming": "Getting it…",
  "training.reward.claimed": "Gacha ticket won!",
  "training.reward.justGot": "+1 gacha ticket!",
  "training.reward.toGacha": "Go to the gacha",
  "training.reward.pill": "Gacha ticket ×{n}",
  "training.reward.pillDone": "Won",
  "training.reward.pillAria": plural("{n} gacha ticket left to win", "{n} gacha tickets left to win"),
  "training.reward.pillDoneAria": "You won all the gacha tickets here",
  "practice.hint.shape": "Look at the example and try again.",
  "practice.hint.ascender": "Make the tall line of {letter} reach the top line.",
  "practice.hint.tail": "Make the tail reach the bottom line.",
  "practice.hint.small": "Write small {letter} between lines 2 and 3.",
  "practice.hint.capital": "Capital letters go from the top line down to line 3.",
  "practice.hint.baseline": "Sit the letter on the red line.",
  "practice.hint.capitalI": "Write capital I with a short line at the top and the bottom.",
  "practice.hint.dot": "Don't forget the dot on {letter}. Put it above line 2.",
  "practice.hint.erase": "To write it again, tap \"Erase.\"",
  "practice.hint.retry": "Please write it again.", // DRAFT
  "practice.stroke.down": "Straight down",
  "practice.stroke.across": "Left to right",
  "practice.stroke.barTop": "A short line on the top line",
  "practice.stroke.barBottom": "A short line on the red line",
  "practice.stroke.slantDownLeft": "Slant down to the left",
  "practice.stroke.slantDownRight": "Slant down to the right",
  "practice.stroke.slantUpRight": "Slant up to the right",
  "practice.stroke.bumps": "Two bumps to the right",
  "practice.stroke.bowlRight": "One big curve to the right",
  "practice.stroke.bowlThenLeg": "Curve to the right, then down to the right",
  "practice.stroke.cLeft": "From the top right, curve to the left",
  "practice.stroke.circleLeft": "From the top, all the way around to the left",
  "practice.stroke.gShape": "Curve to the left, then a short line in",
  "practice.stroke.downHookLeft": "Down, then curve to the left",
  "practice.stroke.downThenRight": "Down, then right",
  "practice.stroke.uShape": "Down, curve, and up",
  "practice.stroke.vee": "Down to the right, then up to the right",
  "practice.stroke.doubleVee": "Down, up, down, up",
  "practice.stroke.zShape": "Right, down to the left, right",
  "practice.stroke.sShape": "From the top right, make an S",
  "practice.stroke.circleThenDown": "Circle to the left, then straight down",
  "practice.stroke.circleThenUpDown": "Circle to the left, up to the top, then down",
  "practice.stroke.circleThenHook": "Circle to the left, then down and curve left",
  "practice.stroke.downThenRound": "Down, back up, then round to the right",
  "practice.stroke.eShape": "A line to the right, then curve to the left",
  "practice.stroke.hookDown": "Curve from the top right, then down",
  "practice.stroke.dot": "Add the dot",
  "practice.stroke.angle": "Slant in to the left, then out to the right",
  "practice.stroke.downThenHump": "Down, back up, then one hump",
  "practice.stroke.downThenTwoHumps": "Down, back up, then two humps",
  "practice.stroke.downThenShoulder": "Down, back up, then a little to the right",
  "practice.stroke.downCurveRight": "Down, then curve to the right",
  "practice.stroke.uThenDown": "Down, curve up, then straight down",

  // Back of the card: example sentence
  "wordInfo.example": "Example",

  // Mastered list
  "mastered.restore": "Review again",
  "mastered.restoreConfirm": "Put this card back into your reviews?",
  "mastered.restoreYes": "Yes",
  "mastered.empty": "No mastered cards yet",

  // Review plan pop-up
  "reviewPlan.title": "Review schedule",
  "reviewPlan.today": "Today",
  "reviewPlan.tomorrow": "Tomorrow",
  "reviewPlan.todayEmpty": "No more reviews today",
  "reviewPlan.tomorrowEmpty": "No reviews tomorrow",
  "reviewPlan.total": plural("{n} card", "{n} cards"),
  "reviewPlan.hourCount": "+{n}",
  "reviewPlan.runningTotal": "{n} total",

  // Card Sets tab
  "cardSets.title": "Word Packs",
  "cardSets.titleJa": "", // the small Japanese line next to the title: hidden in English mode
  "cardSets.hubIntro": "Textbook Packs have the words from your lessons. Select Packs have words by theme. Open a pack to see its words, then add it to My Deck!",
  "cardSets.textbooks": "Textbook Packs",
  "cardSets.textbooksLabel": "Find by textbook",
  "cardSets.textbooksNote": "Word sets organized by textbook and unit",
  "cardSets.tests": "Select Packs",
  "cardSets.testsLabel": "Find by test or theme",
  "cardSets.testsNote": "Word sets by theme and goal",
  "cardSets.comingSoon": "Coming soon",
  "cardSets.comingSoonNote": "Sets for Eiken and more are coming soon.",
  "cardSets.loading": "Loading the library…",
  "cardSets.levelSwitchLabel": "School level",
  "cardSets.levelJHS": "Junior High",
  "cardSets.levelHS": "High School",
  "cardSets.levelOther": "Other",
  "cardSets.noTextbooks": "No textbooks yet.",
  "cardSets.noUnits": "No units yet.",
  "cardSets.noDecks": "No packs yet.",
  "cardSets.unitCount": plural("{n} unit", "{n} units"),
  "cardSets.deckCount": plural("{n} pack", "{n} packs"),
  "cardSets.wordCount": plural("{n} word", "{n} words"),
  "cardSets.addedBadge": "Added",
  "cardSets.add": "+ Add to My Deck",
  "cardSets.addCounts": "+ Add to My Deck ({new} new · {owned} owned)",
  "cardSets.addAllOwned": "+ Add to My Deck (all owned)",
  "cardSets.adding": "Adding…",
  "cardSets.added": "✓ Added to My Deck",
  "cardSets.goToMyDeck": "Go to My Deck ›", // DRAFT
  "cardSets.deckEmpty": "This pack has no cards yet.",
  "cardSets.signInToAdd": "Please sign in to add packs to My Deck.",

  // Pack opening (DRAFT English, Andre to check)
  "pack.dialog": "Opening the pack",
  "pack.tapToSkip": "Tap to skip",
  "pack.owned": "Owned",
  "pack.more": plural("+{n} more word", "+{n} more words"),
  "pack.deckLabel": "My Deck",
  "pack.addedLine": plural("Added {n} word to My Deck!", "Added {n} words to My Deck!"),
  "pack.addedPlain": "Added to My Deck!",
  "pack.ownedLine": plural("You already have {n} word, so it was not added again. Your progress stays the same.", "You already have {n} words, so they were not added again. Your progress stays the same."),
  "pack.ownedList": "Words you already have",
  "pack.allOwned": "You already have every word in this pack!",
  "pack.allOwnedNote": "The same word is never added twice.",
  "pack.reviewNow": "Review now",
  "pack.goToMyDeck": "Go to My Deck",
  "pack.later": "Later",

  // Word list of a Card Sets deck
  "wordList.wordCount": plural("{n} word", "{n} words"),
  "wordList.hideSwitch": "Hide Japanese",
  "wordList.tapToShow": "Tap to show",
  "wordList.showWord": "Show Japanese: {word}",
  "wordList.hideWord": "Hide Japanese: {word}",
  "wordList.owned": "Owned", // same as pack.owned
  "wordList.startDrill": "Practice Drill",

  // Gacha screen and the pull result
  "gacha.title": "Gacha",
  "gacha.collectionButtonAria": "Polyavatar Collection, {owned} of {total}", // DRAFT
  "gacha.tickets": "Gacha tickets",
  "gacha.ticketCount": "× {n}",
  "gacha.pull": "Spin the gacha",
  "gacha.pulling": "Spinning…",
  "gacha.noTicketsNote": "No tickets. Do your reviews to get gacha tickets!",
  "gacha.ticketTomorrow": "You got today's ticket! Your next ticket comes tomorrow.",
  "gacha.toNextTicket": "Reviews to the next ticket: {n}",
  "gacha.perTicket": "1 ticket every {n} reviews (1 a day max)",
  "gacha.spellToNext": "Spelling EXP to the next ticket: {n}",
  "gacha.spellPerTicket": "1 ticket every {n} spelling EXP",
  "gacha.odds": "Chances",
  "gacha.percent": "{n}%",
  "gacha.noRepeats": "You never get the same Polyavatar twice. It's always a new one!",
  "gacha.event.limited": "Limited time", // DRAFT
  "gacha.event.sign.halloween2026": ({ month, day } = {}) => `Halloween Polyavatars are in the gacha until ${MONTHS[Number(month) - 1] ?? month} ${day}!`, // DRAFT
  "gacha.event.sign.christmas2026": ({ month, day } = {}) => `Christmas Polyavatars are in the gacha until ${MONTHS[Number(month) - 1] ?? month} ${day}!`, // DRAFT
  "gacha.event.shareTitle.halloween2026": "Halloween 2026", // DRAFT
  "gacha.event.shareTitle.christmas2026": "Christmas 2026", // DRAFT
  "gacha.event.shareNote.halloween2026": "Chance of a Halloween Polyavatar", // DRAFT
  "gacha.event.shareNote.christmas2026": "Chance of a Christmas Polyavatar", // DRAFT
  "gacha.result": "Gacha result",
  "gacha.tapToSkip": "Tap to skip",
  "gacha.new": "NEW!",
  "gacha.avatar": "Polyavatar",
  "gacha.avatarFallback": "Polyavatar",
  "gacha.starterAvatarLabel": "Polyavatar",
  "gacha.equip": "Wear",
  "gacha.equipping": "Putting it on…",
  "gacha.wearing": "Wearing",
  "gacha.again": "Spin again {left}",
  "gacha.ticketsLeft": plural("({n} ticket left)", "({n} tickets left)"),
  "gacha.close": "Close",

  // Avatar collection
  "collection.back": "Gacha",
  "collection.backToDashboard": "Back",
  "collection.title": "Polyavatar Collection",
  "collection.wornAvatar": "Your Polyavatar",
  "collection.notOwned": "A Polyavatar you don't have yet",
  "collection.silhouetteLabel": "?",
  "collection.wornLabel": "{nameEn} (wearing)",
  "collection.equipLabel": "Wear {nameEn}",
  "collection.tapToEnlarge": "Tap to enlarge",
  "collection.viewLarge": "See {nameEn} bigger",
  "collection.viewerLabel": "Polyavatar", // DRAFT
  "collection.obtainedOn": ({ year, month, day } = {}) => `Unlocked: ${MONTHS[Number(month) - 1] ?? month} ${day}, ${year}`,
  "collection.specialSeries": "Special", // DRAFT
  "collection.specialIntro": "One every 10 Ranks from Rank 80", // DRAFT
  "collection.specialHow": "Reach Rank {n} to unlock", // DRAFT
  "collection.series.halloween2026": "Halloween 2026", // DRAFT
  "collection.series.christmas2026": "Christmas 2026", // DRAFT
  "collection.eventEnded": "Event ended", // DRAFT
  "collection.seriesOwned": plural("{n} Polyavatar", "{n} Polyavatars"), // DRAFT
  "collection.eventMarkLabel.halloween2026": "Halloween 2026 event Polyavatar", // DRAFT
  "collection.eventMarkLabel.christmas2026": "Christmas 2026 event Polyavatar", // DRAFT

  // Rarity names
  "rarity.normal": "Normal",
  "rarity.rare": "Rare",
  "rarity.superRare": "Super Rare",
  "rarity.secret": "Secret",
  "rarity.special": "Special", // DRAFT

  // Settings screen
  "settings.back": "Back",
  "settings.title": "Settings",
  "settings.themes": "Themes",
  "settings.themesFailed": "Couldn't load the themes",
  "settings.themeLocked": "Unlocks at Rank {n}",
  "settings.study": "Study",
  "settings.sessionSize": "Cards per review",
  "settings.sessionSizeOption": "{n} cards", // always 10, 20 or 30
  "settings.sessionSizeNote": "How many cards come up in one review",
  "settings.penReset": "Let fingers write again",
  "settings.penResetNote": "If a pen is used again, fingers stop writing again.", // DRAFT
  "settings.penResetDone": "Fingers can write again.", // DRAFT
  "settings.display": "Display",
  // DRAFT (Andre to check): settings.classes*, teacher.*, joinClass.*, the class errors.*
  "settings.classes": "Classes",
  "settings.noClasses": "You're not in a class yet.",
  "settings.classesFailed": "Couldn't load your classes",
  "settings.reduceMotion": "Less motion",
  "settings.reduceMotionNote": "Stops the card flip and the sparkles",
  "settings.speech": "Sound",
  "settings.autoPlay": "Auto-play",
  "settings.autoPlayNote": "Reads the English word aloud when it appears",
  "settings.slowSpeech": "Slow speed",
  "settings.slowSpeechNote": "Reads more slowly",
  "settings.sfx": "Sound effects",
  "settings.sfxNote": "Plays short sounds for answers, pack openings and gacha pulls.",
  "settings.language": "言語 / Language", // same text in every language, so a student can always find the way back
  "settings.languageJa": "日本語",
  "settings.languageEn": "English",

  // Themes: tile status lines, the small preview, and the unlock pop-up
  "themes.fromStart": "From the start",
  "themes.unlockedAt": "Unlocked at Rank {n}",
  "themes.unlocksAt": "Unlocks at Rank {n}",
  "themes.tileLabel": "{name} ({status})",
  "themes.previewLabel": "{name} preview",
  "themes.previewRank": "Rank",
  "themes.previewNotYet": "Still learning",
  "themes.previewGotIt": "I knew it",
  "themes.rankReached": "Rank {n} reached!",
  "themes.newTheme": "New theme unlocked: {name}",
  "themes.others": plural("You also unlocked {n} more theme.", "You also unlocked {n} more themes."),
  "themes.useNow": "Use it now",
  "themes.saving": "Saving…",
  "themes.later": "Later",
  // Rank-up pop-up (RankUpSheet.jsx); DRAFT
  "rankUp.title": "Rank Up!",
  "rankUp.congrats": "Congratulations! Your Rank went up.",
  "rankUp.newTheme": "You got a new theme!",
  "rankUp.newThemeName": "Theme: {name}",
  "rankUp.moreThemes": plural("You also got {n} more theme.", "You also got {n} more themes."),
  "rankUp.newSpecial": "You got a Special Polyavatar!",
  "rankUp.nextReward": plural("{n} more Rank to your next reward", "{n} more Ranks to your next reward"),
  "rankUp.nextTheme": "Theme: {name} (Rank {rank})",
  "rankUp.nextSpecial": "Special Polyavatar (Rank {rank})",
  "rankUp.allDone": "You have every reward! Keep it up!",
  "rankUp.saving": "Saving…",

  // "What is Polyvo?" pop-up
  "about.button": "What is Polyvo?",
  "about.buttonLabel": "What is Polyvo?",
  "about.title": "What is Polyvo?",
  "about.subtitle": "How Polyvo works",
  "about.wordListSource": "Word list source", // label above the CEFR-J citation at the bottom of the pop-up
  // DRAFT (Andre to check): every about.* key below except the ladder, forgetting and science ones.
  "about.intro.p1": "Learn English words with cards. Collect packs and build your own deck!",
  "about.packs.heading": "Choose packs",
  "about.packs.p1": "Choose word packs in the Word Packs tab. Textbook Packs follow your textbook's units. Select Packs are words for a theme or a goal.",
  "about.packs.p2": "Open a pack and tap \"+ Add to My Deck.\" Words you already have are marked \"Owned,\" and they are not added twice.",
  "about.review.heading": "Review in My Deck",
  "about.review.before": "Review in My Deck every day. When you tap \"I knew it,\" the card goes up one level, and you wait longer before you see it again.",
  "about.review.after": "When you tap \"Still learning,\" the card goes down a little and comes back sooner. Mistakes are OK. Trying to remember is studying!",
  "about.review.keys": "You can also review with a keyboard: ↵ or Space flips the card, ← or 1 is \"Still learning,\" → or 2 is \"I knew it,\" ⌫ or ⌘Z (Ctrl+Z) undoes, and P plays the word.", // DRAFT
  "about.ladderLabel": "Levels and the time until the next review",
  "about.ladderLevel": "Lv{n}",
  "about.ladderMastered": "Mastered!",
  "about.honest.heading": "Answer honestly",
  "about.honest.p1": "Be honest when you tap \"I knew it\" or \"Still learning.\" Pretending you know a word doesn't help you. You get gacha tickets for how much you review, not for right answers.",
  "about.modes.heading": "Choose how to answer",
  "about.modes.p1": "For Japanese → English cards, you can choose how to answer. Change it in My Deck, in Settings, or on the review screen (even during a review).",
  "about.modes.tap": "Tap: look at the answer, then tap \"I knew it\" or \"Still learning\"",
  "about.modes.typing": "Typing: type the English word",
  "about.modes.handwriting": "Handwriting: write the English word by hand. Write with a pen or your finger (once a pen has been used on a device, only the pen writes there). Tap \"Practice?\" to practice a letter.",
  "about.modes.p2": "Spell it right for a +1 EXP bonus! Tap 🔊 to hear the word.",
  "about.modes.keys": "When typing, ↵ answers, Shift+↵ is \"I don't know,\" and ↵ or → goes to the next card.", // DRAFT
  "about.exp.heading": "EXP and Rank",
  "about.exp.p1": "When your cards level up, you get EXP and your Rank goes up. Your Rank never goes down.",
  "about.exp.p2": "A higher Rank unlocks new themes (change them in Settings → Themes).",
  "about.tickets.heading": "Gacha tickets and Polyavatars",
  "about.tickets.p1": "You get a gacha ticket every 100 reviews (up to 1 a day), every 150 spelling bonus EXP, and every 10 Ranks. Your teacher can give you tickets too. Spin the gacha and collect Polyavatars!",
  "about.tickets.p2": "Special Polyavatars unlock every 10 Ranks from Rank 80.",
  "about.training.heading": "Train & Play",
  "about.training.p1": "Practice writing the alphabet in the Train & Play tab.", // DRAFT (tab renamed)
  "about.training.p2": "Write all 26 capital letters and all 26 small letters, and you get 1 gacha ticket for each.", // DRAFT
  "about.training.p3": "Practice your pack words with games (Match Rush, Listening Pick, Scramble, Memory, Speed Quiz, Fill the Gap, Part-of-Speech Sort and Word Rain). Games don't change your My Deck levels.", // DRAFT
  "about.class.heading": "Class",
  "about.class.p1": "To join your teacher's class, open the menu, tap \"Join a class,\" and enter the join code from your teacher.",
  "about.class.p2": "In the Class tab, you can see this week's class ranking (words answered correctly by typing and handwriting, with nicknames, reset every Monday) and assignments from your teacher.",
  "about.stats.heading": "My Stats",
  "about.stats.p1": "Tap the Rank and EXP card at the top of My Deck to see your study calendar and stats (or open the menu and tap \"My Stats\").",
  "about.tips.heading": "Tips",
  "about.tips.1": "Study a little every day. Up to {sessionSize} cards at a time (you can change this in Settings).",
  "about.tips.2": "Really try to remember before you look at the answer.",
  "about.tips.3": "English → Japanese and Japanese → English are different cards.",
  "about.more.summary": "Learn more",
  "about.forgetting.heading": "Forgetting is normal",
  "about.forgetting.p1": "If you do nothing, you forget most new words in a few days. This is called the \"forgetting curve,\" and it happens to everyone. But if you remember a word again when you are about to forget it, the memory stays much longer.",
  "about.science.heading": "The science",
  "about.science.p1": "Polyvo uses two ways of studying that research shows really work.",
  "about.science.spaced": "Spaced repetition: Review a few times, with breaks in between. You remember better than when you study a lot at once.",
  "about.science.retrieval": "Retrieval practice: Try to remember the answer before you look. You remember more than when you only read.",

  // Teacher Guide (only for teacher accounts). DRAFT (Andre to check).
  "teacherGuide.title": "Teacher Guide",
  "teacherGuide.subtitle": "Only teacher accounts can see this",
  "teacherGuide.open": "Teacher Guide",
  "teacherGuide.create.heading": "Create a class and let students join",
  "teacherGuide.create.1": "Teacher tab → \"+ New class\" → enter the class name and school year → \"Create.\"",
  "teacherGuide.create.2": "Open the class to see its 6-character join code. Share it with \"Copy,\" or use \"Show big\" to put it on the projector.",
  "teacherGuide.create.3": "Students open the menu → \"Join a class\" → enter the code → real name and student number → a class nickname → \"Join.\" (They can also use \"+ Join a class\" in the Class tab.)",
  "teacherGuide.home.heading": "Class list: all your classes at a glance", // DRAFT
  "teacherGuide.home.p1": "Open the Teacher tab to see, for each class, how many students studied in the last 7 days, assignments due soon, and how many students' answers might be worth a check (gold flag).", // DRAFT
  "teacherGuide.home.p2": "Assignments show from 7 days before the due date to 7 days after it, and disappear once everyone is done. Tap a class to see more.", // DRAFT
  "teacherGuide.search.heading": "Find and add students",
  "teacherGuide.search.1": "Open the class → \"Roster\" → \"+ Add student.\"",
  "teacherGuide.search.2": "Search by username, name or email (2 or more characters). Students who have never signed in, or who aren't in a class at your school yet, can't be found (they join with the join code or a pasted roster).",
  "teacherGuide.search.3": "\"Choose\" → enter their real name and student number → \"Add.\"",
  "teacherGuide.roster.heading": "Roster: real names and student numbers",
  "teacherGuide.roster.p1": "In \"Roster,\" tap \"Edit\" on a student to change their real name, student number or nickname. \"Remove\" takes them out of the class.",
  "teacherGuide.roster.p2": "Only the class's teachers can see student numbers. Other teachers at your school can also see real names, under \"School\" → \"Students.\" Classmates only see nicknames.", // DRAFT
  "teacherGuide.roster.p3": "A gold \"!\" next to a number means two students have the same number.",
  "teacherGuide.paste.heading": "Paste a roster: students join when they sign in", // DRAFT (whole paste section)
  "teacherGuide.paste.1": "In \"Roster,\" tap \"+ Paste roster.\"",
  "teacherGuide.paste.2": "Copy three columns from Excel or Google Sheets (student number, name, email), paste them, and tap \"Check.\"",
  "teacherGuide.paste.3": "Check the status of each row (\"Joins automatically,\" \"Added now,\" \"Invite,\" \"Error,\" …), then tap \"Add to roster.\"",
  "teacherGuide.paste.p1": "Students who haven't signed in yet show \"Not signed in\" on the roster. The first time they sign in with their school Google account, they join the class automatically and only choose a nickname. Students who have signed in before join right away.",
  "teacherGuide.paste.p2": "Join codes still work as before.",
  "teacherGuide.invite.heading": "Invites: addresses outside your school's domain",
  "teacherGuide.invite.p1": "When you paste a roster, any address that isn't on your school's verified domain becomes an invite. (If your school has no verified domain, every address becomes an invite.) Students with an address on your school's domain still join automatically.",
  "teacherGuide.invite.1": "No email is sent. Tell students to sign in to Polyvo with that address and tap \"Join.\"",
  "teacherGuide.invite.2": "Type each address exactly as it is, including any dots (.) in a Gmail address.",
  "teacherGuide.invite.3": "Invites last 30 days. If an invite shows \"Declined\" or \"Expired,\" tap \"Invite again\" in the Invites list in \"Roster.\"",
  "teacherGuide.invite.4": "Each school can send up to 100 invites a day (the count resets at midnight, Japan time). Withdrawn invites still count.",
  "teacherGuide.invite.p2": "Until a student taps \"Join,\" they aren't in the class and you can't see their stats.",
  "teacherGuide.student.heading": "Student stats and \"How they answer\"",
  "teacherGuide.student.p1": "Tap a student's name in \"Roster\" or \"Overview\" to open their page. It shows the same stats the student sees (Rank, cards per level, study calendar). It shows effort only, never accuracy.",
  "teacherGuide.student.p2": "\"How they answer\" below it is a hint about Japanese → English cards (last 30 days).",
  "teacherGuide.honesty.gap": "It compares how often they tapped \"I knew it\" with how often they spelled the word right. A gap of 30 points or more shows \"Might be worth a check.\"",
  "teacherGuide.honesty.speed": "If 50% or more of their \"I knew it\" answers were on cards flipped less than 1 second after they appeared, it also shows \"Might be worth a check.\"",
  "teacherGuide.honesty.data": "Each check says \"Not enough data\" until there are 30 answers.",
  "teacherGuide.honesty.note": "This is a hint, not proof. Spelling is harder than recognizing a word, so a small gap is normal. If you are worried, talk with the student.",
  "teacherGuide.overview.heading": "Overview and most missed words",
  "teacherGuide.overview.p1": "Open the class → \"Overview\": last study, reviews, study days, streak, Rank and more for each student. Switch between 7 and 30 days, and tap a column heading to sort.",
  "teacherGuide.overview.p2": "Students with no reviews in that period are marked \"No study.\" A gold flag means their answers might be worth a check.",
  "teacherGuide.overview.p3": "\"Most missed words\" lists words the class first answered with \"Still learning\" or \"I don't know.\" Tap a word to see who missed it, or tap \"Copy\" to copy the list (handy for a quiz).",
  "teacherGuide.assign.heading": "Assignments (assign a pack)",
  "teacherGuide.assign.1": "Open the class → \"Assignments\" → \"+ Assign a pack\" → choose a word pack. It is not added to your own My Deck.",
  "teacherGuide.assign.2": "Set a due date and a note (both optional) → \"Assign.\"",
  "teacherGuide.assign.3": "Tap an assignment to see each student's status: Not added, Learning (%), or Done.",
  "teacherGuide.assign.p1": "The assignment appears in the students' Class tab, with a dot on the tab. Students go ① Add to My Deck → ② Review in My Deck → ③ Done. \"Done\" means every card was answered correctly at least once; it does not mean the words are learned.",
  "teacherGuide.award.heading": "Give gacha tickets",
  "teacherGuide.award.1": "In \"Roster,\" tick the students (or \"Select all\") → \"Give tickets.\" You can also give from a student's page.",
  "teacherGuide.award.2": "Choose 1 to 10 tickets and a message (up to 60 characters, optional) → \"Next\" → \"Give.\"",
  "teacherGuide.award.3": "Students see a pop-up with your message the next time they open the app. Your gifts are listed under \"Recent tickets\" on the class page.",
  "teacherGuide.ranking.heading": "Class ranking",
  "teacherGuide.ranking.p1": "Open the class → \"Ranking\" → turn \"Show the ranking to students\" on or off. Teachers can see it even when it is off.",
  "teacherGuide.ranking.p2": "Students are ranked by the words they answered with the correct spelling this week (Monday to Sunday), in Typing and in Handwriting. Tap answers don't count, so tapping fast doesn't move a student up. Reviews are shown small at the side. When two students have the same number, the one who reached it first is higher. Only nicknames are shown. Students with no nickname or 0 words are not listed.",
  "teacherGuide.csv.heading": "Save as CSV",
  "teacherGuide.csv.p1": "\"Save as CSV\" is in three places.",
  "teacherGuide.csv.overview": "Overview: number, name, nickname, last study, reviews, study days, streak, Rank, cards, tickets, worth a check",
  "teacherGuide.csv.assignment": "An assignment's page: each student's status, progress (%), cards at Lv1 or higher, all cards, added to My Deck",
  "teacherGuide.csv.awards": "Recent tickets: date and time, teacher, tickets, number of students, students, message",
  "teacherGuide.csv.p2": "The column headings are always in Japanese. The files open in Excel or Numbers.",
  "teacherGuide.school.heading": "School page: teachers, students and admins", // DRAFT
  "teacherGuide.school.p1": "In the Teacher tab, tap \"School\" in the \"Classes | School\" switch at the top to see your school, its verified domain and its teachers.",
  "teacherGuide.school.p2": "New teachers choose \"Register as a teacher\" in the menu, find the school and send a join request. Admins see how many are waiting, like \"School (1).\" Under \"Join requests,\" tap \"Approve\" or \"Decline.\" Once approved, that teacher gets the Teacher tab.",
  "teacherGuide.school.p3": "In the teacher list, admins can \"Make admin,\" \"Remove admin\" or \"Remove from school.\" A school always needs at least one admin. A removed teacher can no longer see the school's classes or student list, and a class left with no teacher goes to the admin who removed them.", // DRAFT
  "teacherGuide.school.p4": "When \"Approve teachers on the school's domain automatically\" is on (only admins see it), a teacher with a Google account on the school's domain becomes a teacher right away. If students use the same domain, keep it off, or students could register as teachers.",
  "teacherGuide.school.p5": "Switch to \"Students\" to see the name, class and last study day of every student in this school's classes (not archived ones). You can search by name or choose a class. Tap a student in one of your classes to open their page. Tap any other student to see who teaches them.", // DRAFT
  "teacherGuide.tips.heading": "Tips for teachers",
  "teacherGuide.tips.1": "Ask students to add the Textbook Pack for the current unit to My Deck. If you make it an assignment, you can see who added it.",
  "teacherGuide.tips.2": "Remind students that honest \"I knew it\" / \"Still learning\" answers make the reviews work. Tickets come from how much they review, not from right answers.",
  "teacherGuide.tips.3": "\"Show big\" puts the join code on the projector.",
  "teacherGuide.tips.4": "At the end of the school year, archive the class (you can undo this later).",

  // Times and dates (Japan time)
  "time.minutesLater": plural("in {n} minute", "in {n} minutes"),
  "time.hoursLater": plural("in {n} hour", "in {n} hours"),
  "time.monthDay": ({ month, day } = {}) => `on ${MONTHS[Number(month) - 1] ?? month} ${day}`, // only used in the "Next review" line
  "time.waitHours": plural("{n} hour", "{n} hours"),
  "time.waitDays": plural("{n} day", "{n} days"),
  "time.waitOneWeek": "1 week",
  "time.waitTwoWeeks": "2 weeks",
  "time.waitMonths": plural("{n} month", "{n} months"),

  // Teacher tab (teacher accounts only): class list. DRAFT
  "teacher.title": "My classes",
  "teacher.createClass": "+ New class",
  "teacher.className": "Class name",
  "teacher.classNamePlaceholder": "e.g. 1-A",
  "teacher.schoolYear": "School year",
  "teacher.schoolYearValue": "School year {n}",
  "teacher.create": "Create",
  "teacher.creating": "Creating…",
  "teacher.showArchived": "Show archived classes",
  "teacher.noClasses": "No classes yet. Tap \"+ New class\" to start.",
  "teacher.noArchived": "No archived classes",
  "teacher.studentCount": plural("{n} student", "{n} students"),
  "teacher.archivedBadge": "Archived",
  "teacher.backToClasses": "My classes",

  // Teacher tab: one class. DRAFT
  "teacher.roster": "Students",
  "teacher.addStudent": "+ Add student",
  "teacher.noStudents": "No students yet. Give students the join code, or tap \"+ Add student.\"",
  "teacher.colNumber": "No.",
  "teacher.colName": "Name",
  "teacher.colAccount": "Account",
  "teacher.edit": "Edit",
  "teacher.editStudent": "Edit {name}",
  "teacher.save": "Save",
  "teacher.saving": "Saving…",
  "teacher.remove": "Remove",
  "teacher.removeConfirm": "Remove {name} from this class?",
  "teacher.realName": "Real name",
  "teacher.studentNumber": "Student number",
  "teacher.studentNumberHint": "1–99 (optional)",
  "teacher.joinCode": "Join code",
  "teacher.joinCodeHelp": "Students enter this code under \"Join a class\" in the menu.",
  "teacher.copy": "Copy",
  "teacher.copied": "Copied",
  "teacher.copyFailed": "Couldn't copy",
  "teacher.showLarge": "Show big",
  "teacher.newCode": "New code",
  "teacher.newCodeConfirm": "Make a new code? The old code will stop working.",
  "teacher.newCodeYes": "Make new code",
  "teacher.joinCodeFor": "Join code for {name}",
  "teacher.joinSteps": "Menu → Join a class → enter the code",
  "teacher.close": "Close",
  "teacher.teachers": "Teachers",
  "teacher.you": "(you)",
  // DRAFT (Andre to check): co-teacher removal and the same-number mark
  "teacher.removeTeacher": "Remove {name} as a teacher",
  "teacher.removeTeacherConfirm": "Remove {name} from this class? No student data will be deleted.",
  "teacher.leaveClassConfirm": "Leave this class? You won't be able to see it anymore.",
  "teacher.leaveClass": "Leave",
  "teacher.sameNumber": "Another student has the same number.",
  "teacher.duplicateNumberTag": "Duplicate no.",
  "teacher.numberTakenConfirm": "Number {n} is already used by {name}. Save anyway?",
  "teacher.saveAnyway": "Save anyway",
  "teacher.goBack": "Go back",
  "teacher.addTeacher": "+ Add teacher",
  "teacher.editClass": "Edit name and year",
  "teacher.archive": "Archive this class",
  "teacher.archiveConfirm": "Archive this class? Students can't join it anymore, and it leaves your class list. You can undo this later.",
  "teacher.archiveYes": "Archive",
  "teacher.unarchive": "Unarchive",
  "teacher.archivedNote": "This class is archived. Students can't join it.",

  // Teacher tab: the search pop-up. DRAFT
  "teacher.searchStudentTitle": "Add a student",
  "teacher.searchTeacherTitle": "Add a teacher",
  "teacher.searchLabel": "Search by username, name or email",
  "teacher.searchHint": "Type at least 2 characters",
  "teacher.searching": "Searching…",
  "teacher.noResults": "No one found",
  "teacher.resultsLimited": "Showing up to 20. Type more to narrow it down.",
  "teacher.inClass": "Added",
  "teacher.teacherBadge": "Teacher",
  "teacher.choose": "Choose",
  "teacher.add": "Add",
  "teacher.adding": "Adding…",
  "teacher.addingStudent": "Add {name}",
  "teacher.backToSearch": "Back to search",

  // Join a class (students, from the account menu). DRAFT
  "joinClass.title": "Join a class",
  "joinClass.codeLabel": "Join code (6 characters)",
  "joinClass.codeHint": "Enter the code from your teacher.",
  "joinClass.next": "Next",
  "joinClass.checking": "Checking…",
  "joinClass.classFound": "Class: {name}",
  "joinClass.realName": "Your real name",
  "joinClass.realNamePlaceholder": "e.g. Taro Yamada",
  "joinClass.studentNumber": "Student number",
  "joinClass.privacyNote": "Teachers at this school can see your real name, your class and the day you last studied. Only this class's teachers can see your student number and stats. Your classmates can't see any of this (they see your nickname on the ranking).", // DRAFT
  "joinClass.back": "Back",
  "joinClass.confirm": "Join \"{name}\"?",
  "joinClass.confirmName": "Name: {name}",
  "joinClass.confirmNumber": "Number: {n}",
  "joinClass.confirmNoNumber": "Number: none",
  "joinClass.join": "Join",
  "joinClass.joining": "Joining…",
  "joinClass.done": "You joined \"{name}\"!",
  "joinClass.ok": "OK",

  // Class tab. DRAFT (Andre to check); "Class" too.
  "joinClass.nicknameStep": "Choose a nickname for this class",
  "joinClass.confirmNickname": "Nickname: {name}",
  "nickname.label": "Nickname (up to 12 characters)",
  "nickname.note": "Your classmates will see it on the class ranking.",
  "nickname.placeholder": "e.g. Taro",
  "nickname.count": "{n}/12",
  "nickname.sheetTitle": "Change nickname",
  "nickname.save": "Save",
  "nickname.saving": "Saving…",
  "nickname.cancel": "Cancel",
  "classTab.noClassTitle": "You're not in a class yet",
  "classTab.noClassText": "When your teacher gives you a join code, you can join a class here.",
  "classTab.noClassSchoolAccount": "Please check that you signed in with your school Google account.", // DRAFT
  "classTab.join": "+ Join a class",
  "classTab.pickerLabel": "Choose a class",
  "classTab.teachers": "Teacher: {names}",
  "classTab.teachersMany": "Teachers: {names}", // a class with 2 or more teachers
  "classTab.teacherSeparator": ", ",
  "classTab.nickname": "Nickname: {name}",
  "classTab.changeNickname": "Change",
  "classTab.changeNicknameAria": "Change nickname",
  "classTab.chooseTitle": "Choose a nickname",
  "classTab.chooseText": "To be on the ranking, first choose a nickname for this class. Your classmates can't see your real name.",
  "classTab.chooseSave": "OK",
  "classTab.leaderboardOff": "The ranking is taking a break right now.",
  "classTab.loadFailed": "Couldn't load the class",
  "leaderboard.title": "This week's ranking",
  "leaderboard.resets": "Resets on Monday",
  "leaderboard.rank": "#{n}",
  "leaderboard.reviews": plural("{n} review", "{n} reviews"),
  "leaderboard.you": "You",
  "leaderboard.myPlace": plural("You are #{rank} ({n} review)", "You are #{rank} ({n} reviews)"),
  "leaderboard.myZero": "0 reviews this week so far. Just 1 review puts you on the ranking!",
  "leaderboard.empty": "No one has reviewed this week yet. Be the first!",
  "leaderboard.typingTitle": "Typing",
  "leaderboard.handwritingTitle": "Handwriting",
  "leaderboard.typingHint": "Words typed with the correct spelling",
  "leaderboard.handwritingHint": "Words written correctly",
  "leaderboard.reviewsTitle": "Most reviews",
  "leaderboard.words": plural("{n} word", "{n} words"),
  "leaderboard.myPlaceWords": plural("You are #{rank} ({n} word)", "You are #{rank} ({n} words)"),
  "leaderboard.myZeroTyping": "0 words this week so far. In {deck}, choose \"{mode}\" under \"{setting}\" and spell words correctly to get on the ranking. You can also switch at the top right of a review.",
  "leaderboard.myZeroHandwriting": "0 words this week so far. In {deck}, choose \"{mode}\" under \"{setting}\" and write words correctly to get on the ranking. You can also switch at the top right of a review.",
  "leaderboard.myPlaceShort": plural("You: #{rank} ({n} review)", "You: #{rank} ({n} reviews)"),
  "leaderboard.myZeroShort": "You: 0 reviews this week",
  "leaderboard.tiedMore": "+{n} more tied",
  "leaderboard.emptyMode": "No one yet this week. Be the first!",
  "leaderboard.emptyReviews": "No one yet",
  "leaderboard.lastWeek": "Last week's top 3",
  "leaderboard.avatarAlt": "Polyavatar",
  "leaderboard.switch": "Show the ranking to students",
  "leaderboard.teacherOff": "The ranking is off. Students can't see it.",
  "leaderboard.teacherNote": "Typing and Handwriting rank students by the words they answered with the correct spelling this week (Monday to Sunday). Tap answers don't count. Reviews are shown small. Students with no nickname or 0 words are not shown.",
  "classView.leaderboard": "Ranking",
  "teacher.nicknameValue": "Nickname: {name}",
  "teacher.noNickname": "No nickname yet",
  "teacher.leaversTitle": "Students who left",
  "teacher.leaverLine": "{name} — left on {date}",
  // Pre-filled rosters. DRAFT (Andre to check): teacher.pasteRoster … teacher.removePendingConfirm, rosterPaste.*
  "teacher.pasteRoster": "+ Paste roster",
  "teacher.rosterTitlePending": "{title} ({n} + {p} not signed in)",
  "teacher.studentCountPending": plural("{n} student + {p} not signed in", "{n} students + {p} not signed in"),
  // Class-card summary (Schools Phase 3). DRAFT (Andre to check): teacher.card.*
  "teacher.card.active": "Studied in the last 7 days: {a} of {n}", // DRAFT
  "teacher.card.due": "Assignment due {date}: {done} of {total} done", // DRAFT
  "teacher.card.dueToday": "Assignment due today: {done} of {total} done", // DRAFT
  "teacher.card.overdue": "Assignment past due ({date}): {done} of {total} done", // DRAFT
  "teacher.card.more": "+{n} more", // DRAFT
  "teacher.card.flags": "Might be worth a check: {n}", // DRAFT
  "teacher.card.note": "\"Studied\" means at least one review in the last 7 days. The flag shows how many students' answers might be worth a check. Open the class to see who.", // DRAFT
  "teacher.pendingTag": "Not signed in",
  "teacher.pendingTagHint": "Hasn't signed in yet. They join this class automatically when they sign in with their school Google account.",
  "teacher.email": "Email",
  "teacher.editPending": "Edit {name} on the roster",
  "teacher.removePendingConfirm": "Remove {name} from the roster?",
  "teacher.invitesTitle": "Invites ({n})",
  "teacher.invitesHint": "No email is sent. Students join the class after signing in to Polyvo with the invited address and tapping \"Join.\" Invites last 30 days.",
  "teacher.editInvite": "Edit the invite for {name}",
  "teacher.cancelInvite": "Withdraw",
  "teacher.keepInvite": "Keep invite",
  "teacher.resendInvite": "Invite again",
  "teacher.cancelInviteConfirm": "Withdraw the invite for {name}?",
  "rosterPaste.title": "Paste a roster",
  "rosterPaste.intro": "Copy three columns from Excel or Google Sheets (student number, name, email) and paste them here. CSV works too.",
  "rosterPaste.note": "Students with an address on your school's domain join this class automatically when they sign in with their school Google account. Any other address becomes an invite, and the student joins after tapping \"Join.\" Join codes still work too.",
  "rosterPaste.noteNoDomain": "Each student gets an invite (no email is sent). They join the class after signing in to Polyvo with the address you paste here and tapping \"Join.\" Join codes still work too.",
  "rosterPaste.oneLine": "To add just one student, type a single line, like: 1 Taro Yamada taro@example.com",
  "rosterPaste.label": "Roster to paste",
  "rosterPaste.placeholder": "1\tTaro Yamada\ttaro.yamada@example.ed.jp\n2\tHanako Sato\thanako.sato@example.ed.jp",
  "rosterPaste.check": "Check",
  "rosterPaste.checking": "Checking…",
  "rosterPaste.empty": "No student rows found. Paste three columns: student number, name and email.",
  "rosterPaste.tooMany": "You can paste up to {n} rows at a time. Please paste them in parts.",
  "rosterPaste.headerSkipped": "The first line was skipped as a header.",
  "rosterPaste.previewLabel": "Preview",
  "rosterPaste.colNumber": "No.",
  "rosterPaste.colName": "Name",
  "rosterPaste.colStatus": "Status",
  "rosterPaste.status.unchecked": "—",
  "rosterPaste.status.added_pending": "Joins automatically",
  "rosterPaste.status.added_member": "Added now (signed in)",
  "rosterPaste.status.already_member": "Already in the class",
  "rosterPaste.status.updated": "Updated",
  "rosterPaste.status.error": "Error",
  "rosterPaste.status.invited": "Invite",
  "rosterPaste.status.declined": "Declined",
  "rosterPaste.declinedHint": "This student declined the invite. To invite them again, tap \"Invite again\" in the Invites list in \"Roster.\"",
  "rosterPaste.inviteNote": "No email is sent to students marked \"Invite.\" They join the class after signing in to Polyvo with that address and tapping \"Join.\"",
  "rosterPaste.overLimit": "New invites in this paste: {n}. Invites left today: {left}. Remove some rows, or paste the rest tomorrow.",
  "rosterPaste.reason.columns": "Missing columns. Each line needs a student number, name and email",
  "rosterPaste.reason.number": "Student number: 1–99 (or empty)",
  "rosterPaste.reason.name": "Name: 1–40 characters",
  "rosterPaste.reason.noName": "No name (put the student number, name and email in that order)",
  "rosterPaste.reason.email": "This email address doesn't look right",
  "rosterPaste.reason.duplicateEmail": "The same email appears more than once",
  "rosterPaste.reason.alreadyClaimed": "This student's account was deleted. Ask them to sign in again and then paste again, or give them the join code",
  "rosterPaste.reason.other": "Can't be added",
  "rosterPaste.reason.outsideSchool": "Not a school address ({domains}), so it can't be added", // DRAFT
  "rosterPaste.errorsSkipped": "Rows with an error won't be added.",
  "rosterPaste.edit": "Edit the paste",
  "rosterPaste.save": "Add to roster ({n})",
  "rosterPaste.saving": "Adding…",
  "rosterPaste.doneTitle": "Added to the roster",
  "rosterPaste.doneCounts": "Will join automatically: {pending} · Added now: {member} · Updated: {updated} · Invited: {invited}",
  "rosterPaste.doneErrors": "Rows not added because of an error: {n}",
  "rosterPaste.close": "Close",
  // Invites (Schools Phase 2) (English reviewed by Andre, 2026-12-04)
  "invites.status.pending": "Invited · expires {date}",
  "invites.status.expired": "Expired",
  "invites.status.declined": "Declined",
  "invites.status.accepted": "Joined",
  "invites.quotaLeft": plural("Invites left today: {n}", "Invites left today: {n}"),
  // Joined through a pre-filled roster (student pop-up). DRAFT (Andre to check)
  "rosterJoin.label": "You joined a class",
  "rosterJoin.title": "You're in {name}!",
  "rosterJoin.text": "Your teacher added you to the class. Only teachers can see your real name and student number.", // DRAFT
  "rosterJoin.next": "Next",
  "rosterJoin.nicknameTitle": "Choose a nickname",
  "rosterJoin.nicknameText": "In the {name} ranking, classmates see your nickname, not your real name.",
  "rosterJoin.save": "OK",
  // Class invites (Schools Phase 2) (English reviewed by Andre, 2026-12-04)
  "classInvite.label": "Class invite",
  "classInvite.title": "Join {teacher}'s class \"{name}\"?",
  "classInvite.titleNoTeacher": "Join the class \"{name}\"?",
  "classInvite.note": "If you join, this class's teachers can see your stats. Other teachers at this school can see your name, your class and the day you last studied.", // DRAFT
  "classInvite.join": "Join",
  "classInvite.decline": "Don't join",
  "classInvite.declineConfirm": "If you don't join, this invite won't appear again unless your teacher invites you again.",
  "classInvite.back": "Back",
  "classInvite.close": "Close",
  "teacher.nicknameLabel": "Nickname",
  "teacher.nicknameHint": "Leave it empty to ask the student to choose again",
  "errors.nicknameTaken": "That nickname is already taken. Please choose another one",
  "errors.badNickname": "A nickname must be 1 to 12 characters",

  // Teacher tab: one student's page. DRAFT
  "studentPage.open": "Open {name}'s page",
  "studentPage.number": "No. {n}",
  "studentPage.lastStudied": "Last studied: {when}",
  "studentPage.lastSignIn": "Last signed in: {when}",
  "studentPage.neverActive": "Hasn't studied yet",
  "studentPage.dateTime": "{date} {time}",
  "studentPage.tickets": "Gacha tickets",
  "studentPage.ticketCount": plural("{n} ticket", "{n} tickets"),
  "studentPage.packsTitle": "Packs added",
  "studentPage.noPacks": "No packs added yet",
  "studentPage.awardsTitle": "Tickets received",
  "studentPage.noAwards": "None yet",
  "studentPage.statsTitle": "Study record",
  "studentPage.noStudy": "No study record yet",

  // Teacher tab: giving tickets. DRAFT
  "award.give": "Give tickets",
  "award.giveCount": "Give tickets ({n})",
  "award.selectAll": "Select all",
  "award.clearSelection": "Clear",
  "award.select": "Select {name}",
  "award.to": "To: {names}",
  "award.nameSeparator": ", ", // between two names in award.to
  "award.toMany": plural("To: {n} student", "To: {n} students"),
  "award.amount": "Tickets",
  "award.less": "One less",
  "award.more": "One more",
  "award.message": "Message (optional)",
  "award.messagePlaceholder": "e.g. Great job!",
  "award.messageCount": "{n}/60",
  "award.next": "Next",
  "award.confirm": "Give tickets? Students: {students} · Each: {amount} · Total: {total}",
  "award.back": "Back",
  "award.send": "Give",
  "award.sending": "Giving…",
  "award.done": "Tickets given!",
  "award.ok": "OK",
  "award.historyTitle": "Recent tickets",
  "award.historyEmpty": "No tickets given yet",
  "award.amountBadge": "×{n}",
  "award.studentCount": plural("{n} student", "{n} students"),
  "award.andMore": "+{n} more",

  // Pop-up for the student when a teacher gave tickets. DRAFT
  "awardPopup.label": "Tickets from your teacher",
  "awardPopup.title": plural("{name} gave you {n} ticket!", "{name} gave you {n} tickets!"),
  "awardPopup.titleMany": plural("Your teachers gave you {n} ticket!", "Your teachers gave you {n} tickets!"),
  "awardPopup.message": "{name}: {text}",
  "awardPopup.toGacha": "Go to the gacha",
  "awardPopup.close": "Close",

  // Teacher tab, Phase 3: class overview, class trouble words, honesty hint. DRAFT (Andre to check)
  "classView.label": "View",
  "classView.overview": "Overview",
  "classView.roster": "Roster",
  "overview.title": "Study overview",
  "overview.periodLabel": "Period",
  "overview.period": "{n} days",
  "overview.col.number": "No.",
  "overview.col.name": "Name",
  "overview.col.lastStudied": "Last studied",
  "overview.col.reviews": "Reviews",
  "overview.col.studyDays": "Days",
  "overview.col.streak": "Streak",
  "overview.col.rank": "Rank",
  "overview.col.cards": "Cards",
  "overview.col.tickets": "Tickets",
  "overview.col.flag": "Answer hint",
  "overview.today": "Today",
  "overview.yesterday": "Yesterday",
  "overview.daysAgo": plural("{n} day ago", "{n} days ago"),
  "overview.never": "—",
  "overview.unstudied": "No study",
  "overview.flag": "Might be worth a check",
  "overview.note": "Reviews and Days cover the last {n} days; the other columns are current totals. A flag means the student's answers might be worth a check (tap a name for details).",
  "classTrouble.title": "Most missed words ({n} days)",
  "classTrouble.empty": "No missed words in this period",
  "classTrouble.note": "Words whose first answer was \"Still learning\" or \"I don't know.\" Only words still in the student's My Deck and not yet Mastered count.",
  "classTrouble.students": plural("{n} student", "{n} students"),
  "classTrouble.misses": plural("{n} miss", "{n} misses"),
  "classTrouble.missCount": "×{n}",
  "classTrouble.copy": "Copy",
  "honesty.title": "How they answer ({n} days)",
  "honesty.gapLabel": "Tap vs. spelling (Japanese → English cards)",
  "honesty.gapLine": "\"I knew it\" by tapping {tap}% / Spelled correctly {typed}%",
  "honesty.gapPoints": "Gap: {n} points",
  "honesty.gapCounts": "Tap: {tap} · Spelling: {typed}",
  "honesty.gapNotEnough": "Not enough data (tap: {tap} of {minTap}, spelling: {typed} of {minTyped})",
  "honesty.speedLabel": "Flip speed (Japanese → English cards)",
  "honesty.speedLine": "\"I knew it\" on cards flipped in under {sec} s: {n}%",
  "honesty.speedCounts": "{fast} of {timed}",
  "honesty.speedNotEnough": "Not enough data ({timed} timed \"I knew it\" answers; {min} needed)",
  "honesty.speedSince": "Speed is recorded from the day this feature was added.",
  "honesty.flag": "Might be worth a check",
  "honesty.noFlag": "Nothing stands out",
  "honesty.note": "This is a hint, not proof. Spelling a word is harder than knowing it, so a small gap is normal. If something worries you, talk with the student.",

  // Card reports. The reason names are Andre's; the rest is a DRAFT.
  "report.flag": "Report a problem with this card",
  "report.title": "Report a problem",
  "report.reasonLabel": "What is wrong?",
  "report.reason.spelling": "Spelling mistake",
  "report.reason.meaning": "Wrong meaning",
  "report.reason.example": "Problem with the example sentence",
  "report.reason.accept_answer": "My answer should be accepted",
  "report.reason.handwriting": "Handwriting not recognized correctly",
  "report.reason.audio": "Audio problem",
  "report.reason.pos": "Wrong part of speech",
  "report.reason.display": "Display problem",
  "report.reason.other": "Other",
  "report.yourAnswer": "Your answer",
  "report.whatAnswer": "What was your answer?",
  "report.noteLabel": "More details (optional)",
  "report.count": "{n}/{max}",
  "report.attachShot": "Attach screenshot",
  "report.shotAlt": "Screenshot",
  "report.choosePhoto": "Choose photo",
  "report.photoFailed": "This photo can't be used",
  "report.send": "Send",
  "report.sending": "Sending…",
  "report.sent": "Thanks! Report sent",
  "report.alreadyReported": "You already reported this. Thank you!",

  // Error messages
  "errors.saveFailed": "Couldn't save",
  "errors.trainingRewardNotComplete": "Not all 26 letters are saved yet. Wait a moment and try again.", // DRAFT
  "errors.trainingRewardFailed": "Couldn't get the gacha ticket. Please try again.", // DRAFT
  "errors.reportLimit": "You can't send more reports today. Please try again tomorrow!", // DRAFT
  "errors.reportFailed": "The report couldn't be sent. Please try again.", // DRAFT
  "errors.reportOpenFailed": "The report screen couldn't open. Please try again.", // DRAFT
  "errors.cardNotFound": "Couldn't find this card",
  "errors.wordNotFound": "Couldn't find this word", // DRAFT
  "errors.notSignedIn": "Please sign in",
  "errors.noTickets": "You have no gacha tickets",
  "errors.collectionComplete": "You have them all! Watch for new Polyavatars.",
  "errors.notOwned": "You don't have this Polyavatar yet",
  "errors.themeLocked": "You can't use this theme yet",
  "errors.gachaFailed": "Couldn't load the gacha ({detail})",
  "errors.notTeacher": "Only teacher accounts can do this.",
  "errors.notClassTeacher": "You're not a teacher of this class.",
  "errors.badJoinCode": "We can't find that code. Please check it.",
  "errors.classArchived": "You can't join this class anymore.",
  "errors.alreadyMember": "You're already in this class.",
  "errors.joinCodeLocked": "Too many wrong codes. Please wait a little. You can try again at {time}.",
  "errors.notMember": "This student isn't in the class.",
  "errors.badClassName": "Enter a class name (up to 40 characters).",
  "errors.badSchoolYear": "Enter the school year as 4 digits (e.g. 2026).",
  "errors.badRealName": "Enter a name (up to 40 characters).",
  "errors.badStudentNumber": "Enter a student number from 1 to 99.",
  "errors.queryTooShort": "Type at least 2 characters.",
  "errors.userNotFound": "No account found.",
  "errors.targetNotTeacher": "This person doesn't have a teacher account.",
  "errors.lastTeacher": "You can't remove the last teacher. Add another teacher first.",
  "errors.teacherNotInClass": "This teacher is no longer in this class.",
  "errors.alreadyTeacher": "Already a teacher of this class.",
  "errors.badAmount": "Choose 1 to 10 tickets.",
  "errors.messageTooLong": "The message can be up to 60 characters.",
  "errors.noStudents": "Choose at least one student.",
  "errors.classFailed": "Something went wrong ({detail})",

  // Parts of speech
  "pos.title": "What are parts of speech?",
  "pos.subtitle": "Word groups",
  "pos.chipAria": "Part of speech: {label}. Tap to learn more",
  "pos.label.noun": "noun",
  "pos.label.verb": "verb",
  "pos.label.adjective": "adjective",
  "pos.label.adverb": "adverb",
  "pos.label.preposition": "preposition",
  "pos.label.pronoun": "pronoun",
  "pos.label.conjunction": "conjunction",
  "pos.label.auxiliary": "auxiliary verb",
  "pos.label.article": "article",
  "pos.label.interjection": "interjection",
  "pos.label.number": "number",
  "pos.label.phrase": "phrase",
  "pos.other.noun": "名詞",
  "pos.other.verb": "動詞",
  "pos.other.adjective": "形容詞",
  "pos.other.adverb": "副詞",
  "pos.other.preposition": "前置詞",
  "pos.other.pronoun": "代名詞",
  "pos.other.conjunction": "接続詞",
  "pos.other.auxiliary": "助動詞",
  "pos.other.article": "冠詞",
  "pos.other.interjection": "間投詞",
  "pos.other.number": "数詞",
  "pos.other.phrase": "表現",
  "pos.desc.noun": "A word for a person, place, or thing.",
  "pos.desc.verb": "A word for an action or a state.",
  "pos.desc.adjective": "A word that tells what a person or thing is like.",
  "pos.desc.adverb": "A word that tells how, when, or how much.",
  "pos.desc.preposition": "A word before a noun that shows place or time.",
  "pos.desc.pronoun": "A word used in place of a noun.",
  "pos.desc.conjunction": "A word that joins words or sentences.",
  "pos.desc.auxiliary": "A word before a verb that adds meaning.",
  "pos.desc.article": "A, an, or the before a noun.",
  "pos.desc.interjection": "A word that shows a feeling.",
  "pos.desc.number": "A word for a number or an order.",
  "pos.desc.phrase": "Two or more words that work together.",

  // Teacher area, Phase 4: assigned packs and CSV files. All DRAFT (Andre to check).
  "classView.assignments": "Assignments",
  "tabs.classDot": "New assignment",
  "errors.alreadyAssigned": "This pack is already an assignment in this class",
  "errors.assignmentNotFound": "This assignment was not found (it may have been deleted)",
  "errors.deckNotFound": "This pack was not found",
  "errors.noteTooLong": "The note can be up to 60 characters",
  "errors.badDueDate": "The due date is not valid",
  // Pre-filled roster errors. DRAFT (Andre to check)
  "errors.tooManyRosterRows": "You can add up to 200 rows at a time",
  "errors.noRosterRows": "There are no rows to add",
  "errors.badRosterRows": "The pasted text couldn't be read",
  "errors.badEmail": "This email address doesn't look right",
  "errors.rosterEntryNotFound": "This row is gone (the student may have signed in)",
  "errors.rosterEmailTaken": "This email address is already on the roster",
  // Schools (supabase/polyvo-schools-phase1.sql): all DRAFT
  "errors.googleOnly": "To register as a teacher, sign in with a Google account.", // DRAFT
  "errors.alreadyInSchool": "You're already in a school, or a request is waiting.", // DRAFT
  "errors.schoolNotFound": "School not found.", // DRAFT
  "errors.schoolExists": "A school with this name already exists in this prefecture. Search for it and request to join.", // DRAFT
  "errors.badSchoolName": "Enter a school name of 2 to 60 characters.", // DRAFT
  "errors.badSchoolKana": "Write the reading in hiragana or katakana (up to 60 characters).", // DRAFT
  "errors.badPrefecture": "Choose a prefecture.", // DRAFT
  "errors.badSchoolType": "Choose a type of school.", // DRAFT
  "errors.badDisplayName": "Enter a display name of 1 to 20 characters.", // DRAFT
  "errors.noRequest": "There is no request to cancel.", // DRAFT
  "errors.requestNotFound": "This request is no longer there.", // DRAFT
  "errors.notSchoolAdmin": "Only a school admin can do this.", // DRAFT
  "errors.teacherNotInSchool": "This teacher is no longer in this school.", // DRAFT
  "errors.lastAdmin": "You can't remove the last admin. Make another teacher an admin first.", // DRAFT
  "errors.notPlatformAdmin": "Only a Polyvo admin can do this.", // DRAFT
  "errors.schoolNotPending": "This school has already been approved or declined.", // DRAFT
  "errors.badDomain": "This domain doesn't look right (for example: school.ed.jp).", // DRAFT
  "errors.freeMailDomain": "Free email and phone company domains (like Gmail) can't be a school domain.", // DRAFT
  "errors.domainTaken": "Another school already uses this domain.", // DRAFT
  "errors.schoolNotVerified": "This school has no verified domain, so this setting can't be turned on.",
  "errors.studentNotInSchool": "You can only add students who are already in a class at this school. New students can join with the join code.",
  "errors.outsideSchoolDomain": "This isn't an email address on the school's domain.", // DRAFT
  "errors.inviteNotFound": "This invite is no longer available.",
  "errors.inviteExpired": "This invite has expired. Ask your teacher to invite you again.",
  "errors.inviteLimit": "Your school has reached today's limit of 100 invites. You can invite more students tomorrow.",
  // ライブクイズ / Live Quiz errors (approved by Andre, 2026-11-30)
  "errors.notInClass": "You're not in this class. Ask your teacher for the join code.",
  "errors.liveQuizNotFound": "There's no Live Quiz with this code. Check the code again.",
  "errors.liveQuizFinished": "This Live Quiz is already over.",
  "errors.liveRemoved": "You can't join this Live Quiz.",
  "errors.liveNeedsNickname": "Choose your class nickname first.",
  "errors.liveNotPlaying": "You can't answer right now.",
  "errors.liveNotInQuiz": "You haven't joined this Live Quiz.",
  "errors.liveAlreadyStarted": "This Live Quiz has already started.",
  "errors.liveNoPlayers": "Nobody has joined yet.",
  "errors.livePlayerNotFound": "This student isn't in the Live Quiz anymore.",
  "errors.liveBadPacks": "Choose 1 to 5 packs.",
  "errors.liveNotEnoughWords": "Not enough words. You need at least 8.",
  "errors.liveFailed": "Something went wrong. Please try again.",
  "assignment.overdue": "Past due",
  "assignment.dueToday": "Due today",
  "assignment.dueIn": plural("{n} day left", "{n} days left"),
  "assignment.dueOn": "Due {date}",
  "assignment.noDue": "No due date",
  "assignment.status.notAdded": "Not added",
  "assignment.status.learning": "Learning",
  "assignment.status.done": "Done",
  "assignment.percent": "{n}%",
  "assign.title": "Assignments",
  "assign.new": "+ Assign a pack",
  "assign.empty": "No assignments yet. Choose a Word Pack with \"+ Assign a pack.\"",
  "assign.archivedNote": "You can't add assignments to an archived class.",
  "assign.summary": "Done {done}/{total} · Added {started}",
  "assign.open": "See progress on \"{name}\"",
  "assign.by": "Assigned by {name}",
  "assign.pickTitle": "Choose a pack to assign",
  "assign.pickNote": "Tap a pack to set the due date and note. It is not added to your own My Deck.",
  "assign.assignedBadge": "Assigned",
  "assign.backToPick": "Choose another pack",
  "assign.formTitle": "Assign this pack",
  "assign.dueLabel": "Due date (optional)",
  "assign.clearDue": "No due date",
  "assign.noteLabel": "Note (optional)",
  "assign.notePlaceholder": "e.g. These words are on Friday's quiz",
  "assign.noteCount": "{n}/60",
  "assign.studentsNote": "Students see it in their Class tab.",
  "assign.submit": "Assign",
  "assign.delete": "Delete",
  "assign.deleteConfirm": "Delete this assignment? The pack stays in each student's My Deck.",
  "assign.tableTitle": "Progress by student",
  "assign.col.number": "No.",
  "assign.col.name": "Name",
  "assign.col.status": "Status",
  "assign.col.cards": "Cards",
  "assign.legend": "Not added: not in My Deck yet · Learning: added and reviewing · Done: every card answered correctly at least once",
  "myAssign.guide": "① Add to My Deck → ② Review in My Deck → ③ Done!",
  "myAssign.viewWords": "See words",
  "common.backToClass": "Back to Class",
  "assign.progressNote": "Progress = cards at Lv1 or higher ÷ all cards in the pack (both directions). Words learned in other packs count too.",
  "assign.statusAria": "{status} {n}%",
  "myAssign.title": "Assignments",
  "myAssign.note": "\"{note}\"",
  "myAssign.review": "Review",
  "myAssign.reviewCount": plural("Review ({n} card)", "Review ({n} cards)"),
  "myAssign.progressAria": "Progress {n}%",
  "myAssign.showDone": "Show done assignments ({n})",
  "myAssign.hideDone": "Hide done assignments",
  // CSV headers and file names are always Japanese (tJa); these English entries are not used in files.
  "csv.save": "Save as CSV",
  "csv.failed": "Could not make the CSV file",
  "csv.kind.overview": "Overview",
  "csv.kind.assignment": "Assignment",
  "csv.kind.awards": "Tickets",
  "csv.overview.number": "No.",
  "csv.overview.name": "Name",
  "csv.overview.nickname": "Nickname",
  "csv.overview.lastStudied": "Last studied",
  "csv.overview.reviews": "Reviews ({n} days)",
  "csv.overview.studyDays": "Study days ({n} days)",
  "csv.overview.streak": "Streak",
  "csv.overview.rank": "Rank",
  "csv.overview.cards": "Cards",
  "csv.overview.tickets": "Tickets",
  "csv.overview.flag": "Check",
  "csv.assignment.number": "No.",
  "csv.assignment.name": "Name",
  "csv.assignment.nickname": "Nickname",
  "csv.assignment.status": "Status",
  "csv.assignment.percent": "Progress (%)",
  "csv.assignment.learned": "Cards at Lv1+",
  "csv.assignment.total": "All cards",
  "csv.assignment.added": "In My Deck",
  "csv.awards.date": "Date",
  "csv.awards.teacher": "Teacher",
  "csv.awards.amount": "Tickets",
  "csv.awards.students": "Students",
  "csv.awards.names": "Names",
  "csv.awards.message": "Message",
  "csv.yes": "yes",
  "csv.no": "no",
  "csv.nameSeparator": ", ",

  // Dictionary: the search box in the header and the word pop-up. DRAFT (Andre to check)
  "dictionary.open": "Dictionary",
  "dictionary.label": "Search the dictionary",
  "dictionary.placeholder": "Search words (English or Japanese)",
  "dictionary.locked": "You can use this after you see the answer",
  "dictionary.noResults": "No words found",
  "dictionary.loadFailed": "Couldn't load the dictionary",
  "dictionary.results": plural("{n} result", "{n} results"),
  "dictionary.sheetLabel": "Word: {english}",
  "dictionary.wordFailed": "Couldn't load more about this word",
  "dictionary.baseForm": "Base form",
  "dictionary.otherMeanings": "Other meanings",
  "dictionary.related": "Words with the same meaning",
  "dictionary.packs": "Packs with this word",
  "dictionary.packsLocked": "You can't open packs during a review",
  "dictionary.inMyDeck": "In My Deck",
  "dictionary.notInMyDeck": "Not in My Deck yet",
  "dictionary.previous": "Previous word",
  // Dictionary phase 2: adding one word to My Deck. DRAFT (Andre to check)
  "dictionary.adding": "Adding…",
  "dictionary.singleTag": "Added from the dictionary",
  "dictionary.removeWord": "Remove",
  "dictionary.removeWordConfirm": "Remove \"{english}\" from My Deck? If it isn't in one of your packs, its review progress will be deleted.",
  "dictionary.addFailed": "Couldn't add this word",
  "dictionary.removeFailed": "Couldn't remove this word",
  "myCards.singleWords": "Added words",
  "myCards.singleWordsCount": plural("{n} word from the dictionary", "{n} words from the dictionary"),
  "myCards.removeSingleWordsConfirm": plural("Remove your {n} added word from My Deck? Words that aren't in one of your packs will lose their review progress.", "Remove all {n} added words from My Deck? Words that aren't in one of your packs will lose their review progress."),
  // Dictionary phase 3: countable / uncountable nouns and verb forms. DRAFT (Andre to check)
  "countable.label.countable": "countable",
  "countable.label.uncountable": "uncountable",
  "countable.label.both": "countable & uncountable",
  "countable.label.plural": "always plural",
  "countable.chipAria": "What does \"{label}\" mean?",
  "countable.title": "Countable and uncountable nouns",
  "countable.desc.countable": "You can count it: one, two, three. Use a / an for one, and the plural for two or more.",
  "countable.desc.uncountable": "You can't count it. Don't use a / an, and there is no plural. Use some or a lot of for amounts.",
  "countable.desc.both": "Countable for some meanings and uncountable for others.",
  "countable.desc.plural": "Always used in the plural. To count it, use a pair of.",
  "countable.example.countable": "a dog → two dogs",
  "countable.example.uncountable": "water, information",
  "countable.example.both": "paper / a paper (a newspaper)",
  "countable.example.plural": "jeans → a pair of jeans",
  "dictionary.plural": "Plural",
  "dictionary.verbForms": "Verb forms",
  "verbForm.base": "Base form",
  "verbForm.past": "Past",
  "verbForm.pp": "Past participle",
  "verbForm.ing": "-ing form",
  "verbForm.third": "-s form",
  // Schools (supabase/polyvo-schools-phase1.sql): prefectures and school types. English: DRAFT
  "schools.pref.hokkaido": "Hokkaido",
  "schools.pref.aomori": "Aomori",
  "schools.pref.iwate": "Iwate",
  "schools.pref.miyagi": "Miyagi",
  "schools.pref.akita": "Akita",
  "schools.pref.yamagata": "Yamagata",
  "schools.pref.fukushima": "Fukushima",
  "schools.pref.ibaraki": "Ibaraki",
  "schools.pref.tochigi": "Tochigi",
  "schools.pref.gunma": "Gunma",
  "schools.pref.saitama": "Saitama",
  "schools.pref.chiba": "Chiba",
  "schools.pref.tokyo": "Tokyo",
  "schools.pref.kanagawa": "Kanagawa",
  "schools.pref.niigata": "Niigata",
  "schools.pref.toyama": "Toyama",
  "schools.pref.ishikawa": "Ishikawa",
  "schools.pref.fukui": "Fukui",
  "schools.pref.yamanashi": "Yamanashi",
  "schools.pref.nagano": "Nagano",
  "schools.pref.gifu": "Gifu",
  "schools.pref.shizuoka": "Shizuoka",
  "schools.pref.aichi": "Aichi",
  "schools.pref.mie": "Mie",
  "schools.pref.shiga": "Shiga",
  "schools.pref.kyoto": "Kyoto",
  "schools.pref.osaka": "Osaka",
  "schools.pref.hyogo": "Hyogo",
  "schools.pref.nara": "Nara",
  "schools.pref.wakayama": "Wakayama",
  "schools.pref.tottori": "Tottori",
  "schools.pref.shimane": "Shimane",
  "schools.pref.okayama": "Okayama",
  "schools.pref.hiroshima": "Hiroshima",
  "schools.pref.yamaguchi": "Yamaguchi",
  "schools.pref.tokushima": "Tokushima",
  "schools.pref.kagawa": "Kagawa",
  "schools.pref.ehime": "Ehime",
  "schools.pref.kochi": "Kochi",
  "schools.pref.fukuoka": "Fukuoka",
  "schools.pref.saga": "Saga",
  "schools.pref.nagasaki": "Nagasaki",
  "schools.pref.kumamoto": "Kumamoto",
  "schools.pref.oita": "Oita",
  "schools.pref.miyazaki": "Miyazaki",
  "schools.pref.kagoshima": "Kagoshima",
  "schools.pref.okinawa": "Okinawa",
  "schools.pref.overseas_other": "Overseas / other",
  "schools.type.jhs": "Junior high school", // DRAFT
  "schools.type.hs": "High school", // DRAFT
  "schools.type.jhs_hs": "Junior and senior high school", // DRAFT
  "schools.type.elementary": "Elementary school", // DRAFT
  "schools.type.other": "Other", // DRAFT
  // Schools Phase 1: account menu, 先生として登録, 学校 page, Polyvo管理 (English: DRAFT)
  "menu.registerTeacher": "Register as a teacher", // DRAFT
  "menu.pendingSchool": "Waiting for approval: {name}", // DRAFT
  "menu.cancelRequest": "Cancel", // DRAFT
  "menu.cancelRequestConfirm": "Cancel your request?", // DRAFT
  "menu.cancelRequestYes": "Cancel request", // DRAFT
  "menu.back": "Back", // DRAFT
  "menu.admin": "Polyvo admin", // DRAFT
  "signup.title": "Register as a teacher", // DRAFT
  "signup.intro": "Find your school and request to join. When you're approved, the Teacher tab appears.", // DRAFT
  "signup.schoolSearch": "School name", // DRAFT
  "signup.searchPlaceholder": "e.g. ABC Junior High School", // DRAFT
  "signup.prefecture": "Prefecture", // DRAFT
  "signup.anyPrefecture": "All prefectures", // DRAFT
  "signup.search": "Search", // DRAFT
  "signup.searching": "Searching…", // DRAFT
  "signup.results": "Schools found", // DRAFT
  "signup.noResults": "No schools found.", // DRAFT
  "signup.choose": "Choose", // DRAFT
  "signup.notFound": "Can't find your school?", // DRAFT
  "signup.registerNew": "Register a new school", // DRAFT
  "signup.schoolLine": "{prefecture} · {type}", // DRAFT
  "signup.displayName": "Display name", // DRAFT
  "signup.displayNameHint": "The name students see (e.g. Ms. Yamada). Up to 20 characters.",
  "signup.displayNamePlaceholder": "e.g. Ms. Yamada",
  "signup.request": "Request to join", // DRAFT
  "signup.sending": "Sending…", // DRAFT
  "signup.back": "Back", // DRAFT
  "signup.schoolName": "School name", // DRAFT
  "signup.schoolNameHint": "Use the official name (e.g. ABC City Junior High School).", // DRAFT
  "signup.schoolKana": "Reading in kana (optional)", // DRAFT
  "signup.schoolType": "Type of school", // DRAFT
  "signup.choosePlaceholder": "Choose one",
  "signup.next": "Next", // DRAFT
  "signup.similarTitle": "Is it one of these schools?", // DRAFT
  "signup.similarNone": "None of these: register a new school", // DRAFT
  "signup.registerSubmit": "Register the school", // DRAFT
  "signup.newSchoolNote": "A new school can be used once a Polyvo admin has checked it. You become the school's admin.", // DRAFT
  "signup.requestSent": "Request sent. When you're approved, the Teacher tab appears.", // DRAFT
  "signup.approved": "You're now a teacher at {school}!", // DRAFT
  "signup.schoolSent": "Your new school has been sent for checking. A Polyvo admin will look at it, and when it's approved, the Teacher tab appears.",
  "signup.close": "Close", // DRAFT
  "school.switchLabel": "Teacher screens", // DRAFT
  "school.tabClasses": "Classes", // DRAFT
  "school.tabSchool": "School", // DRAFT
  "school.tabSchoolRequests": "School ({n})", // DRAFT
  "school.domains": "Verified domain: {domains}", // DRAFT
  "school.noDomains": "Verified domain: none (every pasted address becomes an invite)",
  "school.autoApprove": "Approve teachers on the school's domain automatically", // DRAFT
  "school.autoApproveNote": "⚠ Don't turn this on if students have email addresses on the same domain. If you do, any student could become a teacher by tapping \"Register as a teacher\" and see the name of every student at the school.", // DRAFT
  "school.autoApproveConfirm": "Have you checked that no students have email addresses on this domain?",
  "school.autoApproveYes": "Turn on",
  "school.requests": "Join requests", // DRAFT
  "school.noRequests": "No requests waiting.", // DRAFT
  "school.requestedOn": "Requested {date}", // DRAFT
  "school.approve": "Approve", // DRAFT
  "school.decline": "Decline", // DRAFT
  "school.declineConfirm": "Decline {name}'s request?", // DRAFT
  "school.teachers": "Teachers ({n})", // DRAFT
  "school.adminBadge": "Admin", // DRAFT
  "school.me": "You", // DRAFT
  "school.classCount": "Classes: {n}", // DRAFT
  "school.makeAdmin": "Make admin", // DRAFT
  "school.removeAdmin": "Remove admin", // DRAFT
  "school.remove": "Remove from school", // DRAFT
  "school.removeConfirm": "Remove {name} from the school? They will no longer see their classes or the school's student list.", // DRAFT
  "school.adminNote": "Admins approve join requests and manage teachers.", // DRAFT
  "school.requestsNote": "Once approved, a teacher can see the name, class and last study day of every student at this school.", // DRAFT
  // School student list (Schools Phase 3). DRAFT (Andre to check): school.view*, school.students.*
  "school.viewLabel": "School page", // DRAFT
  "school.viewTeachers": "Teachers", // DRAFT
  "school.viewStudents": "Students", // DRAFT
  "school.students.title": "Students at this school ({n})", // DRAFT
  "school.students.note": "Students in a current class. Only a class's own teachers can see detailed study records.", // DRAFT
  "school.students.search": "Search by name", // DRAFT
  "school.students.classFilter": "Class", // DRAFT
  "school.students.allClasses": "All classes", // DRAFT
  "school.students.mine": "Your class", // DRAFT
  "school.students.empty": "No students in this school's classes yet.", // DRAFT
  "school.students.back": "Students at this school", // DRAFT
  "school.students.openInfo": "See {name}'s details", // DRAFT
  "school.students.teachers": "Teachers", // DRAFT
  "school.students.popupNote": "Only the teachers of this student's classes can see detailed study records.", // DRAFT
  "admin.title": "Polyvo admin", // DRAFT
  "admin.pending": "Schools waiting for approval", // DRAFT
  "admin.noPending": "No schools waiting.", // DRAFT
  "admin.all": "All schools", // DRAFT
  "admin.registeredBy": "Registered by: {name}", // DRAFT
  "admin.registeredOn": "Registered {date}", // DRAFT
  "admin.domainsLabel": "Verified domains (optional)", // DRAFT
  "admin.domainsHint": "e.g. school.ed.jp. Separate several with commas. Free email and phone domains can't be used.", // DRAFT
  "admin.badDomains": "These domains don't look right: {list}", // DRAFT
  "admin.approve": "Approve", // DRAFT
  "admin.decline": "Decline", // DRAFT
  "admin.declineConfirm": "Decline the school \"{name}\"?", // DRAFT
  "admin.status.pending": "Waiting", // DRAFT
  "admin.status.approved": "Approved", // DRAFT
  "admin.status.declined": "Declined", // DRAFT
  "admin.counts": "Teachers {teachers} · Classes {classes} · Requests {requests}", // DRAFT
  "admin.editDomains": "Edit domains", // DRAFT
  "admin.save": "Save", // DRAFT
  "admin.noAdmin": "No admin", // DRAFT
  "teacher.searchSchoolOnly": "Only students already in a class at this school can be found. New students can join with the join code.",
  // ライブクイズ / Live Quiz (Andre's wording: title, create, start, end, join, enterCode, waiting, joined,
  // goalPoints, goalClear, right, wrong, combo, winner, place, giveTicket; the rest DRAFT)
  "live.title": "Live Quiz",
  "live.create": "Create Live Quiz",
  "live.start": "Start",
  "live.end": "End Quiz",
  "live.join": "Join Live Quiz",
  "live.enterCode": "Enter the code",
  "live.waiting": "Wait for your teacher to start",
  "live.joined": plural("{n} player joined", "{n} players joined"),
  "live.goalPoints": "First to {n} points wins!",
  "live.goalClear": "First to clear every card wins!",
  "live.right": "Correct!",
  "live.wrong": "Not quite…",
  "live.combo": "Combo",
  "live.winner": "Winner!",
  "live.place": ({ n, count } = {}) => `You finished {n}${ordinalEnd(Number(count ?? n))}`,
  "live.setup.classOption": "{name} ({year})",
  "live.giveTicket": "Give the winner a ticket",
  "live.awardMessage": "Congratulations on winning the Live Quiz!",
  "live.intro": "A class race! Choose packs and show the code. Students join on their tablets or phones.",
  "live.noStudy": "Live Quiz is a game. It doesn't change card levels or study records.",
  "live.setup.class": "Class",
  "live.setup.noClasses": "You have no classes. Make a class first.",
  "live.setup.packs": "Packs ({n}/5)",
  "live.setup.packsHint": "Tap packs below to choose them (up to 5).",
  "live.setup.direction": "Questions",
  "live.direction.jp2en": "日本語 → English",
  "live.direction.en2jp": "English → 日本語",
  "live.direction.mixed": "Mixed",
  "live.setup.goal": "Goal",
  "live.goal.points": "{n} points",
  "live.goal.clear": "Clear all",
  "live.setup.wordCount": plural("{n} word", "{n} words"),
  "live.setup.counting": "Counting words…",
  "live.setup.countFailed": "Couldn't count the words.",
  "live.setup.tooFew": "You need at least 8 words (now {n}).",
  "live.setup.shortWords": "These words can't get 3 fair wrong choices: {list}. Add or change packs.",
  "live.setup.untickAria": "Remove {name}",
  "live.setup.selected": "Selected",
  "live.creating": "Creating…",
  "live.resume": "Open the running Live Quiz",
  "live.scanOrType": "Scan the QR code, or tap \"Join Live Quiz\" in the account menu and enter the code",
  "live.qrLabel": "QR code to join the Live Quiz",
  "live.codeLabel": "Code",
  "live.qrTapHint": "Tap to enlarge",
  "live.qrEnlarge": "Show the QR code full screen",
  "live.qrClose": "Close",
  "live.copyLink": "Copy the join link",
  "live.copied": "Copied",
  "live.copyFailed": "Couldn't copy",
  "live.noPlayersYet": "Waiting for players…",
  "live.removeAria": "Remove {name}",
  "live.removeConfirm": "Remove",
  "live.starting": "Starting…",
  "live.endConfirm": "End the Live Quiz? The highest score wins.",
  "live.ending": "Ending…",
  "live.finished": "Finished!",
  "live.endedTimeout": "Time ran out.",
  "live.endedTeacher": "Your teacher ended the quiz.",
  "live.noWinner": "No winner.",
  "live.newQuiz": "New Live Quiz",
  "live.polling": "Weak connection: updating every 3 seconds.",
  "live.points": plural("{n} point", "{n} points"),
  "live.progress": "{n} / {total}",
  "live.morePlayers": plural("and {n} more", "and {n} more"),
  "live.leave": "Leave",
  "live.codeHint": "The 6-character code on your teacher's screen",
  "live.next": "Next",
  "live.checking": "Checking…",
  "live.nicknameNote": "Your class nickname is shown in the Live Quiz.",
  "live.joinAs": "Join as {name}",
  "live.joinButton": "Join",
  "live.lockedAria": "Wait a moment",
  "live.score": "Score",
  "live.correctCount": "Correct: {n}",
  "live.yourAnswer": "Choose your answer",
  "live.optionsLabel": "Answer choices",
  "live.backToMyDeck": "Go to My Deck",
  "live.podiumLabel": "Podium",
  "live.raceLabel": "Race standings",
  "live.correctLabel": "Correct",
  "live.bestCombo": "Best combo",

  // Course (all DRAFT)
  "course.title": "Course", // DRAFT
  "course.chooseTitle": "Choose a course", // DRAFT
  "course.inviteTitle": "New: Courses", // DRAFT
  "course.inviteBody": "Take the level check to find the right course for you.", // DRAFT
  "course.tryIt": "Try it", // DRAFT
  "course.levelCheck": "Level check", // DRAFT
  "course.showTour": "Show the tour", // DRAFT
  "course.close": "Close", // DRAFT
  "course.packPosition": "{pack} / {total}",
  "course.toNext": "Next pack: {n}%", // DRAFT
  "course.toNextAria": "Progress to the next pack", // DRAFT
  "course.addNow": "Add the next pack now", // DRAFT
  "course.readyTitle": "Your next pack is here!", // DRAFT
  "course.add": "+ Add", // DRAFT
  "course.adding": "Adding…", // DRAFT
  "course.blocked": plural("Review first ({n} card waiting)", "Review first ({n} cards waiting)"), // DRAFT
  "course.paused": "Paused", // DRAFT
  "course.resume": "Resume", // DRAFT
  "course.complete": "Course complete! You have added every pack there is. We'll tell you when new packs arrive.", // DRAFT
  "course.readdBody": "\"{pack}\" isn't in My Deck. You can add it again.", // DRAFT
  "course.levelClear": "{level} cleared!", // DRAFT
  "course.levelNext": "Next up: {level}.", // DRAFT
  "course.skipOne": "You already have every word in {pack}, so we skipped it.", // DRAFT
  "course.skipMany": plural("You already have every word in {packs} and {n} more pack, so we skipped them.", "You already have every word in {packs} and {n} more packs, so we skipped them."), // DRAFT
  "course.listSeparator": ", ",
  "course.offerTitle": "Your next pack is ready!", // DRAFT
  "course.offerBody": "Add {pack} to My Deck?", // DRAFT
  "course.later": "Later", // DRAFT
  "course.levelSheetTitle": "Choose a level", // DRAFT
  "course.recommended": "Recommended", // DRAFT
  "course.currentLevel": "Current", // DRAFT
  "course.packCount": plural("{n} pack", "{n} packs"), // DRAFT
  "course.levelDesc.beginner": "Common words for elementary school to 1st year of JHS", // DRAFT
  "course.levelDesc.intermediate": "Words for 2nd and 3rd year of JHS", // DRAFT
  "course.levelDesc.advanced": "High school words", // DRAFT
  "course.levelDesc.expert": "Advanced high school words", // DRAFT
  "course.changeConfirm": "You'll start from pack 1 of {level}. Your cards and packs in My Deck stay. OK?", // DRAFT
  "course.startLevel": "Choose this level", // DRAFT
  "settings.course": "Course", // DRAFT
  "settings.courseNone": "You haven't chosen a course yet.", // DRAFT
  "settings.courseChangeLevel": "Change level", // DRAFT
  "settings.courseChooseLevel": "Choose a level", // DRAFT
  "settings.coursePause": "Pause", // DRAFT
  "settings.courseRetest": "Take the level check again", // DRAFT
  "settings.courseNote": "Changing the level or pausing never removes cards or packs from My Deck.", // DRAFT

  // Account deletion (Settings → Account, DeleteAccountSheet). Reviewed by Andre (2026-12-05).
  "settings.account": "Account",
  "account.delete": "Delete account",
  "account.teacherNote": "To delete a teacher account, email polyvocards@gmail.com.",
  "deleteAccount.title": "Delete account",
  "deleteAccount.lossIntro": "If you delete your account, you will lose all of this:",
  "deleteAccount.lossCards": plural("Your {n} card in My Deck and its level", "Your {n} cards in My Deck and their levels"),
  "deleteAccount.lossCardsNoCount": "Your cards in My Deck and their levels",
  "deleteAccount.lossRank": "Rank {n} and your EXP",
  "deleteAccount.lossRankNoCount": "Your Rank and EXP",
  "deleteAccount.lossAvatars": plural("Your {n} Polyavatar and your gacha tickets", "Your {n} Polyavatars and your gacha tickets"),
  "deleteAccount.lossAvatarsNoCount": "Your Polyavatars and your gacha tickets",
  "deleteAccount.lossStudy": "Your study records",
  "deleteAccount.lossClasses": "The classes you've joined",
  "deleteAccount.cantUndo": "Once you delete your account, you can't get it back.",
  "deleteAccount.classNote": "Talk to your teacher before you delete your account.",
  "deleteAccount.understand": "I understand this can't be undone",
  "deleteAccount.button": "Delete my account",
  "deleteAccount.confirm": "Are you sure?",
  "deleteAccount.yes": "Delete",
  "deleteAccount.deleting": "Deleting…",
  "deleteAccount.done": "Your account has been deleted. Thank you for using Polyvo.",
  "deleteAccount.ok": "OK",
  "deleteAccount.failed": "Couldn't delete your account. Please try again.",
  "errors.courseFailed": "Something went wrong with the course. Please try again.", // DRAFT
  "errors.courseNotStarted": "You haven't started a course yet.", // DRAFT
  "errors.coursePaused": "Your course is paused.", // DRAFT
  "errors.courseNotNextPack": "This pack can't be added right now. Please reload.", // DRAFT
  "errors.courseBacklog": "You have a lot of cards waiting. Review them first.", // DRAFT

  // First-run flow and the level check (all DRAFT)
  "onboarding.welcomeTitle": "Welcome to Polyvo!", // DRAFT
  "onboarding.welcomeBody": "Polyvo helps you learn English words with cards. First, let's find the right course for you.", // DRAFT
  "onboarding.begin": "Start", // DRAFT
  "onboarding.endTitle": "Let's do your first review!", // DRAFT
  "onboarding.review": "Review", // DRAFT
  "onboarding.later": "Later", // DRAFT
  "placement.title": "Level check", // DRAFT
  "placement.intro": "Choose the meaning of each English word. If you don't know, tap \"I don't know.\" This is not a test and doesn't affect your grades. (About 2 minutes)",
  "placement.start": "Start", // DRAFT
  "placement.pickSelf": "Choose a level myself", // DRAFT
  "placement.question": "What does this word mean?", // DRAFT
  "placement.dontKnow": "I don't know", // DRAFT
  "placement.progress": "{level}  {n} / {total}",
  "placement.optionsLabel": "Answer choices", // DRAFT
  "placement.loading": "Getting the questions ready…", // DRAFT
  "placement.loadFailed": "The questions couldn't be loaded.", // DRAFT
  "placement.retry": "Try again", // DRAFT
  "placement.resultTitle": "Your recommended course", // DRAFT
  "placement.startCourse": "Start this course", // DRAFT
  "placement.otherLevel": "Choose another level", // DRAFT
  "placement.later": "Later", // DRAFT
  "pack.continue": "Next", // DRAFT
  "about.course.heading": "Course", // DRAFT
  "about.course.p1": "Choose a course, and a new pack arrives each time you've learned enough. You can change the level or pause it in Settings.", // DRAFT

  // Tour (all DRAFT)
  "tour.review": "Start your review here! A little every day is the best way to learn.", // DRAFT
  "tour.course": "This is your course. As you learn the cards, new packs arrive.", // DRAFT
  "tour.cardSets": "Textbook words and theme packs are here. You can add any pack you like.", // DRAFT
  "tour.player": "Reviewing earns EXP, and your Rank goes up.",
  "tour.training": "Practice words with games.", // DRAFT
  "tour.class": "Your class's assignments and ranking are here.",
  "tour.about": "If you're not sure about something, look here.", // DRAFT
  "tour.gachaHint": "You got a gacha ticket! Spin the gacha here to get a Polyavatar.", // DRAFT
  "tour.next": "Next", // DRAFT
  "tour.skip": "Skip", // DRAFT
  "tour.finish": "Let's go!", // DRAFT
  "tour.ok": "OK", // DRAFT
  "tour.label": "Tour", // DRAFT
  "tour.stepOf": "Step {n} of {total}", // DRAFT
  "menu.replayTour": "Show the tour again", // DRAFT

  // Sign-in box (LoginScreen.jsx, on the landing page)
  "login.title": "Sign in to get started", // DRAFT
  "login.google": "Sign in with Google", // Google's own label for its button
  "login.note": "Sign in with your school account or a personal one.", // DRAFT
  "login.terms": "By signing in, you agree to the {terms} and the {privacy}.",
  "login.termsLink": "Terms of Use",
  "login.privacyLink": "Privacy Policy",
  "login.testLogin": "Test login", // DRAFT
  "login.username": "Username", // DRAFT
  "login.password": "Password", // DRAFT
  "login.submit": "Sign in", // DRAFT
  "login.submitting": "Signing in…", // DRAFT
  "login.failed": "Incorrect username or password.", // DRAFT
  "login.sessionExpired": "You've been signed out. Please sign in again.", // DRAFT
  "login.oauth.expired.title": "Your sign-in timed out", // DRAFT
  "login.oauth.expired.body": "This happens if the sign-in page stays open too long or you go back a page. Tap \"Sign in with Google\" below to try again.", // DRAFT
  "login.oauth.cancelled.title": "Sign-in was canceled", // DRAFT
  "login.oauth.cancelled.body": "To try again, tap \"Sign in with Google\" below.", // DRAFT
  "login.oauth.other.title": "We couldn't sign you in", // DRAFT
  "login.oauth.other.body": "Tap \"Sign in with Google\" to try again. If it still doesn't work, tell your teacher.", // DRAFT

  // Landing page (src/components/landing/)
  "landing.liveLogin": "Sign in to join the Live Quiz.", // DRAFT
  // /delete-account (DeleteAccountPage). Reviewed by Andre (2026-12-05).
  "deletePage.title": "Delete your Polyvo account",
  "deletePage.howTitle": "How to delete your account",
  "deletePage.how": "Sign in to Polyvo, tap the icon at the top right, then go to \"Settings\" → \"Delete account.\"",
  "deletePage.start": "Sign in to delete",
  "deletePage.whatTitle": "What gets deleted and what stays",
  "deletePage.what1": "Your account and all its data (study records, My Deck cards, Polyavatars, gacha tickets, settings and more) are deleted right away. This can't be undone.",
  "deletePage.what2": "Class roster details entered by your teacher (name, student number and email address) are school records and stay until your teacher removes them.",
  "deletePage.contactTitle": "Can't sign in, or have a teacher account?",
  "deletePage.contact": "Email {email} and include the email address you use with Polyvo. Once we've confirmed it's you, we'll delete the account within 30 days.",
  "landing.loadFailed": "Something went wrong while loading the page.", // DRAFT
  "landing.reload": "Reload", // DRAFT
  "landing.nav.label": "On this page", // DRAFT
  "landing.nav.features": "Features", // DRAFT
  "landing.nav.how": "How it works", // DRAFT
  "landing.nav.teachers": "For teachers", // DRAFT
  "landing.beta": "Beta", // DRAFT
  "landing.hero.line1": "Learn English words", // DRAFT
  "landing.hero.line2": "{em}, every day.", // DRAFT
  "landing.hero.em": "the fun way", // DRAFT
  "landing.hero.body": "Polyvo is a flashcard app for learning English words. Open word packs to build your own deck, review a little every day to rank up, and collect Polyavatars along the way!", // DRAFT
  "landing.mock.label": "An example Polyvo screen", // DRAFT
  "landing.mock.reviewBar": "My Deck · Review", // DRAFT
  "landing.mock.direction": "English → 日本語",
  "landing.mock.answer": "覚えている、思い出す", // card content: Japanese in both languages
  "landing.mock.notYet": "Still learning", // DRAFT
  "landing.mock.gotIt": "I knew it", // DRAFT
  "landing.mock.rank": "Rank {n}", // DRAFT
  "landing.features.label": "FEATURES",
  "landing.features.title": "What you can do with Polyvo", // DRAFT
  "landing.f1.title": "Level up with daily reviews", // DRAFT
  "landing.f1.body": "Tap \"I knew it\" and the card levels up, so you'll see it less often. Tap \"Still learning\" and it comes back sooner. Each card returns just before you'd forget it, so the words really stick.", // DRAFT
  "landing.f2.title": "Open packs and grow your deck", // DRAFT
  "landing.f2.body": "Choose Textbook Packs that follow your textbook unit by unit, or Select Packs for core vocabulary and test prep. Words you already have are never added twice.", // DRAFT
  "landing.f2.new": "NEW",
  "landing.f2.owned": "Owned", // DRAFT
  "landing.f3.title": "A course made for your level", // DRAFT
  "landing.f3.body": "A quick level check finds the right place to start. When you've learned enough words, your next pack is ready.", // DRAFT
  "landing.f3.course": "Your course", // DRAFT
  "landing.f3.checked": "Level check done", // DRAFT
  "landing.f3.toNext": "{n}% to the next pack", // DRAFT
  "landing.f4.title": "Three ways to answer", // DRAFT
  "landing.f4.body": "Tap, type, or write your answer by hand. Spell a word correctly for bonus EXP, and tap the speaker to hear how it's said.", // DRAFT
  "landing.f4.prompt": "りんご", // card content: Japanese in both languages
  "landing.f4.hint": "Your \"l\" looks like a \"1\".", // DRAFT
  "landing.f5.title": "Collect Polyavatars with gacha tickets", // DRAFT
  "landing.f5.body": "You earn gacha tickets by reviewing, not by getting answers right, so it always pays to be honest. Look out for limited-time seasonal Polyavatars, too.", // DRAFT
  "landing.f5.tickets": "Gacha ticket ×{n}", // DRAFT
  "landing.f6.title": "Train & Play", // DRAFT
  "landing.f6.body": "Practice your words with 8 games, including Match Rush, Listening Pick and Word Rain. You can practice writing the alphabet, too.", // DRAFT
  "landing.f6.game": "Match Rush",
  "landing.f6.run": "走る", // card content: Japanese in both languages
  "landing.f6.cat": "ねこ", // card content
  "landing.f6.river": "川", // card content
  "landing.extras.label": "And more", // DRAFT
  "landing.extras.1": "Study calendar and stats", // DRAFT
  "landing.extras.2": "Built-in English–Japanese dictionary", // DRAFT
  "landing.extras.3": "Pronunciation audio", // DRAFT
  "landing.extras.4": "New themes to unlock as you rank up", // DRAFT
  "landing.extras.5": "Weekly class ranking",
  "landing.extras.6": "Works on iPads, computers and phones", // DRAFT
  "landing.how.label": "HOW IT WORKS",
  "landing.how.title": "Get started in 3 steps", // DRAFT
  "landing.how.1.title": "Sign in", // DRAFT
  "landing.how.1.body": "Use your school account or a personal one. Pick a nickname, and you're all set.", // DRAFT
  "landing.how.2.title": "Choose your packs", // DRAFT
  "landing.how.2.body": "Open a pack from your course or any pack you like, then tap \"+ Add to My Deck.\"", // DRAFT
  "landing.how.3.title": "Review a little every day", // DRAFT
  "landing.how.3.body": "Just 10 to 30 cards at a time. Keep it up to earn EXP and climb the ranks.", // DRAFT
  "landing.how.science": "Polyvo is built on spaced repetition and retrieval practice, two research-backed ways to remember more.", // DRAFT
  "landing.teachers.label": "FOR TEACHERS",
  "landing.teachers.title": "Polyvo in the classroom", // DRAFT
  "landing.teachers.body": "Teacher accounts come with a Teacher tab, so you can set up classes and keep track of your students' progress.", // DRAFT
  "landing.teachers.1": "Classes and rosters: paste in your class list, and students are added automatically", // DRAFT
  "landing.teachers.2": "Assignments: choose a pack and set a due date", // DRAFT
  "landing.teachers.3": "Class overview: see who's studying and which words your class finds hardest", // DRAFT
  "landing.teachers.4": "Reward hard work with gacha tickets", // DRAFT
  "landing.teachers.5": "Live Quiz: an in-class quiz students join by scanning a QR code", // DRAFT
  "landing.teachers.guide": "Full teacher guide (coming soon)", // DRAFT
  "landing.teachers.mockTitle": "2026 JHS 1-A · Overview", // DRAFT
  "landing.teachers.days7": "Last 7 days", // DRAFT
  "landing.teachers.days30": "Last 30 days", // DRAFT
  "landing.teachers.colNumber": "No.", // DRAFT
  "landing.teachers.colName": "Name", // DRAFT
  "landing.teachers.colReviews": "Reviews", // DRAFT
  "landing.teachers.colRank": "Rank", // DRAFT
  "landing.teachers.colLast": "Last studied", // DRAFT
  "landing.teachers.student": "Student {x}", // DRAFT
  "landing.teachers.today": "Today", // DRAFT
  "landing.teachers.daysAgo": plural("{n} day ago", "{n} days ago"), // DRAFT
  "landing.teachers.notStudied": "No study",
  "landing.teachers.trouble": "Your class's hardest words: borrow · through · weather", // DRAFT
  "landing.beta.title": "Polyvo is in beta",
  "landing.beta.body": "We're improving Polyvo all the time. Tell us what you think, or let us know if something isn't working: tap \"Contact\" at the bottom of this page.",
  "landing.beta.bodyNoContact": "We're improving Polyvo all the time, and we'd love to hear what you think!",
  "landing.beta.start": "Get started",
  "landing.footer.privacy": "Privacy Policy",
  "landing.footer.terms": "Terms of Use",
  "landing.footer.contact": "Contact",
  "landing.footer.deleteAccount": "Delete account",
  "landing.footer.copyright": "© 2026 Polyvo",
  // /privacy and /terms (LegalPage.jsx; the text itself is in src/content/legal.js)
  "legal.privacyTitle": "Privacy Policy",
  "legal.termsTitle": "Terms of Use",
  "legal.tocLabel": "Contents",
  "legal.linksLabel": "Privacy Policy and Terms of Use",
};
