import { useState } from 'react';
import { colors } from '../styles/theme';
import { inputStyle, primarySmall, noAutoFix } from '../styles/forms';
import { parsePackPaste } from '../lib/packCheck';
import SheetFrame from './SheetFrame';
import { ErrorText } from './ClassFields';
import { t } from '../i18n';

// 表計算から貼り付け: the pasted words go straight into the editor's list, where every word is checked.
// onAdd(fields[]): the words as typed-in rows; the pop-up closes afterwards.
export default function PackPasteSheet({ onAdd, onClose }) {
  const [text, setText] = useState("");
  const [error, setError] = useState(null);
  const blank = text.trim() === "";
  function add() {
    const p = parsePackPaste(text);
    if (p.tooMany) setError(t("schoolPacks.pasteSheet.tooMany"));
    else if (p.rows.length === 0) setError(t("schoolPacks.pasteSheet.empty"));
    else { onAdd(p.rows); onClose(); }
  }
  return (
    <SheetFrame titleId="pack-paste-title" title={t("schoolPacks.paste")} onClose={onClose} className="roster-paste-sheet">
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
        <p style={{ margin: 0, fontSize: 15, color: colors.text }}>{t("schoolPacks.pasteSheet.intro")}</p>
        <p style={{ margin: 0, fontSize: 14, color: colors.muted }}>{t("schoolPacks.pasteSheet.columns")}</p>
        <textarea
          aria-label={t("schoolPacks.pasteSheet.label")} value={text} onChange={(e) => { setText(e.target.value); setError(null); }}
          rows={9} {...noAutoFix} autoCapitalize="none"
          style={{ ...inputStyle, minHeight: 190, resize: "vertical", fontSize: 16, lineHeight: 1.5, whiteSpace: "pre", overflowX: "auto" }}
        />
        <p style={{ margin: 0, fontSize: 14, color: colors.gold }}>{t("schoolPacks.rights")}</p>
        <ErrorText>{error}</ErrorText>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button type="button" onClick={add} disabled={blank} style={{ ...primarySmall, opacity: blank ? 0.6 : 1 }}>{t("schoolPacks.pasteSheet.add")}</button>
        </div>
      </div>
    </SheetFrame>
  );
}
