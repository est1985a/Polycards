import { useState } from 'react';
import { colors, fontDisplay, btnPrimary, btnGhost } from '../styles/theme';
import { levelKey } from '../lib/course';
import { localName } from '../lib/library';
import SheetFrame from './SheetFrame';
import { t, getLang } from '../i18n';

const rowStyle = {
  width: "100%", minHeight: 64, display: "grid", gap: 2, textAlign: "left", padding: "10px 14px",
  borderRadius: 14, background: colors.surface2, color: colors.text, cursor: "pointer",
};

// One button per course level. levels = courseLevels(); currentId: the level now (a 現在 tag);
// recommendedId: the level check's pick (おすすめ tag).
export function LevelList({ levels, currentId = null, recommendedId = null, onPick, disabled = false }) {
  const lang = getLang();
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {levels.map((level) => {
        const key = levelKey(level.index);
        const tag = level.id === recommendedId ? t("course.recommended") : level.id === currentId ? t("course.currentLevel") : "";
        return (
          <button
            key={level.id}
            onClick={() => onPick(level)}
            disabled={disabled}
            aria-current={level.id === currentId ? "true" : undefined}
            style={{ ...rowStyle, border: `2px solid ${level.id === recommendedId ? colors.accent : colors.line}` }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 17, fontWeight: 700 }}>{localName(level.name, lang)}</span>
              {tag && (
                <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 8px", borderRadius: 999, background: colors.accent, color: colors.accentInk }}>{tag}</span>
              )}
              <span style={{ marginLeft: "auto", fontFamily: fontDisplay, fontSize: 13, color: colors.muted }}>
                {t("course.packCount", { n: level.packCount, count: level.packCount })}
              </span>
            </span>
            {key && <span style={{ fontSize: 13, color: colors.muted }}>{t(`course.levelDesc.${key}`)}</span>}
          </button>
        );
      })}
    </div>
  );
}

// レベルを選ぶ: pick one of the levels. confirm: ask before starting (Settings → レベルを変える,
// when a course is already running). onChoose(levelId) returns a promise; a failure shows here.
export default function CourseLevelSheet({ levels, currentId = null, recommendedId = null, confirm = false, onChoose, onClose }) {
  const [asking, setAsking] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lang = getLang();

  async function choose(level) {
    setBusy(true); setError("");
    try {
      await onChoose(level.id);
    } catch (e) {
      setError(e.message || t("errors.courseFailed"));
      setBusy(false);
    }
  }

  return (
    <SheetFrame titleId="course-level-title" title={t("course.levelSheetTitle")} onClose={onClose}>
      <div style={{ display: "grid", gap: 12, paddingBottom: 8 }}>
        {asking ? (
          <div style={{ display: "grid", gap: 12 }}>
            <p style={{ margin: 0, fontSize: 15, color: colors.text }}>{t("course.changeConfirm", { level: localName(asking.name, lang) })}</p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button onClick={() => setAsking(null)} disabled={busy} style={{ ...btnGhost, minHeight: 44, padding: "0 16px" }}>{t("common.cancel")}</button>
              <button onClick={() => choose(asking)} disabled={busy} style={{ ...btnPrimary, minHeight: 44, padding: "0 16px" }}>{t("course.startLevel")}</button>
            </div>
          </div>
        ) : (
          <LevelList levels={levels} currentId={currentId} recommendedId={recommendedId} disabled={busy}
            onPick={(level) => (confirm && currentId ? setAsking(level) : choose(level))} />
        )}
        {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: colors.danger }}>{error}</p>}
      </div>
    </SheetFrame>
  );
}
