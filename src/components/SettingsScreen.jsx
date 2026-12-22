import { useState } from 'react';
import { colors, fontDisplay, fontBody, panel, btnGhost } from '../styles/theme';
import { TeacherDeleteNote } from './DeleteAccountSheet';
import { StickyBackButton } from './BackButton';
import { SESSION_SIZES } from '../lib/srs';
import { isUnlocked, unlockLabel } from '../lib/themeUnlocks';
import { AnswerModeSwitch } from './MyCardsTab';
import ThemePreview from './ThemePreview';
import ToggleSwitch from './ToggleSwitch';
import { localName } from '../lib/library';
import { nextPackPercent } from '../lib/course';
import { t, tx, getLang } from '../i18n';
import LegalLinks from './LegalLinks';
import { clearPenSeen, loadPenSeen } from '../handwriting/pointerPolicy.js';

// Round badge in the bottom-right corner of a theme tile: a check (selected) or a lock (locked).
function TileBadge({ kind }) {
  const selected = kind === "check";
  return (
    <span
      data-badge={kind}
      aria-hidden="true"
      style={{
        position: "absolute", right: 8, bottom: 8, width: 28, height: 28, borderRadius: "50%", boxSizing: "border-box",
        display: "flex", alignItems: "center", justifyContent: "center",
        background: selected ? colors.accent : colors.surface2, color: selected ? colors.accentInk : colors.muted,
        border: `2px solid ${selected ? colors.accent : colors.line}`,
      }}
    >
      {selected ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
      )}
    </span>
  );
}

// One theme: the live preview, the name and when it unlocks. Locked tiles do nothing but ask
// the screen to show ランク N になると使えます. rank null (still loading): no status line, no lock,
// and the tile can't be tapped yet, so nothing flashes as locked.
export function ThemeTile({ item, rank, selected, onChoose, onLocked }) {
  const pending = rank == null;
  const locked = !pending && !isUnlocked(item, rank);
  return (
    <button
      onClick={() => (locked ? onLocked(item) : onChoose(item.key))}
      disabled={pending}
      aria-pressed={selected}
      aria-disabled={locked || undefined}
      aria-label={pending ? item.name : t("themes.tileLabel", { name: item.name, status: unlockLabel(item, rank) })}
      data-theme-key={item.key}
      style={{
        position: "relative", display: "grid", gap: 6, alignContent: "start", padding: 8, minWidth: 0,
        background: colors.surface, border: `2px solid ${selected ? colors.accent : colors.line}`, borderRadius: 18,
        boxShadow: selected ? `0 0 0 2px ${colors.accent}` : "none",
        textAlign: "left", fontFamily: fontBody, color: colors.text, cursor: locked || pending ? "default" : "pointer",
      }}
    >
      <ThemePreview theme={item.theme} rank={rank} locked={locked} radius={12} />
      <span style={{ padding: "2px 34px 0 4px", fontFamily: fontDisplay, fontWeight: 700, fontSize: 15, lineHeight: 1.2 }}>{item.name}</span>
      {!pending && <span style={{ padding: "0 34px 2px 4px", fontSize: 12, color: colors.muted }}>{unlockLabel(item, rank)}</span>}
      {selected && <TileBadge kind="check" />}
      {locked && <TileBadge kind="lock" />}
    </button>
  );
}

// 1回の枚数: 10枚 / 20枚 / 30枚, same look as the 答え方 switch.
export function SessionSizeSwitch({ size, onChange }) {
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <span style={{ fontSize: 15, fontWeight: 700, color: colors.text }}>{t("settings.sessionSize")}</span>
      <div
        role="group"
        aria-label={t("settings.sessionSize")}
        style={{ display: "flex", gap: 4, padding: 4, borderRadius: 999, background: colors.surface, border: `2px solid ${colors.line}` }}
      >
        {SESSION_SIZES.map((n) => {
          const selected = n === size;
          return (
            <button
              key={n}
              onClick={() => onChange(n)}
              aria-pressed={selected}
              style={{
                flex: 1, minWidth: 0, minHeight: 44, padding: "0 8px", borderRadius: 999, border: "none",
                background: selected ? colors.accent : "transparent", color: selected ? colors.accentInk : colors.muted,
                fontFamily: fontBody, fontWeight: 700, fontSize: 15, whiteSpace: "nowrap", cursor: "pointer",
              }}
            >
              {tx("settings.sessionSizeOption", { n: <span style={{ fontFamily: fontDisplay }}>{n}</span>, count: n })}
            </button>
          );
        })}
      </div>
      <span style={{ fontSize: 12, color: colors.muted }}>{t("settings.sessionSizeNote")}</span>
    </div>
  );
}

