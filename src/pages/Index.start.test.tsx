import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { captureArticleStart, takeArticleStart } from '@/lib/article-start';
import { track } from '@/lib/analytics';
import Index from './Index';

// Only the frame around the question is replaced: the page logic under test is the real one.
vi.mock('@/components/quiz/QuizFlow', () => ({
  default: (p: { steps: { id: string }[]; currentStep: number; answers: Record<string, unknown>; setAnswer: (k: string, v: string) => void; handleNext: () => void; handleBack: () => void }) => {
    const id = p.steps[p.currentStep].id;
    return (
      <div>
        <p data-testid="step">{id}</p>
        <p data-testid="value">{String(p.answers[id])}</p>
        <p data-testid="health">{String((p.answers.injuries as string[]).length)}</p>
        <button onClick={() => p.setAnswer(id, id === 'terrain' ? 'road' : 'easy')}>pick</button>
        <button onClick={p.handleNext}>next</button>
        <button onClick={p.handleBack}>back</button>
      </div>
    );
  },
}));

const open = async (hash: string) => {
  window.history.replaceState(null, '', '/shoe-finder/' + hash);
  captureArticleStart();
  await act(async () => { render(<HelmetProvider><MemoryRouter><Index /></MemoryRouter></HelmetProvider>); });
};
const step = () => screen.getByTestId('step').textContent;
const press = (name: string) => act(async () => { fireEvent.click(screen.getByText(name)); });

describe('quiz opened from an article', () => {
  beforeEach(() => { window.localStorage?.clear(); window.sessionStorage?.clear(); });
  afterEach(() => { cleanup(); takeArticleStart(); vi.restoreAllMocks(); });

  it('shows the normal page without a start link, also when the link is not valid', async () => {
    await open('#start=injuries:knee-pain');
    expect(screen.queryByTestId('step')).toBeNull();
  });

  it('opens question 2 when question 1 was answered in the article, and counts both events once', async () => {
    const start = vi.spyOn(track, 'quizStart');
    const count = vi.spyOn(track, 'quizStep');
    await open('#start=terrain:trail');
    await screen.findByTestId('step');
    expect(step()).toBe('paceGoal');
    expect(start).toHaveBeenCalledTimes(1);
    expect(count).toHaveBeenCalledTimes(1);
    expect(count).toHaveBeenCalledWith(4, 'terrain');
    expect(screen.getByTestId('health').textContent).toBe('0');
    await press('back');
    expect(step()).toBe('terrain');
    expect(screen.getByTestId('value').textContent).toBe('trail');
  });

  it('passes over a later question once, keeps its answer and lets the visitor go back to it', async () => {
    await open('#start=weeklyMileage:65');
    await screen.findByTestId('step');
    expect(step()).toBe('terrain');
    await press('pick'); await press('next');
    expect(step()).toBe('paceGoal');
    await press('pick'); await press('next');
    expect(step()).toBe('distance');
    await press('back');
    expect(step()).toBe('weeklyMileage');
    expect(screen.getByTestId('value').textContent).toBe('65');
    await press('next');
    expect(step()).toBe('distance');
  });

  it('opens question 1 with nothing chosen for a plain start link', async () => {
    await open('#start');
    await screen.findByTestId('step');
    expect(step()).toBe('terrain');
    expect(screen.getByTestId('value').textContent).toBe('');
  });
});
