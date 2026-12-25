import type { MarketplaceProduct } from '../services/platformService';
import type { ShopProfile } from '../types/store';
import {
  resolveProductCategoryIds,
  type StructuredCategory,
} from './categoryTaxonomy';

export type MarketplaceSortOption = 'newest' | 'price-asc' | 'price-desc' | 'name-asc';
export type AvailabilityFilter = 'all' | 'in_stock' | 'out_of_stock';

export interface MarketplaceSearchFilters {
  query: string;
  category: string;
  categoryId?: string;
  subcategoryId?: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  shopSlug: string;
  availability: AvailabilityFilter;
  sortBy: MarketplaceSortOption;
}

export interface MarketplaceSearchSuggestion {
  value: string;
  label: string;
  type: 'product' | 'category' | 'shop';
  meta?: string;
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'your',
  'our',
  'are',
  'was',
  'were',
  'has',
  'have',
  'had',
  'but',
  'not',
  'all',
  'can',
  'you',
  'will',
  'more',
  'very',
  'per',
  'into',
  'out',
  'about',
  'made',
  'best',
  'good',
  'new',
  'use',
]);

export const MAX_SEARCH_KEYWORDS = 40;

export function tokenizeSearchText(input: string): string[] {
  if (!input) return [];
  const rawTokens = input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  return Array.from(new Set(rawTokens));
}

export function buildProductSearchKeywords(input: {
  name: string;
  description?: string;
  category: string;
  subcategoryName?: string;
  shopName: string;
  shopLocation?: string;
  shopCategory?: string;
}): string[] {
  const primarySources = [
    input.name,
    input.category,
    input.subcategoryName || '',
    input.shopName,
    input.shopCategory || '',
    input.shopLocation || '',
  ];

  const keywords: string[] = [];
  const seen = new Set<string>();

  const pushToken = (raw: string): boolean => {
    const clean = raw.slice(0, 40);
    if (!clean || seen.has(clean)) return false;
    if (keywords.length >= MAX_SEARCH_KEYWORDS) return false;
    seen.add(clean);
    keywords.push(clean);
    return true;
  };

  // 1. Full tokens from high-signal fields first
  for (const source of primarySources) {
    for (const token of tokenizeSearchText(source)) {
      pushToken(token);
      if (keywords.length >= MAX_SEARCH_KEYWORDS) return keywords;
    }
  }

  // 2. Prefix tokens (length 2..10) for product name words to support partial name search
  for (const word of tokenizeSearchText(input.name)) {
    const maxLen = Math.min(word.length - 1, 10);
    for (let len = 2; len <= maxLen; len += 1) {
      pushToken(word.slice(0, len));
      if (keywords.length >= MAX_SEARCH_KEYWORDS) return keywords;
    }
  }

  // 3. Full tokens from product description using remaining budget
  for (const token of tokenizeSearchText(input.description || '')) {
    pushToken(token);
    if (keywords.length >= MAX_SEARCH_KEYWORDS) return keywords;
  }

  // Ensure at least one keyword token exists for Firestore array validation
  if (keywords.length === 0) {
    const fallback = input.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40);
    keywords.push(fallback.length >= 1 ? fallback : 'item');
  }

  return keywords;
}

export function pickPrimarySearchToken(rawQuery: string): string | null {
  const tokens = tokenizeSearchText(rawQuery);
  if (tokens.length === 0) return null;
  // Pick the longest meaningful token so Firestore array-contains narrows results most selectively
  return [...tokens].sort((a, b) => b.length - a.length)[0] ?? null;
}

export function parsePriceInput(raw: string): number | null {
  const cleaned = raw.replace(/[,₦\s]/g, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

export function validatePriceRange(
  minPrice: number | null | undefined,
  maxPrice: number | null | undefined
): string | null {
  if (minPrice != null && maxPrice != null && minPrice > maxPrice) {
    return 'Minimum price cannot be higher than maximum price.';
  }
  return null;
}

function getMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'object' && 'seconds' in value) {
    const sec = Number((value as { seconds?: unknown }).seconds);
    return Number.isFinite(sec) ? sec * 1000 : 0;
  }
  return 0;
}

export type PublicFilterableProduct = MarketplaceProduct & {
  isPubliclyVisible?: boolean;
};

export function matchesProductSearch(product: PublicFilterableProduct, rawQuery: string): boolean {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return true;

  const haystack = [
    product.name,
    product.description || '',
    product.category,
    product.subcategoryName || '',
    product.shopName,
    product.shopLocation,
    product.shopCategory,
  ]
    .join(' ')
    .toLowerCase();

  if (haystack.includes(trimmed)) return true;

  const tokens = tokenizeSearchText(trimmed);
  if (tokens.length === 0) return true;
  return tokens.every((token) => haystack.includes(token));
}

