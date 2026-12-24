import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  MapPin,
  Search,
  Share2,
  Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchMarketplaceProducts,
  fetchPublishedShops,
  type MarketplaceProduct,
} from '../services/platformService';
import type { ShopProfile } from '../types/store';
import { formatNaira } from '../utils/formatters';
import { BrandMark } from './BrandMark';
import {
  OpeningStatusInline,
  StorefrontCoverImage,
  StorefrontLogo,
  StorefrontProductImage,
} from './StorefrontShared';

interface StorefrontsDirectoryPageProps {
  onOpenStorefront: (slug: string) => void;
  onNavigateHome: () => void;
  onNavigatePortal: () => void;
}

export function StorefrontsDirectoryPage({
  onOpenStorefront,
  onNavigateHome,
  onNavigatePortal,
}: StorefrontsDirectoryPageProps) {
  const { user } = useAuth();
  const [businesses, setBusinesses] = useState<ShopProfile[]>([]);
  const [products, setProducts] = useState<MarketplaceProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [activeTab, setActiveTab] = useState<'shops' | 'products'>('shops');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const loadShops = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const list = await fetchPublishedShops();
      setBusinesses(list);
      if (list.length > 0) {
        const available = await fetchMarketplaceProducts(list, 6);
        setProducts(available);
      } else {
        setProducts([]);
      }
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

  const categories = useMemo(() => {
    const source =
      activeTab === 'shops'
        ? businesses.map((b) => b.category)
        : products.map((p) => p.category);
    const unique = Array.from(new Set(source.filter(Boolean))).sort();
    return ['All', ...unique];
  }, [activeTab, businesses, products]);

  useEffect(() => {
    if (!categories.includes(selectedCategory)) {
      setSelectedCategory('All');
    }
  }, [categories, selectedCategory]);

  const filteredBusinesses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return businesses.filter((b) => {
      const matchesCat = selectedCategory === 'All' || b.category === selectedCategory;
      const matchesQuery =
        q.length === 0 ||
        b.name.toLowerCase().includes(q) ||
        b.location.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        (b.description || '').toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [businesses, searchQuery, selectedCategory]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
      const matchesQuery =
        q.length === 0 ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.shopName.toLowerCase().includes(q) ||
        p.shopLocation.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, searchQuery, selectedCategory]);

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

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#13221B] flex flex-col">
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
              Browse Local Business Storefronts
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-[#475950] leading-relaxed">
              Discover approved independent businesses across Yola, Adamawa State, and Nigeria.
              Browse catalogues in Naira and order directly on WhatsApp.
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

        {/* View Toggle, Search & Category Filters */}
        <div className="flex flex-col gap-4 pb-2">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div
              className="inline-flex self-start p-1 rounded-xl bg-[#EDE6D6]"
              role="tablist"
              aria-label="Browse mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'shops'}
                onClick={() => setActiveTab('shops')}
                className={`min-h-10 px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'shops'
                    ? 'bg-[#0F2E22] text-[#FAF7F0]'
                    : 'text-[#354B41] hover:text-[#0F2E22]'
                }`}
              >
                All Shops ({businesses.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'products'}
                onClick={() => setActiveTab('products')}
                className={`min-h-10 px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'products'
                    ? 'bg-[#0F2E22] text-[#FAF7F0]'
                    : 'text-[#354B41] hover:text-[#0F2E22]'
                }`}
              >
                Available Products ({products.length})
              </button>
            </div>

            <div className="relative w-full md:max-w-sm">
              <Search className="w-4 h-4 text-[#5E6E66] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === 'shops'
                    ? 'Search shops by name, city, or category...'
                    : 'Search products by name or shop...'
                }
                aria-label="Search marketplace directory"
                className="w-full min-h-11 pl-10 pr-4 py-2 text-sm rounded-lg bg-white border border-[#0F2E22]/15 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
              />
            </div>
          </div>

          {categories.length > 1 && (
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
        ) : activeTab === 'shops' ? (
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredBusinesses.map((biz) => {
                const slug = biz.slug || biz.businessId;
                const isCopied = copiedSlug === slug;

                return (
                  <article
                    key={biz.businessId}
                    className="rounded-xl bg-white border border-[#0F2E22]/12 hover:border-[#0F2E22]/35 transition-colors overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <StorefrontCoverImage
                        src={biz.bannerUrl}
                        alt={`${biz.name} banner`}
                        className="h-32"
                      />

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
                          <p className="text-xs font-semibold text-[#8A631D] truncate">
                            {biz.category}
                          </p>
                          <h2 className="mt-0.5 font-display text-xl font-semibold text-[#0F2E22] leading-snug truncate">
                            {biz.name}
                          </h2>
                          <p className="mt-1 text-xs text-[#5E6E66] inline-flex items-center gap-1 max-w-full">
                            <MapPin className="w-3.5 h-3.5 shrink-0 text-[#8A631D]" />
                            <span className="truncate">{biz.location}</span>
                          </p>
                          {biz.openingHours && (
                            <p className="mt-1 text-xs text-[#5E6E66] truncate">
                              Hours: {biz.openingHours}
                            </p>
                          )}
                        </div>

                        <p className="text-sm text-[#475950] leading-relaxed line-clamp-3">
                          {biz.description ||
                            `Explore quality products and order directly via WhatsApp from ${biz.name}.`}
                        </p>
                      </div>
                    </div>

                    <div className="px-6 pb-6 pt-2 flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenStorefront(slug)}
                        className="min-h-11 flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors cursor-pointer"
                      >
                        Visit Storefront
                        <ArrowRight className="w-4 h-4 text-[#E5C88B]" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleShareShop(biz)}
                        aria-label={`Share ${biz.name}`}
                        title="Share shop link"
                        className="min-h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-lg border border-[#0F2E22]/18 text-[#0F2E22] hover:bg-[#FAF7F0] cursor-pointer"
                      >
                        {isCopied ? (
                          <Check className="w-4 h-4 text-[#0F2E22]" />
                        ) : (
                          <Share2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : filteredProducts.length === 0 ? (
          <div className="p-12 rounded-2xl bg-white border border-[#0F2E22]/12 text-center space-y-3">
            <Store className="w-10 h-10 text-[#8A631D] mx-auto opacity-80" />
            <h2 className="font-display text-2xl font-semibold text-[#0F2E22]">
              {products.length === 0 ? 'No Products Published Yet' : 'No Matching Products'}
            </h2>
            <p className="text-sm text-[#475950] max-w-md mx-auto">
              {products.length === 0
                ? 'Approved businesses have not added available products yet.'
                : 'Try another keyword or clear your category filter.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredProducts.map((product) => (
              <article
                key={`${product.businessId}_${product.productId}`}
                className="group rounded-xl bg-white border border-[#0F2E22]/12 hover:border-[#0F2E22]/35 transition-colors overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenStorefront(product.shopSlug)}
                    className="block w-full aspect-[4/3] bg-[#EFE9DC] overflow-hidden cursor-pointer"
                  >
                    <StorefrontProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      category={product.category}
                      hoverZoom
                    />
                  </button>

                  <div className="p-4 space-y-1.5">
                    <p className="text-xs text-[#6B7A72] truncate">
                      <span className="font-semibold text-[#8A631D]">{product.shopName}</span>
                      {' · '}
                      {product.category}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenStorefront(product.shopSlug)}
                      className="text-left block w-full cursor-pointer"
                    >
                      <h2 className="font-display text-lg font-semibold text-[#0F2E22] group-hover:text-[#8A631D] transition-colors leading-snug line-clamp-2">
                        {product.name}
                      </h2>
                    </button>
                    <p className="text-xs text-[#5E6E66] truncate">{product.shopLocation}</p>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2">
                  <span className="font-mono-num text-base font-semibold text-[#0F2E22]">
                    {formatNaira(product.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenStorefront(product.shopSlug)}
                    className="min-h-9 px-3 py-1.5 text-xs font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    Shop Item
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
