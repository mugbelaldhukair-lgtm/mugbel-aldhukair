import { ArrowRight, FileSpreadsheet } from 'lucide-react';
import { StorefrontConfig } from '../types';
import {
  HERO_SHOWROOM_IMAGE,
  resolveLayoutControls,
  resolvePaymentControls,
} from '../data/catalogDefaults';
import { MaterialImage } from './MaterialImage';

interface HeroSectionProps {
  config: StorefrontConfig;
  onShopMaterials: () => void;
  onRequestQuote: () => void;
}

export function HeroSection({ config, onShopMaterials, onRequestQuote }: HeroSectionProps) {
  const heroImage = config.heroImageUrl || HERO_SHOWROOM_IMAGE;
  const lc = resolveLayoutControls(config);
  const pc = resolvePaymentControls(config);

  return (
    <section className="relative overflow-hidden hero-gradient text-white">
      {/* Subtle architectural grid background */}
      <div
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      <div className="relative max-w-[1440px] mx-auto px-4 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Copy Column */}
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-sky-200 tracking-wide">
              <span>Kingdom of Bahrain</span>
              <span aria-hidden="true">·</span>
              <span>Salmabad &amp; Sitra Supply Hubs</span>
              {pc.promoEnabled && config.promoCode && config.promoDiscountPercent > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-white">
                    Code {config.promoCode} ({config.promoDiscountPercent}% Off)
                  </span>
                </>
              )}
            </div>

            <h1
              className="font-display font-bold tracking-tight text-white leading-[1.08]"
              style={{
                fontSize: 'clamp(2.15rem, 3.8vw, 3.5rem)',
                textWrap: 'balance',
              }}
            >
              {config.heroHeadline}
            </h1>

            <p className="text-base lg:text-lg text-slate-200 max-w-xl leading-relaxed">
              {config.heroSubheadline}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {lc.showCatalogSection && (
                <button
                  type="button"
                  onClick={onShopMaterials}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-[#0F172A] hover:bg-slate-100 font-semibold text-sm transition-all active:scale-[0.98] whitespace-nowrap shrink-0 shadow-sm"
                >
                  <span>Shop Materials</span>
                  <ArrowRight className="w-4 h-4 text-[#1D4ED8]" />
                </button>
              )}

              {lc.showBulkQuote && (
                <button
                  type="button"
                  onClick={onRequestQuote}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold text-sm transition-all whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-4 h-4 text-sky-300" />
                  <span>Request Bulk Quote (B2B)</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Architectural Showroom Visual */}
          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-white/15 bg-[#0F172A] min-h-[260px] lg:min-h-[380px]">
            <MaterialImage
              src={heroImage}
              alt={`${config.storeName} Architectural Marble Showroom`}
              className="w-full h-full lg:h-full object-cover"
              widthHint={1280}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/20 to-transparent pointer-events-none" />
            <div className="absolute bottom-0 inset-x-0 p-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
              <span>Bookmatched Natural Slabs &amp; Construction Stock</span>
              <span className="font-mono text-sky-200">
                BHD Pricing · {pc.vatPercent}% Bahrain VAT Ready
              </span>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Bahrain Supply Capability Strip */}
        {lc.showHeroCapabilitiesStrip && (
          <div className="mt-10 pt-6 border-t border-white/15 grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
            <div>
              <p className="font-display font-semibold text-white">Bahrain-Wide Crane Fleet</p>
              <p className="text-xs text-slate-300 mt-1">
                Flatbed &amp; Hiab crane delivery across all four governorates
              </p>
            </div>
            <div>
              <p className="font-display font-semibold text-white">Salmabad &amp; Sitra Pickup</p>
              <p className="text-xs text-slate-300 mt-1">
                Same-day warehouse collection for active site teams
              </p>
            </div>
            <div>
              <p className="font-display font-semibold text-white">Smart Area +10% Calculator</p>
              <p className="text-xs text-slate-300 mt-1">
                Exact sq.m &amp; wastage calculation on marble, granite, and porcelain
              </p>
            </div>
            <div>
              <p className="font-display font-semibold text-white">BenefitPay &amp; B2B BOQ</p>
              <p className="text-xs text-slate-300 mt-1">
                Instant BenefitPay checkout or contractor tender quoting
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
