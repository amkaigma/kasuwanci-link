import { useEffect, useState } from 'react';
import { Check, Copy, MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem } from '../types/store';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  DEFAULT_DEMO_WHATSAPP_PLACEHOLDER,
  formatNaira,
  isValidWhatsAppNumber,
} from '../utils/formatters';
import { ProductArtwork } from './ProductArtwork';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  sellerWhatsApp: string;
  onChangeSellerWhatsApp: (value: string) => void;
  onClose: () => void;
  onUpdateQuantity: (productId: string, size: string, delta: number) => void;
  onRemoveItem: (productId: string, size: string) => void;
  onClearCart: () => void;
}

export function CartDrawer({
  open,
  items,
  sellerWhatsApp,
  onChangeSellerWhatsApp,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [deliveryArea, setDeliveryArea] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const orderMessage = buildWhatsAppOrderMessage({
    items,
    subtotal,
    customerName,
    deliveryArea,
  });

  const numberIsValid = isValidWhatsAppNumber(sellerWhatsApp);
  const isDefaultPlaceholder =
    sellerWhatsApp.replace(/\D/g, '') === DEFAULT_DEMO_WHATSAPP_PLACEHOLDER;
  const whatsappHref = numberIsValid
    ? buildWhatsAppUrl(sellerWhatsApp, orderMessage)
    : '#';

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(orderMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0A2118]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md h-full bg-[#FAF7F0] border-l border-[#0F2E22]/15 flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-[#0F2E22]/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#0F2E22]" />
            <h2 id="cart-drawer-title" className="font-display text-xl font-semibold text-[#0F2E22]">
              Shopping Bag ({totalCount})
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="w-10 h-10 rounded-lg text-[#0F2E22] hover:bg-[#0F2E22]/5 inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {items.length === 0 ? (
            <div className="py-16 text-center">
              <ShoppingBag className="w-10 h-10 text-[#8A631D] mx-auto opacity-75" />
              <p className="mt-4 font-display text-xl font-semibold text-[#0F2E22]">
                Your bag is empty
              </p>
              <p className="mt-2 text-sm text-[#475950] max-w-xs mx-auto">
                Add items from our Yola sample fashion catalogue to test live quantity updates and
                WhatsApp order checkout.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 min-h-11 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg cursor-pointer"
              >
                Browse Demo Store
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#5E6E66]">
                  Selected Items ({totalCount})
                </span>
                <button
                  type="button"
                  onClick={onClearCart}
                  className="text-xs font-medium text-[#7A3B2E] hover:underline cursor-pointer"
                >
                  Clear Bag
                </button>
              </div>

              <ul className="space-y-3">
                {items.map((item) => (
                  <li
                    key={`${item.productId}-${item.size}`}
                    className="p-3.5 rounded-xl bg-white border border-[#0F2E22]/10 flex gap-3.5"
                  >
                    <div className="w-20 h-20 rounded-lg overflow-hidden shrink-0 bg-[#EFE9DC]">
                      <ProductArtwork
                        name={item.name}
                        imageUrl={item.imageUrl}
                        variant={item.artworkVariant ?? 'photo'}
                        accentTone={item.accentTone ?? '#0F2E22'}
                        secondaryTone={item.secondaryTone ?? '#C59B48'}
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#0F2E22] leading-snug truncate">
                          {item.name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.productId, item.size)}
                          aria-label={`Remove ${item.name} from bag`}
                          className="text-[#6B7A72] hover:text-[#7A3B2E] p-1 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <p className="mt-0.5 text-xs text-[#6B7A72]">
                        Size: {item.size} · {formatNaira(item.price)}
                      </p>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center border border-[#0F2E22]/15 rounded-lg bg-[#FAF7F0]">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.productId, item.size, -1)}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="w-8 h-8 inline-flex items-center justify-center text-[#0F2E22] hover:bg-[#0F2E22]/5 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center font-mono-num text-xs font-semibold text-[#0F2E22]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.productId, item.size, 1)}
                            aria-label={`Increase quantity of ${item.name}`}
                            className="w-8 h-8 inline-flex items-center justify-center text-[#0F2E22] hover:bg-[#0F2E22]/5 cursor-pointer"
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

              {/* Customer Optional Details */}
              <div className="p-4 rounded-xl bg-white border border-[#0F2E22]/10 space-y-3">
                <p className="text-xs font-semibold text-[#0F2E22] uppercase tracking-wide">
                  Buyer Details (Optional for Order Message)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your name"
                    aria-label="Buyer name"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#0F2E22]/20 bg-[#FAF7F0] text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
                  />
                  <input
                    type="text"
                    value={deliveryArea}
                    onChange={(e) => setDeliveryArea(e.target.value)}
                    placeholder="Area (e.g. Jimeta)"
                    aria-label="Delivery area"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#0F2E22]/20 bg-[#FAF7F0] text-[#13221B] placeholder:text-[#6B7A72] focus:outline-none focus:border-[#0F2E22]"
                  />
                </div>
              </div>

              {/* Configurable Demo Seller WhatsApp Number */}
              <div className="p-4 rounded-xl bg-white border border-[#0F2E22]/10 space-y-2">
                <label
                  htmlFor="seller-whatsapp-input"
                  className="block text-xs font-semibold text-[#0F2E22] uppercase tracking-wide"
                >
                  Configurable Seller WhatsApp Number
                </label>
                <input
                  id="seller-whatsapp-input"
                  type="tel"
                  value={sellerWhatsApp}
                  onChange={(e) => onChangeSellerWhatsApp(e.target.value)}
                  placeholder="e.g. 2348012345678"
                  className="w-full px-3 py-2 font-mono-num text-sm rounded-lg border border-[#0F2E22]/20 bg-[#FAF7F0] text-[#13221B] focus:outline-none focus:border-[#0F2E22]"
                />
                <p className="text-xs text-[#5E6E66] leading-relaxed">
                  {isDefaultPlaceholder
                    ? 'Placeholder demo number active (2348000000000). Replace it with your own WhatsApp number in international format to test receiving this order.'
                    : numberIsValid
                    ? 'Custom seller number configured. Checkout opens WhatsApp with this recipient.'
                    : 'Enter 10–15 digits in international format (e.g., 23480...).'}
                </p>
              </div>

              {/* Order Preview */}
              <div className="p-4 rounded-xl bg-[#F2ECE0] border border-[#0F2E22]/10">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#0F2E22]">
                    WhatsApp Message Preview
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2E22] hover:text-[#8A631D] cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Text
                      </>
                    )}
                  </button>
                </div>
                <pre className="text-xs text-[#354B41] whitespace-pre-wrap font-sans leading-relaxed max-h-36 overflow-y-auto">
                  {orderMessage}
                </pre>
              </div>
            </>
          )}
        </div>

        {/* Footer Totals & Checkout CTA */}
        {items.length > 0 && (
          <div className="p-5 bg-white border-t border-[#0F2E22]/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#475950]">Subtotal</span>
              <span className="font-mono-num text-xl font-semibold text-[#0F2E22]">
                {formatNaira(subtotal)}
              </span>
            </div>

            {numberIsValid ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-12 w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#E5C88B]" />
                Checkout via WhatsApp
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="min-h-12 w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#FAF7F0]/70 bg-[#0F2E22]/45 rounded-lg cursor-not-allowed"
              >
                Enter a Valid Seller Number Above
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
