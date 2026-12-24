import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  LayoutDashboard,
  Loader2,
  LogOut,
  MailCheck,
  Package,
  ShieldCheck,
  ShoppingCart,
  Store,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchOwnerBusiness,
  subscribeBusinessCustomers,
  subscribeBusinessOrders,
  subscribeBusinessProducts,
} from '../../services/platformService';
import type {
  BusinessProduct,
  BusinessProfile,
  StoreOrder,
  TenantCustomer,
} from '../../types/store';
import { formatNaira } from '../../utils/formatters';
import { BrandMark } from '../BrandMark';
import { BusinessProfileTab } from './BusinessProfileTab';
import { CustomersTab } from './CustomersTab';
import { OrdersTab, OrderStatusBadge } from './OrdersTab';
import { ProductsTab } from './ProductsTab';

type DashboardTab = 'overview' | 'profile' | 'products' | 'orders' | 'customers';

interface DashboardLayoutProps {
  onNavigateHome: () => void;
  onNavigateLogin: () => void;
  onNavigateAdmin: () => void;
  onOpenStorefront: (slug: string) => void;
}

export function DashboardLayout({
  onNavigateHome,
  onNavigateLogin,
  onNavigateAdmin,
  onOpenStorefront,
}: DashboardLayoutProps) {
  const {
    authReady,
    user,
    isEmailVerified,
    isSuperAdmin,
    logout,
    refreshAuthUser,
    resendVerificationEmail,
    signInWithGoogle,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [loadingBusiness, setLoadingBusiness] = useState(true);
  const [products, setProducts] = useState<BusinessProduct[]>([]);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [customers, setCustomers] = useState<TenantCustomer[]>([]);
  const [loadError, setLoadError] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Email verification UI state
  const [verifyingCheck, setVerifyingCheck] = useState(false);
  const [resentNotice, setResentNotice] = useState('');

  useEffect(() => {
    if (authReady && !user) {
      onNavigateLogin();
    }
  }, [authReady, user, onNavigateLogin]);

  useEffect(() => {
    if (!authReady || !user || !isEmailVerified) {
      setLoadingBusiness(false);
      return;
    }

    let cancelled = false;
    setLoadingBusiness(true);
    setLoadError('');

    fetchOwnerBusiness(user.uid)
      .then((found) => {
        if (cancelled) return;
        setBusiness(found);
        if (!found) {
          setActiveTab('profile');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load business profile.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingBusiness(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user, isEmailVerified]);

  const businessId = business?.businessId;
  useEffect(() => {
    if (!authReady || !user || !isEmailVerified || !businessId) {
      setProducts([]);
      setOrders([]);
      setCustomers([]);
      return;
    }

    const handleSubError = (err: Error) => {
      setLoadError(err.message);
    };
    const unsubProducts = subscribeBusinessProducts(businessId, setProducts, handleSubError);
    const unsubOrders = subscribeBusinessOrders(businessId, setOrders, handleSubError);
    const unsubCustomers = subscribeBusinessCustomers(businessId, setCustomers, handleSubError);

    return () => {
      unsubProducts();
      unsubOrders();
      unsubCustomers();
    };
  }, [authReady, user, isEmailVerified, businessId]);

  if (!authReady || (user && isEmailVerified && loadingBusiness)) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-[#0F2E22]">
          <Loader2 className="w-5 h-5 animate-spin text-[#8A631D]" />
          Loading Business Owner Dashboard...
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // Email Verification Gate (Required by hardened Firestore rules)
  if (!isEmailVerified) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex flex-col">
        <header className="border-b border-[#0F2E22]/10 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
            <button type="button" onClick={onNavigateHome} className="cursor-pointer">
              <BrandMark />
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-10 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F2E22] hover:bg-[#FAF7F0] rounded-lg cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white border border-[#0F2E22]/12 p-7 space-y-5">
            <MailCheck className="w-9 h-9 text-[#8A631D]" />
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#0F2E22]">
                Verify Your Email Address
              </h1>
              <p className="mt-2 text-sm text-[#475950] leading-relaxed">
                We sent a verification link to <span className="font-semibold">{user.email}</span>.
                Click that link to activate storefront creation and order management.
              </p>
            </div>

            {resentNotice && (
              <p className="p-3 rounded-lg bg-[#EDF5F0] text-xs font-medium text-[#0F2E22]">
                {resentNotice}
              </p>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={verifyingCheck}
                onClick={async () => {
                  setVerifyingCheck(true);
                  const ok = await refreshAuthUser();
                  setVerifyingCheck(false);
                  if (!ok) {
                    setResentNotice('Email is not marked verified yet. Please click the link in your inbox and check again.');
                  }
                }}
                className="min-h-11 w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
              >
                {verifyingCheck && <Loader2 className="w-4 h-4 animate-spin" />}
                I Have Verified My Email
              </button>

              <button
                type="button"
                onClick={async () => {
                  await resendVerificationEmail();
                  setResentNotice('A fresh verification email has been sent.');
                }}
                className="min-h-11 w-full inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-[#0F2E22] bg-[#FAF7F0] border border-[#0F2E22]/20 rounded-lg cursor-pointer"
              >
                Resend Verification Email
              </button>

              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="min-h-10 w-full text-xs font-semibold text-[#8A631D] hover:underline cursor-pointer pt-1"
              >
                Or continue instantly with Google Sign-In
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.subtotal, 0);

  const shareUrl =
    business && typeof window !== 'undefined'
      ? `${window.location.origin}/shop/${business.slug || business.businessId}`
      : '';

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const NAV_TABS: Array<{
    id: DashboardTab;
    label: string;
    icon: typeof LayoutDashboard;
    disabled?: boolean;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'profile', label: 'Business Profile', icon: Store },
    { id: 'products', label: 'Products', icon: Package, disabled: !business },
    { id: 'orders', label: 'Orders', icon: ShoppingCart, disabled: !business },
    { id: 'customers', label: 'Customers', icon: Users, disabled: !business },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#13221B] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0F2E22] text-[#FAF7F0] border-r border-[#FAF7F0]/10">
        <div className="h-16 px-5 flex items-center border-b border-[#FAF7F0]/12">
          <button type="button" onClick={onNavigateHome} className="cursor-pointer">
            <BrandMark light />
          </button>
        </div>

        <div className="px-4 py-5 border-b border-[#FAF7F0]/12">
          <p className="text-xs text-[#E5C88B] font-medium">Signed in as</p>
          <p className="mt-0.5 text-sm font-semibold truncate">
            {business?.name || user.displayName || 'Business Owner'}
          </p>
          <p className="text-xs text-[#D8E2DC]/75 truncate">{user.email}</p>
        </div>

        <nav aria-label="Dashboard navigation" className="flex-1 p-3 space-y-1">
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={tab.disabled}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full min-h-11 px-3.5 py-2.5 rounded-lg text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  active
                    ? 'bg-[#FAF7F0] text-[#0F2E22] font-semibold'
                    : 'text-[#D8E2DC] hover:bg-[#FAF7F0]/10 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {tab.label}
                </span>
                {tab.id === 'orders' && pendingOrdersCount > 0 && (
                  <span
                    className={`font-mono-num text-xs px-1.5 py-0.5 rounded ${
                      active ? 'bg-[#0F2E22] text-[#E5C88B]' : 'bg-[#C59B48] text-[#0A2118]'
                    }`}
                  >
                    {pendingOrdersCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#FAF7F0]/12 space-y-2">
          {business && (
            <button
              type="button"
              onClick={() => onOpenStorefront(business.slug || business.businessId)}
              className="w-full min-h-10 px-3.5 py-2 text-xs font-semibold text-[#0A2118] bg-[#C59B48] hover:bg-[#D4A853] rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {business.status === 'approved' && business.isPublished
                ? 'View Public Storefront'
                : 'Preview Shop (Private)'}
            </button>
          )}
          {isSuperAdmin && (
            <button
              type="button"
              onClick={onNavigateAdmin}
              className="w-full min-h-10 px-3.5 py-2 text-xs font-semibold text-[#E5C88B] bg-[#FAF7F0]/10 hover:bg-[#FAF7F0]/20 rounded-lg inline-flex items-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Super Admin Console
            </button>
          )}
          <button
            type="button"
            onClick={onNavigateHome}
            className="w-full min-h-10 px-3.5 py-2 text-xs font-medium text-[#D8E2DC] hover:text-white hover:bg-[#FAF7F0]/10 rounded-lg text-left cursor-pointer"
          >
            Back to Main Website
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full min-h-10 px-3.5 py-2 text-xs font-medium text-[#F5C2B8] hover:bg-[#FAF7F0]/10 rounded-lg inline-flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#0F2E22]/10">
          <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="lg:hidden">
                <button type="button" onClick={onNavigateHome} className="cursor-pointer">
                  <BrandMark />
                </button>
              </div>
              <div className="hidden lg:block text-sm text-[#5E6E66] truncate">
                Dashboard <span className="mx-1.5">/</span>{' '}
                <span className="font-semibold text-[#0F2E22]">
                  {NAV_TABS.find((t) => t.id === activeTab)?.label}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={onNavigateAdmin}
                  className="min-h-10 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0F2E22] bg-[#FAF7F0] border border-[#C59B48]/50 hover:border-[#0F2E22] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#8A631D]" />
                  <span className="hidden sm:inline">Admin Console</span>
                  <span className="sm:hidden">Admin</span>
                </button>
              )}
              {business && (
                <button
                  type="button"
                  onClick={() => onOpenStorefront(business.slug || business.businessId)}
                  className="min-h-10 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F2E22] bg-[#FAF7F0] border border-[#0F2E22]/18 hover:border-[#0F2E22] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#8A631D]" />
                  <span className="hidden sm:inline">
                    {business.status === 'approved' && business.isPublished ? 'Live Store' : 'Preview Shop'}
                  </span>
                  <span className="sm:hidden">Shop</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void logout()}
                className="lg:hidden min-h-10 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#7A271A] bg-[#FDF2F0] rounded-lg cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Exit
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Navigation Bar */}
          <div className="lg:hidden px-4 pb-3 flex items-center gap-1.5 overflow-x-auto">
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  disabled={tab.disabled}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-10 px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
                    active
                      ? 'bg-[#0F2E22] text-[#FAF7F0]'
                      : 'bg-[#FAF7F0] text-[#354B41] border border-[#0F2E22]/12'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                  {tab.id === 'orders' && pendingOrdersCount > 0 && (
                    <span className="font-mono-num ml-1 px-1.5 py-0.2 rounded bg-[#C59B48] text-[#0A2118]">
                      {pendingOrdersCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {loadError && (
            <div role="alert" className="p-4 rounded-xl bg-[#FDF2F0] border border-[#9E3B2B]/30 text-sm text-[#7A271A]">
              {loadError}
            </div>
          )}

          {business && (
            <div
              className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                business.status === 'approved'
                  ? 'bg-[#EDF5F0] border-[#0F2E22]/20 text-[#0F2E22]'
                  : business.status === 'pending'
                    ? 'bg-[#FEF8EC] border-[#C59B48]/40 text-[#5C3A0B]'
                    : 'bg-[#FDF2F0] border-[#9E3B2B]/30 text-[#7A271A]'
              }`}
            >
              <div className="flex items-start gap-3">
                {business.status === 'approved' ? (
                  <CheckCircle2 className="w-5 h-5 text-[#166534] shrink-0 mt-0.5" />
                ) : business.status === 'pending' ? (
                  <Clock className="w-5 h-5 text-[#9A5B13] shrink-0 mt-0.5" />
                ) : business.status === 'suspended' ? (
                  <Ban className="w-5 h-5 text-[#7A271A] shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-[#9E3B2B] shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5 text-xs sm:text-sm">
                  <p className="font-semibold">
                    {business.status === 'approved'
                      ? business.isPublished
                        ? 'Approved & Live on Kasuwanci Link Marketplace'
                        : 'Approved (Currently Unpublished Draft)'
                      : business.status === 'pending'
                        ? 'Pending Super Admin Review — Private Dashboard & Preview Active'
                        : business.status === 'rejected'
                          ? 'Storefront Application Rejected'
                          : 'Storefront Currently Suspended'}
                  </p>
                  <p className="text-xs opacity-90">
                    {business.status === 'approved'
                      ? 'Your storefront can be discovered in the marketplace and receive customer orders.'
                      : business.status === 'pending'
                        ? 'You can add products, upload photos, and preview your shop privately right now. It will remain hidden from public listings until approved.'
                        : business.statusReason ||
                          'Publishing and new customer orders are disabled while in this status.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenStorefront(business.slug || business.businessId)}
                className="min-h-9 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-white border border-current/20 hover:border-current whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
              >
                {business.status === 'approved' && business.isPublished
                  ? 'View Live Shop'
                  : 'Preview Shop (Private)'}
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-6">
              {!business ? (
                <div className="p-8 rounded-2xl bg-[#0F2E22] text-[#FAF7F0] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div>
                    <p className="text-xs font-semibold text-[#E5C88B] uppercase tracking-wider">
                      Welcome to Kasuwanci Link
                    </p>
                    <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold">
                      Create Your Business Storefront
                    </h2>
                    <p className="mt-2 text-sm text-[#D8E2DC] max-w-xl">
                      Complete your business profile first to get your private storefront preview,
                      add products in Naira, and submit for Super Admin approval.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className="min-h-12 inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-[#0A2118] bg-[#C59B48] hover:bg-[#D4A853] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Set Up Storefront
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <>
                  {/* KPI Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    <div className="p-5 rounded-xl bg-white border border-[#0F2E22]/12">
                      <p className="text-xs font-medium text-[#5E6E66]">Total Products</p>
                      <p className="mt-2 font-mono-num text-3xl font-semibold text-[#0F2E22]">
                        {products.length}
                      </p>
                      <p className="mt-1 text-xs text-[#6B7A72]">
                        {products.filter((p) => p.isAvailable).length} currently in stock
                      </p>
                    </div>

                    <div className="p-5 rounded-xl bg-white border border-[#0F2E22]/12">
                      <p className="text-xs font-medium text-[#5E6E66]">Total Orders</p>
                      <p className="mt-2 font-mono-num text-3xl font-semibold text-[#0F2E22]">
                        {orders.length}
                      </p>
                      <p className="mt-1 font-mono-num text-xs text-[#6B7A72]">
                        {formatNaira(totalRevenue)} active volume
                      </p>
                    </div>

                    <div className="p-5 rounded-xl bg-white border border-[#0F2E22]/12">
                      <p className="text-xs font-medium text-[#5E6E66]">Customers / Pending Orders</p>
                      <p className="mt-2 font-mono-num text-3xl font-semibold text-[#9A5B13]">
                        {customers.length} <span className="text-base text-[#5E6E66]">/ {pendingOrdersCount}</span>
                      </p>
                      <p className="mt-1 text-xs text-[#6B7A72]">
                        Saved customers / pending orders
                      </p>
                    </div>

                    <div className="p-5 rounded-xl bg-[#0F2E22] text-[#FAF7F0]">
                      <p className="text-xs font-medium text-[#E5C88B]">Tenant &amp; Store Status</p>
                      <p className="mt-2 font-display text-xl font-semibold capitalize truncate">
                        {business.status === 'approved' && business.isPublished
                          ? 'Approved & Live'
                          : business.status}
                      </p>
                      <p className="mt-1 font-mono-num text-[11px] text-[#D8E2DC]/80 truncate">
                        {business.businessId} · {business.tenantId}
                      </p>
                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleCopyShareUrl}
                          className="text-xs font-semibold text-[#E5C88B] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedUrl ? 'Copied Link' : 'Copy Shop Link'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Recent Activity & Quick Actions */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-8 rounded-xl bg-white border border-[#0F2E22]/12 p-5 sm:p-6">
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-display text-xl font-semibold text-[#0F2E22]">
                          Recent Activity
                        </h3>
                        {orders.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('orders')}
                            className="text-xs font-semibold text-[#0F2E22] hover:text-[#8A631D] cursor-pointer"
                          >
                            View All Orders
                          </button>
                        )}
                      </div>

                      {orders.length === 0 && products.length === 0 ? (
                        <p className="text-sm text-[#5E6E66] py-6">
                          No orders or products recorded yet. Add your first product to get
                          started.
                        </p>
                      ) : (
                        <ul className="divide-y divide-[#0F2E22]/10">
                          {orders.slice(0, 5).map((order) => (
                            <li
                              key={order.orderId}
                              className="py-3 flex items-center justify-between gap-4 text-sm"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-[#0F2E22] truncate">
                                  Order {order.orderNumber} from {order.customerName}
                                </p>
                                <p className="text-xs text-[#6B7A72]">
                                  {order.items.length} item{order.items.length === 1 ? '' : 's'} ·{' '}
                                  <span className="font-mono-num">{formatNaira(order.subtotal)}</span>
                                </p>
                              </div>
                              <OrderStatusBadge status={order.status} />
                            </li>
                          ))}

                          {orders.length === 0 &&
                            products.slice(0, 4).map((prod) => (
                              <li
                                key={prod.productId}
                                className="py-3 flex items-center justify-between gap-4 text-sm"
                              >
                                <div className="min-w-0">
                                  <p className="font-medium text-[#0F2E22] truncate">
                                    Product listed: {prod.name}
                                  </p>
                                  <p className="text-xs text-[#6B7A72]">{prod.category}</p>
                                </div>
                                <span className="font-mono-num font-semibold text-[#0F2E22]">
                                  {formatNaira(prod.price)}
                                </span>
                              </li>
                            ))}
                        </ul>
                      )}
                    </div>

                    <div className="lg:col-span-4 rounded-xl bg-white border border-[#0F2E22]/12 p-5 sm:p-6 space-y-3">
                      <h3 className="font-display text-xl font-semibold text-[#0F2E22]">
                        Quick Actions
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('products')}
                        className="w-full min-h-11 px-4 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg text-left flex items-center justify-between cursor-pointer"
                      >
                        Manage Products
                        <ArrowRight className="w-4 h-4 text-[#E5C88B]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="w-full min-h-11 px-4 py-2.5 text-sm font-semibold text-[#0F2E22] bg-[#FAF7F0] hover:bg-[#EDE6D6] border border-[#0F2E22]/15 rounded-lg text-left flex items-center justify-between cursor-pointer"
                      >
                        Review Orders
                        <ArrowRight className="w-4 h-4 text-[#8A631D]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('profile')}
                        className="w-full min-h-11 px-4 py-2.5 text-sm font-semibold text-[#0F2E22] bg-[#FAF7F0] hover:bg-[#EDE6D6] border border-[#0F2E22]/15 rounded-lg text-left flex items-center justify-between cursor-pointer"
                      >
                        Edit Business Profile
                        <ArrowRight className="w-4 h-4 text-[#8A631D]" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <BusinessProfileTab
              uid={user.uid}
              business={business}
              onSaved={(saved) => setBusiness(saved)}
              onOpenStorefront={onOpenStorefront}
            />
          )}

          {activeTab === 'products' && business && (
            <ProductsTab
              uid={user.uid}
              businessId={business.businessId}
              tenantId={business.tenantId}
              products={products}
            />
          )}

          {activeTab === 'orders' && business && (
            <OrdersTab businessId={business.businessId} orders={orders} />
          )}

          {activeTab === 'customers' && business && (
            <CustomersTab
              businessId={business.businessId}
              tenantId={business.tenantId}
              customers={customers}
              orders={orders}
            />
          )}
        </main>
      </div>
    </div>
  );
}
