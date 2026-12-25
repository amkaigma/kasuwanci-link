import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildProductSearchKeywords,
  buildSearchSuggestions,
  countActiveSearchFilters,
  filterAndSortMarketplaceProducts,
  MAX_SEARCH_KEYWORDS,
  parsePriceInput,
  pickPrimarySearchToken,
  tokenizeSearchText,
  validatePriceRange,
  type MarketplaceSearchFilters,
  type PublicFilterableProduct,
} from '../src/utils/marketplaceSearch.ts';
import type { ShopProfile } from '../src/types/store.ts';

function fakeTs(ms: number) {
  return { toMillis: () => ms } as never;
}

const DEFAULT_FILTERS: MarketplaceSearchFilters = {
  query: '',
  category: 'All',
  minPrice: null,
  maxPrice: null,
  shopSlug: 'All',
  availability: 'all',
  sortBy: 'newest',
};

const APPROVED_SHOPS: ShopProfile[] = [
  {
    shopId: 'abdul-fashion',
    slug: 'abdul-fashion',
    businessId: 'biz_abdul',
    tenantId: 'ten_abdul',
    ownerId: 'uid_abdul',
    name: 'Abdul Fashion House',
    category: 'Fashion',
    location: 'Jimeta, Yola',
    storefrontPhone: '08030000001',
    whatsappNumber: '2348030000001',
    businessStatus: 'approved',
    isPublished: true,
    isPubliclyVisible: true,
  },
  {
    shopId: 'yola-foods',
    slug: 'yola-foods',
    businessId: 'biz_foods',
    tenantId: 'ten_foods',
    ownerId: 'uid_foods',
    name: 'Yola Foods Market',
    category: 'Groceries',
    location: 'Yola Town',
    storefrontPhone: '08030000002',
    whatsappNumber: '2348030000002',
    businessStatus: 'approved',
    isPublished: true,
    isPubliclyVisible: true,
  },
  {
    shopId: 'pending-electronics',
    slug: 'pending-electronics',
    businessId: 'biz_pending',
    tenantId: 'ten_pending',
    ownerId: 'uid_pending',
    name: 'Pending Gadgets',
    category: 'Electronics',
    location: 'Mubi',
    storefrontPhone: '08030000003',
    whatsappNumber: '2348030000003',
    businessStatus: 'pending',
    isPublished: true,
    isPubliclyVisible: false,
  },
];

const SAMPLE_PRODUCTS: PublicFilterableProduct[] = [
  {
    productId: 'p1',
    businessId: 'biz_abdul',
    tenantId: 'ten_abdul',
    ownerId: 'uid_abdul',
    name: 'Zaria Forest Kaftan',
    description: 'Hand-embroidered northern Nigerian cotton kaftan for Friday prayers and weddings.',
    price: 38000,
    category: 'Menswear',
    isAvailable: true,
    isPubliclyVisible: true,
    createdAt: fakeTs(1000),
    shopSlug: 'abdul-fashion',
    shopName: 'Abdul Fashion House',
    shopLocation: 'Jimeta, Yola',
    shopCategory: 'Fashion',
  },
  {
    productId: 'p2',
    businessId: 'biz_abdul',
    tenantId: 'ten_abdul',
    ownerId: 'uid_abdul',
    name: 'Lamido Ivory Agbada',
    description: 'Three-piece royal agbada set with subtle gold stitching.',
    price: 95000,
    category: 'Menswear',
    isAvailable: false,
    isPubliclyVisible: true,
    createdAt: fakeTs(3000),
    shopSlug: 'abdul-fashion',
    shopName: 'Abdul Fashion House',
    shopLocation: 'Jimeta, Yola',
    shopCategory: 'Fashion',
  },
  {
    productId: 'p3',
    businessId: 'biz_foods',
    tenantId: 'ten_foods',
    ownerId: 'uid_foods',
    name: 'Pure Kilishi Pack',
    description: 'Spiced sun-dried beef strips prepared fresh in Yola.',
    price: 8500,
    category: 'Snacks & Food',
    isAvailable: true,
    isPubliclyVisible: true,
    createdAt: fakeTs(2000),
    shopSlug: 'yola-foods',
    shopName: 'Yola Foods Market',
    shopLocation: 'Yola Town',
    shopCategory: 'Groceries',
  },
  {
    productId: 'p4',
    businessId: 'biz_foods',
    tenantId: 'ten_foods',
    ownerId: 'uid_foods',
    name: 'Adamawa Honey Bottle',
    description: 'Raw unfiltered organic honey harvested from local farms.',
    price: 12000,
    category: 'Snacks & Food',
    isAvailable: true,
    isPubliclyVisible: true,
    createdAt: fakeTs(4000),
    shopSlug: 'yola-foods',
    shopName: 'Yola Foods Market',
    shopLocation: 'Yola Town',
    shopCategory: 'Groceries',
  },
  {
    productId: 'p5_hidden',
    businessId: 'biz_pending',
    tenantId: 'ten_pending',
    ownerId: 'uid_pending',
    name: 'Hidden Pending Phone',
    description: 'Should never appear in public marketplace search results.',
    price: 150000,
    category: 'Electronics',
    isAvailable: true,
    isPubliclyVisible: false,
    createdAt: fakeTs(9999),
    shopSlug: 'pending-electronics',
    shopName: 'Pending Gadgets',
    shopLocation: 'Mubi',
    shopCategory: 'Electronics',
  },
  {
    productId: 'p6_unapproved_slug',
    businessId: 'biz_suspended',
    tenantId: 'ten_suspended',
    ownerId: 'uid_suspended',
    name: 'Suspended Store Bag',
    description: 'Stale flag test — shopSlug not in approvedShopSlugs set.',
    price: 15000,
    category: 'Accessories',
    isAvailable: true,
    isPubliclyVisible: true,
    createdAt: fakeTs(8000),
    shopSlug: 'suspended-store',
    shopName: 'Suspended Store',
    shopLocation: 'Lagos',
    shopCategory: 'Fashion',
  },
];

