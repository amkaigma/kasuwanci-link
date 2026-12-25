import test from 'node:test';
import assert from 'node:assert/strict';
import type { BusinessProfile, ShopProfile } from '../src/types/store';
import {
  compareFeaturedShops,
  filterAndSortFeaturedShops,
  isBusinessEligibleToBeFeatured,
  isShopPubliclyFeatured,
  MAX_FEATURED_ORDER,
  MAX_FEATURED_SHOPS_HOME,
  normalizeFeaturedOrder,
  partitionDirectoryShops,
  validateFeaturedUpdate,
} from '../src/utils/featuredShops';

function makeTs(ms: number) {
  return {
    toMillis: () => ms,
  } as unknown as ShopProfile['updatedAt'];
}

function makeShop(overrides: Partial<ShopProfile> = {}): ShopProfile {
  const id = overrides.businessId ?? 'biz_alpha';
  const slug = overrides.slug ?? id.replace('_', '-');
  return {
    shopId: slug,
    slug,
    businessId: id,
    tenantId: `ten_${id}`,
    ownerId: 'owner_1',
    name: overrides.name ?? 'Alpha Store',
    category: overrides.category ?? 'Fashion & Clothing',
    location: overrides.location ?? 'Yola',
    storefrontPhone: '08000000000',
    whatsappNumber: '2348000000000',
    businessStatus: 'approved',
    isPublished: true,
    isPubliclyVisible: true,
    isFeatured: false,
    updatedAt: makeTs(1_700_000_000_000),
    ...overrides,
  };
}

function makeBusiness(overrides: Partial<BusinessProfile> = {}): BusinessProfile {
  return {
    businessId: 'biz_alpha',
    tenantId: 'ten_alpha',
    slug: 'alpha-store',
    ownerId: 'owner_1',
    name: 'Alpha Store',
    category: 'Fashion & Clothing',
    location: 'Yola',
    storefrontPhone: '08000000000',
    whatsappNumber: '2348000000000',
    status: 'approved',
    isPublished: true,
    ...overrides,
  };
}

test('1. Approved and publicly published shop can be featured and appears publicly', () => {
  const biz = makeBusiness({ status: 'approved', isPublished: true });
  assert.equal(isBusinessEligibleToBeFeatured(biz), true);

  const check = validateFeaturedUpdate(biz, true, 10);
  assert.equal(check.valid, true);
  assert.equal(check.normalizedOrder, 10);

  const featuredShop = makeShop({ isFeatured: true, featuredOrder: 10 });
  assert.equal(isShopPubliclyFeatured(featuredShop), true);
  const result = filterAndSortFeaturedShops([featuredShop]);
  assert.equal(result.length, 1);
  assert.equal(result[0].slug, featuredShop.slug);
});

test('2. Deterministic ordering uses featuredOrder ASC, featuredAt DESC, updatedAt DESC, name ASC', () => {
  const shops = [
    makeShop({
      businessId: 'b_zeta',
      name: 'Zeta Fabrics',
      isFeatured: true,
      featuredOrder: 20,
      featuredAt: makeTs(1000),
      updatedAt: makeTs(2000),
    }),
    makeShop({
      businessId: 'b_beta',
      name: 'Beta Leather',
      isFeatured: true,
      featuredOrder: 10,
      featuredAt: makeTs(2000),
    }),
    makeShop({
      businessId: 'b_alpha',
      name: 'Alpha Tailors',
      isFeatured: true,
      featuredOrder: 10,
      featuredAt: makeTs(5000),
    }),
    makeShop({
      businessId: 'b_gamma',
      name: 'Gamma Shoes',
      isFeatured: true,
      featuredOrder: 20,
      featuredAt: makeTs(1000),
      updatedAt: makeTs(9000),
    }),
    makeShop({
      businessId: 'b_no_order',
      name: 'Unordered Shop',
      isFeatured: true,
    }),
  ];

  const sorted = filterAndSortFeaturedShops(shops);
  assert.deepEqual(
    sorted.map((s) => s.businessId),
    ['b_alpha', 'b_beta', 'b_gamma', 'b_zeta', 'b_no_order']
  );

  // Direct comparator tie-breaker check by name
  const tieA = makeShop({ name: 'Abba Mart', featuredOrder: 5, featuredAt: makeTs(100), updatedAt: makeTs(100) });
  const tieB = makeShop({ name: 'Bala Mart', featuredOrder: 5, featuredAt: makeTs(100), updatedAt: makeTs(100) });
  assert.ok(compareFeaturedShops(tieA, tieB) < 0);
});

