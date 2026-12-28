import { useState, useEffect, useCallback, useRef, useMemo, lazy, Suspense } from 'react';
import { supabase } from './lib/supabaseClient';
import * as api from './lib/api';
import { buildCards, buildReviewCards } from './lib/drill';
import { loadSchoolLevel, saveSchoolLevel, pathTitle } from './lib/library';
import { loadPackSort, savePackSort } from './lib/packSort';
import { packWords, packSummary } from './lib/packOpening';
import { levelCounts, playerRank } from './lib/points';
import { MASTERED, SINGLE_WORDS_DECK, dueByDeck, sessionCardKeys, moreDueCount, nextSetRows } from './lib/srs';
import { HANDWRITING_ENABLED } from './handwriting/config';
import { nextReviewSummary, jstDateKey } from './lib/schedule';
import { dashboardStreak, newRecords } from './lib/studyStats';
import { takeRecordToasts, recordToastKey } from './lib/recordToast';
import Toast, { TOAST_MS } from './components/Toast';
import { singleFlight } from './lib/gacha';
import { openScreen, leaveScreen, reviewKept } from './lib/screens';
import { navigate, tabDirection, cardSetsMove, trainingMove } from './lib/transitions';
import { testLoginEmail, LOGIN_FAILED, SESSION_EXPIRED, authErrorText, oauthNotice, oauthErrorFromUrl, cleanOAuthErrorUrl } from './lib/login';
import { authScreen, AUTH_WAIT_MS, legalPageFor, wantsSettings } from './lib/landing';
import { armBackGuard } from './lib/backGuard';
import { createSessionLostHandler, onSessionLost, isUnexpectedSignOut } from './lib/sessionWatch';
import { applyReduceMotion, applyLang, loadThemeCache, saveThemeCache, clearThemeCache, devThemeOverride, loadSfx } from './lib/settings';
import { setSfxSetting, sfxNewBest } from './lib/sfx';
import {
  SETTING_DEFAULTS, mergeSettings, settingsPayload, sameSettings, loadDeviceSettings, saveDeviceSettings, clearDeviceSettings,
} from './lib/accountSettings';
import { themeList, newThemes, featuredUnlock, markSeen } from './lib/themeUnlocks';
import { rankUpView, themesSeenAt } from './lib/rankUp';
import { themes, applyTheme, getTheme, DEFAULT_THEME } from './themes';
import { wrap, gutter, headerBand, tabBarHeight, wideLayout, colors } from './styles/theme';
import { useWide, useSideChip, useShort } from './lib/useWide';
import BackButton from './components/BackButton';
import { showTrainingTab, TRAINING_START, letterPracticeId, doneLettersFromProgress, claimRewardSteps } from './lib/training';
import { speechAvailable, unlockAudio } from './lib/speech';
import { t } from './i18n';
import Header from './components/Header';
import LandingBoundary from './components/landing/LandingBoundary';
// The signed-out screens (landing page, sign-in box) load only when needed, so signed-in students never download them.
const SignedOut = lazy(() => import('./components/landing/SignedOut'));
import Tabs from './components/Tabs';
import TrainingTab from './components/TrainingTab';
import GameWordChooser from './components/games/GameWordChooser';
import GameScreen from './components/games/GameScreen';
import GamePickerSheet from './components/games/GamePickerSheet';
import { wordCache } from './lib/games/load';
import { enoughWords } from './lib/games/words';
import { bestsByDeck } from './lib/games/scoring';
import { bestIdFor } from './lib/games/play';
import { MAX_PACKS, GAMES_ENABLED } from './lib/games/config';
import ClassTab from './components/ClassTab';
import AbcPractice from './components/AbcPractice';
import MyCardsTab from './components/MyCardsTab';
import CardSetsTab from './components/CardSetsTab';
import StudySession from './components/StudySession';
import WordList from './components/WordList';
import MasteredList from './components/MasteredList';
import ReviewPlanSheet from './components/ReviewPlanSheet';
import AboutSheet from './components/AboutSheet';
import GachaScreen from './components/GachaScreen';
import GachaReveal from './components/GachaReveal';
import PackOpening from './components/PackOpening';
import GachaCollection from './components/GachaCollection';
import SettingsScreen from './components/SettingsScreen';
import StatsScreen from './components/StatsScreen';
import ThemeUnlockSheet from './components/ThemeUnlockSheet';
import RankUpSheet from './components/RankUpSheet';
import TeacherArea from './components/TeacherArea';
import { TEACHER_START } from './lib/classes';
import { loadLastClass, saveLastClass } from './lib/classTab';
import JoinClassSheet from './components/JoinClassSheet';
import LiveJoinSheet from './components/live/LiveJoinSheet';
import LivePlay from './components/live/LivePlay';
import { peekLiveCode, clearLiveCode } from './lib/liveQuiz';
import { mayLeave } from './lib/leaveGuard';
import { isTeacherAccount, finishDeletion, isDeleteAccountPath, saveDeleteIntent, takeDeleteIntent } from './lib/accountDeletion';
import DeleteAccountSheet from './components/DeleteAccountSheet';
import TeacherSignupSheet from './components/TeacherSignupSheet';
import AdminScreen from './components/AdminScreen';
import { schoolMenuState, pendingSchoolName } from './lib/schools';
import AwardPopup from './components/AwardPopup';
import RosterJoinPopup from './components/RosterJoinPopup';
import ClassInvitePopup from './components/ClassInvitePopup';
import { pickDashboardPopup } from './lib/dashboardPopups';
import { shouldAutoAdvance, shouldOffer, courseLevels, firstRunDue, hasReviewed, gachaHintDue } from './lib/course';
import { PLACEMENT } from './lib/placement';
import CourseCard from './components/CourseCard';
import CourseOfferSheet from './components/CourseOfferSheet';
import CourseLevelSheet from './components/CourseLevelSheet';
import LevelCheck, { WelcomeSheet, FirstReviewSheet } from './components/Onboarding';
import SpotlightTour from './components/SpotlightTour';
import { tourSteps, GACHA_HINT_STEPS } from './lib/tour';
import { rosterJoinStart, rosterJoinNext } from './lib/rosterJoin';
import DictionarySearch from './components/DictionarySearch';
import WordSheet from './components/WordSheet';
import { buildDictionaryIndex, loadCachedIndex, saveCachedIndex } from './lib/dictionary';

// A theme key from the account or the device; unknown keys become the default theme.
const knownTheme = (key) => (themes[key] ? key : DEFAULT_THEME);

const TABS = [
  { id: 'myCards', label: 'tabs.myCards' },
  { id: 'cardSets', label: 'tabs.cardSets' },
  // トレーニング: only when switched on and it has an activity (src/lib/training.js)
  ...(showTrainingTab() ? [{ id: 'training', label: 'tabs.training' }] : []),
  // クラス: every signed-in user (not in a class yet = a join button)
  { id: 'class', label: 'tabs.class' },
];
// 先生: only for teacher accounts (is_teacher()). Hiding it is only convenience: the database
// checks every teacher action itself.
const TEACHER_TABS = [...TABS, { id: 'teacher', label: 'tabs.teacher' }];

// sessionStorage for this tab, or null when the browser blocks it.
function tabStorage() {
  try { return window.sessionStorage; } catch { return null; }
}

