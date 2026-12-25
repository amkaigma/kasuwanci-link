import { useMemo, useState } from 'react';
import { Check, Eye, Search, Settings2, ShoppingBag } from 'lucide-react';
import { DEMO_PRODUCTS } from '../data/catalog';
import type { CartItem, Product, ProductCategory } from '../types/store';
import { formatNaira } from '../utils/formatters';
import { ProductArtwork } from './ProductArtwork';
import { ProductDetailModal } from './ProductDetailModal';

interface DemoShopSectionProps {
  cartItems: CartItem[];
  sellerWhatsApp: string;
  onChangeSellerWhatsApp: (value: string) => void;
  onAddToCart: (product: Product, size: string, quantity: number) => void;
  onOpenCart: () => void;
}

const CATEGORIES: ProductCategory[] = [
  'All',
  'Kaftans & Agbada',
  "Women's Wear",
  'Footwear & Bags',
  'Caps & Accessories',
];

type SortOption = 'featured' | 'price-asc' | 'price-desc';

export function DemoShopSection({
  cartItems,
  sellerWhatsApp,
  onChangeSellerWhatsApp,
  onAddToCart,
  onOpenCart,
}: DemoShopSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [recentAddedId, setRecentAddedId] = useState<string | null>(null);
  const [showSellerConfig, setShowSellerConfig] = useState(false);

  const totalBagItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const bagSubtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = DEMO_PRODUCTS.filter((product) => {
      const matchesCategory =
        selectedCategory === 'All' || product.category === selectedCategory;
      const matchesQuery =
        !query ||
        product.name.toLowerCase().includes(query) ||
        product.shortDescription.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query) ||
        product.fabricNote.toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [selectedCategory, searchQuery, sortBy]);

  const handleQuickAdd = (product: Product) => {
    onAddToCart(product, product.sizes[0] ?? 'One Size', 1);
    setRecentAddedId(product.id);
    window.setTimeout(() => {
      setRecentAddedId((current) => (current === product.id ? null : current));
    }, 1300);
  };

  return (
    <section id="demo-shop" className="py-16 lg:py-22 bg-[#FAF7F0] border-b border-[#0F2E22]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Intro + Store Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#0F2E22]/12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#8A631D] uppercase">
              Interactive Demo Online Shop · Sample Fashion Store
            </p>
            <h2 className="mt-2.5 font-display text-3xl sm:text-4xl font-semibold text-[#0F2E22] leading-tight text-balance">
              Yola Loom &amp; Atelier — Live Storefront Preview
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#475950] leading-relaxed">
              Test a working Nigerian fashion store built on Kasuwanci Link. Search 12 sample
              products, filter categories, inspect details, adjust bag quantities, and generate a
              live WhatsApp order message.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setShowSellerConfig((prev) => !prev)}
              className="min-h-11 inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#0F2E22] bg-white border border-[#0F2E22]/18 hover:border-[#0F2E22] rounded-lg cursor-pointer transition-colors whitespace-nowrap"
            >
              <Settings2 className="w-4 h-4 text-[#8A631D]" />
              Seller Number
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              className="min-h-11 inline-flex items-center gap-2.5 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4 text-[#E5C88B]" />
              <span>View Bag ({totalBagItems})</span>
              {totalBagItems > 0 && (
                <span className="font-mono-num text-xs text-[#E5C88B] border-l border-[#FAF7F0]/25 pl-2.5">
                  {formatNaira(bagSubtotal)}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Optional Seller Number Config Bar */}
        {showSellerConfig && (
          <div className="mt-5 p-4 sm:p-5 rounded-xl bg-white border border-[#0F2E22]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#0F2E22]">
                Configure Demo Seller WhatsApp Number
              </p>
              <p className="text-xs text-[#5E6E66] mt-0.5">
                Replace the placeholder number with your own WhatsApp number (international format,
                e.g. 2348012345678) to test checkout directly on your phone.
              </p>
            </div>
            <div className="flex items-center gap-2 sm:w-72">
              <input
                type="tel"
                value={sellerWhatsApp}
                onChange={(e) => onChangeSellerWhatsApp(e.target.value)}
                aria-label="Demo seller WhatsApp number"
                placeholder="2348000000000"
                className="w-full px-3.5 py-2 font-mono-num text-sm rounded-lg border border-[#0F2E22]/20 bg-[#FAF7F0] text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
              />
            </div>
          </div>
        )}

        {/* Search, Filter Tabs & Sort Toolbar */}
        <div className="mt-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Category Filter Tabs */}
          <div
            role="tablist"
            aria-label="Product categories"
            className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EDE6D6] rounded-xl"
          >
            {CATEGORIES.map((category) => {
              const isActive = selectedCategory === category;
              return (
                <button
                  key={category}
                  role="tab"
                  aria-selected={isActive}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`min-h-10 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#0F2E22] text-[#FAF7F0] shadow-xs'
                      : 'text-[#354B41] hover:text-[#0F2E22]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          {/* Search + Sort */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#6B7A72] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search kaftan, bag, leather..."
                aria-label="Search demo fashion products"
                className="w-full min-h-11 pl-10 pr-3.5 py-2 text-sm rounded-lg bg-white border border-[#0F2E22]/18 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className="min-h-11 px-3.5 py-2 text-sm font-medium rounded-lg bg-white border border-[#0F2E22]/18 text-[#0F2E22] focus:outline-none focus:border-[#0F2E22] cursor-pointer"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Result Count */}
        <div className="mt-5 flex items-center justify-between text-xs text-[#5E6E66]">
          <span>
            Showing {filteredProducts.length} of {DEMO_PRODUCTS.length} products
          </span>
          {(selectedCategory !== 'All' || searchQuery.trim() !== '') && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
              }}
              className="font-semibold text-[#0F2E22] hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="mt-8 p-12 rounded-xl bg-white border border-[#0F2E22]/12 text-center">
            <p className="font-display text-xl font-semibold text-[#0F2E22]">
              No matching products found
            </p>
            <p className="mt-2 text-sm text-[#475950]">
              Try clearing your search or switching back to all fashion categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
              }}
              className="mt-5 min-h-11 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] rounded-lg cursor-pointer"
            >
              Show All Products
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
            {filteredProducts.map((product) => {
              const justAdded = recentAddedId === product.id;
              return (
                <article
                  key={product.id}
                  className="group rounded-xl bg-white border border-[#0F2E22]/10 overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0F2E22]/22 hover:shadow-[0_12px_28px_rgba(15,46,34,0.08)]"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => setActiveProduct(product)}
                      className="block w-full aspect-[4/3] overflow-hidden bg-[#F6F1E6] border-b border-[#0F2E22]/8 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F2E22]"
                      aria-label={`View details for ${product.name}`}
                    >
                      <ProductArtwork
                        name={product.name}
                        imageUrl={product.imageUrl}
                        imagePosition={product.imagePosition}
                        variant={product.artworkVariant}
                        accentTone={product.accentTone}
                        secondaryTone={product.secondaryTone}
                      />
                    </button>

                    <div className="p-5 sm:p-5.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-medium tracking-wide uppercase text-[#6B7A72]">
                        <span className="truncate">{product.category}</span>
                        <span className="shrink-0 text-[#8A631D]">{product.availability.split('·')[0].trim()}</span>
                      </div>

                      <h3 className="mt-2 font-display text-[1.15rem] font-semibold text-[#0F2E22] leading-snug">
                        <button
                          type="button"
                          onClick={() => setActiveProduct(product)}
                          className="text-left hover:text-[#8A631D] transition-colors cursor-pointer"
                        >
                          {product.name}
                        </button>
                      </h3>

                      <p className="mt-1.5 text-sm text-[#4B5D54] line-clamp-2 leading-relaxed">
                        {product.shortDescription}
                      </p>

                      <p className="mt-3.5 font-mono-num text-lg font-semibold text-[#0F2E22] tracking-tight">
                        {formatNaira(product.price)}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 sm:px-5.5 pb-5 pt-3.5 border-t border-[#0F2E22]/8 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveProduct(product)}
                      aria-label={`Inspect ${product.name}`}
                      className="min-h-10.5 w-full px-3 py-2 text-xs font-semibold text-[#0F2E22] bg-[#FAF7F0] hover:bg-[#EDE6D6] border border-[#0F2E22]/16 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Details
                    </button>

                    <button
                      type="button"
                      onClick={() => handleQuickAdd(product)}
                      className={`min-h-10.5 w-full px-3.5 py-2 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                        justAdded
                          ? 'bg-[#174030] text-[#E5C88B]'
                          : 'bg-[#0F2E22] hover:bg-[#174030] text-[#FAF7F0]'
                      }`}
                    >
                      {justAdded ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Added
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="w-3.5 h-3.5" />
                          Add to Cart
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Product Detail View Modal */}
      <ProductDetailModal
        product={activeProduct}
        onClose={() => setActiveProduct(null)}
        onAddToCart={onAddToCart}
      />
    </section>
  );
}
