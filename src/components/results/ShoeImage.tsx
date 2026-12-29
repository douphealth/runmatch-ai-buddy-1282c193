import { useEffect, useRef, useState } from 'react';
import { Footprints, Camera, Sparkles } from 'lucide-react';
import { resolveShoePhoto } from '@/lib/amazon-images';

interface ShoeImageProps {
  brand: string;
  model: string;
  imageURL?: string;
  amazonASIN?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showSourceBadge?: boolean;
  /** Kept for the callers; the photo no longer moves under the pointer. */
  interactive?: boolean;
}

/**
 * Brand-tinted radial glow rendered behind the shoe to give a high-end
 * "studio capture" feel. Tuned for the dark theme — colors are kept soft so
 * they read as ambient light rather than a flat wash.
 */
const brandAccent: Record<string, string> = {
  Nike: 'from-orange-500/25 via-red-500/15 to-transparent',
  Brooks: 'from-blue-500/25 via-cyan-500/15 to-transparent',
  Asics: 'from-blue-600/25 via-indigo-500/15 to-transparent',
  Hoka: 'from-pink-500/25 via-orange-400/15 to-transparent',
  Saucony: 'from-yellow-500/25 via-orange-500/15 to-transparent',
  On: 'from-cyan-500/25 via-blue-400/15 to-transparent',
  Adidas: 'from-emerald-500/25 via-teal-400/15 to-transparent',
  Puma: 'from-red-500/25 via-pink-500/15 to-transparent',
  'New Balance': 'from-gray-400/25 via-slate-400/15 to-transparent',
  Salomon: 'from-red-600/25 via-orange-500/15 to-transparent',
  Altra: 'from-purple-500/25 via-pink-500/15 to-transparent',
  Mizuno: 'from-blue-700/25 via-indigo-600/15 to-transparent',
};

/**
 * Mobile-first sizing. Each tier defines:
 *  - container: aspect-ratio driven height that scales between mobile and md+
 *  - icon/brand/model: fallback frame typography
 *  - badge: corner pill scale
 *  - pad: image padding so the shoe never kisses the frame edges
 */
const sizeMap = {
  sm: {
    container: 'aspect-[4/3] min-h-[120px]',
    icon: 'w-10 h-10',
    brand: 'text-[10px]',
    model: 'text-xs',
    badge: 'text-[8px] px-1.5 py-0.5',
    pad: 'p-2.5',
  },
  md: {
    container: 'aspect-[4/3] min-h-[180px]',
    icon: 'w-14 h-14',
    brand: 'text-xs',
    model: 'text-sm',
    badge: 'text-[9px] px-2 py-0.5',
    pad: 'p-4',
  },
  lg: {
    container: 'aspect-[4/3] min-h-[240px] md:min-h-[300px]',
    icon: 'w-20 h-20',
    brand: 'text-sm',
    model: 'text-lg md:text-xl',
    badge: 'text-[10px] px-2.5 py-1',
    pad: 'p-5 md:p-7',
  },
} as const;

