// The live quiz screens, rendered to markup (no DOM): the setup, the lobby, the race, the podium
// and the student's screen. The behavior lives in the database (check-live-quiz-security.sql).
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('../../lib/api', () => ({
  fetchDeckWords: vi.fn(async () => []),
  liveQuizHostBoard: vi.fn(), liveQuizStart: vi.fn(), liveQuizEnd: vi.fn(), liveQuizRemovePlayer: vi.fn(),
  liveQuizCheck: vi.fn(), liveQuizJoin: vi.fn(), liveQuizState: vi.fn(), liveQuizAnswer: vi.fn(),
  subscribeLive: vi.fn(() => () => {}), setMyNickname: vi.fn(),
}));

const { Lobby, LobbyPlayer } = await import('./LiveHost');
const { default: LiveQuizSetup } = await import('./LiveQuizSetup');
const { default: LiveQr } = await import('./LiveQr');
const { QrOverlayScreen } = await import('./QrOverlay');
const { LiveJoinSteps } = await import('./LiveJoinSheet');
const { LobbyWait, QuestionView, ScoreBar } = await import('./LivePlay');
const { default: RaceTrack } = await import('./RaceTrack');
const { default: Podium } = await import('./Podium');
const { default: LiveResult } = await import('./LiveResult');

const board = (status, players, extra = {}) => ({
  quiz: { id: 'q1', code: 'ABC234', class_id: 'c1', class_name: '1年A組', status, goal_mode: 'points', goal_points: 10, total: 10 },
  player_count: players.length,
  players,
  winners: [],
  ...extra,
});
const p = (id, nickname, score = 0) => ({ player_id: id, nickname, avatar: null, score });

describe('the projector lobby', () => {
  it('shows the QR code, the code in two halves, the address and who joined', () => {
    const html = renderToStaticMarkup(
      <Lobby board={board('lobby', [p('p1', 'Kenta'), p('p2', 'Yui')])} wide origin="https://www.polyvocards.com" asking={null} onAsk={() => {}} onRemove={() => {}} onStart={() => {}} busy={false} />,
    );
    expect(html).toContain('<svg role="img" aria-label="ライブクイズに参加するQRコード"');
    expect(html).toContain('ABC 234');
    expect(html).toContain('www.polyvocards.com/live/ABC234');
    expect(html).toContain('Kenta');
    expect(html).toContain('Yui');
    expect(html).toContain('人参加中');
    expect(html).not.toContain('disabled=""');
  });
  it('makes the QR code a button (タップで拡大) and the address a copy button', () => {
    const html = renderToStaticMarkup(
      <Lobby board={board('lobby', [])} wide origin="https://www.polyvocards.com" asking={null} onAsk={() => {}} onRemove={() => {}} onStart={() => {}} busy={false} />,
    );
    expect(html).toMatch(/<button[^>]*data-qr-button=""[^>]*aria-label="QRコードを全画面で表示"/);
    expect(html).toContain('タップで拡大');
    expect(html).toContain('aria-label="参加リンクをコピー"');
    expect(html).toContain('role="status"');
    expect(html).not.toContain('>https://');
  });
  it('shows the big QR code with the code and a close button', () => {
    const html = renderToStaticMarkup(<QrOverlayScreen url="https://www.polyvocards.com/live/ABC234" code="ABC234" onClose={() => {}} />);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-label="閉じる"');
    expect(html).toContain('ABC 234');
    expect(html).toContain('<svg role="img" aria-label="ライブクイズに参加するQRコード"');
  });
  it('waits for players and keeps スタート off until someone joins', () => {
    const html = renderToStaticMarkup(
      <Lobby board={board('lobby', [])} wide={false} origin="https://x.example" asking={null} onAsk={() => {}} onRemove={() => {}} onStart={() => {}} busy={false} />,
    );
    expect(html).toContain('参加を待っています');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>スタート<\/button>/);
  });
  it('asks once before removing a student', () => {
    expect(renderToStaticMarkup(<LobbyPlayer player={p('p1', 'Kenta')} asking={false} onAsk={() => {}} onRemove={() => {}} />)).toContain('aria-label="Kentaを外す"');
    expect(renderToStaticMarkup(<LobbyPlayer player={p('p1', 'Kenta')} asking onAsk={() => {}} onRemove={() => {}} />)).toContain('>外す</button>');
  });
});

