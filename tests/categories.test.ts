import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_PRODUCT_CATEGORIES } from '../src/data/categories';
import type { MarketplaceProduct } from '../src/services/platformService';
import type { PlatformCategory } from '../src/types/store';
import {
  computeCategoryCounts,
  findCategoryBySlugOrId,
  findProductsRequiringCategoryReview,
  getDefaultStructuredCategories,
  mergeCategoriesWithDefaults,
  resolveLegacyCategoryMapping,
  validateProductCategorySelection,
} from '../src/utils/categoryTaxonomy';
import {
  buildProductSearchKeywords,
  countActiveSearchFilters,
  filterAndSortMarketplaceProducts,
  type MarketplaceSearchFilters,
} from '../src/utils/marketplaceSearch';

function makeProduct(
  overrides: Partial<MarketplaceProduct & { isPubliclyVisible?: boolean }>
): MarketplaceProduct & { isPubliclyVisible?: boolean } {
  return {
    productId: 'prod_1',
    businessId: 'biz_1',
    tenantId: 'ten_1',
    ownerId: 'owner_1',
    name: 'Sample Product',
    description: 'Clean studio item',
    price: 15000,
    category: 'Fashion & Clothing',
    categoryId: 'fashion-clothing',
    subcategoryId: 'kaftans',
    subcategoryName: 'Kaftans',
    isAvailable: true,
    shopSlug: 'abdul-fashion',
    shopName: 'Abdul Fashion House',
    shopLocation: 'Yola, Adamawa',
    shopCategory: 'Fashion',
    isPubliclyVisible: true,
    createdAt: { toMillis: () => 1000 } as MarketplaceProduct['createdAt'],
    ...overrides,
  };
}

test('1. Default taxonomy contains all 12 required main categories with unique IDs, slugs, and subcategories', () => {
  assert.equal(DEFAULT_PRODUCT_CATEGORIES.length, 12);
  const requiredIds = [
    'fashion-clothing',
    'electronics',
    'food-groceries',
    'beauty-personal-care',
    'home-living',
    'phones-accessories',
    'shoes-bags',
    'sports-fitness',
    'health-wellness',
    'books-stationery',
    'automotive',
    'other-products',
  ];

  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();
  const seenNames = new Set<string>();

  for (const cat of DEFAULT_PRODUCT_CATEGORIES) {
    assert.ok(!seenIds.has(cat.categoryId), `Duplicate categoryId: ${cat.categoryId}`);
    assert.ok(!seenSlugs.has(cat.slug), `Duplicate slug: ${cat.slug}`);
    assert.ok(!seenNames.has(cat.name.toLowerCase()), `Duplicate name: ${cat.name}`);
    seenIds.add(cat.categoryId);
    seenSlugs.add(cat.slug);
    seenNames.add(cat.name.toLowerCase());
    assert.ok(cat.description.length >= 20, `Category ${cat.categoryId} must have a description`);
    assert.ok(cat.subcategories.length >= 3, `Category ${cat.categoryId} must have subcategories`);

    const subIds = new Set<string>();
    for (const sub of cat.subcategories) {
      assert.ok(!subIds.has(sub.id), `Duplicate subcategory ID ${sub.id} in ${cat.categoryId}`);
      subIds.add(sub.id);
    }
  }

  for (const id of requiredIds) {
    assert.ok(seenIds.has(id), `Missing required main category ${id}`);
  }
});

