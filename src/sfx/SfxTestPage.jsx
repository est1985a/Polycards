// Hidden test page for the sound effects (/sfx-test). Teacher tool, English only, never linked.
// Checks on a real iPad: does Web Audio follow mute / Do Not Disturb / the volume buttons, does it
// stop music, and does the "never over the word audio" rule work.
import { useEffect, useState } from "react";
import { colors, fontBody, fontDisplay, panel, btnPrimary, btnGhost } from "../styles/theme";
import {
  playSfx, unlockSfx, sfxState, setSfxVolume, sfxVolume, SOUNDS, soundLength, MASTER_GAIN,
} from "../lib/sfx";
import { speakWord, onSpeechStart, unlockAudio } from "../lib/speech";
import { supabase } from "../lib/supabaseClient";

const SOUND_LABELS = {
  correct: "Correct (わかった)", spelling: "Correct spelling (+1)", miss: "Miss (まだ / わからない)", wrong: "Game wrong (bu-bu)",
  tear: "Pack tear", cardsIn: "Cards fly in", capsule: "Gacha capsule",
  revealNormal: "Reveal: normal", revealRare: "Reveal: rare", revealSuperRare: "Reveal: super rare (bell)", revealSecret: "Reveal: secret",
  rankUp: "Rank up", themeUnlock: "Theme unlock", newBest: "New best", finish: "Game finished",
};

const CHECKLIST = [
  "1. Volume up, not muted, no music. Tap every sound. Do the pack tear and the super rare bell match the demo page?",
  "2. Volume buttons: do they change how loud the sounds are?",
  "3. Reload this page. Mute the iPad (Control Center bell) BEFORE tapping anything else. Tap Correct. Do you hear it?",
  "4. Still muted: tap \"Play a word\". Do you hear the word? Then tap Correct again. Do you hear it now?",
  "5. Unmute. Turn on Do Not Disturb (Focus). Do the sounds still play?",
  "6. Play music (Spotify / Music), come back, tap a sound. Does the music stop, get quieter, or keep playing? Then \"Play a word\": same question.",
  "7. Tap \"Tick, then word\": the tick should be heard, then the word, never on top of each other.",
  "8. Tap \"Word, then tick\": the log should say the tick was skipped, and you should hear only the word.",
  "9. Move the volume slider to the level you like for a classroom and send me the number.",
  "10. Do it all again in the other browser (Safari / Chrome), and on a phone.",
];

// Safari 17+: the page's audio session type (only to compare on the test page).
function applyAudioSession(type) {
  const session = navigator.audioSession;
  session.type = type;
  return session.type;
}

