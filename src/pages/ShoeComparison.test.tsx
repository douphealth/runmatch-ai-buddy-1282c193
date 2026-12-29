import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ShoeComparison from './ShoeComparison';
import { getComparison } from '@/lib/comparisons';
import { comparisonAnswer } from '@/lib/comparison-answer';

const SLUG = 'nike-pegasus-41-vs-nike-pegasus-42';
const show = (slug = SLUG) =>
  render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[`/compare/${slug}`]}>
        <Routes><Route path="/compare/:slug" element={<ShoeComparison />} /></Routes>
      </MemoryRouter>
    </HelmetProvider>,
  );

beforeAll(() => {
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  if (!('IntersectionObserver' in window)) {
    vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } });
  }
  // jsdom has no modal dialogs
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')); };
});
afterEach(cleanup);

describe('comparison page', () => {
  it('shows the short answer, then the affiliate line, then both buy buttons', () => {
    const { container } = show();
    const answer = comparisonAnswer(getComparison(SLUG)!);
    const text = container.textContent!;
    for (const t of answer.short) expect(text).toContain(t);
    const buy = screen.getAllByRole('link', { name: /on Amazon \(affiliate link/ }).slice(0, 2);
    expect(buy.map((a) => a.textContent)).toEqual(['Nike Pegasus 41', 'Nike Pegasus 42']);
    for (const a of buy) expect(a.getAttribute('rel')).toBe('noopener noreferrer sponsored');
    const line = screen.getAllByText(/as an Amazon Associate/)[0];
    expect(line.compareDocumentPosition(buy[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('has one h1 and no "My Shoe Garage" heading until the garage is opened', () => {
    const { container } = show();
    const garage = () => [...container.querySelectorAll('h2')].filter((h) => h.textContent === 'My Shoe Garage').length;
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(garage()).toBe(0);
    const open = screen.getAllByRole('button', { name: /garage/i });
    expect(open.length).toBeGreaterThan(0);
    fireEvent.click(open[0]);
    expect(garage()).toBe(1);
  });

  it('offers no Wide button when the table says a wide size is not confirmed', () => {
    const { container } = show('adidas-boston-13-vs-adidas-evo-sl');
    expect(container.textContent).toContain('Not confirmed');
    expect(screen.queryAllByRole('link', { name: /^Wide / })).toHaveLength(0);
    cleanup();
    show();
    expect(screen.queryAllByRole('link', { name: /^Wide / })).toHaveLength(0);
    expect(screen.queryAllByRole('link', {name:/Check current price/})).toHaveLength(2);
  });

  it('breadcrumb lists hold only list items', () => {
    const { container } = show();
    for (const ol of container.querySelectorAll('ol')) for (const child of ol.children) expect(child.tagName).toBe('LI');
  });
});
