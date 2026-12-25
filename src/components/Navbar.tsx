import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from './BrandMark';

interface NavbarProps {
  onNavigate: (sectionId: string) => void;
  onNavigateRoute: (path: string) => void;
}

const NAV_ITEMS = [
  { label: 'Home', target: 'home' },
  { label: 'Services', target: 'services' },
  { label: 'Demo Shop', target: 'demo-shop' },
  { label: 'Pricing', target: 'pricing' },
  { label: 'Contact', target: 'contact' },
];

export function Navbar({ onNavigate, onNavigateRoute }: NavbarProps) {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLinkClick = (target: string) => {
    setMobileOpen(false);
    onNavigate(target);
  };

  const handleRouteClick = (path: string) => {
    setMobileOpen(false);
    onNavigateRoute(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F0]/95 backdrop-blur-sm border-b border-[#0F2E22]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark */}
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('home');
          }}
          className="focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F2E22] rounded-md whitespace-nowrap shrink-0"
          aria-label="Kasuwanci Link Home"
        >
          <BrandMark />
        </a>

        {/* Zone 2: Primary navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#354B41]"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.target}
              href={`#${item.target}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(item.target);
              }}
              className="py-1.5 hover:text-[#0F2E22] border-b-2 border-transparent hover:border-[#B88A38] transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F2E22]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleRouteClick(user ? '/dashboard' : '/login')}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B88A38]"
          >
            {user ? 'Dashboard' : 'Owner Portal'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#0F2E22] hover:bg-[#0F2E22]/5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0F2E22]"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#0F2E22]/10 bg-[#FAF7F0] px-4 py-4">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.target}
                href={`#${item.target}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.target);
                }}
                className="flex items-center min-h-11 px-3 rounded-lg text-base font-medium text-[#13221B] hover:bg-[#0F2E22]/5 transition-colors"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => handleRouteClick('/categories')}
              className="flex items-center min-h-11 px-3 rounded-lg text-base font-medium text-[#13221B] hover:bg-[#0F2E22]/5 transition-colors text-left cursor-pointer"
            >
              Browse Categories
            </button>
            <button
              type="button"
              onClick={() => handleRouteClick('/shops')}
              className="flex items-center min-h-11 px-3 rounded-lg text-base font-medium text-[#13221B] hover:bg-[#0F2E22]/5 transition-colors text-left cursor-pointer"
            >
              Browse Live Shops
            </button>
            <button
              type="button"
              onClick={() => handleRouteClick(user ? '/dashboard' : '/login')}
              className="mt-2 min-h-11 w-full inline-flex items-center justify-center px-5 py-3 text-sm font-semibold text-[#FAF7F0] bg-[#0F2E22] hover:bg-[#174030] rounded-lg transition-colors cursor-pointer"
            >
              {user ? 'Owner Dashboard' : 'Owner Portal / Sign In'}
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
