import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowRight, Loader2, Search, Store } from 'lucide-react';
import {
  fetchMarketplaceProducts,
  fetchPublishedShops,
  type MarketplaceProduct,
} from '../services/platformService';
import type { ShopProfile } from '../types/store';
import { formatNaira } from '../utils/formatters';
import {
  OpeningStatusInline,
  StorefrontCoverImage,
  StorefrontLogo,
  StorefrontProductImage,
} from './StorefrontShared';

interface MarketplaceSectionProps {
  onOpenStorefront: (slug: string) => void;
  onBrowseAllShops: () => void;
  onSearchMarketplace?: (query: string) => void;
  onOpenPortal: () => void;
  onExploreDemo: () => void;
}

export function MarketplaceSection({
  onOpenStorefront,
  onBrowseAllShops,
  onSearchMarketplace,
  onOpenPortal,
  onExploreDemo,
}: MarketplaceSectionProps) {
  const [shops, setShops] = useState<ShopProfile[]>([]);
  const [products, setProducts] = useState<MarketplaceProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState<'shops' | 'products'>('shops');
  const [searchQuery, setSearchQuery] = useState('');
  const [heroProductQuery, setHeroProductQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const handleHeroSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (onSearchMarketplace) {
      onSearchMarketplace(heroProductQuery.trim());
    } else {
      onBrowseAllShops();
    }
  };

  const loadMarketplace = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const liveShops = await fetchPublishedShops();
      setShops(liveShops);
      if (liveShops.length > 0) {
        const availableProducts = await fetchMarketplaceProducts(liveShops, 4);
        setProducts(availableProducts);
      } else {
        setProducts([]);
      }
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'Could not load approved storefronts right now.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMarketplace();
  }, [loadMarketplace]);

  const categories = useMemo(() => {
    const source = activeTab === 'shops' ? shops.map((s) => s.category) : products.map((p) => p.category);
    const unique = Array.from(new Set(source.filter(Boolean))).sort();
    return ['All', ...unique];
  }, [activeTab, shops, products]);

  useEffect(() => {
    if (!categories.includes(selectedCategory)) {
      setSelectedCategory('All');
    }
  }, [categories, selectedCategory]);

  const filteredShops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shops
      .filter((s) => {
        const catMatch = selectedCategory === 'All' || s.category === selectedCategory;
        const queryMatch =
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.location.toLowerCase().includes(q) ||
          (s.description || '').toLowerCase().includes(q);
        return catMatch && queryMatch;
      })
      .slice(0, 6);
  }, [shops, searchQuery, selectedCategory]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        const catMatch = selectedCategory === 'All' || p.category === selectedCategory;
        const queryMatch =
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.shopName.toLowerCase().includes(q) ||
          p.shopLocation.toLowerCase().includes(q);
        return catMatch && queryMatch;
      })
      .slice(0, 8);
  }, [products, searchQuery, selectedCategory]);

  return (
    <section
      id="marketplace"
      className="py-16 sm:py-24 bg-[#F3EFE4] border-y border-[#0F2E22]/10"
      aria-labelledby="marketplace-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#8A631D] uppercase">
              Live Local Marketplace
            </p>
            <h2
              id="marketplace-heading"
              className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#0F2E22] leading-tight [text-wrap:balance]"
            >
              Discover Approved Businesses &amp; Shop Direct
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[#475950] leading-relaxed">
              Every storefront listed here is approved and independently run by its owner. Browse
              real catalogues in Naira and place orders directly via WhatsApp.
            </p>
          </div>

          <button
            type="button"
            onClick={onBrowseAllShops}
            className="min-h-11 self-start md:self-auto inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Browse All Shops
            <ArrowRight className="w-4 h-4 text-[#E5C88B]" />
          </button>
        </div>

        {/* Prominent Marketplace-Wide Product Search Jump Bar */}
        <form
          onSubmit={handleHeroSearchSubmit}
          role="search"
          aria-label="Search marketplace products"
          className="rounded-2xl bg-white border border-[#0F2E22]/12 p-3 sm:p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
        >
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#5E6E66] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={heroProductQuery}
              onChange={(e) => setHeroProductQuery(e.target.value)}
              placeholder="Search kaftans, shoes, electronics, food, or shop names..."
              aria-label="Search all approved products"
              className="w-full min-h-11 pl-10 pr-4 py-2 text-sm rounded-xl bg-[#FAF7F0] border border-[#0F2E22]/15 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22] focus:bg-white transition-colors"
            />
          </div>
          <button
            type="submit"
            className="min-h-11 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            Search Products
            <ArrowRight className="w-4 h-4 text-[#E5C88B]" />
          </button>
        </form>

        {/* Discovery Controls — only shown when approved shops exist */}
        {shops.length > 0 && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div
                className="inline-flex p-1 rounded-xl bg-[#E5DEC9]"
                role="tablist"
                aria-label="Marketplace view"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'shops'}
                  onClick={() => setActiveTab('shops')}
                  className={`min-h-9 px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                    activeTab === 'shops'
                      ? 'bg-[#0F2E22] text-[#FAF7F0]'
                      : 'text-[#354B41] hover:text-[#0F2E22]'
                  }`}
                >
                  Shops ({shops.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'products'}
                  onClick={() => setActiveTab('products')}
                  className={`min-h-9 px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                    activeTab === 'products'
                      ? 'bg-[#0F2E22] text-[#FAF7F0]'
                      : 'text-[#354B41] hover:text-[#0F2E22]'
                  }`}
                >
                  Products ({products.length})
                </button>
              </div>

              {categories.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 max-w-full">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-9 px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-[#0F2E22] text-[#FAF7F0]'
                          : 'bg-white text-[#354B41] border border-[#0F2E22]/12 hover:border-[#0F2E22]/35'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative w-full lg:max-w-sm">
              <Search className="w-4 h-4 text-[#5E6E66] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === 'shops'
                    ? 'Search businesses or locations...'
                    : 'Search products or shops...'
                }
                aria-label="Search marketplace"
                className="w-full min-h-10 pl-10 pr-4 py-2 text-sm rounded-lg bg-white border border-[#0F2E22]/15 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
              />
            </div>
          </div>
        )}

        {/* Content States */}
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-3 text-sm font-medium text-[#0F2E22]">
            <Loader2 className="w-5 h-5 animate-spin text-[#8A631D]" />
            Loading approved storefronts...
          </div>
        ) : loadError ? (
          <div className="p-8 rounded-2xl bg-white border border-[#9E3B2B]/20 text-center space-y-3">
            <p className="text-sm text-[#7A271A]">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadMarketplace()}
              className="min-h-10 px-5 py-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
            >
              Try Again
            </button>
          </div>
        ) : shops.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#0F2E22]/12 p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4 max-w-2xl">
              <div className="w-12 h-12 rounded-xl bg-[#FAF7F0] border border-[#0F2E22]/12 flex items-center justify-center shrink-0">
                <Store className="w-6 h-6 text-[#8A631D]" />
              </div>
              <div>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#0F2E22]">
                  Approved Storefronts Will Appear Here
                </h3>
                <p className="mt-1.5 text-sm text-[#475950] leading-relaxed">
                  No businesses have completed Super Admin approval and published publicly yet. We
                  only list real, verified shops here — register your business to be among the
                  first, or preview the interactive sample shop below.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onOpenPortal}
                className="min-h-11 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer whitespace-nowrap"
              >
                Launch Your Storefront
              </button>
              <button
                type="button"
                onClick={onExploreDemo}
                className="min-h-11 px-5 py-2.5 text-sm font-semibold text-[#0F2E22] bg-[#FAF7F0] hover:bg-[#EDE6D6] border border-[#0F2E22]/20 rounded-lg cursor-pointer whitespace-nowrap"
              >
                Try Demo Shop
              </button>
            </div>
          </div>
        ) : activeTab === 'shops' ? (
          filteredShops.length === 0 ? (
            <div className="p-10 rounded-2xl bg-white border border-[#0F2E22]/12 text-center space-y-3">
              <p className="text-sm text-[#475950]">No approved shops match your current filter.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="min-h-9 px-4 py-1.5 text-xs font-semibold text-[#0F2E22] bg-[#FAF7F0] border border-[#0F2E22]/20 rounded-lg cursor-pointer"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredShops.map((shop) => (
                <article
                  key={shop.businessId}
                  className="rounded-xl bg-white border border-[#0F2E22]/12 hover:border-[#0F2E22]/35 transition-colors overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <StorefrontCoverImage
                      src={shop.bannerUrl}
                      alt={`${shop.name} storefront banner`}
                      className="h-28"
                    />
                    <div className="p-5 pt-0">
                      <div className="-mt-7 mb-3 relative z-10 flex items-end justify-between gap-3">
                        <StorefrontLogo
                          src={shop.logoUrl}
                          name={shop.name}
                          sizeClass="w-14 h-14 text-lg"
                          ringClass="border-2 border-white shadow-sm"
                        />
                        <OpeningStatusInline status={shop.openingStatus} compact />
                      </div>

                      <p className="text-xs text-[#6B7A72] truncate">
                        <span className="font-semibold text-[#8A631D]">{shop.category}</span>
                        {' · '}
                        {shop.location}
                      </p>

                      <h3 className="mt-1 font-display text-xl font-semibold text-[#0F2E22] leading-snug truncate">
                        {shop.name}
                      </h3>

                      <p className="mt-2 text-sm text-[#475950] leading-relaxed line-clamp-2">
                        {shop.description ||
                          `Browse products and order directly via WhatsApp from ${shop.name}.`}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 pb-5">
                    <button
                      type="button"
                      onClick={() => onOpenStorefront(shop.slug || shop.businessId)}
                      className="min-h-10 w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors cursor-pointer"
                    >
                      Visit Storefront
                      <ArrowRight className="w-4 h-4 text-[#E5C88B]" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : filteredProducts.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white border border-[#0F2E22]/12 text-center space-y-3">
            <p className="text-sm text-[#475950]">
              {products.length === 0
                ? 'Approved shops have not listed available products yet.'
                : 'No products match your search or category filter.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredProducts.map((product) => (
              <button
                key={`${product.businessId}_${product.productId}`}
                type="button"
                onClick={() => onOpenStorefront(product.shopSlug)}
                className="group text-left rounded-xl bg-white border border-[#0F2E22]/12 hover:border-[#0F2E22]/35 transition-colors overflow-hidden flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#EFE9DC]">
                    <StorefrontProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      category={product.category}
                      hoverZoom
                    />
                  </div>
                  <div className="p-4 space-y-1.5">
                    <p className="text-xs text-[#6B7A72] truncate">
                      <span className="font-semibold text-[#8A631D]">{product.shopName}</span>
                      {' · '}
                      {product.category}
                    </p>
                    <h3 className="font-display text-lg font-semibold text-[#0F2E22] group-hover:text-[#8A631D] transition-colors leading-snug line-clamp-2">
                      {product.name}
                    </h3>
                  </div>
                </div>
                <div className="px-4 pb-4 pt-1 flex items-center justify-between gap-2">
                  <span className="font-mono-num text-base font-semibold text-[#0F2E22]">
                    {formatNaira(product.price)}
                  </span>
                  <span className="text-xs font-semibold text-[#0F2E22] inline-flex items-center gap-1">
                    View Shop
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