const APPROVED_SLUGS = new Set(
  APPROVED_SHOPS.filter((s) => s.isPubliclyVisible).map((s) => s.slug)
);

test('1. Tokenization and keyword indexing stay bounded and selective', () => {
  const tokens = tokenizeSearchText('The Best Zaria-Forest Kaftan for Weddings & Friday!');
  assert.ok(tokens.includes('zaria'));
  assert.ok(tokens.includes('forest'));
  assert.ok(tokens.includes('kaftan'));
  assert.ok(!tokens.includes('the'));
  assert.ok(!tokens.includes('for'));

  const keywords = buildProductSearchKeywords({
    name: 'Zaria Forest Kaftan',
    description: 'A very detailed hand embroidered northern cotton garment '.repeat(15),
    category: 'Menswear',
    shopName: 'Abdul Fashion House',
    shopLocation: 'Jimeta, Yola',
    shopCategory: 'Fashion',
  });
  assert.ok(keywords.length >= 1 && keywords.length <= MAX_SEARCH_KEYWORDS);
  assert.equal(pickPrimarySearchToken('red kaftan set'), 'kaftan');
  assert.equal(pickPrimarySearchToken('   '), null);
});

test('2. Unpublished, pending, and non-approved-slug items are strictly excluded', () => {
  const res = filterAndSortMarketplaceProducts(SAMPLE_PRODUCTS, DEFAULT_FILTERS, APPROVED_SLUGS);
  const ids = res.map((p) => p.productId);
  assert.ok(!ids.includes('p5_hidden'), 'isPubliclyVisible: false product must be excluded');
  assert.ok(!ids.includes('p6_unapproved_slug'), 'Product from non-approved shopSlug must be excluded');
  assert.equal(res.length, 4);
});

test('3. Multi-field search matches name, description, category, shop name, and location', () => {
  // Description keyword match
  const descMatch = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, query: 'royal gold stitching' },
    APPROVED_SLUGS
  );
  assert.deepEqual(descMatch.map((p) => p.productId), ['p2']);

  // Category match
  const catMatch = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, query: 'menswear' },
    APPROVED_SLUGS
  );
  assert.equal(catMatch.length, 2);

  // Shop name match
  const shopMatch = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, query: 'yola foods' },
    APPROVED_SLUGS
  );
  assert.equal(shopMatch.length, 2);

  // Multi-word across product + location
  const multiMatch = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, query: 'kaftan jimeta' },
    APPROVED_SLUGS
  );
  assert.deepEqual(multiMatch.map((p) => p.productId), ['p1']);

  // Searching for hidden pending item yields zero results
  const hiddenMatch = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, query: 'hidden pending phone' },
    APPROVED_SLUGS
  );
  assert.equal(hiddenMatch.length, 0);
});