function App() {
  const [session, setSession] = useState(null);
  // Whether getSession() (or the first onAuthStateChange) has answered. Until then only the page
  // background shows, so a signed-in student never sees the landing page flash by. After AUTH_WAIT_MS
  // it is set anyway (the landing page shows); a session that comes later still opens the app.
  const [authChecked, setAuthChecked] = useState(false);
  const [authError, setAuthError] = useState(null); // { key } or { text }: authErrorText() in login.js
  // A Google sign-in that came back with an error in the address (e.g. "OAuth state not found or
  // expired"): read once when the app opens; shown on the login screen only (a student who is
  // already signed in, e.g. one who went back to Google's page and chose the account again, just
  // stays signed in and sees nothing).
  const [oauthNoticeKind, setOauthNoticeKind] = useState(() => oauthErrorFromUrl(window.location.href));

  // Screens: 'dashboard', 'wordList' (Card Sets deck, before the drill), 'study', 'mastered',
  // 'gacha', 'collection' (ポリアバター図鑑), 'settings' (設定) or 'stats' (学習の記録)
  const [view, setView] = useState("dashboard");
  // The screen settings / stats was opened from, so 戻る returns there (they can stack one level,
  // see src/lib/screens.js). Opened during a review ('study'), the StudySession stays mounted (just
  // hidden) so the review carries on where it was.
  const [settingsFrom, setSettingsFrom] = useState("dashboard");
  const [statsFrom, setStatsFrom] = useState("dashboard");
  const [activeTab, setActiveTab] = useState("myCards"); // always open on My Cards

  // Card Sets (global library)
  const [libraryData, setLibraryData] = useState([]); // textbooks, from shapeLibrary
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [collectionsData, setCollectionsData] = useState(null); // Tests & Themes tree (shapeCollections), null until loaded
  // Which Card Sets screen is open, plus the chosen school level (see src/lib/library.js).
  // Kept here so that coming back from a deck's word list or drill returns to the same deck list.
  // The level starts from the one saved on the last visit.
  const [cardSetsPath, setCardSetsPath] = useState(() => ({ screen: "hub", level: loadSchoolLevel(window.localStorage) }));
  // Training tab: which screen is open (menu / ABC grid / one letter, see src/lib/training.js) and the
  // letters completed in ABCを書こう (a ✓ on the grid): saved on the account and loaded each time
  // the tab opens, merged with the ones completed in this visit.
  const [trainingPath, setTrainingPath] = useState(TRAINING_START);
  const [trainingDone, setTrainingDone] = useState(() => new Set());
  // Claimed ABC ticket rewards (a Set of ids); null until loaded or when they can't be read (hidden).
  const [trainingRewards, setTrainingRewards] = useState(null);
  // Practice games (練習＆ゲーム): the packs ticked on 単語をえらぶ (kept while browsing other packs,
  // at most 5 in all) or Random from My Deck; the saved bests (rows of user_game_bests, null until
  // loaded); the game being played (view "game"); the game picker pop-up for one pack; loaded word
  // lists (cleared when My Deck changes). Games save nothing but a best (see src/lib/games/).
  const [gameChoice, setGameChoice] = useState({ ticked: [] });
  const [gameBests, setGameBests] = useState(null);
  const [gamePlay, setGamePlay] = useState(null);
  const [gamePicker, setGamePicker] = useState(null);
  const [gameCache] = useState(() => wordCache());
  // Teacher area (supabase/polycards-teachers.sql): is this a teacher account (read once after
  // sign-in), which 先生 screen is open, the クラスに参加 pop-up, and the classes the student is in
  // (shown in settings; null while loading, "failed" if they couldn't be read).
  const [isTeacher, setIsTeacher] = useState(false);
  const [teacherPath, setTeacherPath] = useState(TEACHER_START);
  const [joinOpen, setJoinOpen] = useState(false);
  // ライブクイズ: the join pop-up ({ code }; a /live/CODE link opens it once signed in) and the
  // quiz being played ({ quizId, state, key }, App view 'live').
  const [liveJoin, setLiveJoin] = useState(() => {
    const code = peekLiveCode(tabStorage());
    return code ? { code } : null;
  });
  const [livePlay, setLivePlay] = useState(null);
  // Schools (supabase/polyvo-schools-phase1.sql): my_school_status() for the account menu, and 先生として登録.
  const [schoolStatus, setSchoolStatus] = useState(null);
  const [signupOpen, setSignupOpen] = useState(false);
  // アカウントを削除 (Settings → アカウント): the sheet is open. publicPage: the public
  // /delete-account, /privacy or /terms page is showing (vercel.json rewrites them to the app;
  // shown signed in or out): "deleteAccount" | "privacy" | "terms" | null.
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [publicPage, setPublicPage] = useState(() => (
    isDeleteAccountPath(window.location.pathname) ? "deleteAccount" : legalPageFor(window.location.pathname)
  ));
  const [myClasses, setMyClasses] = useState(null);
  // クラス tab: the class shown, remembered per account on this device ({ userId, classId }).
  const [classChoice, setClassChoice] = useState(null);
  // Tickets from teachers the student hasn't seen yet (my_unseen_awards()): a pop-up on the dashboard.
  const [awardRows, setAwardRows] = useState([]);
  // Assigned packs (Phase 4): how many aren't in My Deck yet (a dot on the クラス tab), the pack being
  // added from the クラス tab, and a counter that makes the クラス tab reload its progress.
  const [pendingAssignments, setPendingAssignments] = useState(0);
  const [addingAssignedDeckId, setAddingAssignedDeckId] = useState(null);
  const [assignmentsVersion, setAssignmentsVersion] = useState(0);
  // Pre-filled rosters: the pop-up for classes a teacher's roster put this account in ({ userId, state },
  // state from src/lib/rosterJoin.js), the account already checked this sign-in, and a key that
  // reloads the クラス tab once the nicknames are chosen.
  const [rosterJoin, setRosterJoin] = useState(null);
  // Class invites (Schools Phase 2): { userId, list } from my_class_invites(), shown one at a time.
  const [classInvites, setClassInvites] = useState(null);
  const rosterClaimedFor = useRef(null);
  const [classTabKey, setClassTabKey] = useState(0);
  // Settings saved on the account with a copy on the device (src/lib/accountSettings.js). They start
  // from the device's copy (main.jsx already applied its language and reduce motion); after sign-in
  // the account's version wins. settingsRef always holds the newest, so quick changes stack.
  const [settings, setSettings] = useState(() => loadDeviceSettings(window.localStorage, HANDWRITING_ENABLED));
  const settingsRef = useRef(settings);
  // Account sync: which account the settings were synced with (changes are saved there only after
  // that), and whether the last save failed (then the device's version is sent at the next sync
  // instead of being replaced by the older one on the account).
  const settingsSync = useRef({ userId: null, unsaved: false });
  const { answerMode, sessionSize, reduceMotion, autoPlay, slowSpeech, lang } = settings; // 答え方, 1回の枚数, カードの動きを減らす, 自動再生, ゆっくり, 言語
  // Settings: shown at once and copied to the device. The language is switched before the re-render,
  // so every text is looked up in the new one.
  const showSettings = useCallback((next) => {
    settingsRef.current = next;
    applyLang(next.lang);
    saveDeviceSettings(window.localStorage, next);
    setSettings(next);
  }, []);

  // Log-out: back to the default settings, on the screen and on the device (see clearDeviceSettings).
  const resetSettings = useCallback(() => {
    settingsSync.current = { userId: null, unsaved: false };
    showSettings(SETTING_DEFAULTS);
    clearDeviceSettings(window.localStorage);
  }, [showSettings]);
  const [canSpeak] = useState(() => speechAvailable()); // no speech in this browser: no speaker buttons
  const speech = canSpeak ? { autoPlay, slow: slowSpeech } : null;

  // Theme: saved on the account (gacha_set_theme), cached on the device. main.jsx already applied the cache.
  const [themeKey, setThemeKey] = useState(() => knownTheme(loadThemeCache(window.localStorage)));
  const [themeRows, setThemeRows] = useState(null); // theme_unlocks rows, read once after sign-in (null while loading)
  const [themesFailed, setThemesFailed] = useState(false);
  const [themeError, setThemeError] = useState(null); // save error shown in settings
  // Unlocked themes this student has already been told about: saved on the account
  // (seen_theme_unlocks), read once after sign-in. null until loaded (or if it can't be read):
  // then no pop-up and no dot, so a failed load never shows an old pop-up again.
  const [seenSaved, setSeenSaved] = useState(null); // { userId, keys }
  // Rank-up pop-up: rank_rewards() (rank from the database, last_seen_rank, Special Polyavatars),
  // loaded whenever the dashboard is shown. data null = couldn't be read (no pop-up).
  const [rankRewards, setRankRewards] = useState(null); // { userId, data }
  const [rankSeenThemes, setRankSeenThemes] = useState(null); // { userId, keys } marked seen by a rank-up
  // The rank whose pop-up is showing (open: true) or was shown in this visit. While it is open, a
  // reload doesn't touch the data (so the pop-up stays); afterwards a load that started before
  // mark_rank_seen finished can't bring the same pop-up back.
  const rankShownRef = useRef(null); // { userId, rank, open }
  const themeSaving = useRef(false); // while a choice is being saved, an older gacha_status must not undo it

  // Study session
  const [activeSet, setActiveSet] = useState(null);
  const [sessionKey, setSessionKey] = useState(0); // bumps to start a fresh StudySession
  const [sessionLaunch, setSessionLaunch] = useState(null); // review deal-in: 'full' | 'short' | null (ReviewLaunch)
  const [loadingDeck, setLoadingDeck] = useState(false);

  // My Cards
  const [myDeckIds, setMyDeckIds] = useState([]);
  const [myDecks, setMyDecks] = useState([]);
  // 並び順 of the student's packs (My Deck and the game chooser), kept on the device.
  const [packSort, setPackSort] = useState(() => loadPackSort(window.localStorage));
  const changePackSort = (value) => { setPackSort(value); savePackSort(window.localStorage, value); };
  const [singleWordCount, setSingleWordCount] = useState(0); // words added on their own (dictionary)
  const [dueRows, setDueRows] = useState([]);
  const [nextReview, setNextReview] = useState(null); // { at, count } of the next review, from fetchNextReview
  const [now, setNow] = useState(() => Date.now()); // for the "2時間後" wording; updated every minute
  const [planRows, setPlanRows] = useState(null); // review plan pop-up rows (null while loading)
  const [planOpen, setPlanOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false); // "What is Polyvo?" pop-up: true, or "teacher" = opened at the 先生用ガイド
  const [savingDeck, setSavingDeck] = useState(false);
  const [packResult, setPackResult] = useState(null); // pack opening after Add to My Cards (packSummary)
  // The course (コース, supabase/polyvo-course.sql): course_status() for this account (null = not
  // loaded or no course feature), the note after taking a pack (skipped packs, level clear), the
  // level picker (null = closed) and the offer pop-up the student closed (its deck id).
  const [course, setCourse] = useState(null); // { userId, data }
  const [courseNote, setCourseNote] = useState(null);
  const [courseBusy, setCourseBusy] = useState(false);
  const [courseError, setCourseError] = useState("");
  const [levelSheet, setLevelSheet] = useState(null); // { confirm }
  const [offerClosedFor, setOfferClosedFor] = useState(null);
  const offerMarkedFor = useRef(null);
  // The first-run flow / the level check: { step: 'welcome' | 'check' | 'end', kind: 'first_run' |
  // 'invite' | 'other' } or null. Only 'first_run' goes through the pop-up queue; the others were
  // opened by the student (course card, Settings). onboardingClosed: finished or closed this
  // sign-in, so it doesn't come back before course_status reloads.
  const [onboarding, setOnboarding] = useState(null);
  const [onboardingClosed, setOnboardingClosed] = useState(false);
  // The spotlight tour started from the account menu or the course invite (the first-run flow runs
  // its own as a step), and the one-time gacha hint after the first review (done this sign-in).
  const [tourRun, setTourRun] = useState(false);
  const [gachaHintDone, setGachaHintDone] = useState(false);
  const autoAdvanceFor = useRef(null);
  const [packFromClass, setPackFromClass] = useState(false); // the pack was added from the クラス tab (課題)
  // Where the open word list came from: 'cardSets' (Word Packs), 'dictionary' (the word pop-up: back = 戻る
  // to where the search was used) or 'class' (課題's 単語を見る: no drill,
  // and its back button says クラスにもどる).
  const [wordListFrom, setWordListFrom] = useState("cardSets");
  const [removingDeckId, setRemovingDeckId] = useState(null);
  const [stats, setStats] = useState(null); // points and rank
  // My Deck's streak strip: { userId, days } (user_study_daily rows), null until loaded.
  const [studyDays, setStudyDays] = useState(null);
  const studyDaysRef = useRef(null);
  const reviewedRef = useRef(false); // an SRS review was started since the days were last loaded
  const [recordToast, setRecordToast] = useState(null); // { key, id }: 自己ベスト更新！ after a review
  const [masteredCards, setMasteredCards] = useState([]);
  const [restoringCardId, setRestoringCardId] = useState(null);

  // Stats page (学習の記録): { days, totals, trouble }, null while loading
  const [statsData, setStatsData] = useState(null);
  const [statsError, setStatsError] = useState(null);
  const statsLoad = useRef(0); // only the newest load is shown

  // Gacha (tickets and avatars come only from the database functions, see api.js)
  const [gacha, setGacha] = useState(null); // gacha_status, null while loading
  const [gachaPulse, setGachaPulse] = useState(false); // one pulse of the header button
  const pulseChecked = useRef(false); // the pulse is only for the first status after sign-in
  const [pulling, setPulling] = useState(false);
  const [gachaError, setGachaError] = useState(null);
  const [reveal, setReveal] = useState(null); // gacha_pull result being shown
  const [revealKey, setRevealKey] = useState(0); // new reveal animation for each pull
  const [collection, setCollection] = useState(null); // gacha_collection rows
  const [collectionFrom, setCollectionFrom] = useState("gacha"); // where the collection was opened: 'gacha' or 'dashboard'
  const [equippingId, setEquippingId] = useState(null);

  // The pull is wrapped once (kept across re-renders), so a double tap only pulls once.
  // It only uses state setters, which never change, so the first copy stays correct.
  const [pullOnce] = useState(() => singleFlight(async () => {
    setPulling(true);
    setGachaError(null);
    try {
      setReveal(await api.pullGacha());
      setRevealKey((k) => k + 1);
    } catch (e) {
      setReveal(null);
      setGachaError(e.message);
    }
    setPulling(false);
    try {
      setGacha(await api.fetchGachaStatus()); // fewer tickets, new odds
    } catch (e) {
      console.error(e);
    }
  }));

  const wide = useWide(); // landscape iPad or bigger: wider layout
  const sideChip = useSideChip(); // room for the review's "previous card" chip beside the card
  const short = useShort(); // short screen (landscape iPad with browser bars): the review tightens up
  const [studyTyping, setStudyTyping] = useState(false); // the review's typing box is open
  // Dictionary (search box in the header): the search index ({ userId, index }, null until first used;
  // it holds the student's school's words, so it only counts for that account), whether it
  // failed to load, the word in the pop-up, the review's question showing (search off then), and
  // where a pack opened from the pop-up goes back to ({ view, tab }).
  const [dictData, setDictData] = useState(null);
  const [dictFailed, setDictFailed] = useState(false);
  const dictLoading = useRef(null); // the user id it is loading for
  const [dictWord, setDictWord] = useState(null);
  const [questionShowing, setQuestionShowing] = useState(false);
  const [dictReturn, setDictReturn] = useState(null);

  // Signed in right now (updated after each render), and "the student pressed ログアウト", so a
  // sign-out Supabase did by itself (dead refresh token) can show the "expired" message.
  const signedInRef = useRef(false);
  const loggingOutRef = useRef(false);
  useEffect(() => {
    const waited = setTimeout(() => setAuthChecked(true), AUTH_WAIT_MS);
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthChecked(true);
      // Take the sign-in error out of the address (after Supabase has read it), so a reload or a
      // bookmark doesn't show the notice again.
      if (oauthErrorFromUrl(window.location.href)) {
        window.history.replaceState(window.history.state, "", cleanOAuthErrorUrl(window.location.href));
      }
      // Android app, right after Google sign-in: back stays on Polyvo instead of Google's pages.
      armBackGuard();
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (isUnexpectedSignOut({ event, wasSignedIn: signedInRef.current, userChoseLogout: loggingOutRef.current })) {
        setAuthError(SESSION_EXPIRED);
      }
      setSession(session);
      setAuthChecked(true);
      if (session) setOauthNoticeKind(null);
      if (!session) {
        setMyDeckIds([]); setMyDecks([]); setStats(null); setStudyDays(null); studyDaysRef.current = null;
        setGacha(null); setReveal(null); setCollection(null); pulseChecked.current = false;
        setThemeRows(null); setThemesFailed(false); setSeenSaved(null);
        setIsTeacher(false); setSchoolStatus(null); setSignupOpen(false); setDeleteOpen(false); setMyClasses(null); setJoinOpen(false); setAwardRows([]); setPendingAssignments(0);
        setRosterJoin(null); rosterClaimedFor.current = null; setClassInvites(null);
        setCourse(null); setCourseNote(null); setCourseError(""); setLevelSheet(null); setOfferClosedFor(null);
        setOnboarding(null); setOnboardingClosed(false); setTourRun(false); setGachaHintDone(false);
        offerMarkedFor.current = null; autoAdvanceFor.current = null;
        setLivePlay(null);
        setDictData(null); setDictFailed(false); setDictWord(null); setDictReturn(null); dictLoading.current = null;
        setGameChoice({ ticked: [] }); setGameBests(null); setGamePlay(null); setGamePicker(null); gameCache.clear();
      }
      // Log-out: forget this account's theme and settings on the device and go back to Midnight
      // and the default settings.
      if (event === "SIGNED_OUT") {
        clearThemeCache(window.localStorage);
        setThemeKey(DEFAULT_THEME);
        resetSettings();
      }
    });
    return () => { clearTimeout(waited); subscription.unsubscribe(); };
  }, [resetSettings, gameCache]);

  // The sign-in was lost while the app still showed the student as signed in (a 401 from the
  // database, see sessionWatch.js): try one refresh; if that fails, sign out on this device only
  // (the refresh token is already dead, so no server call) and show the login screen with a message
  // instead of letting every button fail with a technical error.
  useEffect(() => { signedInRef.current = !!session; }, [session]);
  useEffect(() => {
    const handle = createSessionLostHandler({
      getSession: () => supabase.auth.getSession(),
      refreshSession: () => supabase.auth.refreshSession(),
      signOutLocal: () => supabase.auth.signOut({ scope: "local" }),
      onSignedOut: () => {
        setSession(null); // in case SIGNED_OUT doesn't come (the session was already gone from storage)
        setAuthError(SESSION_EXPIRED);
      },
    });
    return onSessionLost(() => { if (signedInRef.current) handle(); });
  }, []);

  // The rank each theme needs, read once after sign-in. If it can't be read, only Midnight is offered.
  const userId = session?.user?.id ?? null;
  const courseData = course?.userId === userId ? course.data : null;
  const dictIndex = userId && dictData?.userId === userId ? dictData.index : null;
  useEffect(() => {
    if (!userId) return;
    api.fetchThemeUnlocks()
      .then((rows) => { setThemeRows(rows); setThemesFailed(false); })
      .catch((e) => {
        console.error(e);
        setThemeRows([{ theme_key: DEFAULT_THEME, unlock_level: 1 }]);
        setThemesFailed(true);
      });
  }, [userId]);

  // Teacher account? and the school status for the account menu (先生として登録 / 承認待ち / Polyvo管理).
  // Read after sign-in, after a sign-up or cancel, and whenever the app comes back into view (so the
  // 先生 tab appears once a school admin approves the request). An error counts as no / null; a late
  // answer for another account is ignored.
  const teacherCheck = useRef(0);
  const forgetTeacherCheck = useCallback(() => { teacherCheck.current += 1; }, []);
  const refreshTeacherStatus = useCallback(() => {
    const ticket = ++teacherCheck.current;
    // null = couldn't be checked (no connection): the 先生 tab stays as it was, with what is open in it.
    api.fetchIsTeacher().then((yes) => { if (teacherCheck.current === ticket && yes !== null) setIsTeacher(yes); });
    api.fetchMySchoolStatus().then((status) => { if (teacherCheck.current === ticket) setSchoolStatus(status); });
  }, []);
  useEffect(() => {
    if (!userId) return;
    refreshTeacherStatus();
    const onVisible = () => { if (document.visibilityState === "visible") refreshTeacherStatus(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { forgetTeacherCheck(); document.removeEventListener("visibilitychange", onVisible); };
  }, [userId, refreshTeacherStatus, forgetTeacherCheck]);

  // The classes the student is in, loaded each time settings opens (and after joining one).
  const loadMyClasses = useCallback(() => {
    api.fetchMyClasses()
      .then(setMyClasses)
      .catch((e) => { console.error(e); setMyClasses("failed"); });
  }, []);
  useEffect(() => {
    if (userId && (view === "settings" || (view === "dashboard" && activeTab === "class"))) loadMyClasses();
  }, [userId, view, activeTab, loadMyClasses]);

  // クラス tab: choosing a class (the picker, or the class just joined) remembers it on this device.
  const chooseClass = useCallback((classId) => {
    setClassChoice({ userId, classId });
    saveLastClass(window.localStorage, userId, classId);
  }, [userId]);
  const chosenClassId = classChoice?.userId === userId ? classChoice.classId : loadLastClass(window.localStorage, userId);

  // Pre-filled rosters: once per sign-in (also when the app opens already signed in), join the classes
  // a teacher's roster put this account in. The database uses only the account's own Google email.
  // Any class joined (or still without a nickname) opens the pop-up; the first becomes the クラス tab's class.
  useEffect(() => {
    if (!userId || rosterClaimedFor.current === userId) return;
    rosterClaimedFor.current = userId;
    api.claimMyRoster().then((result) => {
      const start = rosterJoinStart(result);
      if (start) {
        setRosterJoin({ userId, state: start });
        chooseClass(start.queue[0].id);
        loadMyClasses();
        api.fetchPendingAssignments().then(setPendingAssignments);
      }
      // Then the invites (only the account's own Google email; never throws). They wait for the
      // roster pop-up above (dashboardPopups.js).
      return api.fetchMyClassInvites().then((list) => {
        if (list.length > 0) setClassInvites({ userId, list });
      });
    });
  }, [userId, chooseClass, loadMyClasses]);

  // The seen-themes list, read once after sign-in (a late answer for another account is ignored).
  useEffect(() => {
    if (!userId) return;
    let current = true;
    api.fetchSeenThemeUnlocks()
      .then((keys) => { if (current) setSeenSaved({ userId, keys }); })
      .catch((e) => console.error(e));
    return () => { current = false; };
  }, [userId]);

  // Saves the whole settings object on the account (in order; a failure is sent again at the next sync).
  const pushSettings = useCallback((id, next) => {
    api.saveUserSettings(id, settingsPayload(next))
      .then(() => { if (settingsSync.current.userId === id) settingsSync.current.unsaved = false; })
      .catch((e) => {
        console.error(e);
        if (settingsSync.current.userId === id) settingsSync.current.unsaved = true;
      });
  }, []);

  // Syncs the settings with the account: after sign-in (also when the app opens already signed in)
  // and whenever the app comes back into view, so a change made on another device shows up here.
  // No row yet = the device's settings are uploaded; otherwise the account's version wins.
  const signedInAs = useRef(null);
  useEffect(() => { signedInAs.current = userId; }, [userId]);
  const syncSettings = useCallback(async () => {
    if (!userId) return;
    await api.waitForSettingsSaves();
    const sync = settingsSync.current;
    if (sync.userId === userId && sync.unsaved) {
      pushSettings(userId, settingsRef.current); // the account still has an older version
      return;
    }
    let account;
    try {
      account = await api.fetchUserSettings();
    } catch (e) {
      console.error(e); // keep the device's settings; the next sync tries again
      return;
    }
    if (signedInAs.current !== userId) return;
    if (account === null) {
      try {
        await api.createUserSettings(userId, settingsPayload(settingsRef.current));
      } catch (e) {
        console.error(e);
        return;
      }
    } else {
      const next = mergeSettings(settingsRef.current, account, HANDWRITING_ENABLED);
      if (!sameSettings(next, settingsRef.current)) showSettings(next);
    }
    if (signedInAs.current === userId) settingsSync.current = { userId, unsaved: false };
  }, [userId, showSettings, pushSettings]);
  useEffect(() => {
    if (!userId) return;
    syncSettings();
    const onVisible = () => { if (document.visibilityState === "visible") syncSettings(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [userId, syncSettings]);

  // Show the chosen theme (not while trying one with ?theme= in development).
  useEffect(() => {
    if (!devThemeOverride()) applyTheme(getTheme(themeKey));
  }, [themeKey]);

  // The account's theme from gacha_status wins over the device's copy.
  const accountTheme = gacha?.theme ?? null;
  useEffect(() => {
    if (!accountTheme || themeSaving.current) return;
    const key = knownTheme(accountTheme);
    setThemeKey(key);
    saveThemeCache(window.localStorage, key);
  }, [accountTheme]);

  useEffect(() => {
    applyReduceMotion(reduceMotion);
  }, [reduceMotion]);

  // <html lang>: the chosen language, also on the landing page (its 日本語 | English switch is the same
  // device setting; after log-out it is back to Japanese, see resetSettings).
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Fetch the Global Library when the dashboard loads
  useEffect(() => {
    if (session && view === "dashboard") loadLibrary();
  }, [session, view]);

  // Load the decks this student has added to My Cards
  useEffect(() => {
    if (session) loadMyDecks();
  }, [session]);

  // Refresh the "due now" counts whenever the dashboard is shown
  useEffect(() => {
    if (session && view === "dashboard") loadDueRows();
  }, [session, view]);

  // Recount points whenever the dashboard is shown (so right after every review)
  useEffect(() => {
    if (session && view === "dashboard") loadStats();
  }, [session, view]);

  // My Deck's streak strip: the study days (user_study_daily, one row per study day) once after
  // sign-in, when the dashboard is shown again after an SRS review, and when the app comes back
  // into view (a new Japan day, or reviews on another device). Games, the drill, the live quiz and
  // Training write no reviews, so they never reload it.
  useEffect(() => {
    if (userId) loadStudyDays();
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (session && view === "dashboard" && reviewedRef.current) {
      reviewedRef.current = false;
      loadStudyDays(true);
    }
  }, [session, view]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!recordToast) return undefined;
    sfxNewBest(); // one jingle per toast (1日・1週間 together is one toast), same as the games' ベスト更新！
    const timer = setTimeout(() => setRecordToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [recordToast]);
  useEffect(() => {
    if (!userId) return undefined;
    const onVisible = () => { if (document.visibilityState === "visible") loadStudyDays(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps

  // The course: whenever the dashboard or settings is shown, when the session size changes (the
  // backlog guard uses it) and when the app comes back into view.
  useEffect(() => {
    if (session && (view === "dashboard" || view === "settings")) loadCourse();
  }, [session, view, sessionSize]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!session) return undefined;
    const onVisible = () => { if (document.visibilityState === "visible") loadCourse(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  // ログインして削除する on /delete-account: once signed in (Google comes back to the front page in
  // the same tab; a test account signs in on the page itself) open Settings with the delete sheet.
  // 戻る on /privacy or /terms opened from Settings comes back as /?open=settings: open Settings
  // once signed in and take the request out of the address.
  useEffect(() => {
    if (!session) return;
    if (wantsSettings(window.location.pathname, window.location.search)) {
      window.history.replaceState(window.history.state, "", "/");
      openSettings();
    }
    openDeleteFromIntent();
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  // Gacha status: when the app opens, after every review (the dashboard is shown again),
  // when the gacha screen opens, and whenever the app comes back into view.
  useEffect(() => {
    if (session && (view === "dashboard" || view === "gacha")) loadGacha();
  }, [session, view]);

  // Tickets from teachers: checked at the same moments as the gacha status (never throws). The
  // assigned packs not added yet (the クラス tab's dot) are checked at the same moments.
  const loadAwards = useCallback(() => {
    api.fetchUnseenAwards().then(setAwardRows);
    api.fetchPendingAssignments().then(setPendingAssignments);
  }, []);
  useEffect(() => {
    if (session && view === "dashboard") loadAwards();
  }, [session, view, loadAwards]);

  // Rank-up pop-up data: whenever the dashboard is shown (after a review's answers are saved).
  const loadRankRewards = useCallback(() => {
    if (!userId) return;
    api.waitForPendingSaves()
      .then(() => api.fetchRankRewards())
      .then((data) => {
        const shown = rankShownRef.current?.userId === userId ? rankShownRef.current : null;
        if (shown?.open) return;
        if (data && shown) data.last_seen_rank = Math.max(Number(data.last_seen_rank), shown.rank);
        setRankRewards({ userId, data });
      });
  }, [userId]);
  useEffect(() => {
    if (session && view === "dashboard") loadRankRewards();
  }, [session, view, loadRankRewards]);

  useEffect(() => {
    if (!session) return;
    const onVisible = () => { if (document.visibilityState === "visible") { loadGacha(); loadAwards(); loadRankRewards(); } };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [session, loadAwards, loadRankRewards]);

  // The award pop-up was closed (とじる) or ガチャへ was pressed: exactly the awards it showed are
  // marked seen, and the gacha status reloads so the ticket badge shows them.
  function closeAwards(toGacha) {
    const ids = awardRows.map((a) => a.id);
    setAwardRows([]);
    api.markAwardsSeen(ids).then(loadGacha);
    if (toGacha) openGacha();
  }
  // The pre-filled roster pop-up (one class after another: joined, then the nickname). It comes
  // before the award and theme pop-ups, which wait until it is done.
  const rosterJoinState = rosterJoin?.userId === userId ? rosterJoin.state : null;
  function nextRosterJoin() {
    setRosterJoin((old) => (old ? { ...old, state: rosterJoinNext(old.state) } : old));
  }
  async function saveRosterNickname(classId, nickname) {
    await api.setMyNickname(classId, nickname);
    const next = rosterJoinNext(rosterJoinState);
    setRosterJoin(next ? { userId, state: next } : null);
    if (!next) {
      loadMyClasses();
      setClassTabKey((k) => k + 1);
    }
  }

  // Class invites: the first one waiting. 参加する joins (then the nickname, through the roster
  // pop-up's nickname step); 参加しない declines; とじる after an error just drops it from this list.
  const currentInvite = classInvites?.userId === userId ? classInvites.list[0] ?? null : null;
  const dropInvite = (id) => setClassInvites((old) => (old ? { ...old, list: old.list.filter((i) => i.id !== id) } : old));
  async function acceptInvite(invite) {
    const joined = await api.acceptClassInvite(invite.id);
    dropInvite(invite.id);
    chooseClass(joined.id);
    loadMyClasses();
    api.fetchPendingAssignments().then(setPendingAssignments);
    const nickname = joined.needs_nickname ? rosterJoinStart([joined], "nickname") : null;
    if (nickname) setRosterJoin({ userId, state: nickname });
    else setClassTabKey((k) => k + 1);
  }
  async function declineInvite(invite) {
    await api.declineClassInvite(invite.id);
    dropInvite(invite.id);
  }

  // The header pulse plays once; switch it off so it doesn't replay when the header changes.
  useEffect(() => {
    if (!gachaPulse) return;
    const timer = setTimeout(() => setGachaPulse(false), 1500);
    return () => clearTimeout(timer);
  }, [gachaPulse]);

  // Notice when the next review time arrives. A one-minute timer keeps "2時間後" up to date and
  // reloads the due cards once the time has passed. Phones pause timers while the screen is off,
  // so the due cards are also reloaded whenever the app comes back into view.
  const waitingForNext = !!session && view === "dashboard" && dueRows.length === 0 && !!nextReview;
  useEffect(() => {
    if (!waitingForNext) return;
    const timer = setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= nextReview.at) loadDueRows();
    }, 60 * 1000);
    return () => clearInterval(timer);
  }, [waitingForNext, nextReview]);

  useEffect(() => {
    if (!session || view !== "dashboard") return;
    const onVisible = () => { if (document.visibilityState === "visible") loadDueRows(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [session, view]);

  async function loadLibrary() {
    setLoadingLibrary(true);
    // Tests & Themes loads on its own, so a problem there never hides the textbooks (and the
    // other way round). If it fails, the list shows Coming soon.
    api.fetchCollections()
      .then(setCollectionsData)
      .catch((e) => {
        console.error(e);
        setCollectionsData((prev) => prev ?? []);
      });
    try {
      setLibraryData(await api.fetchLibrary());
    } catch (e) {
      alert(e.message);
    }
    setLoadingLibrary(false);
  }

  async function loadMyDecks() {
    try {
      const rows = await api.fetchMyDecks();
      setMyDeckIds(rows.map((r) => r.deck_id));
      setMyDecks(rows.filter((r) => r.decks).map((r) => ({ ...r.decks, added_at: r.added_at }))); // added_at: 新しい順 / 古い順
    } catch (e) {
      console.error(e);
    }
    // The 追加した単語 row (0 = no row, also when polycards-user-words.sql isn't run yet).
    api.fetchSingleWordCount().then(setSingleWordCount, (e) => { console.warn(e.message); setSingleWordCount(0); });
  }

  // Due cards, plus the next review after now (for the 次の復習 line when nothing is due).
  // Waits for answers still saving first: the last answer of a review that just ended is sent as the
  // review closes, and counting before it lands showed that card as still due (復習を始める 1枚 → alert).
  async function loadDueRows() {
    await api.waitForPendingSaves();
    const [due, next] = await Promise.allSettled([api.fetchDueRows(), api.fetchNextReview()]);
    setNow(Date.now());
    if (due.status === "fulfilled") setDueRows(due.value); else console.error(due.reason);
    if (next.status === "fulfilled") setNextReview(next.value); else console.error(next.reason);
  }

  // Review plan pop-up: open it right away (showing 読み込み中…), then load the plan.
  async function openPlan() {
    setPlanRows(null);
    setNow(Date.now());
    setPlanOpen(true);
    try {
      setPlanRows(await api.fetchReviewPlanRows());
    } catch (e) {
      setPlanOpen(false);
      alert(e.message);
    }
  }

  const closePlan = useCallback(() => setPlanOpen(false), []);
  const closeAbout = useCallback(() => setAboutOpen(false), []);

  // One setting changed: shown at once, saved on the device, and on the account once synced.
  function changeSetting(key, value) {
    const next = { ...settingsRef.current, [key]: value };
    showSettings(next);
    const sync = settingsSync.current;
    if (userId && sync.userId === userId) pushSettings(userId, next);
  }

  const changeAnswerMode = (mode) => changeSetting("answerMode", mode);
  const changeSessionSize = (size) => changeSetting("sessionSize", size);
  const changeReduceMotion = (on) => changeSetting("reduceMotion", on);
  const changeAutoPlay = (on) => changeSetting("autoPlay", on);
  const changeSlowSpeech = (on) => changeSetting("slowSpeech", on);
  // 効果音: device only, not on the account and not reset at log-out (see settings.js).
  const [sfxOn, setSfxOn] = useState(() => loadSfx(window.localStorage));
  const changeSfx = (on) => { setSfxOn(on); setSfxSetting(window.localStorage, on); }; // Settings, reviews and games
  // 言語 / Language: switches every text at once (the state change re-renders the whole app).
  const changeLang = (next) => changeSetting("lang", next);

  // Themes: unlocked by rank (the one the player card shows); "new" = unlocked but not yet shown.
  const rank = stats?.playerRank ?? null;
  const themeItems = useMemo(() => (themeRows ? themeList(themeRows, themes) : null), [themeRows]);
  // Nothing counts as new until the seen list (saved on the account) has loaded.
  const rankMarked = useMemo(() => (rankSeenThemes?.userId === userId ? rankSeenThemes.keys : []), [rankSeenThemes, userId]);
  const seenThemes = useMemo(
    () => (seenSaved?.userId === userId ? [...new Set([...seenSaved.keys, ...rankMarked])] : null),
    [seenSaved, userId, rankMarked],
  );
  const themesReady = !!themeItems && rank != null && !!seenThemes;
  const hasNewTheme = themesReady && newThemes(themeItems, rank, seenThemes).length > 0;
  // Rank-up pop-up: uses only the database's rank (rank_rewards), so it can't repeat if the app's
  // own rank ever differs. It replaces the theme-unlock pop-up, which waits until the rank rewards
  // have loaded and stays only as a fallback (e.g. no rank_rewards yet).
  const rewardsLoaded = rankRewards?.userId === userId;
  const rankUpCandidate = useMemo(
    () => (rewardsLoaded ? rankUpView(rankRewards.data, themeItems) : null),
    [rewardsLoaded, rankRewards, themeItems],
  );
  const unlock = themesReady && rewardsLoaded && !rankUpCandidate
    ? featuredUnlock(themeItems, rank, seenThemes) : null;

  // The rank-up pop-up: on My Cards, when no other pop-up is up. As soon as it shows, its rank is
  // saved as seen (mark_rank_seen; closing the app still counts as seen), and every theme unlocked at
  // that rank too, so the theme-unlock pop-up never follows it. Closing it updates the screen.
  // One pop-up at a time, in a fixed order (src/lib/dashboardPopups.js).
  const offerReady = shouldOffer(courseData) && offerClosedFor !== courseData.next.deck_id;
  // The first-run flow: brand-new students only (course_status decides: never teachers, never
  // students who already have packs or cards), once.
  const firstRunWaiting = firstRunDue({ status: courseData, isTeacher, closed: onboardingClosed, running: !!onboarding });
  const levelCheckOpen = !!onboarding && onboarding.kind !== "first_run";
  // The tour needs to know whether the student is in a class (the クラス step): it waits for the list.
  const tourWanted = tourRun || onboarding?.step === "tour";
  useEffect(() => {
    if (tourWanted && myClasses === null) loadMyClasses();
  }, [tourWanted, myClasses, loadMyClasses]);
  const tourStepList = tourSteps({ inClass: Array.isArray(myClasses) && myClasses.length > 0 });
  // The gacha hint: once, for students who came through the first-run flow, when the first review
  // has earned a ticket.
  const reviewedOnce = hasReviewed(stats?.levelCounts);
  const gachaHintWaiting = gachaHintDue({ status: courseData, tickets: gacha?.tickets ?? 0, levelCounts: stats?.levelCounts, done: gachaHintDone });
  const dashboardPopup = pickDashboardPopup({
    signedIn: !!session, view, activeTab, planOpen, aboutOpen, packResult, joinOpen, signupOpen,
    liveJoin: !!liveJoin, levelSheet: !!levelSheet || levelCheckOpen || tourRun,
    rosterJoin: !!rosterJoinState, classInvite: !!currentInvite, onboarding: firstRunWaiting || onboarding?.kind === "first_run",
    awards: awardRows.length > 0, rankUp: !!rankUpCandidate, themeUnlock: !!unlock,
    courseOffer: offerReady, gachaHint: gachaHintWaiting,
  });
  // The offer pop-up counts as shown for today as soon as it is up.
  const offerDeckId = dashboardPopup === "courseOffer" ? courseData.next.deck_id : null;
  useEffect(() => {
    if (!offerDeckId || offerMarkedFor.current === offerDeckId) return;
    offerMarkedFor.current = offerDeckId;
    api.markCourse("offer");
  }, [offerDeckId]);
  const showRosterJoin = dashboardPopup === "rosterJoin";
  const showClassInvite = dashboardPopup === "classInvite";
  const showAwards = dashboardPopup === "awards";
  const rankUpShown = dashboardPopup === "rankUp" ? rankUpCandidate : null;
  const rankUpThemeKeys = useMemo(
    () => (rankUpCandidate ? themesSeenAt(themeItems, rankUpCandidate.rank).filter((k) => k !== DEFAULT_THEME) : []),
    [rankUpCandidate, themeItems],
  );
  useEffect(() => {
    if (!rankUpShown || !userId) return;
    const shown = rankShownRef.current;
    if (shown?.userId === userId && shown.rank >= rankUpShown.rank) return;
    rankShownRef.current = { userId, rank: rankUpShown.rank, open: true };
    api.markRankSeen(rankUpShown.rank);
    if (rankUpThemeKeys.length) api.markThemeUnlocksSeen(rankUpThemeKeys).catch((e) => console.error(e));
  }, [rankUpShown, userId, rankUpThemeKeys]);
  function closeRankUp() {
    const shownRank = rankUpCandidate?.rank;
    if (shownRank == null) return;
    rankShownRef.current = { userId, rank: shownRank, open: false };
    setRankRewards((old) => (old?.data ? { ...old, data: { ...old.data, last_seen_rank: shownRank } } : old));
    setRankSeenThemes((old) => ({ userId, keys: [...new Set([...(old?.userId === userId ? old.keys : []), ...rankUpThemeKeys])] }));
  }
  // つける in the rank-up pop-up: wears the new Special Polyavatar (throws so the pop-up shows the error).
  async function equipFromRankUp(avatarId) {
    await api.equipAvatar(avatarId);
    setGacha(await api.fetchGachaStatus());
  }

  // Every theme unlocked now counts as seen (the dot and the pop-up go away at once), then the
  // new keys are saved on the account. If saving fails, they only stay seen for this visit.
  function markThemesSeen() {
    if (!themesReady || !userId) return;
    const keys = markSeen(themeItems, rank, seenThemes);
    const added = keys.filter((k) => !seenThemes.includes(k));
    if (!added.length) return;
    setSeenSaved({ userId, keys });
    api.markThemeUnlocksSeen(added).catch((e) => console.error(e));
  }

  // Applies a theme at once, then saves it on the account. If saving fails, the previous theme
  // comes back and the error is shown (and thrown, for the unlock pop-up).
  async function chooseTheme(key) {
    const previous = themeKey;
    setThemeError(null);
    if (key === previous) return;
    setThemeKey(key);
    themeSaving.current = true;
    try {
      await api.setGachaTheme(key);
      saveThemeCache(window.localStorage, key);
      setGacha((g) => g && { ...g, theme: key });
    } catch (e) {
      setThemeKey(previous);
      setThemeError(e.message);
      throw e;
    } finally {
      themeSaving.current = false;
    }
  }

  function openSettings() {
    setPlanOpen(false);
    setAboutOpen(false);
    setReveal(null);
    setThemeError(null);
    markThemesSeen();
    showScreen(openScreen(screens, "settings"));
  }

  // Settings and stats: which one is open and where each was opened from (src/lib/screens.js).
  const screens = { view, settingsFrom, statsFrom };
  // Push when a screen opens; pop when it goes back to the one underneath (settings ⇄ stats).
  function showScreen(next) {
    const back = next.view !== view && next.view === screens[`${view}From`];
    return navigate(back ? "pop" : "push", () => {
      setSettingsFrom(next.settingsFrom);
      setStatsFrom(next.statsFrom);
      setView(next.view);
      window.scrollTo(0, 0);
    });
  }

  // 戻る in settings or stats: back one step (a review behind them continues where it was).
  function leaveScreenNow() {
    const to = leaveScreen(screens, !!activeSet);
    navigate(to === "study" ? "fade" : "pop", () => {
      setView(to);
      window.scrollTo(0, 0);
    });
  }

  // Settings and stats are full pages, but students tap the empty space beside them (the page
  // background, side gutters and margins, all marked data-page-space) to close them, as with a
  // pop-up: such a tap works like 戻る. A tap on anything else (panels, header, tabs, pop-ups) is not
  // on one of those elements, so it does nothing here.
  function leaveOnEmptySpace(e) {
    if (view !== "settings" && view !== "stats") return;
    if (!(e.target instanceof Element) || !e.target.hasAttribute("data-page-space")) return;
    leaveScreenNow();
  }

  // 学習の記録: open the page at once (読み込み中…), then load the days, totals and trouble words.
  // Shown again from settings (settings was opened on it), it keeps the data it has.
  async function openStats() {
    setPlanOpen(false);
    setAboutOpen(false);
    setReveal(null);
    const next = openScreen(screens, "stats");
    await showScreen(next);
    if (!next.reload) return;
    const load = ++statsLoad.current;
    setStatsData(null);
    setStatsError(null);
    try {
      await api.waitForPendingSaves(); // include the answers just given
      const [days, totals, trouble] = await Promise.all([api.fetchStudyDays(), api.fetchStudyTotals(), api.fetchTroubleWords()]);
      if (load === statsLoad.current) setStatsData({ days, totals, trouble });
    } catch (e) {
      console.error(e);
      if (load === statsLoad.current) setStatsError(e.message);
    }
  }

  // Unlock pop-up: 今すぐ使う saves the theme first (the pop-up stays open if that fails).
  async function applyUnlockedTheme() {
    await chooseTheme(unlock.theme.key);
    markThemesSeen();
  }

  // The study days for the streak strip (after pending saves, so a review that just ended counts).
  // A failure only logs: the strip keeps what it had.
  // afterReview: compare with the days loaded before the review and show 自己ベスト更新！ when
  // today's / this week's reviews just passed the old record (once per Japan day / week, newRecords()
  // + takeRecordToasts()). Nothing when the days weren't loaded before the review.
  async function loadStudyDays(afterReview = false) {
    const uid = session?.user?.id;
    if (!uid) return;
    try {
      await api.waitForPendingSaves();
      const days = await api.fetchStudyDays();
      const before = studyDaysRef.current?.userId === uid ? studyDaysRef.current.days : null;
      const next = { userId: uid, days };
      studyDaysRef.current = next;
      setStudyDays(next);
      if (afterReview && before) {
        const today = jstDateKey(Date.now());
        const kinds = takeRecordToasts(window.localStorage, uid, newRecords(before, days, today), today);
        if (kinds.length) setRecordToast({ key: recordToastKey(kinds), id: Date.now() });
      }
    } catch (e) {
      console.error(e);
    }
  }

  // The peak is calculated and saved by the database (a trigger on user_cards, see
  // supabase/polycards-server-peak-points.sql); the app only reads it.
  async function loadStats() {
    try {
      await api.waitForPendingSaves(); // include the last answers of a review that just ended
      const [levels, peakPoints, bonusPoints] = await Promise.all([
        api.fetchAllCardLevels(),
        api.fetchPeakPoints(),
        // The spelling bonus only adds to rank; if it can't be read, show the rest anyway.
        api.fetchBonusPoints().catch((e) => { console.error(e); return 0; }),
      ]);
      setStats({
        peakPoints, bonusPoints,
        playerRank: playerRank(peakPoints + bonusPoints), // same as gacha_player_level() in the database
        levelCounts: levelCounts(levels),
      });
    } catch (e) {
      console.error(e);
    }
  }

  // course_status() for this account (never throws; null = no course feature). When the next pack
  // is already in My Deck (e.g. a 課題) and the current one is done, it is taken silently.
  async function loadCourse() {
    const uid = session?.user?.id;
    if (!uid) return null;
    await api.waitForPendingSaves(); // readiness counts the answers just given
    const data = await api.fetchCourseStatus(settingsRef.current.sessionSize);
    setCourse({ userId: uid, data });
    if (shouldAutoAdvance(data) && autoAdvanceFor.current !== data.next.deck_id) {
      autoAdvanceFor.current = data.next.deck_id;
      try {
        const res = await api.advanceCourse(data.next.deck_id, settingsRef.current.sessionSize);
        setCourseNote(courseNoteFrom(res, data));
        return loadCourse();
      } catch (e) {
        console.warn("Could not move the course on: " + e.message);
      }
    }
    return data;
  }

  // The note after taking a pack: skipped packs and, at a new level, the level clear.
  function courseNoteFrom(res, before) {
    const skipped = Array.isArray(res?.skipped) ? res.skipped : [];
    const levelClear = res?.new_level && before?.level?.name && res.level_name
      ? { from: before.level.name, to: res.level_name } : null;
    return skipped.length || levelClear ? { skipped, levelClear } : null;
  }

  // Take a course pack (the next one, or the current one again): the database checks it first
  // (course_advance), then the pack is added with the usual add and pack opening. Nothing to add
  // when it is already in My Deck. Throws on failure (the message also shows on the card).
  async function addCoursePack(deckId) {
    if (!session || courseBusy) return;
    setCourseBusy(true); setCourseError("");
    try {
      const res = await api.advanceCourse(deckId, sessionSize);
      setCourseNote(courseNoteFrom(res, courseData));
      if (!res?.in_my_deck) {
        const words = await api.fetchDeckWords(deckId);
        if (words.length === 0) throw new Error(t("cardSets.deckEmpty"));
        const set = { id: deckId, name: res.name, cards: buildCards(words), ownedWordIds: null };
        setActiveSet(set);
        setPackFromClass(false);
        await addPack(set);
      }
    } catch (e) {
      setCourseError(e.message);
      throw e;
    } finally {
      setCourseBusy(false);
      loadCourse();
    }
  }

  // Start (or change to) a level and take its first pack at once (owned packs are skipped by the
  // database). Never removes cards or packs.
  async function startCourseAt(levelId) {
    await api.startCourse(levelId);
    setCourseNote(null);
    setLevelSheet(null);
    const data = await loadCourse();
    if (data?.next && !data.current) await addCoursePack(data.next.deck_id).catch(() => {});
  }

  async function toggleCoursePause() {
    if (!courseData?.level) return;
    setCourseBusy(true); setCourseError("");
    try {
      await api.setCoursePaused(!courseData.paused);
    } catch (e) {
      setCourseError(e.message);
    }
    setCourseBusy(false);
    loadCourse();
  }

  // The first-run flow and the level check ------------------------------------------------
  // Finished or closed (× / Escape / あとで): counts as done, so it never comes back by itself.
  function finishOnboarding(kind) {
    setOnboarding(null);
    if (kind === "first_run") {
      setOnboardingClosed(true);
      api.markCourse("onboarding_first_run").then(loadCourse);
    } else if (kind === "invite") {
      api.markCourse("onboarding_invite").then(loadCourse);
    }
  }

  // このコースではじめる (or a level picked by hand): save the result, start the course and take its
  // first pack with the pack opening. In the first-run flow the end card follows the pack opening.
  async function chooseFromLevelCheck(kind, levelId, placement) {
    if (placement) api.saveCoursePlacement(placement).catch((e) => console.error(e)); // null = nothing to save
    await startCourseAt(levelId);
    if (kind === "first_run") {
      setOnboardingClosed(true);
      setOnboarding({ step: "tour", kind, end: true }); // after the pack opening: the tour, then the end card
      api.markCourse("onboarding_first_run");
    } else {
      if (kind === "invite") api.markCourse("onboarding_invite");
      setOnboarding(null);
    }
  }

  // あとで on the result: no course for now. In the first-run flow the tour still follows (no end
  // card: there are no cards to review yet).
  function laterFromLevelCheck(kind, placement) {
    if (placement) api.saveCoursePlacement(placement).catch((e) => console.error(e)); // null = nothing to save
    finishOnboarding(kind);
    if (kind === "first_run") setOnboarding({ step: "tour", kind, end: false });
  }

  // The tour is over (finished or skipped): saved, then the first-run flow goes on to its end card.
  function finishTour() {
    api.markCourse("tour");
    setTourRun(false);
    if (onboarding?.step === "tour") setOnboarding(onboarding.end ? { step: "end", kind: onboarding.kind } : null);
  }

  // ツアーをもう一度 (account menu) and ツアーを見る (course invite): on the My Deck dashboard.
  function replayTour() {
    goHome();
    setTourRun(true);
  }

  function finishGachaHint() {
    setGachaHintDone(true);
    api.markCourse("gacha_hint");
  }

  function openLevelCheck() {
    setOnboarding({ step: "check", kind: courseData?.invite ? "invite" : "other" });
  }

  // 閉じる on the "choose a course" / invite card: hidden for good (Settings still has the course).
  function closeCourseInvite() {
    if (courseData) setCourse({ userId, data: { ...courseData, invite: false, course_invite_closed_at: new Date().toISOString() } });
    api.markCourse("invite_closed").then(loadCourse);
  }

  async function loadGacha() {
    try {
      await api.waitForPendingSaves(); // answers just given may earn a ticket
      const status = await api.fetchGachaStatus();
      setGacha(status);
      if (!pulseChecked.current) {
        pulseChecked.current = true;
        if (status.tickets > 0) setGachaPulse(true);
      }
    } catch (e) {
      console.error(e);
    }
  }

  function openGacha() {
    setPlanOpen(false);
    setAboutOpen(false);
    setGachaError(null);
    if (view === "gacha") return;
    navigate(view === "collection" ? "pop" : "push", () => {
      setView("gacha");
      window.scrollTo(0, 0);
    });
  }

  // from: 'gacha' (the gacha screen's link) or 'dashboard' (the avatar on the player card).
  async function openCollection(from = "gacha") {
    await navigate("push", () => {
      setCollectionFrom(from);
      setCollection(null);
      setView("collection");
      window.scrollTo(0, 0);
    });
    try {
      setCollection(await api.fetchGachaCollection());
    } catch (e) {
      alert(e.message);
      leaveCollection(from);
    }
  }

  // Back from the collection to where it was opened: the gacha screen, or the My Cards dashboard.
  function leaveCollection(from = collectionFrom) {
    navigate("pop", () => {
      if (from === "dashboard") {
        setView("dashboard");
        setActiveTab("myCards");
      } else {
        setView("gacha");
      }
      window.scrollTo(0, 0);
    });
  }

  // Wear an owned avatar (from the reveal or the collection).
  async function equip(avatarId) {
    setEquippingId(avatarId);
    try {
      await api.equipAvatar(avatarId);
      setCollection((rows) => rows && rows.map((r) => ({ ...r, equipped: r.id === avatarId })));
      setGacha(await api.fetchGachaStatus());
    } catch (e) {
      alert(e.message);
    }
    setEquippingId(null);
  }

  // A tab tapped on the gacha screens goes back to the dashboard on that tab.
  function leaveGachaTo(id) {
    navigate("pop", () => {
      setView("dashboard");
      setActiveTab(id);
      window.scrollTo(0, 0);
    });
  }

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setOauthNoticeKind(null);
    // Come back to the site we started from (localhost in development, the live site in production).
    // Supabase only allows addresses listed under Authentication → URL Configuration → Redirect URLs.
    // prompt: 'select_account' makes Google always show its account chooser, so on a shared iPad the
    // next person never signs in to the previous person's Google account by accident.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin, queryParams: { prompt: 'select_account' } },
    });
    if (error) setAuthError({ text: error.message });
  };

  // Test accounts: a username like "aiden" signs in as aiden@polycards.test.
  const handlePasswordLogin = async (username, password) => {
    setAuthError(null);
    setOauthNoticeKind(null);
    const { error } = await supabase.auth.signInWithPassword({ email: testLoginEmail(username), password });
    if (error) setAuthError(LOGIN_FAILED);
  };

  const handleLogout = async () => {
    // A review's held まだ / わかった answer must be saved while still signed in.
    api.flushHeldAnswer();
    await api.waitForPendingSaves();
    loggingOutRef.current = true;
    try { await supabase.auth.signOut(); } finally { loggingOutRef.current = false; }
    clearThemeCache(window.localStorage); // also done on SIGNED_OUT; here too in case that event is missed
    setThemeKey(DEFAULT_THEME);
    resetSettings();
    goHome(); // the next sign-in starts on My Cards too
    setTrainingDone(new Set());
    setTrainingRewards(null);
  };

  // The account was deleted (DeleteAccountSheet, after OK or 5 s): the user no longer exists, so sign
  // out on this device only, forget everything the app kept here (polycards.* / polyvo.* keys, the
  // theme cache included) and show the landing page, like ログアウト.
  const accountDeleted = async () => {
    setDeleteOpen(false);
    loggingOutRef.current = true; // no "sign-in expired" notice
    resetSettings();
    try {
      await finishDeletion({
        signOutLocal: () => supabase.auth.signOut({ scope: "local" }),
        local: window.localStorage,
        session: window.sessionStorage,
      });
    } finally { loggingOutRef.current = false; }
    setSession(null); // in case SIGNED_OUT didn't come (the sign-out call failed)
    setThemeKey(DEFAULT_THEME);
    goHome();
    setTrainingDone(new Set());
    setTrainingRewards(null);
  };
  // The wish from /delete-account (sessionStorage, read once): leave the page for the app's front
  // address and open Settings with the delete sheet (teachers get the teacher note in it).
  function openDeleteFromIntent() {
    if (!takeDeleteIntent(tabStorage())) return;
    setPublicPage(null);
    if (isDeleteAccountPath(window.location.pathname)) window.history.replaceState(window.history.state, "", "/");
    openSettings();
    setDeleteOpen(true);
  }
  // ログインして削除する: remember the wish; already signed in = straight there. Signed out, the page
  // shows the sign-in box and the effect above takes over after sign-in.
  const startDeleteFromPage = () => {
    saveDeleteIntent(tabStorage());
    if (session) openDeleteFromIntent();
  };

  // The delete button: a held まだ / わかった answer (a review kept under settings) is dropped, not
  // sent: the account is about to go.
  const deleteAccount = () => {
    api.dropHeldAnswer();
    return api.deleteMyAccount();
  };

  // Logo: back to the My Cards dashboard, with Card Sets reset to its hub (the school level is kept).
  // Leaving a review loses nothing: answers are saved as they are given, and the last まだ / わかった
  // (held so it can be undone) is sent when StudySession closes.
  function goHome() {
    setPlanOpen(false);
    setAboutOpen(false);
    setReveal(null);
    setView("dashboard");
    setActiveTab("myCards");
    setCardSetsPath((p) => ({ screen: "hub", level: p.level }));
    setTrainingPath(TRAINING_START);
    setTeacherPath(TEACHER_START);
    setJoinOpen(false);
    setGamePlay(null);
    setGamePicker(null);
    window.scrollTo(0, 0);
  }

  // The logo: leaving a review, drill or game crossfades; elsewhere it is instant, as before.
  function leaveToHome() {
    if (view === "study" || view === "game") navigate("fade", goHome);
    else goHome();
  }

  // launch: the review's deal-in ('full' when a review is first started, 'short' for 続けて復習する,
  // null for the drill). Set directly, never through navigate(): no screen transition on this path.
  function beginSession(set, launch = null) {
    if (set?.mode === 'srs') reviewedRef.current = true;
    setActiveSet(set);
    setSessionLaunch(launch);
    setSessionKey((k) => k + 1);
    setView("study");
  }

  // Card Sets: open a deck's word list; the "try it" drill starts from there.
  // from: 'class' when opened with 単語を見る on a 課題 card, 'dictionary' from the word pop-up.
  async function startDeck(deck, from = "cardSets") {
    setLoadingDeck(true);
    try {
      const words = await api.fetchDeckWords(deck.id);
      if (words.length === 0) throw new Error();
      // Which words the student already has (所持済み tags and the add button's counts).
      // Checked before the list shows, so the tags never make rows jump; null = unknown.
      const ownedWordIds = await api.fetchOwnedWordIds(session?.user?.id, words.map((w) => w.id));
      // The tapped pack row's title morphs into the word list's title.
      const shared = { from: `[data-vt-pack="${CSS.escape(String(deck.id))}"]`, to: "[data-vt-pack-title]", name: "pack-title" };
      navigate("push", () => {
        setActiveSet({ id: deck.id, name: deck.name, cards: buildCards(words), ownedWordIds });
        setWordListFrom(from);
        setView("wordList");
        window.scrollTo(0, 0);
      }, { shared });
    } catch {
      alert(t("cardSets.deckEmpty"));
    }
    setLoadingDeck(false);
  }

  // Dictionary: load the word list the first time the search box is used (or take this tab's copy of
  // the library). The school's own words are read each time and never stored. An answer that arrives
  // after a log-out or for another account is thrown away.
  async function loadDictionary() {
    const who = userId;
    if (!who || dictIndex || dictLoading.current === who) return;
    dictLoading.current = who;
    setDictFailed(false);
    try {
      const schoolWords = api.fetchSchoolDictionaryWords();
      let words = loadCachedIndex(window.sessionStorage);
      if (!words) {
        words = await api.fetchDictionaryIndex();
        saveCachedIndex(window.sessionStorage, words);
      }
      const index = buildDictionaryIndex([...words, ...(await schoolWords)]);
      if (dictLoading.current === who) setDictData({ userId: who, index });
    } catch (e) {
      console.error(e);
      if (dictLoading.current === who) setDictFailed(true);
    }
    if (dictLoading.current === who) dictLoading.current = null;
  }

  // Dictionary pop-up: a pack opens its word list; its back button returns to the screen the
  // search was used on (a word list goes back to the Word Packs tab, since its pack was replaced).
  function openPackFromDictionary(deck) {
    if (!mayLeave()) return;
    setDictWord(null);
    setDictReturn(view === "wordList" ? { view: "dashboard", tab: "cardSets" } : { view, tab: activeTab });
    startDeck(deck, "dictionary");
  }

  function leaveDictionaryPack() {
    const back = dictReturn || { view: "dashboard", tab: activeTab };
    navigate("pop", () => {
      setDictReturn(null);
      setActiveTab(back.tab);
      setView(back.view);
      window.scrollTo(0, 0);
    });
  }

  // My Cards: SRS review of due cards (all decks, or one deck)
  async function startReview(deck = null) {
    if (!session) return;
    // Still inside the tap: lets iPad auto-play the first card later (after loading and the deal-in).
    if (speech?.autoPlay) unlockAudio();
    setLoadingDeck(true);
    try {
      const rows = await api.fetchReviewRows(deck?.id, sessionSize);
      if (rows.length === 0) {
        alert(t("myCards.nothingDueAlert"));
        loadDueRows(); // the count was out of date (e.g. reviewed on another device): fix the button
      } else {
        beginSession(reviewSet(deck, rows), "full");
      }
    } catch (e) {
      alert(e.message);
    }
    setLoadingDeck(false);
  }

  // A review session's set. deck: the pack reviewed, or null for every pack (kept for 続けて復習する).
  function reviewSet(deck, rows) {
    return { id: deck?.id || 'review', name: deck?.name || t("review.defaultName"), cards: buildReviewCards(rows), mode: 'srs', deck: deck || null };
  }

  // 全部クリア panel: how many cards are due now (same pack, or every pack), not counting the
  // cards of the review that just ended (their last answers may still be saving or held for undo).
  async function countMoreDue() {
    const skip = sessionCardKeys(activeSet?.cards);
    return moreDueCount(await api.fetchDueRows(), activeSet?.deck?.id || null, skip);
  }

  // 続けて復習する: saves the held last answer and waits for every save, then starts the next set
  // of the same review, leaving out the cards just reviewed.
  async function continueReview() {
    if (!session || !activeSet) return;
    const deck = activeSet.deck || null;
    const skip = sessionCardKeys(activeSet.cards);
    if (speech?.autoPlay) unlockAudio(); // still inside the tap (see startReview)
    setLoadingDeck(true);
    try {
      api.flushHeldAnswer();
      await api.waitForPendingSaves();
      const rows = nextSetRows(await api.fetchReviewRows(deck?.id, sessionSize + skip.size), skip, sessionSize);
      if (rows.length === 0) {
        alert(t("myCards.nothingDueAlert"));
      } else {
        beginSession(reviewSet(deck, rows), "short");
        window.scrollTo(0, 0);
      }
    } catch (e) {
      alert(e.message);
    }
    setLoadingDeck(false);
  }

  // My Cards: list of Mastered cards
  async function openMastered() {
    setLoadingDeck(true);
    try {
      await api.waitForPendingSaves(); // include a card mastered in the review that just ended
      const cards = await api.fetchMasteredCards();
      navigate("push", () => {
        setMasteredCards(cards);
        setView("mastered");
        window.scrollTo(0, 0);
      });
    } catch (e) {
      alert(e.message);
    }
    setLoadingDeck(false);
  }

  // Puts a Mastered card back into reviews (level 1, due now). MasteredList asks first.
  // Due counts and points are reloaded when the dashboard is shown again.
  async function restoreCard(card) {
    if (!session) return;
    setRestoringCardId(card.id);
    try {
      await api.restoreMasteredCard(card);
      setMasteredCards((cards) => cards.filter((c) => c.id !== card.id));
    } catch (e) {
      alert(e.message);
    }
    setRestoringCardId(null);
  }

  // Adds a pack to My Cards and plays the pack opening. set: { id, name, cards } (the word list's
  // activeSet, or one built for an assigned pack). Returns true when it was added.
  async function addPack(set) {
    if (!session) {
      alert(t("cardSets.signInToAdd"));
      return false;
    }
    if (!set) return false;
    setSavingDeck(true);
    let added = false;
    try {
      const { wordIds, ownedWordIds } = await api.addDeckToMyCards(set.id);
      setPackResult(packSummary(packWords(set.cards), ownedWordIds));
      // Every word of the deck is owned now.
      setActiveSet((current) => (current && current.id === set.id ? { ...current, ownedWordIds: wordIds } : current));
      await loadMyDecks();
      added = true;
    } catch (e) {
      alert(e.message);
    }
    setSavingDeck(false);
    return added;
  }

  // The word list's (and drill's) ＋ マイデッキに追加. From a 課題's 単語を見る, the クラス tab's progress and
  // dot reload afterwards, and the pack opening's 今すぐ復習する comes back to クラス.
  async function addDeck() {
    const fromClass = view === "wordList" && wordListFrom === "class";
    setPackFromClass(fromClass);
    const added = await addPack(activeSet);
    if (added && fromClass) {
      setAssignmentsVersion((v) => v + 1);
      api.fetchPendingAssignments().then(setPendingAssignments);
    }
    return added;
  }

  // クラス tab, 課題: ＋ マイデッキに追加 runs the same add (with the pack opening) for an assigned pack,
  // then the クラス tab reloads its progress and the dot is checked again. The tab stays on クラス.
  async function addAssignedPack(assignment) {
    if (addingAssignedDeckId) return;
    setAddingAssignedDeckId(assignment.deck_id);
    try {
      const words = await api.fetchDeckWords(assignment.deck_id);
      if (words.length === 0) throw new Error(t("cardSets.deckEmpty"));
      const set = { id: assignment.deck_id, name: assignment.deck_name, cards: buildCards(words), ownedWordIds: null };
      setActiveSet(set);
      setPackFromClass(true);
      if (await addPack(set)) {
        setAssignmentsVersion((v) => v + 1);
        api.fetchPendingAssignments().then(setPendingAssignments);
      }
    } catch (e) {
      alert(e.message);
    }
    setAddingAssignedDeckId(null);
  }

  // クラス tab, 課題: 単語を見る opens the pack's word list (no drill; back = クラスにもどる).
  function viewAssignedWords(assignment) {
    startDeck({ id: assignment.deck_id, name: assignment.deck_name }, "class");
  }

  // クラス tab, 課題: 復習する reviews this pack's due cards; leaving the review comes back to クラス.
  function reviewAssigned(assignment) {
    startReview({ id: assignment.deck_id, name: assignment.deck_name });
  }

  const closePack = useCallback(() => setPackResult(null), []);

  // Word list / pack opening: to the My Cards dashboard. cardSetsPath is kept, so the Card Sets
  // tab still comes back to the same deck list.
  function goToMyDeck() {
    const update = () => {
      setPackResult(null);
      setView("dashboard");
      setActiveTab("myCards");
      window.scrollTo(0, 0);
    };
    // From the pack opening (its own animation): instant, as before.
    if (packResult) update();
    else navigate("pop", update);
  }

  // Back buttons of the word list and Mastered, and leaving a review / drill: to the dashboard.
  // A review only crossfades (no slide), and only once it is closed, so it never meets the card flip.
  function backToDashboard() {
    // From a word list back to its pack list: the title morphs back into the pack row.
    const shared = view === "wordList" && activeSet
      ? { from: "[data-vt-pack-title]", to: `[data-vt-pack="${CSS.escape(String(activeSet.id))}"]`, name: "pack-title" }
      : null;
    navigate(view === "study" ? "fade" : "pop", () => setView("dashboard"), { shared });
  }

  // Pack opening: 今すぐ復習する reviews this pack's due cards (its new words are due at once).
  // The tab switches first, so leaving the review lands on My Cards (EXP, tickets); a pack added
  // from the クラス tab (課題) comes back to the クラス tab instead.
  function reviewPack() {
    if (!activeSet) return;
    setPackResult(null);
    if (!packFromClass) setActiveTab("myCards");
    startReview({ id: activeSet.id, name: activeSet.name });
  }

  async function removeDeck(deck) {
    if (!session) return;
    const single = deck.id === SINGLE_WORDS_DECK;
    const question = single
      ? t("myCards.removeSingleWordsConfirm", { n: singleWordCount, count: singleWordCount })
      : t("myCards.removeConfirm", { name: deck.name });
    if (!window.confirm(question)) return;
    setRemovingDeckId(deck.id);
    try {
      if (single) await api.removeSingleWords();
      else await api.removeDeckFromMyCards(deck.id);
    } catch (e) {
      alert(e.message);
    }
    await Promise.all([loadMyDecks(), loadDueRows(), loadStats()]);
    setRemovingDeckId(null);
    loadCourse();
  }

  // Each Card Sets screen starts at the top of the page. The school level is saved for next visit.
  function navigateCardSets(path) {
    if (path.level !== cardSetsPath.level) saveSchoolLevel(window.localStorage, path.level);
    const move = cardSetsMove(cardSetsPath, path, collectionsData);
    const update = () => {
      setCardSetsPath(path);
      window.scrollTo(0, 0);
    };
    if (move) navigate(move, update);
    else update();
  }

  // Each 先生 screen starts at the top of the page.
  function navigateTeacher(path) {
    setTeacherPath(path);
    window.scrollTo(0, 0);
  }

  // Part of the 先生 path that isn't a new screen (the school list's search, filter and sort): no scroll.
  const updateTeacherPath = useCallback((patch) => setTeacherPath((p) => ({ ...p, ...patch })), []);

  // Each Training screen starts at the top of the page.
  function navigateTraining(path) {
    const move = trainingMove(trainingPath, path);
    const update = () => {
      setTrainingPath(path);
      window.scrollTo(0, 0);
    };
    if (move) navigate(move, update);
    else update();
  }

  // A letter in ABCを書こう got all 4 boxes green: a ✓ on the grid at once, and saved on the account
  // (if saving fails, the ✓ only lasts for this visit).
  const letterSaves = useRef(new Set()); // letter saves still sending (a claim waits for them)
  const completeLetter = useCallback((letter) => {
    setTrainingDone((done) => (done.has(letter) ? done : new Set(done).add(letter)));
    const save = api.recordTrainingCompletion(letterPracticeId(letter)).catch((e) => console.error(e));
    letterSaves.current.add(save);
    save.finally(() => letterSaves.current.delete(save));
  }, []);

  // Opening the Training tab loads the saved progress and adds it to the ✓ marks (never removes
  // one, so a letter just completed stays even if its save hasn't finished).
  useEffect(() => {
    if (!userId || activeTab !== "training") return;
    let current = true;
    api.fetchTrainingProgress()
      .then((rows) => {
        if (!current) return;
        const saved = doneLettersFromProgress(rows);
        setTrainingDone((done) => (Array.from(saved).every((l) => done.has(l)) ? done : new Set([...done, ...saved])));
      })
      .catch((e) => console.error(e));
    api.fetchTrainingRewards().then((rewards) => { if (current) setTrainingRewards(rewards); });
    return () => { current = false; };
  }, [userId, activeTab]);

  // ガチャ券をもらう in ABCを書こう. Only the claim itself can fail on screen: the id is marked
  // claimed straight away (also when it was claimed before), then the gacha status is refreshed
  // on its own, so a failed refresh never looks like a failed claim.
  const claimAbcReward = useCallback((rewardId) => claimRewardSteps(rewardId, {
    pending: Array.from(letterSaves.current), // the 26th letter may still be saving
    claim: api.claimTrainingReward,
    markClaimed: (id) => setTrainingRewards((r) => new Set(r ?? []).add(id)),
    refresh: async () => setGacha(await api.fetchGachaStatus()),
  }), []);

  // ---- Practice games -------------------------------------------------------------------------
  // Words of My Deck (Random, 追加した単語) change when packs or words are added or removed.
  useEffect(() => { gameCache.clear(); }, [gameCache, myDecks, singleWordCount]);

  // The saved bests: loaded once per sign-in when games are first used, then kept up to date.
  function loadGameBests() {
    if (gameBests) return;
    api.fetchGameBests().then((rows) => setGameBests(rows));
  }
  const keepGameBest = useCallback((row) => {
    setGameBests((rows) => [...(rows || []).filter((r) => !(r.deck_id === row.deck_id && r.game === row.game)), row]);
  }, []);

  function openGameChooser(game) {
    loadGameBests();
    navigateTraining({ ...TRAINING_START, screen: "games-choose", game, tab: "mine", libPath: { screen: "hub", level: cardSetsPath.level } });
  }

  // Tick or untick a pack (My Packs, 追加した単語 or one found while browsing): 5 at most in all.
  function toggleGamePack(pack) {
    setGameChoice((c) => {
      if (c.ticked.some((p) => p.id === pack.id)) return { ticked: c.ticked.filter((p) => p.id !== pack.id) };
      if (c.ticked.length >= MAX_PACKS) return c;
      return { ticked: [...c.ticked, { id: pack.id, name: pack.name, source: pack.source ?? null }] };
    });
  }

  function playGame({ game, title, words, deckId }, from) {
    setGamePlay({ game, title, words, deckId, from, key: Date.now() });
    setGamePicker(null);
    setView("game");
    window.scrollTo(0, 0);
  }

  // スタート on 単語をえらぶ → the game's ready screen.
  function startGameFromChooser(game, { words, source }) {
    const single = !source.random && source.packs.length === 1 && source.packs[0].id !== SINGLE_WORDS_DECK ? source.packs[0] : null;
    const title = source.random ? t("games.source.random")
      : source.packs.length === 1 ? source.packs[0].name
      : t("games.source.mix", { n: source.packs.length, count: source.packs.length });
    playGame({ game, title, words, deckId: single?.id ?? null }, { view: "dashboard", tab: "training" });
  }

  // The game picker for one pack (its word list's ゲーム button, or its My Deck row).
  function openGamePicker(deck) {
    loadGameBests();
    setGamePicker({ deck: { id: deck.id, name: deck.name }, message: null, loading: false });
  }

  async function pickGameForPack(game) {
    const deck = gamePicker?.deck;
    if (!deck) return;
    setGamePicker((p) => ({ ...p, loading: true, message: null }));
    try {
      const words = await gameCache.pack(deck.id);
      if (!enoughWords(game, words)) {
        setGamePicker((p) => p && ({ ...p, loading: false, message: t("games.notEnough") }));
        return;
      }
      playGame({ game, title: deck.name, words, deckId: deck.id === SINGLE_WORDS_DECK ? null : deck.id }, { view, tab: activeTab });
    } catch (e) {
      console.error(e);
      setGamePicker((p) => p && ({ ...p, loading: false, message: t("games.loadFailed") }));
    }
  }

  function leaveGame() {
    const from = gamePlay?.from ?? { view: "dashboard", tab: activeTab };
    navigate("fade", () => {
      setGamePlay(null);
      setActiveTab(from.tab);
      setView(from.view);
      window.scrollTo(0, 0);
    });
  }

  // The ways out of the page ask first while the pack editor has something that isn't saved.
  const unlessUnsaved = (leave) => (...args) => (mayLeave() ? leave(...args) : undefined);

  // Tapping Card Sets (or Training, or 先生) while already on it goes back to its first screen.
  function changeTab(id) {
    if (!mayLeave()) return;
    const update = () => {
      if (id === "cardSets" && activeTab === "cardSets") setCardSetsPath((p) => ({ screen: "hub", level: p.level }));
      if (id === "training" && activeTab === "training") setTrainingPath(TRAINING_START);
      if (id === "teacher" && activeTab === "teacher") setTeacherPath((p) => ({ ...TEACHER_START, archived: p.archived }));
      setActiveTab(id);
    };
    const direction = tabDirection(tabs, activeTab, id);
    if (direction) navigate(direction, update);
    else if (id === activeTab && ((id === "cardSets" && cardSetsPath.screen !== "hub") || (id === "training" && trainingPath.screen !== "menu"))) navigate("pop", update);
    else update();
  }

  // The tall low-poly header is only on My Cards; other screens get the compact one.
  const bandHeader = !!session && view === "dashboard" && activeTab === "myCards";

  // Wide screens: My Cards uses the full column, study is 780 px, other screens 720 px (centered).
  const gachaView = view === "gacha" || view === "collection";
  const tabbedView = gachaView || view === "settings" || view === "stats" || view === "admin"; // full screens that keep the bottom tabs
  // Settings or stats opened during a review: the review is kept (hidden) underneath and comes back on 戻る.
  const reviewBehind = tabbedView && !gachaView && reviewKept(screens, !!activeSet);
  // The review fills exactly one screen (.study-page in index.css), so its buttons always fit; while
  // the typing box is open the page may grow, for the on-screen keyboard.
  const studyFit = !!session && (view === "study" || view === "game" || view === "live");
  const fill = studyFit ? "study-fill" : undefined;
  const tabs = isTeacher ? TEACHER_TABS : TABS;
  const tabDots = { class: pendingAssignments > 0 }; // an assigned pack not in My Deck yet
  const dueCounts = dueByDeck(dueRows); // due cards per pack (課題's 復習する)
  const teacherTab = view === "dashboard" && activeTab === "teacher";
  const contentWidth = !wide || bandHeader || teacherTab ? "none"
    : view === "stats" ? wideLayout.readWidth
    : tabbedView ? "none"
    : view === "study" || view === "live" ? wideLayout.studyWidth
    : view === "game" ? "none" : wideLayout.readWidth;

  // Signed out (or not known yet): the landing page, outside the app's shell (no header, tabs or column).
  const screen = authScreen({ authChecked, session, liveCode: session ? null : peekLiveCode(tabStorage()) });
  const pageBackground = <div className="app-backdrop" aria-hidden="true" />;
  if (screen === "wait") return pageBackground;
  const loginProps = {
    error: authErrorText(authError), notice: oauthNotice(oauthNoticeKind),
    onGoogleLogin: handleGoogleLogin, onPasswordLogin: handlePasswordLogin,
  };
  if (publicPage === "deleteAccount") {
    return (
      <LandingBoundary fallback={pageBackground}>
        <Suspense fallback={pageBackground}>
          <SignedOut mode="deleteAccount" lang={lang} onLangChange={changeLang} login={loginProps} signedIn={!!session} onStart={startDeleteFromPage} />
        </Suspense>
      </LandingBoundary>
    );
  }
  // /privacy and /terms (vercel.json rewrites them to the app): readable signed in or out.
  if (publicPage === "privacy" || publicPage === "terms") {
    return (
      <LandingBoundary fallback={pageBackground}>
        <Suspense fallback={pageBackground}>
          <SignedOut mode={publicPage} lang={lang} onLangChange={changeLang} />
        </Suspense>
      </LandingBoundary>
    );
  }
  if (screen !== "app") {
    return (
      <LandingBoundary fallback={pageBackground}>
        <Suspense fallback={pageBackground}>
          <SignedOut mode={screen} lang={lang} onLangChange={changeLang} login={loginProps} />
        </Suspense>
      </LandingBoundary>
    );
  }

  return (
    <div
      className={studyFit ? `study-page${studyTyping ? " study-typing" : ""}` : undefined}
      style={studyFit ? undefined : { minHeight: "100vh" }}
      data-page-space=""
      onClick={leaveOnEmptySpace}
    >
      {/* The theme's background (and backdrop) behind everything; see .app-backdrop in index.css. */}
      <div className="app-backdrop" aria-hidden="true" />
      <div className={fill} style={wide ? { ...wrap, maxWidth: wideLayout.maxWidth } : wrap} data-page-space="">
        <Header
          variant={bandHeader ? "band" : "compact"} user={session?.user} onSignOut={unlessUnsaved(handleLogout)} onHome={unlessUnsaved(leaveToHome)} wide={wide}
          gacha={gacha} pulseGacha={gachaPulse} onOpenGacha={unlessUnsaved(openGacha)}
          rank={rank} newTheme={hasNewTheme} onOpenStats={unlessUnsaved(openStats)} onOpenSettings={unlessUnsaved(openSettings)} onOpenHelp={() => setAboutOpen(true)}
          onOpenJoinClass={() => setJoinOpen(true)}
          onOpenLiveJoin={session ? unlessUnsaved(() => setLiveJoin({ code: "" })) : null}
          onReplayTour={session && !isTeacher ? replayTour : null}
          school={session ? {
            state: schoolMenuState(schoolStatus),
            pendingName: pendingSchoolName(schoolStatus),
            isPlatformAdmin: !!schoolStatus?.is_platform_admin,
            onRegister: () => setSignupOpen(true),
            onCancel: async () => { await api.cancelSchoolRequest(); refreshTeacherStatus(); },
            onAdmin: unlessUnsaved(() => { setView("admin"); window.scrollTo(0, 0); }),
          } : null}
          tight={studyFit && short}
          search={session && (
            <DictionarySearch
              wide={wide} index={dictIndex} failed={dictFailed} onNeedWords={loadDictionary} onPick={setDictWord}
              disabled={view === "study" && questionShowing}
            />
          )}
        />

        <div
          className={fill}
          data-page-space=""
          style={{
            position: "relative", marginTop: bandHeader ? -headerBand.overlap : 0,
            padding: `0 ${wide ? wideLayout.gutter : gutter}px ${studyFit ? "calc(12px + env(safe-area-inset-bottom))" : "60px"}`,
          }}
        >
          <div className={fill} style={{ maxWidth: contentWidth, width: "100%", margin: "0 auto" }} data-page-space="">
            {view === "dashboard" ? (
              <div style={{ paddingBottom: tabBarHeight + 32 }}>
                {activeTab === "myCards" && (
                  <MyCardsTab
                    decks={myDecks}
                    singleWordCount={singleWordCount}
                    dueRows={dueRows}
                    nextReview={dueRows.length === 0 ? nextReviewSummary(nextReview, now) : null}
                    stats={stats}
                    avatar={gacha?.equipped_avatar ?? null}
                    answerMode={answerMode}
                    onOpenCardSets={() => changeTab("cardSets")}
                    onAnswerModeChange={changeAnswerMode}
                    handwritingEnabled={HANDWRITING_ENABLED}
                    sessionSize={sessionSize}
                    onReview={startReview}
                    onOpenPlan={openPlan}
                    onOpenAbout={() => setAboutOpen(true)}
                    onRemove={removeDeck}
                    onOpenMastered={openMastered}
                    onOpenCollection={() => openCollection("dashboard")}
                    onOpenStats={openStats}
                    loading={loadingDeck}
                    removingDeckId={removingDeckId}
                    wide={wide}
                    onGames={GAMES_ENABLED ? openGamePicker : null}
                    collections={collectionsData}
                    textbooks={libraryData}
                    packSort={packSort}
                    onPackSort={changePackSort}
                    streak={studyDays?.userId === userId ? dashboardStreak(studyDays.days, jstDateKey(Date.now())) : null}
                    courseCard={(
                      <CourseCard
                        status={courseData}
                        note={courseNote}
                        busy={courseBusy}
                        error={courseError}
                        reviewed={reviewedOnce}
                        onLevelCheck={openLevelCheck}
                        onClose={closeCourseInvite}
                        onTour={isTeacher ? null : replayTour}
                        onAdd={(deckId) => addCoursePack(deckId).catch(() => {})}
                        onResume={toggleCoursePause}
                      />
                    )}
                  />
                )}
                {activeTab === "cardSets" && (
                  <CardSetsTab
                    textbooks={libraryData}
                    loading={loadingLibrary}
                    collections={collectionsData}
                    path={cardSetsPath}
                    onNavigate={navigateCardSets}
                    onOpenDeck={startDeck}
                    myDeckIds={myDeckIds}
                    disabled={loadingDeck}
                  />
                )}
                {activeTab === "training" && (
                  trainingPath.screen === "menu" ? (
                    <TrainingTab wide={wide} rewards={trainingRewards} onGame={openGameChooser} onOpen={(id) => { if (id === "abc") navigateTraining({ ...trainingPath, screen: "abc" }); }} />
                  ) : trainingPath.screen === "games-choose" ? (
                    <GameWordChooser
                      game={trainingPath.game}
                      myDecks={myDecks}
                      singleWordCount={singleWordCount}
                      ticked={gameChoice.ticked}
                      bests={bestsByDeck(gameBests, bestIdFor(trainingPath.game))}
                      cache={gameCache}
                      onToggle={toggleGamePack}
                      tab={trainingPath.tab}
                      onTab={(tab) => navigateTraining({ ...trainingPath, tab })}
                      libPath={trainingPath.libPath}
                      onLibNavigate={(libPath) => navigateTraining({ ...trainingPath, libPath })}
                      textbooks={libraryData}
                      collections={collectionsData}
                      loadingLibrary={loadingLibrary}
                      packSort={packSort}
                      onPackSort={changePackSort}
                      onStart={(picked) => startGameFromChooser(trainingPath.game, picked)}
                      onBack={() => navigateTraining(TRAINING_START)}
                      wide={wide}
                    />
                  ) : (
                    <AbcPractice path={trainingPath} onNavigate={navigateTraining} done={trainingDone} onComplete={completeLetter} rewards={trainingRewards} onClaimReward={claimAbcReward} onOpenGacha={openGacha} />
                  )
                )}
                {activeTab === "class" && (
                  <ClassTab
                    key={classTabKey}
                    classes={myClasses} selectedId={chosenClassId} onSelect={chooseClass} onJoin={() => setJoinOpen(true)} wide={wide}
                    assignmentsVersion={assignmentsVersion}
                    dueFor={(deckId) => dueCounts[deckId] || 0}
                    busyDeckId={addingAssignedDeckId}
                    onAddAssignment={addAssignedPack}
                    onReviewAssignment={reviewAssigned}
                    onViewAssignmentWords={viewAssignedWords}
                  />
                )}
                {activeTab === "teacher" && isTeacher && (
                  <TeacherArea
                    path={teacherPath} onNavigate={navigateTeacher} onPathChange={updateTeacherPath} wide={wide}
                    library={libraryData} collections={collectionsData} libraryLoading={loadingLibrary}
                    onOpenGuide={() => setAboutOpen("teacher")}
                  />
                )}
                <Tabs tabs={tabs} active={activeTab} onChange={changeTab} wide={wide} dots={tabDots} />
                {planOpen && <ReviewPlanSheet rows={planRows} now={now} onClose={closePlan} />}
                {/* Rank up: only on My Cards, never during a review (replaces the theme pop-up). */}
                {rankUpShown && (
                  <RankUpSheet view={rankUpShown} onUseTheme={chooseTheme} onEquip={equipFromRankUp} onClose={closeRankUp} />
                )}
                {/* New theme unlocked: only on My Cards, never during a review. */}
                {dashboardPopup === "onboarding" && (onboarding?.step ?? "welcome") === "welcome" && (
                  <WelcomeSheet onStart={() => setOnboarding({ step: "check", kind: "first_run" })} onClose={() => finishOnboarding("first_run")} />
                )}
                {dashboardPopup === "onboarding" && onboarding?.step === "check" && (
                  <LevelCheck
                    levels={courseLevels(collectionsData)}
                    loadQuestions={(levelId) => api.fetchPlacementQuestions(levelId, PLACEMENT.perLevel)}
                    onChoose={(levelId, placement) => chooseFromLevelCheck("first_run", levelId, placement)}
                    onLater={(placement) => laterFromLevelCheck("first_run", placement)}
                    onClose={() => finishOnboarding("first_run")}
                  />
                )}
                {dashboardPopup === "onboarding" && onboarding?.step === "tour" && myClasses !== null && (
                  <SpotlightTour steps={tourStepList} onDone={finishTour} />
                )}
                {tourRun && activeTab === "myCards" && myClasses !== null && (
                  <SpotlightTour steps={tourStepList} onDone={finishTour} />
                )}
                {dashboardPopup === "gachaHint" && (
                  <SpotlightTour steps={GACHA_HINT_STEPS} onDone={finishGachaHint} />
                )}
                {dashboardPopup === "onboarding" && onboarding?.step === "end" && (
                  <FirstReviewSheet onReview={() => { setOnboarding(null); startReview(); }} onLater={() => setOnboarding(null)} />
                )}
                {dashboardPopup === "courseOffer" && (
                  <CourseOfferSheet
                    pack={courseData.next.name}
                    onAdd={async () => { await addCoursePack(courseData.next.deck_id); setOfferClosedFor(courseData.next.deck_id); }}
                    onLater={() => setOfferClosedFor(courseData.next.deck_id)}
                  />
                )}
                {dashboardPopup === "themeUnlock" && (
                  <ThemeUnlockSheet item={unlock.theme} others={unlock.others} rank={rank} onUse={applyUnlockedTheme} onLater={markThemesSeen} />
                )}
              </div>
            ) : null}
            {session && tabbedView && (
              <div style={{ paddingBottom: tabBarHeight + 32 }}>
                {view === "admin" ? (
                  <AdminScreen onBack={() => { setView("dashboard"); window.scrollTo(0, 0); }} wide={wide} />
                ) : view === "stats" ? (
                  <StatsScreen data={statsData} error={statsError} today={jstDateKey(Date.now())} onBack={leaveScreenNow} masteredCount={stats?.levelCounts?.[MASTERED] ?? 0} wide={wide} />
                ) : view === "settings" ? (
                  <SettingsScreen
                    themes={themeItems}
                    themesFailed={themesFailed}
                    currentTheme={themeKey}
                    rank={rank}
                    onChooseTheme={(key) => chooseTheme(key).catch(() => {})}
                    themeError={themeError}
                    sessionSize={sessionSize}
                    onSessionSizeChange={changeSessionSize}
                    answerMode={answerMode}
                    onAnswerModeChange={changeAnswerMode}
                    handwritingEnabled={HANDWRITING_ENABLED}
                    reduceMotion={reduceMotion}
                    onReduceMotionChange={changeReduceMotion}
                    canSpeak={canSpeak}
                    autoPlay={autoPlay}
                    onAutoPlayChange={changeAutoPlay}
                    slowSpeech={slowSpeech}
                    onSlowSpeechChange={changeSlowSpeech}
                    sfx={sfxOn}
                    onSfxChange={changeSfx}
                    lang={lang}
                    onLangChange={changeLang}
                    classes={myClasses}
                    onJoinClass={() => setJoinOpen(true)}
                    course={courseData ? {
                      status: courseData,
                      busy: courseBusy,
                      error: courseError,
                      onChangeLevel: () => setLevelSheet({ confirm: true }),
                      onTogglePause: toggleCoursePause,
                      onLevelCheck: openLevelCheck,
                    } : null}
                    account={{
                      email: session?.user?.email ?? null,
                      teacher: isTeacherAccount({ isTeacher, schoolStatus }),
                      onDelete: () => setDeleteOpen(true),
                    }}
                    onBack={leaveScreenNow}
                    wide={wide}
                  />
                ) : view === "gacha" ? (
                  <GachaScreen
                    status={gacha}
                    pulling={pulling}
                    error={gachaError}
                    onPull={pullOnce}
                    onOpenCollection={() => openCollection("gacha")}
                    wide={wide}
                  />
                ) : (
                  <GachaCollection
                    rows={collection}
                    status={gacha}
                    equippingId={equippingId}
                    onEquip={equip}
                    from={collectionFrom}
                    onBack={() => leaveCollection()}
                    wide={wide}
                  />
                )}
                {/* Neither tab is highlighted on the gacha, settings and stats screens. */}
                <Tabs tabs={tabs} active={null} onChange={leaveGachaTo} wide={wide} dots={tabDots} />
                {reveal && (
                  <GachaReveal
                    key={revealKey}
                    result={reveal}
                    equipped={gacha?.equipped_avatar?.id === reveal.avatar.id}
                    equipping={equippingId != null}
                    pulling={pulling}
                    onEquip={equip}
                    onAgain={pullOnce}
                    onClose={() => setReveal(null)}
                  />
                )}
              </div>
            )}
            {session && (!tabbedView || reviewBehind) && view !== "dashboard" && (
              <div className={fill} style={reviewBehind ? { display: "none" } : undefined}>
                {/* The review and the games have their back button in their own top row. */}
                {view !== "study" && view !== "game" && view !== "live" && (
                  <div style={{ marginBottom: 14, textAlign: "left" }}>
                    <BackButton
                      label={view === "wordList" && wordListFrom === "class" ? t("common.backToClass")
                        : view === "wordList" && wordListFrom === "dictionary" ? t("settings.back")
                        : (view === "wordList" && pathTitle(cardSetsPath, libraryData, collectionsData)) || t("common.backToDashboard")}
                      onClick={view === "wordList" && wordListFrom === "dictionary" ? leaveDictionaryPack : backToDashboard}
                    />
                  </div>
                )}
                {view === "mastered" && (
                  <MasteredList cards={masteredCards} restoringId={restoringCardId} onRestore={restoreCard} />
                )}
                {activeSet && view === "wordList" && (
                  <WordList
                    key={activeSet.id}
                    activeSet={activeSet}
                    isAdded={myDeckIds.includes(activeSet.id)}
                    saving={savingDeck}
                    onAddDeck={addDeck}
                    onStart={() => beginSession(activeSet)}
                    onGoToMyDeck={goToMyDeck}
                    wide={wide}
                    speech={speech}
                    showDrill={wordListFrom !== "class"}
                    onGames={GAMES_ENABLED ? () => openGamePicker(activeSet) : null}
                  />
                )}
                {view === "live" && livePlay && (
                  <LivePlay
                    key={livePlay.key}
                    quizId={livePlay.quizId}
                    initial={livePlay.state}
                    wide={wide}
                    short={short}
                    onLeave={() => { setLivePlay(null); setView("dashboard"); }}
                  />
                )}
                {view === "game" && gamePlay && (
                  <GameScreen
                    key={gamePlay.key}
                    game={gamePlay.game}
                    title={gamePlay.title}
                    baseWords={gamePlay.words}
                    deckId={gamePlay.deckId}
                    bestFor={(id) => (gamePlay.deckId ? bestsByDeck(gameBests, id)[gamePlay.deckId] ?? null : null)}
                    speech={speech}
                    wide={wide}
                    sfx={sfxOn}
                    onSfxChange={changeSfx}
                    onBack={leaveGame}
                    onSaved={keepGameBest}
                  />
                )}
                {activeSet && (view === "study" || reviewBehind) && (
                  <StudySession
                    key={sessionKey}
                    activeSet={activeSet}
                    isAdded={myDeckIds.includes(activeSet.id)}
                    saving={savingDeck}
                    onAddDeck={addDeck}
                    onBack={backToDashboard}
                    countMoreDue={countMoreDue}
                    onContinue={continueReview}
                    continuing={loadingDeck}
                    sessionSize={sessionSize}
                    answerMode={answerMode}
                    onAnswerModeChange={changeAnswerMode}
                    wide={wide}
                    sideChip={sideChip}
                    speech={speech}
                    onAutoPlayChange={changeAutoPlay}
                    sfx={sfxOn}
                    onSfxChange={changeSfx}
                    fit={studyFit}
                    short={short}
                    onTypingOpen={setStudyTyping}
                    onQuestionShowing={setQuestionShowing}
                    launch={sessionLaunch}
                    launchAvatar={gacha?.equipped_avatar ?? null}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      {/* ゲームで練習 for one pack (its word list's ゲーム button or its My Deck row). */}
      {gamePicker && (
        <GamePickerSheet
          deckName={gamePicker.deck.name}
          message={gamePicker.message}
          loading={gamePicker.loading}
          onPick={pickGameForPack}
          onClose={() => setGamePicker(null)}
        />
      )}
      {/* 使い方 can be opened from the account menu on any screen. */}
      {aboutOpen && <AboutSheet onClose={closeAbout} sessionSize={sessionSize} isTeacher={isTeacher} focus={aboutOpen === "teacher" ? "teacher" : null} />}
      {session && signupOpen && (
        <TeacherSignupSheet onClose={() => setSignupOpen(false)} onFinished={refreshTeacherStatus} />
      )}
      {session && levelCheckOpen && onboarding.step === "check" && (
        <LevelCheck
          levels={courseLevels(collectionsData)}
          loadQuestions={(levelId) => api.fetchPlacementQuestions(levelId, PLACEMENT.perLevel)}
          onChoose={(levelId, placement) => chooseFromLevelCheck(onboarding.kind, levelId, placement)}
          onLater={(placement) => laterFromLevelCheck(onboarding.kind, placement)}
          onClose={() => finishOnboarding(onboarding.kind)}
        />
      )}
      {session && levelSheet && (
        <CourseLevelSheet
          levels={courseLevels(collectionsData)}
          currentId={courseData?.level?.id ?? null}
          confirm={levelSheet.confirm}
          onChoose={startCourseAt}
          onClose={() => setLevelSheet(null)}
        />
      )}
      {session && deleteOpen && (
        <DeleteAccountSheet
          counts={{
            cards: stats?.levelCounts ? stats.levelCounts.reduce((a, b) => a + b, 0) : null,
            rank: stats?.playerRank ?? null,
            avatars: gacha?.owned ?? null,
          }}
          inClass={Array.isArray(myClasses) && myClasses.length > 0}
          teacher={isTeacherAccount({ isTeacher, schoolStatus })}
          onDelete={deleteAccount}
          onDeleted={accountDeleted}
          onClose={() => setDeleteOpen(false)}
        />
      )}
      {session && joinOpen && (
        <JoinClassSheet onClose={() => setJoinOpen(false)} onJoined={(joined) => { if (joined?.id) chooseClass(joined.id); loadMyClasses(); }} />
      )}
      {session && liveJoin && (
        <LiveJoinSheet
          initialCode={liveJoin.code}
          onClose={() => { clearLiveCode(tabStorage()); setLiveJoin(null); }}
          onJoined={({ quizId, state }) => {
            clearLiveCode(tabStorage());
            setLiveJoin(null);
            setLivePlay({ quizId, state, key: Date.now() });
            setView("live");
            window.scrollTo(0, 0);
          }}
        />
      )}
      {showRosterJoin && <RosterJoinPopup state={rosterJoinState} onNext={nextRosterJoin} onSaveNickname={saveRosterNickname} />}
      {showClassInvite && (
        <ClassInvitePopup
          key={currentInvite.id} invite={currentInvite}
          onAccept={acceptInvite} onDecline={declineInvite} onDismiss={(invite) => dropInvite(invite.id)}
        />
      )}
      {session && recordToast && <Toast key={recordToast.id} text={t(recordToast.key)} border={colors.gold} />}
      {showAwards && <AwardPopup awards={awardRows} onGacha={() => closeAwards(true)} onClose={() => closeAwards(false)} />}
      {session && dictWord && (
        <WordSheet
          key={dictWord.id}
          word={dictWord}
          index={dictIndex}
          textbooks={libraryData}
          collections={collectionsData}
          userId={session.user.id}
          inReview={!!activeSet && (view === "study" || reviewBehind)}
          speech={speech}
          onOpenPack={openPackFromDictionary}
          onChanged={() => { loadMyDecks(); loadDueRows(); loadStats(); }}
          onClose={() => setDictWord(null)}
        />
      )}
      {packResult && (
        <PackOpening
          summary={packResult} onClose={closePack} onReview={reviewPack} onGoToMyDeck={goToMyDeck}
          onContinue={onboarding?.kind === "first_run" ? closePack : null}
        />
      )}
    </div>
  );
}

export default App;
