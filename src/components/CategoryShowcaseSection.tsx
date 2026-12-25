import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { FEATURED_HOME_CATEGORY_IDS } from '../data/categories';
import { resolveCategoryImage } from '../data/categoryImages';
import {
  fetchPublicCategoryCounts,
  fetchPublishedShops,
  fetchStructuredCategories,
} from '../services/platformService';
import {
  getDefaultStructuredCategories,
  type CategoryCountSummary,
  type StructuredCategory,
} from '../utils/categoryTaxonomy';

interface CategoryShowcaseSectionProps {
  onOpenCategory: (slug: string) => void;
  onViewAllCategories: () => void;
}

export function CategoryShowcaseSection({
  onOpenCategory,
  onViewAllCategories,
}: CategoryShowcaseSectionProps) {
  const [categories, setCategories] = useState<StructuredCategory[]>(() =>
    getDefaultStructuredCategories()
  );
  const [counts, setCounts] = useState<CategoryCountSummary | null>(null);
  const [countsLoaded, setCountsLoaded] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [cats, shops] = await Promise.all([
          fetchStructuredCategories(false),
          fetchPublishedShops().catch(() => []),
        ]);
        if (!active) return;
        setCategories(cats);
        const summary = await fetchPublicCategoryCounts(shops, cats).catch(() => null);
        if (!active) return;
        setCounts(summary);
      } finally {
        if (active) setCountsLoaded(true);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const activeCategories = categories.filter((cat) => cat.isActive);
  const featuredCategories = activeCategories
    .filter((cat) => FEATURED_HOME_CATEGORY_IDS.includes(cat.categoryId))
    .slice(0, 6);
  const secondaryCategories = activeCategories.filter(
    (cat) => !featuredCategories.some((f) => f.categoryId === cat.categoryId)
  );

  if (featuredCategories.length === 0) return null;

  return (
    <section
      id="categories"
      aria-labelledby="categories-heading"
      className="py-16 sm:py-20 bg-[#F4EFE4] border-y border-[#0F2E22]/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-9 sm:mb-11">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8A631D] mb-2">
              Browse by Department
            </p>
            <h2
              id="categories-heading"
              className="font-display text-3xl sm:text-4xl font-semibold text-[#0F2E22] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Shop Smart Categories
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#475950] leading-relaxed">
              Explore curated departments across all approved, published Kasuwanci Link storefronts.
            </p>
          </div>

          <button
            type="button"
            onClick={onViewAllCategories}
            className="self-start md:self-auto min-h-11 px-5 py-2.5 inline-flex items-center gap-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
          >
            View All {activeCategories.length} Categories
            <ArrowRight className="w-4 h-4 text-[#E5C88B]" />
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5 lg:gap-6">
          {featuredCategories.map((category) => {
            const imageUrl = resolveCategoryImage(category.categoryId);
            const hasLoadError = failedImages[category.categoryId];
            const productCount = counts?.byCategory[category.categoryId] ?? 0;

            return (
              <button
                key={category.categoryId}
                type="button"
                onClick={() => onOpenCategory(category.slug)}
                className="group relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#EAE2D3] text-left shadow-[0_12px_30px_-16px_rgba(15,46,34,0.34)] ring-1 ring-[#0F2E22]/10 hover:ring-[#C59B48]/70 transition-all duration-200 ease-out hover:-translate-y-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F2E22]"
              >
                {imageUrl && !hasLoadError ? (
                  <img
                    src={imageUrl}
                    alt={`${category.name} products`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [category.categoryId]: true }))
                    }
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#174030] via-[#0F2E22] to-[#0A1E16]" />
                )}

                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0A1E16]/88 via-[#0A1E16]/28 to-transparent transition-opacity duration-200 group-hover:from-[#0A1E16]/92"
                />

                <div className="relative z-10 h-full w-full p-3.5 sm:p-5 lg:p-6 flex flex-col justify-end">
                  <div className="flex items-end justify-between gap-2 sm:gap-4">
                    <div className="min-w-0">
                      <h3 className="font-display text-base sm:text-xl lg:text-2xl font-semibold text-[#FAF7F0] leading-tight tracking-tight drop-shadow-sm">
                        {category.name}
                      </h3>
                      <p className="mt-1 font-mono-num tabular-nums text-[11px] sm:text-xs font-medium text-[#E5C88B]">
                        {countsLoaded
                          ? `${productCount} ${productCount === 1 ? 'listing' : 'listings'}`
                          : 'Loading…'}
                      </p>
                    </div>

                    <span
                      aria-hidden="true"
                      className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#FAF7F0]/14 text-[#E5C88B] backdrop-blur-sm ring-1 ring-[#FAF7F0]/25 transition-all duration-200 group-hover:bg-[#C59B48] group-hover:text-[#0F2E22] group-hover:ring-[#C59B48] shrink-0"
                    >
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {secondaryCategories.length > 0 && (
          <div className="mt-8 pt-6 border-t border-[#0F2E22]/10 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm">
            <span className="font-semibold text-[#0F2E22] whitespace-nowrap">
              More departments:
            </span>
            {secondaryCategories.map((cat, idx) => (
              <span key={cat.categoryId} className="inline-flex items-center gap-4">
                {idx > 0 && (
                  <span aria-hidden="true" className="text-[#C59B48]/75">
                    ·
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onOpenCategory(cat.slug)}
                  className="text-[#354B41] hover:text-[#0F2E22] hover:underline underline-offset-4 decoration-[#C59B48] transition-colors whitespace-nowrap cursor-pointer"
                >
                  {cat.name}
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