describe('the QR code', () => {
  it('draws dark squares on a white plate', () => {
    const html = renderToStaticMarkup(<LiveQr text="https://www.polyvocards.com/live/ABC234" label="QR" />);
    expect(html).toMatch(/<rect[^>]*fill="#ffffff"/);
    expect(html).toMatch(/<path d="M[^"]+" fill="#000000"/);
  });
});

describe('the setup screen', () => {
  it('shows the class choice, direction, goal and the create button (off until packs are chosen)', () => {
    const html = renderToStaticMarkup(
      <LiveQuizSetup classes={[{ id: 'c1', name: '1年A組', school_year: 2026 }]} library={[]} collections={null} onCreate={async () => {}} />,
    );
    expect(html).toContain('1年A組（2026）');
    expect(html).toContain('日本語 → English');
    expect(html).toContain('10点');
    expect(html).toContain('全部クリア');
    expect(html).toContain('パック（0/5）');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>ライブクイズを作る<\/button>/);
    expect(html).not.toContain('進行中のライブクイズを開く');
  });
  it('offers the quiz still running in this tab', () => {
    const html = renderToStaticMarkup(
      <LiveQuizSetup classes={[]} library={[]} collections={null} onCreate={async () => {}} resumeQuizId="q1" onResume={() => {}} />,
    );
    expect(html).toContain('進行中のライブクイズを開く');
    expect(html).toContain('クラスがありません');
  });
});

describe('joining (students)', () => {
  it('asks for the code; 次へ only when it has the right shape (any case or width)', () => {
    const off = renderToStaticMarkup(<LiveJoinSteps step="code" code="ab" onCode={() => {}} busy={false} error={null} onSubmitCode={() => {}} />);
    expect(off).toContain('コードを入力');
    expect(off).toMatch(/<button[^>]*disabled=""[^>]*>次へ<\/button>/);
    const on = renderToStaticMarkup(<LiveJoinSteps step="code" code="ａｂｃ２３４" onCode={() => {}} busy={false} error={null} onSubmitCode={() => {}} />);
    expect(on).not.toMatch(/<button[^>]*disabled=""[^>]*>次へ<\/button>/);
  });
  it('shows the error from the database (e.g. not in this class)', () => {
    const html = renderToStaticMarkup(<LiveJoinSteps step="code" code="ABC234" onCode={() => {}} busy={false} error="このクラスのメンバーではありません。先生にクラスのコードを聞いてね。" onSubmitCode={() => {}} />);
    expect(html).toContain('このクラスのメンバーではありません');
  });
  it('asks for a class nickname first when there is none', () => {
    const html = renderToStaticMarkup(<LiveJoinSteps step="nickname" className="1年A組" onSaveNickname={async () => {}} />);
    expect(html).toContain('1年A組');
    expect(html).toContain('クラスのニックネームが表示されます');
    expect(html).toContain('参加する');
  });
  it('waits for the teacher in the lobby, with my nickname and the goal', () => {
    const html = renderToStaticMarkup(<LobbyWait state={{ status: 'lobby', goal_mode: 'points', goal_points: 15, total: 15, me: { nickname: 'Kenta', avatar: null } }} />);
    expect(html).toContain('Kenta');
    expect(html).toContain('先生がスタートするまで待ってね');
    expect(html).toContain('先に 15 点取った人の勝ち！');
  });
});

const question = { seq: 3, direction: 'jp2en', prompt: '猫', pos: 'noun', options: [{ id: 0, text: 'dog' }, { id: 1, text: 'cat' }, { id: 2, text: 'bird' }, { id: 3, text: 'fish' }] };