test('2. Category and subcategory validation enforces valid hierarchy and rejects invalid/inactive combos', () => {
  const defaults = getDefaultStructuredCategories();

  // Valid main + subcategory
  const validPair = validateProductCategorySelection(
    { categoryId: 'fashion-clothing', subcategoryId: 'agbada' },
    defaults
  );
  assert.equal(validPair.valid, true);
  assert.equal(validPair.canonicalCategoryName, 'Fashion & Clothing');
  assert.equal(validPair.subcategory?.name, 'Agbada');

  // Valid main only
  const validMainOnly = validateProductCategorySelection(
    { categoryId: 'electronics' },
    defaults
  );
  assert.equal(validMainOnly.valid, true);
  assert.equal(validMainOnly.subcategory, undefined);

  // Missing main category rejected
  const missingMain = validateProductCategorySelection({}, defaults);
  assert.equal(missingMain.valid, false);

  // Unknown category rejected
  const unknownCat = validateProductCategorySelection(
    { categoryId: 'invented-by-merchant' },
    defaults
  );
  assert.equal(unknownCat.valid, false);

  // Cross-category subcategory mismatch rejected
  const mismatch = validateProductCategorySelection(
    { categoryId: 'fashion-clothing', subcategoryId: 'laptops' },
    defaults
  );
  assert.equal(mismatch.valid, false);

  // Inactive category & inactive subcategory rejected
  const overrides: PlatformCategory[] = [
    {
      categoryId: 'automotive',
      slug: 'automotive',
      name: 'Automotive',
      description: 'Deactivated by admin',
      scope: 'product',
      isActive: false,
      sortOrder: 110,
      subcategories: [{ id: 'car-care', name: 'Car Care', isActive: true, sortOrder: 10 }],
    },
    {
      categoryId: 'electronics',
      slug: 'electronics',
      name: 'Electronics',
      description: 'Updated description',
      scope: 'product',
      isActive: true,
      sortOrder: 20,
      subcategories: [
        { id: 'laptops', name: 'Laptops', isActive: false, sortOrder: 10 },
        { id: 'tablets', name: 'Tablets', isActive: true, sortOrder: 20 },
      ],
    },
  ];
  const merged = mergeCategoriesWithDefaults(overrides);

  assert.equal(
    validateProductCategorySelection({ categoryId: 'automotive' }, merged).valid,
    false
  );
  assert.equal(
    validateProductCategorySelection({ categoryId: 'electronics', subcategoryId: 'laptops' }, merged)
      .valid,
    false
  );
  assert.equal(
    validateProductCategorySelection({ categoryId: 'electronics', subcategoryId: 'tablets' }, merged)
      .valid,
    true
  );
  assert.equal(findCategoryBySlugOrId('electronics', merged)?.description, 'Updated description');
});

test('3. Legacy category string compatibility preserves unknown labels and flags them for review', () => {
  const defaults = getDefaultStructuredCategories();

  const kaftan = resolveLegacyCategoryMapping('Kaftans & Agbada', defaults);
  assert.equal(kaftan.matched, true);
  assert.equal(kaftan.needsReview, false);
  assert.equal(kaftan.categoryId, 'fashion-clothing');
  assert.equal(kaftan.subcategoryId, 'traditional-wear');

  const bag = resolveLegacyCategoryMapping('Footwear & Bags', defaults);
  assert.equal(bag.matched, true);
  assert.equal(bag.categoryId, 'shoes-bags');

  const unknown = resolveLegacyCategoryMapping('Custom Yola Artisans', defaults);
  assert.equal(unknown.matched, false);
  assert.equal(unknown.needsReview, true);
  assert.equal(unknown.categoryId, null);
  assert.equal(unknown.originalCategory, 'Custom Yola Artisans');

  const reviewQueue = findProductsRequiringCategoryReview(
    [
      makeProduct({ productId: 'p_modern', categoryId: 'fashion-clothing' }),
      makeProduct({ productId: 'p_legacy_known', category: 'Skincare', categoryId: undefined }),
      makeProduct({
        productId: 'p_legacy_unknown',
        category: 'Rare Antiques',
        categoryId: undefined,
      }),
    ],
    defaults
  );
  assert.equal(reviewQueue.length, 2);
  assert.equal(reviewQueue[0].product.productId, 'p_legacy_known');
  assert.equal(reviewQueue[0].mapping.matched, true);
  assert.equal(reviewQueue[1].product.productId, 'p_legacy_unknown');
  assert.equal(reviewQueue[1].mapping.needsReview, true);
});

