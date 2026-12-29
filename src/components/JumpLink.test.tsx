import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import JumpLink from './JumpLink';
import ShoeDetail from '@/pages/ShoeDetail';
import { BRANDS } from '@/lib/brands';
import { shoeDatabase } from '@/lib/shoe-database';

describe('links that used to lead nowhere', () => {
  it('names the whole page, because <base href="/shoe-finder/"> turns a bare "#table" into the start page', () => {
    render(<MemoryRouter initialEntries={['/compare/a-vs-b/?d=1']}><JumpLink to="table">Table</JumpLink></MemoryRouter>);
    expect(screen.getByRole('link').getAttribute('href')).toBe('/compare/a-vs-b/?d=1#table');
  });

  it('links a shoe to its brand page only when that page exists', () => {
    const pages = new Set(BRANDS.map((b) => `/best-running-shoes/brand/${b.slug}/`));
    const oneOfEach = [...new Map(shoeDatabase.map((s) => [s.brand, s])).values()];
    for (const shoe of oneOfEach) {
      const { container, unmount } = render(
        <HelmetProvider><MemoryRouter initialEntries={[`/shoes/${shoe.id}/`]}><Routes><Route path="/shoes/:id" element={<ShoeDetail />} /></Routes></MemoryRouter></HelmetProvider>,
      );
      const links = [...container.querySelectorAll('a[href*="/brand/"]')].map((a) => a.getAttribute('href')!);
      for (const link of links) expect(pages.has(link), `${shoe.id} -> ${link}`).toBe(true);
      unmount();
    }
  }, 30_000);
});