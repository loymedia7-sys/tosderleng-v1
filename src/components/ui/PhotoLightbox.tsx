import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import { getOptimizedImageUrl } from '../../lib/cloudinary';

export interface LightboxPhoto {
  url: string;
  caption?: string;
  attribution?: string;
}

interface PhotoLightboxProps {
  photos: LightboxPhoto[];
  initialIndex: number;
  onClose: () => void;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({
  photos,
  initialIndex,
  onClose,
}) => {
  const [index, setIndex] = useState(initialIndex);
  const [zoomed, setZoomed] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const prev = () => {
    setZoomed(false);
    setIndex((i) => (i - 1 + photos.length) % photos.length);
  };

  const next = () => {
    setZoomed(false);
    setIndex((i) => (i + 1) % photos.length);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const current = photos[index];
  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col bg-black/95 text-white backdrop-blur-md"
      onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchStartX === null) return;
        const delta = e.changedTouches[0].clientX - touchStartX;
        if (delta > 50) prev();
        if (delta < -50) next();
        setTouchStartX(null);
      }}
    >
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-sm font-medium text-white/80">
          {index + 1} / {photos.length}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
            aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
          >
            {zoomed ? <ZoomOut className="h-5 w-5" /> : <ZoomIn className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
            aria-label="Close gallery"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4">
        {photos.length > 1 && (
          <button
            type="button"
            onClick={prev}
            className="absolute left-3 z-10 flex h-12 w-12 items-center justify-center rounded-full bg-black/50 text-white transition hover:bg-black/80"
            aria-label="Previous photo"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        <img
          src={getOptimizedImageUrl(current.url, { width: 1600 })}
          alt={current.caption || 'Battambang photo'}
          onClick={() => setZoomed((z) => !z)}
          className={`max-h-[75vh] max-w-full cursor-zoom-in rounded-xl object-contain transition-transform duration-300 ${
            zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
          }`}
        />

        {photos.length > 1 && (
          <button
            type="button"
            onClick={next}
            className="absolute right-3 z-10 flex h-12 w-12 items-center justify-center rounded-full bg-black/50 text-white transition hover:bg-black/80"
            aria-label="Next photo"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>

      <div className="safe-bottom border-t border-white/10 px-4 py-3 text-center">
        {current.caption && <p className="text-sm font-medium text-white">{current.caption}</p>}
        {current.attribution && (
          <p className="mt-0.5 text-xs text-white/60">© {current.attribution}</p>
        )}
      </div>
    </div>
  );
};