export function filterAndSortMarketplaceProducts<T extends PublicFilterableProduct>(
  items: T[],
  filters: MarketplaceSearchFilters,
  approvedShopSlugs?: Set<string>,
  categories?: StructuredCategory[]
): T[] {
  const minP = filters.minPrice ?? null;
  const maxP = filters.maxPrice ?? null;

  if (minP != null && maxP != null && minP > maxP) {
    return [];
  }

  const targetCategoryId =
    filters.categoryId && filters.categoryId !== 'All' ? filters.categoryId : '';
  const targetSubcategoryId =
    filters.subcategoryId && filters.subcategoryId !== 'All' ? filters.subcategoryId : '';

  const filtered = items.filter((item) => {
    // Public visibility gate: never expose unpublished, pending, rejected, or suspended shop items
    if (item.isPubliclyVisible === false) {
      return false;
    }
    if (approvedShopSlugs && !approvedShopSlugs.has(item.shopSlug)) {
      return false;
    }

    if (targetCategoryId) {
      const resolved = resolveProductCategoryIds(item, categories);
      if (resolved.categoryId !== targetCategoryId) {
        return false;
      }
      if (targetSubcategoryId && resolved.subcategoryId !== targetSubcategoryId) {
        return false;
      }
    } else if (targetSubcategoryId) {
      const resolved = resolveProductCategoryIds(item, categories);
      if (resolved.subcategoryId !== targetSubcategoryId) {
        return false;
      }
    } else if (filters.category && filters.category !== 'All' && item.category !== filters.category) {
      return false;
    }

    if (filters.shopSlug && filters.shopSlug !== 'All' && item.shopSlug !== filters.shopSlug) {
      return false;
    }

    if (filters.availability === 'in_stock' && !item.isAvailable) {
      return false;
    }
    if (filters.availability === 'out_of_stock' && item.isAvailable) {
      return false;
    }

    if (minP != null && item.price < minP) {
      return false;
    }
    if (maxP != null && item.price > maxP) {
      return false;
    }

    return matchesProductSearch(item, filters.query);
  });

  return [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case 'price-asc':
        return a.price - b.price || a.name.localeCompare(b.name);
      case 'price-desc':
        return b.price - a.price || a.name.localeCompare(b.name);
      case 'name-asc':
        return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
      case 'newest':
      default: {
        const diff = getMillis(b.createdAt) - getMillis(a.createdAt);
        return diff !== 0 ? diff : a.name.localeCompare(b.name);
      }
    }
  });
}

export function buildSearchSuggestions(params: {
  products: PublicFilterableProduct[];
  shops: ShopProfile[];
  categories: string[];
  query: string;
  maxResults?: number;
}): MarketplaceSearchSuggestion[] {
  const { products, shops, categories, query, maxResults = 7 } = params;
  const q = query.trim().toLowerCase();
  const suggestions: MarketplaceSearchSuggestion[] = [];
  const seen = new Set<string>();

  const pushUnique = (item: MarketplaceSearchSuggestion) => {
    const key = `${item.type}:${item.value.toLowerCase()}`;
    if (seen.has(key) || suggestions.length >= maxResults) return;
    seen.add(key);
    suggestions.push(item);
  };

  const approvedShops = shops.filter((s) => s.isPubliclyVisible);
  const publicProducts = products.filter((p) => p.isPubliclyVisible !== false);

  // Matching product names first
  for (const prod of publicProducts) {
    if (
      !q ||
      prod.name.toLowerCase().includes(q) ||
      prod.category.toLowerCase().includes(q) ||
      (prod.description || '').toLowerCase().includes(q)
    ) {
      pushUnique({
        type: 'product',
        value: prod.name,
        label: prod.name,
        meta: prod.shopName,
      });
    }
    if (suggestions.length >= maxResults) break;
  }

  // Matching categories
  for (const cat of categories) {
    if (!cat || cat === 'All') continue;
    if (!q || cat.toLowerCase().includes(q)) {
      pushUnique({
        type: 'category',
        value: cat,
        label: cat,
        meta: 'Category',
      });
    }
    if (suggestions.length >= maxResults) break;
  }

  // Matching approved shops
  for (const shop of approvedShops) {
    if (
      !q ||
      shop.name.toLowerCase().includes(q) ||
      shop.location.toLowerCase().includes(q) ||
      shop.category.toLowerCase().includes(q)
    ) {
      pushUnique({
        type: 'shop',
        value: shop.name,
        label: shop.name,
        meta: shop.location,
      });
    }
    if (suggestions.length >= maxResults) break;
  }

  return suggestions;
}

export function countActiveSearchFilters(filters: MarketplaceSearchFilters): number {
  let count = 0;
  if (filters.categoryId && filters.categoryId !== 'All') {
    count += 1;
  } else if (filters.category && filters.category !== 'All') {
    count += 1;
  }
  if (filters.subcategoryId && filters.subcategoryId !== 'All') count += 1;
  if (filters.shopSlug && filters.shopSlug !== 'All') count += 1;
  if (filters.availability && filters.availability !== 'all') count += 1;
  if (filters.minPrice != null) count += 1;
  if (filters.maxPrice != null) count += 1;
  return count;
}
