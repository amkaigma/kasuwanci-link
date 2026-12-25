import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  MapPin,
  Search,
  SlidersHorizontal,
  Store,
  Tag,
  X,
  XCircle,
} from 'lucide-react';
import {
  fetchStructuredCategories,
  MARKETPLACE_PAGE_SIZE,
  searchMarketplaceProducts,
  type MarketplaceProduct,
  type MarketplaceSearchCursor,
} from '../services/platformService';
import type { ShopProfile } from '../types/store';
import {
  getActiveSubcategories,
  type StructuredCategory,
} from '../utils/categoryTaxonomy';
import { formatNaira } from '../utils/formatters';
import {
  buildSearchSuggestions,
  countActiveSearchFilters,
  parsePriceInput,
  validatePriceRange,
  type AvailabilityFilter,
  type MarketplaceSearchFilters,
  type MarketplaceSortOption,
} from '../utils/marketplaceSearch';
import { StorefrontProductImage } from './StorefrontShared';

interface MarketplaceSearchPanelProps {
  shops: ShopProfile[];
  initialQuery?: string;
  initialCategoryId?: string;
  initialSubcategoryId?: string;
  lockedCategoryId?: string;
  structuredCategories?: StructuredCategory[];
  onQueryChange?: (nextQuery: string) => void;
  onSubcategoryChange?: (nextSubcategoryId: string) => void;
  onOpenStorefront: (slug: string) => void;
  onBrowseAllShops?: () => void;
  onProductCountChange?: (count: number, hasMore: boolean) => void;
}

const SORT_OPTIONS: Array<{ value: MarketplaceSortOption; label: string }> = [
  { value: 'newest', label: 'Newest First' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'name-asc', label: 'Name: A–Z' },
];

const AVAILABILITY_OPTIONS: Array<{ value: AvailabilityFilter; label: string }> = [
  { value: 'all', label: 'All Items' },
  { value: 'in_stock', label: 'In Stock' },
  { value: 'out_of_stock', label: 'Out of Stock' },
];

