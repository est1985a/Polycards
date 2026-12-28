// "You have unsaved changes": one screen at a time (the school pack editor) may say so, and App asks
// before every way out of it (tabs, the logo, settings, stats, gacha, a pack from the dictionary …).
let question = null; // () => the text to ask with, or null when nothing would be lost

// Called by the screen when it opens; returns the clean-up. ask(): the question, or null.
export function setLeaveGuard(ask) {
  question = ask;
  return () => { if (question === ask) question = null; };
}

// May the app leave the screen now? Asks only when something would be lost.
export function mayLeave(confirm = (text) => window.confirm(text)) {
  const text = question?.() ?? null;
  return text === null || confirm(text) === true;
}
