import { describe, expect, it } from 'vitest';
import { shoeDatabase } from './shoe-database';
import { BRAND_COUNT, SHOE_COUNT } from './shoe-stats';

describe('shoe-stats', () => {
  it('matches the shoe database the quiz scores', () => {
    expect(SHOE_COUNT).toBe(shoeDatabase.length);
    expect(BRAND_COUNT).toBe(new Set(shoeDatabase.map((s) => s.brand.toLowerCase())).size);
  });
});