test('4. Filters: category, shopSlug, availability, and min/max price validation', () => {
  assert.equal(parsePriceInput('₦15,000'), 15000);
  assert.equal(parsePriceInput(''), null);
  assert.equal(parsePriceInput('-10'), null);
  assert.equal(validatePriceRange(50000, 10000), 'Minimum price cannot be higher than maximum price.');
  assert.equal(validatePriceRange(10000, 50000), null);

  // Invalid price range returns empty
  const invalidRange = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, minPrice: 50000, maxPrice: 10000 },
    APPROVED_SLUGS
  );
  assert.equal(invalidRange.length, 0);

  // Valid price range
  const midRange = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, minPrice: 10000, maxPrice: 40000 },
    APPROVED_SLUGS
  );
  assert.deepEqual(midRange.map((p) => p.productId).sort(), ['p1', 'p4']);

  // Category filter
  const menswear = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, category: 'Menswear' },
    APPROVED_SLUGS
  );
  assert.equal(menswear.length, 2);

  // Shop filter
  const abdulOnly = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, shopSlug: 'abdul-fashion' },
    APPROVED_SLUGS
  );
  assert.equal(abdulOnly.length, 2);

  // Availability filter
  const outOfStock = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, availability: 'out_of_stock' },
    APPROVED_SLUGS
  );
  assert.deepEqual(outOfStock.map((p) => p.productId), ['p2']);

  const inStock = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, availability: 'in_stock' },
    APPROVED_SLUGS
  );
  assert.equal(inStock.length, 3);

  assert.equal(
    countActiveSearchFilters({
      ...DEFAULT_FILTERS,
      category: 'Menswear',
      minPrice: 5000,
      availability: 'in_stock',
    }),
    3
  );
});

test('5. All 4 sort modes order products deterministically', () => {
  const newest = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, sortBy: 'newest' },
    APPROVED_SLUGS
  );
  assert.deepEqual(newest.map((p) => p.productId), ['p4', 'p2', 'p3', 'p1']);

  const priceAsc = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, sortBy: 'price-asc' },
    APPROVED_SLUGS
  );
  assert.deepEqual(priceAsc.map((p) => p.productId), ['p3', 'p4', 'p1', 'p2']);

  const priceDesc = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, sortBy: 'price-desc' },
    APPROVED_SLUGS
  );
  assert.deepEqual(priceDesc.map((p) => p.productId), ['p2', 'p1', 'p4', 'p3']);

  const nameAsc = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    { ...DEFAULT_FILTERS, sortBy: 'name-asc' },
    APPROVED_SLUGS
  );
  assert.deepEqual(nameAsc.map((p) => p.productId), ['p4', 'p2', 'p3', 'p1']);
});

test('6. Search suggestions come strictly from public catalogue data', () => {
  const suggestions = buildSearchSuggestions({
    products: SAMPLE_PRODUCTS,
    shops: APPROVED_SHOPS,
    categories: ['Menswear', 'Snacks & Food', 'Electronics'],
    query: 'phone',
    maxResults: 7,
  });
  assert.ok(
    !suggestions.some((s) => s.label.toLowerCase().includes('hidden pending phone')),
    'Suggestions must never surface unpublished/pending products'
  );

  const yolaSuggestions = buildSearchSuggestions({
    products: SAMPLE_PRODUCTS,
    shops: APPROVED_SHOPS,
    categories: ['Menswear', 'Snacks & Food'],
    query: 'yola',
    maxResults: 7,
  });
  assert.ok(yolaSuggestions.some((s) => s.type === 'shop' && s.label === 'Yola Foods Market'));
  assert.ok(!yolaSuggestions.some((s) => s.label === 'Pending Gadgets'));
});

