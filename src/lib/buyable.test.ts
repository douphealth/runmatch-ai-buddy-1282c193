import { describe, expect, it } from 'vitest';
import { allShoesIncludingHidden, isBuyable, shoeDatabase } from './shoe-database';
import { getAmazonLinkForShoe } from './amazon-link';
import { resolveShoePhoto } from './amazon-images';
import { buildRotation, scoreShoes } from './scoring-engine';
import { defaultAnswers, type QuizAnswers } from './quiz-data';
import { getAllComparisons } from './comparisons';
import { getCategoryShoes, CATEGORIES } from './categories';

describe('merchant mapping is separate from editorial eligibility', () => {
  it('every linked shoe has a /dp/ link carrying the affiliate tag and the photo of that listing', () => {
    expect(shoeDatabase.length).toBeGreaterThan(150);
    for (const s of shoeDatabase) {
      const url = getAmazonLinkForShoe(s.id, s.brand, s.model, s.amazonASIN);
      if (!isBuyable(s)) {expect(s.amazon_url).toBeUndefined(); continue;}
      expect(url, `${s.id}: Amazon link`).toMatch(/^https:\/\/www\.amazon\.com\/dp\/[A-Z0-9]{10}\/\?tag=papalex-gutf-20$/);
      const photo = resolveShoePhoto(s);
      expect(photo?.source, `${s.id}: photo`).toBe('amazon');
      expect(photo?.url, s.id).toMatch(/^https:\/\/m\.media-amazon\.com\/images\/I\//);
    }
  });

  it('retains pending models for source review',()=>{
    const pending=allShoesIncludingHidden.filter(s=>!shoeDatabase.some(x=>x.id===s.id));
    expect(pending.map(s=>s.id)).toContain('salomon-sense-ride-6');
  });

  const grid: QuizAnswers[] = [];
  for (const pronation of ['neutral', 'overpronation', 'underpronation', 'unsure'] as const)
    for (const distance of ['5k', '10k', 'half-marathon', 'marathon', 'ultra', 'mixed'] as const)
      for (const terrain of ['road', 'trail', 'track', 'mixed'] as const)
        for (const footType of ['neutral', 'flat', 'high-arch', 'wide'] as const)
          grid.push({ ...defaultAnswers, pronation, distance, terrain, footType, paceGoal: (['easy', 'moderate', 'tempo', 'race'] as const)[(grid.length * 7) % 4], injuries: [(['none', 'it-band', 'plantar-fasciitis', 'knee-pain'] as const)[(grid.length * 5) % 4]], weeklyMileage: [15, 30, 50, 70][(grid.length * 3) % 4] } as QuizAnswers);

  it('the engine only uses the reviewed roster (every 7th of 384 quiz profiles)', () => {
    const buyable = new Set(shoeDatabase.map((s) => s.id));
    let checked = 0;
    for (let i = 0; i < grid.length; i += 7) {
      const answers = grid[i];
      for (const sc of scoreShoes(answers).slice(0, 12)) expect(buyable.has(sc.shoe.id), `${sc.shoe.id} for ${JSON.stringify(answers)}`).toBe(true);
      const r = buildRotation(answers);
      for (const sc of [r.primary, r.speed, r.longRun]) if (sc) expect(buyable.has(sc.shoe.id), sc.shoe.id).toBe(true);
      checked++;
    }
    expect(checked).toBeGreaterThan(40);
  });

  it('each linked trail result has a matching listing and photo', () => {
    const answers = { ...defaultAnswers, pronation: 'neutral', distance: 'half-marathon', terrain: 'trail', footType: 'neutral', paceGoal: 'moderate', weeklyMileage: 20, injuries: ['it-band'] } as QuizAnswers;
    const top = scoreShoes(answers).slice(0, 10);
    expect(top.length).toBe(10);
    for (const sc of top.filter(x=>x.shoe.amazon_url)) {
      expect(getAmazonLinkForShoe(sc.shoe.id, sc.shoe.brand, sc.shoe.model, sc.shoe.amazonASIN), sc.shoe.id).toBeTruthy();
      expect(resolveShoePhoto(sc.shoe)?.source, sc.shoe.id).toBe('amazon');
    }
  });

  it('comparison and category pages only use reviewed models', () => {
    for (const c of getAllComparisons()) {
      expect(shoeDatabase.some(x=>x.id===c.a.id), c.a.id).toBe(true);
      expect(shoeDatabase.some(x=>x.id===c.b.id), c.b.id).toBe(true);
    }
    for (const cat of CATEGORIES) for (const s of getCategoryShoes(cat, 500)) expect(shoeDatabase.some(x=>x.id===s.id), `${cat.slug}: ${s.id}`).toBe(true);
  });
});
