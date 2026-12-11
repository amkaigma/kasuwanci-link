import { Check } from 'lucide-react';
import { PRICING_TIERS, SAMPLE_CLIENT_STORIES } from '../data/catalog';

interface TestimonialsAndPricingProps {
  onSelectPlan: (serviceOption: string) => void;
}

export function TestimonialsAndPricing({ onSelectPlan }: TestimonialsAndPricingProps) {
  return (
    <>
      {/* Sample Illustrative Stories */}
      <section className="py-16 lg:py-20 bg-white border-b border-[#0F2E22]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#8A631D] uppercase">
              Sample Client Showcase · Illustrative Content
            </p>
            <h2 className="mt-2.5 font-display text-3xl sm:text-4xl font-semibold text-[#0F2E22] leading-tight text-balance">
              How Local Businesses Use Kasuwanci Link
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#475950] leading-relaxed">
              The examples below are illustrative sample scenarios designed to demonstrate typical
              workflows for growing businesses in Yola and across Adamawa State.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {SAMPLE_CLIENT_STORIES.map((story) => (
              <article
                key={story.business}
                className="p-6 sm:p-7 rounded-xl bg-[#FAF7F0] border border-[#0F2E22]/12 flex flex-col justify-between"
              >
                <div>
                  <p className="text-xs font-medium text-[#8A631D]">{story.label}</p>
                  <h3 className="mt-2 font-display text-xl font-semibold text-[#0F2E22]">
                    {story.business}
                  </h3>
                  <p className="mt-1 text-xs text-[#5E6E66]">{story.location}</p>

                  <div className="mt-5 pt-4 border-t border-[#0F2E22]/10 space-y-3 text-sm leading-relaxed">
                    <p className="text-[#5E6E66]">
                      <span className="font-semibold text-[#0F2E22]">Before: </span>
                      {story.before}
                    </p>
                    <p className="text-[#354B41]">
                      <span className="font-semibold text-[#0F2E22]">With Kasuwanci Link: </span>
                      {story.outcome}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-16 lg:py-22 bg-[#FAF7F0] border-b border-[#0F2E22]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-[#8A631D] uppercase">
                Introductory Service Pricing
              </p>
              <h2 className="mt-2.5 font-display text-3xl sm:text-4xl font-semibold text-[#0F2E22] leading-tight text-balance">
                Clear Starting Prices Built for Small Businesses
              </h2>
            </div>
            <p className="text-sm sm:text-base text-[#475950] max-w-md">
              Introductory packages are listed below. Final prices depend on the requested
              features, catalogue size, and project requirements.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-7 items-stretch">
            {PRICING_TIERS.map((tier) => (
              <article
                key={tier.id}
                className={`rounded-xl p-6 sm:p-8 flex flex-col justify-between ${
                  tier.recommended
                    ? 'bg-[#0F2E22] text-[#FAF7F0]'
                    : 'bg-white border border-[#0F2E22]/12 text-[#13221B]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <h3
                      className={`font-display text-2xl font-semibold ${
                        tier.recommended ? 'text-[#FAF7F0]' : 'text-[#0F2E22]'
                      }`}
                    >
                      {tier.name}
                    </h3>
                    {tier.recommended && (
                      <span className="text-xs font-semibold text-[#E5C88B]">
                        Popular Choice
                      </span>
                    )}
                  </div>

                  <div className="mt-5 pb-5 border-b border-current/12">
                    {tier.pricePrefix && (
                      <p
                        className={`text-xs font-medium mb-1 ${
                          tier.recommended ? 'text-[#E5C88B]' : 'text-[#8A631D]'
                        }`}
                      >
                        {tier.pricePrefix}
                      </p>
                    )}
                    <p
                      className={`font-mono-num text-3xl sm:text-4xl font-semibold tracking-tight ${
                        tier.recommended ? 'text-[#FAF7F0]' : 'text-[#0F2E22]'
                      }`}
                    >
                      {tier.priceLabel}
                    </p>
                  </div>

                  <p
                    className={`mt-5 text-sm sm:text-base leading-relaxed ${
                      tier.recommended ? 'text-[#D8E2DC]' : 'text-[#475950]'
                    }`}
                  >
                    {tier.summary}
                  </p>

                  <ul className="mt-6 space-y-3">
                    {tier.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5 text-sm">
                        <Check
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            tier.recommended ? 'text-[#E5C88B]' : 'text-[#0F2E22]'
                          }`}
                        />
                        <span className={tier.recommended ? 'text-[#FAF7F0]/90' : 'text-[#354B41]'}>
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  <button
                    type="button"
                    onClick={() => onSelectPlan(tier.formOptionValue)}
                    className={`min-h-12 w-full inline-flex items-center justify-center px-5 py-3 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                      tier.recommended
                        ? 'bg-[#C59B48] hover:bg-[#D4A853] text-[#0A2118]'
                        : 'bg-[#0F2E22] hover:bg-[#174030] text-[#FAF7F0]'
                    }`}
                  >
                    {tier.ctaLabel}
                  </button>
                </div>
              </article>
            ))}
          </div>

          <p className="mt-6 text-xs sm:text-sm text-[#5E6E66] text-center max-w-2xl mx-auto leading-relaxed">
            Note: All listed figures are introductory rates. Final project pricing depends on
            requested features, product catalogue volume, custom integrations, and ongoing update
            requirements.
          </p>
        </div>
      </section>
    </>
  );
}
