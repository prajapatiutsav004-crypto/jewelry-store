import Link from 'next/link';
import { ShieldIcon } from './Icons';

export default function PolicyPageLayout({ eyebrow, title, updatedAt, sections }) {
  return (
    <div className="pt-32 md:pt-36 pb-20 px-4 md:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="space-y-3 pb-6 border-b border-luxury-border">
          <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-gold-400">
            <ShieldIcon className="w-3.5 h-3.5 text-emerald-heritage" />
            <span>{eyebrow}</span>
          </div>
          <h1 className="font-serif text-3xl md:text-4xl text-luxury-ivory">{title}</h1>
          <p className="text-xs text-luxury-muted">Effective: {updatedAt}</p>
        </div>

        <div className="space-y-6">
          {sections.map((section) => (
            <section key={section.heading} className="luxury-card p-6 rounded-sm space-y-2.5">
              <h2 className="font-serif text-xl text-gold-300">{section.heading}</h2>
              {section.paragraphs.map((text, idx) => (
                <p key={idx} className="text-sm text-luxury-muted leading-relaxed">
                  {text}
                </p>
              ))}
            </section>
          ))}
        </div>

        <div className="pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-luxury-border/70 text-xs">
          <Link href="/" className="text-gold-400 hover:text-gold-300 underline">
            ← Return to Storefront
          </Link>
          <Link href="/orders" className="text-luxury-muted hover:text-luxury-ivory underline">
            Track an Existing Order →
          </Link>
        </div>
      </div>
    </div>
  );
}
