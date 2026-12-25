import { useEffect, useState } from 'react';
import { Check, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import type { Product } from '../types/store';
import { formatNaira } from '../utils/formatters';
import { ProductArtwork } from './ProductArtwork';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, size: string, quantity: number) => void;
}

export function ProductDetailModal({
  product,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (product) {
      setSelectedSize(product.sizes[0] ?? 'One Size');
      setQuantity(1);
      setJustAdded(false);
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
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
  }, [product, onClose]);

  if (!product) return null;

  const handleAdd = () => {
    onAddToCart(product, selectedSize || product.sizes[0], quantity);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A2118]/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#FAF7F0] border border-[#0F2E22]/15 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-4 right-4 z-10 w-10 h-10 rounded-lg bg-white/90 hover:bg-white text-[#0F2E22] border border-[#0F2E22]/15 inline-flex items-center justify-center cursor-pointer transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Left Visual */}
          <div className="aspect-[4/3] md:aspect-auto md:min-h-[420px] bg-[#F6F1E6]">
            <ProductArtwork
              name={product.name}
              imageUrl={product.imageUrl}
              imagePosition={product.imagePosition}
              variant={product.artworkVariant}
              accentTone={product.accentTone}
              secondaryTone={product.secondaryTone}
            />
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="p-6 sm:p-8 flex flex-col justify-between bg-white">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#6B7A72]">
                <span>{product.category}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#8A631D] font-medium">{product.availability}</span>
              </div>

              <h3
                id="pdp-title"
                className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#0F2E22] leading-tight"
              >
                {product.name}
              </h3>

              <p className="mt-3 font-mono-num text-2xl font-semibold text-[#0F2E22]">
                {formatNaira(product.price)}
              </p>

              <p className="mt-4 text-sm sm:text-base text-[#3B4E45] leading-relaxed">
                {product.fullDescription}
              </p>

              <p className="mt-3 text-xs text-[#5E6E66] border-t border-[#0F2E22]/10 pt-3">
                {product.fabricNote}
              </p>

              {/* Size Selection */}
              <div className="mt-6">
                <span className="block text-xs font-semibold text-[#0F2E22] uppercase tracking-wide mb-2.5">
                  Select Size / Fit
                </span>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => {
                    const active = selectedSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`min-h-10 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#0F2E22] text-[#FAF7F0] border-[#0F2E22]'
                            : 'bg-[#FAF7F0] text-[#0F2E22] border-[#0F2E22]/18 hover:border-[#0F2E22]'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Quantity & Add CTA */}
            <div className="mt-8 pt-5 border-t border-[#0F2E22]/10 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="inline-flex items-center justify-between border border-[#0F2E22]/20 rounded-lg bg-[#FAF7F0] px-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-10 inline-flex items-center justify-center text-[#0F2E22] hover:bg-[#0F2E22]/5 rounded-md cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-9 text-center font-mono-num text-sm font-semibold text-[#0F2E22]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                  aria-label="Increase quantity"
                  className="w-10 h-10 inline-flex items-center justify-center text-[#0F2E22] hover:bg-[#0F2E22]/5 rounded-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                className="flex-1 min-h-11 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors cursor-pointer"
              >
                {justAdded ? (
                  <>
                    <Check className="w-4 h-4 text-[#E5C88B]" />
                    Added to Bag
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    Add to Bag · {formatNaira(product.price * quantity)}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
