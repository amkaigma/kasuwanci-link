import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Ban,
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  FolderTree,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Star,
  Store,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  deletePlatformCategory,
  fetchAllBusinessesForAdmin,
  fetchPlatformCategories,
  fetchPlatformSettings,
  reorderFeaturedShops,
  savePlatformCategory,
  savePlatformSettings,
  seedDefaultProductCategories,
  syncAllPublishedSearchIndexesForAdmin,
  updateBusinessApprovalStatus,
  updateBusinessFeaturedStatus,
} from '../../services/platformService';
import type {
  BusinessProfile,
  BusinessStatus,
  CategorySubcategory,
  PlatformCategory,
} from '../../types/store';
import {
  mergeCategoriesWithDefaults,
  slugifyCategorySegment,
} from '../../utils/categoryTaxonomy';
import {
  compareFeaturedShops,
  isBusinessEligibleToBeFeatured,
  MAX_FEATURED_ORDER,
  MAX_FEATURED_SHOPS_HOME,
  normalizeFeaturedOrder,
} from '../../utils/featuredShops';
import { BrandMark } from '../BrandMark';
import { StorefrontCoverImage, StorefrontLogo } from '../StorefrontShared';

type AdminTab = 'businesses' | 'featured' | 'categories' | 'settings';

interface AdminDashboardProps {
  onNavigateHome: () => void;
  onNavigateDashboard: () => void;
  onNavigateLogin: () => void;
  onOpenStorefront: (slug: string) => void;
}

export function BusinessStatusBadge({ status }: { status: BusinessStatus }) {
  switch (status) {
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A5B13]">
          <Clock className="w-3.5 h-3.5" />
          Pending Review
        </span>
      );
    case 'approved':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Approved
        </span>
      );
    case 'rejected':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9E3B2B]">
          <XCircle className="w-3.5 h-3.5" />
          Rejected
        </span>
      );
    case 'suspended':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A271A]">
          <Ban className="w-3.5 h-3.5" />
          Suspended
        </span>
      );
  }
}

