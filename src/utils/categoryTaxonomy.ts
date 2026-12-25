import { DEFAULT_PRODUCT_CATEGORIES } from '../data/categories';
import type { CategorySubcategory, PlatformCategory } from '../types/store';

export interface StructuredCategory extends PlatformCategory {
  categoryId: string;
  slug: string;
  name: string;
  description: string;
  scope: 'business' | 'product';
  isActive: boolean;
  sortOrder: number;
  subcategories: CategorySubcategory[];
  isFromFirestore: boolean;
  featuredOnHome: boolean;
}

export interface CategorySelectionInput {
  categoryId?: string;
  subcategoryId?: string;
}

export interface CategoryValidationResult {
  valid: boolean;
  error?: string;
  category?: StructuredCategory;
  subcategory?: CategorySubcategory;
  canonicalCategoryName?: string;
}

export interface LegacyCategoryMappingResult {
  originalCategory: string;
  categoryId: string | null;
  subcategoryId: string | null;
  categoryName: string | null;
  subcategoryName: string | null;
  matched: boolean;
  needsReview: boolean;
}

export interface CategoryCountSummary {
  totalPublicProducts: number;
  byCategory: Record<string, number>;
  bySubcategory: Record<string, Record<string, number>>;
  unmappedCount: number;
}

export function slugifyCategorySegment(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function getDefaultStructuredCategories(): StructuredCategory[] {
  return DEFAULT_PRODUCT_CATEGORIES.map((def) => ({
    categoryId: def.categoryId,
    slug: def.slug,
    name: def.name,
    description: def.description,
    scope: def.scope,
    isActive: def.isActive,
    sortOrder: def.sortOrder,
    subcategories: def.subcategories.map((sub) => ({ ...sub })),
    isFromFirestore: false,
    featuredOnHome: def.featuredOnHome,
  }));
}

/**
 * Merges Firestore-managed categories on top of the built-in 12 product categories.
 * If Super Admin modifies a default category (description, subcategories, active status),
 * the Firestore record takes precedence. Additional Super Admin product categories are appended.
 */
export function mergeCategoriesWithDefaults(
  firestoreCategories: PlatformCategory[] = []
): StructuredCategory[] {
  const map = new Map<string, StructuredCategory>();
  const defaultIds = new Set<string>();

  for (const def of DEFAULT_PRODUCT_CATEGORIES) {
    defaultIds.add(def.categoryId);
    map.set(def.categoryId, {
      categoryId: def.categoryId,
      slug: def.slug,
      name: def.name,
      description: def.description,
      scope: def.scope,
      isActive: def.isActive,
      sortOrder: def.sortOrder,
      subcategories: def.subcategories.map((s) => ({ ...s })),
      isFromFirestore: false,
      featuredOnHome: def.featuredOnHome,
    });
  }

  for (const rec of firestoreCategories) {
    if (rec.scope !== 'product') continue;
    const id = rec.categoryId;
    const existing = map.get(id);
    const normalizedSubs = Array.isArray(rec.subcategories)
      ? rec.subcategories
          .filter(
            (s): s is CategorySubcategory =>
              Boolean(s && typeof s.id === 'string' && typeof s.name === 'string')
          )
          .map((s, idx) => ({
            id: slugifyCategorySegment(s.id || s.name),
            name: s.name.trim(),
            description: s.description ? s.description.trim() : undefined,
            isActive: Boolean(s.isActive),
            sortOrder: typeof s.sortOrder === 'number' ? s.sortOrder : (idx + 1) * 10,
          }))
          .filter((s) => s.id.length >= 2 && s.name.length >= 2)
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      : existing?.subcategories ?? [];

    map.set(id, {
      categoryId: id,
      slug: rec.slug ? slugifyCategorySegment(rec.slug) : existing?.slug || id,
      name: rec.name.trim(),
      description:
        rec.description !== undefined
          ? rec.description.trim()
          : existing?.description || `Browse approved ${rec.name.trim()} products on Kasuwanci Link.`,
      scope: 'product',
      isActive: Boolean(rec.isActive),
      sortOrder: typeof rec.sortOrder === 'number' ? rec.sortOrder : existing?.sortOrder ?? 200,
      subcategories: normalizedSubs,
      isFromFirestore: true,
      featuredOnHome: defaultIds.has(id) ? existing?.featuredOnHome ?? false : false,
      createdAt: rec.createdAt,
      updatedAt: rec.updatedAt,
    });
  }

  return Array.from(map.values()).sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
  );
}