// 言語 / Language: 日本語 / English. The label and both choices are the same in every language,
// so a student can always find the way back.
export function LanguageSwitch({ lang, onChange }) {
  const choices = [["ja", t("settings.languageJa")], ["en", t("settings.languageEn")]];
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <span style={{ fontSize: 15, fontWeight: 700, color: colors.text }}>{t("settings.language")}</span>
      <div
        role="group"
        aria-label={t("settings.language")}
        style={{ display: "flex", gap: 4, padding: 4, borderRadius: 999, background: colors.surface, border: `2px solid ${colors.line}` }}
      >
        {choices.map(([code, label]) => {
          const selected = code === lang;
          return (
            <button
              key={code}
              lang={code}
              onClick={() => onChange(code)}
              aria-pressed={selected}
              style={{
                flex: 1, minWidth: 0, minHeight: 44, padding: "0 8px", borderRadius: 999, border: "none",
                background: selected ? colors.accent : "transparent", color: selected ? colors.accentInk : colors.muted,
                fontFamily: fontBody, fontWeight: 700, fontSize: 15, whiteSpace: "nowrap", cursor: "pointer",
              }}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section style={{ ...panel, display: "grid", gap: 14 }}>
      <h3 style={{ margin: 0, fontFamily: fontDisplay, fontSize: 18, fontWeight: 700, color: colors.text }}>{title}</h3>
      {children}
    </section>
  );
}

// One on/off setting: the label and switch in a 44 px row, with a small note under it.
function SwitchRow({ label, note, on, onChange }) {
  return (
    <div style={{ display: "grid", gap: 4 }}>
      <button
        role="switch"
        aria-checked={on}
        onClick={() => onChange(!on)}
        style={{
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44, width: "100%",
          padding: 0, background: "transparent", border: "none", cursor: "pointer",
          fontFamily: fontBody, fontSize: 15, fontWeight: 700, color: colors.text, textAlign: "left",
        }}
      >
        <span>{label}</span>
        <ToggleSwitch on={on} />
      </button>
      <span style={{ fontSize: 12, color: colors.muted }}>{note}</span>
    </div>
  );
}

// クラス: the classes the student is in (names only, from my_classes()) and クラスに参加.
// classes: null while loading, "failed" if they couldn't be read, else [{ id, name }].
function ClassesSection({ classes, onJoinClass }) {
  return (
    <Section title={t("settings.classes")}>
      {classes === null ? (
        <div style={{ fontSize: 14, color: colors.muted }}>{t("common.loading")}</div>
      ) : classes === "failed" ? (
        <div role="alert" style={{ fontSize: 14, color: colors.danger }}>{t("settings.classesFailed")}</div>
      ) : classes.length === 0 ? (
        <div style={{ fontSize: 14, color: colors.muted }}>{t("settings.noClasses")}</div>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexWrap: "wrap", gap: 8 }}>
          {classes.map((c) => (
            <li key={c.id} style={{ fontSize: 15, fontWeight: 700, padding: "6px 14px", borderRadius: 999, background: colors.surface2, color: colors.text, overflowWrap: "anywhere" }}>
              {c.name}
            </li>
          ))}
        </ul>
      )}
      <div>
        <button onClick={onJoinClass} style={{ ...btnGhost, minHeight: 44 }}>{t("menu.joinClass")}</button>
      </div>
    </Section>
  );
}

// 指でも書けるようにする: shown only on a device where a pen has written in a letter box (from then
// on a finger only selects a box, so a palm never writes). Clears that device flag, so fingers write
// again until a pen is used again (pointerPolicy.js). Device only, never saved on the account.
export function PenResetRow({ penSeen = loadPenSeen(), onReset = clearPenSeen }) {
  const [state, setState] = useState(penSeen ? "seen" : "hidden");
  if (state === "hidden") return null;
  if (state === "done") {
    return <div role="status" style={{ fontSize: 14, color: colors.muted }}>{t("settings.penResetDone")}</div>;
  }
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <div>
        <button onClick={() => { onReset(); setState("done"); }} style={{ ...btnGhost, minHeight: 44 }}>
          {t("settings.penReset")}
        </button>
      </div>
      <div style={{ fontSize: 13, color: colors.muted }}>{t("settings.penResetNote")}</div>
    </div>
  );
}

