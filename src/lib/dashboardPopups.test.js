import { describe, it, expect } from "vitest";
import { pickDashboardPopup, DASHBOARD_POPUPS } from "./dashboardPopups.js";

const base = { signedIn: true, view: "dashboard", activeTab: "myCards" };
const all = { rosterJoin: true, awards: true, rankUp: true, themeUnlock: true, courseOffer: true };

describe("pickDashboardPopup", () => {
  it("shows nothing when nothing is waiting", () => {
    expect(pickDashboardPopup(base)).toBe(null);
  });

  it("keeps the order roster join → awards → rank-up → theme unlock", () => {
    expect(pickDashboardPopup({ ...base, ...all })).toBe("rosterJoin");
    expect(pickDashboardPopup({ ...base, ...all, rosterJoin: false })).toBe("awards");
    expect(pickDashboardPopup({ ...base, rankUp: true, themeUnlock: true })).toBe("rankUp");
    expect(pickDashboardPopup({ ...base, themeUnlock: true, courseOffer: true })).toBe("themeUnlock");
    expect(pickDashboardPopup({ ...base, courseOffer: true })).toBe("courseOffer");
  });

  it("never returns two at once: every subset gives exactly one name (or none)", () => {
    const n = DASHBOARD_POPUPS.length;
    for (let mask = 0; mask < 1 << n; mask++) {
      const waiting = Object.fromEntries(DASHBOARD_POPUPS.map((p, i) => [p, !!(mask & (1 << i))]));
      const got = pickDashboardPopup({ ...base, ...waiting });
      const first = DASHBOARD_POPUPS.find((p) => waiting[p]) ?? null;
      expect(got).toBe(first);
    }
  });

  it("the course offer waits for every other pop-up", () => {
    for (const other of ["rosterJoin", "awards", "rankUp", "themeUnlock"]) {
      expect(pickDashboardPopup({ ...base, courseOffer: true, [other]: true })).toBe(other);
    }
  });

  it("roster join and awards show on any tab; rank-up, themes and the course offer only on My Cards", () => {
    const other = { ...base, activeTab: "cardSets" };
    expect(pickDashboardPopup({ ...other, rosterJoin: true })).toBe("rosterJoin");
    expect(pickDashboardPopup({ ...other, awards: true })).toBe("awards");
    expect(pickDashboardPopup({ ...other, rankUp: true })).toBe(null);
    expect(pickDashboardPopup({ ...other, themeUnlock: true })).toBe(null);
    expect(pickDashboardPopup({ ...other, courseOffer: true })).toBe(null);
  });

  it("shows nothing while something else is open or away from the dashboard", () => {
    for (const key of ["planOpen", "aboutOpen", "packResult", "joinOpen", "signupOpen", "liveJoin", "levelSheet"]) {
      expect(pickDashboardPopup({ ...base, ...all, [key]: true })).toBe(null);
    }
    expect(pickDashboardPopup({ ...base, ...all, view: "study" })).toBe(null);
    expect(pickDashboardPopup({ ...base, ...all, signedIn: false })).toBe(null);
  });
});