export function getActiveProductCategories(
  categories: StructuredCategory[] = getDefaultStructuredCategories()
): StructuredCategory[] {
  return categories.filter((c) => c.scope === 'product' && c.isActive);
}

export function getActiveSubcategories(category: StructuredCategory | undefined): CategorySubcategory[] {
  if (!category) return [];
  return [...category.subcategories]
    .filter((s) => s.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

export function findCategoryBySlugOrId(
  slugOrId: string,
  categories: StructuredCategory[] = getDefaultStructuredCategories()
): StructuredCategory | undefined {
  const clean = slugifyCategorySegment(slugOrId);
  if (!clean) return undefined;
  return categories.find((c) => c.categoryId === clean || c.slug === clean);
}

export function isValidCategoryId(
  categoryId: string | undefined,
  categories: StructuredCategory[] = getDefaultStructuredCategories(),
  requireActive = true
): boolean {
  if (!categoryId) return false;
  const match = categories.find((c) => c.categoryId === categoryId);
  if (!match) return false;
  return requireActive ? match.isActive : true;
}

export function isValidSubcategoryId(
  categoryId: string | undefined,
  subcategoryId: string | undefined,
  categories: StructuredCategory[] = getDefaultStructuredCategories(),
  requireActive = true
): boolean {
  if (!categoryId || !subcategoryId) return false;
  const cat = categories.find((c) => c.categoryId === categoryId);
  if (!cat) return false;
  if (requireActive && !cat.isActive) return false;
  const sub = cat.subcategories.find((s) => s.id === subcategoryId);
  if (!sub) return false;
  return requireActive ? sub.isActive : true;
}

export function validateProductCategorySelection(
  input: CategorySelectionInput,
  categories: StructuredCategory[] = getDefaultStructuredCategories()
): CategoryValidationResult {
  const catId = (input.categoryId || '').trim();
  const subId = (input.subcategoryId || '').trim();

  if (!catId) {
    return { valid: false, error: 'Please select a main product category.' };
  }

  const category = categories.find((c) => c.categoryId === catId && c.scope === 'product');
  if (!category) {
    return {
      valid: false,
      error: 'Selected category is not part of the approved marketplace taxonomy.',
    };
  }
  if (!category.isActive) {
    return {
      valid: false,
      error: `"${category.name}" is currently inactive. Please select an active category.`,
    };
  }

  if (subId) {
    const subcategory = category.subcategories.find((s) => s.id === subId);
    if (!subcategory) {
      return {
        valid: false,
        error: `Selected subcategory does not belong to "${category.name}".`,
      };
    }
    if (!subcategory.isActive) {
      return {
        valid: false,
        error: `"${subcategory.name}" is currently inactive. Please pick another subcategory.`,
      };
    }
    return {
      valid: true,
      category,
      subcategory,
      canonicalCategoryName: category.name,
    };
  }

  return {
    valid: true,
    category,
    canonicalCategoryName: category.name,
  };
}

/**
 * Exact, conservative mapping for known legacy plain-text category labels.
 * Unknown strings are NEVER silently misclassified: matched=false, needsReview=true.
 */
const LEGACY_CATEGORY_RULES: Array<{
  patterns: string[];
  categoryId: string;
  subcategoryId?: string;
}> = [
  { patterns: ['kaftans & agbada', 'kaftan & agbada', 'agbada & kaftan'], categoryId: 'fashion-clothing', subcategoryId: 'traditional-wear' },
  { patterns: ['agbada'], categoryId: 'fashion-clothing', subcategoryId: 'agbada' },
  { patterns: ['kaftan', 'kaftans'], categoryId: 'fashion-clothing', subcategoryId: 'kaftans' },
  { patterns: ["women's wear", 'womens wear', "women's clothing", 'womens clothing', 'women fashion', 'womenswear'], categoryId: 'fashion-clothing', subcategoryId: 'womens-clothing' },
  { patterns: ["men's wear", 'mens wear', "men's clothing", 'mens clothing', 'menswear', 'men fashion'], categoryId: 'fashion-clothing', subcategoryId: 'mens-clothing' },
  { patterns: ["children's clothing", 'kids wear', 'kids clothing', 'children wear'], categoryId: 'fashion-clothing', subcategoryId: 'childrens-clothing' },
  { patterns: ['traditional wear', 'native wear', 'traditional attire', 'ankara', 'adire'], categoryId: 'fashion-clothing', subcategoryId: 'traditional-wear' },
  { patterns: ['caps & accessories', 'fashion accessories', 'caps', 'scarves', 'jewelry', 'jewellery', 'accessories'], categoryId: 'fashion-clothing', subcategoryId: 'fashion-accessories' },
  { patterns: ['fashion', 'clothing', 'apparel', 'fashion & apparel', 'fashion & tailoring', 'fashion & clothing'], categoryId: 'fashion-clothing' },

  { patterns: ['footwear & bags', 'shoes & bags', 'bags & footwear', 'leather goods', 'footwear'], categoryId: 'shoes-bags' },
  { patterns: ['handbags', 'totes', 'bags', 'leather bag', 'leather bags'], categoryId: 'shoes-bags', subcategoryId: 'handbags-totes' },
  { patterns: ['sandals', 'slippers', 'palm slippers'], categoryId: 'shoes-bags', subcategoryId: 'sandals-slippers' },
  { patterns: ['shoes', "men's shoes", "women's shoes", 'sneakers'], categoryId: 'shoes-bags' },

  { patterns: ['electronics', 'electronics & gadgets', 'gadgets', 'appliances'], categoryId: 'electronics' },
  { patterns: ['laptops', 'laptop', 'computers'], categoryId: 'electronics', subcategoryId: 'laptops' },
  { patterns: ['tv', 'tvs', 'televisions', 'television'], categoryId: 'electronics', subcategoryId: 'televisions' },
  { patterns: ['audio', 'headphones', 'speakers', 'audio devices'], categoryId: 'electronics', subcategoryId: 'audio-devices' },
  { patterns: ['computer accessories', 'keyboards', 'monitors'], categoryId: 'electronics', subcategoryId: 'computer-accessories' },

  { patterns: ['phones & accessories', 'mobile phones', 'phones', 'phone accessories', 'smartphones'], categoryId: 'phones-accessories' },
  { patterns: ['chargers', 'cables', 'chargers & cables'], categoryId: 'phones-accessories', subcategoryId: 'chargers-cables' },
  { patterns: ['power banks', 'powerbank'], categoryId: 'phones-accessories', subcategoryId: 'power-banks' },
  { patterns: ['earbuds', 'headsets', 'airpods'], categoryId: 'phones-accessories', subcategoryId: 'earbuds-headsets' },

  { patterns: ['food & groceries', 'food & snacks', 'food', 'groceries', 'provisions', 'supermarket'], categoryId: 'food-groceries' },
  { patterns: ['fresh food', 'produce', 'vegetables', 'fruits'], categoryId: 'food-groceries', subcategoryId: 'fresh-food' },
  { patterns: ['grains', 'rice', 'millet', 'beans'], categoryId: 'food-groceries', subcategoryId: 'grains' },
  { patterns: ['drinks', 'beverages', 'juices'], categoryId: 'food-groceries', subcategoryId: 'drinks' },
  { patterns: ['snacks', 'packaged food', 'baked goods'], categoryId: 'food-groceries', subcategoryId: 'packaged-food' },
  { patterns: ['local food', 'local food products', 'spices', 'honey'], categoryId: 'food-groceries', subcategoryId: 'local-food-products' },

  { patterns: ['beauty & personal care', 'beauty & cosmetics', 'beauty', 'personal care'], categoryId: 'beauty-personal-care' },
  { patterns: ['skincare', 'skin care', 'shea butter', 'lotions'], categoryId: 'beauty-personal-care', subcategoryId: 'skincare' },
  { patterns: ['haircare', 'hair care', 'hair products'], categoryId: 'beauty-personal-care', subcategoryId: 'haircare' },
  { patterns: ['cosmetics', 'makeup'], categoryId: 'beauty-personal-care', subcategoryId: 'cosmetics' },
  { patterns: ['perfumes', 'perfume', 'fragrance', 'fragrances'], categoryId: 'beauty-personal-care', subcategoryId: 'perfumes' },

  { patterns: ['home & living', 'home', 'homeware', 'interior', 'living'], categoryId: 'home-living' },
  { patterns: ['furniture'], categoryId: 'home-living', subcategoryId: 'furniture' },
  { patterns: ['kitchenware', 'kitchen'], categoryId: 'home-living', subcategoryId: 'kitchenware' },
  { patterns: ['home decoration', 'decor', 'home decor'], categoryId: 'home-living', subcategoryId: 'home-decoration' },
  { patterns: ['bedding', 'bedsheets', 'linens'], categoryId: 'home-living', subcategoryId: 'bedding' },
  { patterns: ['household appliances', 'home appliances'], categoryId: 'home-living', subcategoryId: 'household-appliances' },

  { patterns: ['sports & fitness', 'sports', 'fitness', 'gym'], categoryId: 'sports-fitness' },
  { patterns: ['health & wellness', 'health', 'wellness', 'supplements'], categoryId: 'health-wellness' },
  { patterns: ['books & stationery', 'books', 'stationery', 'office supplies'], categoryId: 'books-stationery' },
  { patterns: ['automotive', 'auto parts', 'car accessories'], categoryId: 'automotive' },
  { patterns: ['other products', 'other', 'general', 'misc'], categoryId: 'other-products' },
];

export function resolveLegacyCategoryMapping(
  rawCategory: string | undefined | null,
  categories: StructuredCategory[] = getDefaultStructuredCategories()
): LegacyCategoryMappingResult {
  const original = (rawCategory || '').trim();
  const normalized = original.toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) {
    return {
      originalCategory: original,
      categoryId: null,
      subcategoryId: null,
      categoryName: null,
      subcategoryName: null,
      matched: false,
      needsReview: true,
    };
  }

  // First check direct match against current categories & subcategories
  for (const cat of categories) {
    if (
      cat.categoryId === normalized ||
      cat.slug === normalized ||
      cat.name.toLowerCase() === normalized
    ) {
      return {
        originalCategory: original,
        categoryId: cat.categoryId,
        subcategoryId: null,
        categoryName: cat.name,
        subcategoryName: null,
        matched: true,
        needsReview: false,
      };
    }
    for (const sub of cat.subcategories) {
      if (sub.id === normalized || sub.name.toLowerCase() === normalized) {
        return {
          originalCategory: original,
          categoryId: cat.categoryId,
          subcategoryId: sub.id,
          categoryName: cat.name,
          subcategoryName: sub.name,
          matched: true,
          needsReview: false,
        };
      }
    }
  }

  // Then check explicit conservative legacy label mappings
  for (const rule of LEGACY_CATEGORY_RULES) {
    if (rule.patterns.includes(normalized)) {
      const cat = categories.find((c) => c.categoryId === rule.categoryId);
      if (!cat) continue;
      const sub = rule.subcategoryId
        ? cat.subcategories.find((s) => s.id === rule.subcategoryId)
        : undefined;
      return {
        originalCategory: original,
        categoryId: cat.categoryId,
        subcategoryId: sub ? sub.id : null,
        categoryName: cat.name,
        subcategoryName: sub ? sub.name : null,
        matched: true,
        needsReview: false,
      };
    }
  }

  return {
    originalCategory: original,
    categoryId: null,
    subcategoryId: null,
    categoryName: null,
    subcategoryName: null,
    matched: false,
    needsReview: true,
  };
}

export function resolveProductCategoryIds(
  product: { category: string; categoryId?: string; subcategoryId?: string },
  categories: StructuredCategory[] = getDefaultStructuredCategories()
): { categoryId: string | null; subcategoryId: string | null; isLegacyMapped: boolean } {
  if (product.categoryId && isValidCategoryId(product.categoryId, categories, false)) {
    const validSub =
      product.subcategoryId &&
      isValidSubcategoryId(product.categoryId, product.subcategoryId, categories, false)
        ? product.subcategoryId
        : null;
    return {
      categoryId: product.categoryId,
      subcategoryId: validSub,
      isLegacyMapped: false,
    };
  }

  const mapped = resolveLegacyCategoryMapping(product.category, categories);
  return {
    categoryId: mapped.categoryId,
    subcategoryId: mapped.subcategoryId,
    isLegacyMapped: true,
  };
}

export function computeCategoryCounts(
  products: Array<{
    category: string;
    categoryId?: string;
    subcategoryId?: string;
    isPubliclyVisible?: boolean;
  }>,
  categories: StructuredCategory[] = getDefaultStructuredCategories()
): CategoryCountSummary {
  const byCategory: Record<string, number> = {};
  const bySubcategory: Record<string, Record<string, number>> = {};

  for (const cat of categories) {
    byCategory[cat.categoryId] = 0;
    bySubcategory[cat.categoryId] = {};
    for (const sub of cat.subcategories) {
      bySubcategory[cat.categoryId][sub.id] = 0;
    }
  }

  let totalPublicProducts = 0;
  let unmappedCount = 0;

  for (const prod of products) {
    if (prod.isPubliclyVisible === false) continue;
    totalPublicProducts += 1;

    const resolved = resolveProductCategoryIds(prod, categories);
    if (!resolved.categoryId) {
      unmappedCount += 1;
      continue;
    }

    byCategory[resolved.categoryId] = (byCategory[resolved.categoryId] ?? 0) + 1;
    if (resolved.subcategoryId) {
      if (!bySubcategory[resolved.categoryId]) {
        bySubcategory[resolved.categoryId] = {};
      }
      bySubcategory[resolved.categoryId][resolved.subcategoryId] =
        (bySubcategory[resolved.categoryId][resolved.subcategoryId] ?? 0) + 1;
    }
  }

  return {
    totalPublicProducts,
    byCategory,
    bySubcategory,
    unmappedCount,
  };
}

export function findProductsRequiringCategoryReview<
  T extends { productId: string; name: string; category: string; categoryId?: string; subcategoryId?: string }
>(
  products: T[],
  categories: StructuredCategory[] = getDefaultStructuredCategories()
): Array<{ product: T; mapping: LegacyCategoryMappingResult }> {
  const results: Array<{ product: T; mapping: LegacyCategoryMappingResult }> = [];
  for (const product of products) {
    const hasValidStructuredId = Boolean(
      product.categoryId && isValidCategoryId(product.categoryId, categories, false)
    );
    if (hasValidStructuredId) continue;
    const mapping = resolveLegacyCategoryMapping(product.category, categories);
    results.push({ product, mapping });
  }
  return results;
}
