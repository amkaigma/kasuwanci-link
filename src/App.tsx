import { useCallback, useEffect, useRef, useState } from 'react';
import { ShoppingBag, X } from 'lucide-react';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { AuthPages } from './components/AuthPages';
import { CartDrawer } from './components/CartDrawer';
import { CategoriesPage } from './components/CategoriesPage';
import { CategoryShowcaseSection } from './components/CategoryShowcaseSection';
import { ContactSection, type PreselectedServiceState } from './components/ContactSection';
import { DashboardLayout } from './components/dashboard/DashboardLayout';
import { DemoShopSection } from './components/DemoShopSection';
import { FeaturedShopsSection } from './components/FeaturedShopsSection';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { MarketplaceSection } from './components/MarketplaceSection';
import { Navbar } from './components/Navbar';
import { PublicStorefrontPage } from './components/PublicStorefrontPage';
import { ServicesSection } from './components/ServicesSection';
import { StorefrontsDirectoryPage } from './components/StorefrontsDirectoryPage';
import { TestimonialsAndPricing } from './components/TestimonialsAndPricing';
import { WhyOnlineAndProcess } from './components/WhyOnlineAndProcess';
import { useAuth } from './context/AuthContext';
import type { CartItem, Product } from './types/store';
import {
  DEFAULT_DEMO_WHATSAPP_PLACEHOLDER,
  loadValidatedCartItems,
  safeLoadLocalStorage,
  safeSaveLocalStorage,
} from './utils/formatters';

const CART_STORAGE_KEY = 'kasuwanci_link_demo_cart_v1';
const WHATSAPP_STORAGE_KEY = 'kasuwanci_link_seller_wa_v1';

type RouteMatch =
  | { view: 'home' }
  | { view: 'login' }
  | { view: 'register' }
  | { view: 'dashboard' }
  | { view: 'admin' }
  | { view: 'shops' }
  | { view: 'categories' }
  | { view: 'category'; slug: string }
  | { view: 'storefront'; slug: string };

function parsePathname(pathname: string): RouteMatch {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/login') return { view: 'login' };
  if (clean === '/register') return { view: 'register' };
  if (clean === '/dashboard') return { view: 'dashboard' };
  if (clean === '/admin') return { view: 'admin' };
  if (clean === '/shops') return { view: 'shops' };
  if (clean === '/categories') return { view: 'categories' };
  if (clean.startsWith('/category/')) {
    const slug = decodeURIComponent(clean.slice('/category/'.length)).trim();
    if (slug && !slug.includes('/')) {
      return { view: 'category', slug };
    }
  }
  if (clean.startsWith('/shop/')) {
    const slug = decodeURIComponent(clean.slice('/shop/'.length)).trim();
    if (slug && !slug.includes('/')) {
      return { view: 'storefront', slug };
    }
  }
  return { view: 'home' };
}