test('3. Homepage featured cap strictly limits output to MAX_FEATURED_SHOPS_HOME (6)', () => {
  assert.equal(MAX_FEATURED_SHOPS_HOME, 6);
  const shops = Array.from({ length: 10 }, (_, idx) =>
    makeShop({
      businessId: `biz_${idx}`,
      slug: `shop-${idx}`,
      name: `Shop ${idx}`,
      isFeatured: true,
      featuredOrder: idx * 10,
    })
  );
  const capped = filterAndSortFeaturedShops(shops, MAX_FEATURED_SHOPS_HOME);
  assert.equal(capped.length, 6);
  assert.deepEqual(
    capped.map((s) => s.featuredOrder),
    [0, 10, 20, 30, 40, 50]
  );
});

test('4. Removing featured status keeps approved published shop in standard directory', () => {
  const featured = makeShop({ businessId: 'b1', name: 'One', isFeatured: true, featuredOrder: 10 });
  const unfeatured = makeShop({ businessId: 'b2', name: 'Two', isFeatured: false });

  const partition = partitionDirectoryShops([featured, unfeatured]);
  assert.deepEqual(partition.featured.map((s) => s.businessId), ['b1']);
  assert.deepEqual(partition.standard.map((s) => s.businessId), ['b2']);
});

test('5. Pending, rejected, suspended, and unpublished shops NEVER appear in featured or standard results', () => {
  const shops = [
    makeShop({ businessId: 'live_feat', businessStatus: 'approved', isPublished: true, isPubliclyVisible: true, isFeatured: true }),
    makeShop({ businessId: 'live_std', businessStatus: 'approved', isPublished: true, isPubliclyVisible: true, isFeatured: false }),
    makeShop({ businessId: 'pending_feat', businessStatus: 'pending', isPublished: true, isPubliclyVisible: false, isFeatured: true }),
    makeShop({ businessId: 'rejected_feat', businessStatus: 'rejected', isPublished: false, isPubliclyVisible: false, isFeatured: true }),
    makeShop({ businessId: 'suspended_feat', businessStatus: 'suspended', isPublished: false, isPubliclyVisible: false, isFeatured: true }),
    makeShop({ businessId: 'unpublished_feat', businessStatus: 'approved', isPublished: false, isPubliclyVisible: false, isFeatured: true }),
    makeShop({ businessId: 'inconsistent_vis', businessStatus: 'approved', isPublished: true, isPubliclyVisible: false, isFeatured: true }),
  ];

  const featured = filterAndSortFeaturedShops(shops);
  assert.deepEqual(featured.map((s) => s.businessId), ['live_feat']);

  const partition = partitionDirectoryShops(shops);
  assert.deepEqual(partition.featured.map((s) => s.businessId), ['live_feat']);
  assert.deepEqual(partition.standard.map((s) => s.businessId), ['live_std']);
});

test('6. Validation rejects ineligible businesses and invalid featured order bounds', () => {
  for (const status of ['pending', 'rejected', 'suspended'] as const) {
    const biz = makeBusiness({ status, isPublished: true });
    assert.equal(isBusinessEligibleToBeFeatured(biz), false);
    const res = validateFeaturedUpdate(biz, true, 10);
    assert.equal(res.valid, false);
    assert.match(res.error || '', /approved and publicly published/i);
  }

  const draftBiz = makeBusiness({ status: 'approved', isPublished: false });
  assert.equal(isBusinessEligibleToBeFeatured(draftBiz), false);
  assert.equal(validateFeaturedUpdate(draftBiz, true, 10).valid, false);

  // Removing featured status IS allowed even if shop is now unpublished or suspended
  assert.equal(validateFeaturedUpdate(draftBiz, false).valid, true);

  const liveBiz = makeBusiness({ status: 'approved', isPublished: true });
  assert.equal(validateFeaturedUpdate(liveBiz, true, -1).valid, false);
  assert.equal(validateFeaturedUpdate(liveBiz, true, MAX_FEATURED_ORDER + 1).valid, false);
  assert.equal(validateFeaturedUpdate(liveBiz, true, 12.5).valid, false);
  assert.equal(validateFeaturedUpdate(makeBusiness({ slug: '' }), true, 10).valid, false);
});

test('7. normalizeFeaturedOrder clamps out-of-range and non-finite inputs safely', () => {
  assert.equal(normalizeFeaturedOrder(undefined, 100), 100);
  assert.equal(normalizeFeaturedOrder(Number.NaN, 100), 100);
  assert.equal(normalizeFeaturedOrder(-5), 0);
  assert.equal(normalizeFeaturedOrder(5000), MAX_FEATURED_ORDER);
  assert.equal(normalizeFeaturedOrder(24.6), 25);
});

test('8. Empty input returns empty featured and standard arrays', () => {
  assert.deepEqual(filterAndSortFeaturedShops([]), []);
  assert.deepEqual(partitionDirectoryShops([]), { featured: [], standard: [] });
});