describe('playing (students)', () => {
  it('shows the prompt and four English options to tap', () => {
    const html = renderToStaticMarkup(<QuestionView question={question} onAnswer={() => {}} />);
    expect(html).toContain('猫');
    expect(html).toContain('日本語 → English');
    for (const w of ['dog', 'cat', 'bird', 'fish']) expect(html).toContain(`>${w}</button>`);
    expect(html).not.toContain('disabled=""');
    expect(html).not.toContain('role="progressbar"');
  });
  it('after a wrong answer: ざんねん…, the lockout bar, every option off', () => {
    const html = renderToStaticMarkup(<QuestionView question={question} feedback={{ chosen: 0, right: false, correct: 1 }} lockMs={2000} lockKey={1} onAnswer={() => {}} />);
    expect(html).toContain('ざんねん…');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('animation-duration:2000ms');
    expect(html.match(/disabled=""/g)).toHaveLength(4);
  });
  it('after a right answer: 正解！ and no lockout', () => {
    const html = renderToStaticMarkup(<QuestionView question={question} feedback={{ chosen: 1, right: true, correct: 1 }} onAnswer={() => {}} />);
    expect(html).toContain('正解！');
    expect(html).not.toContain('role="progressbar"');
  });
  it('shows progress toward the goal and the combo from 2 in a row', () => {
    expect(renderToStaticMarkup(<ScoreBar me={{ progress: 7 }} total={10} combo={1} />)).toContain('7 / 10');
    expect(renderToStaticMarkup(<ScoreBar me={{ progress: 7 }} total={10} combo={1} />)).not.toContain('コンボ');
    expect(renderToStaticMarkup(<ScoreBar me={{ progress: 7 }} total={10} combo={3} />)).toContain('コンボ ×3');
  });
});

describe('the race on the projector', () => {
  it('shows the top 10 only, with places and scores, and how many more are playing', () => {
    const players = Array.from({ length: 13 }, (_, i) => p(`p${i}`, `N${i}`, 13 - i));
    const html = renderToStaticMarkup(<RaceTrack board={{ ...board('playing', players), player_count: 13 }} wide />);
    expect(html).toContain('N0');
    expect(html).toContain('N9');
    expect(html).not.toContain('N10');
    expect(html).toContain('13 / 10');
    expect(html).toContain('ほか3人');
  });
});

describe('the end', () => {
  it('projector: the winner, the podium with shared steps, and the ticket button', () => {
    const players = [p('a', 'Kenta', 10), p('b', 'Yui', 7), p('c', 'Sora', 7), p('d', 'Rin', 2), p('e', 'Mio', 0)];
    const html = renderToStaticMarkup(<Podium board={board('finished', players, { winners: [players[0]] })} wide onGiveTicket={() => {}} onNewQuiz={() => {}} />);
    expect(html).toContain('優勝！ Kenta');
    expect(html).toContain('Yui');
    expect(html).toContain('Sora');
    expect(html).not.toContain('Rin');
    expect(html).not.toContain('Mio');
    expect(html).toContain('優勝者にガチャ券を贈る');
    expect(html).toContain('新しいライブクイズ');
  });
  it('projector: tied winners share the title; no ticket button without a winner', () => {
    const players = [p('a', 'Kenta', 4), p('b', 'Yui', 4)];
    expect(renderToStaticMarkup(<Podium board={board('finished', players, { winners: players })} onGiveTicket={() => {}} />)).toContain('優勝！ Kenta、Yui');
    const none = renderToStaticMarkup(<Podium board={board('finished', [p('a', 'Kenta', 0)], { quiz: { ...board('finished', []).quiz, end_reason: 'timeout' } })} onGiveTicket={() => {}} />);
    expect(none).toContain('優勝者はいません');
    expect(none).toContain('時間切れ');
    expect(none).not.toContain('優勝者にガチャ券を贈る');
  });
  it('student: 優勝！ for the winner, the place for the others, never a place with 0 points', () => {
    const base = { status: 'finished', total: 10, end_reason: 'goal' };
    expect(renderToStaticMarkup(<LiveResult state={{ ...base, me: { winner: true, place: 1, score: 10, progress: 10, correct: 10, best_combo: 6 } }} onLeave={() => {}} />)).toContain('優勝！');
    const second = renderToStaticMarkup(<LiveResult state={{ ...base, me: { winner: false, place: 2, score: 7, progress: 7, correct: 7, best_combo: 3 } }} onLeave={() => {}} />);
    expect(second).toContain('あなたは');
    expect(second).toContain('7 / 10');
    expect(second).not.toContain('優勝！');
    const zero = renderToStaticMarkup(<LiveResult state={{ ...base, end_reason: 'teacher', me: { winner: false, place: 3, score: 0, progress: 0, correct: 0, best_combo: 0 } }} onLeave={() => {}} />);
    expect(zero).not.toContain('あなたは');
    expect(zero).toContain('先生が終了しました');
  });
});
