import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, MapPin, RefreshCw, Star, Store } from 'lucide-react';
import { fetchFeaturedShops } from '../services/platformService';
import type { ShopProfile } from '../types/store';
import { MAX_FEATURED_SHOPS_HOME } from '../utils/featuredShops';
import {
  OpeningStatusInline,
  StorefrontCoverImage,
  StorefrontLogo,
} from './StorefrontShared';

interface FeaturedShopsSectionProps {
  onOpenStorefront: (slug: string) => void;
  onViewAllShops: () => void;
  onViewFeatured: () => void;
}

export function FeaturedShopsSection({
  onOpenStorefront,
  onViewAllShops,
  onViewFeatured,
}: FeaturedShopsSectionProps) {
  const [shops, setShops] = useState<ShopProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadFeatured = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const list = await fetchFeaturedShops(MAX_FEATURED_SHOPS_HOME);
      setShops(list);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to load featured shops right now.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeatured();
  }, [loadFeatured]);

  const gridClass =
    shops.length <= 2
      ? 'grid-cols-1 md:grid-cols-2'
      : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  return (
    <section
      id="featured-shops"
      aria-labelledby="featured-shops-heading"
      className="bg-white border-y border-[#0F2E22]/10 py-16 sm:py-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#8A631D] uppercase">
              <Star className="w-3.5 h-3.5 fill-[#C59B48] text-[#8A631D]" />
              Editorially Highlighted
            </p>
            <h2
              id="featured-shops-heading"
              className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#0F2E22] leading-tight [text-wrap:balance]"
            >
              Featured Shops
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#475950] leading-relaxed">
              Approved independent businesses hand-selected by the Kasuwanci Link team. Browse
              their live storefronts and place orders directly on WhatsApp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {shops.length > 0 && (
              <button
                type="button"
                onClick={onViewFeatured}
                className="min-h-10 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#8A631D] bg-[#FAF7F0] border border-[#C59B48]/45 hover:border-[#8A631D] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                See All Featured
              </button>
            )}
            <button
              type="button"
              onClick={onViewAllShops}
              className="min-h-10 inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              View All Shops
              <ArrowRight className="w-4 h-4 text-[#E5C88B]" />
            </button>
          </div>
        </div>

        {/* Content States */}
        {loading ? (
          <div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            aria-label="Loading featured shops"
          >
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="rounded-xl bg-[#FAF7F0] border border-[#0F2E22]/10 overflow-hidden animate-pulse"
              >
                <div className="h-40 bg-[#E6DEC9]" />
                <div className="p-6 pt-0 space-y-4">
                  <div className="-mt-8 w-16 h-16 rounded-xl bg-[#D8CEB7] border-2 border-[#FAF7F0]" />
                  <div className="space-y-2">
                    <div className="h-3 w-24 rounded bg-[#E6DEC9]" />
                    <div className="h-6 w-2/3 rounded bg-[#DDD4BD]" />
                    <div className="h-3 w-1/2 rounded bg-[#E6DEC9]" />
                  </div>
                  <div className="h-10 w-full rounded-lg bg-[#E6DEC9]" />
                </div>
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div className="p-8 rounded-2xl bg-[#FAF7F0] border border-[#9E3B2B]/25 text-center space-y-4">
            <p className="text-sm font-medium text-[#7A271A]">{errorMessage}</p>
            <button
              type="button"
              onClick={() => void loadFeatured()}
              className="min-h-10 inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Try Again
            </button>
          </div>
        ) : shops.length === 0 ? (
          <div className="p-10 sm:p-12 rounded-2xl bg-[#FAF7F0] border border-[#0F2E22]/12 text-center space-y-4">
            <Store className="w-10 h-10 text-[#8A631D] mx-auto opacity-80" />
            <h3 className="font-display text-2xl font-semibold text-[#0F2E22]">
              No Featured Shops Selected Yet
            </h3>
            <p className="text-sm text-[#475950] max-w-md mx-auto leading-relaxed">
              Our team regularly highlights approved, publicly published businesses here. In the
              meantime, browse all live storefronts in the marketplace directory.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onViewAllShops}
                className="min-h-11 inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors cursor-pointer"
              >
                Explore All Approved Shops
                <ArrowRight className="w-4 h-4 text-[#E5C88B]" />
              </button>
            </div>
          </div>
        ) : (
          <div className={`grid ${gridClass} gap-6`}>
            {shops.map((shop) => {
              const slug = shop.slug || shop.businessId;
              return (
                <article
                  key={shop.businessId}
                  className="group rounded-xl bg-[#FAF7F0] border border-[#C59B48]/45 hover:border-[#8A631D] transition-colors overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <StorefrontCoverImage
                      src={shop.bannerUrl}
                      alt={`${shop.name} storefront banner`}
                      className="h-40 sm:h-44"
                      hoverZoom
                    >
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#0A2118]/75 via-[#0A2118]/15 to-transparent pointer-events-none"
                      />
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0A2118]/85 border border-[#C59B48]/60 text-[11px] font-semibold tracking-wide text-[#E5C88B] uppercase">
                        <Star className="w-3 h-3 fill-[#C59B48] text-[#C59B48]" />
                        Featured
                      </span>
                    </StorefrontCoverImage>

                    <div className="px-6 pb-4 pt-0 space-y-3">
                      <div className="-mt-8 relative z-10 flex items-end justify-between gap-3">
                        <StorefrontLogo
                          src={shop.logoUrl}
                          name={shop.name}
                          sizeClass="w-16 h-16 text-xl"
                          ringClass="border-2 border-[#FAF7F0] shadow-sm"
                        />
                        <div className="text-xs pb-0.5">
                          <OpeningStatusInline status={shop.openingStatus} compact />
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[#8A631D] truncate">
                          {shop.category}
                        </p>
                        <h3 className="mt-0.5 font-display text-xl sm:text-2xl font-semibold text-[#0F2E22] leading-snug truncate">
                          {shop.name}
                        </h3>
                        <p className="mt-1 text-xs text-[#5E6E66] inline-flex items-center gap-1 max-w-full">
                          <MapPin className="w-3.5 h-3.5 shrink-0 text-[#8A631D]" />
                          <span className="truncate">{shop.location}</span>
                        </p>
                      </div>

                      <p className="text-sm text-[#475950] leading-relaxed line-clamp-2">
                        {shop.description ||
                          `Browse verified products and order directly on WhatsApp from ${shop.name}.`}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-2">
                    <a
                      href={`/shop/${encodeURIComponent(slug)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenStorefront(slug);
                      }}
                      className="min-h-11 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors"
                    >
                      View Shop
                      <ArrowRight className="w-4 h-4 text-[#E5C88B]" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
