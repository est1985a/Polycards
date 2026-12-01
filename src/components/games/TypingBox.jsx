import { colors, fontDisplay } from '../../styles/theme';
import { isImeKey } from '../../lib/dictionary';

// The games' English typing box (Word Rain, 穴うめ). inputRef: GameScreen focuses it inside the
// スタート tap so the iPad keyboard opens. onEnter(): Enter pressed (never the Enter that only
// confirms Japanese input). readOnly keeps the box (and the keyboard) while an answer shows.
export default function TypingBox({ inputRef, value, onChange, onEnter, placeholder, readOnly = false }) {
  function onKeyDown(e) {
    if (e.key !== "Enter" || isImeKey(e.nativeEvent ?? e)) return;
    e.preventDefault();
    onEnter();
  }
  return (
    <input
      ref={inputRef}
      value={value}
      readOnly={readOnly}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      aria-label={placeholder}
      autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} lang="en" enterKeyHint="enter"
      style={{
        width: "100%", boxSizing: "border-box", minHeight: 56, padding: "10px 16px", borderRadius: 16,
        fontFamily: fontDisplay, fontSize: 22, fontWeight: 700, color: colors.text, background: colors.surface,
        border: `2px solid ${colors.accent}`, outline: "none",
      }}
    />
  );
}
