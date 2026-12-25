import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronRight, Store } from 'lucide-react';
import { resolveCategoryImage } from '../data/categoryImages';
import {
  fetchPublicCategoryCounts,
  fetchPublishedShops,
  fetchStructuredCategories,
} from '../services/platformService';
import type { ShopProfile } from '../types/store';
import {
  findCategoryBySlugOrId,
  getActiveSubcategories,
  getDefaultStructuredCategories,
  type CategoryCountSummary,
  type StructuredCategory,
} from '../utils/categoryTaxonomy';
import { BrandMark } from './BrandMark';
import { MarketplaceSearchPanel } from './MarketplaceSearchPanel';

interface CategoriesPageProps {
  activeSlug?: string;
  initialSubcategoryId?: string;
  initialQuery?: string;
  onNavigateHome: () => void;
  onNavigateCategories: () => void;
  onOpenCategory: (slug: string, subcategoryId?: string) => void;
  onOpenShops: () => void;
  onOpenStorefront: (slug: string) => void;
  onNavigatePortal: () => void;
  onSyncRouteParams?: (params: { q?: string; sub?: string }) => void;
}

export function CategoriesPage({
  activeSlug,
  initialSubcategoryId = 'All',
  initialQuery = '',
  onNavigateHome,
  onNavigateCategories,
  onOpenCategory,
  onOpenShops,
  onOpenStorefront,
  onNavigatePortal,
  onSyncRouteParams,
}: CategoriesPageProps) {
  const [categories, setCategories] = useState<StructuredCategory[]>(() =>
    getDefaultStructuredCategories()
  );
  const [shops, setShops] = useState<ShopProfile[]>([]);
  const [counts, setCounts] = useState<CategoryCountSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSub, setSelectedSub] = useState(initialSubcategoryId || 'All');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSelectedSub(initialSubcategoryId || 'All');
  }, [activeSlug, initialSubcategoryId]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [cats, liveShops] = await Promise.all([
          fetchStructuredCategories(false),
          fetchPublishedShops().catch(() => []),
        ]);
        if (!active) return;
        setCategories(cats);
        setShops(liveShops);
        const summary = await fetchPublicCategoryCounts(liveShops, cats).catch(() => null);
        if (!active) return;
        setCounts(summary);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const currentCategory = useMemo(
    () => (activeSlug ? findCategoryBySlugOrId(activeSlug, categories) : undefined),
    [activeSlug, categories]
  );

  const activeSubcategories = useMemo(
    () => getActiveSubcategories(currentCategory),
    [currentCategory]
  );

  const handleSelectSubcategory = useCallback(
    (nextSub: string) => {
      setSelectedSub(nextSub);
      onSyncRouteParams?.({ sub: nextSub === 'All' ? '' : nextSub });
    },
    [onSyncRouteParams]
  );

  const handleQueryChange = useCallback(
    (nextQuery: string) => {
      onSyncRouteParams?.({ q: nextQuery });
    },
    [onSyncRouteParams]
  );

  const markImageFailed = useCallback((categoryId: string) => {
    setFailedImages((prev) => (prev[categoryId] ? prev : { ...prev, [categoryId]: true }));
  }, []);

  const currentCategoryImage = currentCategory
    ? resolveCategoryImage(currentCategory.categoryId)
    : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0] text-[#13221B] overflow-x-hidden">
      {/* Shared Subpage Header */}
      <header className="sticky top-0 z-30 bg-[#FAF7F0]/95 backdrop-blur-sm border-b border-[#0F2E22]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onNavigateHome}
            className="focus-visible:outline-2 focus-visible:outline-[#0F2E22] rounded-md cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Kasuwanci Link Home"
          >
            <BrandMark />
          </button>

          <nav aria-label="Directory navigation" className="flex items-center gap-3 sm:gap-5 text-sm">
            <button
              type="button"
              onClick={onOpenShops}
              className="hidden sm:inline-flex items-center gap-1.5 text-[#354B41] hover:text-[#0F2E22] font-medium whitespace-nowrap cursor-pointer"
            >
              <Store className="w-4 h-4 text-[#8A631D]" />
              Live Shops
            </button>
            <button
              type="button"
              onClick={onNavigateCategories}
              className={`font-semibold whitespace-nowrap cursor-pointer ${
                activeSlug ? 'text-[#354B41] hover:text-[#0F2E22]' : 'text-[#0F2E22]'
              }`}
            >
              All Categories
            </button>
            <button
              type="button"
              onClick={onNavigatePortal}
              className="min-h-9 px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              Owner Portal
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#5E6E66] mb-6">
          <button
            type="button"
            onClick={onNavigateHome}
            className="hover:text-[#0F2E22] cursor-pointer"
          >
            Home
          </button>
          <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
          {currentCategory ? (
            <>
              <button
                type="button"
                onClick={onNavigateCategories}
                className="hover:text-[#0F2E22] cursor-pointer"
              >
                Categories
              </button>
              <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
              <span className="font-semibold text-[#0F2E22]">{currentCategory.name}</span>
            </>
          ) : (
            <span className="font-semibold text-[#0F2E22]">Categories</span>
          )}
        </nav>

        {/* MODE 1: All Categories Directory (/categories) */}
        {!activeSlug && (
          <div className="space-y-9 sm:space-y-11">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#0F2E22]/10">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8A631D] mb-2">
                  Marketplace Directory
                </p>
                <h1
                  className="font-display text-3xl sm:text-5xl font-semibold text-[#0F2E22] tracking-tight"
                  style={{ textWrap: 'balance' }}
                >
                  All Product Categories
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#475950] leading-relaxed">
                  Explore products across all {categories.length} departments and curated
                  subcategories from approved, published Kasuwanci Link merchants.
                </p>
              </div>
              <div className="text-left md:text-right shrink-0">
                <p className="text-xs uppercase tracking-wider text-[#5E6E66]">Public Listings</p>
                <p className="font-mono-num tabular-nums text-2xl sm:text-3xl font-semibold text-[#0F2E22]">
                  {loading ? '—' : counts?.totalPublicProducts ?? 0}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-5 lg:gap-6">
              {categories.map((cat) => {
                const img = resolveCategoryImage(cat.categoryId);
                const hasError = failedImages[cat.categoryId];
                const catCount = counts?.byCategory[cat.categoryId] ?? 0;
                const subs = getActiveSubcategories(cat);

                return (
                  <article
                    key={cat.categoryId}
                    className="group rounded-2xl bg-white shadow-[0_8px_28px_-14px_rgba(15,46,34,0.2)] ring-1 ring-[#0F2E22]/8 hover:ring-[#C59B48]/60 hover:-translate-y-0.5 transition-all duration-200 ease-out overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenCategory(cat.slug)}
                      className="block relative w-full aspect-[4/3] bg-[#EAE2D3] overflow-hidden cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#0F2E22]"
                      aria-label={`Browse ${cat.name}`}
                    >
                      {img && !hasError ? (
                        <img
                          src={img}
                          alt={`${cat.name} products`}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() => markImageFailed(cat.categoryId)}
                          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#174030] to-[#0A1E16]" />
                      )}
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0A1E16]/35 to-transparent pointer-events-none"
                      />
                    </button>

                    <div className="p-3.5 sm:p-4 lg:p-5 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenCategory(cat.slug)}
                            className="font-display text-base sm:text-lg lg:text-xl font-semibold text-[#0F2E22] group-hover:text-[#8A631D] transition-colors text-left leading-snug cursor-pointer"
                          >
                            {cat.name}
                          </button>
                          <span className="font-mono-num tabular-nums text-[11px] sm:text-xs font-medium text-[#5E6E66] whitespace-nowrap shrink-0">
                            {loading ? '—' : `${catCount} ${catCount === 1 ? 'item' : 'items'}`}
                          </span>
                        </div>

                        <p className="hidden sm:block mt-1.5 text-xs lg:text-[13px] text-[#475950] leading-relaxed line-clamp-2">
                          {cat.description}
                        </p>

                        {subs.length > 0 && (
                          <div className="hidden sm:flex mt-3 pt-2.5 border-t border-[#0F2E22]/8 flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] lg:text-xs text-[#5E6E66]">
                            {subs.slice(0, 4).map((sub, sIdx) => (
                              <span key={sub.id} className="inline-flex items-center gap-1.5">
                                {sIdx > 0 && (
                                  <span aria-hidden="true" className="text-[#C59B48]/75">
                                    ·
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onOpenCategory(cat.slug, sub.id)}
                                  className="hover:text-[#0F2E22] hover:underline underline-offset-2 cursor-pointer"
                                >
                                  {sub.name}
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenCategory(cat.slug)}
                        className="inline-flex items-center justify-between pt-2 border-t border-[#0F2E22]/8 text-xs font-semibold text-[#0F2E22] group-hover:text-[#8A631D] transition-colors cursor-pointer"
                      >
                        <span>Explore</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#8A631D] transition-transform duration-200 group-hover:translate-x-1" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* MODE 2: Unknown / Inactive Category */}
        {activeSlug && !loading && (!currentCategory || !currentCategory.isActive) && (
          <div className="py-16 text-center max-w-lg mx-auto space-y-4">
            <h1 className="font-display text-3xl font-semibold text-[#0F2E22]">
              Category Not Found
            </h1>
            <p className="text-sm text-[#475950] leading-relaxed">
              This category does not exist or is currently inactive. Please explore our active
              marketplace departments below.
            </p>
            <button
              type="button"
              onClick={onNavigateCategories}
              className="min-h-11 px-6 py-2.5 inline-flex items-center gap-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#E5C88B]" />
              Back to All Categories
            </button>
          </div>
        )}

        {/* MODE 3: Dedicated Category Page (/category/:slug) */}
        {activeSlug && currentCategory && currentCategory.isActive && (
          <div className="space-y-8">
            <div className="rounded-2xl bg-white shadow-[0_12px_32px_-18px_rgba(15,46,34,0.22)] ring-1 ring-[#0F2E22]/8 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8A631D]">
                  Department ·{' '}
                  <span className="font-mono-num tabular-nums">
                    {loading
                      ? 'Loading…'
                      : `${counts?.byCategory[currentCategory.categoryId] ?? 0} ${
                          (counts?.byCategory[currentCategory.categoryId] ?? 0) === 1
                            ? 'public product'
                            : 'public products'
                        }`}
                  </span>
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F2E22] tracking-tight">
                  {currentCategory.name}
                </h1>
                <p className="text-sm sm:text-base text-[#475950] max-w-2xl leading-relaxed">
                  {currentCategory.description}
                </p>
              </div>

              <div className="lg:col-span-5 relative aspect-[4/3] lg:aspect-auto lg:min-h-[240px] bg-[#EAE2D3] overflow-hidden">
                {currentCategoryImage && !failedImages[currentCategory.categoryId] ? (
                  <img
                    src={currentCategoryImage}
                    alt={`${currentCategory.name} department showcase`}
                    referrerPolicy="no-referrer"
                    onError={() => markImageFailed(currentCategory.categoryId)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#174030] to-[#0A1E16]" />
                )}
              </div>
            </div>

            {/* Interactive Subcategory Navigation Strip */}
            {activeSubcategories.length > 0 && (
              <section aria-label="Subcategories" className="space-y-2">
                <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#0F2E22]/10">
                  <button
                    type="button"
                    onClick={() => handleSelectSubcategory('All')}
                    className={`min-h-10 px-4 py-2 text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      selectedSub === 'All'
                        ? 'bg-[#0F2E22] text-[#FAF7F0]'
                        : 'text-[#354B41] hover:bg-[#EDE6D6]'
                    }`}
                  >
                    All {currentCategory.name}
                    {!loading && counts && (
                      <span className="ml-1.5 font-mono-num tabular-nums text-xs opacity-80">
                        ({counts.byCategory[currentCategory.categoryId] ?? 0})
                      </span>
                    )}
                  </button>
                  {activeSubcategories.map((sub) => {
                    const isSelected = selectedSub === sub.id;
                    const subCount = counts?.bySubcategory[currentCategory.categoryId]?.[sub.id] ?? 0;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleSelectSubcategory(sub.id)}
                        className={`min-h-10 px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#0F2E22] text-[#FAF7F0] font-semibold'
                            : 'text-[#354B41] hover:bg-[#EDE6D6]'
                        }`}
                      >
                        {sub.name}
                        {!loading && counts && (
                          <span className="ml-1.5 font-mono-num tabular-nums text-xs opacity-75">
                            ({subCount})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Reused Phase 3.1 Marketplace Search Engine locked to this Category */}
            <MarketplaceSearchPanel
              shops={shops}
              lockedCategoryId={currentCategory.categoryId}
              initialSubcategoryId={selectedSub}
              initialQuery={initialQuery}
              structuredCategories={categories}
              onSubcategoryChange={handleSelectSubcategory}
              onQueryChange={handleQueryChange}
              onOpenStorefront={onOpenStorefront}
              onBrowseAllShops={onOpenShops}
            />
          </div>
        )}
      </main>
    </div>
  );
}