export function AdminDashboard({
  onNavigateHome,
  onNavigateDashboard,
  onNavigateLogin,
  onOpenStorefront,
}: AdminDashboardProps) {
  const { authReady, user, isEmailVerified, isSuperAdmin, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('businesses');

  const [businesses, setBusinesses] = useState<BusinessProfile[]>([]);
  const [categories, setCategories] = useState<PlatformCategory[]>([]);
  const [allowRegistration, setAllowRegistration] = useState(true);
  const [supportWhatsApp, setSupportWhatsApp] = useState('');

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  const [statusFilter, setStatusFilter] = useState<'all' | BusinessStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyBusinessId, setBusyBusinessId] = useState<string | null>(null);

  // Featured Shops management state
  const [featuredSearch, setFeaturedSearch] = useState('');
  const [featuredOrderDrafts, setFeaturedOrderDrafts] = useState<Record<string, string>>({});
  const [reorderingFeatured, setReorderingFeatured] = useState(false);

  // Reason modal for Reject / Suspend
  const [moderationTarget, setModerationTarget] = useState<{
    business: BusinessProfile;
    nextStatus: Extract<BusinessStatus, 'rejected' | 'suspended'>;
  } | null>(null);
  const [moderationReason, setModerationReason] = useState('');

  // Category creation & editing state
  const [newCatName, setNewCatName] = useState('');
  const [newCatDescription, setNewCatDescription] = useState('');
  const [newCatScope, setNewCatScope] = useState<'business' | 'product'>('product');
  const [newCatOrder, setNewCatOrder] = useState('130');
  const [savingCategory, setSavingCategory] = useState(false);
  const [seedingDefaults, setSeedingDefaults] = useState(false);
  const [editingCategory, setEditingCategory] = useState<{
    categoryId: string;
    name: string;
    description: string;
    scope: 'business' | 'product';
    isActive: boolean;
    sortOrder: number;
    subcategories: CategorySubcategory[];
    existsInFirestore: boolean;
  } | null>(null);
  const [newSubName, setNewSubName] = useState('');

  // Settings save state
  const [savingSettings, setSavingSettings] = useState(false);
  const [syncingIndex, setSyncingIndex] = useState(false);

  const handleSyncSearchIndex = async () => {
    setErrorMessage('');
    setActionNotice('');
    setSyncingIndex(true);
    try {
      const result = await syncAllPublishedSearchIndexesForAdmin();
      setActionNotice(
        `Marketplace search index synced: ${result.productsIndexed} products indexed across ${result.businessesScanned} businesses.`
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to sync marketplace search index.'
      );
    } finally {
      setSyncingIndex(false);
    }
  };

  const loadAdminData = useCallback(async () => {
    if (!authReady || !user || !isEmailVerified || !isSuperAdmin) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage('');
    try {
      const [bizList, catList, settings] = await Promise.all([
        fetchAllBusinessesForAdmin(),
        fetchPlatformCategories(true),
        fetchPlatformSettings(),
      ]);
      setBusinesses(bizList);
      setCategories(catList);
      if (settings) {
        setAllowRegistration(settings.allowRegistration);
        setSupportWhatsApp(settings.supportWhatsApp || '');
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to load platform administration data.'
      );
    } finally {
      setLoading(false);
    }
  }, [authReady, user, isEmailVerified, isSuperAdmin]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const counts = useMemo(() => {
    return {
      all: businesses.length,
      pending: businesses.filter((b) => b.status === 'pending').length,
      approved: businesses.filter((b) => b.status === 'approved').length,
      rejected: businesses.filter((b) => b.status === 'rejected').length,
      suspended: businesses.filter((b) => b.status === 'suspended').length,
    };
  }, [businesses]);

  const filteredBusinesses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return businesses.filter((b) => {
      const statusMatch = statusFilter === 'all' || b.status === statusFilter;
      const queryMatch =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.slug.toLowerCase().includes(q) ||
        b.businessId.toLowerCase().includes(q) ||
        b.tenantId.toLowerCase().includes(q) ||
        b.location.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q);
      return statusMatch && queryMatch;
    });
  }, [businesses, statusFilter, searchQuery]);

  const handleStatusChange = async (
    business: BusinessProfile,
    nextStatus: BusinessStatus,
    reason = ''
  ) => {
    if (!user?.email) return;
    setErrorMessage('');
    setActionNotice('');
    setBusyBusinessId(business.businessId);
    try {
      await updateBusinessApprovalStatus({
        business,
        nextStatus,
        statusReason: reason,
        reviewerEmail: user.email,
      });
      setBusinesses((prev) =>
        prev.map((item) =>
          item.businessId === business.businessId
            ? {
                ...item,
                status: nextStatus,
                statusReason: reason,
                reviewedBy: user.email || undefined,
                isPublished:
                  nextStatus === 'rejected' || nextStatus === 'suspended'
                    ? false
                    : nextStatus === 'approved'
                      ? true
                      : item.isPublished,
                isFeatured:
                  nextStatus === 'rejected' || nextStatus === 'suspended'
                    ? false
                    : item.isFeatured,
              }
            : item
        )
      );
      setActionNotice(
        `${business.name} updated to "${nextStatus.toUpperCase()}" (${business.businessId}).`
      );
      setModerationTarget(null);
      setModerationReason('');
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to update business status.'
      );
    } finally {
      setBusyBusinessId(null);
    }
  };

  const featuredBusinesses = useMemo(
    () =>
      businesses
        .filter((b) => b.isFeatured === true)
        .sort(compareFeaturedShops),
    [businesses]
  );

  const eligibleUnfeaturedBusinesses = useMemo(() => {
    const q = featuredSearch.trim().toLowerCase();
    return businesses
      .filter((b) => !b.isFeatured && isBusinessEligibleToBeFeatured(b))
      .filter((b) => {
        if (!q) return true;
        return (
          b.name.toLowerCase().includes(q) ||
          b.slug.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q) ||
          b.location.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [businesses, featuredSearch]);

  const totalEligibleCount = useMemo(
    () => businesses.filter((b) => isBusinessEligibleToBeFeatured(b)).length,
    [businesses]
  );

  useEffect(() => {
    setFeaturedOrderDrafts((prev) => {
      const next: Record<string, string> = {};
      for (const biz of featuredBusinesses) {
        next[biz.businessId] =
          prev[biz.businessId] !== undefined && prev[biz.businessId] !== ''
            ? prev[biz.businessId]
            : String(normalizeFeaturedOrder(biz.featuredOrder, 100));
      }
      return next;
    });
  }, [featuredBusinesses]);

  const handleToggleFeatured = async (business: BusinessProfile, nextFeatured: boolean) => {
    setErrorMessage('');
    setActionNotice('');
    setBusyBusinessId(business.businessId);
    try {
      const suggestedOrder = nextFeatured
        ? Math.min(MAX_FEATURED_ORDER, (featuredBusinesses.length + 1) * 10)
        : normalizeFeaturedOrder(business.featuredOrder, 100);
      const result = await updateBusinessFeaturedStatus({
        business,
        isFeatured: nextFeatured,
        featuredOrder: nextFeatured ? suggestedOrder : undefined,
      });
      setBusinesses((prev) =>
        prev.map((item) =>
          item.businessId === business.businessId
            ? {
                ...item,
                isFeatured: result.isFeatured,
                featuredOrder: result.featuredOrder,
              }
            : item
        )
      );
      if (nextFeatured) {
        setFeaturedOrderDrafts((prev) => ({
          ...prev,
          [business.businessId]: String(result.featuredOrder),
        }));
      }
      setActionNotice(
        nextFeatured
          ? `${business.name} is now featured (display order ${result.featuredOrder}).`
          : `${business.name} removed from Featured Shops.`
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to update featured status.'
      );
    } finally {
      setBusyBusinessId(null);
    }
  };

  const handleSaveFeaturedOrder = async (business: BusinessProfile) => {
    const raw = (featuredOrderDrafts[business.businessId] ?? '').trim();
    const parsed = Number(raw);
    if (!raw || !Number.isInteger(parsed) || parsed < 0 || parsed > MAX_FEATURED_ORDER) {
      setErrorMessage(
        `Display order must be a whole number between 0 and ${MAX_FEATURED_ORDER}.`
      );
      return;
    }
    setErrorMessage('');
    setActionNotice('');
    setBusyBusinessId(business.businessId);
    try {
      await updateBusinessFeaturedStatus({
        business,
        isFeatured: true,
        featuredOrder: parsed,
      });
      setBusinesses((prev) =>
        prev.map((item) =>
          item.businessId === business.businessId
            ? { ...item, isFeatured: true, featuredOrder: parsed }
            : item
        )
      );
      setActionNotice(`Updated featured order for ${business.name} to ${parsed}.`);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to update featured shop order.'
      );
    } finally {
      setBusyBusinessId(null);
    }
  };

  const handleMoveFeatured = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= featuredBusinesses.length) return;
    const reordered = [...featuredBusinesses];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const payload = reordered.map((business, idx) => ({
      business,
      featuredOrder: (idx + 1) * 10,
    }));

    setErrorMessage('');
    setActionNotice('');
    setReorderingFeatured(true);
    try {
      await reorderFeaturedShops(payload);
      const orderMap = new Map(payload.map((p) => [p.business.businessId, p.featuredOrder]));
      setBusinesses((prev) =>
        prev.map((item) =>
          orderMap.has(item.businessId)
            ? { ...item, featuredOrder: orderMap.get(item.businessId) }
            : item
        )
      );
      setFeaturedOrderDrafts(() => {
        const next: Record<string, string> = {};
        for (const entry of payload) {
          next[entry.business.businessId] = String(entry.featuredOrder);
        }
        return next;
      });
      setActionNotice('Featured Shops ordering saved.');
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to reorder featured shops.'
      );
    } finally {
      setReorderingFeatured(false);
    }
  };

  const mergedProductCategories = useMemo(
    () => mergeCategoriesWithDefaults(categories),
    [categories]
  );

  const businessCategories = useMemo(
    () => categories.filter((c) => c.scope === 'business').sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const missingDefaultsCount = useMemo(
    () => mergedProductCategories.filter((c) => !c.isFromFirestore).length,
    [mergedProductCategories]
  );

  const handleSeedDefaultCategories = async () => {
    setErrorMessage('');
    setActionNotice('');
    setSeedingDefaults(true);
    try {
      const created = await seedDefaultProductCategories();
      const updated = await fetchPlatformCategories(true);
      setCategories(updated);
      setActionNotice(
        created > 0
          ? `Initialized ${created} default product ${created === 1 ? 'category' : 'categories'} in Firestore.`
          : 'All 12 default product categories are already saved in Firestore.'
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to initialize default categories.'
      );
    } finally {
      setSeedingDefaults(false);
    }
  };

  const handleAddCategory = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage('');
    setActionNotice('');
    if (newCatName.trim().length < 3) {
      setErrorMessage('Category name must be at least 3 characters.');
      return;
    }
    setSavingCategory(true);
    try {
      await savePlatformCategory({
        name: newCatName,
        description: newCatDescription,
        scope: newCatScope,
        isActive: true,
        sortOrder: Number(newCatOrder) || 130,
        subcategories: newCatScope === 'product' ? [] : undefined,
      });
      setNewCatName('');
      setNewCatDescription('');
      const updated = await fetchPlatformCategories(true);
      setCategories(updated);
      setActionNotice('Category saved.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to save category.');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleToggleCategory = async (cat: {
    categoryId: string;
    name: string;
    description?: string;
    scope: 'business' | 'product';
    isActive: boolean;
    sortOrder: number;
    subcategories?: CategorySubcategory[];
    isFromFirestore?: boolean;
  }) => {
    setErrorMessage('');
    try {
      const existsInFirestore =
        cat.isFromFirestore ?? categories.some((c) => c.categoryId === cat.categoryId);
      await savePlatformCategory({
        name: cat.name,
        slug: cat.categoryId,
        description: cat.description,
        scope: cat.scope,
        isActive: !cat.isActive,
        sortOrder: cat.sortOrder,
        subcategories: cat.subcategories,
        existingId: existsInFirestore ? cat.categoryId : undefined,
      });
      const updated = await fetchPlatformCategories(true);
      setCategories(updated);
      setActionNotice(
        `"${cat.name}" is now ${!cat.isActive ? 'active' : 'disabled'} in the marketplace.`
      );
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to toggle category.');
    }
  };

  const handleOpenCategoryEditor = (cat: {
    categoryId: string;
    name: string;
    description?: string;
    scope: 'business' | 'product';
    isActive: boolean;
    sortOrder: number;
    subcategories?: CategorySubcategory[];
    isFromFirestore?: boolean;
  }) => {
    setNewSubName('');
    setEditingCategory({
      categoryId: cat.categoryId,
      name: cat.name,
      description: cat.description || '',
      scope: cat.scope,
      isActive: cat.isActive,
      sortOrder: cat.sortOrder,
      subcategories: (cat.subcategories || []).map((s) => ({ ...s })),
      existsInFirestore:
        cat.isFromFirestore ?? categories.some((c) => c.categoryId === cat.categoryId),
    });
  };

  const handleAddSubcategoryDraft = () => {
    if (!editingCategory) return;
    const clean = newSubName.trim();
    if (clean.length < 2) {
      setErrorMessage('Subcategory name must be at least 2 characters.');
      return;
    }
    const id = slugifyCategorySegment(clean);
    if (!id || id.length < 2) {
      setErrorMessage('Subcategory name must contain letters or numbers.');
      return;
    }
    if (editingCategory.subcategories.some((s) => s.id === id)) {
      setErrorMessage(`Subcategory "${clean}" already exists.`);
      return;
    }
    setErrorMessage('');
    setEditingCategory({
      ...editingCategory,
      subcategories: [
        ...editingCategory.subcategories,
        {
          id,
          name: clean.slice(0, 60),
          isActive: true,
          sortOrder: (editingCategory.subcategories.length + 1) * 10,
        },
      ],
    });
    setNewSubName('');
  };

  const handleSaveCategoryEditor = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingCategory) return;
    if (editingCategory.name.trim().length < 2) {
      setErrorMessage('Category name must be at least 2 characters.');
      return;
    }
    setSavingCategory(true);
    setErrorMessage('');
    try {
      await savePlatformCategory({
        name: editingCategory.name,
        slug: editingCategory.categoryId,
        description: editingCategory.description,
        scope: editingCategory.scope,
        isActive: editingCategory.isActive,
        sortOrder: editingCategory.sortOrder,
        subcategories: editingCategory.scope === 'product' ? editingCategory.subcategories : undefined,
        existingId: editingCategory.existsInFirestore ? editingCategory.categoryId : undefined,
      });
      const updated = await fetchPlatformCategories(true);
      setCategories(updated);
      setActionNotice(`Saved updates to "${editingCategory.name}".`);
      setEditingCategory(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to save category updates.');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    setErrorMessage('');
    try {
      await deletePlatformCategory(categoryId);
      setCategories((prev) => prev.filter((c) => c.categoryId !== categoryId));
      setActionNotice('Category deleted from Firestore.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to delete category.');
    }
  };

  const handleSaveSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user?.email) return;
    setErrorMessage('');
    setActionNotice('');
    setSavingSettings(true);
    try {
      await savePlatformSettings({
        allowRegistration,
        supportWhatsApp,
        updatedBy: user.email,
      });
      setActionNotice('Platform settings saved.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-[#0F2E22]">
          <Loader2 className="w-5 h-5 animate-spin text-[#8A631D]" />
          Checking Super Admin session...
        </div>
      </div>
    );
  }

  if (!user || !isEmailVerified || !isSuperAdmin) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] text-[#13221B] flex flex-col">
        <header className="border-b border-[#0F2E22]/10 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <button type="button" onClick={onNavigateHome} className="cursor-pointer">
              <BrandMark />
            </button>
            <button
              type="button"
              onClick={onNavigateHome}
              className="min-h-10 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F2E22] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Website
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-white border border-[#0F2E22]/12 p-8 text-center space-y-4">
            <ShieldAlert className="w-10 h-10 text-[#9E3B2B] mx-auto" />
            <h1 className="font-display text-2xl font-semibold text-[#0F2E22]">
              Super Admin Access Required
            </h1>
            <p className="text-sm text-[#475950] leading-relaxed">
              {user
                ? `Signed in as ${user.email}. This account does not have Super Admin approval permissions.`
                : 'Sign in with a verified Kasuwanci Link Super Admin account to review and approve registered businesses.'}
            </p>
            <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
              {user ? (
                <button
                  type="button"
                  onClick={onNavigateDashboard}
                  className="min-h-11 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
                >
                  Open Owner Dashboard
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onNavigateLogin}
                  className="min-h-11 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
                >
                  Sign In
                </button>
              )}
              <button
                type="button"
                onClick={onNavigateHome}
                className="min-h-11 px-5 py-2.5 text-sm font-semibold text-[#0F2E22] bg-[#FAF7F0] border border-[#0F2E22]/20 rounded-lg cursor-pointer"
              >
                Main Website
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#13221B] flex flex-col">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-[#0F2E22] text-[#FAF7F0] border-b border-[#FAF7F0]/12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" onClick={onNavigateHome} className="cursor-pointer shrink-0">
              <BrandMark light />
            </button>
            <span className="hidden sm:inline text-[#FAF7F0]/30">|</span>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#E5C88B] uppercase tracking-wider whitespace-nowrap">
              <ShieldCheck className="w-4 h-4" />
              Super Admin Console
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onNavigateDashboard}
              className="min-h-9 px-3.5 py-1.5 text-xs font-semibold text-[#FAF7F0] bg-[#FAF7F0]/10 hover:bg-[#FAF7F0]/20 rounded-lg cursor-pointer whitespace-nowrap"
            >
              Owner Portal
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-9 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#F5C2B8] hover:bg-[#FAF7F0]/10 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#8A631D] uppercase tracking-wider">
              Onboarding Mode: Pending Review · Signed in as {user.email}
            </p>
            <h1 className="mt-1 font-display text-3xl font-semibold text-[#0F2E22]">
              Platform Governance &amp; Business Approvals
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSyncSearchIndex()}
              disabled={syncingIndex || loading}
              className="min-h-10 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              <Database className={`w-3.5 h-3.5 text-[#E5C88B] ${syncingIndex ? 'animate-pulse' : ''}`} />
              {syncingIndex ? 'Syncing Index...' : 'Sync Search Index'}
            </button>
            <button
              type="button"
              onClick={() => void loadAdminData()}
              disabled={loading}
              className="min-h-10 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#0F2E22] bg-white border border-[#0F2E22]/18 hover:border-[#0F2E22] rounded-lg cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#EDE6D6] w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('businesses')}
            className={`min-h-10 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'businesses'
                ? 'bg-[#0F2E22] text-[#FAF7F0]'
                : 'text-[#354B41] hover:text-[#0F2E22]'
            }`}
          >
            <Store className="w-4 h-4" />
            Businesses ({counts.all})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('featured')}
            className={`min-h-10 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'featured'
                ? 'bg-[#0F2E22] text-[#FAF7F0]'
                : 'text-[#354B41] hover:text-[#0F2E22]'
            }`}
          >
            <Star
              className={`w-4 h-4 ${
                activeTab === 'featured' ? 'fill-[#E5C88B] text-[#E5C88B]' : 'text-[#8A631D]'
              }`}
            />
            Featured Shops ({featuredBusinesses.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`min-h-10 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'categories'
                ? 'bg-[#0F2E22] text-[#FAF7F0]'
                : 'text-[#354B41] hover:text-[#0F2E22]'
            }`}
          >
            <FolderTree className="w-4 h-4" />
            Categories ({categories.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`min-h-10 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-[#0F2E22] text-[#FAF7F0]'
                : 'text-[#354B41] hover:text-[#0F2E22]'
            }`}
          >
            <Settings className="w-4 h-4" />
            Platform Settings
          </button>
        </div>

        {errorMessage && (
          <div role="alert" className="p-4 rounded-xl bg-[#FDF2F0] border border-[#9E3B2B]/30 text-sm text-[#7A271A]">
            {errorMessage}
          </div>
        )}

        {actionNotice && (
          <div role="status" className="p-4 rounded-xl bg-[#EDF5F0] border border-[#0F2E22]/25 text-sm font-medium text-[#0F2E22]">
            {actionNotice}
          </div>
        )}

        {loading ? (
          <div className="py-16 flex items-center justify-center gap-3 text-sm font-medium text-[#0F2E22]">
            <Loader2 className="w-5 h-5 animate-spin text-[#8A631D]" />
            Loading platform records...
          </div>
        ) : activeTab === 'businesses' ? (
          <div className="space-y-6">
            {/* KPI Summary */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 rounded-xl bg-white border border-[#0F2E22]/12">
                <p className="text-xs font-medium text-[#5E6E66]">Pending Review</p>
                <p className="mt-2 font-mono-num text-3xl font-semibold text-[#9A5B13]">
                  {counts.pending}
                </p>
                <p className="mt-1 text-xs text-[#6B7A72]">Hidden from marketplace</p>
              </div>
              <div className="p-5 rounded-xl bg-white border border-[#0F2E22]/12">
                <p className="text-xs font-medium text-[#5E6E66]">Approved Businesses</p>
                <p className="mt-2 font-mono-num text-3xl font-semibold text-[#166534]">
                  {counts.approved}
                </p>
                <p className="mt-1 text-xs text-[#6B7A72]">Eligible for live orders</p>
              </div>
              <div className="p-5 rounded-xl bg-white border border-[#0F2E22]/12">
                <p className="text-xs font-medium text-[#5E6E66]">Rejected</p>
                <p className="mt-2 font-mono-num text-3xl font-semibold text-[#9E3B2B]">
                  {counts.rejected}
                </p>
                <p className="mt-1 text-xs text-[#6B7A72]">Blocked from publishing</p>
              </div>
              <div className="p-5 rounded-xl bg-white border border-[#0F2E22]/12">
                <p className="text-xs font-medium text-[#5E6E66]">Suspended</p>
                <p className="mt-2 font-mono-num text-3xl font-semibold text-[#7A271A]">
                  {counts.suspended}
                </p>
                <p className="mt-1 text-xs text-[#6B7A72]">Orders &amp; visibility paused</p>
              </div>
            </div>

            {/* Filter & Search */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#EDE6D6]">
                {(['all', 'pending', 'approved', 'rejected', 'suspended'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`min-h-9 px-3.5 py-1.5 text-xs font-semibold rounded-lg capitalize cursor-pointer ${
                      statusFilter === status
                        ? 'bg-[#0F2E22] text-[#FAF7F0]'
                        : 'text-[#354B41] hover:text-[#0F2E22]'
                    }`}
                  >
                    {status} ({counts[status]})
                  </button>
                ))}
              </div>

              <div className="relative w-full lg:w-80">
                <Search className="w-4 h-4 text-[#5E6E66] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search business, slug, tenant ID..."
                  aria-label="Search registered businesses"
                  className="w-full min-h-10 pl-9 pr-3 py-2 text-sm rounded-lg bg-white border border-[#0F2E22]/18 focus:outline-none focus:border-[#0F2E22]"
                />
              </div>
            </div>

            {/* Businesses List */}
            {filteredBusinesses.length === 0 ? (
              <div className="p-12 rounded-2xl bg-white border border-[#0F2E22]/12 text-center space-y-2">
                <Store className="w-9 h-9 text-[#8A631D] mx-auto opacity-80" />
                <h2 className="font-display text-xl font-semibold text-[#0F2E22]">
                  No Businesses Found
                </h2>
                <p className="text-sm text-[#475950]">
                  No registered storefronts match this filter yet.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredBusinesses.map((biz) => {
                  const isBusy = busyBusinessId === biz.businessId;
                  return (
                    <article
                      key={biz.businessId}
                      className="rounded-xl bg-white border border-[#0F2E22]/12 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                          <h2 className="font-display text-xl font-semibold text-[#0F2E22]">
                            {biz.name}
                          </h2>
                          <BusinessStatusBadge status={biz.status} />
                          {biz.isFeatured && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#8A631D]">
                              <Star className="w-3.5 h-3.5 fill-[#C59B48] text-[#8A631D]" />
                              Featured (#{normalizeFeaturedOrder(biz.featuredOrder, 100)})
                            </span>
                          )}
                          <span className="text-xs font-medium text-[#5E6E66]">
                            {biz.isPublished ? 'Published toggle ON' : 'Draft toggle OFF'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475950]">
                          <span className="font-mono-num text-[#0F2E22]">/shop/{biz.slug}</span>
                          <span className="font-mono-num">Business ID: {biz.businessId}</span>
                          <span className="font-mono-num">Tenant ID: {biz.tenantId}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5E6E66]">
                          <span>{biz.category}</span>
                          <span>{biz.location}</span>
                          <span className="font-mono-num">WA: {biz.whatsappNumber}</span>
                        </div>

                        {biz.statusReason && (
                          <p className="text-xs text-[#7A271A] bg-[#FDF2F0] px-3 py-1.5 rounded-lg inline-block">
                            Review Note: {biz.statusReason}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenStorefront(biz.slug)}
                          className="min-h-10 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F2E22] bg-[#FAF7F0] border border-[#0F2E22]/18 hover:border-[#0F2E22] rounded-lg cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-[#8A631D]" />
                          Preview Shop
                        </button>

                        {(biz.isFeatured || isBusinessEligibleToBeFeatured(biz)) && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleFeatured(biz, !biz.isFeatured)}
                            className={`min-h-10 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer disabled:opacity-60 ${
                              biz.isFeatured
                                ? 'text-[#8A631D] bg-[#FAF7F0] border-[#C59B48]/55 hover:border-[#8A631D]'
                                : 'text-[#0F2E22] bg-[#FEF8EC] border-[#C59B48]/45 hover:border-[#8A631D]'
                            }`}
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                biz.isFeatured ? 'fill-[#C59B48] text-[#8A631D]' : 'text-[#8A631D]'
                              }`}
                            />
                            {biz.isFeatured ? 'Remove Featured' : 'Feature'}
                          </button>
                        )}

                        {biz.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(biz, 'approved', '')}
                            className="min-h-10 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#166534] hover:bg-[#14532D] rounded-lg cursor-pointer disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : biz.status === 'suspended' ? (
                              <RotateCcw className="w-3.5 h-3.5" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            {biz.status === 'suspended' ? 'Reactivate' : 'Approve & Go Live'}
                          </button>
                        )}

                        {biz.status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setModerationReason(biz.statusReason || '');
                              setModerationTarget({ business: biz, nextStatus: 'rejected' });
                            }}
                            className="min-h-10 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#7A271A] bg-[#FDF2F0] hover:bg-[#F9E3DF] border border-[#9E3B2B]/25 rounded-lg cursor-pointer disabled:opacity-60"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        )}

                        {biz.status !== 'suspended' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setModerationReason(biz.statusReason || '');
                              setModerationTarget({ business: biz, nextStatus: 'suspended' });
                            }}
                            className="min-h-10 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#9A5B13] bg-[#FEF8EC] hover:bg-[#FDEFD2] border border-[#9A5B13]/25 rounded-lg cursor-pointer disabled:opacity-60"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            Suspend
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : activeTab === 'featured' ? (
          <div className="space-y-6">
            {/* Featured KPI Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-5 rounded-xl bg-white border border-[#C59B48]/45">
                <p className="text-xs font-medium text-[#5E6E66]">Currently Featured</p>
                <p className="mt-2 font-mono-num text-3xl font-semibold text-[#8A631D]">
                  {featuredBusinesses.length}
                </p>
                <p className="mt-1 text-xs text-[#6B7A72]">Manually curated by Super Admin</p>
              </div>
              <div className="p-5 rounded-xl bg-white border border-[#0F2E22]/12">
                <p className="text-xs font-medium text-[#5E6E66]">
                  Eligible (Approved &amp; Published)
                </p>
                <p className="mt-2 font-mono-num text-3xl font-semibold text-[#166534]">
                  {totalEligibleCount}
                </p>
                <p className="mt-1 text-xs text-[#6B7A72]">Ready for spotlight placement</p>
              </div>
              <div className="p-5 rounded-xl bg-white border border-[#0F2E22]/12">
                <p className="text-xs font-medium text-[#5E6E66]">Homepage Display Limit</p>
                <p className="mt-2 font-mono-num text-3xl font-semibold text-[#0F2E22]">
                  {MAX_FEATURED_SHOPS_HOME}
                </p>
                <p className="mt-1 text-xs text-[#6B7A72]">
                  Lowest order numbers appear first on /
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF7F0] border border-[#0F2E22]/12 text-xs text-[#475950] leading-relaxed">
              <strong className="text-[#0F2E22]">Security &amp; Visibility Rule:</strong> Only
              approved, publicly published businesses can be featured. Pending, rejected,
              suspended, and unpublished shops cannot appear publicly even if previously flagged.
              Business owners cannot modify featured status or ordering.
            </div>

            {/* Currently Featured Ordered List */}
            <section className="rounded-xl bg-white border border-[#0F2E22]/12 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#0F2E22]/10">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#0F2E22]">
                    Currently Featured Shops ({featuredBusinesses.length})
                  </h2>
                  <p className="text-xs text-[#5E6E66] mt-0.5">
                    Lower order numbers display first on the homepage and Featured Shops tab.
                  </p>
                </div>
              </div>

              {featuredBusinesses.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <Star className="w-8 h-8 text-[#8A631D] mx-auto opacity-75" />
                  <p className="text-sm font-semibold text-[#0F2E22]">No shops featured yet</p>
                  <p className="text-xs text-[#5E6E66]">
                    Select an eligible approved &amp; published business below to highlight it.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {featuredBusinesses.map((biz, idx) => {
                    const isBusy = busyBusinessId === biz.businessId || reorderingFeatured;
                    const showsOnHome =
                      isBusinessEligibleToBeFeatured(biz) && idx < MAX_FEATURED_SHOPS_HOME;
                    return (
                      <article
                        key={biz.businessId}
                        className="rounded-xl bg-[#FAF7F0] border border-[#C59B48]/40 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="hidden sm:block w-20 h-14 rounded-lg overflow-hidden shrink-0 border border-[#0F2E22]/10">
                            <StorefrontCoverImage
                              src={biz.bannerUrl}
                              alt={`${biz.name} banner`}
                              className="w-20 h-14"
                            />
                          </div>
                          <StorefrontLogo
                            src={biz.logoUrl}
                            name={biz.name}
                            sizeClass="w-12 h-12 text-sm"
                          />
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-lg font-semibold text-[#0F2E22] truncate">
                                {biz.name}
                              </h3>
                              <BusinessStatusBadge status={biz.status} />
                              {!biz.isPublished && (
                                <span className="text-xs font-semibold text-[#9A5B13]">
                                  · Hidden (owner unpublished)
                                </span>
                              )}
                              {showsOnHome && (
                                <span className="text-xs font-semibold text-[#8A631D]">
                                  · Homepage Slot #{idx + 1}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#475950] flex flex-wrap items-center gap-x-3 gap-y-0.5">
                              <span className="font-mono-num text-[#0F2E22]">/shop/{biz.slug}</span>
                              <span>{biz.category}</span>
                              <span>{biz.location}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <div className="inline-flex items-center gap-1.5">
                            <label
                              htmlFor={`featured-order-${biz.businessId}`}
                              className="text-xs font-semibold text-[#475950]"
                            >
                              Order
                            </label>
                            <input
                              id={`featured-order-${biz.businessId}`}
                              type="number"
                              min={0}
                              max={MAX_FEATURED_ORDER}
                              value={featuredOrderDrafts[biz.businessId] ?? ''}
                              onChange={(e) =>
                                setFeaturedOrderDrafts((prev) => ({
                                  ...prev,
                                  [biz.businessId]: e.target.value,
                                }))
                              }
                              className="w-20 min-h-9 px-2 py-1 font-mono-num text-xs rounded-lg bg-white border border-[#0F2E22]/20"
                            />
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSaveFeaturedOrder(biz)}
                              className="min-h-9 px-3 py-1 text-xs font-semibold text-[#0F2E22] bg-white border border-[#0F2E22]/20 hover:border-[#0F2E22] rounded-lg cursor-pointer disabled:opacity-50"
                            >
                              Save
                            </button>
                          </div>

                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy || idx === 0}
                              onClick={() => void handleMoveFeatured(idx, -1)}
                              aria-label={`Move ${biz.name} up`}
                              title="Move up"
                              className="min-h-9 w-9 inline-flex items-center justify-center rounded-lg bg-white border border-[#0F2E22]/18 text-[#0F2E22] hover:border-[#0F2E22] cursor-pointer disabled:opacity-40"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isBusy || idx === featuredBusinesses.length - 1}
                              onClick={() => void handleMoveFeatured(idx, 1)}
                              aria-label={`Move ${biz.name} down`}
                              title="Move down"
                              className="min-h-9 w-9 inline-flex items-center justify-center rounded-lg bg-white border border-[#0F2E22]/18 text-[#0F2E22] hover:border-[#0F2E22] cursor-pointer disabled:opacity-40"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onOpenStorefront(biz.slug)}
                            className="min-h-9 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0F2E22] bg-white border border-[#0F2E22]/18 hover:border-[#0F2E22] rounded-lg cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[#8A631D]" />
                            Preview Shop
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleFeatured(biz, false)}
                            className="min-h-9 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#7A271A] bg-[#FDF2F0] hover:bg-[#F9E3DF] border border-[#9E3B2B]/25 rounded-lg cursor-pointer disabled:opacity-50"
                          >
                            Remove Featured
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Eligible Approved & Published Shops */}
            <section className="rounded-xl bg-white border border-[#0F2E22]/12 p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#0F2E22]/10">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#0F2E22]">
                    Eligible Shops ({eligibleUnfeaturedBusinesses.length})
                  </h2>
                  <p className="text-xs text-[#5E6E66] mt-0.5">
                    Approved and publicly published storefronts available to feature.
                  </p>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-[#5E6E66] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={featuredSearch}
                    onChange={(e) => setFeaturedSearch(e.target.value)}
                    placeholder="Search eligible shops..."
                    aria-label="Search eligible shops to feature"
                    className="w-full min-h-10 pl-9 pr-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/18 focus:outline-none focus:border-[#0F2E22]"
                  />
                </div>
              </div>

              {eligibleUnfeaturedBusinesses.length === 0 ? (
                <p className="py-6 text-sm text-[#5E6E66] text-center">
                  {totalEligibleCount === featuredBusinesses.filter(isBusinessEligibleToBeFeatured).length
                    ? 'All eligible approved & published shops are currently featured.'
                    : 'No eligible shops match your search.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {eligibleUnfeaturedBusinesses.map((biz) => {
                    const isBusy = busyBusinessId === biz.businessId;
                    return (
                      <article
                        key={biz.businessId}
                        className="rounded-xl bg-[#FAF7F0] border border-[#0F2E22]/12 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <StorefrontLogo
                            src={biz.logoUrl}
                            name={biz.name}
                            sizeClass="w-12 h-12 text-sm"
                          />
                          <div className="min-w-0">
                            <h3 className="font-display text-lg font-semibold text-[#0F2E22] truncate">
                              {biz.name}
                            </h3>
                            <p className="text-xs text-[#5E6E66] truncate">
                              {biz.category} · {biz.location}
                            </p>
                            <p className="text-[11px] font-mono-num text-[#0F2E22] truncate">
                              /shop/{biz.slug}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenStorefront(biz.slug)}
                            className="min-h-10 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F2E22] bg-white border border-[#0F2E22]/18 hover:border-[#0F2E22] rounded-lg cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[#8A631D]" />
                            Preview
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleFeatured(biz, true)}
                            className="min-h-10 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer disabled:opacity-60 whitespace-nowrap"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Star className="w-3.5 h-3.5 text-[#E5C88B]" />
                            )}
                            Feature Shop
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ) : activeTab === 'categories' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-4">
              <form
                onSubmit={handleAddCategory}
                className="rounded-xl bg-white border border-[#0F2E22]/12 p-6 space-y-4"
              >
                <h2 className="font-display text-xl font-semibold text-[#0F2E22]">
                  Add Platform Category
                </h2>
                <div>
                  <label htmlFor="cat-name" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                    Category Name *
                  </label>
                  <input
                    id="cat-name"
                    type="text"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="e.g. Agriculture & Farming"
                    className="w-full min-h-10 px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20"
                  />
                </div>
                <div>
                  <label htmlFor="cat-desc" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                    Description
                  </label>
                  <textarea
                    id="cat-desc"
                    rows={2}
                    maxLength={300}
                    value={newCatDescription}
                    onChange={(e) => setNewCatDescription(e.target.value)}
                    placeholder="Shown on the public category page..."
                    className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cat-scope" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                      Scope
                    </label>
                    <select
                      id="cat-scope"
                      value={newCatScope}
                      onChange={(e) => setNewCatScope(e.target.value as 'business' | 'product')}
                      className="w-full min-h-10 px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20"
                    >
                      <option value="product">Product</option>
                      <option value="business">Business</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="cat-order" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                      Sort Order
                    </label>
                    <input
                      id="cat-order"
                      type="number"
                      min={0}
                      max={1000}
                      value={newCatOrder}
                      onChange={(e) => setNewCatOrder(e.target.value)}
                      className="w-full min-h-10 px-3 py-2 font-mono-num text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingCategory}
                  className="min-h-11 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4 text-[#E5C88B]" />
                  {savingCategory ? 'Saving...' : 'Add Category'}
                </button>
              </form>

              {missingDefaultsCount > 0 && (
                <div className="rounded-xl bg-[#FAF7F0] border border-[#C59B48]/40 p-5 space-y-3">
                  <p className="text-xs font-semibold text-[#8A631D] uppercase tracking-wider">
                    Default Taxonomy Sync
                  </p>
                  <p className="text-xs text-[#475950] leading-relaxed">
                    {missingDefaultsCount} of the 12 core product categories are running from
                    built-in defaults and not yet persisted in Firestore.
                  </p>
                  <button
                    type="button"
                    disabled={seedingDefaults}
                    onClick={() => void handleSeedDefaultCategories()}
                    className="min-h-10 w-full px-4 py-2 text-xs font-semibold text-[#0F2E22] bg-white border border-[#0F2E22]/20 hover:border-[#0F2E22] rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {seedingDefaults ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Database className="w-3.5 h-3.5 text-[#8A631D]" />
                    )}
                    {seedingDefaults ? 'Initializing...' : 'Initialize Default 12 Categories'}
                  </button>
                </div>
              )}
            </div>

            <div className="lg:col-span-8 space-y-6">
              <div className="rounded-xl bg-white border border-[#0F2E22]/12 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-semibold text-[#0F2E22]">
                    Product Categories ({mergedProductCategories.length})
                  </h2>
                  <span className="text-xs text-[#6B7A72]">
                    Super Admin only · Protected by Firestore rules
                  </span>
                </div>

                <ul className="divide-y divide-[#0F2E22]/10">
                  {mergedProductCategories.map((cat) => (
                    <li
                      key={cat.categoryId}
                      className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-[#0F2E22]">{cat.name}</p>
                          <span className="text-[11px] font-mono-num text-[#6B7A72]">
                            /{cat.slug}
                          </span>
                          {!cat.isFromFirestore && (
                            <span className="text-[11px] font-medium text-[#8A631D]">
                              · built-in default
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#475950] line-clamp-2 max-w-xl">
                          {cat.description}
                        </p>
                        <p className="text-[11px] text-[#6B7A72]">
                          {cat.subcategories.filter((s) => s.isActive).length} active subcategories
                          {cat.subcategories.length > 0 &&
                            `: ${cat.subcategories
                              .filter((s) => s.isActive)
                              .slice(0, 5)
                              .map((s) => s.name)
                              .join(', ')}${cat.subcategories.length > 5 ? '...' : ''}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenCategoryEditor(cat)}
                          className="min-h-9 px-3 py-1.5 text-xs font-semibold text-[#0F2E22] bg-[#FAF7F0] hover:bg-[#EDE6D6] border border-[#0F2E22]/18 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          Edit &amp; Subs
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleCategory(cat)}
                          className={`min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap ${
                            cat.isActive
                              ? 'text-[#166534] bg-[#EDF5F0] border-[#166534]/20'
                              : 'text-[#5E6E66] bg-[#FAF7F0] border-[#0F2E22]/15'
                          }`}
                        >
                          {cat.isActive ? 'Active' : 'Inactive'}
                        </button>
                        {cat.isFromFirestore && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteCategory(cat.categoryId)}
                            aria-label={`Delete ${cat.name}`}
                            className="w-9 h-9 inline-flex items-center justify-center text-[#7A271A] hover:bg-[#FDF2F0] rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {businessCategories.length > 0 && (
                <div className="rounded-xl bg-white border border-[#0F2E22]/12 p-6 space-y-4">
                  <h2 className="font-display text-lg font-semibold text-[#0F2E22]">
                    Business Categories ({businessCategories.length})
                  </h2>
                  <ul className="divide-y divide-[#0F2E22]/10">
                    {businessCategories.map((cat) => (
                      <li
                        key={cat.categoryId}
                        className="py-3 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#0F2E22]">{cat.name}</p>
                          <p className="text-xs text-[#6B7A72] font-mono-num">
                            {cat.categoryId} · order {cat.sortOrder}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleToggleCategory(cat)}
                            className={`min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                              cat.isActive
                                ? 'text-[#166534] bg-[#EDF5F0] border-[#166534]/20'
                                : 'text-[#5E6E66] bg-[#FAF7F0] border-[#0F2E22]/15'
                            }`}
                          >
                            {cat.isActive ? 'Active' : 'Inactive'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCategory(cat.categoryId)}
                            aria-label={`Delete ${cat.name}`}
                            className="w-9 h-9 inline-flex items-center justify-center text-[#7A271A] hover:bg-[#FDF2F0] rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSaveSettings}
            className="max-w-2xl rounded-xl bg-white border border-[#0F2E22]/12 p-6 sm:p-8 space-y-5"
          >
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0F2E22]">
                Global Platform Settings
              </h2>
              <p className="mt-1 text-sm text-[#475950]">
                Control platform-wide onboarding rules and support contact channels.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[#FAF7F0] border border-[#0F2E22]/12">
              <p className="text-xs font-semibold text-[#8A631D] uppercase tracking-wider">
                New Business Onboarding Mode
              </p>
              <p className="mt-1 text-sm font-semibold text-[#0F2E22]">
                Pending Review (Enforced by Security Rules)
              </p>
              <p className="mt-1 text-xs text-[#475950]">
                Every newly registered business starts in Pending status with full private dashboard
                access and private shop preview, and stays hidden from the public marketplace until
                Super Admin approval.
              </p>
            </div>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={allowRegistration}
                onChange={(e) => setAllowRegistration(e.target.checked)}
                className="mt-1 w-4 h-4 accent-[#0F2E22]"
              />
              <span>
                <span className="block text-sm font-semibold text-[#0F2E22]">
                  Allow New Business Registrations
                </span>
                <span className="block text-xs text-[#5E6E66]">
                  Enable new merchants to register accounts and submit storefront profiles.
                </span>
              </span>
            </label>

            <div>
              <label htmlFor="support-wa" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
                Platform Support WhatsApp Number
              </label>
              <input
                id="support-wa"
                type="text"
                value={supportWhatsApp}
                onChange={(e) => setSupportWhatsApp(e.target.value)}
                placeholder="e.g. 2348000000000"
                className="w-full min-h-11 px-3.5 py-2.5 font-mono-num text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20"
              />
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="min-h-11 inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {savingSettings && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Platform Settings
            </button>
          </form>
        )}
      </main>

      {/* Reject / Suspend Reason Modal */}
      {moderationTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A2118]/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setModerationTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#0F2E22]/15 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-[#7A271A]">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="font-display text-xl font-semibold text-[#0F2E22]">
                  {moderationTarget.nextStatus === 'rejected'
                    ? 'Reject Business Application'
                    : 'Suspend Storefront'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModerationTarget(null)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#0F2E22] hover:bg-[#FAF7F0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#475950]">
              {moderationTarget.nextStatus === 'rejected'
                ? `Rejecting ${moderationTarget.business.name} prevents it from publishing or receiving orders.`
                : `Suspending ${moderationTarget.business.name} removes it from the public marketplace and blocks all new orders.`}
            </p>

            <div>
              <label htmlFor="mod-reason" className="block text-xs font-semibold text-[#0F2E22] mb-1.5">
                Reason / Guidance for Business Owner (Optional)
              </label>
              <textarea
                id="mod-reason"
                rows={3}
                maxLength={300}
                value={moderationReason}
                onChange={(e) => setModerationReason(e.target.value)}
                placeholder="e.g. Please upload a valid business phone number and clear product photos."
                className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModerationTarget(null)}
                className="min-h-10 px-4 py-2 text-sm font-medium text-[#354B41] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyBusinessId === moderationTarget.business.businessId}
                onClick={() =>
                  void handleStatusChange(
                    moderationTarget.business,
                    moderationTarget.nextStatus,
                    moderationReason
                  )
                }
                className="min-h-10 px-5 py-2 text-sm font-semibold text-white bg-[#9E3B2B] hover:bg-[#7A271A] rounded-lg cursor-pointer disabled:opacity-60"
              >
                {moderationTarget.nextStatus === 'rejected'
                  ? 'Confirm Rejection'
                  : 'Confirm Suspension'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Category & Subcategories Modal */}
      {editingCategory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A2118]/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-cat-title"
          onClick={() => setEditingCategory(null)}
        >
          <form
            onSubmit={handleSaveCategoryEditor}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-[#0F2E22]/15 p-6 sm:p-7 shadow-2xl space-y-5"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#0F2E22]/10">
              <div>
                <h3 id="edit-cat-title" className="font-display text-2xl font-semibold text-[#0F2E22]">
                  Edit Category: {editingCategory.name}
                </h3>
                <p className="text-xs font-mono-num text-[#6B7A72] mt-0.5">
                  Slug: /category/{editingCategory.categoryId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                aria-label="Close category editor"
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-[#0F2E22] hover:bg-[#FAF7F0] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="edit-cat-name" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                  Category Name *
                </label>
                <input
                  id="edit-cat-name"
                  type="text"
                  required
                  value={editingCategory.name}
                  onChange={(e) =>
                    setEditingCategory({ ...editingCategory, name: e.target.value })
                  }
                  className="w-full min-h-10 px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20"
                />
              </div>
              <div>
                <label htmlFor="edit-cat-order" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                  Sort Order
                </label>
                <input
                  id="edit-cat-order"
                  type="number"
                  min={0}
                  max={1000}
                  value={editingCategory.sortOrder}
                  onChange={(e) =>
                    setEditingCategory({
                      ...editingCategory,
                      sortOrder: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full min-h-10 px-3 py-2 font-mono-num text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20"
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-cat-desc" className="block text-xs font-semibold text-[#0F2E22] mb-1">
                Category Description
              </label>
              <textarea
                id="edit-cat-desc"
                rows={2}
                maxLength={300}
                value={editingCategory.description}
                onChange={(e) =>
                  setEditingCategory({ ...editingCategory, description: e.target.value })
                }
                placeholder="Displayed at the top of the dedicated category page..."
                className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20"
              />
            </div>

            <label className="inline-flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={editingCategory.isActive}
                onChange={(e) =>
                  setEditingCategory({ ...editingCategory, isActive: e.target.checked })
                }
                className="w-4 h-4 accent-[#0F2E22]"
              />
              <span className="text-sm font-medium text-[#0F2E22]">
                Active (visible to customers and selectable by business owners)
              </span>
            </label>

            {editingCategory.scope === 'product' && (
              <div className="pt-4 border-t border-[#0F2E22]/10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#0F2E22]">
                    Subcategories ({editingCategory.subcategories.length}/30)
                  </h4>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    placeholder="Add new subcategory (e.g. Tailored Suits)"
                    aria-label="New subcategory name"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSubcategoryDraft();
                      }
                    }}
                    className="flex-1 min-h-10 px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20"
                  />
                  <button
                    type="button"
                    disabled={editingCategory.subcategories.length >= 30}
                    onClick={handleAddSubcategoryDraft}
                    className="min-h-10 px-4 py-2 text-xs font-semibold text-[#0F2E22] bg-[#FAF7F0] hover:bg-[#EDE6D6] border border-[#0F2E22]/20 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#8A631D]" />
                    Add Subcategory
                  </button>
                </div>

                {editingCategory.subcategories.length === 0 ? (
                  <p className="text-xs text-[#6B7A72] py-2">
                    No subcategories defined yet. Add one above to organize this category further.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#0F2E22]/10 max-h-60 overflow-y-auto pr-1">
                    {editingCategory.subcategories.map((sub, idx) => (
                      <li key={sub.id} className="py-2 flex items-center gap-2">
                        <input
                          type="text"
                          value={sub.name}
                          aria-label={`Subcategory ${idx + 1} name`}
                          onChange={(e) => {
                            const nextSubs = editingCategory.subcategories.map((item, i) =>
                              i === idx ? { ...item, name: e.target.value } : item
                            );
                            setEditingCategory({ ...editingCategory, subcategories: nextSubs });
                          }}
                          className="flex-1 min-w-0 min-h-9 px-2.5 py-1 text-sm rounded-md bg-white border border-[#0F2E22]/18"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const nextSubs = editingCategory.subcategories.map((item, i) =>
                              i === idx ? { ...item, isActive: !item.isActive } : item
                            );
                            setEditingCategory({ ...editingCategory, subcategories: nextSubs });
                          }}
                          className={`min-h-9 px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer shrink-0 ${
                            sub.isActive
                              ? 'text-[#166534] bg-[#EDF5F0] border-[#166534]/20'
                              : 'text-[#5E6E66] bg-[#FAF7F0] border-[#0F2E22]/15'
                          }`}
                        >
                          {sub.isActive ? 'Active' : 'Off'}
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove subcategory ${sub.name}`}
                          onClick={() => {
                            const nextSubs = editingCategory.subcategories.filter(
                              (_, i) => i !== idx
                            );
                            setEditingCategory({ ...editingCategory, subcategories: nextSubs });
                          }}
                          className="w-9 h-9 inline-flex items-center justify-center text-[#7A271A] hover:bg-[#FDF2F0] rounded-md cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#0F2E22]/10">
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="min-h-10 px-4 py-2 text-sm font-medium text-[#354B41] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCategory}
                className="min-h-11 px-6 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingCategory && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
