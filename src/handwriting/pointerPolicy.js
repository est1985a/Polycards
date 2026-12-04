// Which pointer may write in a letter box (pure rules, plus the device's "pen seen" flag).
//
// Until a real pen (pointerType "pen") has written on this device, a finger, a rubber-tip touch pen
// and a mouse all write, so Polyvo works on phones, PCs and iPads without a pen. Once a pen has
// written in any letter box, the device remembers it (localStorage) and a touch only selects the box
// again, so a resting palm never writes. A mouse always writes (a mouse is never a palm).
// Settings can clear the flag (指でも書けるようにする); a pen used again sets it again.

export const PEN_SEEN_KEY = "polycards.penSeen";

let penSeen = null; // null = not read from storage yet

// The device's flag. Read from storage once, then kept here, so a box already on screen sees a change at once.
export function loadPenSeen() {
  if (penSeen !== null) return penSeen;
  penSeen = false;
  try {
    penSeen = globalThis.localStorage?.getItem(PEN_SEEN_KEY) === "1";
  } catch {
    // storage blocked: no pen seen yet
  }
  return penSeen;
}

// A pen has written: from now on touch only selects (this visit even if storage fails).
export function markPenSeen() {
  if (penSeen === true) return;
  penSeen = true;
  try {
    globalThis.localStorage?.setItem(PEN_SEEN_KEY, "1");
  } catch {
    // storage blocked: the flag still holds until the page is reloaded
  }
}

// Settings' 指でも書けるようにする: fingers write again until a pen is used again.
export function clearPenSeen() {
  penSeen = false;
  try {
    globalThis.localStorage?.removeItem(PEN_SEEN_KEY);
  } catch {
    // storage blocked
  }
}

export function resetPenSeenForTests() {
  penSeen = null;
}

// May this pointer write? → { draw, reason } (the reason is shown by the pen debug overlay, ?debugpen=1)
// allowAnyPointer: the /hw-test page's switch, "always draw with anything".
export function canDrawWith({ pointerType, penSeen: seen, allowAnyPointer = false }) {
  if (allowAnyPointer) return { draw: true, reason: "any pointer allowed (test page)" };
  if (pointerType === "pen") return { draw: true, reason: "pen" };
  if (pointerType === "mouse") return { draw: true, reason: "mouse draws (a mouse is never a palm)" };
  if (!seen) return { draw: true, reason: "touch draws: no pen seen yet" };
  return { draw: false, reason: "pen seen on this device: touch selects" };
}

// A tiny touch / mouse tap on a box that wasn't selected only selects it (for 消す), so a student
// fixing a box on a phone doesn't leave a dot. A tap on the selected box still draws (i / j dots:
// the stem selects the box first). A pen always draws.
export const TAP_MAX_POINTS = 4;
export const TAP_MAX_MOVE = 6; // CSS px, the stroke's widest extent

export function isSelectTap({ pointerType, wasSelected, stroke }) {
  if (pointerType === "pen" || wasSelected || !stroke?.length) return false;
  if (stroke.length > TAP_MAX_POINTS) return false;
  const xs = stroke.map((p) => p.x), ys = stroke.map((p) => p.y);
  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) <= TAP_MAX_MOVE;
}

// A pen starting in one box drops the touch strokes in progress in every other box (a palm resting
// on box A while the pen writes in box B, on a device that hadn't seen a pen yet).
const touchDroppers = new Set();

export function onPenStart(dropTouch) {
  touchDroppers.add(dropTouch);
  return () => touchDroppers.delete(dropTouch);
}

export function penStarted(except) {
  for (const drop of touchDroppers) if (drop !== except) drop();
}
