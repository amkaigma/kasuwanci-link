# Kasuwanci Link — Multi-Tenant Security Specification (Phase 2)

## 1. Multi-Tenant & Onboarding Invariants
1. **Default Pending Onboarding:** Every newly created `businesses/{businessId}` and `shops/{slug}` MUST start with `status: 'pending'` / `businessStatus: 'pending'` and `isPubliclyVisible: false`. Self-approval or self-publishing to the public marketplace on creation is strictly denied.
2. **Immutable Tenant Identifiers:** Every business receives immutable `businessId`, `tenantId`, `slug`, and `ownerId`. Owners cannot alter these identifiers after creation.
3. **Owner Isolation & Membership Binding:** Only the owning `ownerId` (or active `business_memberships` record) can read/write private business settings, products, orders, and customer records for their `businessId`/`tenantId`. Business A cannot read or mutate Business B's data.
4. **Super Admin Authority:** Only verified `isSuperAdmin()` (`abdalkaigama@gmail.com` with `email_verified == true` or listed in `/admins/{uid}`) can approve, reject, suspend, or reactivate businesses, manage global categories, and edit `platform_settings`.
5. **Public Visibility & Order Blocking Gate:**
   - Public `/shops` listing and public `/shop/:slug` product reads are allowed ONLY when `businessStatus == 'approved' && isPublished == true` (`isPubliclyVisible == true`).
   - Private preview by the business owner or Super Admin is permitted regardless of status, while public shoppers receive `PERMISSION_DENIED`.
   - Rejected and suspended businesses cannot set `isPublished: true`, and `businesses/{businessId}/orders` creation is strictly blocked unless the parent business has `status == 'approved' && isPublished == true`.
6. **Role Escalation Prevention:** Regular users registering in `/users/{userId}` can only receive `role: 'business_owner'` or `'customer'` and cannot self-assign `'super_admin'` or modify `role` on update.
7. **Trusted Order Price & Subtotal Verification (Firestore Rules Engine):**
   - Orders accept `1..8` line items so every single item can be cross-checked within Firestore Rules' 10-document read cap (`1` parent business doc + up to `8` product docs = `9` reads max).
   - Every item's `productId` must exist under the same `businessId`/`tenantId`, have `isAvailable == true`, and match the exact stored `price`.
   - Order `subtotal` must match the exact sum of `price * quantity` across all line items (within `±0.01` floating-point tolerance).
   - `paymentStatus`, if provided, must equal `'unpaid_whatsapp'` (live online payments remain disabled).
   - Order `items`, `subtotal`, customer details, and identifiers are immutable forever after creation. Business managers may only transition `pending` -> `confirmed|completed|cancelled` or `confirmed` -> `completed|cancelled`.
8. **Tenant-Isolated Persistent Image Storage (`storage.rules`):**
   - Logos live under `/businesses/{businessId}/logo/{fileName}`, cover banners under `/businesses/{businessId}/banner/{fileName}`, and product images under `/businesses/{businessId}/products/{productId}/{fileName}`.
   - Storage writes require verified business ownership/active membership, safe filenames, JPEG/PNG/WebP MIME type, and size `<= 2MB`.
   - Firestore rejects `logoStoragePath`, `bannerStoragePath`, and `imageStoragePath` values that escape the owning business's prefix or contain `..`.
   - Public image reads require the parent business to be `approved && isPublished`, unless viewed by the owner, active member, or Super Admin.
9. **Safe URL Validation:** `logoUrl`, `bannerUrl`, `imageUrl`, and social links reject `javascript:`, `data:`, and `vbscript:` schemes in both Firestore rules and frontend rendering.
10. **Reserved Storefront Slugs & Single-Shop Carts:**
    - Firestore rules and client validation block reserved route slugs (`admin`, `login`, `register`, `dashboard`, `shops`, `shop`, `api`, `uploads`, `demo`, `support`, `settings`).
    - Each public storefront scopes its shopping bag in `localStorage` strictly to `kasuwanci_shop_cart_{slug}` so items cannot mix across businesses.
    - Opening status is constrained to `['open', 'closed', 'by_appointment']` and opening hours capped at 120 characters.

## 2. Attack Payloads (Must Return PERMISSION_DENIED)
1. **Self-approval on business creation:** Owner creates `businesses/biz_1` with `status: 'approved'`.
2. **Self-publishing rejected/suspended shop:** Owner updates `businesses/biz_1` or `shops/slug` to `isPublished: true` while `status` is `'suspended'` or `'rejected'`.
3. **Public visibility spoofing:** Owner sets `shops/slug` `isPubliclyVisible: true` while `businessStatus == 'pending'`.
4. **Owner status tampering:** Owner attempts to update `businesses/biz_1.status` from `'pending'` to `'approved'`.
5. **Admin privilege escalation on user profile:** User sets `users/uid.role` to `'super_admin'` on create or update.
6. **Admin email spoofing:** Unverified user (`email_verified: false`) claims `abdalkaigama@gmail.com` to access admin routes.
7. **Cross-tenant product injection:** Owner B creates `businesses/biz_A/products/p1` with `tenantId: tenantB`.
8. **Cross-tenant order/customer snooping:** Owner B reads `businesses/biz_A/orders` or `businesses/biz_A/customers`.
9. **Ordering from pending/suspended shop:** Shopper creates an order in `businesses/biz_pending/orders/ord_1` before Super Admin approval.
10. **Ghost field injection:** Owner injects undocumented fields (`isFeaturedAdmin: true`) into `businesses` or `shops`.
11. **Tenant ID mutation:** Owner updates `tenantId` or `businessId` on an existing business or shop.
12. **Terminal order state rollback:** Owner updates a `'completed'` or `'cancelled'` order back to `'pending'`, or a `'confirmed'` order back to `'pending'`.
13. **Tampered product price in order:** Customer submits `items[i].price` lower than the Firestore product document's `price`.
14. **Tampered order subtotal:** Customer submits `subtotal` less than the sum of `price * quantity`.
15. **Ordering unavailable product:** Customer submits an order containing a product with `isAvailable == false`.
16. **Spoofed online payment:** Customer submits `paymentStatus: 'paid'` on order creation.
17. **Cross-tenant storage path link:** Business A sets `imageStoragePath: 'businesses/biz_B/products/p1/img.jpg'`.
18. **Cross-tenant storage upload/delete:** Business A uploads or deletes an object inside `/businesses/biz_B/...`.
19. **Disallowed script URL:** User saves `javascript:alert(1)` in `logoUrl`, `bannerUrl`, `imageUrl`, or social link fields.
20. **Reserved route slug hijack:** Owner creates a business/shop with `slug: 'admin'`, `'dashboard'`, or `'shops'`.
21. **Invalid opening status injection:** Owner writes an undocumented `openingStatus` value outside `['open', 'closed', 'by_appointment']`.
22. **Cross-tenant banner path link:** Business A sets `bannerStoragePath: 'businesses/biz_B/banner/cover.jpg'`.
23. **Unpublished/pending product indexing:** Owner writes `marketplace_products/biz_pending_p1` with `isPubliclyVisible: true` while parent business is `pending`, `rejected`, `suspended`, or `isPublished: false`.
24. **Cross-tenant search index poisoning:** Owner B creates or modifies `marketplace_products/biz_A_p1` referencing Business A's ID or tenant ID.
25. **Public PII leak in search index:** Caller attempts to inject `ownerEmail`, `phone`, or `whatsappNumber` shadow fields into `marketplace_products`.
