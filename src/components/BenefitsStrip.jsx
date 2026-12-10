const CRAFT_PILLARS = [
  {
    code: '01',
    title: 'Low-Heat Moisture Lock',
    detail: 'Zero preservatives, dyes, or anti-caking agents.',
  },
  {
    code: '02',
    title: 'Four Practical Pack Sizes',
    detail: '100 g trial to 1 kg chef value pouches.',
  },
  {
    code: '03',
    title: 'FSSAI Certified Dispatch',
    detail: 'Lic. No. 11526099000148 • Fresh from Bhiwandi.',
  },
  {
    code: '04',
    title: 'Fast India-Wide Shipping',
    detail: 'Free delivery ₹999+ • UPI, Cards & COD.',
  },
];

export default function BenefitsStrip() {
  return (
    <section
      aria-label="Quality and delivery guarantees"
      className="bg-cream/65 border-y border-forest/10"
    >
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {CRAFT_PILLARS.map((item) => (
            <div key={item.code} className="flex items-start gap-3">
              <span className="font-serif text-sm sm:text-base font-bold text-gold shrink-0 mt-0.5">
                {item.code}
              </span>
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-bold text-dark leading-snug">
                  {item.title}
                </h2>
                <p className="text-[11px] sm:text-xs text-muted mt-0.5 leading-snug">
                  {item.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
