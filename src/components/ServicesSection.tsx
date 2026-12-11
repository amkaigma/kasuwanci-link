import { ArrowUpRight, Check } from 'lucide-react';
import { SERVICES_LIST } from '../data/catalog';

interface ServicesSectionProps {
  onSelectService: (serviceValue: string) => void;
}

export function ServicesSection({ onSelectService }: ServicesSectionProps) {
  return (
    <section id="services" className="py-16 lg:py-22 border-b border-[#0F2E22]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#8A631D] uppercase">
              Our Services
            </p>
            <h2 className="mt-2.5 font-display text-3xl sm:text-4xl font-semibold text-[#0F2E22] leading-tight text-balance">
              Practical Digital Tools Built for Growing Local Businesses
            </h2>
          </div>
          <p className="text-sm sm:text-base text-[#475950] max-w-md">
            Every package focuses on clarity, mobile speed, and making it simple for your
            customers to contact or order from you.
          </p>
        </div>

        {/* Asymmetric Grid */}
        <div className="grid grid-cols-1 md:grid-cols-6 gap-6">
          {SERVICES_LIST.map((service, index) => {
            const isWide = index === 1 || index === 2;
            const colSpanClass =
              index === 0
                ? 'md:col-span-3'
                : index === 1
                ? 'md:col-span-3'
                : index === 2
                ? 'md:col-span-2'
                : isWide
                ? 'md:col-span-2'
                : 'md:col-span-2';

            return (
              <article
                key={service.number}
                className={`${colSpanClass} rounded-xl p-6 sm:p-7 flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5 ${
                  service.featured
                    ? 'bg-[#0F2E22] text-[#FAF7F0]'
                    : 'bg-white border border-[#0F2E22]/12 text-[#13221B]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`font-mono-num text-xs font-semibold ${
                        service.featured ? 'text-[#E5C88B]' : 'text-[#8A631D]'
                      }`}
                    >
                      {service.number}. Service
                    </span>
                    {service.featured && (
                      <span className="text-xs font-medium text-[#E5C88B]">
                        Most Requested
                      </span>
                    )}
                  </div>

                  <h3
                    className={`mt-3 font-display text-xl sm:text-2xl font-semibold leading-snug ${
                      service.featured ? 'text-[#FAF7F0]' : 'text-[#0F2E22]'
                    }`}
                  >
                    {service.title}
                  </h3>

                  <p
                    className={`mt-3 text-sm sm:text-base leading-relaxed ${
                      service.featured ? 'text-[#D8E2DC]' : 'text-[#475950]'
                    }`}
                  >
                    {service.summary}
                  </p>

                  <ul className="mt-5 space-y-2.5">
                    {service.deliverables.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm">
                        <Check
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            service.featured ? 'text-[#E5C88B]' : 'text-[#0F2E22]'
                          }`}
                        />
                        <span className={service.featured ? 'text-[#FAF7F0]/90' : 'text-[#354B41]'}>
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div
                  className={`mt-7 pt-5 border-t ${
                    service.featured ? 'border-[#FAF7F0]/15' : 'border-[#0F2E22]/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectService(service.formOptionValue)}
                    className={`min-h-10 inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      service.featured
                        ? 'text-[#E5C88B] hover:text-[#FAF7F0]'
                        : 'text-[#0F2E22] hover:text-[#8A631D]'
                    }`}
                  >
                    Request This Service
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
