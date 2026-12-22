// The hint under the review's / games' sound switches (SoundToggles.jsx): how long it shows and
// which text it uses (pure).
export const SOUND_HINT_MS = 1500;

export function soundHintKey(which, on) {
  if (which === "autoPlay") return on ? "review.autoPlayOn" : "review.autoPlayOff";
  return on ? "review.sfxOn" : "review.sfxOff";
}
