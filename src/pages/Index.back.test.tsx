import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { captureArticleStart, takeArticleStart } from '@/lib/article-start';
import { defaultAnswers, getQuizSteps } from '@/lib/quiz-data';
import QuizFlow from '@/components/quiz/QuizFlow';
import Index from './Index';

vi.mock('@/components/quiz/CurrentShoePicker', () => ({ default: () => null }));

const heading = () => document.querySelector('main h1, main h2')?.textContent;
const phoneBack = async () => {
  await act(async () => {
    const moved = new Promise<void>(resolve => window.addEventListener('popstate', () => resolve(), { once:true }));
    window.history.back();
    await moved;
  });
};
const pick = async (name: string) => { fireEvent.click(screen.getByText(name)); await act(async () => { await new Promise((r) => setTimeout(r, 340)); }); };

describe("the phone's Back button in the quiz", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    window.history.replaceState({ idx: 0 }, '', '/shoe-finder/#start');
    captureArticleStart();
  });
  afterEach(() => { cleanup(); takeArticleStart(); vi.restoreAllMocks(); });

  it('goes to the question before, keeps no answer in the history, and reaches the start page from question 1', async () => {
    await act(async () => { render(<HelmetProvider><MemoryRouter><Index /></MemoryRouter></HelmetProvider>); });
    await screen.findByText('Road');
    const first = heading();
    await pick('Road');
    expect(heading()).not.toBe(first);
    await phoneBack();
    expect(heading()).toBe(first);
    expect(JSON.stringify(window.history.state)).not.toContain('road');
    await phoneBack();
    expect(screen.queryByText(/Question 1 of/)).toBeNull();
  });
});

describe('the stop screen', () => {
  beforeEach(() => { window.scrollTo = vi.fn() as unknown as typeof window.scrollTo; window.history.replaceState({ idx: 0 }, '', '/shoe-finder/'); });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  const answers = { ...defaultAnswers, injuries: ['numb-feet'] };
  const open = async () => {
    const steps = getQuizSteps(answers);
    const restart = vi.fn();
    const step = steps.findIndex((s) => s.id === 'injuries');
    render(<QuizFlow steps={steps} currentStep={step} answers={answers} canProceed setAnswer={vi.fn()} handleMultiSelect={vi.fn()} handleNext={vi.fn()} handleBack={vi.fn()} handleRestart={restart} />);
    const buttons = screen.getAllByRole('button');
    await act(async () => { fireEvent.click(buttons[buttons.length - 1]); });
    expect(screen.getByTestId('stop-screen')).toBeTruthy();
    return restart;
  };

  it('does not stay as an empty page after "Start the quiz again"', async () => {
    const restart = await open();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Start the quiz again/ })); });
    expect(restart).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('stop-screen')).toBeNull();
    expect(heading()).toBeTruthy();
  });

  it("closes with the phone's Back button and shows the health question again", async () => {
    await open();
    await phoneBack();
    expect(screen.queryByTestId('stop-screen')).toBeNull();
    expect(heading()).toBeTruthy();
  });
});