export default function App() {
  const { authReady, user } = useAuth();
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [locationSearch, setLocationSearch] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.search : ''
  );

  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    loadValidatedCartItems(CART_STORAGE_KEY)
  );
  const [sellerWhatsApp, setSellerWhatsApp] = useState<string>(() =>
    safeLoadLocalStorage<string>(WHATSAPP_STORAGE_KEY, DEFAULT_DEMO_WHATSAPP_PLACEHOLDER)
  );
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [preselectedService, setPreselectedService] = useState<PreselectedServiceState | null>(null);
  const [bagNotice, setBagNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
      setLocationSearch(window.location.search);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateRoute = useCallback((nextPath: string) => {
    const normalized = nextPath.startsWith('/') ? nextPath : `/${nextPath}`;
    const qIdx = normalized.indexOf('?');
    const nextPathname = qIdx >= 0 ? normalized.slice(0, qIdx) : normalized;
    const nextSearch = qIdx >= 0 ? normalized.slice(qIdx) : '';
    const currentFull = `${window.location.pathname}${window.location.search}`;
    if (currentFull !== normalized) {
      window.history.pushState({}, '', normalized);
      setPathname(nextPathname);
      setLocationSearch(nextSearch);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const route = parsePathname(pathname);

  // Redirect authenticated users away from /login or /register to /dashboard
  useEffect(() => {
    if (authReady && user && (route.view === 'login' || route.view === 'register')) {
      navigateRoute('/dashboard');
    }
  }, [authReady, user, route.view, navigateRoute]);

  useEffect(() => {
    safeSaveLocalStorage(CART_STORAGE_KEY, cartItems);
  }, [cartItems]);

  useEffect(() => {
    safeSaveLocalStorage(WHATSAPP_STORAGE_KEY, sellerWhatsApp);
  }, [sellerWhatsApp]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const navigateToSection = useCallback(
    (sectionId: string) => {
      if (parsePathname(pathname).view !== 'home') {
        navigateRoute('/');
        window.setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 60);
        return;
      }
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [pathname, navigateRoute]
  );

  const handleSelectServiceOrPlan = useCallback(
    (serviceOption: string) => {
      setPreselectedService((prev) => ({
        value: serviceOption,
        seq: (prev?.seq ?? 0) + 1,
      }));
      navigateToSection('contact');
    },
    [navigateToSection]
  );

  const handleAddToCart = useCallback((product: Product, size: string, quantity: number) => {
    setCartItems((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.productId === product.id && item.size === size
      );
      if (existingIndex >= 0) {
        return prev.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          category: product.category,
          price: product.price,
          size,
          quantity,
          imageUrl: product.imageUrl,
          artworkVariant: product.artworkVariant,
          accentTone: product.accentTone,
          secondaryTone: product.secondaryTone,
        },
      ];
    });

    setBagNotice(`${product.name} (${size}) added to bag`);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setBagNotice(null);
    }, 3500);
  }, []);

  const handleUpdateQuantity = useCallback(
    (productId: string, size: string, delta: number) => {
      setCartItems((prev) =>
        prev
          .map((item) =>
            item.productId === productId && item.size === size
              ? { ...item, quantity: item.quantity + delta }
              : item
          )
          .filter((item) => item.quantity > 0)
      );
    },
    []
  );

  const handleRemoveItem = useCallback((productId: string, size: string) => {
    setCartItems((prev) =>
      prev.filter((item) => !(item.productId === productId && item.size === size))
    );
  }, []);

  const handleClearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  if (route.view === 'login' || route.view === 'register') {
    return (
      <AuthPages
        mode={route.view}
        onSwitchMode={(nextMode) => navigateRoute(nextMode === 'login' ? '/login' : '/register')}
        onSuccess={() => navigateRoute('/dashboard')}
        onNavigateHome={() => navigateRoute('/')}
      />
    );
  }

  if (route.view === 'dashboard') {
    return (
      <DashboardLayout
        onNavigateHome={() => navigateRoute('/')}
        onNavigateLogin={() => navigateRoute('/login')}
        onNavigateAdmin={() => navigateRoute('/admin')}
        onOpenStorefront={(slug) => navigateRoute(`/shop/${encodeURIComponent(slug)}`)}
      />
    );
  }

  if (route.view === 'admin') {
    return (
      <AdminDashboard
        onNavigateHome={() => navigateRoute('/')}
        onNavigateDashboard={() => navigateRoute('/dashboard')}
        onNavigateLogin={() => navigateRoute('/login')}
        onOpenStorefront={(slug) => navigateRoute(`/shop/${encodeURIComponent(slug)}`)}
      />
    );
  }

  if (route.view === 'shops') {
    const params = new URLSearchParams(locationSearch);
    const initialTab = params.get('tab') === 'products' ? 'products' : 'shops';
    const initialView = params.get('view') === 'featured' ? 'featured' : 'all';
    const initialQuery = params.get('q') || '';
    return (
      <StorefrontsDirectoryPage
        initialTab={initialTab}
        initialView={initialView}
        initialQuery={initialQuery}
        onOpenStorefront={(slug) => navigateRoute(`/shop/${encodeURIComponent(slug)}`)}
        onNavigateHome={() => navigateRoute('/')}
        onNavigatePortal={() => navigateRoute(user ? '/dashboard' : '/register')}
      />
    );
  }

  if (route.view === 'categories' || route.view === 'category') {
    const params = new URLSearchParams(locationSearch);
    const initialSubcategoryId = params.get('sub') || 'All';
    const initialQuery = params.get('q') || '';
    const activeSlug = route.view === 'category' ? route.slug : undefined;

    return (
      <CategoriesPage
        activeSlug={activeSlug}
        initialSubcategoryId={initialSubcategoryId}
        initialQuery={initialQuery}
        onNavigateHome={() => navigateRoute('/')}
        onNavigateCategories={() => navigateRoute('/categories')}
        onOpenCategory={(slug, subId) =>
          navigateRoute(
            subId
              ? `/category/${encodeURIComponent(slug)}?sub=${encodeURIComponent(subId)}`
              : `/category/${encodeURIComponent(slug)}`
          )
        }
        onOpenShops={() => navigateRoute('/shops')}
        onOpenStorefront={(slug) => navigateRoute(`/shop/${encodeURIComponent(slug)}`)}
        onNavigatePortal={() => navigateRoute(user ? '/dashboard' : '/register')}
        onSyncRouteParams={(updates) => {
          if (typeof window === 'undefined' || !activeSlug) return;
          const next = new URLSearchParams(window.location.search);
          if (updates.q !== undefined) {
            if (updates.q) next.set('q', updates.q);
            else next.delete('q');
          }
          if (updates.sub !== undefined) {
            if (updates.sub) next.set('sub', updates.sub);
            else next.delete('sub');
          }
          const qs = next.toString();
          const target = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
          if (`${window.location.pathname}${window.location.search}` !== target) {
            window.history.replaceState({}, '', target);
            setLocationSearch(qs ? `?${qs}` : '');
          }
        }}
      />
    );
  }

  if (route.view === 'storefront') {
    return (
      <PublicStorefrontPage
        slug={route.slug}
        onNavigateHome={() => navigateRoute('/')}
        onNavigateDirectory={() => navigateRoute('/shops')}
        onNavigatePortal={() => navigateRoute(user ? '/dashboard' : '/login')}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0] text-[#13221B]">
      <Navbar onNavigate={navigateToSection} onNavigateRoute={navigateRoute} />

      <main className="flex-1">
        <HeroSection
          onGetStarted={() => navigateToSection('contact')}
          onExploreDemo={() => navigateToSection('demo-shop')}
          onBrowseShops={() => navigateRoute('/shops')}
          onOpenPortal={() => navigateRoute(user ? '/dashboard' : '/register')}
        />

        <CategoryShowcaseSection
          onOpenCategory={(slug) => navigateRoute(`/category/${encodeURIComponent(slug)}`)}
          onViewAllCategories={() => navigateRoute('/categories')}
        />

        <FeaturedShopsSection
          onOpenStorefront={(slug) => navigateRoute(`/shop/${encodeURIComponent(slug)}`)}
          onViewAllShops={() => navigateRoute('/shops')}
          onViewFeatured={() => navigateRoute('/shops?view=featured')}
        />

        <MarketplaceSection
          onOpenStorefront={(slug) => navigateRoute(`/shop/${encodeURIComponent(slug)}`)}
          onBrowseAllShops={() => navigateRoute('/shops')}
          onSearchMarketplace={(q) =>
            navigateRoute(q ? `/shops?tab=products&q=${encodeURIComponent(q)}` : '/shops?tab=products')
          }
          onOpenPortal={() => navigateRoute(user ? '/dashboard' : '/register')}
          onExploreDemo={() => navigateToSection('demo-shop')}
        />

        <WhyOnlineAndProcess />

        <ServicesSection onSelectService={handleSelectServiceOrPlan} />

        <DemoShopSection
          cartItems={cartItems}
          sellerWhatsApp={sellerWhatsApp}
          onChangeSellerWhatsApp={setSellerWhatsApp}
          onAddToCart={handleAddToCart}
          onOpenCart={() => setIsCartOpen(true)}
        />

        <TestimonialsAndPricing onSelectPlan={handleSelectServiceOrPlan} />

        <ContactSection
          preselectedService={preselectedService}
          sellerWhatsApp={sellerWhatsApp}
          onChangeSellerWhatsApp={setSellerWhatsApp}
        />
      </main>

      <Footer onNavigate={navigateToSection} onNavigateRoute={navigateRoute} />

      {bagNotice && !isCartOpen && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-40 max-w-sm rounded-xl bg-[#0F2E22] text-[#FAF7F0] px-4 py-3 shadow-lg border border-[#C59B48]/40 flex items-center gap-3"
        >
          <ShoppingBag className="w-4 h-4 text-[#E5C88B] shrink-0" />
          <span className="text-xs sm:text-sm font-medium truncate">{bagNotice}</span>
          <button
            type="button"
            onClick={() => {
              setBagNotice(null);
              setIsCartOpen(true);
            }}
            className="text-xs font-semibold text-[#E5C88B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Bag
          </button>
          <button
            type="button"
            onClick={() => setBagNotice(null)}
            aria-label="Dismiss bag notification"
            className="text-[#D8E2DC] hover:text-white p-0.5 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <CartDrawer
        open={isCartOpen}
        items={cartItems}
        sellerWhatsApp={sellerWhatsApp}
        onChangeSellerWhatsApp={setSellerWhatsApp}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
      />
    </div>
  );
}