test('4. Public-only category counts strictly exclude unpublished and non-approved shop products', () => {
  const defaults = getDefaultStructuredCategories();
  const counts = computeCategoryCounts(
    [
      makeProduct({ productId: 'p1', categoryId: 'fashion-clothing', subcategoryId: 'agbada', isPubliclyVisible: true }),
      makeProduct({ productId: 'p2', categoryId: 'fashion-clothing', subcategoryId: 'kaftans', isPubliclyVisible: true }),
      // Legacy product with plain string mapped safely
      makeProduct({ productId: 'p3', category: 'Electronics', categoryId: undefined, subcategoryId: undefined, isPubliclyVisible: true }),
      // Hidden / pending / suspended must NEVER be counted
      makeProduct({ productId: 'p4', categoryId: 'fashion-clothing', subcategoryId: 'agbada', isPubliclyVisible: false }),
      makeProduct({ productId: 'p5', categoryId: 'food-groceries', isPubliclyVisible: false }),
      // Unknown legacy string counted in totalPublicProducts & unmappedCount, not misclassified
      makeProduct({ productId: 'p6', category: 'Mystic Goods', categoryId: undefined, isPubliclyVisible: true }),
    ],
    defaults
  );

  assert.equal(counts.totalPublicProducts, 4);
  assert.equal(counts.byCategory['fashion-clothing'], 2);
  assert.equal(counts.bySubcategory['fashion-clothing'].agbada, 1);
  assert.equal(counts.bySubcategory['fashion-clothing'].kaftans, 1);
  assert.equal(counts.byCategory.electronics, 1);
  assert.equal(counts.byCategory['food-groceries'], 0);
  assert.equal(counts.unmappedCount, 1);
});

test('5. Search, category, subcategory, price, sorting, and tenant visibility combine seamlessly', () => {
  const defaults = getDefaultStructuredCategories();
  const approvedShops = new Set(['abdul-fashion', 'yola-tech']);

  const catalog = [
    makeProduct({
      productId: 'p1',
      name: 'Lamido Ivory Agbada',
      price: 45000,
      categoryId: 'fashion-clothing',
      subcategoryId: 'agbada',
      subcategoryName: 'Agbada',
      shopSlug: 'abdul-fashion',
      createdAt: { toMillis: () => 5000 } as MarketplaceProduct['createdAt'],
    }),
    makeProduct({
      productId: 'p2',
      name: 'Zaria Forest Kaftan',
      price: 25000,
      categoryId: 'fashion-clothing',
      subcategoryId: 'kaftans',
      subcategoryName: 'Kaftans',
      shopSlug: 'abdul-fashion',
      createdAt: { toMillis: () => 4000 } as MarketplaceProduct['createdAt'],
    }),
    // Legacy product without categoryId still matched under fashion-clothing!
    makeProduct({
      productId: 'p3',
      name: 'Embroidered Classic Agbada',
      price: 38000,
      category: 'Agbada',
      categoryId: undefined,
      subcategoryId: undefined,
      subcategoryName: undefined,
      shopSlug: 'abdul-fashion',
      createdAt: { toMillis: () => 3000 } as MarketplaceProduct['createdAt'],
    }),
    // Pending/unapproved shop item must NEVER leak even if category matches
    makeProduct({
      productId: 'p4',
      name: 'Hidden Pending Agbada',
      price: 10000,
      categoryId: 'fashion-clothing',
      subcategoryId: 'agbada',
      shopSlug: 'unapproved-shop',
      isPubliclyVisible: true,
    }),
    // Unpublished product must NEVER leak
    makeProduct({
      productId: 'p5',
      name: 'Draft Agbada',
      price: 12000,
      categoryId: 'fashion-clothing',
      subcategoryId: 'agbada',
      shopSlug: 'abdul-fashion',
      isPubliclyVisible: false,
    }),
    makeProduct({
      productId: 'p6',
      name: 'Studio Laptop Pro',
      price: 350000,
      category: 'Electronics',
      categoryId: 'electronics',
      subcategoryId: 'laptops',
      subcategoryName: 'Laptops',
      shopSlug: 'yola-tech',
    }),
  ];

  // Combine categoryId + subcategoryId + search + price sort
  const filters: MarketplaceSearchFilters = {
    query: 'agbada',
    category: 'All',
    categoryId: 'fashion-clothing',
    subcategoryId: 'agbada',
    minPrice: 30000,
    maxPrice: 60000,
    shopSlug: 'All',
    availability: 'in_stock',
    sortBy: 'price-asc',
  };

  assert.equal(countActiveSearchFilters(filters), 5);
  const results = filterAndSortMarketplaceProducts(catalog, filters, approvedShops, defaults);
  assert.deepEqual(
    results.map((p) => p.productId),
    ['p3', 'p1']
  );

  // Subcategory keywords included in search index tokens
  const kw = buildProductSearchKeywords({
    name: 'Classic Outfit',
    category: 'Fashion & Clothing',
    subcategoryName: 'Agbada',
    shopName: 'Abdul Fashion',
  });
  assert.ok(kw.includes('agbada'));
  assert.ok(kw.includes('fashion'));
});
