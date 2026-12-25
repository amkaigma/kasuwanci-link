import { useEffect, useState } from 'react';
import type { ArtworkVariant } from '../types/store';

interface ProductArtworkProps {
  name: string;
  imageUrl?: string;
  imagePosition?: 'center' | 'top';
  variant: ArtworkVariant;
  accentTone: string;
  secondaryTone: string;
  className?: string;
}

export function ProductArtwork({
  name,
  imageUrl,
  imagePosition = 'center',
  variant,
  accentTone,
  secondaryTone,
  className = '',
}: ProductArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  if (imageUrl && !imgFailed && variant === 'photo') {
    const positionClass = imagePosition === 'top' ? 'object-top' : 'object-center';
    return (
      <div className={`relative w-full h-full bg-[#F6F1E6] overflow-hidden ${className}`}>
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover ${positionClass} transition-transform duration-500 ease-out group-hover:scale-[1.035]`}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full h-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#F4EFE3] via-[#EDE5D4] to-[#E3D8C2] ${className}`}
      role="img"
      aria-label={name}
    >
      {/* Subtle studio stone plinth shadow */}
      <div
        className="absolute inset-x-8 bottom-4 h-6 rounded-full bg-[#0F2E22]/10 blur-md"
        aria-hidden="true"
      />

      {variant === 'adire-boubou' && (
        <svg viewBox="0 0 240 180" className="w-4/5 h-4/5 drop-shadow-sm" aria-hidden="true">
          <path
            d="M74 28 L102 22 C110 34 130 34 138 22 L166 28 L202 68 L184 94 L164 78 L164 156 L76 156 L76 78 L56 94 L38 68 Z"
            fill={accentTone}
            stroke="#0A2118"
            strokeWidth="1.5"
          />
          <path d="M102 24 C112 38 128 38 138 24" fill="none" stroke={secondaryTone} strokeWidth="2.5" />
          <circle cx="120" cy="76" r="18" fill="none" stroke={secondaryTone} strokeWidth="1.4" strokeDasharray="3 3" />
          <circle cx="120" cy="76" r="9" fill="none" stroke="#C59B48" strokeWidth="1.4" />
          <path d="M92 122 Q120 112 148 122" fill="none" stroke={secondaryTone} strokeWidth="1.4" strokeDasharray="4 3" />
          <path d="M88 134 Q120 124 152 134" fill="none" stroke="#C59B48" strokeWidth="1.2" />
        </svg>
      )}

      {variant === 'suede-slippers' && (
        <svg viewBox="0 0 240 180" className="w-4/5 h-4/5 drop-shadow-sm" aria-hidden="true">
          {/* Left slipper */}
          <g transform="translate(36, 44) rotate(-8 45 50)">
            <ellipse cx="48" cy="54" rx="26" ry="48" fill="#D5C7AE" stroke="#0F2E22" strokeWidth="1.2" />
            <path
              d="M23 50 C22 18 35 6 48 6 C61 6 74 18 73 50 C62 42 34 42 23 50 Z"
              fill={accentTone}
            />
            <path d="M32 32 L64 32" stroke={secondaryTone} strokeWidth="2" strokeLinecap="round" />
          </g>
          {/* Right slipper */}
          <g transform="translate(114, 38) rotate(8 45 50)">
            <ellipse cx="48" cy="54" rx="26" ry="48" fill="#D5C7AE" stroke="#0F2E22" strokeWidth="1.2" />
            <path
              d="M23 50 C22 18 35 6 48 6 C61 6 74 18 73 50 C62 42 34 42 23 50 Z"
              fill={accentTone}
            />
            <path d="M32 32 L64 32" stroke={secondaryTone} strokeWidth="2" strokeLinecap="round" />
          </g>
        </svg>
      )}

      {variant === 'zanna-cap' && (
        <svg viewBox="0 0 240 180" className="w-4/5 h-4/5 drop-shadow-sm" aria-hidden="true">
          <rect x="44" y="130" width="152" height="14" rx="4" fill="#DDD2BC" />
          <path
            d="M66 130 L66 64 C66 44 174 44 174 64 L174 130 Z"
            fill={accentTone}
            stroke="#C59B48"
            strokeWidth="1.5"
          />
          <ellipse cx="120" cy="64" rx="54" ry="14" fill="#FAF7F0" stroke="#C59B48" strokeWidth="1.3" />
          <path d="M74 84 L166 84 M74 102 L166 102 M74 120 L166 120" stroke={secondaryTone} strokeWidth="1.4" strokeDasharray="5 4" />
          <path d="M94 74 L106 94 L94 114 M120 74 L132 94 L120 114 M146 74 L158 94 L146 114" fill="none" stroke="#0F2E22" strokeWidth="1.3" opacity="0.55" />
        </svg>
      )}

      {variant === 'linen-set' && (
        <svg viewBox="0 0 240 180" className="w-4/5 h-4/5 drop-shadow-sm" aria-hidden="true">
          <rect x="64" y="34" width="112" height="114" rx="6" fill={accentTone} stroke="#B8AA92" strokeWidth="1.4" />
          <path d="M98 34 L120 48 L142 34" fill="none" stroke={secondaryTone} strokeWidth="2" />
          <line x1="120" y1="48" x2="120" y2="92" stroke={secondaryTone} strokeWidth="2" />
          <circle cx="120" cy="58" r="2.2" fill="#B88A38" />
          <circle cx="120" cy="70" r="2.2" fill="#B88A38" />
          <circle cx="120" cy="82" r="2.2" fill="#B88A38" />
          <rect x="86" y="108" width="68" height="28" rx="3" fill="#FAF7F0" stroke="#C5B89E" strokeWidth="1" />
          <line x1="64" y1="100" x2="176" y2="100" stroke="#C5B89E" strokeWidth="1.2" />
        </svg>
      )}

      {variant === 'leather-sandals' && (
        <svg viewBox="0 0 240 180" className="w-4/5 h-4/5 drop-shadow-sm" aria-hidden="true">
          <g transform="translate(42, 34) rotate(-6 40 55)">
            <ellipse cx="42" cy="58" rx="24" ry="50" fill="#DFD1B8" stroke="#6B3E1E" strokeWidth="1.8" />
            <path d="M22 36 L64 62 M62 36 L20 62" stroke={accentTone} strokeWidth="11" strokeLinecap="round" />
            <path d="M22 36 L64 62 M62 36 L20 62" stroke="#C59B48" strokeWidth="1.1" strokeDasharray="3 3" />
          </g>
          <g transform="translate(116, 36) rotate(6 40 55)">
            <ellipse cx="42" cy="58" rx="24" ry="50" fill="#DFD1B8" stroke="#6B3E1E" strokeWidth="1.8" />
            <path d="M22 36 L64 62 M62 36 L20 62" stroke={accentTone} strokeWidth="11" strokeLinecap="round" />
            <path d="M22 36 L64 62 M62 36 L20 62" stroke="#C59B48" strokeWidth="1.1" strokeDasharray="3 3" />
          </g>
        </svg>
      )}

      {variant === 'silk-scarf' && (
        <svg viewBox="0 0 240 180" className="w-4/5 h-4/5 drop-shadow-sm" aria-hidden="true">
          <path
            d="M48 44 Q120 26 188 46 L176 144 Q112 126 42 142 Z"
            fill={accentTone}
            stroke="#C59B48"
            strokeWidth="2"
          />
          <path
            d="M58 54 Q120 38 178 56 L168 134 Q112 118 52 132 Z"
            fill="none"
            stroke={secondaryTone}
            strokeWidth="1.4"
          />
          <circle cx="115" cy="90" r="22" fill="none" stroke={secondaryTone} strokeWidth="1.5" />
          <path d="M98 90 Q115 72 132 90 Q115 108 98 90 Z" fill={secondaryTone} opacity="0.85" />
        </svg>
      )}

      {variant === 'brass-cuff' && (
        <svg viewBox="0 0 240 180" className="w-4/5 h-4/5 drop-shadow-sm" aria-hidden="true">
          <rect x="48" y="122" width="144" height="16" rx="4" fill="#DDD2BC" />
          <path
            d="M72 92 C72 52 168 52 168 92 C168 118 144 126 132 124"
            fill="none"
            stroke={accentTone}
            strokeWidth="18"
            strokeLinecap="round"
          />
          <path
            d="M72 92 C72 52 168 52 168 92 C168 118 144 126 132 124"
            fill="none"
            stroke="#F2DC9F"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.7"
          />
          <path
            d="M72 92 C72 118 96 126 108 124"
            fill="none"
            stroke={accentTone}
            strokeWidth="18"
            strokeLinecap="round"
          />
        </svg>
      )}
    </div>
  );
}
