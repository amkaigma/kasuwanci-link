import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  MapPin,
  Search,
  Share2,
  Star,
  Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchPublishedShops } from '../services/platformService';
import type { ShopProfile } from '../types/store';
import { partitionDirectoryShops } from '../utils/featuredShops';
import { BrandMark } from './BrandMark';
import { MarketplaceSearchPanel } from './MarketplaceSearchPanel';
import {
  OpeningStatusInline,
  StorefrontCoverImage,
  StorefrontLogo,
} from './StorefrontShared';

type DirectoryMode = 'shops' | 'featured' | 'products';

interface StorefrontsDirectoryPageProps {
  onOpenStorefront: (slug: string) => void;
  onNavigateHome: () => void;
  onNavigatePortal: () => void;
  initialTab?: 'shops' | 'products';
  initialView?: 'all' | 'featured';
  initialQuery?: string;
}

export function StorefrontsDirectoryPage({
  onOpenStorefront,
  onNavigateHome,
  onNavigatePortal,
  initialTab = 'shops',
  initialView = 'all',
  initialQuery = '',
}: StorefrontsDirectoryPageProps) {
  const { user } = useAuth();
  const resolvedInitialMode: DirectoryMode =
    initialTab === 'products' ? 'products' : initialView === 'featured' ? 'featured' : 'shops';

  const [businesses, setBusinesses] = useState<ShopProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [activeMode, setActiveMode] = useState<DirectoryMode>(resolvedInitialMode);
  const [searchQuery, setSearchQuery] = useState(initialTab === 'shops' ? initialQuery : '');
  const [productQuery, setProductQuery] = useState(initialTab === 'products' ? initialQuery : '');
  const [productCountLabel, setProductCountLabel] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  useEffect(() => {
    setActiveMode(resolvedInitialMode);
    if (initialTab === 'products') {
      setProductQuery(initialQuery);
    } else if (initialQuery) {
      setSearchQuery(initialQuery);
    }
  }, [resolvedInitialMode, initialTab, initialQuery]);

  const syncUrlParams = useCallback((mode: DirectoryMode, q: string) => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    if (mode === 'products') params.set('tab', 'products');
    if (mode === 'featured') params.set('view', 'featured');
    if (q.trim()) params.set('q', q.trim());
    const qs = params.toString();
    const nextUrl = qs ? `/shops?${qs}` : '/shops';
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  const loadShops = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const list = await fetchPublishedShops();
      setBusinesses(list);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to load published storefronts.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadShops();
  }, [loadShops]);

  const allPartitioned = useMemo(() => partitionDirectoryShops(businesses), [businesses]);
  const totalFeaturedCount = allPartitioned.featured.length;

  const activeSourceShops = useMemo(
    () => (activeMode === 'featured' ? allPartitioned.featured : businesses),
    [activeMode, allPartitioned.featured, businesses]
  );

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(activeSourceShops.map((b) => b.category).filter(Boolean))
    ).sort();
    return ['All', ...unique];
  }, [activeSourceShops]);

  useEffect(() => {
    if (!categories.includes(selectedCategory)) {
      setSelectedCategory('All');
    }
  }, [categories, selectedCategory]);

  const filteredBusinesses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeSourceShops.filter((b) => {
      const matchesCat = selectedCategory === 'All' || b.category === selectedCategory;
      const matchesQuery =
        q.length === 0 ||
        b.name.toLowerCase().includes(q) ||
        b.location.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        (b.description || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [activeSourceShops, searchQuery, selectedCategory]);

  const filteredPartitioned = useMemo(
    () => partitionDirectoryShops(filteredBusinesses),
    [filteredBusinesses]
  );

  const handleProductCountChange = useCallback((count: number, hasMore: boolean) => {
    setProductCountLabel(`${count}${hasMore ? '+' : ''}`);
  }, []);

  const handleProductQueryChange = useCallback(
    (nextQuery: string) => {
      setProductQuery(nextQuery);
      if (activeMode === 'products') {
        syncUrlParams('products', nextQuery);
      }
    },
    [activeMode, syncUrlParams]
  );

  const handleSwitchMode = (mode: DirectoryMode) => {
    setActiveMode(mode);
    syncUrlParams(mode, mode === 'products' ? productQuery : searchQuery);
  };

  const handleShareShop = async (shop: ShopProfile) => {
    const slug = shop.slug || shop.businessId;
    const shareUrl = `${window.location.origin}/shop/${encodeURIComponent(slug)}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${shop.name} — Kasuwanci Link`,
          text: shop.description || `Shop ${shop.name} on Kasuwanci Link`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedSlug(slug);
      window.setTimeout(() => setCopiedSlug((prev) => (prev === slug ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const renderShopCard = (biz: ShopProfile, isFeaturedCard: boolean) => {
    const slug = biz.slug || biz.businessId;
    const isCopied = copiedSlug === slug;

    return (
      <article
        key={biz.businessId}
        className={`group rounded-xl overflow-hidden flex flex-col justify-between transition-colors ${
          isFeaturedCard
            ? 'bg-white border border-[#C59B48]/55 hover:border-[#8A631D]'
            : 'bg-white border border-[#0F2E22]/12 hover:border-[#0F2E22]/35'
        }`}
      >
        <div>
          <StorefrontCoverImage
            src={biz.bannerUrl}
            alt={`${biz.name} banner`}
            className={isFeaturedCard ? 'h-36' : 'h-32'}
            hoverZoom
          >
            {isFeaturedCard && (
              <>
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0A2118]/70 via-[#0A2118]/10 to-transparent pointer-events-none"
                />
                <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0A2118]/85 border border-[#C59B48]/60 text-[11px] font-semibold tracking-wide text-[#E5C88B] uppercase">
                  <Star className="w-3 h-3 fill-[#C59B48] text-[#C59B48]" />
                  Featured
                </span>
              </>
            )}
          </StorefrontCoverImage>

          <div className="p-6 pt-0 space-y-3">
            <div className="-mt-8 relative z-10 flex items-end justify-between gap-3">
              <StorefrontLogo
                src={biz.logoUrl}
                name={biz.name}
                sizeClass="w-16 h-16 text-xl"
                ringClass="border-2 border-white shadow-sm"
              />
              <OpeningStatusInline status={biz.openingStatus} compact />
            </div>

            <div>
              <p className="text-xs font-semibold text-[#8A631D] truncate">{biz.category}</p>
              <h2 className="mt-0.5 font-display text-xl font-semibold text-[#0F2E22] leading-snug truncate">
                {biz.name}
              </h2>
              <p className="mt-1 text-xs text-[#5E6E66] inline-flex items-center gap-1 max-w-full">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-[#8A631D]" />
                <span className="truncate">{biz.location}</span>
              </p>
              {biz.openingHours && (
                <p className="mt-1 text-xs text-[#5E6E66] truncate">Hours: {biz.openingHours}</p>
              )}
            </div>

            <p className="text-sm text-[#475950] leading-relaxed line-clamp-3">
              {biz.description ||
                `Explore quality products and order directly via WhatsApp from ${biz.name}.`}
            </p>
          </div>
        </div>

        <div className="px-6 pb-6 pt-2 flex items-center gap-2.5">
          <a
            href={`/shop/${encodeURIComponent(slug)}`}
            onClick={(e) => {
              e.preventDefault();
              onOpenStorefront(slug);
            }}
            className="min-h-11 flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors"
          >
            {isFeaturedCard ? 'View Shop' : 'Visit Storefront'}
            <ArrowRight className="w-4 h-4 text-[#E5C88B]" />
          </a>

          <button
            type="button"
            onClick={() => void handleShareShop(biz)}
            aria-label={`Share ${biz.name}`}
            title="Share shop link"
            className="min-h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-lg border border-[#0F2E22]/18 text-[#0F2E22] hover:bg-[#FAF7F0] cursor-pointer"
          >
            {isCopied ? <Check className="w-4 h-4 text-[#0F2E22]" /> : <Share2 className="w-4 h-4" />}
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#13221B] flex flex-col overflow-x-clip">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-[#FAF7F0]/95 backdrop-blur-sm border-b border-[#0F2E22]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onNavigateHome}
            className="whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F2E22] rounded-md"
            aria-label="Kasuwanci Link Home"
          >
            <BrandMark />
          </button>

          <nav className="hidden sm:flex items-center gap-6 text-sm font-medium text-[#354B41]">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1.5 hover:text-[#0F2E22] whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Main Website
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onNavigatePortal}
              className="min-h-10 inline-flex items-center justify-center px-4 sm:px-5 py-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {user ? 'Owner Dashboard' : 'Launch Your Store'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#8A631D] uppercase">
              Kasuwanci Link Marketplace
            </p>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#0F2E22] leading-tight [text-wrap:balance]">
              {activeMode === 'products'
                ? 'Search Products Across Approved Shops'
                : activeMode === 'featured'
                  ? 'Featured Shops'
                  : 'Browse Local Business Storefronts'}
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-[#475950] leading-relaxed">
              {activeMode === 'products'
                ? 'Filter verified listings by category, price range, shop, and availability. Select any product to shop directly with the seller on WhatsApp.'
                : activeMode === 'featured'
                  ? 'Approved, publicly published businesses manually selected by Kasuwanci Link for editorial spotlight.'
                  : 'Discover approved independent businesses across Yola, Adamawa State, and Nigeria. Browse catalogues in Naira and order directly on WhatsApp.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onNavigateHome}
            className="sm:hidden min-h-10 self-start inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F2E22] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Website
          </button>
        </div>

        {/* View Toggle & Shop Controls */}
        <div className="flex flex-col gap-4 pb-1">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div
              className="inline-flex self-start flex-wrap gap-1 p-1 rounded-xl bg-[#EDE6D6]"
              role="tablist"
              aria-label="Browse mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'shops'}
                onClick={() => handleSwitchMode('shops')}
                className={`min-h-10 px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  activeMode === 'shops'
                    ? 'bg-[#0F2E22] text-[#FAF7F0]'
                    : 'text-[#354B41] hover:text-[#0F2E22]'
                }`}
              >
                All Shops ({businesses.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'featured'}
                onClick={() => handleSwitchMode('featured')}
                className={`min-h-10 px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                  activeMode === 'featured'
                    ? 'bg-[#0F2E22] text-[#FAF7F0]'
                    : 'text-[#354B41] hover:text-[#0F2E22]'
                }`}
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    activeMode === 'featured' ? 'fill-[#E5C88B] text-[#E5C88B]' : 'text-[#8A631D]'
                  }`}
                />
                Featured Shops ({totalFeaturedCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeMode === 'products'}
                onClick={() => handleSwitchMode('products')}
                className={`min-h-10 px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  activeMode === 'products'
                    ? 'bg-[#0F2E22] text-[#FAF7F0]'
                    : 'text-[#354B41] hover:text-[#0F2E22]'
                }`}
              >
                {productCountLabel ? `Search Products (${productCountLabel})` : 'Search Products'}
              </button>
            </div>

            {activeMode !== 'products' && (
              <div className="relative w-full md:max-w-sm">
                <Search className="w-4 h-4 text-[#5E6E66] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    syncUrlParams(activeMode, e.target.value);
                  }}
                  placeholder={
                    activeMode === 'featured'
                      ? 'Search featured shops by name or city...'
                      : 'Search shops by name, city, or category...'
                  }
                  aria-label="Search marketplace shops"
                  className="w-full min-h-11 pl-10 pr-4 py-2 text-sm rounded-lg bg-white border border-[#0F2E22]/15 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
                />
              </div>
            )}
          </div>

          {activeMode !== 'products' && categories.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-10 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0F2E22] text-[#FAF7F0]'
                        : 'bg-white text-[#354B41] border border-[#0F2E22]/12 hover:border-[#0F2E22]/35'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* States */}
        {loading ? (
          <div className="py-20 flex items-center justify-center gap-3 text-sm font-medium text-[#0F2E22]">
            <Loader2 className="w-5 h-5 animate-spin text-[#8A631D]" />
            Loading local storefronts...
          </div>
        ) : errorMessage ? (
          <div className="p-8 rounded-2xl bg-white border border-[#9E3B2B]/25 text-center space-y-4">
            <p className="text-sm font-medium text-[#7A271A]">{errorMessage}</p>
            <button
              type="button"
              onClick={() => void loadShops()}
              className="min-h-10 px-5 py-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
            >
              Try Again
            </button>
          </div>
        ) : activeMode === 'featured' ? (
          filteredBusinesses.length === 0 ? (
            <div className="p-12 rounded-2xl bg-white border border-[#0F2E22]/12 text-center space-y-4">
              <Star className="w-10 h-10 text-[#8A631D] mx-auto opacity-80" />
              <h2 className="font-display text-2xl font-semibold text-[#0F2E22]">
                {totalFeaturedCount === 0
                  ? 'No Featured Shops Yet'
                  : 'No Matching Featured Shops'}
              </h2>
              <p className="text-sm text-[#475950] max-w-md mx-auto leading-relaxed">
                {totalFeaturedCount === 0
                  ? 'Kasuwanci Link has not featured any storefronts yet. Browse all approved shops currently live in the directory.'
                  : 'Try clearing your search or category filter to view all featured storefronts.'}
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                {totalFeaturedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All');
                      syncUrlParams('featured', '');
                    }}
                    className="min-h-11 px-5 py-2.5 text-sm font-semibold text-[#0F2E22] bg-[#FAF7F0] border border-[#0F2E22]/20 rounded-lg cursor-pointer"
                  >
                    Clear Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSwitchMode('shops')}
                  className="min-h-11 px-6 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
                >
                  Browse All Shops
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredPartitioned.featured.map((biz) => renderShopCard(biz, true))}
            </div>
          )
        ) : activeMode === 'shops' ? (
          filteredBusinesses.length === 0 ? (
            <div className="p-12 rounded-2xl bg-white border border-[#0F2E22]/12 text-center space-y-4">
              <Store className="w-10 h-10 text-[#8A631D] mx-auto opacity-80" />
              <h2 className="font-display text-2xl font-semibold text-[#0F2E22]">
                {businesses.length === 0
                  ? 'No Live Storefronts Published Yet'
                  : 'No Matching Storefronts Found'}
              </h2>
              <p className="text-sm text-[#475950] max-w-md mx-auto leading-relaxed">
                {businesses.length === 0
                  ? 'Only approved businesses that publish publicly appear in this directory. Be one of the first owners to launch your shop on Kasuwanci Link.'
                  : 'Try adjusting your search keywords or clearing your category filter.'}
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                {businesses.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('All');
                      syncUrlParams('shops', '');
                    }}
                    className="min-h-11 px-5 py-2.5 text-sm font-semibold text-[#0F2E22] bg-[#FAF7F0] border border-[#0F2E22]/20 rounded-lg cursor-pointer"
                  >
                    Clear Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={onNavigatePortal}
                  className="min-h-11 px-6 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
                >
                  Create Your Storefront
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-10">
              {filteredPartitioned.featured.length > 0 && (
                <section aria-labelledby="directory-featured-heading" className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#C59B48]/40">
                    <div>
                      <h2
                        id="directory-featured-heading"
                        className="inline-flex items-center gap-2 font-display text-2xl font-semibold text-[#0F2E22]"
                      >
                        <Star className="w-5 h-5 fill-[#C59B48] text-[#8A631D]" />
                        Featured Shops
                      </h2>
                      <p className="mt-0.5 text-xs sm:text-sm text-[#5E6E66]">
                        Manually highlighted approved businesses across Kasuwanci Link.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('featured')}
                      className="min-h-9 text-xs sm:text-sm font-semibold text-[#8A631D] hover:text-[#0F2E22] cursor-pointer"
                    >
                      View Featured Only ({filteredPartitioned.featured.length})
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredPartitioned.featured.map((biz) => renderShopCard(biz, true))}
                  </div>
                </section>
              )}

              {filteredPartitioned.standard.length > 0 && (
                <section aria-labelledby="directory-standard-heading" className="space-y-5">
                  {filteredPartitioned.featured.length > 0 && (
                    <div className="pb-3 border-b border-[#0F2E22]/12">
                      <h2
                        id="directory-standard-heading"
                        className="font-display text-2xl font-semibold text-[#0F2E22]"
                      >
                        More Approved Shops
                      </h2>
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredPartitioned.standard.map((biz) => renderShopCard(biz, false))}
                  </div>
                </section>
              )}
            </div>
          )
        ) : (
          <MarketplaceSearchPanel
            shops={businesses}
            initialQuery={productQuery}
            onQueryChange={handleProductQueryChange}
            onOpenStorefront={onOpenStorefront}
            onBrowseAllShops={() => handleSwitchMode('shops')}
            onProductCountChange={handleProductCountChange}
          />
        )}
      </main>
    </div>
  );
}
