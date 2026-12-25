import { BrandMark } from './BrandMark';

interface FooterProps {
  onNavigate: (sectionId: string) => void;
  onNavigateRoute: (path: string) => void;
}

export function Footer({ onNavigate, onNavigateRoute }: FooterProps) {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#0A2118] text-[#FAF7F0] border-t border-[#FAF7F0]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 pb-8 border-b border-[#FAF7F0]/12">
          <div>
            <BrandMark light />
            <p className="mt-3 text-sm text-[#D8E2DC] max-w-md leading-relaxed">
              Helping small businesses in Yola and across Adamawa State, Nigeria establish a
              credible online presence and receive customer orders via WhatsApp.
            </p>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
            {[
              { label: 'Home', id: 'home' },
              { label: 'Services', id: 'services' },
              { label: 'Demo Shop', id: 'demo-shop' },
              { label: 'Pricing', id: 'pricing' },
              { label: 'Contact', id: 'contact' },
            ].map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.id);
                }}
                className="text-[#D8E2DC] hover:text-[#E5C88B] transition-colors whitespace-nowrap"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => onNavigateRoute('/categories')}
              className="text-[#D8E2DC] hover:text-[#E5C88B] transition-colors whitespace-nowrap cursor-pointer"
            >
              Categories
            </button>
            <button
              type="button"
              onClick={() => onNavigateRoute('/shops?view=featured')}
              className="text-[#D8E2DC] hover:text-[#E5C88B] transition-colors whitespace-nowrap cursor-pointer"
            >
              Featured Shops
            </button>
            <button
              type="button"
              onClick={() => onNavigateRoute('/shops')}
              className="text-[#D8E2DC] hover:text-[#E5C88B] transition-colors whitespace-nowrap cursor-pointer"
            >
              Live Shops
            </button>
            <button
              type="button"
              onClick={() => onNavigateRoute('/dashboard')}
              className="text-[#E5C88B] hover:text-white transition-colors whitespace-nowrap cursor-pointer font-medium"
            >
              Owner Portal
            </button>
          </nav>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#A5B7AE]">
          <p>&copy; {year} Kasuwanci Link. Built for Yola &amp; Adamawa State Commerce.</p>
          <p>Sample fashion store items and stories shown on this site are illustrative demos.</p>
        </div>
      </div>
    </footer>
  );
}
