import { useCallback, useEffect, useState } from 'react';
import { CartDrawer } from './components/CartDrawer';
import { ContactSection } from './components/ContactSection';
import { DemoShopSection } from './components/DemoShopSection';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { Navbar } from './components/Navbar';
import { ServicesSection } from './components/ServicesSection';
import { TestimonialsAndPricing } from './components/TestimonialsAndPricing';
import { WhyOnlineAndProcess } from './components/WhyOnlineAndProcess';
import type { CartItem, Product } from './types/store';
import {
  DEFAULT_DEMO_WHATSAPP_PLACEHOLDER,
  safeLoadLocalStorage,
  safeSaveLocalStorage,
} from './utils/formatters';

const CART_STORAGE_KEY = 'kasuwanci_link_demo_cart_v1';
const WHATSAPP_STORAGE_KEY = 'kasuwanci_link_seller_wa_v1';

export default function App() {
  const [cartItems, setCartItems] = useState<CartItem[]>(() =>
    safeLoadLocalStorage<CartItem[]>(CART_STORAGE_KEY, [])
  );
  const [sellerWhatsApp, setSellerWhatsApp] = useState<string>(() =>
    safeLoadLocalStorage<string>(WHATSAPP_STORAGE_KEY, DEFAULT_DEMO_WHATSAPP_PLACEHOLDER)
  );
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [preselectedService, setPreselectedService] = useState('');

  useEffect(() => {
    safeSaveLocalStorage(CART_STORAGE_KEY, cartItems);
  }, [cartItems]);

  useEffect(() => {
    safeSaveLocalStorage(WHATSAPP_STORAGE_KEY, sellerWhatsApp);
  }, [sellerWhatsApp]);

  const navigateToSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleSelectServiceOrPlan = useCallback(
    (serviceOption: string) => {
      setPreselectedService(serviceOption);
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

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0] text-[#13221B]">
      <Navbar onNavigate={navigateToSection} />

      <main className="flex-1">
        <HeroSection
          onGetStarted={() => navigateToSection('contact')}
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

      <Footer onNavigate={navigateToSection} />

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
