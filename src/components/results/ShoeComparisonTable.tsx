import { Link } from 'react-router-dom';
import Shop from './Shop';
import { useEffect,useRef } from 'react';
import {track} from '@/lib/analytics';
import { fitWord, type ScoredShoe } from '@/lib/scoring-engine';
import ShoeImage from './ShoeImage';

interface ShoeComparisonTableProps {
  shoes: ScoredShoe[];
  fit?: import('@/lib/catalog').FitProfile;
  /** What each column is for, e.g. "Softer". */
  labels?: string[];
}

const ShoeComparisonTable = ({ shoes, labels,fit }: ShoeComparisonTableProps) => {
  const table=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!table.current || typeof IntersectionObserver==='undefined')return;
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){track.comparison();observer.disconnect()}
    });
    observer.observe(table.current);
    return ()=>observer.disconnect();
  },[]);
  // Compliance: never display hard-coded prices (Amazon Operating Agreement § 5.h).
  // Show MSRP tier instead — the live price is on Amazon.
  const tierLabel = (p: number) => {
    if (p < 110) return 'Budget';
    if (p < 160) return 'Mid';
    if (p < 220) return 'Premium';
    return 'Super-premium';
  };
  const specs = [
    { key: 'cushioning', label: 'Cushioning', format: (s: ScoredShoe) => `${s.shoe.cushioning}/10` },
    { key: 'drop', label: 'Drop', format: (s: ScoredShoe) => `${s.shoe.dropMM}mm` },
    { key: 'weight', label: 'Weight', format: (s: ScoredShoe) => `${s.shoe.weightGrams}g` },
    { key: 'price', label: 'MSRP Tier', format: (s: ScoredShoe) => tierLabel(s.shoe.priceUSD) },
    { key: 'terrain', label: 'Terrain', format: (s: ScoredShoe) => s.shoe.terrain.join(', ') },
    { key: 'width', label: 'Wide Fit', format: (s: ScoredShoe) => s.shoe.widthOptions ? 'Listed' : 'Unconfirmed' },
  ];

  return (
    <div ref={table} className="overflow-x-auto -mx-4 px-4" tabIndex={0} role="region" aria-label="Comparison table, scrolls sideways">
      <table className="w-full text-xs md:text-sm min-w-[820px]"><caption className="sr-only">Your picks side by side</caption>
        <thead>
          <tr className="border-b border-border/30">
            <th className="text-left py-3 px-2 text-muted-foreground font-medium uppercase tracking-wider text-[10px]">Spec</th>
            {shoes.slice(0, 5).map((s) => (
              <th scope="col" key={s.shoe.id} className="text-center py-3 px-2">
                <Link to={`/shoes/${s.shoe.id}/`} className="flex min-h-11 flex-col items-center justify-center gap-1 underline-offset-4 hover:text-primary hover:underline">
                  <span className="font-bold text-[11px] leading-tight">{s.shoe.brand}</span>
                  <span className="text-muted-foreground text-[10px] underline underline-offset-4">{s.shoe.model}</span>
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-border/20">
            <td className="py-3 px-2 font-medium text-muted-foreground align-top">Image</td>
            {shoes.slice(0, 5).map((s) => (
              <td key={s.shoe.id} className="py-3 px-2">
                <div className="w-24 md:w-32 mx-auto">
                  <ShoeImage
                    brand={s.shoe.brand}
                    model={s.shoe.model}
                    imageURL={s.shoe.imageURL}
                    amazonASIN={s.shoe.amazonASIN}
                    size="sm"
                    showSourceBadge={false}
                    interactive={false}
                  />
                </div>
              </td>
            ))}
          </tr>
          <tr className="border-b border-border/20">
            <td className="py-3 px-2 font-medium text-muted-foreground">Role</td>
            {shoes.slice(0, 5).map((s, i) => (
              <td key={s.shoe.id} className="text-center py-3 px-2">
                <span className={`font-semibold ${i === 0 ? 'text-primary' : ''}`}>{labels?.[i] ?? fitWord(s)}</span>
              </td>
            ))}
          </tr>
          {specs.map(spec => (
            <tr key={spec.key} className="border-b border-border/10 hover:bg-card/30 transition-colors">
              <td className="py-2.5 px-2 font-medium text-muted-foreground">{spec.label}</td>
              {shoes.slice(0, 5).map((s) => {
                const val = spec.format(s);
                const n=spec.key==='weight'?s.shoe.weightGrams:spec.key==='drop'?s.shoe.dropMM:spec.key==='cushioning'?s.shoe.cushioning:undefined;
                return <td key={s.shoe.id} className="text-center py-2.5 px-2">{val}
                  {n!==undefined && <meter className="mx-auto block w-20" min={0} max={spec.key==='weight'?450:spec.key==='drop'?16:10} value={n} aria-label={spec.label+' '+val}/>}
                </td>;
              })}
            </tr>
          ))}
          <tr className="border-b border-border/10">
            <td className="py-2.5 px-2 font-medium text-muted-foreground align-top">Watch out for</td>
            {shoes.slice(0, 5).map((s) => (
              <td key={s.shoe.id} className="px-2 py-2.5 text-center align-top text-[10px] leading-snug text-muted-foreground">
                {s.watchOuts[0] ?? 'Nothing notable in the specs we track'}
              </td>
            ))}
          </tr>
          <tr>
            <td className="py-3 px-2"></td>
            {shoes.slice(0, 5).map((s, i) => {
              return (
                <td key={s.shoe.id} className="text-center py-3 px-2">
                  <div className="min-w-[155px]"><Shop fit={fit} shoe={s.shoe} placement="comparison_table" position={i+1}/></div>
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
};

export default ShoeComparisonTable;
