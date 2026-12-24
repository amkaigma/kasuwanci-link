import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  Phone,
  Plus,
  Search,
  Share2,
  ShoppingBag,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createPublicStoreOrder,
  fetchPublicBusinessProducts,
  fetchShopForStorefront,
  MAX_ORDER_LINE_ITEMS,
} from '../services/platformService';
import type { BusinessProduct, ShopProfile } from '../types/store';
import {
  buildWhatsAppUrl,
  formatNaira,
  isValidWhatsAppNumber,
  safeSaveLocalStorage,
} from '../utils/formatters';
import { BrandMark } from './BrandMark';
import {
  OpeningStatusInline,
  StorefrontCoverImage,
  StorefrontLogo,
  StorefrontProductImage,
} from './StorefrontShared';

interface PublicStorefrontPageProps {
  slug: string;
  onNavigateHome: () => void;
  onNavigateDirectory: () => void;
  onNavigatePortal: () => void;
}

interface StoreCartItem {
  productId: string;
  name: string;
  price: number;
  size: string;
  quantity: number;
  imageUrl?: string;
}

function safeHttpUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed) || trimmed.startsWith('//')) {
    return null;
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeCartSlug(slug: string): string {
  return slug.toLowerCase().trim();
}

function loadStoreCart(slug: string): StoreCartItem[] {
  try {
    const raw = window.localStorage.getItem(`kasuwanci_shop_cart_${normalizeCartSlug(slug)}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoreCartItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.productId === 'string' &&
        typeof item.name === 'string' &&
        typeof item.size === 'string' &&
        typeof item.price === 'number' &&
        Number.isFinite(item.price) &&
        typeof item.quantity === 'number' &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

function buildBusinessOrderMessage(params: {
  businessName: string;
  orderNumber?: string;
  items: StoreCartItem[];
  subtotal: number;
  customerName: string;
  customerPhone: string;
  deliveryLocation: string;
  notes: string;
}): string {
  const {
    businessName,
    orderNumber,
    items,
    subtotal,
    customerName,
    customerPhone,
    deliveryLocation,
    notes,
  } = params;

  const lines = [
    `Hello ${businessName}, I would like to confirm my order${orderNumber ? ` (${orderNumber})` : ''}:`,
    '',
  ];

  items.forEach((item, index) => {
    lines.push(
      `${index + 1}. ${item.name} (${item.size}) x ${item.quantity} — ${formatNaira(
        item.price * item.quantity
      )}`
    );
  });

  lines.push('');
  lines.push(`Order Subtotal: ${formatNaira(subtotal)}`);
  lines.push(`Customer Name: ${customerName}`);
  lines.push(`Phone: ${customerPhone}`);
  if (deliveryLocation.trim()) {
    lines.push(`Delivery Location: ${deliveryLocation.trim()}`);
  }
  if (notes.trim()) {
    lines.push(`Notes: ${notes.trim()}`);
  }
  lines.push('');
  lines.push('Please confirm availability and delivery details. Thank you.');
  return lines.join('\n');
}

export function PublicStorefrontPage({
  slug,
  onNavigateHome,
  onNavigateDirectory,
  onNavigatePortal,
}: PublicStorefrontPageProps) {
  const { user, isSuperAdmin } = useAuth();
  const [business, setBusiness] = useState<ShopProfile | null>(null);
  const [statusReason, setStatusReason] = useState<string>('');
  const [products, setProducts] = useState<BusinessProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedProduct, setSelectedProduct] = useState<BusinessProduct | null>(null);
  const [modalSize, setModalSize] = useState('Standard');
  const [modalQty, setModalQty] = useState(1);

  const [cartItems, setCartItems] = useState<StoreCartItem[]>(() => loadStoreCart(slug));
  const [isBagOpen, setIsBagOpen] = useState(false);

  // Checkout state inside bag drawer
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [confirmedReceipt, setConfirmedReceipt] = useState<{
    orderNumber: string;
    message: string;
    subtotal: number;
  } | null>(null);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [copiedShopLink, setCopiedShopLink] = useState(false);
  const checkoutKeyRef = useRef<string>('');

  const cartSignature = useMemo(
    () =>
      cartItems
        .map((item) => `${item.productId}:${item.size}:${item.quantity}:${item.price}`)
        .join('|'),
    [cartItems]
  );

  useEffect(() => {
    checkoutKeyRef.current = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }, [slug, cartSignature, customerPhone]);

  useEffect(() => {
    setCartItems(loadStoreCart(slug));
    setConfirmedReceipt(null);
  }, [slug]);

  useEffect(() => {
    safeSaveLocalStorage(`kasuwanci_shop_cart_${normalizeCartSlug(slug)}`, cartItems);
  }, [slug, cartItems]);

  const loadStorefront = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setStatusReason('');
    try {
      const result = await fetchShopForStorefront(slug);
      if (!result.shop) {
        setBusiness(null);
        setProducts([]);
        if (result.unavailableReason) {
          setLoadError(result.unavailableReason);
        }
        return;
      }
      setBusiness(result.shop);
      setStatusReason(result.statusReason || '');
      const prodList = await fetchPublicBusinessProducts(result.shop.businessId);
      setProducts(prodList);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'This storefront could not be loaded or is currently private.'
      );
      setBusiness(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadStorefront();
  }, [loadStorefront]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category).filter(Boolean)));
    return ['All', ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
      const matchesSearch =
        q.length === 0 ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, searchQuery, selectedCategory]);

  const totalBagCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const openProductModal = (product: BusinessProduct) => {
    setSelectedProduct(product);
    const defaultSize =
      product.sizes && product.sizes.length > 0 ? product.sizes[0] : 'Standard';
    setModalSize(defaultSize);
    setModalQty(1);
  };

  const handleAddToCart = (product: BusinessProduct, size: string, quantity: number) => {
    if (!product.isAvailable) return;
    setConfirmedReceipt(null);
    const safeAddQty = Math.max(1, Math.min(99, Math.round(quantity)));
    setCartItems((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === product.productId && item.size === size
      );
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx
            ? { ...item, quantity: Math.min(99, item.quantity + safeAddQty) }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: product.productId,
          name: product.name,
          price: product.price,
          size,
          quantity: safeAddQty,
          imageUrl: product.imageUrl,
        },
      ];
    });
  };

  const handleUpdateQty = (productId: string, size: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.size === size
            ? { ...item, quantity: Math.min(99, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string, size: string) => {
    setCartItems((prev) =>
      prev.filter((item) => !(item.productId === productId && item.size === size))
    );
  };

  const handlePlaceOrder = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!business) return;
    setCheckoutError('');

    if (!business.isPubliclyVisible) {
      setCheckoutError(
        'Orders are disabled in Private Preview Mode until this storefront is approved and published.'
      );
      return;
    }

    const cleanName = customerName.trim();
    const cleanPhone = customerPhone.trim();

    if (cleanName.length < 2) {
      setCheckoutError('Please enter your name (at least 2 characters).');
      return;
    }
    if (cleanPhone.length < 7) {
      setCheckoutError('Please enter a valid phone number so the seller can reach you.');
      return;
    }
    if (cartItems.length === 0) {
      setCheckoutError('Your shopping bag is empty.');
      return;
    }
    if (cartItems.length > MAX_ORDER_LINE_ITEMS) {
      setCheckoutError(
        `Please submit up to ${MAX_ORDER_LINE_ITEMS} items per order so every price can be verified against the store database.`
      );
      return;
    }

    if (!checkoutKeyRef.current) {
      checkoutKeyRef.current = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    }

    setSubmittingOrder(true);
    try {
      const verified = await createPublicStoreOrder(business.businessId, business.tenantId, {
        customerName: cleanName,
        customerPhone: cleanPhone,
        deliveryLocation: deliveryLocation.trim(),
        notes: orderNotes.trim(),
        items: cartItems.map((item) => ({
          productId: item.productId,
          name: item.name,
          size: item.size,
          price: item.price,
          quantity: item.quantity,
        })),
        idempotencyKey: checkoutKeyRef.current,
      });

      const verifiedCartItems: StoreCartItem[] = verified.items.map((item) => ({
        productId: item.productId,
        name: item.name,
        price: item.price,
        size: item.size || 'Standard',
        quantity: item.quantity,
      }));

      const message = buildBusinessOrderMessage({
        businessName: business.name,
        orderNumber: verified.orderNumber,
        items: verifiedCartItems,
        subtotal: verified.subtotal,
        customerName: cleanName,
        customerPhone: cleanPhone,
        deliveryLocation: deliveryLocation.trim(),
        notes: orderNotes.trim(),
      });

      setConfirmedReceipt({
        orderNumber: verified.orderNumber,
        message,
        subtotal: verified.subtotal,
      });
      setCartItems([]);
      checkoutKeyRef.current = '';
    } catch (error) {
      setCheckoutError(
        error instanceof Error
          ? error.message
          : 'Could not submit your order right now. Please try again.'
      );
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleCopyReceiptMessage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMessage(true);
      window.setTimeout(() => setCopiedMessage(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleShareShop = async () => {
    if (!business) return;
    const shareUrl = `${window.location.origin}/shop/${encodeURIComponent(business.slug || slug)}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${business.name} — Kasuwanci Link`,
          text: business.description || `Browse products from ${business.name} on Kasuwanci Link.`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShopLink(true);
      window.setTimeout(() => setCopiedShopLink(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-[#0F2E22]">
          <Loader2 className="w-5 h-5 animate-spin text-[#8A631D]" />
          Loading storefront...
        </div>
      </div>
    );
  }

  if (!business || loadError) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] text-[#13221B] flex flex-col">
        <header className="border-b border-[#0F2E22]/10 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <button type="button" onClick={onNavigateHome} className="cursor-pointer">
              <BrandMark />
            </button>
            <button
              type="button"
              onClick={onNavigateDirectory}
              className="min-h-10 px-4 py-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] rounded-lg cursor-pointer"
            >
              Browse Shops
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-white border border-[#0F2E22]/12 p-8 text-center space-y-4">
            <Store className="w-10 h-10 text-[#8A631D] mx-auto opacity-80" />
            <h1 className="font-display text-2xl font-semibold text-[#0F2E22]">
              Storefront Not Found
            </h1>
            <p className="text-sm text-[#475950] leading-relaxed">
              {loadError ||
                'This storefront does not exist or has not been published publicly by its owner yet.'}
            </p>
            <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={onNavigateDirectory}
                className="min-h-11 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
              >
                Explore Live Shops
              </button>
              <button
                type="button"
                onClick={onNavigatePortal}
                className="min-h-11 px-5 py-2.5 text-sm font-semibold text-[#0F2E22] bg-[#FAF7F0] border border-[#0F2E22]/20 rounded-lg cursor-pointer"
              >
                Owner Dashboard
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const canPreviewPrivate = Boolean(user && (user.uid === business.ownerId || isSuperAdmin));
  if (!business.isPubliclyVisible && !canPreviewPrivate) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] text-[#13221B] flex flex-col">
        <header className="border-b border-[#0F2E22]/10 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <button type="button" onClick={onNavigateHome} className="cursor-pointer">
              <BrandMark />
            </button>
            <button
              type="button"
              onClick={onNavigateDirectory}
              className="min-h-10 px-4 py-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] rounded-lg cursor-pointer"
            >
              Browse Shops
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-white border border-[#0F2E22]/12 p-8 text-center space-y-4">
            <Store className="w-10 h-10 text-[#8A631D] mx-auto opacity-80" />
            <h1 className="font-display text-2xl font-semibold text-[#0F2E22]">
              Storefront Currently Unavailable
            </h1>
            <p className="text-sm text-[#475950] leading-relaxed">
              This storefront is awaiting verification or has been taken offline. Explore other
              verified shops in the Kasuwanci Link directory.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={onNavigateDirectory}
                className="min-h-11 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
              >
                Explore Live Shops
              </button>
              <button
                type="button"
                onClick={onNavigatePortal}
                className="min-h-11 px-5 py-2.5 text-sm font-semibold text-[#0F2E22] bg-[#FAF7F0] border border-[#0F2E22]/20 rounded-lg cursor-pointer"
              >
                Owner Dashboard
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const isPrivatePreview = !business.isPubliclyVisible && canPreviewPrivate;
  const waValid = isValidWhatsAppNumber(business.whatsappNumber);
  const directChatHref = waValid
    ? buildWhatsAppUrl(
        business.whatsappNumber,
        `Hello ${business.name}, I visited your storefront on Kasuwanci Link and have a quick question.`
      )
    : '#';

  const socialLinks = [
    { label: 'Instagram', url: safeHttpUrl(business.instagramUrl) },
    { label: 'Facebook', url: safeHttpUrl(business.facebookUrl) },
    { label: 'TikTok', url: safeHttpUrl(business.tiktokUrl) },
    { label: 'Website', url: safeHttpUrl(business.websiteUrl) },
  ].filter((s): s is { label: string; url: string } => Boolean(s.url));

  const previewBannerCopy =
    business.businessStatus === 'pending'
      ? 'Private Preview Mode · Pending Super Admin Review. Only you and platform reviewers can view this shop. Public marketplace listing and new customer orders open automatically once approved.'
      : business.businessStatus === 'rejected'
        ? `Private Preview Mode · Application Rejected.${statusReason ? ` Reason: ${statusReason}` : ''} Update your profile details or contact Kasuwanci Link support.`
        : business.businessStatus === 'suspended'
          ? `Private Preview Mode · Storefront Suspended.${statusReason ? ` Reason: ${statusReason}` : ''} Public ordering and publishing are disabled.`
          : 'Draft Preview Mode · This storefront is approved, but "Publish Storefront Publicly" is currently turned off in your Business Profile.';

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#13221B] flex flex-col">
      {isPrivatePreview && (
        <div
          className={`text-xs px-4 py-2.5 text-center border-b ${
            business.businessStatus === 'rejected' || business.businessStatus === 'suspended'
              ? 'bg-[#7A271A] text-[#FAF7F0] border-[#F5C2B8]/30'
              : 'bg-[#0F2E22] text-[#FAF7F0] border-[#C59B48]/30'
          }`}
        >
          {previewBannerCopy}
        </div>
      )}

      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-[#FAF7F0]/95 backdrop-blur-sm border-b border-[#0F2E22]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onNavigateDirectory}
              className="min-h-10 inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#354B41] hover:text-[#0F2E22] cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">All Shops</span>
            </button>
            <span className="text-[#0F2E22]/20 hidden sm:inline">|</span>
            <button
              type="button"
              onClick={onNavigateHome}
              className="cursor-pointer whitespace-nowrap shrink-0"
              aria-label="Kasuwanci Link Home"
            >
              <BrandMark />
            </button>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsBagOpen(true)}
              className="min-h-11 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-4 h-4 text-[#E5C88B]" />
              <span>Bag</span>
              <span className="font-mono-num px-1.5 py-0.5 rounded bg-[#C59B48] text-[#0A2118] text-xs font-semibold">
                {totalBagCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8 sm:space-y-10 ${
          totalBagCount > 0 ? 'pb-24 md:pb-12' : ''
        }`}
      >
        {/* Business Storefront Cover Hero Card */}
        <section className="rounded-2xl bg-white border border-[#0F2E22]/12 overflow-hidden">
          <StorefrontCoverImage
            src={business.bannerUrl}
            alt={`${business.name} cover banner`}
            className="h-40 sm:h-52 lg:h-60"
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0A2118]/75 via-[#0A2118]/20 to-transparent"
            />
          </StorefrontCoverImage>

          <div className="p-5 sm:p-8 pt-0 sm:pt-0">
            <div className="-mt-10 sm:-mt-12 relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-5">
                <StorefrontLogo
                  src={business.logoUrl}
                  name={business.name}
                  sizeClass="w-20 h-20 sm:w-24 sm:h-24 text-2xl sm:text-3xl"
                  ringClass="border-4 border-white shadow-md"
                />

                <div className="space-y-1.5 pt-1 sm:pt-0 sm:pb-1">
                  <p className="text-xs text-[#5E6E66] flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold text-[#8A631D] uppercase tracking-wider">
                      {business.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <OpeningStatusInline
                      status={business.openingStatus}
                      hours={business.openingHours}
                    />
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F2E22] leading-tight [text-wrap:balance]">
                    {business.name}
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleShareShop()}
                  className="min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0F2E22] bg-[#FAF7F0] hover:bg-[#EDE6D6] border border-[#0F2E22]/20 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedShopLink ? (
                    <Check className="w-4 h-4 text-[#0F2E22]" />
                  ) : (
                    <Share2 className="w-4 h-4 text-[#8A631D]" />
                  )}
                  {copiedShopLink ? 'Link Copied' : 'Share Shop'}
                </button>

                {waValid && (
                  <a
                    href={directChatHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-11 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4 text-[#E5C88B]" />
                    Message Seller
                  </a>
                )}
              </div>
            </div>

            <div className="mt-5 pt-5 border-t border-[#0F2E22]/10 space-y-3 max-w-3xl">
              {business.description && (
                <p className="text-sm sm:text-base text-[#475950] leading-relaxed">
                  {business.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-[#354B41]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#8A631D] shrink-0" />
                  {business.storefrontAddress
                    ? `${business.storefrontAddress}, ${business.location}`
                    : business.location}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono-num">
                  <Phone className="w-4 h-4 text-[#8A631D] shrink-0" />
                  {business.storefrontPhone}
                </span>
              </div>

              {socialLinks.length > 0 && (
                <div className="pt-1 flex flex-wrap items-center gap-4">
                  {socialLinks.map((social) => (
                    <a
                      key={social.label}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2E22] hover:text-[#8A631D] underline underline-offset-4"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      {social.label}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Search & Filter */}
        <section className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="relative w-full lg:max-w-md">
              <Search className="w-4 h-4 text-[#5E6E66] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${business.name} products...`}
                aria-label="Search store products"
                className="w-full min-h-11 pl-10 pr-4 py-2 text-sm rounded-lg bg-white border border-[#0F2E22]/15 text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
              />
            </div>

            {categories.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {categories.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`min-h-10 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#0F2E22] text-[#FAF7F0]'
                          : 'bg-white text-[#354B41] border border-[#0F2E22]/12 hover:border-[#0F2E22]/35'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Product Grid */}
          {filteredProducts.length === 0 ? (
            <div className="p-12 rounded-2xl bg-white border border-[#0F2E22]/12 text-center space-y-3">
              <Package className="w-10 h-10 text-[#8A631D] mx-auto opacity-80" />
              <h2 className="font-display text-xl font-semibold text-[#0F2E22]">
                {products.length === 0
                  ? 'No Products Listed Yet'
                  : 'No Products Match Your Search'}
              </h2>
              <p className="text-sm text-[#475950] max-w-md mx-auto">
                {products.length === 0
                  ? `${business.name} is still adding items to this storefront. You can reach them directly on WhatsApp above.`
                  : 'Try another keyword or switch back to All categories.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredProducts.map((product) => {
                const defaultSize =
                  product.sizes && product.sizes.length > 0 ? product.sizes[0] : 'Standard';

                return (
                  <article
                    key={product.productId}
                    className="group rounded-xl bg-white border border-[#0F2E22]/12 overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => openProductModal(product)}
                        className="block w-full aspect-[4/3] bg-[#EFE9DC] overflow-hidden text-left cursor-pointer"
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
                          <span className="font-medium text-[#8A631D] truncate">
                            {product.category}
                          </span>
                          <span
                            className={`font-semibold shrink-0 ${
                              product.isAvailable ? 'text-[#0F2E22]' : 'text-[#7A271A]'
                            }`}
                          >
                            {product.isAvailable ? 'In Stock' : 'Out of Stock'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => openProductModal(product)}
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
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-3">
                      <span className="font-mono-num text-base font-semibold text-[#0F2E22]">
                        {formatNaira(product.price)}
                      </span>

                      <button
                        type="button"
                        disabled={!product.isAvailable}
                        onClick={() => {
                          handleAddToCart(product, defaultSize, 1);
                          setIsBagOpen(true);
                        }}
                        className="min-h-10 px-3.5 py-2 text-xs font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] disabled:bg-[#0F2E22]/35 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {product.isAvailable ? 'Add to Bag' : 'Unavailable'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A2118]/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-[#FAF7F0] border border-[#0F2E22]/15 overflow-hidden shadow-2xl max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="aspect-square md:aspect-auto bg-[#EFE9DC] min-h-[260px]">
                <StorefrontProductImage
                  src={selectedProduct.imageUrl}
                  alt={selectedProduct.name}
                  category={selectedProduct.category}
                />
              </div>

              <div className="p-6 flex flex-col justify-between space-y-5 bg-white">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-[#8A631D] uppercase tracking-wider">
                      {selectedProduct.category}
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(null)}
                      aria-label="Close product details"
                      className="w-8 h-8 rounded-lg text-[#0F2E22] hover:bg-[#FAF7F0] inline-flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <h2 className="font-display text-2xl font-semibold text-[#0F2E22]">
                    {selectedProduct.name}
                  </h2>

                  <p className="font-mono-num text-2xl font-semibold text-[#0F2E22]">
                    {formatNaira(selectedProduct.price)}
                  </p>

                  <p className="text-sm text-[#475950] leading-relaxed">
                    {selectedProduct.description ||
                      'Contact the business owner via WhatsApp for additional sizing or material questions.'}
                  </p>

                  {selectedProduct.sizes && selectedProduct.sizes.length > 0 && (
                    <div className="pt-2">
                      <p className="text-xs font-semibold text-[#0F2E22] mb-2">Select Option / Size</p>
                      <div className="flex flex-wrap gap-2">
                        {selectedProduct.sizes.map((size) => (
                          <button
                            key={size}
                            type="button"
                            onClick={() => setModalSize(size)}
                            className={`min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                              modalSize === size
                                ? 'bg-[#0F2E22] text-[#FAF7F0] border-[#0F2E22]'
                                : 'bg-[#FAF7F0] text-[#354B41] border-[#0F2E22]/15'
                            }`}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-2">
                    <p className="text-xs font-semibold text-[#0F2E22] mb-2">Quantity</p>
                    <div className="inline-flex items-center border border-[#0F2E22]/20 rounded-lg bg-[#FAF7F0]">
                      <button
                        type="button"
                        onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                        aria-label="Decrease quantity"
                        className="w-9 h-9 inline-flex items-center justify-center text-[#0F2E22] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center font-mono-num text-sm font-semibold">
                        {modalQty}
                      </span>
                      <button
                        type="button"
                        onClick={() => setModalQty((q) => Math.min(99, q + 1))}
                        aria-label="Increase quantity"
                        className="w-9 h-9 inline-flex items-center justify-center text-[#0F2E22] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!selectedProduct.isAvailable}
                  onClick={() => {
                    handleAddToCart(selectedProduct, modalSize, modalQty);
                    setSelectedProduct(null);
                    setIsBagOpen(true);
                  }}
                  className="min-h-12 w-full px-5 py-3 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] disabled:bg-[#0F2E22]/40 rounded-lg cursor-pointer"
                >
                  {selectedProduct.isAvailable
                    ? `Add to Bag · ${formatNaira(selectedProduct.price * modalQty)}`
                    : 'Currently Out of Stock'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Storefront Shopping Bag & Order Checkout Drawer */}
      {isBagOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#0A2118]/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Bag"
          onClick={() => setIsBagOpen(false)}
        >
          <aside
            className="w-full max-w-md h-full bg-[#FAF7F0] border-l border-[#0F2E22]/15 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-white border-b border-[#0F2E22]/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#0F2E22]" />
                <h2 className="font-display text-xl font-semibold text-[#0F2E22]">
                  {business.name} Bag ({totalBagCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsBagOpen(false)}
                aria-label="Close bag"
                className="w-10 h-10 rounded-lg text-[#0F2E22] hover:bg-[#FAF7F0] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {confirmedReceipt ? (
                <div className="p-6 rounded-2xl bg-white border border-[#0F2E22]/15 space-y-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-[#0F2E22] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-[#8A631D] uppercase tracking-wider">
                        Order Recorded · {confirmedReceipt.orderNumber}
                      </p>
                      <h3 className="mt-1 font-display text-xl font-semibold text-[#0F2E22]">
                        Send Your Order to {business.name}
                      </h3>
                      <p className="mt-1.5 text-sm text-[#475950] leading-relaxed">
                        Your order has been logged in the seller&apos;s dashboard. Tap below to send
                        the full order summary directly on WhatsApp.
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#FAF7F0] border border-[#0F2E22]/10">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-[#0F2E22]">Order Message</span>
                      <button
                        type="button"
                        onClick={() => void handleCopyReceiptMessage(confirmedReceipt.message)}
                        className="text-xs font-semibold text-[#0F2E22] hover:text-[#8A631D] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedMessage ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="text-xs text-[#354B41] whitespace-pre-wrap font-sans leading-relaxed max-h-48 overflow-y-auto">
                      {confirmedReceipt.message}
                    </pre>
                  </div>

                  {waValid && (
                    <a
                      href={buildWhatsAppUrl(business.whatsappNumber, confirmedReceipt.message)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-12 w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors"
                    >
                      <MessageCircle className="w-4 h-4 text-[#E5C88B]" />
                      Send Order on WhatsApp
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setConfirmedReceipt(null);
                      setIsBagOpen(false);
                    }}
                    className="min-h-10 w-full text-xs font-semibold text-[#0F2E22] hover:underline cursor-pointer"
                  >
                    Continue Browsing {business.name}
                  </button>
                </div>
              ) : cartItems.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <ShoppingBag className="w-10 h-10 text-[#8A631D] mx-auto opacity-75" />
                  <p className="font-display text-xl font-semibold text-[#0F2E22]">
                    Your bag is empty
                  </p>
                  <p className="text-sm text-[#475950] max-w-xs mx-auto">
                    Add items from {business.name} to submit an order and open WhatsApp checkout.
                  </p>
                </div>
              ) : (
                <>
                  <div className="p-3 rounded-xl bg-[#EDE6D6]/55 border border-[#0F2E22]/10 text-xs text-[#354B41]">
                    Single-store bag: items here belong exclusively to{' '}
                    <span className="font-semibold text-[#0F2E22]">{business.name}</span> and are
                    never mixed with other shops.
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#5E6E66]">
                      Selected Items ({totalBagCount})
                    </span>
                    <button
                      type="button"
                      onClick={() => setCartItems([])}
                      className="text-xs font-medium text-[#7A271A] hover:underline cursor-pointer"
                    >
                      Clear Bag
                    </button>
                  </div>

                  <ul className="space-y-3">
                    {cartItems.map((item) => (
                      <li
                        key={`${item.productId}-${item.size}`}
                        className="p-3.5 rounded-xl bg-white border border-[#0F2E22]/10 flex gap-3.5"
                      >
                        <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#EFE9DC] shrink-0 flex items-center justify-center">
                          <StorefrontProductImage src={item.imageUrl} alt={item.name} />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-semibold text-[#0F2E22] truncate">
                              {item.name}
                            </h3>
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.productId, item.size)}
                              aria-label={`Remove ${item.name}`}
                              className="text-[#6B7A72] hover:text-[#7A271A] p-1 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <p className="text-xs text-[#6B7A72]">
                            Option: {item.size} · {formatNaira(item.price)}
                          </p>
                          <div className="mt-2.5 flex items-center justify-between">
                            <div className="inline-flex items-center border border-[#0F2E22]/15 rounded-lg bg-[#FAF7F0]">
                              <button
                                type="button"
                                onClick={() => handleUpdateQty(item.productId, item.size, -1)}
                                className="w-8 h-8 inline-flex items-center justify-center cursor-pointer"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-7 text-center font-mono-num text-xs font-semibold">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleUpdateQty(item.productId, item.size, 1)}
                                className="w-8 h-8 inline-flex items-center justify-center cursor-pointer"
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <span className="font-mono-num text-sm font-semibold text-[#0F2E22]">
                              {formatNaira(item.price * item.quantity)}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Checkout Form */}
                  <form
                    id="storefront-checkout-form"
                    onSubmit={handlePlaceOrder}
                    noValidate
                    className="p-4 rounded-xl bg-white border border-[#0F2E22]/10 space-y-3"
                  >
                    <p className="text-xs font-semibold text-[#0F2E22] uppercase tracking-wider">
                      Customer Delivery Details
                    </p>

                    {checkoutError && (
                      <p role="alert" className="text-xs text-[#7A271A] bg-[#FDF2F0] p-2.5 rounded-lg">
                        {checkoutError}
                      </p>
                    )}

                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Your full name *"
                      className="w-full min-h-10 px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 focus:outline-none focus:border-[#0F2E22]"
                    />
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Phone / WhatsApp number *"
                      className="w-full min-h-10 px-3 py-2 text-sm font-mono-num rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 focus:outline-none focus:border-[#0F2E22]"
                    />
                    <input
                      type="text"
                      value={deliveryLocation}
                      onChange={(e) => setDeliveryLocation(e.target.value)}
                      placeholder="Delivery area (e.g. Jimeta, Yola)"
                      className="w-full min-h-10 px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 focus:outline-none focus:border-[#0F2E22]"
                    />
                    <textarea
                      rows={2}
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="Optional delivery or sizing notes"
                      className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF7F0] border border-[#0F2E22]/20 focus:outline-none focus:border-[#0F2E22] resize-y"
                    />
                  </form>
                </>
              )}
            </div>

            {cartItems.length > 0 && !confirmedReceipt && (
              <div className="p-5 bg-white border-t border-[#0F2E22]/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-[#475950]">Subtotal</span>
                  <span className="font-mono-num text-xl font-semibold text-[#0F2E22]">
                    {formatNaira(subtotal)}
                  </span>
                </div>

                {!business.isPubliclyVisible && (
                  <p className="text-xs text-[#7A271A] bg-[#FDF2F0] p-2.5 rounded-lg">
                    Checkout is disabled during Private Preview ({business.businessStatus}).
                  </p>
                )}

                {business.isPubliclyVisible && business.openingStatus === 'closed' && (
                  <p className="text-xs text-[#5C3A0B] bg-[#FEF8EC] border border-[#C59B48]/35 p-2.5 rounded-lg">
                    This store is currently marked <strong>Temporarily Closed</strong>. You can
                    still submit an order request and confirm delivery time on WhatsApp.
                  </p>
                )}

                <p className="text-[11px] text-[#5E6E66]">
                  No online payment is charged here. Prices are checked against the store catalogue
                  and confirmed directly via WhatsApp.
                </p>

                <button
                  type="submit"
                  form="storefront-checkout-form"
                  disabled={submittingOrder || !business.isPubliclyVisible}
                  className="min-h-12 w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] disabled:opacity-50 disabled:cursor-not-allowed rounded-lg cursor-pointer"
                >
                  {submittingOrder ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <MessageCircle className="w-4 h-4 text-[#E5C88B]" />
                  )}
                  {business.isPubliclyVisible
                    ? 'Place Order & Prepare WhatsApp'
                    : 'Ordering Disabled in Preview'}
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Compact Mobile Bottom Bag Bar (<= 15% viewport height) */}
      {totalBagCount > 0 && !isBagOpen && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0F2E22] text-[#FAF7F0] border-t border-[#C59B48]/35 px-4 h-14 flex items-center justify-between gap-3 shadow-lg">
          <div className="min-w-0">
            <p className="text-[11px] text-[#E5C88B] leading-tight">
              {totalBagCount} {totalBagCount === 1 ? 'item' : 'items'} in bag
            </p>
            <p className="font-mono-num text-sm font-semibold leading-tight truncate">
              {formatNaira(subtotal)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsBagOpen(true)}
            className="min-h-10 px-4 py-1.5 text-xs font-semibold bg-[#C59B48] text-[#0A2118] rounded-lg inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            View Bag
          </button>
        </div>
      )}
    </div>
  );
}