export function MarketplaceSearchPanel({
  shops,
  initialQuery = '',
  initialCategoryId = 'All',
  initialSubcategoryId = 'All',
  lockedCategoryId,
  structuredCategories: propStructuredCategories,
  onQueryChange,
  onSubcategoryChange,
  onOpenStorefront,
  onBrowseAllShops,
  onProductCountChange,
}: MarketplaceSearchPanelProps) {
  const approvedShops = useMemo(
    () => shops.filter((s) => s.isPubliclyVisible && s.businessId),
    [shops]
  );

  // Search input & debounced query
  const [queryInput, setQueryInput] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery.trim());
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  // Filter state
  const effectiveInitialCategoryId = lockedCategoryId || initialCategoryId || 'All';
  const [categoryId, setCategoryId] = useState(effectiveInitialCategoryId);
  const [subcategoryId, setSubcategoryId] = useState(initialSubcategoryId || 'All');
  const [category, setCategory] = useState('All');
  const [shopSlug, setShopSlug] = useState('All');
  const [availability, setAvailability] = useState<AvailabilityFilter>('all');
  const [minPriceInput, setMinPriceInput] = useState('');
  const [maxPriceInput, setMaxPriceInput] = useState('');
  const [sortBy, setSortBy] = useState<MarketplaceSortOption>('newest');

  // Mobile drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draftCategoryId, setDraftCategoryId] = useState(effectiveInitialCategoryId);
  const [draftSubcategoryId, setDraftSubcategoryId] = useState(initialSubcategoryId || 'All');
  const [draftShopSlug, setDraftShopSlug] = useState('All');
  const [draftAvailability, setDraftAvailability] = useState<AvailabilityFilter>('all');
  const [draftMinPrice, setDraftMinPrice] = useState('');
  const [draftMaxPrice, setDraftMaxPrice] = useState('');
  const [draftSortBy, setDraftSortBy] = useState<MarketplaceSortOption>('newest');

  // Data state
  const [loadedStructuredCategories, setLoadedStructuredCategories] = useState<StructuredCategory[]>(
    propStructuredCategories ?? []
  );
  const structuredCategories =
    propStructuredCategories && propStructuredCategories.length > 0
      ? propStructuredCategories
      : loadedStructuredCategories;

  const [results, setResults] = useState<Array<MarketplaceProduct & { isPubliclyVisible?: boolean }>>([]);
  const [suggestionPool, setSuggestionPool] = useState<Array<MarketplaceProduct & { isPubliclyVisible?: boolean }>>([]);
  const [cursor, setCursor] = useState<MarketplaceSearchCursor>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const requestSeqRef = useRef(0);
  const lastEmittedQueryRef = useRef(initialQuery.trim());

  // Keep lockedCategoryId & external subcategory selection synchronized
  useEffect(() => {
    if (lockedCategoryId) {
      setCategoryId(lockedCategoryId);
      setCategory('All');
    }
  }, [lockedCategoryId]);

  useEffect(() => {
    setSubcategoryId(initialSubcategoryId || 'All');
  }, [initialSubcategoryId]);

  // Sync external initialQuery changes (e.g., navigation from homepage search) without clobbering active typing
  useEffect(() => {
    if (initialQuery.trim() === lastEmittedQueryRef.current) return;
    lastEmittedQueryRef.current = initialQuery.trim();
    setQueryInput(initialQuery);
    setDebouncedQuery(initialQuery.trim());
  }, [initialQuery]);

  // Debounce search text
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = queryInput.trim();
      lastEmittedQueryRef.current = next;
      setDebouncedQuery(next);
      onQueryChange?.(next);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [queryInput, onQueryChange]);

  // Load structured product categories if parent did not supply them
  useEffect(() => {
    if (propStructuredCategories && propStructuredCategories.length > 0) return;
    let active = true;
    void fetchStructuredCategories(false).then((list) => {
      if (active) setLoadedStructuredCategories(list);
    });
    return () => {
      active = false;
    };
  }, [propStructuredCategories]);

  // Close suggestions dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setSuggestionsOpen(false);
        setHighlightedIdx(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close mobile filter drawer on Escape & lock scroll while open
  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const parsedMinPrice = useMemo(() => parsePriceInput(minPriceInput), [minPriceInput]);
  const parsedMaxPrice = useMemo(() => parsePriceInput(maxPriceInput), [maxPriceInput]);
  const priceRangeError = useMemo(
    () => validatePriceRange(parsedMinPrice, parsedMaxPrice),
    [parsedMinPrice, parsedMaxPrice]
  );

  const draftPriceRangeError = useMemo(
    () => validatePriceRange(parsePriceInput(draftMinPrice), parsePriceInput(draftMaxPrice)),
    [draftMinPrice, draftMaxPrice]
  );

  const activeCategoryId = lockedCategoryId || categoryId;

  const selectedCategoryObj = useMemo(
    () =>
      activeCategoryId !== 'All'
        ? structuredCategories.find((c) => c.categoryId === activeCategoryId)
        : undefined,
    [structuredCategories, activeCategoryId]
  );

  const activeSubcategories = useMemo(
    () => getActiveSubcategories(selectedCategoryObj),
    [selectedCategoryObj]
  );

  const draftCategoryObj = useMemo(
    () =>
      (lockedCategoryId || draftCategoryId) !== 'All'
        ? structuredCategories.find((c) => c.categoryId === (lockedCategoryId || draftCategoryId))
        : undefined,
    [structuredCategories, lockedCategoryId, draftCategoryId]
  );

  const draftSubcategories = useMemo(
    () => getActiveSubcategories(draftCategoryObj),
    [draftCategoryObj]
  );

  const activeFilters: MarketplaceSearchFilters = useMemo(
    () => ({
      query: debouncedQuery,
      category: lockedCategoryId ? 'All' : category,
      categoryId: activeCategoryId !== 'All' ? activeCategoryId : undefined,
      subcategoryId: subcategoryId !== 'All' ? subcategoryId : undefined,
      minPrice: parsedMinPrice,
      maxPrice: parsedMaxPrice,
      shopSlug,
      availability,
      sortBy,
    }),
    [
      debouncedQuery,
      lockedCategoryId,
      category,
      activeCategoryId,
      subcategoryId,
      parsedMinPrice,
      parsedMaxPrice,
      shopSlug,
      availability,
      sortBy,
    ]
  );

  const activeFilterCount = useMemo(() => {
    const base = countActiveSearchFilters(activeFilters);
    return lockedCategoryId && activeCategoryId !== 'All' ? Math.max(0, base - 1) : base;
  }, [activeFilters, lockedCategoryId, activeCategoryId]);

  const suggestionCategoryNames = useMemo(() => {
    const names = structuredCategories.map((c) => c.name);
    for (const sub of activeSubcategories) {
      names.push(sub.name);
    }
    return ['All', ...Array.from(new Set(names)).sort((a, b) => a.localeCompare(b))];
  }, [structuredCategories, activeSubcategories]);

  const suggestions = useMemo(
    () =>
      buildSearchSuggestions({
        products: suggestionPool,
        shops: approvedShops,
        categories: suggestionCategoryNames,
        query: queryInput,
        maxResults: 7,
      }),
    [suggestionPool, approvedShops, suggestionCategoryNames, queryInput]
  );

  const executeSearch = useCallback(
    async (opts: { append: boolean; nextCursor: MarketplaceSearchCursor }) => {
      if (priceRangeError) {
        setErrorMessage(priceRangeError);
        setLoading(false);
        return;
      }

      const seq = ++requestSeqRef.current;
      if (opts.append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setErrorMessage('');

      try {
        const res = await searchMarketplaceProducts({
          filters: activeFilters,
          shops: approvedShops,
          categories: structuredCategories,
          pageSize: MARKETPLACE_PAGE_SIZE,
          cursor: opts.nextCursor,
        });

        if (seq !== requestSeqRef.current) return;

        setResults((prev) => {
          if (!opts.append) {
            return res.products;
          }
          const existingKeys = new Set(prev.map((p) => `${p.businessId}_${p.productId}`));
          const appended = res.products.filter(
            (p) => !existingKeys.has(`${p.businessId}_${p.productId}`)
          );
          return [...prev, ...appended];
        });

        // Grow real suggestion pool strictly from publicly visible results
        setSuggestionPool((prev) => {
          const map = new Map<string, MarketplaceProduct & { isPubliclyVisible?: boolean }>();
          for (const item of prev) {
            map.set(`${item.businessId}_${item.productId}`, item);
          }
          for (const item of res.products) {
            if (item.isPubliclyVisible !== false) {
              map.set(`${item.businessId}_${item.productId}`, item);
            }
          }
          return Array.from(map.values()).slice(0, 60);
        });

        setCursor(res.nextCursor);
        setHasMore(res.hasMore);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Could not search marketplace products right now. Please try again.'
        );
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [activeFilters, approvedShops, structuredCategories, priceRangeError]
  );

  useEffect(() => {
    void executeSearch({ append: false, nextCursor: null });
  }, [executeSearch]);

  useEffect(() => {
    if (!loading && !errorMessage) {
      onProductCountChange?.(results.length, hasMore);
    }
  }, [loading, errorMessage, results.length, hasMore, onProductCountChange]);

  const handleClearAllFilters = () => {
    setQueryInput('');
    setDebouncedQuery('');
    if (!lockedCategoryId) {
      setCategoryId('All');
    }
    setCategory('All');
    setSubcategoryId('All');
    setShopSlug('All');
    setAvailability('all');
    setMinPriceInput('');
    setMaxPriceInput('');
    setSortBy('newest');
    setErrorMessage('');
    onQueryChange?.('');
    onSubcategoryChange?.('All');
  };

  const handleOpenDrawer = () => {
    setDraftCategoryId(lockedCategoryId || categoryId);
    setDraftSubcategoryId(subcategoryId);
    setDraftShopSlug(shopSlug);
    setDraftAvailability(availability);
    setDraftMinPrice(minPriceInput);
    setDraftMaxPrice(maxPriceInput);
    setDraftSortBy(sortBy);
    setDrawerOpen(true);
  };

  const handleApplyDrawer = () => {
    if (draftPriceRangeError) return;
    if (!lockedCategoryId) {
      setCategoryId(draftCategoryId);
      setCategory('All');
    }
    setSubcategoryId(draftSubcategoryId);
    onSubcategoryChange?.(draftSubcategoryId);
    setShopSlug(draftShopSlug);
    setAvailability(draftAvailability);
    setMinPriceInput(draftMinPrice);
    setMaxPriceInput(draftMaxPrice);
    setSortBy(draftSortBy);
    setDrawerOpen(false);
  };

  const handleClearDrawerDraft = () => {
    setDraftCategoryId(lockedCategoryId || 'All');
    setDraftSubcategoryId('All');
    setDraftShopSlug('All');
    setDraftAvailability('all');
    setDraftMinPrice('');
    setDraftMaxPrice('');
    setDraftSortBy('newest');
  };

  const handleSelectSuggestion = (value: string, type: 'product' | 'category' | 'shop') => {
    setSuggestionsOpen(false);
    setHighlightedIdx(-1);
    if (type === 'category') {
      const matchedCat = structuredCategories.find(
        (c) => c.name.toLowerCase() === value.toLowerCase()
      );
      if (matchedCat && !lockedCategoryId) {
        setCategoryId(matchedCat.categoryId);
        setSubcategoryId('All');
        setCategory('All');
      } else {
        const matchedSub = activeSubcategories.find(
          (s) => s.name.toLowerCase() === value.toLowerCase()
        );
        if (matchedSub) {
          setSubcategoryId(matchedSub.id);
          onSubcategoryChange?.(matchedSub.id);
        } else {
          setCategory(value);
        }
      }
      setQueryInput('');
      setDebouncedQuery('');
      onQueryChange?.('');
      return;
    }
    if (type === 'shop') {
      const matched = approvedShops.find((s) => s.name.toLowerCase() === value.toLowerCase());
      if (matched) {
        setShopSlug(matched.slug || matched.businessId);
        setQueryInput('');
        setDebouncedQuery('');
        onQueryChange?.('');
        return;
      }
    }
    setQueryInput(value);
    setDebouncedQuery(value.trim());
    onQueryChange?.(value.trim());
  };

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSuggestionsOpen(false);
    setHighlightedIdx(-1);
    const trimmed = queryInput.trim();
    setDebouncedQuery(trimmed);
    onQueryChange?.(trimmed);
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!suggestionsOpen || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && highlightedIdx >= 0) {
      e.preventDefault();
      const picked = suggestions[highlightedIdx];
      handleSelectSuggestion(picked.value, picked.type);
    } else if (e.key === 'Escape') {
      setSuggestionsOpen(false);
      setHighlightedIdx(-1);
    }
  };

  const selectedShopName = useMemo(() => {
    if (shopSlug === 'All') return '';
    const found = approvedShops.find((s) => (s.slug || s.businessId) === shopSlug);
    return found?.name || shopSlug;
  }, [approvedShops, shopSlug]);

  const activeChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];
    if (debouncedQuery) {
      chips.push({
        key: 'q',
        label: `Search: "${debouncedQuery}"`,
        onRemove: () => {
          setQueryInput('');
          setDebouncedQuery('');
          onQueryChange?.('');
        },
      });
    }
    if (!lockedCategoryId && activeCategoryId !== 'All') {
      chips.push({
        key: 'catId',
        label: `Category: ${selectedCategoryObj?.name || activeCategoryId}`,
        onRemove: () => {
          setCategoryId('All');
          setSubcategoryId('All');
          onSubcategoryChange?.('All');
        },
      });
    } else if (!lockedCategoryId && category !== 'All') {
      chips.push({
        key: 'cat',
        label: `Category: ${category}`,
        onRemove: () => setCategory('All'),
      });
    }
    if (subcategoryId !== 'All') {
      const subName =
        activeSubcategories.find((s) => s.id === subcategoryId)?.name || subcategoryId;
      chips.push({
        key: 'sub',
        label: `Subcategory: ${subName}`,
        onRemove: () => {
          setSubcategoryId('All');
          onSubcategoryChange?.('All');
        },
      });
    }
    if (shopSlug !== 'All') {
      chips.push({
        key: 'shop',
        label: `Shop: ${selectedShopName}`,
        onRemove: () => setShopSlug('All'),
      });
    }
    if (availability !== 'all') {
      chips.push({
        key: 'avail',
        label: availability === 'in_stock' ? 'In Stock Only' : 'Out of Stock',
        onRemove: () => setAvailability('all'),
      });
    }
    if (parsedMinPrice != null) {
      chips.push({
        key: 'min',
        label: `Min: ${formatNaira(parsedMinPrice)}`,
        onRemove: () => setMinPriceInput(''),
      });
    }
    if (parsedMaxPrice != null) {
      chips.push({
        key: 'max',
        label: `Max: ${formatNaira(parsedMaxPrice)}`,
        onRemove: () => setMaxPriceInput(''),
      });
    }
    return chips;
  }, [
    debouncedQuery,
    lockedCategoryId,
    activeCategoryId,
    selectedCategoryObj,
    category,
    subcategoryId,
    activeSubcategories,
    shopSlug,
    selectedShopName,
    availability,
    parsedMinPrice,
    parsedMaxPrice,
    onQueryChange,
    onSubcategoryChange,
  ]);

  const hasAnyActiveFilter = activeChips.length > 0 || sortBy !== 'newest';

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* Search Bar & Primary Controls */}
      <div className="rounded-2xl bg-white border border-[#0F2E22]/12 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div ref={searchBoxRef} className="relative flex-1 min-w-0">
            <form onSubmit={handleSearchSubmit} role="search" className="relative">
              <Search className="w-4 h-4 text-[#5E6E66] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={queryInput}
                onChange={(e) => {
                  setQueryInput(e.target.value);
                  setSuggestionsOpen(true);
                  setHighlightedIdx(-1);
                }}
                onFocus={() => setSuggestionsOpen(true)}
                onKeyDown={handleInputKeyDown}
                placeholder="Search products, categories, descriptions, or shop names..."
                aria-label="Search marketplace products"
                aria-autocomplete="list"
                aria-expanded={suggestionsOpen && suggestions.length > 0}
                aria-controls="marketplace-search-suggestions"
                className="w-full min-h-12 pl-10 pr-[7.5rem] py-2.5 text-sm rounded-xl bg-[#FAF7F0] border border-[#0F2E22]/18 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22] focus:bg-white transition-colors"
              />
              {queryInput && (
                <button
                  type="button"
                  onClick={() => {
                    lastEmittedQueryRef.current = '';
                    setQueryInput('');
                    setDebouncedQuery('');
                    setSuggestionsOpen(false);
                    onQueryChange?.('');
                  }}
                  aria-label="Clear search query"
                  className="absolute right-[5.25rem] top-1/2 -translate-y-1/2 p-1.5 text-[#5E6E66] hover:text-[#0F2E22] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-9 px-3.5 text-xs font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer whitespace-nowrap"
              >
                Search
              </button>
            </form>

            {/* Real Catalogue Suggestions Dropdown */}
            {suggestionsOpen && suggestions.length > 0 && (
              <ul
                id="marketplace-search-suggestions"
                role="listbox"
                aria-label="Search suggestions"
                className="absolute left-0 right-0 mt-1.5 z-30 rounded-xl bg-white border border-[#0F2E22]/15 shadow-lg overflow-hidden divide-y divide-[#0F2E22]/8"
              >
                {suggestions.map((sug, idx) => {
                  const highlighted = idx === highlightedIdx;
                  const Icon =
                    sug.type === 'shop' ? Store : sug.type === 'category' ? Tag : Search;
                  return (
                    <li key={`${sug.type}:${sug.value}`} role="option" aria-selected={highlighted}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectSuggestion(sug.value, sug.type);
                        }}
                        className={`w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                          highlighted ? 'bg-[#F6F1E6]' : 'hover:bg-[#FAF7F0]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-3.5 h-3.5 text-[#8A631D] shrink-0" />
                          <span className="text-sm font-medium text-[#0F2E22] truncate">
                            {sug.label}
                          </span>
                        </span>
                        {sug.meta && (
                          <span className="text-xs text-[#6B7A72] shrink-0 truncate max-w-[40%]">
                            {sug.meta}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Mobile Filter Drawer Trigger */}
          <button
            type="button"
            onClick={handleOpenDrawer}
            aria-expanded={drawerOpen}
            className="lg:hidden min-h-12 px-4 py-2.5 inline-flex items-center justify-center gap-2 rounded-xl border border-[#0F2E22]/20 bg-[#FAF7F0] text-sm font-semibold text-[#0F2E22] hover:bg-[#EDE6D6] cursor-pointer whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#8A631D]" />
            Filters
            {activeFilterCount > 0 && (
              <span className="ml-0.5 inline-flex items-center justify-center min-w-5 h-5 px-1.5 text-[11px] font-bold rounded-full bg-[#0F2E22] text-[#FAF7F0]">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Desktop Inline Filter Controls */}
        <div className="hidden lg:grid grid-cols-12 gap-3 pt-1">
          {lockedCategoryId ? (
            <div className="col-span-2 min-w-0">
              <label htmlFor="mp-subcat" className="block text-[11px] font-semibold uppercase tracking-wide text-[#5E6E66] mb-1">
                Subcategory
              </label>
              <select
                id="mp-subcat"
                value={subcategoryId}
                onChange={(e) => {
                  setSubcategoryId(e.target.value);
                  onSubcategoryChange?.(e.target.value);
                }}
                className="w-full min-h-10 px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/15 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
              >
                <option value="All">All Subcategories</option>
                {activeSubcategories.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="col-span-2 min-w-0">
              <label htmlFor="mp-cat" className="block text-[11px] font-semibold uppercase tracking-wide text-[#5E6E66] mb-1">
                Category
              </label>
              <select
                id="mp-cat"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setCategory('All');
                  setSubcategoryId('All');
                  onSubcategoryChange?.('All');
                }}
                className="w-full min-h-10 px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/15 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
              >
                <option value="All">All Categories</option>
                {structuredCategories.map((cat) => (
                  <option key={cat.categoryId} value={cat.categoryId}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="col-span-2 min-w-0">
            <label htmlFor="mp-shop" className="block text-[11px] font-semibold uppercase tracking-wide text-[#5E6E66] mb-1">
              Business / Shop
            </label>
            <select
              id="mp-shop"
              value={shopSlug}
              onChange={(e) => setShopSlug(e.target.value)}
              className="w-full min-h-10 px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/15 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
            >
              <option value="All">All Approved Shops</option>
              {approvedShops.map((s) => (
                <option key={s.businessId} value={s.slug || s.businessId}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 min-w-0">
            <label htmlFor="mp-avail" className="block text-[11px] font-semibold uppercase tracking-wide text-[#5E6E66] mb-1">
              Availability
            </label>
            <select
              id="mp-avail"
              value={availability}
              onChange={(e) => setAvailability(e.target.value as AvailabilityFilter)}
              className="w-full min-h-10 px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/15 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
            >
              {AVAILABILITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 min-w-0">
            <label htmlFor="mp-min" className="block text-[11px] font-semibold uppercase tracking-wide text-[#5E6E66] mb-1">
              Min Price (₦)
            </label>
            <input
              id="mp-min"
              type="number"
              min="0"
              inputMode="numeric"
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              placeholder="0"
              className="w-full min-h-10 px-3 py-2 text-sm font-mono-num rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/15 text-[#13221B] placeholder:text-[#8A9690] focus:outline-none focus:border-[#0F2E22]"
            />
          </div>

          <div className="col-span-2 min-w-0">
            <label htmlFor="mp-max" className="block text-[11px] font-semibold uppercase tracking-wide text-[#5E6E66] mb-1">
              Max Price (₦)
            </label>
            <input
              id="mp-max"
              type="number"
              min="0"
              inputMode="numeric"
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              placeholder="Any"
              className="w-full min-h-10 px-3 py-2 text-sm font-mono-num rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/15 text-[#13221B] placeholder:text-[#8A9690] focus:outline-none focus:border-[#0F2E22]"
            />
          </div>

          <div className="col-span-2 min-w-0">
            <label htmlFor="mp-sort" className="block text-[11px] font-semibold uppercase tracking-wide text-[#5E6E66] mb-1">
              Sort By
            </label>
            <select
              id="mp-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as MarketplaceSortOption)}
              className="w-full min-h-10 px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/15 text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Inline Price Range Validation Error */}
        {priceRangeError && (
          <p role="alert" className="text-xs font-medium text-[#9E3B2B]">
            {priceRangeError}
          </p>
        )}

        {/* Active Filter Chips & Result Meta */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#0F2E22]/8">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-xs font-semibold text-[#354B41]" aria-live="polite">
              {loading
                ? 'Searching products...'
                : results.length === 0
                  ? '0 products found'
                  : `Showing ${results.length}${hasMore ? '+' : ''} ${results.length === 1 ? 'product' : 'products'}`}
            </span>

            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onRemove}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-[#F6F1E6] text-[#0F2E22] border border-[#0F2E22]/15 hover:border-[#0F2E22]/40 cursor-pointer"
              >
                <span className="truncate max-w-[180px]">{chip.label}</span>
                <X className="w-3 h-3 shrink-0" />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Compact sort selector visible on mobile/tablet */}
            <div className="lg:hidden flex items-center gap-1.5">
              <label htmlFor="mp-sort-mobile" className="sr-only">
                Sort products
              </label>
              <select
                id="mp-sort-mobile"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as MarketplaceSortOption)}
                className="min-h-9 px-2.5 py-1 text-xs font-medium rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/15 text-[#0F2E22]"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {hasAnyActiveFilter && (
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="text-xs font-semibold text-[#8A631D] hover:text-[#0F2E22] underline underline-offset-2 cursor-pointer whitespace-nowrap"
              >
                Clear All Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results Area */}
      {loading ? (
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
          aria-busy="true"
          aria-label="Loading marketplace products"
        >
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-xl bg-white border border-[#0F2E22]/10 overflow-hidden animate-pulse"
            >
              <div className="aspect-[4/3] bg-[#EDE6D6]" />
              <div className="p-4 space-y-2.5">
                <div className="h-3 w-2/3 bg-[#EDE6D6] rounded" />
                <div className="h-5 w-4/5 bg-[#E5DEC9] rounded" />
                <div className="h-3 w-full bg-[#F3EFE4] rounded" />
                <div className="pt-2 flex items-center justify-between">
                  <div className="h-5 w-20 bg-[#E5DEC9] rounded" />
                  <div className="h-8 w-24 bg-[#EDE6D6] rounded-lg" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : errorMessage ? (
        <div role="alert" className="p-8 rounded-2xl bg-white border border-[#9E3B2B]/25 text-center space-y-4">
          <p className="text-sm font-medium text-[#7A271A]">{errorMessage}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {priceRangeError ? (
              <button
                type="button"
                onClick={() => {
                  setMinPriceInput('');
                  setMaxPriceInput('');
                }}
                className="min-h-10 px-5 py-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
              >
                Reset Price Range
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void executeSearch({ append: false, nextCursor: null })}
                className="min-h-10 px-5 py-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
              >
                Try Again
              </button>
            )}
          </div>
        </div>
      ) : results.length === 0 ? (
        <div className="p-12 rounded-2xl bg-white border border-[#0F2E22]/12 text-center space-y-4">
          <Store className="w-10 h-10 text-[#8A631D] mx-auto opacity-80" />
          <h2 className="font-display text-2xl font-semibold text-[#0F2E22]">
            {approvedShops.length === 0
              ? 'No Approved Storefronts Live Yet'
              : 'No Products Match Your Search'}
          </h2>
          <p className="text-sm text-[#475950] max-w-md mx-auto leading-relaxed">
            {approvedShops.length === 0
              ? 'Products appear here automatically once a business is approved by the Super Admin and publishes its storefront.'
              : 'Try broader keywords, adjust your price range, or clear active filters to explore all available products.'}
          </p>
          <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
            {hasAnyActiveFilter && (
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="min-h-10 px-5 py-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
              >
                Clear All Filters
              </button>
            )}
            {onBrowseAllShops && (
              <button
                type="button"
                onClick={onBrowseAllShops}
                className="min-h-10 px-5 py-2 text-sm font-semibold text-[#0F2E22] bg-[#FAF7F0] border border-[#0F2E22]/20 hover:bg-[#EDE6D6] rounded-lg cursor-pointer"
              >
                Browse Approved Shops
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {results.map((product) => (
              <article
                key={`${product.businessId}_${product.productId}`}
                className="group rounded-xl bg-white border border-[#0F2E22]/12 hover:border-[#0F2E22]/35 transition-colors overflow-hidden flex flex-col justify-between min-w-0"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenStorefront(product.shopSlug)}
                    className="block w-full aspect-[4/3] bg-[#F6F1E6] overflow-hidden cursor-pointer"
                    aria-label={`View ${product.name} in ${product.shopName}`}
                  >
                    <StorefrontProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      category={product.category}
                      hoverZoom
                    />
                  </button>

                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#6B7A72] truncate">
                        <span className="font-semibold text-[#8A631D]">{product.shopName}</span>
                        {' · '}
                        {product.subcategoryName || product.category}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenStorefront(product.shopSlug)}
                      className="text-left block w-full cursor-pointer"
                    >
                      <h3 className="font-display text-lg font-semibold text-[#0F2E22] group-hover:text-[#8A631D] transition-colors leading-snug line-clamp-2">
                        {product.name}
                      </h3>
                    </button>

                    {product.description && (
                      <p className="text-xs text-[#475950] leading-relaxed line-clamp-2">
                        {product.description}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 text-[11px] pt-0.5">
                      <span className="inline-flex items-center gap-1 text-[#5E6E66] truncate">
                        <MapPin className="w-3 h-3 shrink-0 text-[#8A631D]" />
                        <span className="truncate">{product.shopLocation}</span>
                      </span>

                      {product.isAvailable ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#166534] shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          In Stock
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#9E3B2B] shrink-0">
                          <XCircle className="w-3 h-3" />
                          Out of Stock
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 border-t border-[#0F2E22]/6 flex items-center justify-between gap-2">
                  <span className="font-mono-num text-base font-semibold text-[#0F2E22]">
                    {formatNaira(product.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenStorefront(product.shopSlug)}
                    className="min-h-9 px-3 py-1.5 text-xs font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
                  >
                    View &amp; Shop
                    <ArrowRight className="w-3 h-3 text-[#E5C88B]" />
                  </button>
                </div>
              </article>
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void executeSearch({ append: true, nextCursor: cursor })}
                className="min-h-11 px-6 py-2.5 text-sm font-semibold text-[#0F2E22] bg-white border border-[#0F2E22]/25 hover:bg-[#FAF7F0] disabled:opacity-60 rounded-xl inline-flex items-center gap-2 cursor-pointer"
              >
                {loadingMore ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#8A631D]" />
                    Loading More...
                  </>
                ) : (
                  'Load More Products'
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mobile Filter Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Filter products"
        >
          <div
            className="fixed inset-0 bg-[#0F2E22]/45 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-full max-w-sm bg-[#FAF7F0] h-full shadow-2xl flex flex-col">
            <div className="px-5 py-4 bg-white border-b border-[#0F2E22]/10 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-[#0F2E22]">
                Filter Products
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close filters"
                className="p-2 rounded-lg text-[#354B41] hover:bg-[#FAF7F0] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {!lockedCategoryId && (
                <div>
                  <label htmlFor="m-cat" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
                    Product Category
                  </label>
                  <select
                    id="m-cat"
                    value={draftCategoryId}
                    onChange={(e) => {
                      setDraftCategoryId(e.target.value);
                      setDraftSubcategoryId('All');
                    }}
                    className="w-full min-h-11 px-3 py-2 text-sm rounded-lg bg-white border border-[#0F2E22]/18 text-[#13221B]"
                  >
                    <option value="All">All Categories</option>
                    {structuredCategories.map((cat) => (
                      <option key={cat.categoryId} value={cat.categoryId}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {draftSubcategories.length > 0 && (
                <div>
                  <label htmlFor="m-subcat" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
                    Subcategory
                  </label>
                  <select
                    id="m-subcat"
                    value={draftSubcategoryId}
                    onChange={(e) => setDraftSubcategoryId(e.target.value)}
                    className="w-full min-h-11 px-3 py-2 text-sm rounded-lg bg-white border border-[#0F2E22]/18 text-[#13221B]"
                  >
                    <option value="All">All Subcategories</option>
                    {draftSubcategories.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="m-shop" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
                  Business / Shop
                </label>
                <select
                  id="m-shop"
                  value={draftShopSlug}
                  onChange={(e) => setDraftShopSlug(e.target.value)}
                  className="w-full min-h-11 px-3 py-2 text-sm rounded-lg bg-white border border-[#0F2E22]/18 text-[#13221B]"
                >
                  <option value="All">All Approved Shops</option>
                  {approvedShops.map((s) => (
                    <option key={s.businessId} value={s.slug || s.businessId}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="m-avail" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
                  Availability
                </label>
                <select
                  id="m-avail"
                  value={draftAvailability}
                  onChange={(e) => setDraftAvailability(e.target.value as AvailabilityFilter)}
                  className="w-full min-h-11 px-3 py-2 text-sm rounded-lg bg-white border border-[#0F2E22]/18 text-[#13221B]"
                >
                  {AVAILABILITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="m-min" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
                    Min Price (₦)
                  </label>
                  <input
                    id="m-min"
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={draftMinPrice}
                    onChange={(e) => setDraftMinPrice(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-11 px-3 py-2 text-sm font-mono-num rounded-lg bg-white border border-[#0F2E22]/18 text-[#13221B]"
                  />
                </div>
                <div>
                  <label htmlFor="m-max" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
                    Max Price (₦)
                  </label>
                  <input
                    id="m-max"
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={draftMaxPrice}
                    onChange={(e) => setDraftMaxPrice(e.target.value)}
                    placeholder="Any"
                    className="w-full min-h-11 px-3 py-2 text-sm font-mono-num rounded-lg bg-white border border-[#0F2E22]/18 text-[#13221B]"
                  />
                </div>
              </div>

              {draftPriceRangeError && (
                <p role="alert" className="text-xs font-medium text-[#9E3B2B]">
                  {draftPriceRangeError}
                </p>
              )}

              <div>
                <label htmlFor="m-sort" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
                  Sort By
                </label>
                <select
                  id="m-sort"
                  value={draftSortBy}
                  onChange={(e) => setDraftSortBy(e.target.value as MarketplaceSortOption)}
                  className="w-full min-h-11 px-3 py-2 text-sm rounded-lg bg-white border border-[#0F2E22]/18 text-[#13221B]"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-4 bg-white border-t border-[#0F2E22]/10 flex items-center gap-3">
              <button
                type="button"
                onClick={handleClearDrawerDraft}
                className="min-h-11 flex-1 px-4 py-2 text-sm font-semibold text-[#0F2E22] bg-[#FAF7F0] border border-[#0F2E22]/20 rounded-xl cursor-pointer"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={handleApplyDrawer}
                disabled={Boolean(draftPriceRangeError)}
                className="min-h-11 flex-1 px-4 py-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] disabled:opacity-50 rounded-xl cursor-pointer"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
