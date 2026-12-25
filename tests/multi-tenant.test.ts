import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();
const APP_BASE_URL = 'http://127.0.0.1:3000';

const firebaseConfig = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'firebase-applet-config.json'), 'utf-8')
) as {
  projectId: string;
  firestoreDatabaseId: string;
  storageBucket?: string;
  apiKey: string;
};

const FIRESTORE_REST_BASE = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;

test('1. Schema Blueprint, Firestore Rules & Storage Rules parity for Phase 1.5 hardening', () => {
  const blueprint = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'firebase-blueprint.json'), 'utf-8')
  ) as {
    entities: Record<string, { properties?: Record<string, unknown> }>;
    firestore: Record<string, { schema: string }>;
  };
  const firestoreRules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf-8');
  const storageRules = fs.readFileSync(path.join(ROOT, 'storage.rules'), 'utf-8');

  const requiredCollections = [
    '/users/{userId}',
    '/admins/{userId}',
    '/businesses/{businessId}',
    '/business_memberships/{membershipId}',
    '/shops/{slug}',
    '/businesses/{businessId}/products/{productId}',
    '/businesses/{businessId}/orders/{orderId}',
    '/businesses/{businessId}/customers/{customerId}',
    '/categories/{categoryId}',
    '/platform_settings/{settingKey}',
    '/marketplace_products/{indexId}',
  ];

  for (const colPath of requiredCollections) {
    assert.ok(
      blueprint.firestore[colPath],
      `firebase-blueprint.json must define ${colPath}`
    );
  }

  // Phase 1.5 & Phase 2 blueprint fields
  assert.ok(blueprint.entities.Business.properties?.logoStoragePath);
  assert.ok(blueprint.entities.Business.properties?.bannerUrl);
  assert.ok(blueprint.entities.Business.properties?.bannerStoragePath);
  assert.ok(blueprint.entities.Business.properties?.openingStatus);
  assert.ok(blueprint.entities.Business.properties?.openingHours);
  assert.ok(blueprint.entities.Shop.properties?.logoStoragePath);
  assert.ok(blueprint.entities.Shop.properties?.bannerUrl);
  assert.ok(blueprint.entities.Shop.properties?.bannerStoragePath);
  assert.ok(blueprint.entities.Shop.properties?.openingStatus);
  assert.ok(blueprint.entities.Shop.properties?.openingHours);
  assert.ok(blueprint.entities.Product.properties?.imageStoragePath);
  assert.ok(blueprint.entities.Order.properties?.paymentStatus);
  assert.ok(blueprint.entities.Order.properties?.idempotencyKey);

  // Core multi-tenant & onboarding invariants in firestore.rules
  assert.match(firestoreRules, /allow read, write: if false;/, 'Global default deny must exist');
  assert.match(firestoreRules, /incoming\(\)\.status == 'pending'/, 'Businesses must start pending');
  assert.match(
    firestoreRules,
    /incoming\(\)\.businessStatus == 'pending'/,
    'Shops must start pending'
  );
  assert.match(
    firestoreRules,
    /incoming\(\)\.isPubliclyVisible == false/,
    'New shops must not be publicly visible'
  );
  assert.match(
    firestoreRules,
    /data\.isPubliclyVisible == \(data\.businessStatus == 'approved' && data\.isPublished == true\)/,
    'Public visibility invariant must match approved + published'
  );
  assert.match(
    firestoreRules,
    /isApprovedAndPublishedBusiness\(businessId\)/,
    'Public product listing and order placement must gate on approved & published business'
  );
  assert.match(
    firestoreRules,
    /existing\(\)\.businessStatus in \['rejected', 'suspended'\]/,
    'Rejected/suspended shops must not self-publish via /shops update'
  );
  assert.match(
    firestoreRules,
    /match \/customers\/\{customerId\}[\s\S]*canManageBusiness\(businessId\) \|\| isSuperAdmin\(\)/,
    'Tenant customers must be isolated to business managers and Super Admin'
  );

  // Order price, availability, subtotal & payment hardening in firestore.rules
  assert.match(firestoreRules, /orderMatchesTrustedProducts\(incoming\(\), businessId\)/);
  assert.match(firestoreRules, /item\.price ==|price == item\.price/);
  assert.match(firestoreRules, /isAvailable == true/);
  assert.match(firestoreRules, /expectedOrderSubtotal\(data\.items\)/);
  assert.match(firestoreRules, /data\.paymentStatus == 'unpaid_whatsapp'/);
  assert.match(firestoreRules, /data\.items\.size\(\) >= 1 && data\.items\.size\(\) <= 8/);
  assert.match(firestoreRules, /isValidManagerOrderTransition\(existing\(\)\.status, incoming\(\)\.status\)/);

  // Safe URL & tenant-scoped storage path checks in firestore.rules
  assert.match(firestoreRules, /isSafeMediaUrl\(/);
  assert.match(firestoreRules, /isSafeExternalUrl\(/);
  assert.match(
    firestoreRules,
    /isValidStoragePath\(data\.logoStoragePath, 'businesses\/' \+ businessId \+ '\/logo\/'\)/
  );
  assert.match(
    firestoreRules,
    /isValidStoragePath\(data\.bannerStoragePath, 'businesses\/' \+ businessId \+ '\/banner\/'\)/
  );
  assert.match(
    firestoreRules,
    /isValidStoragePath\(data\.imageStoragePath, 'businesses\/' \+ businessId \+ '\/products\/'\)/
  );
  assert.match(
    firestoreRules,
    /data\.openingStatus in \['open', 'closed', 'by_appointment'\]/,
    'openingStatus enum must be enforced in firestore.rules'
  );
  assert.match(
    firestoreRules,
    /!\(data\.slug in \['admin', 'login', 'register', 'dashboard', 'shops', 'shop', 'api', 'uploads', 'demo', 'support', 'settings'\]\)/,
    'Reserved route slugs must be blocked in firestore.rules'
  );

  // No silent temp upload fallback & Phase 2 slug/marketplace helpers in platformService
  const platformService = fs.readFileSync(
    path.join(ROOT, 'src/services/platformService.ts'),
    'utf-8'
  );
  assert.ok(
    !platformService.includes("fetch('/api/uploads'"),
    'Client upload service must not silently fall back to temporary /api/uploads'
  );
  assert.match(platformService, /from 'firebase\/storage'/);
  assert.match(platformService, /export const RESERVED_SHOP_SLUGS/);
  assert.match(platformService, /export async function checkSlugAvailability/);
  assert.match(platformService, /export async function fetchMarketplaceProducts/);
  assert.match(platformService, /export async function searchMarketplaceProducts/);
  assert.match(platformService, /export async function syncBusinessSearchIndex/);
  assert.match(platformService, /export async function syncAllPublishedSearchIndexesForAdmin/);

  // Phase 3.1 marketplace_products index hardening in firestore.rules
  assert.match(firestoreRules, /match \/marketplace_products\/\{indexId\}/);
  assert.match(firestoreRules, /isValidMarketplaceProduct\(incoming\(\), indexId\)/);
  assert.match(firestoreRules, /isApprovedAndPublishedAfterBusiness\(data\.businessId\)/);
  assert.match(firestoreRules, /marketplaceIndexMatchesProduct\(incoming\(\)\)/);
  assert.match(firestoreRules, /incoming\(\)\.shopSlug == getAfter\(\/databases\/\$\(database\)\/documents\/businesses\/\$\(incoming\(\)\.businessId\)\)\.data\.slug/);
  assert.match(firestoreRules, /incoming\(\)\.shopSlug == existing\(\)\.shopSlug/);
  assert.match(firestoreRules, /!\(data\.shopSlug in \['admin', 'login', 'register', 'dashboard', 'shops', 'shop', 'api', 'uploads', 'demo', 'support', 'settings'\]\)/);
  assert.match(firestoreRules, /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\['isPubliclyVisible', 'updatedAt'\]\)/);

  // Zero PII in MarketplaceProductIndex schema
  const indexProps = Object.keys(blueprint.entities.MarketplaceProductIndex.properties || {});
  for (const forbidden of ['customerName', 'customerPhone', 'email', 'ownerId', 'whatsappNumber', 'storefrontPhone', 'deliveryLocation']) {
    assert.ok(!indexProps.includes(forbidden), `MarketplaceProductIndex must not expose PII field ${forbidden}`);
  }

  // Phase 3.2 structured category & subcategory blueprint/rules invariants
  assert.ok(blueprint.entities.Product.properties?.categoryId);
  assert.ok(blueprint.entities.Product.properties?.subcategoryId);
  assert.ok(blueprint.entities.Product.properties?.subcategoryName);
  assert.ok(blueprint.entities.MarketplaceProductIndex.properties?.categoryId);
  assert.ok(blueprint.entities.MarketplaceProductIndex.properties?.subcategoryId);
  assert.ok(blueprint.entities.MarketplaceProductIndex.properties?.subcategoryName);
  assert.ok(blueprint.entities.Category.properties?.slug);
  assert.ok(blueprint.entities.Category.properties?.description);
  assert.ok(blueprint.entities.Category.properties?.subcategories);
  assert.match(firestoreRules, /isValidSubcategoryItem\(/);
  assert.match(firestoreRules, /optionalFieldMatches\(/);
  assert.match(firestoreRules, /match \/categories\/\{categoryId\}[\s\S]*isSuperAdmin\(\)/);

  // Phase 3.3 Featured Shops blueprint, rules, and service invariants
  assert.ok(blueprint.entities.Business.properties?.isFeatured);
  assert.ok(blueprint.entities.Business.properties?.featuredOrder);
  assert.ok(blueprint.entities.Business.properties?.featuredAt);
  assert.ok(blueprint.entities.Shop.properties?.isFeatured);
  assert.ok(blueprint.entities.Shop.properties?.featuredOrder);
  assert.ok(blueprint.entities.Shop.properties?.featuredAt);
  assert.match(firestoreRules, /\(!\('isFeatured' in incoming\(\)\) \|\| incoming\(\)\.isFeatured == false\)/);
  assert.match(firestoreRules, /!\('featuredOrder' in incoming\(\)\)/);
  assert.match(firestoreRules, /!\('featuredAt' in incoming\(\)\)/);
  assert.match(firestoreRules, /'isFeatured', 'featuredOrder', 'featuredAt', 'updatedAt'/);
  assert.match(platformService, /export async function fetchFeaturedShops/);
  assert.match(platformService, /export async function updateBusinessFeaturedStatus/);
  assert.match(platformService, /export async function reorderFeaturedShops/);

  // Firebase singleton app guard & browser long-polling config
  const firebaseLib = fs.readFileSync(path.join(ROOT, 'src/lib/firebase.ts'), 'utf-8');
  assert.match(firebaseLib, /getApps\(\)\.length > 0 \? getApp\(\) : initializeApp/);
  assert.match(firebaseLib, /experimentalForceLongPolling:\s*true/);

  // Marketplace & single-shop cart invariants
  const marketplaceSection = fs.readFileSync(
    path.join(ROOT, 'src/components/MarketplaceSection.tsx'),
    'utf-8'
  );
  assert.match(marketplaceSection, /fetchPublishedShops/);
  assert.match(marketplaceSection, /fetchMarketplaceProducts/);

  const storefrontPage = fs.readFileSync(
    path.join(ROOT, 'src/components/PublicStorefrontPage.tsx'),
    'utf-8'
  );
  assert.match(storefrontPage, /kasuwanci_shop_cart_\$\{normalizeCartSlug\(slug\)\}/);
  assert.match(storefrontPage, /Math\.min\(99,/);

  const catalogFile = fs.readFileSync(path.join(ROOT, 'src/data/catalog.ts'), 'utf-8');
  assert.ok(
    !catalogFile.includes("'/src/assets/"),
    'Catalog images must use ES module imports so Vite bundles them into dist/assets'
  );

  // storage.rules hardening invariants (including banner folder)
  assert.match(storageRules, /allow read, write: if false;/);
  assert.match(storageRules, /ai-studio-kasuwancilink-448eac34-ab9e-40f5-bb3b-f7f60fc65a0e/);
  assert.match(storageRules, /match \/businesses\/\{businessId\}\/logo\/\{fileName\}/);
  assert.match(storageRules, /match \/businesses\/\{businessId\}\/banner\/\{fileName\}/);
  assert.match(storageRules, /match \/businesses\/\{businessId\}\/products\/\{productId\}\/\{fileName\}/);
  assert.match(storageRules, /canManageBusiness\(businessId\)/);
  assert.match(storageRules, /request\.resource\.size <= 2 \* 1024 \* 1024/);
  assert.match(storageRules, /image\/\(jpeg\|png\|webp\)/);
});

test('2. Live server API endpoints, upload disabling & quote validation respond properly', async () => {
  const healthRes = await fetch(`${APP_BASE_URL}/api/health`);
  assert.equal(healthRes.status, 200);
  const healthJson = (await healthRes.json()) as { status: string; service: string };
  assert.equal(healthJson.status, 'ok');
  assert.equal(healthJson.service, 'kasuwanci-link');

  // Unauthenticated upload must be rejected (401)
  const unauthUploadRes = await fetch(`${APP_BASE_URL}/api/uploads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileName: 'test.jpg', mimeType: 'image/jpeg', dataBase64: 'AAAA' }),
  });
  assert.equal(unauthUploadRes.status, 401);

  // Forged Bearer token upload must be rejected (401)
  const forgedUploadRes = await fetch(`${APP_BASE_URL}/api/uploads`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer invalid.jwt.token',
    },
    body: JSON.stringify({ fileName: 'test.jpg', mimeType: 'image/jpeg', dataBase64: 'AAAA' }),
  });
  assert.equal(forgedUploadRes.status, 401);

  // Path traversal attempt on legacy /uploads route rejected (400/404)
  const traversalRes = await fetch(`${APP_BASE_URL}/uploads/..%2Fserver.ts`);
  assert.ok([400, 404].includes(traversalRes.status), `Expected 400 or 404, got ${traversalRes.status}`);

  // /api/orders/quote validates input bounds and blocks non-approved/nonexistent businesses
  const badQuoteRes = await fetch(`${APP_BASE_URL}/api/orders/quote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ businessId: 'bad id!', items: [] }),
  });
  assert.equal(badQuoteRes.status, 400);

  const tooManyQuoteItems = await fetch(`${APP_BASE_URL}/api/orders/quote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      businessId: 'biz_test',
      items: Array.from({ length: 9 }, (_, i) => ({ productId: `p_${i}`, quantity: 1 })),
    }),
  });
  assert.equal(tooManyQuoteItems.status, 400);

  const unapprovedQuoteRes = await fetch(`${APP_BASE_URL}/api/orders/quote`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      businessId: 'biz_nonexistent_pending',
      items: [{ productId: 'prod_1', quantity: 1 }],
    }),
  });
  assert.equal(unapprovedQuoteRes.status, 403);

  // Invalid inquiry phone rejected (400)
  const badInquiryRes = await fetch(`${APP_BASE_URL}/api/inquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Owner',
      businessName: 'Test Biz',
      phone: '123',
      service: 'Online Storefront (₦20,000)',
    }),
  });
  assert.equal(badInquiryRes.status, 400);

  // Valid inquiry returns 201 with referenceId
  const okInquiryRes = await fetch(`${APP_BASE_URL}/api/inquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Amina Suleiman',
      businessName: 'Yola Spice Hub',
      phone: '08031234567',
      service: 'Online Storefront (₦20,000)',
      notes: 'Phase 1.5 automated integration test inquiry',
    }),
  });
  assert.equal(okInquiryRes.status, 201);
  const okInquiryJson = (await okInquiryRes.json()) as { ok: boolean; referenceId: string };
  assert.equal(okInquiryJson.ok, true);
  assert.match(okInquiryJson.referenceId, /^KL-\d{4}-\d{4}$/);

  // Unknown API route returns 404 JSON
  const missingApi = await fetch(`${APP_BASE_URL}/api/does-not-exist`);
  assert.equal(missingApi.status, 404);

  // SPA routes serve HTML cleanly
  for (const route of [
    '/',
    '/shops',
    '/shops?view=featured',
    '/categories',
    '/category/fashion-clothing',
    '/login',
    '/register',
    '/dashboard',
    '/admin',
    '/shop/sample',
  ]) {
    const res = await fetch(`${APP_BASE_URL}${route}`);
    assert.equal(res.status, 200, `SPA route ${route} should return 200`);
    const html = await res.text();
    assert.match(html, /<!doctype html>/i);
  }
});

test('3. Deployed Firestore Security Rules reject unauthorized public access, stock tampering & price spoofing', async () => {
  // Filtered query on isPubliclyVisible == true must succeed (200)
  const publicShopsQuery = await fetch(
    `${FIRESTORE_REST_BASE}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'shops' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'isPubliclyVisible' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
          limit: 10,
        },
      }),
    }
  );
  assert.equal(
    publicShopsQuery.status,
    200,
    'Public marketplace query filtered by isPubliclyVisible == true must succeed'
  );

  // Unauthenticated read of private collections must be denied (403)
  const deniedGetPaths = [
    '/users',
    '/admins',
    '/businesses/biz_nonexistent/orders',
    '/businesses/biz_nonexistent/customers',
    '/businesses/biz_nonexistent/products',
    '/business_memberships',
  ];

  for (const relPath of deniedGetPaths) {
    const res = await fetch(
      `${FIRESTORE_REST_BASE}${relPath}?key=${encodeURIComponent(firebaseConfig.apiKey)}`
    );
    assert.equal(res.status, 403, `Public read on ${relPath} must be denied (403)`);
  }

  // Unauthenticated write attempt to create a fake approved business must fail (403)
  const spoofBusinessRes = await fetch(
    `${FIRESTORE_REST_BASE}/businesses/biz_spoof_test?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          businessId: { stringValue: 'biz_spoof_test' },
          tenantId: { stringValue: 'ten_spoof_test' },
          status: { stringValue: 'approved' },
          isPublished: { booleanValue: true },
        },
      }),
    }
  );
  assert.equal(spoofBusinessRes.status, 403);

  // Unauthenticated product stock/price mutation must fail (403)
  const spoofStockRes = await fetch(
    `${FIRESTORE_REST_BASE}/businesses/biz_spoof_test/products/prod_1?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          isAvailable: { booleanValue: false },
          price: { integerValue: '1' },
        },
      }),
    }
  );
  assert.equal(spoofStockRes.status, 403);

  // Unauthenticated order creation with spoofed price/paid status must fail (403)
  const spoofOrderRes = await fetch(
    `${FIRESTORE_REST_BASE}/businesses/biz_pending_fake/orders/ord_fake?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          orderId: { stringValue: 'ord_fake' },
          businessId: { stringValue: 'biz_pending_fake' },
          status: { stringValue: 'pending' },
          paymentStatus: { stringValue: 'paid' },
          subtotal: { integerValue: '1' },
        },
      }),
    }
  );
  assert.equal(spoofOrderRes.status, 403);

  // Phase 3.1: Public query on marketplace_products filtered by isPubliclyVisible == true must succeed (200)
  const publicIndexQuery = await fetch(
    `${FIRESTORE_REST_BASE}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'marketplace_products' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'isPubliclyVisible' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
          limit: 10,
        },
      }),
    }
  );
  assert.equal(
    publicIndexQuery.status,
    200,
    'Public search query on marketplace_products filtered by isPubliclyVisible == true must succeed'
  );

  // Unfiltered list on marketplace_products must be denied (403)
  const unfilteredIndexRes = await fetch(
    `${FIRESTORE_REST_BASE}/marketplace_products?key=${encodeURIComponent(firebaseConfig.apiKey)}`
  );
  assert.equal(unfilteredIndexRes.status, 403, 'Unfiltered public list on marketplace_products must be denied');

  // Unauthenticated spoofed write to marketplace_products must be denied (403)
  const spoofIndexRes = await fetch(
    `${FIRESTORE_REST_BASE}/marketplace_products/biz_spoof_prod_1?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          indexId: { stringValue: 'biz_spoof_prod_1' },
          businessId: { stringValue: 'biz_spoof' },
          productId: { stringValue: 'prod_1' },
          isPubliclyVisible: { booleanValue: true },
        },
      }),
    }
  );
  assert.equal(spoofIndexRes.status, 403, 'Spoofed write to marketplace_products must be denied');

  // Phase 3.2: Public query on active categories succeeds (200); unauthorized write must fail (403)
  const publicCatsQuery = await fetch(
    `${FIRESTORE_REST_BASE}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'categories' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'isActive' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
          limit: 20,
        },
      }),
    }
  );
  assert.equal(
    publicCatsQuery.status,
    200,
    'Public query on /categories filtered by isActive == true must succeed'
  );

  const spoofCategoryWrite = await fetch(
    `${FIRESTORE_REST_BASE}/categories/merchant-custom-cat?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          categoryId: { stringValue: 'merchant-custom-cat' },
          name: { stringValue: 'Merchant Custom Cat' },
          scope: { stringValue: 'product' },
          isActive: { booleanValue: true },
          sortOrder: { integerValue: '1' },
        },
      }),
    }
  );
  assert.equal(
    spoofCategoryWrite.status,
    403,
    'Non-admin/unauthenticated write to /categories must be denied'
  );

  // Phase 3.3: Public Featured Shops query + unauthorized write protection
  const publicFeaturedQuery = await fetch(
    `${FIRESTORE_REST_BASE}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'shops' }],
          where: {
            compositeFilter: {
              op: 'AND',
              filters: [
                {
                  fieldFilter: {
                    field: { fieldPath: 'isPubliclyVisible' },
                    op: 'EQUAL',
                    value: { booleanValue: true },
                  },
                },
                {
                  fieldFilter: {
                    field: { fieldPath: 'isFeatured' },
                    op: 'EQUAL',
                    value: { booleanValue: true },
                  },
                },
              ],
            },
          },
          limit: 6,
        },
      }),
    }
  );
  // 200 when composite index exists or Enterprise auto-serves; 400 FAILED_PRECONDITION if optional index not yet created
  assert.ok(
    publicFeaturedQuery.status === 200 || publicFeaturedQuery.status === 400,
    `Expected 200 (or 400 if optional composite index missing) on Featured Shops query, got ${publicFeaturedQuery.status}`
  );

  const spoofFeatureBiz = await fetch(
    `${FIRESTORE_REST_BASE}/businesses/biz_spoof_featured?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          businessId: { stringValue: 'biz_spoof_featured' },
          isFeatured: { booleanValue: true },
          featuredOrder: { integerValue: '1' },
        },
      }),
    }
  );
  assert.equal(spoofFeatureBiz.status, 403, 'Unauthorized write setting isFeatured on /businesses must be denied');

  const spoofFeatureShop = await fetch(
    `${FIRESTORE_REST_BASE}/shops/spoof-featured-shop?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          shopId: { stringValue: 'spoof-featured-shop' },
          slug: { stringValue: 'spoof-featured-shop' },
          isFeatured: { booleanValue: true },
          featuredOrder: { integerValue: '1' },
        },
      }),
    }
  );
  assert.equal(spoofFeatureShop.status, 403, 'Unauthorized write setting isFeatured on /shops must be denied');

  // Startup connection check path must be reachable (200 or 404 when doc not created, never 403/500)
  const testConnRes = await fetch(
    `${FIRESTORE_REST_BASE}/test/connection?key=${encodeURIComponent(firebaseConfig.apiKey)}`
  );
  assert.ok(
    testConnRes.status === 200 || testConnRes.status === 404,
    `Expected 200 or 404 on /test/connection, got ${testConnRes.status}`
  );
});
