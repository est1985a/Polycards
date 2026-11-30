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