export default function SfxTestPage() {
  const [state, setState] = useState(sfxState());
  const [volume, setVolume] = useState(sfxVolume());
  const [log, setLog] = useState([]);
  const [word, setWord] = useState({ en: "apple", audioPath: null });
  const [session, setSession] = useState(() => navigator.audioSession?.type ?? null);

  const note = (text) => setLog((l) => [`${new Date().toLocaleTimeString()}  ${text}`, ...l].slice(0, 30));

  useEffect(() => {
    document.title = "Polyvo sound test";
    const unlock = () => unlockSfx();
    document.addEventListener("pointerup", unlock, { capture: true, passive: true });
    document.addEventListener("touchend", unlock, { capture: true, passive: true });
    const timer = setInterval(() => setState(sfxState()), 400);
    const off = onSpeechStart(() => note("word started making sound (any sound effect still ringing fades out)"));
    supabase.from("words").select("english, audio_path").not("audio_path", "is", null).limit(1)
      .then(({ data, error }) => {
        if (data?.[0]) {
          setWord({ en: data[0].english, audioPath: data[0].audio_path });
          note(`loaded a recorded word: ${data[0].english}`);
        } else note(`no recorded word (${error?.message || "none found"}): using the built-in voice`);
      }, () => note("no recorded word: using the built-in voice"));
    return () => {
      document.removeEventListener("pointerup", unlock, { capture: true });
      document.removeEventListener("touchend", unlock, { capture: true });
      clearInterval(timer);
      off();
    };
  }, []);

  function play(name) {
    unlockSfx();
    note(playSfx(name) ? `played ${name} (${Math.round(soundLength(SOUNDS[name]()) * 1000)} ms)` : `skipped ${name} (switch off, a word playing, or no Web Audio)`);
  }

  function playWord() {
    speakWord(word.en, { audioPath: word.audioPath });
    note(`word "${word.en}" requested (${word.audioPath ? "recorded MP3" : "built-in voice"})`);
  }

  function tickThenWord() {
    play("correct");
    playWord();
  }

  function wordThenTick() {
    playWord();
    setTimeout(() => play("correct"), 300);
  }

  function setAudioSession(type) {
    try {
      const used = applyAudioSession(type);
      setSession(used);
      note(`audioSession.type = ${used}`);
    } catch (e) {
      note(`audioSession failed: ${e?.message}`);
    }
  }

  const button = { ...btnGhost, minHeight: 44, padding: "8px 12px", fontSize: 15, textAlign: "left" };

  return (
    <main style={{ minHeight: "100vh", background: colors.bg, color: colors.text, fontFamily: fontBody, padding: 16, boxSizing: "border-box" }}>
      <div style={{ maxWidth: 760, margin: "0 auto", display: "grid", gap: 16 }}>
        <h1 style={{ fontFamily: fontDisplay, margin: 0 }}>Sound effects test</h1>
        <div style={{ ...panel, display: "grid", gap: 6, fontSize: 14 }}>
          <div>Web Audio: <b>{state}</b> (tap anything to start it)</div>
          <div>Browser: {navigator.userAgent}</div>
          <div>audioSession: {session ?? "not supported"}</div>
        </div>

        <section style={{ ...panel, display: "grid", gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Sounds</h2>
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
            {Object.keys(SOUNDS).map((name) => (
              <button key={name} type="button" style={button} onClick={() => play(name)}>{SOUND_LABELS[name] || name}</button>
            ))}
          </div>
          <label style={{ display: "grid", gap: 4, marginTop: 8 }}>
            <span>Master volume: <b>{volume.toFixed(2)}</b> (default {MASTER_GAIN})</span>
            <input type="range" min="0" max="1" step="0.05" value={volume}
              onChange={(e) => { setSfxVolume(e.target.value); setVolume(sfxVolume()); }} />
          </label>
        </section>

        <section style={{ ...panel, display: "grid", gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Word audio</h2>
          <div style={{ fontSize: 14 }}>Word: {word.en} ({word.audioPath ? "recorded MP3" : "built-in voice"})</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" style={btnPrimary} onClick={playWord}>Play a word</button>
            <button type="button" style={button} onClick={tickThenWord}>Tick, then word</button>
            <button type="button" style={button} onClick={wordThenTick}>Word, then tick</button>
            <button type="button" style={button} onClick={() => { unlockAudio(); note("silent unlock sound played (as 復習を始める does)"); }}>Silent unlock sound</button>
          </div>
        </section>

        {session !== null && (
          <section style={{ ...panel, display: "grid", gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>Audio session (only to compare; the app won't change it)</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {["auto", "ambient", "playback"].map((type) => (
                <button key={type} type="button" style={button} onClick={() => setAudioSession(type)}>{type}</button>
              ))}
            </div>
          </section>
        )}

        <section style={{ ...panel, display: "grid", gap: 6 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Checklist</h2>
          {CHECKLIST.map((line) => <div key={line} style={{ fontSize: 14 }}>{line}</div>)}
        </section>

        <section style={{ ...panel, display: "grid", gap: 4 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Log</h2>
          {log.length === 0 ? <div style={{ color: colors.muted, fontSize: 14 }}>Nothing yet.</div>
            : log.map((line, i) => <div key={i} style={{ fontSize: 13, fontFamily: "monospace" }}>{line}</div>)}
        </section>
      </div>
    </main>
  );
}
