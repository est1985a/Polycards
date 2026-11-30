import SheetFrame from '../SheetFrame';
import { colors } from '../../styles/theme';
import { GameTileList } from './GameTiles';
import { t } from '../../i18n';

// ゲームで練習 for one pack (from its word list or its My Deck row): the three games, skipping the
// word-choosing screen. onPick(gameId); the game opens on its ready screen with スタート.
// message: shown above the tiles (単語が足りません, or the words couldn't load); loading: the words are
// being loaded (tiles can't be tapped twice).
export function GamePickerBody({ deckName, message = null, loading = false, onPick }) {
  return (
    <>
      <p style={{ margin: "0 0 12px", fontWeight: 700, color: colors.text }}>{deckName}</p>
      {message && <p role="alert" style={{ margin: "0 0 12px", fontWeight: 700, color: colors.gold }}>{message}</p>}
      <div aria-busy={loading} style={{ opacity: loading ? 0.6 : 1, pointerEvents: loading ? "none" : "auto" }}>
        <GameTileList onPick={onPick} compact />
      </div>
      <p style={{ margin: "12px 0 4px", fontSize: 13, color: colors.muted }}>{loading ? t("common.loading") : t("games.noLevels")}</p>
    </>
  );
}

export default function GamePickerSheet({ deckName, message = null, loading = false, onPick, onClose }) {
  return (
    <SheetFrame titleId="game-picker-title" title={t("games.pickerTitle")} onClose={onClose} className="about-sheet">
      <GamePickerBody deckName={deckName} message={message} loading={loading} onPick={onPick} />
    </SheetFrame>
  );
}