test('7. Partial product name search works via keyword prefixes and substring fallback', () => {
  const keywords = buildProductSearchKeywords({
    name: 'Zaria Forest Kaftan',
    description: 'Hand-embroidered cotton kaftan',
    category: 'Menswear',
    shopName: 'Abdul Fashion House',
    shopLocation: 'Jimeta, Yola',
    shopCategory: 'Fashion',
  });
  assert.ok(keywords.length <= MAX_SEARCH_KEYWORDS);
  assert.ok(keywords.includes('kaf'), 'Expected prefix "kaf" in searchKeywords');
  assert.ok(keywords.includes('kaft'), 'Expected prefix "kaft" in searchKeywords');
  assert.ok(keywords.includes('kafta'), 'Expected prefix "kafta" in searchKeywords');
  assert.ok(keywords.includes('kaftan'), 'Expected full word "kaftan" in searchKeywords');
  assert.ok(keywords.includes('zar'), 'Expected prefix "zar" in searchKeywords');

  // Partial name queries
  assert.deepEqual(
    filterAndSortMarketplaceProducts(SAMPLE_PRODUCTS, { ...DEFAULT_FILTERS, query: 'kaf' }, APPROVED_SLUGS).map((p) => p.productId),
    ['p1']
  );
  assert.deepEqual(
    filterAndSortMarketplaceProducts(SAMPLE_PRODUCTS, { ...DEFAULT_FILTERS, query: 'agb' }, APPROVED_SLUGS).map((p) => p.productId),
    ['p2']
  );
  assert.deepEqual(
    filterAndSortMarketplaceProducts(SAMPLE_PRODUCTS, { ...DEFAULT_FILTERS, query: 'kil' }, APPROVED_SLUGS).map((p) => p.productId),
    ['p3']
  );
  assert.deepEqual(
    filterAndSortMarketplaceProducts(SAMPLE_PRODUCTS, { ...DEFAULT_FILTERS, query: 'hon' }, APPROVED_SLUGS).map((p) => p.productId),
    ['p4']
  );

  // Empty search returns all approved products, no-match search returns []
  assert.equal(
    filterAndSortMarketplaceProducts(SAMPLE_PRODUCTS, { ...DEFAULT_FILTERS, query: '   ' }, APPROVED_SLUGS).length,
    4
  );
  assert.equal(
    filterAndSortMarketplaceProducts(SAMPLE_PRODUCTS, { ...DEFAULT_FILTERS, query: 'xyznonexistent' }, APPROVED_SLUGS).length,
    0
  );
});

test('8. Combined multi-filters narrow results accurately', () => {
  const combined = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    {
      query: 'kaftan',
      category: 'Menswear',
      shopSlug: 'abdul-fashion',
      minPrice: 20000,
      maxPrice: 50000,
      availability: 'in_stock',
      sortBy: 'price-asc',
    },
    APPROVED_SLUGS
  );
  assert.deepEqual(combined.map((p) => p.productId), ['p1']);

  const combinedOutOfStock = filterAndSortMarketplaceProducts(
    SAMPLE_PRODUCTS,
    {
      query: '',
      category: 'Menswear',
      shopSlug: 'abdul-fashion',
      minPrice: 50000,
      maxPrice: 120000,
      availability: 'out_of_stock',
      sortBy: 'price-desc',
    },
    APPROVED_SLUGS
  );
  assert.deepEqual(combinedOutOfStock.map((p) => p.productId), ['p2']);
});

test('9. Deterministic pagination produces zero duplicates and zero missing products across all sort modes', () => {
  const tiedCatalog: PublicFilterableProduct[] = Array.from({ length: 10 }, (_, idx) => ({
    productId: `item_${idx}`,
    businessId: 'biz_abdul',
    tenantId: 'ten_abdul',
    ownerId: 'uid_abdul',
    name: `Tied Item ${String.fromCharCode(65 + (idx % 3))} ${idx}`,
    description: 'Consistent batch pagination test item',
    price: idx % 2 === 0 ? 15000 : 25000,
    category: 'Menswear',
    isAvailable: true,
    isPubliclyVisible: true,
    createdAt: fakeTs(idx < 5 ? 1000 : 2000),
    shopSlug: 'abdul-fashion',
    shopName: 'Abdul Fashion House',
    shopLocation: 'Jimeta, Yola',
    shopCategory: 'Fashion',
  }));

  const pageSize = 3;
  for (const sortBy of ['newest', 'price-asc', 'price-desc', 'name-asc'] as const) {
    const sorted = filterAndSortMarketplaceProducts(
      tiedCatalog,
      { ...DEFAULT_FILTERS, sortBy },
      APPROVED_SLUGS
    );
    const collected: string[] = [];
    for (let offset = 0; offset < sorted.length; offset += pageSize) {
      collected.push(...sorted.slice(offset, offset + pageSize).map((p) => p.productId));
    }
    assert.equal(collected.length, tiedCatalog.length, `Missing items on sort=${sortBy}`);
    assert.equal(new Set(collected).size, tiedCatalog.length, `Duplicate items on sort=${sortBy}`);
  }
});
