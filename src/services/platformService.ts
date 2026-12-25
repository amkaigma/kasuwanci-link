import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  type DocumentSnapshot,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  type QueryConstraint,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { deleteObject, getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import { auth, db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import type {
  BusinessMembership,
  BusinessProduct,
  BusinessProfile,
  BusinessStatus,
  CategorySubcategory,
  MarketplaceProductIndex,
  OpeningStatus,
  OrderItem,
  OrderStatus,
  PlatformCategory,
  PlatformRole,
  PlatformSettings,
  ShopProfile,
  StoreOrder,
  TenantCustomer,
  UserProfile,
} from '../types/store';
import {
  computeCategoryCounts,
  mergeCategoriesWithDefaults,
  slugifyCategorySegment,
  validateProductCategorySelection,
  type CategoryCountSummary,
  type StructuredCategory,
} from '../utils/categoryTaxonomy';
import { sanitizeWhatsAppNumber } from '../utils/formatters';
import {
  buildProductSearchKeywords,
  filterAndSortMarketplaceProducts,
  pickPrimarySearchToken,
  validatePriceRange,
  type MarketplaceSearchFilters,
} from '../utils/marketplaceSearch';
import {
  filterAndSortFeaturedShops,
  MAX_FEATURED_SHOPS_HOME,
  normalizeFeaturedOrder,
  validateFeaturedUpdate,
} from '../utils/featuredShops';

export const PRIMARY_SUPER_ADMIN_EMAIL = 'abdalkaigama@gmail.com';
export const MAX_ORDER_LINE_ITEMS = 8;
export const MAX_IMAGE_UPLOAD_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (/^\/uploads\/[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeExternalLinkInput(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    throw new Error('Unsafe URL protocol is not allowed. Use https:// links or @handles.');
  }
  return trimmed.slice(0, 200);
}

export function isValidBusinessStoragePath(storagePath: string, businessId: string): boolean {
  if (!storagePath) return true;
  if (!/^[a-zA-Z0-9_-]+$/.test(businessId)) return false;
  const prefix = `businesses/${businessId}/`;
  return (
    storagePath.startsWith(prefix) &&
    !storagePath.includes('..') &&
    /^[a-zA-Z0-9_\-./]+$/.test(storagePath)
  );
}

export const RESERVED_SHOP_SLUGS = new Set([
  'admin',
  'login',
  'register',
  'dashboard',
  'shops',
  'shop',
  'api',
  'uploads',
  'demo',
  'support',
  'settings',
]);

export function slugifyBusinessName(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 56);
}

export function validateShopSlug(rawSlug: string): {
  valid: boolean;
  slug: string;
  error?: string;
} {
  const slug = slugifyBusinessName(rawSlug);
  if (slug.length < 3) {
    return {
      valid: false,
      slug,
      error: 'Storefront URL handle must be at least 3 lowercase letters, numbers, or hyphens.',
    };
  }
  if (!/^[a-z0-9-]+$/.test(slug)) {
    return {
      valid: false,
      slug,
      error: 'Storefront URL handle can only contain lowercase letters, numbers, and hyphens.',
    };
  }
  if (RESERVED_SHOP_SLUGS.has(slug)) {
    return {
      valid: false,
      slug,
      error: `"${slug}" is a reserved platform route. Please choose a different shop link.`,
    };
  }
  return { valid: true, slug };
}

export async function checkSlugAvailability(rawSlug: string): Promise<{
  available: boolean;
  slug: string;
  reason?: string;
}> {
  const check = validateShopSlug(rawSlug);
  if (!check.valid) {
    return { available: false, slug: check.slug, reason: check.error };
  }
  try {
    const snap = await getDoc(doc(db, 'shops', check.slug));
    if (snap.exists()) {
      return {
        available: false,
        slug: check.slug,
        reason: 'This storefront link is already taken. Please try another handle.',
      };
    }
    return { available: true, slug: check.slug };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    if (code === 'permission-denied') {
      return {
        available: false,
        slug: check.slug,
        reason: 'This storefront link is already reserved by another store.',
      };
    }
    return {
      available: false,
      slug: check.slug,
      reason: 'Could not verify availability right now. Please try again.',
    };
  }
}

export async function checkPublicShopNameDuplicate(
  rawName: string,
  currentBusinessId?: string
): Promise<boolean> {
  const normalized = rawName.trim().toLowerCase();
  if (normalized.length < 2) return false;
  try {
    const shops = await fetchPublishedShops();
    return shops.some(
      (s) => s.businessId !== currentBusinessId && s.name.trim().toLowerCase() === normalized
    );
  } catch {
    return false;
  }
}

export function generateBusinessId(): string {
  return `biz_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function generateTenantId(): string {
  return `ten_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const inFlightProfileSync = new Map<string, Promise<UserProfile | null>>();

export async function ensureUserProfile(
  user: User,
  fallbackName?: string,
  preferredRole: Extract<PlatformRole, 'business_owner' | 'customer'> = 'business_owner'
): Promise<UserProfile | null> {
  if (!user.emailVerified) return null;

  const existingPromise = inFlightProfileSync.get(user.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const syncPromise = (async (): Promise<UserProfile | null> => {
    const path = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);
    const email = (user.email || '').trim().slice(0, 160);
    if (!email) return null;

    const rawName = (user.displayName || fallbackName || 'Business Owner').trim().slice(0, 100);
    const displayName = rawName.length >= 2 ? rawName : 'Business Owner';

    try {
      const profile = await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          const payload = {
            uid: user.uid,
            displayName,
            email,
            role: preferredRole,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          tx.set(ref, payload);
          return {
            uid: user.uid,
            displayName,
            email,
            role: preferredRole,
          } as UserProfile;
        }
        return snap.data() as UserProfile;
      });
      return profile;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  })();

  inFlightProfileSync.set(user.uid, syncPromise);
  try {
    return await syncPromise;
  } finally {
    inFlightProfileSync.delete(user.uid);
  }
}

export async function checkIsSuperAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if ((user.email || '').trim().toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchOwnerBusiness(uid: string): Promise<BusinessProfile | null> {
  const path = 'businesses';
  try {
    const q = query(collection(db, 'businesses'), where('ownerId', '==', uid), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const raw = snap.docs[0].data() as Partial<BusinessProfile>;
    return {
      ...raw,
      businessId: raw.businessId || snap.docs[0].id,
      tenantId: raw.tenantId || `ten_${raw.businessId || snap.docs[0].id}`,
      slug: raw.slug || raw.businessId || snap.docs[0].id,
      status: raw.status || 'pending',
      isPublished: Boolean(raw.isPublished),
    } as BusinessProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SaveBusinessInput {
  slug: string;
  name: string;
  logoUrl?: string;
  logoStoragePath?: string;
  bannerUrl?: string;
  bannerStoragePath?: string;
  description?: string;
  category: string;
  location: string;
  storefrontPhone: string;
  whatsappNumber: string;
  storefrontAddress?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  tiktokUrl?: string;
  websiteUrl?: string;
  openingStatus?: OpeningStatus;
  openingHours?: string;
  isPublished: boolean;
}

export async function saveBusinessProfile(
  uid: string,
  input: SaveBusinessInput,
  existingBusiness: BusinessProfile | null
): Promise<BusinessProfile> {
  const slugCheck = validateShopSlug(existingBusiness ? existingBusiness.slug : input.slug);
  if (!slugCheck.valid) {
    throw new Error(slugCheck.error || 'Invalid storefront URL handle.');
  }
  const cleanSlug = slugCheck.slug;

  const cleanWhatsapp = sanitizeWhatsAppNumber(input.whatsappNumber);
  if (!/^[0-9]{10,15}$/.test(cleanWhatsapp)) {
    throw new Error('WhatsApp number must contain 10 to 15 digits (e.g. 2348012345678).');
  }

  const cleanPhone = input.storefrontPhone.trim().slice(0, 20);
  if (cleanPhone.length < 7) {
    throw new Error('Please enter a valid business phone number.');
  }

  const cleanName = input.name.trim().slice(0, 120);
  if (cleanName.length < 2) {
    throw new Error('Business name must be at least 2 characters.');
  }

  const shopRef = doc(db, 'shops', cleanSlug);

  if (!existingBusiness) {
    try {
      const existingShop = await getDoc(shopRef);
      if (existingShop.exists()) {
        throw new Error('This storefront link is already taken. Please choose a different slug.');
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes('already taken')) {
        throw error;
      }
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code: unknown }).code)
          : '';
      if (code === 'permission-denied') {
        throw new Error('This storefront link is already reserved. Please choose a different slug.');
      }
    }
  }

  const businessId = existingBusiness ? existingBusiness.businessId : generateBusinessId();
  const tenantId = existingBusiness ? existingBusiness.tenantId : generateTenantId();
  const currentStatus: BusinessStatus = existingBusiness ? existingBusiness.status : 'pending';
  const effectivePublished =
    currentStatus === 'rejected' || currentStatus === 'suspended'
      ? false
      : Boolean(input.isPublished);
  const isPubliclyVisible = currentStatus === 'approved' && effectivePublished;

  if (input.logoUrl && input.logoUrl.trim() && !isSafeMediaUrl(input.logoUrl)) {
    throw new Error('Business logo URL must start with https:// or http://.');
  }
  if (
    input.logoStoragePath &&
    existingBusiness &&
    !isValidBusinessStoragePath(input.logoStoragePath, existingBusiness.businessId)
  ) {
    throw new Error('Logo storage path does not belong to this business.');
  }
  if (input.bannerUrl && input.bannerUrl.trim() && !isSafeMediaUrl(input.bannerUrl)) {
    throw new Error('Storefront cover/banner URL must start with https:// or http://.');
  }
  if (
    input.bannerStoragePath &&
    existingBusiness &&
    !isValidBusinessStoragePath(input.bannerStoragePath, existingBusiness.businessId)
  ) {
    throw new Error('Banner storage path does not belong to this business.');
  }

  const openingStatus: OpeningStatus =
    input.openingStatus === 'closed' || input.openingStatus === 'by_appointment'
      ? input.openingStatus
      : 'open';

  const sanitizedSocials = {
    instagramUrl: sanitizeExternalLinkInput(input.instagramUrl),
    facebookUrl: sanitizeExternalLinkInput(input.facebookUrl),
    tiktokUrl: sanitizeExternalLinkInput(input.tiktokUrl),
    websiteUrl: sanitizeExternalLinkInput(input.websiteUrl),
  };

  const sharedFields: Record<string, unknown> = {
    name: cleanName,
    category: input.category.trim().slice(0, 60),
    location: input.location.trim().slice(0, 100),
    storefrontPhone: cleanPhone,
    whatsappNumber: cleanWhatsapp,
    openingStatus,
    isPublished: effectivePublished,
    updatedAt: serverTimestamp(),
  };

  const optionalStrings: Array<[keyof SaveBusinessInput, number, string | undefined]> = [
    ['logoUrl', 500, input.logoUrl],
    ['logoStoragePath', 300, input.logoStoragePath],
    ['bannerUrl', 500, input.bannerUrl],
    ['bannerStoragePath', 300, input.bannerStoragePath],
    ['description', 600, input.description],
    ['storefrontAddress', 200, input.storefrontAddress],
    ['openingHours', 120, input.openingHours],
    ['instagramUrl', 200, sanitizedSocials.instagramUrl],
    ['facebookUrl', 200, sanitizedSocials.facebookUrl],
    ['tiktokUrl', 200, sanitizedSocials.tiktokUrl],
    ['websiteUrl', 200, sanitizedSocials.websiteUrl],
  ];

  for (const [key, maxLen, rawVal] of optionalStrings) {
    if (typeof rawVal === 'string' && rawVal.trim().length > 0) {
      sharedFields[key] = rawVal.trim().slice(0, maxLen);
    } else if (existingBusiness) {
      sharedFields[key] = '';
    }
  }

  const businessRef = doc(db, 'businesses', businessId);
  const businessPath = `businesses/${businessId}`;

  try {
    if (existingBusiness) {
      const batch = writeBatch(db);
      batch.update(businessRef, sharedFields);

      const shopSnap = await getDoc(shopRef).catch(() => null);
      if (shopSnap && shopSnap.exists()) {
        batch.update(shopRef, {
          ...sharedFields,
          isPubliclyVisible,
        });
      } else {
        batch.set(shopRef, {
          ...sharedFields,
          shopId: cleanSlug,
          slug: cleanSlug,
          businessId,
          tenantId,
          ownerId: uid,
          businessStatus: currentStatus,
          isPubliclyVisible,
          createdAt: existingBusiness.createdAt || serverTimestamp(),
        });
      }
      // Synchronize existing marketplace_products docs atomically with business/shop visibility updates
      try {
        const productsSnap = await getDocs(
          query(collection(db, 'businesses', businessId, 'products'), limit(100))
        );
        const bizForIndex: BusinessProfile = {
          ...existingBusiness,
          name: cleanName,
          category: input.category.trim().slice(0, 60),
          location: input.location.trim().slice(0, 100),
          isPublished: effectivePublished,
          status: currentStatus,
        };
        for (const prodDoc of productsSnap.docs) {
          const product = prodDoc.data() as BusinessProduct;
          if (!product.productId || !product.name || !(Number(product.price) > 0)) continue;
          const indexId = `${businessId}_${product.productId}`;
          const indexRef = doc(db, 'marketplace_products', indexId);
          const indexSnap = await getDoc(indexRef).catch(() => null);
          const exists = Boolean(indexSnap && indexSnap.exists());
          const indexPayload = buildMarketplaceIndexPayload({
            business: bizForIndex,
            product,
            isPubliclyVisible,
            isCreate: !exists,
          });
          if (exists) {
            batch.update(indexRef, indexPayload);
          } else {
            batch.set(indexRef, indexPayload);
          }
        }
      } catch (indexErr) {
        console.warn('Could not attach search index updates to business batch:', indexErr);
      }

      await batch.commit();
    } else {
      // Step 1: Create businesses/{businessId} first so rules on shops & memberships can verify ownerId & tenantId
      await setDoc(businessRef, {
        ...sharedFields,
        businessId,
        tenantId,
        slug: cleanSlug,
        ownerId: uid,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      // Step 2: Create public routing shop index + owner membership doc atomically
      const membershipId = `${businessId}_${uid}`;
      const membershipRef = doc(db, 'business_memberships', membershipId);
      const batch = writeBatch(db);
      batch.set(shopRef, {
        ...sharedFields,
        shopId: cleanSlug,
        slug: cleanSlug,
        businessId,
        tenantId,
        ownerId: uid,
        businessStatus: 'pending',
        isPubliclyVisible: false,
        createdAt: serverTimestamp(),
      });
      batch.set(membershipRef, {
        membershipId,
        businessId,
        tenantId,
        uid,
        role: 'owner',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      } satisfies Omit<BusinessMembership, 'createdAt' | 'updatedAt'> & {
        createdAt: ReturnType<typeof serverTimestamp>;
        updatedAt: ReturnType<typeof serverTimestamp>;
      });

      try {
        await batch.commit();
      } catch (batchErr) {
        // Roll back orphaned business doc if shop slug or membership write fails
        await deleteDoc(businessRef).catch(() => {});
        throw batchErr;
      }
    }

    const updatedSnap = await getDoc(businessRef);
    return updatedSnap.data() as BusinessProfile;
  } catch (error) {
    if (error instanceof Error && error.message.includes('already')) {
      throw error;
    }
    handleFirestoreError(
      error,
      existingBusiness ? OperationType.UPDATE : OperationType.CREATE,
      businessPath
    );
  }
}

export function subscribeBusinessProducts(
  businessId: string,
  onData: (products: BusinessProduct[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `businesses/${businessId}/products`;
  const q = query(collection(db, 'businesses', businessId, 'products'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as BusinessProduct);
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export interface SaveProductInput {
  name: string;
  description?: string;
  price: number;
  category: string;
  categoryId?: string;
  subcategoryId?: string;
  subcategoryName?: string;
  imageUrl?: string;
  imageStoragePath?: string;
  sizes?: string[];
  isAvailable: boolean;
}

export async function saveBusinessProduct(
  uid: string,
  businessId: string,
  tenantId: string,
  input: SaveProductInput,
  existingProductId?: string
): Promise<void> {
  if (input.imageUrl && input.imageUrl.trim() && !isSafeMediaUrl(input.imageUrl)) {
    throw new Error('Product image URL must start with https:// or http://.');
  }
  if (
    input.imageStoragePath &&
    !isValidBusinessStoragePath(input.imageStoragePath, businessId)
  ) {
    throw new Error('Product image storage path does not belong to this business.');
  }

  let resolvedCategoryName = input.category.trim().slice(0, 60);
  let resolvedCategoryId: string | undefined;
  let resolvedSubcategoryId: string | undefined;
  let resolvedSubcategoryName: string | undefined;

  if (input.categoryId !== undefined && input.categoryId.trim().length > 0) {
    const structured = await fetchStructuredCategories(true);
    const validation = validateProductCategorySelection(
      {
        categoryId: input.categoryId,
        subcategoryId: input.subcategoryId,
      },
      structured
    );
    if (!validation.valid || !validation.category) {
      throw new Error(validation.error || 'Please choose a valid product category.');
    }
    resolvedCategoryId = validation.category.categoryId;
    resolvedCategoryName = validation.canonicalCategoryName || validation.category.name;
    if (validation.subcategory) {
      resolvedSubcategoryId = validation.subcategory.id;
      resolvedSubcategoryName = validation.subcategory.name;
    }
  } else if (input.subcategoryId && input.subcategoryId.trim().length > 0) {
    throw new Error('A subcategory requires selecting a valid main product category.');
  }

  const productId =
    existingProductId || `prod_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `businesses/${businessId}/products/${productId}`;
  const ref = doc(db, 'businesses', businessId, 'products', productId);

  const cleanSizes = (input.sizes || [])
    .map((s) => s.trim().slice(0, 40))
    .filter((s) => s.length > 0)
    .slice(0, 10);

  const payload: Record<string, unknown> = {
    name: input.name.trim().slice(0, 120),
    price: Number(input.price),
    category: resolvedCategoryName,
    isAvailable: Boolean(input.isAvailable),
    updatedAt: serverTimestamp(),
  };

  if (resolvedCategoryId) {
    payload.categoryId = resolvedCategoryId;
  }
  if (resolvedSubcategoryId && resolvedSubcategoryName) {
    payload.subcategoryId = resolvedSubcategoryId;
    payload.subcategoryName = resolvedSubcategoryName;
  } else if (existingProductId && resolvedCategoryId) {
    payload.subcategoryId = deleteField();
    payload.subcategoryName = deleteField();
  }

  if (input.description && input.description.trim().length > 0) {
    payload.description = input.description.trim().slice(0, 800);
  } else if (existingProductId) {
    payload.description = '';
  }

  if (input.imageUrl && input.imageUrl.trim().length > 0) {
    payload.imageUrl = input.imageUrl.trim().slice(0, 500);
  } else if (existingProductId) {
    payload.imageUrl = '';
  }

  if (input.imageStoragePath && input.imageStoragePath.trim().length > 0) {
    payload.imageStoragePath = input.imageStoragePath.trim().slice(0, 300);
  } else if (existingProductId) {
    payload.imageStoragePath = '';
  }

  payload.sizes = cleanSizes.length > 0 ? cleanSizes : ['Standard'];

  try {
    if (existingProductId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        productId,
        businessId,
        tenantId,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }

    // Keep public marketplace search index synchronized with this product
    try {
      const bizSnap = await getDoc(doc(db, 'businesses', businessId));
      if (bizSnap.exists()) {
        const biz = bizSnap.data() as BusinessProfile;
        await syncSingleProductIndex({
          business: biz,
          product: {
            productId,
            businessId,
            tenantId,
            ownerId: uid,
            name: String(payload.name),
            description:
              typeof input.description === 'string' ? input.description.trim().slice(0, 800) : '',
            price: Number(payload.price),
            category: resolvedCategoryName,
            categoryId: resolvedCategoryId,
            subcategoryId: resolvedSubcategoryId,
            subcategoryName: resolvedSubcategoryName,
            imageUrl: typeof input.imageUrl === 'string' ? input.imageUrl.trim().slice(0, 500) : '',
            sizes: Array.isArray(payload.sizes) ? (payload.sizes as string[]) : ['Standard'],
            isAvailable: Boolean(payload.isAvailable),
          },
        });
      }
    } catch (indexErr) {
      console.warn('Marketplace search index update failed:', indexErr);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existingProductId ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteBusinessProduct(
  businessId: string,
  productId: string,
  imageStoragePath?: string
): Promise<void> {
  const path = `businesses/${businessId}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessId, 'products', productId));
    await deleteDoc(doc(db, 'marketplace_products', `${businessId}_${productId}`)).catch(() => {});
    if (imageStoragePath && isValidBusinessStoragePath(imageStoragePath, businessId)) {
      await deleteBusinessStorageAsset(imageStoragePath, businessId).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeBusinessOrders(
  businessId: string,
  onData: (orders: StoreOrder[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `businesses/${businessId}/orders`;
  const q = query(collection(db, 'businesses', businessId, 'orders'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as StoreOrder);
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function updateOrderStatus(
  businessId: string,
  orderId: string,
  status: OrderStatus
): Promise<void> {
  const path = `businesses/${businessId}/orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Tenant Customer CRM
export function subscribeBusinessCustomers(
  businessId: string,
  onData: (customers: TenantCustomer[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `businesses/${businessId}/customers`;
  const q = query(collection(db, 'businesses', businessId, 'customers'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as TenantCustomer);
      list.sort((a, b) => b.totalSpent - a.totalSpent);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function buildCustomerDocId(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 7) {
    return `cust_${digits.slice(-15)}`;
  }
  return `cust_${phone.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24) || 'guest'}`;
}

export async function syncTenantCustomersFromOrders(
  businessId: string,
  tenantId: string,
  orders: StoreOrder[]
): Promise<number> {
  const aggregated = new Map<
    string,
    { name: string; phone: string; deliveryLocation?: string; orderCount: number; totalSpent: number }
  >();

  for (const order of orders) {
    const customerId = buildCustomerDocId(order.customerPhone);
    const existing = aggregated.get(customerId);
    const spend = order.status === 'cancelled' ? 0 : order.subtotal;
    if (existing) {
      existing.orderCount += 1;
      existing.totalSpent += spend;
      if (!existing.deliveryLocation && order.deliveryLocation) {
        existing.deliveryLocation = order.deliveryLocation;
      }
    } else {
      aggregated.set(customerId, {
        name: order.customerName.trim().slice(0, 80),
        phone: order.customerPhone.trim().slice(0, 20),
        deliveryLocation: order.deliveryLocation?.trim().slice(0, 160),
        orderCount: 1,
        totalSpent: spend,
      });
    }
  }

  let synced = 0;
  for (const [customerId, data] of aggregated.entries()) {
    const ref = doc(db, 'businesses', businessId, 'customers', customerId);
    const snap = await getDoc(ref).catch(() => null);
    const payload: Record<string, unknown> = {
      name: data.name,
      phone: data.phone,
      orderCount: data.orderCount,
      totalSpent: data.totalSpent,
      updatedAt: serverTimestamp(),
    };
    if (data.deliveryLocation) {
      payload.deliveryLocation = data.deliveryLocation;
    }

    if (snap && snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        customerId,
        businessId,
        tenantId,
        createdAt: serverTimestamp(),
      });
    }
    synced += 1;
  }
  return synced;
}

export async function upsertTenantCustomer(
  businessId: string,
  tenantId: string,
  input: { name: string; phone: string; deliveryLocation?: string }
): Promise<void> {
  const cleanName = input.name.trim().slice(0, 80);
  const cleanPhone = input.phone.trim().slice(0, 20);
  if (cleanName.length < 2) {
    throw new Error('Customer name must be at least 2 characters.');
  }
  if (cleanPhone.length < 7) {
    throw new Error('Customer phone must be at least 7 characters.');
  }

  const customerId = buildCustomerDocId(cleanPhone);
  const path = `businesses/${businessId}/customers/${customerId}`;
  const ref = doc(db, 'businesses', businessId, 'customers', customerId);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const updatePayload: Record<string, unknown> = {
        name: cleanName,
        phone: cleanPhone,
        updatedAt: serverTimestamp(),
      };
      if (input.deliveryLocation?.trim()) {
        updatePayload.deliveryLocation = input.deliveryLocation.trim().slice(0, 160);
      }
      await updateDoc(ref, updatePayload);
    } else {
      const createPayload: Record<string, unknown> = {
        customerId,
        businessId,
        tenantId,
        name: cleanName,
        phone: cleanPhone,
        orderCount: 0,
        totalSpent: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.deliveryLocation?.trim()) {
        createPayload.deliveryLocation = input.deliveryLocation.trim().slice(0, 160);
      }
      await setDoc(ref, createPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Marketplace & Public Storefront Fetching
export async function fetchPublishedShops(): Promise<ShopProfile[]> {
  const path = 'shops';
  try {
    const q = query(collection(db, 'shops'), where('isPubliclyVisible', '==', true), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as ShopProfile);
    list.sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchFeaturedShops(
  maxItems = MAX_FEATURED_SHOPS_HOME
): Promise<ShopProfile[]> {
  try {
    const q = query(
      collection(db, 'shops'),
      where('isPubliclyVisible', '==', true),
      where('isFeatured', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as ShopProfile);
    return filterAndSortFeaturedShops(list, maxItems);
  } catch (error) {
    if (isMissingCompositeIndexError(error)) {
      const published = await fetchPublishedShops();
      return filterAndSortFeaturedShops(published, maxItems);
    }
    handleFirestoreError(error, OperationType.LIST, 'shops');
  }
}

export interface StorefrontLoadResult {
  shop: ShopProfile | null;
  statusReason?: string;
  unavailableReason?: string;
}

export async function fetchShopForStorefront(slug: string): Promise<StorefrontLoadResult> {
  const clean = slug.toLowerCase().trim();
  if (!clean) return { shop: null };

  try {
    const shopSnap = await getDoc(doc(db, 'shops', clean));
    if (shopSnap.exists()) {
      const shop = shopSnap.data() as ShopProfile;
      let statusReason: string | undefined;
      // Only fetch parent business details if shop isn't publicly live (viewer is owner/admin previewing)
      if (!shop.isPubliclyVisible) {
        try {
          const bizSnap = await getDoc(doc(db, 'businesses', shop.businessId));
          if (bizSnap.exists()) {
            statusReason = (bizSnap.data() as BusinessProfile).statusReason;
          }
        } catch {
          // Ignore if non-owner cannot read statusReason
        }
      }
      return { shop, statusReason };
    }

    // Legacy fallback: check /businesses/{clean} if a pre-Phase-1 shop was stored directly
    const legacySnap = await getDoc(doc(db, 'businesses', clean));
    if (legacySnap.exists()) {
      const biz = legacySnap.data() as Partial<BusinessProfile>;
      const status = biz.status || 'pending';
      const isPublished = Boolean(biz.isPublished);
      return {
        shop: {
          shopId: clean,
          slug: biz.slug || clean,
          businessId: biz.businessId || clean,
          tenantId: biz.tenantId || `ten_${clean}`,
          ownerId: biz.ownerId || '',
          name: biz.name || 'Storefront',
          logoUrl: biz.logoUrl,
          logoStoragePath: biz.logoStoragePath,
          bannerUrl: biz.bannerUrl,
          bannerStoragePath: biz.bannerStoragePath,
          description: biz.description,
          category: biz.category || 'Business',
          location: biz.location || 'Nigeria',
          storefrontPhone: biz.storefrontPhone || '',
          whatsappNumber: biz.whatsappNumber || '',
          storefrontAddress: biz.storefrontAddress,
          instagramUrl: biz.instagramUrl,
          facebookUrl: biz.facebookUrl,
          tiktokUrl: biz.tiktokUrl,
          websiteUrl: biz.websiteUrl,
          openingStatus: biz.openingStatus,
          openingHours: biz.openingHours,
          businessStatus: status,
          isPublished,
          isPubliclyVisible: status === 'approved' && isPublished,
        },
        statusReason: biz.statusReason,
      };
    }

    return { shop: null };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    if (code === 'permission-denied') {
      return {
        shop: null,
        unavailableReason:
          'This storefront is currently pending Super Admin review or has been taken offline by its owner.',
      };
    }
    handleFirestoreError(error, OperationType.GET, `shops/${clean}`);
  }
}

export async function fetchPublicBusinessProducts(businessId: string): Promise<BusinessProduct[]> {
  const path = `businesses/${businessId}/products`;
  try {
    const q = query(collection(db, 'businesses', businessId, 'products'), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as BusinessProduct);
    list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface MarketplaceProduct extends BusinessProduct {
  shopSlug: string;
  shopName: string;
  shopLocation: string;
  shopCategory: string;
}

export async function fetchMarketplaceProducts(
  shops: ShopProfile[],
  maxPerShop = 4
): Promise<MarketplaceProduct[]> {
  const liveShops = shops.filter((s) => s.isPubliclyVisible && s.businessId).slice(0, 12);
  if (liveShops.length === 0) return [];

  const results = await Promise.all(
    liveShops.map(async (shop) => {
      try {
        const q = query(
          collection(db, 'businesses', shop.businessId, 'products'),
          where('isAvailable', '==', true),
          limit(maxPerShop)
        );
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({
          ...(d.data() as BusinessProduct),
          shopSlug: shop.slug || shop.businessId,
          shopName: shop.name,
          shopLocation: shop.location,
          shopCategory: shop.category,
        }));
      } catch {
        // Skip shops that were just unpublished or became inaccessible
        return [];
      }
    })
  );

  return results
    .flat()
    .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
}

export const MARKETPLACE_PAGE_SIZE = 12;

export type MarketplaceSearchCursor =
  | { kind: 'firestore'; doc: DocumentSnapshot }
  | { kind: 'index-offset'; offset: number }
  | { kind: 'shops-offset'; offset: number }
  | null;

export interface MarketplaceSearchResult {
  products: Array<MarketplaceProduct & { isPubliclyVisible?: boolean }>;
  hasMore: boolean;
  nextCursor: MarketplaceSearchCursor;
  source: 'index' | 'fallback-index' | 'shops-fallback';
  indexFallbackUsed: boolean;
}

interface IndexProductInput {
  productId: string;
  businessId: string;
  tenantId: string;
  ownerId: string;
  name: string;
  description?: string;
  price: number;
  category: string;
  categoryId?: string;
  subcategoryId?: string;
  subcategoryName?: string;
  imageUrl?: string;
  sizes?: string[];
  isAvailable: boolean;
}

function buildMarketplaceIndexPayload(params: {
  business: BusinessProfile;
  product: IndexProductInput;
  isPubliclyVisible: boolean;
  isCreate: boolean;
}): Record<string, unknown> {
  const { business, product, isPubliclyVisible, isCreate } = params;
  const cleanName = product.name.trim().slice(0, 120);
  const cleanCategory = product.category.trim().slice(0, 60);
  const cleanCategoryId = product.categoryId ? slugifyCategorySegment(product.categoryId) : '';
  const cleanSubcategoryId =
    cleanCategoryId && product.subcategoryId ? slugifyCategorySegment(product.subcategoryId) : '';
  const cleanSubcategoryName =
    cleanSubcategoryId && product.subcategoryName
      ? product.subcategoryName.trim().slice(0, 60)
      : '';
  const cleanShopName = business.name.trim().slice(0, 120);
  const cleanShopLocation = business.location.trim().slice(0, 100);
  const cleanShopCategory = business.category.trim().slice(0, 60);
  const cleanDescription = (product.description || '').trim().slice(0, 800);
  const cleanImageUrl =
    product.imageUrl && isSafeMediaUrl(product.imageUrl) ? product.imageUrl.trim().slice(0, 500) : '';
  const cleanSizes = (product.sizes || [])
    .map((s) => s.trim().slice(0, 40))
    .filter((s) => s.length > 0)
    .slice(0, 10);

  const searchKeywords = buildProductSearchKeywords({
    name: cleanName,
    description: cleanDescription,
    category: cleanCategory,
    subcategoryName: cleanSubcategoryName,
    shopName: cleanShopName,
    shopLocation: cleanShopLocation,
    shopCategory: cleanShopCategory,
  });

  const payload: Record<string, unknown> = {
    indexId: `${business.businessId}_${product.productId}`,
    productId: product.productId,
    businessId: business.businessId,
    tenantId: business.tenantId,
    shopSlug: business.slug,
    shopName: cleanShopName,
    shopLocation: cleanShopLocation,
    shopCategory: cleanShopCategory,
    name: cleanName,
    nameLower: cleanName.toLowerCase().slice(0, 120),
    price: Number(product.price),
    category: cleanCategory,
    isAvailable: Boolean(product.isAvailable),
    isPubliclyVisible,
    searchKeywords,
    updatedAt: serverTimestamp(),
  };

  if (cleanCategoryId.length >= 3) {
    payload.categoryId = cleanCategoryId;
  } else if (!isCreate) {
    payload.categoryId = deleteField();
  }
  if (cleanSubcategoryId.length >= 3) {
    payload.subcategoryId = cleanSubcategoryId;
  } else if (!isCreate) {
    payload.subcategoryId = deleteField();
  }
  if (cleanSubcategoryName.length >= 2) {
    payload.subcategoryName = cleanSubcategoryName;
  } else if (!isCreate) {
    payload.subcategoryName = deleteField();
  }

  if (cleanDescription.length > 0) {
    payload.description = cleanDescription;
  } else if (!isCreate) {
    payload.description = '';
  }

  if (cleanImageUrl.length > 0) {
    payload.imageUrl = cleanImageUrl;
  } else if (!isCreate) {
    payload.imageUrl = '';
  }

  payload.sizes = cleanSizes.length > 0 ? cleanSizes : ['Standard'];

  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }

  return payload;
}

function mapIndexDocToMarketplaceProduct(
  idx: MarketplaceProductIndex
): MarketplaceProduct & { isPubliclyVisible: boolean } {
  return {
    productId: idx.productId,
    businessId: idx.businessId,
    tenantId: idx.tenantId,
    ownerId: '',
    name: idx.name,
    description: idx.description,
    price: idx.price,
    category: idx.category,
    categoryId: idx.categoryId,
    subcategoryId: idx.subcategoryId,
    subcategoryName: idx.subcategoryName,
    imageUrl: idx.imageUrl,
    sizes: idx.sizes,
    isAvailable: idx.isAvailable,
    createdAt: idx.createdAt,
    updatedAt: idx.updatedAt,
    shopSlug: idx.shopSlug,
    shopName: idx.shopName,
    shopLocation: idx.shopLocation,
    shopCategory: idx.shopCategory,
    isPubliclyVisible: idx.isPubliclyVisible,
  };
}

async function syncSingleProductIndex(params: {
  business: BusinessProfile;
  product: IndexProductInput;
}): Promise<void> {
  const { business, product } = params;
  const indexId = `${business.businessId}_${product.productId}`;
  const indexRef = doc(db, 'marketplace_products', indexId);
  const isPubliclyVisible = business.status === 'approved' && Boolean(business.isPublished);
  const existingSnap = await getDoc(indexRef).catch(() => null);

  if (existingSnap && existingSnap.exists()) {
    await updateDoc(
      indexRef,
      buildMarketplaceIndexPayload({
        business,
        product,
        isPubliclyVisible,
        isCreate: false,
      })
    );
  } else {
    await setDoc(
      indexRef,
      buildMarketplaceIndexPayload({
        business,
        product,
        isPubliclyVisible,
        isCreate: true,
      })
    );
  }
}

export async function syncBusinessSearchIndex(
  businessId: string,
  knownBusiness?: BusinessProfile
): Promise<number> {
  let business = knownBusiness;
  if (!business) {
    const bizSnap = await getDoc(doc(db, 'businesses', businessId));
    if (!bizSnap.exists()) return 0;
    business = bizSnap.data() as BusinessProfile;
  }

  const productsSnap = await getDocs(
    query(collection(db, 'businesses', businessId, 'products'), limit(100))
  );
  if (productsSnap.empty) return 0;

  const isPubliclyVisible = business.status === 'approved' && Boolean(business.isPublished);
  const ops: Array<{ ref: ReturnType<typeof doc>; exists: boolean; data: Record<string, unknown> }> =
    [];

  for (const prodDoc of productsSnap.docs) {
    const product = prodDoc.data() as BusinessProduct;
    if (!product.productId || !product.name || product.price <= 0) continue;
    const indexId = `${business.businessId}_${product.productId}`;
    const indexRef = doc(db, 'marketplace_products', indexId);
    const existingSnap = await getDoc(indexRef).catch(() => null);
    const exists = Boolean(existingSnap && existingSnap.exists());

    ops.push({
      ref: indexRef,
      exists,
      data: buildMarketplaceIndexPayload({
        business,
        product,
        isPubliclyVisible,
        isCreate: !exists,
      }),
    });
  }

  const CHUNK_SIZE = 200;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + CHUNK_SIZE)) {
      if (op.exists) {
        batch.update(op.ref, op.data);
      } else {
        batch.set(op.ref, op.data);
      }
    }
    await batch.commit();
  }

  return ops.length;
}

export async function syncAllPublishedSearchIndexesForAdmin(): Promise<{
  businessesScanned: number;
  productsIndexed: number;
}> {
  const businesses = await fetchAllBusinessesForAdmin();
  let productsIndexed = 0;
  for (const business of businesses) {
    try {
      const count = await syncBusinessSearchIndex(business.businessId, business);
      productsIndexed += count;
    } catch (err) {
      console.warn(`Search index sync skipped for ${business.businessId}:`, err);
    }
  }
  return {
    businessesScanned: businesses.length,
    productsIndexed,
  };
}

export async function fetchStructuredCategories(
  includeInactive = false
): Promise<StructuredCategory[]> {
  let firestoreCats: PlatformCategory[] = [];
  try {
    const q = includeInactive
      ? query(collection(db, 'categories'), limit(100))
      : query(collection(db, 'categories'), where('isActive', '==', true), limit(100));
    const snap = await getDocs(q);
    firestoreCats = snap.docs.map((d) => d.data() as PlatformCategory);
  } catch {
    // Fall back to default taxonomy if categories collection is empty or unreachable
  }
  const merged = mergeCategoriesWithDefaults(firestoreCats);
  return includeInactive ? merged : merged.filter((c) => c.isActive);
}

export async function fetchPublicCategoryCounts(
  shops: ShopProfile[],
  categories?: StructuredCategory[]
): Promise<CategoryCountSummary> {
  const taxonomy = categories ?? (await fetchStructuredCategories(false));
  const approvedShops = shops.filter((s) => s.isPubliclyVisible && s.businessId);
  const approvedSlugs = new Set(approvedShops.map((s) => s.slug || s.businessId));

  let publicItems: Array<{
    category: string;
    categoryId?: string;
    subcategoryId?: string;
    isPubliclyVisible?: boolean;
  }> = [];

  try {
    const snap = await getDocs(
      query(
        collection(db, 'marketplace_products'),
        where('isPubliclyVisible', '==', true),
        limit(250)
      )
    );
    if (!snap.empty) {
      publicItems = snap.docs
        .map((d) => d.data() as MarketplaceProductIndex)
        .filter((item) => item.isPubliclyVisible && approvedSlugs.has(item.shopSlug));
    }
  } catch {
    // Fallback below
  }

  if (publicItems.length === 0 && approvedShops.length > 0) {
    const raw = await fetchMarketplaceProducts(approvedShops, 12);
    publicItems = raw.map((item) => ({
      category: item.category,
      categoryId: item.categoryId,
      subcategoryId: item.subcategoryId,
      isPubliclyVisible: true,
    }));
  }

  return computeCategoryCounts(publicItems, taxonomy);
}

export async function fetchPublicProductCategories(shops: ShopProfile[]): Promise<string[]> {
  const set = new Set<string>();
  const structured = await fetchStructuredCategories(false);
  for (const cat of structured) {
    set.add(cat.name);
  }

  for (const shop of shops) {
    if (shop.isPubliclyVisible && shop.category?.trim()) {
      set.add(shop.category.trim());
    }
  }

  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

function isMissingCompositeIndexError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  const message = error instanceof Error ? error.message.toLowerCase() : '';
  return (
    code === 'failed-precondition' ||
    message.includes('requires an index') ||
    message.includes('composite index')
  );
}

export async function searchMarketplaceProducts(params: {
  filters: MarketplaceSearchFilters;
  shops: ShopProfile[];
  categories?: StructuredCategory[];
  pageSize?: number;
  cursor?: MarketplaceSearchCursor;
}): Promise<MarketplaceSearchResult> {
  const { filters, shops, categories, pageSize = MARKETPLACE_PAGE_SIZE, cursor = null } = params;

  const rangeError = validatePriceRange(filters.minPrice, filters.maxPrice);
  if (rangeError) {
    throw new Error(rangeError);
  }

  const approvedShops = shops.filter((s) => s.isPubliclyVisible && s.businessId);
  const approvedShopSlugs = new Set(approvedShops.map((s) => s.slug || s.businessId));

  const fallbackToShopsSlice = async (offset: number): Promise<MarketplaceSearchResult> => {
    const raw = await fetchMarketplaceProducts(approvedShops, 12);
    const filtered = filterAndSortMarketplaceProducts(raw, filters, approvedShopSlugs, categories);
    const slice = filtered.slice(offset, offset + pageSize);
    const nextOffset = offset + slice.length;
    return {
      products: slice,
      hasMore: nextOffset < filtered.length,
      nextCursor: nextOffset < filtered.length ? { kind: 'shops-offset', offset: nextOffset } : null,
      source: 'shops-fallback',
      indexFallbackUsed: true,
    };
  };

  const fallbackToIndexSlice = async (offset: number): Promise<MarketplaceSearchResult> => {
    const fallbackSnap = await getDocs(
      query(
        collection(db, 'marketplace_products'),
        where('isPubliclyVisible', '==', true),
        limit(120)
      )
    );
    if (fallbackSnap.empty && approvedShops.length > 0) {
      return fallbackToShopsSlice(offset);
    }
    const mapped = fallbackSnap.docs.map((d) =>
      mapIndexDocToMarketplaceProduct(d.data() as MarketplaceProductIndex)
    );
    const filtered = filterAndSortMarketplaceProducts(
      mapped,
      filters,
      approvedShopSlugs,
      categories
    );
    const slice = filtered.slice(offset, offset + pageSize);
    const nextOffset = offset + slice.length;
    return {
      products: slice,
      hasMore: nextOffset < filtered.length,
      nextCursor: nextOffset < filtered.length ? { kind: 'index-offset', offset: nextOffset } : null,
      source: 'fallback-index',
      indexFallbackUsed: true,
    };
  };

  if (cursor?.kind === 'shops-offset') {
    return fallbackToShopsSlice(cursor.offset);
  }
  if (cursor?.kind === 'index-offset') {
    return fallbackToIndexSlice(cursor.offset);
  }

  const primaryToken = pickPrimarySearchToken(filters.query);
  const hasMinPrice = filters.minPrice != null;
  const hasMaxPrice = filters.maxPrice != null;
  const hasPriceInequality = hasMinPrice || hasMaxPrice;
  const hasStructuredCategoryFilter = Boolean(
    (filters.categoryId && filters.categoryId !== 'All') ||
      (filters.subcategoryId && filters.subcategoryId !== 'All')
  );

  // When browsing by structured category/subcategory, use the bounded public index slice
  // so legacy products (plain category strings without categoryId) are matched seamlessly
  // via resolveLegacyCategoryMapping() without requiring extra composite Firestore indexes.
  if (hasStructuredCategoryFilter) {
    try {
      return await fallbackToIndexSlice(0);
    } catch (err) {
      if (approvedShops.length > 0) {
        return fallbackToShopsSlice(0);
      }
      handleFirestoreError(err, OperationType.LIST, 'marketplace_products');
    }
  }

  const constraints: QueryConstraint[] = [where('isPubliclyVisible', '==', true)];

  if (filters.category && filters.category !== 'All') {
    constraints.push(where('category', '==', filters.category));
  }
  if (filters.shopSlug && filters.shopSlug !== 'All') {
    constraints.push(where('shopSlug', '==', filters.shopSlug));
  }
  if (filters.availability === 'in_stock') {
    constraints.push(where('isAvailable', '==', true));
  } else if (filters.availability === 'out_of_stock') {
    constraints.push(where('isAvailable', '==', false));
  }
  if (primaryToken) {
    constraints.push(where('searchKeywords', 'array-contains', primaryToken));
  }
  if (hasMinPrice) {
    constraints.push(where('price', '>=', filters.minPrice));
  }
  if (hasMaxPrice) {
    constraints.push(where('price', '<=', filters.maxPrice));
  }

  // Firestore requires the first orderBy field to match any range inequality field
  const canUseRequestedOrder =
    !hasPriceInequality || filters.sortBy === 'price-asc' || filters.sortBy === 'price-desc';

  if (canUseRequestedOrder) {
    switch (filters.sortBy) {
      case 'price-asc':
        constraints.push(orderBy('price', 'asc'));
        break;
      case 'price-desc':
        constraints.push(orderBy('price', 'desc'));
        break;
      case 'name-asc':
        constraints.push(orderBy('nameLower', 'asc'));
        break;
      case 'newest':
      default:
        constraints.push(orderBy('createdAt', 'desc'));
        break;
    }
  } else {
    constraints.push(orderBy('price', 'asc'));
  }

  const fetchLimit = canUseRequestedOrder ? pageSize + 1 : 60;
  if (canUseRequestedOrder && cursor?.kind === 'firestore') {
    constraints.push(startAfter(cursor.doc));
  }
  constraints.push(limit(fetchLimit));

  try {
    const snap = await getDocs(query(collection(db, 'marketplace_products'), ...constraints));

    // Pre-Phase-3.1 approved shops may not have backfilled search index docs yet.
    const isUnfilteredFirstPage =
      !cursor &&
      !filters.query.trim() &&
      (!filters.category || filters.category === 'All') &&
      (!filters.shopSlug || filters.shopSlug === 'All') &&
      filters.availability === 'all' &&
      !hasPriceInequality;

    if (snap.empty && isUnfilteredFirstPage && approvedShops.length > 0) {
      return fallbackToShopsSlice(0);
    }

    // If an array-contains keyword search returned no hits (e.g., partial substring in description/shop
    // or a pre-prefix index doc), check a bounded public slice for accurate partial substring matching.
    if (snap.empty && !cursor && primaryToken) {
      return await fallbackToIndexSlice(0);
    }

    const rawDocs = snap.docs;
    if (!canUseRequestedOrder) {
      const mapped = rawDocs.map((d) =>
        mapIndexDocToMarketplaceProduct(d.data() as MarketplaceProductIndex)
      );
      const filtered = filterAndSortMarketplaceProducts(
        mapped,
        filters,
        approvedShopSlugs,
        categories
      );
      const slice = filtered.slice(0, pageSize);
      return {
        products: slice,
        hasMore: filtered.length > pageSize,
        nextCursor: filtered.length > pageSize ? { kind: 'index-offset', offset: pageSize } : null,
        source: 'index',
        indexFallbackUsed: false,
      };
    }

    const hasMoreRaw = rawDocs.length > pageSize;
    const pageDocs = rawDocs.slice(0, pageSize);

    const mapped = pageDocs.map((d) =>
      mapIndexDocToMarketplaceProduct(d.data() as MarketplaceProductIndex)
    );
    const filtered = filterAndSortMarketplaceProducts(
      mapped,
      filters,
      approvedShopSlugs,
      categories
    );

    const lastDoc = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;
    return {
      products: filtered,
      hasMore: hasMoreRaw && Boolean(lastDoc),
      nextCursor: hasMoreRaw && lastDoc ? { kind: 'firestore', doc: lastDoc } : null,
      source: 'index',
      indexFallbackUsed: false,
    };
  } catch (error) {
    if (isMissingCompositeIndexError(error)) {
      try {
        return await fallbackToIndexSlice(0);
      } catch (fallbackErr) {
        if (approvedShops.length > 0) {
          return fallbackToShopsSlice(0);
        }
        handleFirestoreError(fallbackErr, OperationType.LIST, 'marketplace_products');
      }
    }

    handleFirestoreError(error, OperationType.LIST, 'marketplace_products');
  }
}

export interface CreatePublicOrderInput {
  customerName: string;
  customerPhone: string;
  deliveryLocation?: string;
  notes?: string;
  items: OrderItem[];
  idempotencyKey?: string;
}

export interface VerifiedOrderResult {
  orderId: string;
  orderNumber: string;
  items: OrderItem[];
  subtotal: number;
}

const inFlightOrders = new Set<string>();

export async function createPublicStoreOrder(
  businessId: string,
  tenantId: string,
  input: CreatePublicOrderInput
): Promise<VerifiedOrderResult> {
  if (input.items.length === 0) {
    throw new Error('Your shopping bag is empty.');
  }
  if (input.items.length > MAX_ORDER_LINE_ITEMS) {
    throw new Error(
      `To guarantee server-side price verification on every item, please submit up to ${MAX_ORDER_LINE_ITEMS} items per order.`
    );
  }

  const cleanKey = (input.idempotencyKey || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  const lockKey = `${businessId}:${cleanKey || `${input.customerPhone.trim()}:${input.items.map((i) => `${i.productId}x${i.quantity}`).join(',')}`}`;

  if (inFlightOrders.has(lockKey)) {
    throw new Error('Your order is already being submitted. Please wait a moment.');
  }

  inFlightOrders.add(lockKey);
  try {
    // Re-fetch every product directly from Firestore so prices & availability come from trusted records
    const uniqueIds = Array.from(new Set(input.items.map((i) => i.productId)));
    const productMap = new Map<string, BusinessProduct>();

    await Promise.all(
      uniqueIds.map(async (productId) => {
        const snap = await getDoc(doc(db, 'businesses', businessId, 'products', productId));
        if (!snap.exists()) {
          throw new Error('One or more items in your bag are no longer available. Please refresh the shop.');
        }
        const prod = snap.data() as BusinessProduct;
        if (prod.businessId !== businessId || prod.tenantId !== tenantId) {
          throw new Error('Order contains a product that does not belong to this store.');
        }
        if (!prod.isAvailable) {
          throw new Error(`"${prod.name}" is currently out of stock. Please remove it from your bag.`);
        }
        productMap.set(productId, prod);
      })
    );

    const priceChangedItems: string[] = [];
    const verifiedItems: OrderItem[] = input.items.map((item) => {
      const trusted = productMap.get(item.productId)!;
      const qty = Math.max(1, Math.min(99, Math.round(item.quantity)));
      if (Math.abs(trusted.price - Number(item.price)) > 0.01) {
        priceChangedItems.push(trusted.name);
      }
      return {
        productId: trusted.productId.slice(0, 128),
        name: trusted.name.trim().slice(0, 120),
        size: (item.size || 'Standard').trim().slice(0, 40),
        price: Number(trusted.price),
        quantity: qty,
      };
    });

    if (priceChangedItems.length > 0) {
      throw new Error(
        `The price changed for: ${priceChangedItems.join(', ')}. Please review your bag with the updated store price before placing the order.`
      );
    }

    const authoritativeSubtotal = Number(
      verifiedItems.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)
    );

    const orderId =
      cleanKey.length >= 8
        ? `ord_${cleanKey}`
        : `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const orderNumber = `KL-${Math.floor(100000 + Math.random() * 900000)}`;
    const path = `businesses/${businessId}/orders/${orderId}`;

    const payload: Record<string, unknown> = {
      orderId,
      orderNumber,
      businessId,
      tenantId,
      customerName: input.customerName.trim().slice(0, 80),
      customerPhone: input.customerPhone.trim().slice(0, 20),
      items: verifiedItems,
      subtotal: authoritativeSubtotal,
      status: 'pending',
      paymentStatus: 'unpaid_whatsapp',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (cleanKey.length >= 8) {
      payload.idempotencyKey = cleanKey;
    }
    if (input.deliveryLocation && input.deliveryLocation.trim()) {
      payload.deliveryLocation = input.deliveryLocation.trim().slice(0, 160);
    }
    if (input.notes && input.notes.trim()) {
      payload.notes = input.notes.trim().slice(0, 300);
    }

    try {
      await setDoc(doc(db, 'businesses', businessId, 'orders', orderId), payload);
      return {
        orderId,
        orderNumber,
        items: verifiedItems,
        subtotal: authoritativeSubtotal,
      };
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code: unknown }).code)
          : '';
      if (code === 'permission-denied') {
        throw new Error(
          'This order could not be accepted. The store may be pending review/suspended, an item may be out of stock, a price may have changed, or this exact order was already submitted.'
        );
      }
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } finally {
    inFlightOrders.delete(lockKey);
  }
}

// Super Admin Service Functions
export async function fetchAllBusinessesForAdmin(): Promise<BusinessProfile[]> {
  const path = 'businesses';
  try {
    const q = query(collection(db, 'businesses'), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => {
      const raw = d.data() as Partial<BusinessProfile>;
      return {
        ...raw,
        businessId: raw.businessId || d.id,
        tenantId: raw.tenantId || `ten_${raw.businessId || d.id}`,
        slug: raw.slug || raw.businessId || d.id,
        status: raw.status || 'pending',
        isPublished: Boolean(raw.isPublished),
      } as BusinessProfile;
    });
    list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateBusinessApprovalStatus(params: {
  business: BusinessProfile;
  nextStatus: BusinessStatus;
  statusReason?: string;
  reviewerEmail: string;
}): Promise<void> {
  const { business, nextStatus, statusReason, reviewerEmail } = params;
  const path = `businesses/${business.businessId}`;

  const isRevoked = nextStatus === 'rejected' || nextStatus === 'suspended';
  const nextPublished = isRevoked
    ? false
    : nextStatus === 'approved'
      ? true
      : business.isPublished;
  const isPubliclyVisible = nextStatus === 'approved' && nextPublished;
  const cleanReason = (statusReason || '').trim().slice(0, 300);

  try {
    const batch = writeBatch(db);
    const businessRef = doc(db, 'businesses', business.businessId);
    const businessUpdatePayload: Record<string, unknown> = {
      status: nextStatus,
      statusReason: cleanReason,
      reviewedBy: reviewerEmail.trim().slice(0, 160),
      reviewedAt: serverTimestamp(),
      isPublished: nextPublished,
      updatedAt: serverTimestamp(),
    };
    if (isRevoked) {
      businessUpdatePayload.isFeatured = false;
    }
    batch.update(businessRef, businessUpdatePayload);

    const shopRef = doc(db, 'shops', business.slug);
    const shopSnap = await getDoc(shopRef).catch(() => null);
    if (shopSnap && shopSnap.exists()) {
      const shopUpdatePayload: Record<string, unknown> = {
        businessStatus: nextStatus,
        isPublished: nextPublished,
        isPubliclyVisible,
        updatedAt: serverTimestamp(),
      };
      if (isRevoked) {
        shopUpdatePayload.isFeatured = false;
      }
      batch.update(shopRef, shopUpdatePayload);
    }

    // Keep public search index visibility synchronized inside the same atomic approval batch
    try {
      const productsSnap = await getDocs(
        query(collection(db, 'businesses', business.businessId, 'products'), limit(100))
      );
      for (const prodDoc of productsSnap.docs) {
        const product = prodDoc.data() as BusinessProduct;
        if (!product.productId || !product.name || !(Number(product.price) > 0)) continue;
        const indexId = `${business.businessId}_${product.productId}`;
        const indexRef = doc(db, 'marketplace_products', indexId);
        const indexSnap = await getDoc(indexRef).catch(() => null);
        if (indexSnap && indexSnap.exists()) {
          // Tier 2 Super Admin update only touches ['isPubliclyVisible', 'updatedAt']
          batch.update(indexRef, {
            isPubliclyVisible,
            updatedAt: serverTimestamp(),
          });
        } else if (nextStatus === 'approved') {
          batch.set(
            indexRef,
            buildMarketplaceIndexPayload({
              business: {
                ...business,
                status: nextStatus,
                isPublished: nextPublished,
              },
              product,
              isPubliclyVisible,
              isCreate: true,
            })
          );
        }
      }
    } catch (indexErr) {
      console.warn('Could not sync marketplace_products during status update:', indexErr);
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBusinessFeaturedStatus(params: {
  business: BusinessProfile;
  isFeatured: boolean;
  featuredOrder?: number;
}): Promise<{ isFeatured: boolean; featuredOrder: number }> {
  const { business, isFeatured, featuredOrder } = params;
  const path = `businesses/${business.businessId}`;
  const businessRef = doc(db, 'businesses', business.businessId);

  try {
    const liveBizSnap = await getDoc(businessRef);
    if (!liveBizSnap.exists()) {
      throw new Error('This business record no longer exists in Firestore.');
    }
    const liveBiz = {
      ...(liveBizSnap.data() as BusinessProfile),
      businessId: business.businessId,
    };

    const validation = validateFeaturedUpdate(liveBiz, isFeatured, featuredOrder);
    if (!validation.valid) {
      throw new Error(validation.error || 'This business cannot be featured right now.');
    }

    const shopRef = doc(db, 'shops', liveBiz.slug);
    const shopSnap = await getDoc(shopRef);
    if (isFeatured && !shopSnap.exists()) {
      throw new Error(
        `Public storefront record /shops/${liveBiz.slug} does not exist yet. Ask the owner to save their storefront profile first.`
      );
    }

    const batch = writeBatch(db);
    const bizPayload: Record<string, unknown> = {
      isFeatured: Boolean(isFeatured),
      updatedAt: serverTimestamp(),
    };
    const shopPayload: Record<string, unknown> = {
      isFeatured: Boolean(isFeatured),
      updatedAt: serverTimestamp(),
    };

    if (isFeatured) {
      bizPayload.featuredOrder = validation.normalizedOrder;
      bizPayload.featuredAt = serverTimestamp();
      shopPayload.featuredOrder = validation.normalizedOrder;
      shopPayload.featuredAt = serverTimestamp();
    } else if (featuredOrder !== undefined) {
      bizPayload.featuredOrder = validation.normalizedOrder;
      shopPayload.featuredOrder = validation.normalizedOrder;
    }

    batch.update(businessRef, bizPayload);
    if (shopSnap.exists()) {
      batch.update(shopRef, shopPayload);
    }

    await batch.commit();
    return {
      isFeatured: Boolean(isFeatured),
      featuredOrder: validation.normalizedOrder,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('cannot be featured') ||
        error.message.includes('no longer exists') ||
        error.message.includes('Only approved') ||
        error.message.includes('whole number') ||
        error.message.includes('does not exist yet'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function reorderFeaturedShops(
  orderedItems: Array<{ business: BusinessProfile; featuredOrder: number }>
): Promise<void> {
  if (orderedItems.length === 0) return;

  try {
    const batch = writeBatch(db);
    for (const item of orderedItems.slice(0, 50)) {
      const cleanOrder = normalizeFeaturedOrder(item.featuredOrder, 100);
      const businessRef = doc(db, 'businesses', item.business.businessId);
      const bizSnap = await getDoc(businessRef);
      if (!bizSnap.exists()) continue;
      const liveBiz = bizSnap.data() as BusinessProfile;
      if (!liveBiz.isFeatured) continue;

      batch.update(businessRef, {
        featuredOrder: cleanOrder,
        updatedAt: serverTimestamp(),
      });

      const shopRef = doc(db, 'shops', liveBiz.slug || item.business.slug);
      const shopSnap = await getDoc(shopRef);
      if (shopSnap.exists()) {
        batch.update(shopRef, {
          featuredOrder: cleanOrder,
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'businesses');
  }
}

export async function fetchPlatformCategories(includeInactive = false): Promise<PlatformCategory[]> {
  const path = 'categories';
  try {
    const q = includeInactive
      ? query(collection(db, 'categories'), limit(100))
      : query(collection(db, 'categories'), where('isActive', '==', true), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => d.data() as PlatformCategory);
    list.sort((a, b) => a.sortOrder - b.sortOrder);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePlatformCategory(input: {
  name: string;
  slug?: string;
  description?: string;
  scope: 'business' | 'product';
  isActive: boolean;
  sortOrder: number;
  subcategories?: CategorySubcategory[];
  existingId?: string;
}): Promise<void> {
  const categoryId = input.existingId || slugifyCategorySegment(input.slug || input.name);
  if (categoryId.length < 3) {
    throw new Error('Category name must produce a valid slug of at least 3 characters.');
  }
  const cleanSlug = slugifyCategorySegment(input.slug || categoryId);
  const cleanDescription = (input.description ?? '').trim().slice(0, 300);
  const cleanSubcategories = Array.isArray(input.subcategories)
    ? input.subcategories
        .slice(0, 30)
        .map((sub, idx) => ({
          id: slugifyCategorySegment(sub.id || sub.name),
          name: sub.name.trim().slice(0, 60),
          ...(sub.description?.trim() ? { description: sub.description.trim().slice(0, 200) } : {}),
          isActive: Boolean(sub.isActive),
          sortOrder: Math.max(0, Math.min(1000, Math.round(sub.sortOrder ?? (idx + 1) * 10))),
        }))
        .filter((sub) => sub.id.length >= 2 && sub.name.length >= 2)
    : undefined;

  const path = `categories/${categoryId}`;
  const ref = doc(db, 'categories', categoryId);

  try {
    const basePayload: Record<string, unknown> = {
      name: input.name.trim().slice(0, 60),
      slug: cleanSlug,
      description: cleanDescription,
      scope: input.scope,
      isActive: Boolean(input.isActive),
      sortOrder: Math.max(0, Math.min(1000, Math.round(input.sortOrder))),
      updatedAt: serverTimestamp(),
    };
    if (cleanSubcategories !== undefined) {
      basePayload.subcategories = cleanSubcategories;
    }

    if (input.existingId) {
      await updateDoc(ref, basePayload);
    } else {
      await setDoc(ref, {
        ...basePayload,
        categoryId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, input.existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function seedDefaultProductCategories(): Promise<number> {
  const existing = await fetchPlatformCategories(true);
  const existingIds = new Set(existing.map((c) => c.categoryId));
  const defaults = mergeCategoriesWithDefaults([]);
  let created = 0;
  for (const def of defaults) {
    if (existingIds.has(def.categoryId)) continue;
    await savePlatformCategory({
      name: def.name,
      slug: def.slug,
      description: def.description,
      scope: 'product',
      isActive: true,
      sortOrder: def.sortOrder,
      subcategories: def.subcategories,
    });
    created += 1;
  }
  return created;
}

export async function deletePlatformCategory(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchPlatformSettings(): Promise<PlatformSettings | null> {
  const path = 'platform_settings/global';
  try {
    const snap = await getDoc(doc(db, 'platform_settings', 'global'));
    return snap.exists() ? (snap.data() as PlatformSettings) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePlatformSettings(params: {
  allowRegistration: boolean;
  supportWhatsApp?: string;
  updatedBy: string;
}): Promise<void> {
  const path = 'platform_settings/global';
  const ref = doc(db, 'platform_settings', 'global');
  try {
    const snap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      onboardingMode: 'pending_review',
      allowRegistration: Boolean(params.allowRegistration),
      supportWhatsApp: (params.supportWhatsApp || '').trim().slice(0, 20),
      updatedBy: params.updatedBy.trim().slice(0, 160),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        settingKey: 'global',
        ...payload,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Persistent Tenant-Isolated Image Upload Helpers (Firebase Cloud Storage — NO temporary disk fallback)
async function prepareImageBlob(file: File): Promise<{ blob: Blob; contentType: string; ext: 'jpg' | 'png' | 'webp' }> {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    throw new Error('Please choose a JPEG, PNG, or WebP image file.');
  }

  if (file.size === 0) {
    throw new Error('The selected image file is empty.');
  }

  if (file.size <= 1.2 * 1024 * 1024) {
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    return { blob: file, contentType: file.type, ext };
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Image file was empty.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable for image optimization.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size === 0) {
              reject(new Error('Could not compress the selected image.'));
              return;
            }
            if (blob.size > MAX_IMAGE_UPLOAD_BYTES) {
              reject(new Error('Image is still larger than 2MB after compression. Please pick a smaller image.'));
              return;
            }
            resolve({ blob, contentType: 'image/jpeg', ext: 'jpg' });
          },
          'image/jpeg',
          0.85
        );
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export interface UploadBusinessImageResult {
  imageUrl: string;
  storagePath: string;
}

export async function uploadBusinessImageFile(params: {
  file: File;
  businessId: string;
  folder: 'logo' | 'banner' | 'products';
  productId?: string;
}): Promise<UploadBusinessImageResult> {
  const { file, businessId, folder, productId } = params;
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in to upload images.');
  }
  if (!currentUser.emailVerified) {
    throw new Error('Please verify your email address before uploading images.');
  }
  if (!businessId || !/^[a-zA-Z0-9_-]+$/.test(businessId)) {
    throw new Error('Save your business profile first so images can be isolated to your store.');
  }

  const { blob, contentType, ext } = await prepareImageBlob(file);
  if (blob.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error('Image must be 2MB or smaller.');
  }

  const safeRand = Math.random().toString(36).slice(2, 10);
  const fileName = `${Date.now()}-${safeRand}.${ext}`;
  const cleanProductId = (productId || 'item').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'item';
  const storagePath =
    folder === 'logo'
      ? `businesses/${businessId}/logo/${fileName}`
      : folder === 'banner'
        ? `businesses/${businessId}/banner/${fileName}`
        : `businesses/${businessId}/products/${cleanProductId}/${fileName}`;

  try {
    const objectRef = storageRef(storage, storagePath);
    await uploadBytes(objectRef, blob, {
      contentType,
      customMetadata: {
        businessId,
        uploadedBy: currentUser.uid,
      },
    });
    const imageUrl = await getDownloadURL(objectRef);
    return { imageUrl, storagePath };
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    if (
      code === 'storage/bucket-not-found' ||
      code === 'storage/project-not-found' ||
      code === 'storage/unknown'
    ) {
      throw new Error(
        'Persistent image uploads require Firebase Cloud Storage to be enabled on this Firebase project (bucket not yet provisioned) and storage.rules deployed. You can paste a hosted https:// image URL in the meantime.'
      );
    }
    if (code === 'storage/unauthorized') {
      throw new Error(
        'Permission denied by Firebase Storage security rules. Ensure storage.rules is deployed and you are the owner of this business.'
      );
    }
    if (code === 'storage/retry-limit-exceeded') {
      throw new Error(
        'Could not reach Firebase Cloud Storage (bucket may not be provisioned or network blocked). Temporary server fallback is disabled to prevent data loss.'
      );
    }
    throw new Error(
      error instanceof Error
        ? `Firebase Storage upload failed: ${error.message}`
        : 'Firebase Storage upload failed. Temporary server fallback is disabled.'
    );
  }
}

export async function deleteBusinessStorageAsset(
  storagePath: string | undefined,
  businessId: string
): Promise<void> {
  if (!storagePath || !isValidBusinessStoragePath(storagePath, businessId)) {
    return;
  }
  const objectRef = storageRef(storage, storagePath);
  await deleteObject(objectRef);
}
