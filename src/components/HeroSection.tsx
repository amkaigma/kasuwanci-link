import { ArrowRight, Store } from 'lucide-react';
import { motion } from 'motion/react';
import { HERO_IMAGE_URL } from '../data/catalog';

interface HeroSectionProps {
  onGetStarted: () => void;
  onExploreDemo: () => void;
  onBrowseShops: () => void;
  onOpenPortal: () => void;
}

export function HeroSection({
  onGetStarted,
  onExploreDemo,
  onBrowseShops,
  onOpenPortal,
}: HeroSectionProps) {
  return (
    <section
      id="home"
      className="relative pt-10 pb-14 lg:pt-16 lg:pb-20 border-b border-[#0F2E22]/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Copy Column */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center"
          >
            <p className="text-xs sm:text-sm font-medium tracking-wide text-[#8A631D] mb-4">
              Yola &amp; Adamawa State, Nigeria · Digital Business Platform
            </p>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold text-[#0F2E22] leading-[1.08] tracking-tight text-balance">
              Take Your Business Online. Reach More Customers.
            </h1>

            <p className="mt-6 text-base sm:text-lg text-[#3B4E45] leading-relaxed max-w-xl">
              Kasuwanci Link helps small businesses across Yola and Adamawa State build credible
              websites, showcase products in Naira, and receive structured customer orders directly
              on WhatsApp.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
              <button
                type="button"
                onClick={onGetStarted}
                className="min-h-12 inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm sm:text-base font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B88A38]"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onExploreDemo}
                className="min-h-12 inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm sm:text-base font-semibold text-[#0F2E22] bg-white border border-[#0F2E22]/20 hover:border-[#0F2E22] hover:bg-[#F2ECE0]/50 rounded-lg transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F2E22]"
              >
                <Store className="w-4 h-4 text-[#8A631D]" />
                Explore Demo Shop
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm">
              <button
                type="button"
                onClick={onOpenPortal}
                className="font-semibold text-[#0F2E22] hover:text-[#8A631D] underline underline-offset-4 cursor-pointer"
              >
                Launch Your Business Dashboard
              </button>
              <button
                type="button"
                onClick={onBrowseShops}
                className="font-semibold text-[#475950] hover:text-[#0F2E22] underline underline-offset-4 cursor-pointer"
              >
                Browse Live Local Storefronts
              </button>
            </div>
          </motion.div>

          {/* Right Storefront Visual Column */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex"
          >
            <div className="relative w-full rounded-xl overflow-hidden bg-[#E9E1D2] border border-[#0F2E22]/12 min-h-[280px] lg:min-h-[430px]">
              <img
                src={HERO_IMAGE_URL}
                alt="Modern Nigerian fashion boutique showroom displaying a clean digital storefront on laptop and smartphone"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0A2118]/85 via-[#0A2118]/35 to-transparent p-5 sm:p-6">
                <p className="text-xs font-medium text-[#E5C88B]">
                  Built for Nigerian Commerce
                </p>
                <p className="mt-1 text-sm sm:text-base font-medium text-[#FAF7F0]">
                  Clean storefronts paired with direct WhatsApp order checkout
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full-Width Regional Value Strip */}
        <div className="mt-12 pt-8 border-t border-[#0F2E22]/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs font-medium text-[#8A631D]">Local Focus</p>
            <p className="mt-1 text-sm font-semibold text-[#0F2E22]">
              Yola, Jimeta, Mubi &amp; Numan
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#8A631D]">Order Workflow</p>
            <p className="mt-1 text-sm font-semibold text-[#0F2E22]">
              Direct WhatsApp Cart Checkout
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#8A631D]">Introductory Pricing</p>
            <p className="mt-1 text-sm font-semibold text-[#0F2E22] font-mono-num">
              Websites from ₦10,000
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#8A631D]">Performance</p>
            <p className="mt-1 text-sm font-semibold text-[#0F2E22]">
              Fast Mobile-First Browsing
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
