'use client';

import { useStore } from '@/context/StoreContext';

const HERITAGE_CHAPTERS = [
  {
    name: 'Bridal Necklaces',
    caption: 'Bikaneri Jadau & Panna Haar',
    img: '/images/kundan-haar.jpg',
  },
  {
    name: 'Jhumkas & Earrings',
    caption: 'Nakshi Temple & Chandbali',
    img: '/images/temple-jhumka.jpg',
  },
  {
    name: 'Bangles & Kadas',
    caption: 'Champlevé Meenakari Kangan',
    img: '/images/jadau-kangan.jpg',
  },
  {
    name: 'Maang Tikka & Sets',
    caption: 'Marwari Bridal Shringar',
    img: '/images/nath-maangtikka.jpg',
  },
];

export default function StorySection() {
  const { setSelectedCategory } = useStore();

  const handleSelectCollection = (categoryName) => {
    setSelectedCategory(categoryName);
    const el = document.getElementById('collections');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section id="heritage" className="py-24 px-4 md:px-8 bg-luxury-black/92 scroll-mt-32">
      <div className="max-w-7xl mx-auto space-y-20">
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          {/* Editorial Narrative */}
          <div className="lg:col-span-7 space-y-7">
            <p className="text-gold-400 text-xs tracking-[0.22em] uppercase">
              Est. 1958 · Johari Bazaar, Jaipur &amp; Zaveri Bazaar, Mumbai
            </p>

            <h2 className="text-4xl md:text-6xl font-serif text-luxury-ivory leading-[1.1] tracking-tight">
              The living craft of <span className="gold-text">Indian Karigari</span>
            </h2>

            <p className="text-luxury-muted text-base md:text-lg leading-relaxed max-w-2xl">
              Inside our Jaipur haveli, master karigars still set every uncut polki diamond over pure 24K kundan foil by hand—a months-long dialogue of fire, lac, and reverse Meenakari enamel meant to become a family heirloom across generations.
            </p>

            <div className="grid sm:grid-cols-3 gap-6 pt-4">
              <div className="border-l-2 border-gold-500/70 pl-4 space-y-1.5">
                <h3 className="font-serif text-xl text-luxury-ivory">Kundan &amp; Polki</h3>
                <p className="text-xs text-luxury-muted leading-relaxed">
                  24K pure gold foil setting anchoring natural uncut diamonds with zero synthetic adhesives.
                </p>
              </div>
              <div className="border-l-2 border-gold-500/70 pl-4 space-y-1.5">
                <h3 className="font-serif text-xl text-luxury-ivory">BIS 916 HUID</h3>
                <p className="text-xs text-luxury-muted leading-relaxed">
                  Every piece carries a traceable 6-digit BIS HUID hallmark and transparent weight breakdown.
                </p>
              </div>
              <div className="border-l-2 border-gold-500/70 pl-4 space-y-1.5">
                <h3 className="font-serif text-xl text-luxury-ivory">Lifetime Buyback</h3>
                <p className="text-xs text-luxury-muted leading-relaxed">
                  100% prevailing gold-rate exchange and complimentary heirloom re-stringing at our ateliers.
                </p>
              </div>
            </div>
          </div>

          {/* Karigar Atelier Photograph */}
          <div className="lg:col-span-5">
            <figure className="luxury-card p-3 rounded-sm">
              <div className="aspect-square overflow-hidden bg-luxury-surface">
                <img
                  src="/images/atelier-craft.jpg"
                  alt="Master karigar setting uncut polki diamonds into a 22K gold kundan necklace in Jaipur"
                  width={900}
                  height={900}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="pt-3 px-2 pb-1 flex items-center justify-between text-xs text-luxury-muted">
                <span>Ustad Karigar Bench · Jaipur Atelier</span>
                <span className="text-gold-400">320+ Hours / Haar</span>
              </figcaption>
            </figure>
          </div>
        </div>

        {/* Heritage Collections Showcase */}
        <div className="pt-12 border-t border-luxury-border">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-gold-400 text-xs tracking-[0.2em] uppercase mb-2">
                Explore By Craft
              </p>
              <h3 className="text-2xl md:text-4xl font-serif text-luxury-ivory">
                Our Royal Chapters
              </h3>
            </div>
            <p className="text-xs text-luxury-muted">
              Select a chapter to filter the gallery below
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {HERITAGE_CHAPTERS.map((chapter) => (
              <button
                key={chapter.name}
                type="button"
                onClick={() => handleSelectCollection(chapter.name)}
                className="group relative aspect-[3/4] overflow-hidden rounded-sm border border-luxury-border hover:border-gold-400 text-left transition-colors cursor-pointer"
              >
                <img
                  src={chapter.img}
                  alt={chapter.name}
                  width={600}
                  height={800}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1d1610]/85 via-[#1d1610]/35 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 space-y-1">
                  <p className="text-[10px] text-[#f6ecd1] uppercase tracking-[0.16em]">
                    {chapter.caption}
                  </p>
                  <p className="font-serif text-lg md:text-xl text-[#fcf9f2] group-hover:text-[#ebd070] transition-colors">
                    {chapter.name}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