const ShoeImage = ({
  brand,
  model,
  imageURL,
  amazonASIN: _asin,
  size = 'md',
  className = '',
  showSourceBadge = false,
}: ShoeImageProps) => {
  const photo = resolveShoePhoto({ brand, model, imageURL: imageURL || '' });
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  // On a pre-rendered page the photo can finish loading (or fail) before React attaches, and then onLoad and onError
  // never fire for it. Check once on mount. A lazy photo that has not started yet can look "complete" too, so a
  // possible failure is confirmed with a second request before the drawn frame takes its place.
  useEffect(() => {
    const img = imgRef.current;
    if (!img?.complete) return;
    if (img.naturalWidth > 0) { setImgLoaded(true); return; }
    const probe = new Image();
    probe.referrerPolicy = 'no-referrer';
    probe.onerror = () => setImgError(true);
    probe.src = img.src;
    return () => { probe.onerror = null; };
  }, []);

  const accent = brandAccent[brand] || 'from-primary/25 via-primary/10 to-transparent';
  const s = sizeMap[size];

  const showRealImage = !!photo && !imgError;
  const effectiveSource = showRealImage ? photo.source : 'studio-frame';

  return (
    <div
      className={`group relative w-full ${s.container} rounded-2xl overflow-hidden border border-border/40 ${className}`}
      style={{
        // Listing photos have a white background, so a plain white frame lets them fill the card without a visible box.
        background: showRealImage ? '#ffffff' : 'radial-gradient(ellipse at 50% 30%, #ffffff 0%, #f4f6fa 55%, #dde2ec 100%)',
        boxShadow:
          '0 1px 0 hsla(0,0%,100%,0.6) inset, 0 12px 30px -16px rgba(0,0,0,0.45)',
      }}
    >
      {!showRealImage && <>
      {/* Brand-colored ambient glow */}
      <div
        className={`absolute inset-0 bg-gradient-to-br ${accent} opacity-50 pointer-events-none transition-opacity duration-500 group-hover:opacity-70`}
      />

      {/* Soft studio vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 110%, rgba(0,0,0,0.18) 0%, transparent 55%)',
        }}
      />

      {/* Floor contact shadow under the shoe */}
      <div className="absolute inset-x-[12%] bottom-[8%] h-3 bg-black/30 blur-2xl rounded-full" />
      </>}

      {showRealImage ? (
        <>
          {/* Shimmer behind the photo until it is there. The photo itself is never hidden, so it shows without waiting for JavaScript. */}
          {!imgLoaded && (
            <div className="absolute inset-0 shimmer bg-gradient-to-br from-slate-200/40 to-slate-300/40" />
          )}
          <img
            ref={imgRef}
            src={photo!.url}
            referrerPolicy="no-referrer"
            alt={`${brand} ${model} running shoe`}
            loading="lazy"
            decoding="async"
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgError(true)}
            className={`absolute inset-0 w-full h-full object-contain ${s.pad}`}
          />
        </>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4">
          <div
            className={`${s.icon} rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center mb-2 backdrop-blur-sm`}
          >
            <Footprints className="w-1/2 h-1/2 text-primary" strokeWidth={1.5} />
          </div>
          <div className={`${s.brand} font-bold uppercase tracking-[0.2em] text-primary/90`}>{brand}</div>
          <div className={`${s.model} font-bold text-foreground leading-tight max-w-full px-2`}>{model}</div>
        </div>
      )}

      {/* Premium top sheen */}
      <div className="absolute top-0 left-0 right-0 h-1/3 bg-gradient-to-b from-white/[0.5] via-white/[0.08] to-transparent pointer-events-none mix-blend-overlay" />

      {/* Inner border highlight */}
      <div className="absolute inset-0 rounded-2xl pointer-events-none ring-1 ring-inset ring-white/10" />

      {/* Source badge */}
      {showSourceBadge && (
        <div
          className={`absolute top-2 right-2 ${s.badge} font-bold uppercase tracking-wider rounded-md backdrop-blur-md flex items-center gap-1 z-10 shadow-sm ${
            effectiveSource === 'studio-frame'
              ? 'bg-secondary/80 text-muted-foreground border border-border/40'
              : 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
          }`}
          title={
            effectiveSource === 'studio-frame'
              ? 'Branded studio frame fallback'
              : effectiveSource === 'amazon'
                ? 'Photo from the Amazon listing we link to'
                : 'Real product photo'
          }
        >
          {effectiveSource === 'studio-frame' ? (
            <><Sparkles className="w-2.5 h-2.5" /> Studio</>
          ) : (
            <><Camera className="w-2.5 h-2.5" /> {effectiveSource === 'amazon' ? 'Amazon photo' : 'Real Photo'}</>
          )}
        </div>
      )}
    </div>
  );
};

export default ShoeImage;
