// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { whenPageSettles } from './page-timing';

afterEach(() => vi.useRealTimers());

describe('whenPageSettles (when gtag.js is fetched)', () => {
  it('runs once on the first user input', () => {
    vi.useFakeTimers();
    const run = vi.fn();
    whenPageSettles(run);
    expect(run).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('pointerdown'));
    window.dispatchEvent(new Event('scroll'));
    vi.advanceTimersByTime(10_000);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('runs on its own shortly after load when nobody interacts', () => {
    vi.useFakeTimers();
    const run = vi.fn();
    whenPageSettles(run); // jsdom's document is already "complete"
    vi.advanceTimersByTime(1_900);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(run).toHaveBeenCalledTimes(1);
  });
});