// コース: the course now (level, pack, progress) and レベルを変える / 一時停止・再開 /
// レベルチェックをもう一度. course = { status (course_status()), onChangeLevel, onTogglePause,
// onLevelCheck, busy, error } or null (no course feature: the section is hidden). Leaving or
// changing a course never removes cards or packs.
export function CourseSection({ course }) {
  const status = course?.status;
  if (!status) return null;
  const level = status.level;
  const current = status.current;
  return (
    <Section title={t("settings.course")}>
      {level ? (
        <div style={{ display: "grid", gap: 4 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: colors.text }}>
            {localName(level.name, getLang())}
            {status.paused && <span style={{ marginLeft: 8, fontSize: 13, color: colors.muted }}>{t("course.paused")}</span>}
          </div>
          {current && (
            <div style={{ fontSize: 14, color: colors.muted }}>
              {t("course.packPosition", { pack: current.name, total: level.pack_count })}
              {!status.complete && <> · {t("course.toNext", { n: nextPackPercent(status.ready_share) })}</>}
            </div>
          )}
          {status.complete && <div style={{ fontSize: 14, color: colors.gold }}>{t("course.complete")}</div>}
        </div>
      ) : (
        <div style={{ fontSize: 14, color: colors.muted }}>{t("settings.courseNone")}</div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button onClick={course.onChangeLevel} disabled={course.busy} style={{ ...btnGhost, minHeight: 44 }}>
          {level ? t("settings.courseChangeLevel") : t("settings.courseChooseLevel")}
        </button>
        {level && (
          <button onClick={course.onTogglePause} disabled={course.busy} style={{ ...btnGhost, minHeight: 44 }}>
            {status.paused ? t("course.resume") : t("settings.coursePause")}
          </button>
        )}
        <button onClick={course.onLevelCheck} disabled={course.busy} style={{ ...btnGhost, minHeight: 44 }}>
          {status.placement || level ? t("settings.courseRetest") : t("course.levelCheck")}
        </button>
      </div>
      <span style={{ fontSize: 12, color: colors.muted }}>{t("settings.courseNote")}</span>
      {course.error && <div role="alert" style={{ fontSize: 14, color: colors.danger }}>{course.error}</div>}
    </Section>
  );
}

// アカウント: the signed-in email and アカウントを削除 (students), or the teacher note (teachers and
// admins delete their account by email). account = { email, teacher, onDelete } or null (hidden).
export function AccountSection({ account }) {
  if (!account) return null;
  return (
    <Section title={t("settings.account")}>
      {account.email && (
        <div data-account-email="" style={{ fontSize: 13, color: colors.muted, overflowWrap: "anywhere" }}>{account.email}</div>
      )}
      <LegalLinks style={{ marginLeft: -4 }} from="settings" />
      {account.teacher ? (
        <TeacherDeleteNote />
      ) : (
        <div>
          <button
            type="button"
            onClick={account.onDelete}
            data-delete-account=""
            style={{ ...btnGhost, minHeight: 44, color: colors.danger, border: `2px solid ${colors.danger}` }}
          >
            {t("account.delete")}
          </button>
        </div>
      )}
    </Section>
  );
}

// 設定 screen (view "settings" in App.jsx).
// themes: themeList() rows (null while loading); themesFailed: theme_unlocks couldn't be read (then
// themes holds only Midnight). currentTheme: the key in use; rank: the student's rank (null while
// loading: tiles show without locks or status lines and can't be tapped). onChooseTheme(key) applies and saves.
// themeError: the save error to show. The 答え方 switch shares App's state with the one on My Cards.
// lang / onLangChange: the 言語 / Language switch (saved on the device by App).
// 音 / Sound section: always shown with 効果音 (sfx / onSfxChange, device only); 自動再生 and ゆっくり
// only when canSpeak (the browser can read words aloud).
// classes / onJoinClass: the クラス section (see ClassesSection). account: the アカウント section.
export default function SettingsScreen({
  themes, themesFailed = false, currentTheme, rank, onChooseTheme, themeError = null,
  sessionSize, onSessionSizeChange,
  answerMode, onAnswerModeChange, handwritingEnabled = false,
  reduceMotion, onReduceMotionChange,
  canSpeak = false, autoPlay = false, onAutoPlayChange = () => {}, slowSpeech = false, onSlowSpeechChange = () => {},
  sfx = true, onSfxChange = () => {},
  lang = "ja", onLangChange = () => {},
  classes = null, onJoinClass = () => {},
  course = null,
  account = null,
  onBack, wide = false,
}) {
  const [lockedNote, setLockedNote] = useState(null);

  return (
    <div style={{ display: "grid", gap: 16, textAlign: "left" }}>
      <StickyBackButton label={t("settings.back")} onClick={onBack} />
      <h2 style={{ margin: 0, fontWeight: 700, fontSize: 30 }}>{t("settings.title")}</h2>

      <Section title={t("settings.themes")}>
        {themes === null ? (
          <div style={{ fontSize: 14, color: colors.muted }}>{t("common.loading")}</div>
        ) : (
          <>
            {themesFailed && (
              <div role="alert" style={{ fontSize: 14, color: colors.danger }}>{t("settings.themesFailed")}</div>
            )}
            <div
              data-theme-grid=""
              style={{ display: "grid", gridTemplateColumns: `repeat(${wide ? 5 : 2}, minmax(0, 1fr))`, gap: wide ? 14 : 10 }}
            >
              {themes.map((item) => (
                <ThemeTile
                  key={item.key}
                  item={item}
                  rank={rank}
                  selected={item.key === currentTheme}
                  onChoose={(key) => { setLockedNote(null); onChooseTheme(key); }}
                  onLocked={(theme) => setLockedNote(t("settings.themeLocked", { n: theme.unlockLevel }))}
                />
              ))}
            </div>
            <div role="status" style={{ minHeight: 20, fontSize: 14, color: colors.muted }}>{lockedNote}</div>
            {themeError && <div role="alert" style={{ fontSize: 14, color: colors.danger }}>{themeError}</div>}
          </>
        )}
      </Section>

      <Section title={t("settings.study")}>
        <SessionSizeSwitch size={sessionSize} onChange={onSessionSizeChange} />
        <AnswerModeSwitch mode={answerMode} onChange={onAnswerModeChange} handwritingEnabled={handwritingEnabled} wide={wide} />
        {handwritingEnabled && <PenResetRow />}
      </Section>

      <CourseSection course={course} />

      <Section title={t("settings.speech")}>
        {canSpeak && (
          <>
            <SwitchRow label={t("settings.autoPlay")} note={t("settings.autoPlayNote")} on={autoPlay} onChange={onAutoPlayChange} />
            <SwitchRow label={t("settings.slowSpeech")} note={t("settings.slowSpeechNote")} on={slowSpeech} onChange={onSlowSpeechChange} />
          </>
        )}
        <SwitchRow label={t("settings.sfx")} note={t("settings.sfxNote")} on={sfx} onChange={onSfxChange} />
      </Section>

      <Section title={t("settings.display")}>
        <SwitchRow label={t("settings.reduceMotion")} note={t("settings.reduceMotionNote")} on={reduceMotion} onChange={onReduceMotionChange} />
        <LanguageSwitch lang={lang} onChange={onLangChange} />
      </Section>

      <ClassesSection classes={classes} onJoinClass={onJoinClass} />

      <AccountSection account={account} />
    </div>
  );
}
