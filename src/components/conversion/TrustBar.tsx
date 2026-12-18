/**
 * Trust strip — only facts that are true and verifiable.
 *
 * Replaces the previous version, which showed a "live runner count" driven by
 * Math.random() and a hard-coded 18,420+ figure. Invented usage numbers are a
 * legal and policy risk (FTC rules on false social proof, Amazon Associates
 * terms), so this shows real properties of the tool instead, computed from the
 * database and engine (src/lib/shoe-stats.ts, checked against the database by a
 * test, so the landing page does not have to download the database to show it).
 */
import { Database, Scale, ShieldCheck, Lock } from 'lucide-react';
import { BRAND_COUNT, SHOE_COUNT } from '@/lib/shoe-stats';
import { SHOE_DATABASE_LAST_UPDATED_LABEL } from '@/lib/price-tier';

interface TrustBarProps {
  variant?: 'hero' | 'compact';
  className?: string;
}

const facts = [
  { icon: Database, text: `${SHOE_COUNT} shoes · ${BRAND_COUNT} brands` },
  { icon: Scale, text: '9 weighted factors, fully explained' },
  { icon: ShieldCheck, text: `Data reviewed ${SHOE_DATABASE_LAST_UPDATED_LABEL}` },
  { icon: Lock, text: 'Free · no signup' },
];

const TrustBar = ({ variant = 'hero', className = '' }: TrustBarProps) => {
  if (variant === 'compact') {
    return (
      <div className={`flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[10px] uppercase tracking-[0.15em] text-muted-foreground ${className}`}>
        {facts.slice(0, 3).map(({ icon: Icon, text }) => (
          <span key={text} className="flex items-center gap-1.5"><Icon className="w-3 h-3 text-primary" /> {text}</span>
        ))}
      </div>
    );
  }

  return (
    <div
      className={`glass rounded-2xl px-4 py-3 md:px-6 md:py-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 ${className}`}
    >
      {facts.map(({ icon: Icon, text }) => (
        <div key={text} className="flex items-center gap-1.5 text-[10px] md:text-[11px] uppercase tracking-[0.15em] text-muted-foreground">
          <Icon className="w-3.5 h-3.5 text-primary" /> {text}
        </div>
      ))}
    </div>
  );
};

export default TrustBar;
