// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { whenOnScreen } from './page-timing';

type Entry = { isIntersecting: boolean; intersectionRect: { height: number } };
let fireIO: (entries: Entry[]) => void = () => {};
class FakeIO {
  constructor(cb: (entries: Entry[]) => void) { fireIO = cb; }
  observe() {}
  disconnect() {}
}

const flush = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('whenOnScreen (below-the-fold sections wait for it)', () => {
  it('waits while the section only touches the screen edge, resolves once a pixel shows', async () => {
    vi.stubGlobal('IntersectionObserver', FakeIO);
    document.body.innerHTML = '<div id="s"></div>';
    const done = vi.fn();
    whenOnScreen('s').then(done);
    fireIO([{ isIntersecting: true, intersectionRect: { height: 0 } }]);
    await flush();
    expect(done).not.toHaveBeenCalled();
    fireIO([{ isIntersecting: true, intersectionRect: { height: 12 } }]);
    await flush();
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('resolves when keyboard focus moves inside the section', async () => {
    vi.stubGlobal('IntersectionObserver', FakeIO);
    document.body.innerHTML = '<div id="s"><a href="#x">x</a></div>';
    const done = vi.fn();
    whenOnScreen('s').then(done);
    document.querySelector('a')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    await flush();
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('resolves at once when there is nothing to wait for', async () => {
    const done = vi.fn();
    whenOnScreen('missing').then(done);
    await flush();
    expect(done).toHaveBeenCalledTimes(1);
  });
});
