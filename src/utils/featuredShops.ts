import type { BusinessProfile, BusinessStatus, ShopProfile } from '../types/store';

export const MAX_FEATURED_SHOPS_HOME = 6;
export const MAX_FEATURED_ORDER = 1000;

export interface FeaturedEligibilityCandidate {
  status?: BusinessStatus;
  businessStatus?: BusinessStatus;
  isPublished?: boolean;
  isPubliclyVisible?: boolean;
  isFeatured?: boolean;
}

export function isBusinessEligibleToBeFeatured(
  business: Pick<BusinessProfile, 'status' | 'isPublished'>
): boolean {
  return business.status === 'approved' && Boolean(business.isPublished);
}

export function isShopPubliclyFeatured(shop: FeaturedEligibilityCandidate): boolean {
  const effectiveStatus = shop.businessStatus ?? shop.status;
  return (
    effectiveStatus === 'approved' &&
    shop.isPublished === true &&
    shop.isPubliclyVisible === true &&
    shop.isFeatured === true
  );
}

export function normalizeFeaturedOrder(raw: number | undefined, fallback = 100): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(0, Math.min(MAX_FEATURED_ORDER, Math.round(raw)));
}

export function validateFeaturedUpdate(
  business: Pick<BusinessProfile, 'businessId' | 'slug' | 'status' | 'isPublished'>,
  nextFeatured: boolean,
  nextOrder?: number
): { valid: boolean; error?: string; normalizedOrder: number } {
  const normalizedOrder = normalizeFeaturedOrder(nextOrder, 100);

  if (!business.businessId || !business.slug) {
    return {
      valid: false,
      error: 'A valid business record with a storefront slug is required.',
      normalizedOrder,
    };
  }

  if (nextOrder !== undefined) {
    if (!Number.isInteger(nextOrder) || nextOrder < 0 || nextOrder > MAX_FEATURED_ORDER) {
      return {
        valid: false,
        error: `Featured display order must be a whole number between 0 and ${MAX_FEATURED_ORDER}.`,
        normalizedOrder,
      };
    }
  }

  if (nextFeatured && !isBusinessEligibleToBeFeatured(business)) {
    return {
      valid: false,
      error:
        'Only approved and publicly published businesses can be featured. Pending, rejected, suspended, or unpublished shops are not eligible.',
      normalizedOrder,
    };
  }

  return { valid: true, normalizedOrder };
}

function getMillis(value?: { toMillis?: () => number } | null): number {
  return typeof value?.toMillis === 'function' ? value.toMillis() : 0;
}

export function compareFeaturedShops(
  a: Pick<BusinessProfile | ShopProfile, 'featuredOrder' | 'featuredAt' | 'updatedAt' | 'name'>,
  b: Pick<BusinessProfile | ShopProfile, 'featuredOrder' | 'featuredAt' | 'updatedAt' | 'name'>
): number {
  const orderA =
    typeof a.featuredOrder === 'number' && Number.isFinite(a.featuredOrder)
      ? a.featuredOrder
      : MAX_FEATURED_ORDER + 1;
  const orderB =
    typeof b.featuredOrder === 'number' && Number.isFinite(b.featuredOrder)
      ? b.featuredOrder
      : MAX_FEATURED_ORDER + 1;
  if (orderA !== orderB) return orderA - orderB;

  const featuredDiff = getMillis(b.featuredAt) - getMillis(a.featuredAt);
  if (featuredDiff !== 0) return featuredDiff;

  const updatedDiff = getMillis(b.updatedAt) - getMillis(a.updatedAt);
  if (updatedDiff !== 0) return updatedDiff;

  return a.name.localeCompare(b.name);
}

export function filterAndSortFeaturedShops(
  shops: ShopProfile[],
  maxItems?: number
): ShopProfile[] {
  const eligible = shops.filter(isShopPubliclyFeatured).sort(compareFeaturedShops);
  return typeof maxItems === 'number' && maxItems > 0 ? eligible.slice(0, maxItems) : eligible;
}

export function partitionDirectoryShops(shops: ShopProfile[]): {
  featured: ShopProfile[];
  standard: ShopProfile[];
} {
  const featured: ShopProfile[] = [];
  const standard: ShopProfile[] = [];

  for (const shop of shops) {
    if (!shop.isPubliclyVisible || shop.businessStatus !== 'approved' || !shop.isPublished) {
      continue;
    }
    if (shop.isFeatured === true) {
      featured.push(shop);
    } else {
      standard.push(shop);
    }
  }

  featured.sort(compareFeaturedShops);
  return { featured, standard };
}
