import { PROCESS_STEPS, WHY_ONLINE_POINTS } from '../data/catalog';

export function WhyOnlineAndProcess() {
  return (
    <section className="py-16 lg:py-22 bg-white border-b border-[#0F2E22]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        {/* Part A: Why Businesses Need an Online Presence */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold tracking-wider text-[#8A631D] uppercase">
              Why Online Presence Matters
            </p>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold text-[#0F2E22] leading-tight text-balance">
              Turn Everyday Browsers Into Serious Buyers
            </h2>
            <p className="mt-4 text-base text-[#475950] leading-relaxed">
              Many great businesses across Adamawa State rely solely on physical foot traffic or
              disappearing WhatsApp Status posts. A dedicated online storefront makes your business
              easy to find, clear to understand, and simple to buy from at any hour.
            </p>
          </div>

          <div className="lg:col-span-7 divide-y divide-[#0F2E22]/10 border-t border-b border-[#0F2E22]/10">
            {WHY_ONLINE_POINTS.map((point) => (
              <div key={point.number} className="py-6 first:pt-4 last:pb-4 flex gap-5 sm:gap-7">
                <span className="font-mono-num text-sm font-semibold text-[#B88A38] pt-1 shrink-0">
                  {point.number}
                </span>
                <div>
                  <h3 className="text-lg font-semibold text-[#0F2E22]">{point.title}</h3>
                  <p className="mt-1.5 text-sm sm:text-base text-[#475950] leading-relaxed">
                    {point.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Part B: How Kasuwanci Link Works */}
        <div className="rounded-2xl bg-[#0F2E22] text-[#FAF7F0] p-6 sm:p-10 lg:p-12">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-[#E5C88B] uppercase">
              How Our Service Works
            </p>
            <h2 className="mt-2.5 font-display text-3xl sm:text-4xl font-semibold leading-tight text-balance">
              From Your Shop Floor to WhatsApp Orders in Three Steps
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8 pt-8 border-t border-[#FAF7F0]/15">
            {PROCESS_STEPS.map((item) => (
              <div key={item.step} className="flex flex-col">
                <span className="font-mono-num text-sm font-semibold text-[#E5C88B]">
                  Step {item.step}
                </span>
                <h3 className="mt-2.5 text-lg font-semibold text-[#FAF7F0]">{item.title}</h3>
                <p className="mt-2 text-sm sm:text-base text-[#D8E2DC] leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
