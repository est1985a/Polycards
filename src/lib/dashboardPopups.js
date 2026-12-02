// Which pop-up the dashboard shows right now. Only one at a time, in a fixed order, and none while
// something else is open (review plan, About, pack opening, join / sign-up / live-join sheets) or
// away from the dashboard. Pure, so the order is tested in one place (dashboardPopups.test.js).
//
// Order: roster join → awards → (My Cards tab only) rank-up → theme unlock.
// `rosterJoin`, `awards`, `rankUp` and `themeUnlock` say whether each has something to show.

export const DASHBOARD_POPUPS = ["rosterJoin", "awards", "rankUp", "themeUnlock"];

// Pop-ups that only show on the My Cards tab.
const MY_CARDS_ONLY = new Set(["rankUp", "themeUnlock"]);

export function dashboardBlocked(s) {
  return !s.signedIn || s.view !== "dashboard"
    || !!(s.planOpen || s.aboutOpen || s.packResult || s.joinOpen || s.signupOpen || s.liveJoin);
}

export function pickDashboardPopup(s) {
  if (dashboardBlocked(s)) return null;
  for (const name of DASHBOARD_POPUPS) {
    if (!s[name]) continue;
    if (MY_CARDS_ONLY.has(name) && s.activeTab !== "myCards") return null;
    return name;
  }
  return null;
}
