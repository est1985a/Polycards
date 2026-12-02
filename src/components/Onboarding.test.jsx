// Tests for the first-run screens and the level check's question.
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlacementQuestion } from './Onboarding';
import { PackSummaryPanel } from './PackOpening';
import { firstRunDue } from '../lib/course';

const question = { word_id: 'w1', english: 'library', audio_path: null, pos: 'noun', options: ['図書館', '病院', '公園', '駅'], answer: 0 };

describe('PlacementQuestion', () => {
  const html = renderToStaticMarkup(<PlacementQuestion question={question} levelName="基本の単語" number={2} total={5} onAnswer={() => {}} />);
  it('asks the meaning of the English word with its audio button', () => {
    expect(html).toContain('この単語の意味は？');
    expect(html).toContain('library');
    expect(html).toContain('lang="en"');
    expect(html).toContain('aria-label="発音を聞く"');
  });
  it('shows four Japanese meanings and わからない', () => {
    for (const o of question.options) expect(html).toContain(`>${o}</button>`);
    expect(html).toContain('>わからない</button>');
  });
  it('shows the question number within the level, not a total', () => {
    expect(html).toContain('基本の単語  2 / 5');
  });
  it('never marks the right answer', () => {
    expect(html).not.toContain('正解');
    expect(html).not.toContain('var(--right)');
    expect(html).not.toContain('var(--wrong)');
  });
});

describe('the pack opening in the first-run flow', () => {
  const summary = { newCount: 20, ownedCount: 0, known: true, allOwned: false, items: [] };
  it('has a single 次へ instead of 今すぐ復習する / あとで', () => {
    const html = renderToStaticMarkup(<PackSummaryPanel summary={summary} onClose={() => {}} onReview={() => {}} onContinue={() => {}} />);
    expect(html).toContain('>次へ</button>');
    expect(html).not.toContain('今すぐ復習する');
    expect(html).not.toContain('あとで');
  });
  it('is unchanged otherwise', () => {
    const html = renderToStaticMarkup(<PackSummaryPanel summary={summary} onClose={() => {}} onReview={() => {}} />);
    expect(html).toContain('今すぐ復習する');
    expect(html).toContain('あとで');
  });
});

describe('who gets the first-run flow', () => {
  const fresh = { first_run: true, is_teacher: false };
  it('a brand-new student', () => {
    expect(firstRunDue({ status: fresh })).toBe(true);
  });
  it('never a teacher (the database or the app says so), never an existing student', () => {
    expect(firstRunDue({ status: { ...fresh, is_teacher: true } })).toBe(false);
    expect(firstRunDue({ status: fresh, isTeacher: true })).toBe(false);
    expect(firstRunDue({ status: { first_run: false, is_teacher: false, invite: true } })).toBe(false);
  });
  it('not before the status loads, not twice, not while it runs', () => {
    expect(firstRunDue({ status: null })).toBe(false);
    expect(firstRunDue({ status: fresh, closed: true })).toBe(false);
    expect(firstRunDue({ status: fresh, running: true })).toBe(false);
  });
});
