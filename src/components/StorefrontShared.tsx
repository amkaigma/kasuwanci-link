import { useEffect, useState } from 'react';
import { Clock, Package } from 'lucide-react';
import type { OpeningStatus } from '../types/store';

export function getOpeningStatusMeta(status?: OpeningStatus): {
  label: string;
  shortLabel: string;
  isOpen: boolean;
  textClass: string;
} {
  if (status === 'closed') {
    return {
      label: 'Temporarily Closed',
      shortLabel: 'Closed',
      isOpen: false,
      textClass: 'text-[#7A271A]',
    };
  }
  if (status === 'by_appointment') {
    return {
      label: 'By Appointment / Pre-Order',
      shortLabel: 'Pre-Order',
      isOpen: true,
      textClass: 'text-[#8A631D]',
    };
  }
  return {
    label: 'Open for Orders',
    shortLabel: 'Open',
    isOpen: true,
    textClass: 'text-[#0F2E22]',
  };
}

export function OpeningStatusInline({
  status,
  hours,
  light = false,
  compact = false,
}: {
  status?: OpeningStatus;
  hours?: string;
  light?: boolean;
  compact?: boolean;
}) {
  const meta = getOpeningStatusMeta(status);
  const colorClass = light
    ? status === 'closed'
      ? 'text-[#F5C2B8]'
      : status === 'by_appointment'
        ? 'text-[#E5C88B]'
        : 'text-[#D8EEDB]'
    : meta.textClass;

  return (
    <span className={`inline-flex items-center gap-1.5 font-medium ${colorClass}`}>
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>{compact ? meta.shortLabel : meta.label}</span>
      {hours && !compact && (
        <span className={light ? 'text-[#FAF7F0]/80 font-normal' : 'text-[#5E6E66] font-normal'}>
          · {hours}
        </span>
      )}
    </span>
  );
}

export function StorefrontCoverImage({
  src,
  alt,
  className = 'h-28',
  hoverZoom = false,
  children,
}: {
  src?: string;
  alt: string;
  className?: string;
  hoverZoom?: boolean;
  children?: React.ReactNode;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [src]);
  const hasImage = Boolean(src && src.trim() && !broken);

  return (
    <div className={`relative w-full overflow-hidden bg-[#0F2E22] ${className}`}>
      {hasImage ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className={`w-full h-full object-cover ${hoverZoom ? 'group-hover:scale-[1.03] transition-transform duration-300' : ''}`}
        />
      ) : (
        <div
          aria-hidden="true"
          className="w-full h-full bg-[#0F2E22] relative"
          style={{
            backgroundImage:
              'radial-gradient(circle at 85% 20%, rgba(197, 155, 72, 0.22), transparent 55%), linear-gradient(135deg, #0F2E22 0%, #174030 58%, #0A2118 100%)',
          }}
        >
          <div className="absolute inset-0 opacity-[0.07] bg-[linear-gradient(to_right,#E5C88B_1px,transparent_1px),linear-gradient(to_bottom,#E5C88B_1px,transparent_1px)] bg-[size:28px_28px]" />
        </div>
      )}
      {children}
    </div>
  );
}

export function StorefrontLogo({
  src,
  name,
  sizeClass = 'w-14 h-14 text-lg',
  ringClass = 'border border-[#0F2E22]/12',
  fit = 'contain',
}: {
  src?: string;
  name: string;
  sizeClass?: string;
  ringClass?: string;
  fit?: 'cover' | 'contain';
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [src]);
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  if (src && src.trim() && !broken) {
    return (
      <div
        className={`${sizeClass} aspect-square rounded-xl bg-white overflow-hidden shrink-0 flex items-center justify-center ${ringClass}`}
      >
        <img
          src={src}
          alt={`${name} logo`}
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className={`w-full h-full ${fit === 'cover' ? 'object-cover' : 'object-contain p-1'}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} aspect-square rounded-xl bg-[#0F2E22] text-[#E5C88B] font-display font-semibold flex items-center justify-center shrink-0 ${ringClass}`}
    >
      {initials || 'KL'}
    </div>
  );
}

export function StorefrontProductImage({
  src,
  alt,
  category,
  hoverZoom = false,
}: {
  src?: string;
  alt: string;
  category?: string;
  hoverZoom?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
  }, [src]);

  if (!src || !src.trim() || broken) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center text-[#8A631D]/70 p-4 bg-[#EFE9DC]">
        <Package className="w-9 h-9" />
        {category && (
          <span className="mt-2 text-xs font-medium text-[#5E6E66] text-center line-clamp-1">
            {category}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className={`w-full h-full object-cover ${hoverZoom ? 'group-hover:scale-[1.03] transition-transform duration-300' : ''}`}
    />
  );
}
