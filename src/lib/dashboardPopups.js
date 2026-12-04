// Which pop-up the dashboard shows right now. Only one at a time, in a fixed order, and none while
// something else is open (review plan, About, pack opening, join / sign-up / live-join sheets, the
// course level picker, the level check or a tour the student started) or away from the dashboard. Pure, so the order is tested in one place (dashboardPopups.test.js).
//
// Order: roster join → class invite (参加しますか？, Schools Phase 2; any tab) → (My Cards tab only) the first-run flow → awards → (My Cards tab only)
// rank-up → theme unlock → course offer → the gacha hint. The first-run flow waits for the roster join (the class
// nickname) and everything else waits for the first-run flow.
// Each name in DASHBOARD_POPUPS is a flag saying whether that pop-up has something to show.

export const DASHBOARD_POPUPS = ["rosterJoin", "classInvite", "onboarding", "awards", "rankUp", "themeUnlock", "courseOffer", "gachaHint"];

// Pop-ups that only show on the My Cards tab.
const MY_CARDS_ONLY = new Set(["onboarding", "rankUp", "themeUnlock", "courseOffer", "gachaHint"]);

export function dashboardBlocked(s) {
  return !s.signedIn || s.view !== "dashboard"
    || !!(s.planOpen || s.aboutOpen || s.packResult || s.joinOpen || s.signupOpen || s.liveJoin || s.levelSheet);
}

export function pickDashboardPopup(s) {
  if (dashboardBlocked(s)) return null;
  for (const name of DASHBOARD_POPUPS) {
    if (!s[name]) continue;
    if (MY_CARDS_ONLY.has(name) && s.activeTab !== "myCards") continue;
    return name;
  }
  return null;
}
