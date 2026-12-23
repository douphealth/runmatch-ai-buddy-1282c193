/**
 * Slim bar at the bottom of the result page: the first pick, its shop link and the affiliate note, in one line.
 * It appears once the answer card has scrolled away and can be closed for the rest of the visit.
 */
import { useEffect, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import ShoeImage from './ShoeImage';
import type { ScoredShoe } from '@/lib/scoring-engine';
import { getAmazonListingNote } from '@/lib/amazon-link';
import { track } from '@/lib/analytics';

const DISMISS_KEY = 'gutf_sticky_match_dismissed_v1';

interface Props {
  scored: ScoredShoe;
  amazonUrl: string;
  /** Label for the top pick ("First pick", or a cautious label when an injury was reported). */
  label?: string;
}

const StickyTopMatchBanner = ({ scored, amazonUrl, label = 'First pick' }: Props) => {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    try { return !!sessionStorage.getItem(DISMISS_KEY); } catch { return false; }
  });

  useEffect(() => {
    if (dismissed) return;
    const onScroll = () => {
      const card = document.getElementById('top-match');
      setVisible(card ? card.getBoundingClientRect().bottom < 0 : window.scrollY > 900);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [dismissed]);

  if (!visible || dismissed) return null;

  const dismiss = () => {
    try { sessionStorage.setItem(DISMISS_KEY, '1'); } catch { /* storage blocked: hide for this view only */ }
    setDismissed(true);
  };

  const onBuy = () => {
    track.affiliateClick({
      shoeId: scored.shoe.id,
      brand: scored.shoe.brand,
      model: scored.shoe.model,
      placement: 'sticky_bottom_banner',
      position: 1,
      matchPercent: scored.matchPercent,
    });
  };

  const { shoe } = scored;
  const note = getAmazonListingNote(shoe.id);

  return (
    <aside aria-label="Your first pick" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card shadow-[0_-12px_30px_-12px_rgba(0,0,0,0.7)] animate-in slide-in-from-bottom-4 fade-in duration-300" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-3 py-2 md:px-4">
        <div className="hidden w-20 flex-shrink-0 sm:block">
          <ShoeImage brand={shoe.brand} model={shoe.model} imageURL={shoe.imageURL} amazonASIN={shoe.amazonASIN} size="sm" interactive={false} className="!min-h-0 !rounded-xl" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-kicker">{label}</p>
          <p className="truncate text-sm font-bold md:text-lg">{shoe.brand} {shoe.model}</p>
          <p className="text-[11px] leading-tight text-muted-foreground">Affiliate link, we may earn{note ? <span className="hidden md:inline">. Amazon lists the {note}</span> : null}</p>
        </div>
        <a
          href={amazonUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={onBuy}
          aria-label={`See the ${shoe.brand} ${shoe.model} on Amazon (affiliate link, opens in a new tab)`}
          className="inline-flex h-12 flex-shrink-0 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90 md:px-6"
        >
          <span>See on Amazon</span>
          <ExternalLink className="hidden h-4 w-4 sm:block" aria-hidden />
        </a>
        <button type="button" onClick={dismiss} aria-label="Close this bar" className="-mr-2 flex h-11 w-9 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </aside>
  );
};

export default StickyTopMatchBanner;
