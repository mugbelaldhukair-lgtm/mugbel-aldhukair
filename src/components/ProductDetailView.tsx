import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Calculator,
  FileDown,
  Heart,
  Layers,
  Minus,
  PackageCheck,
  Plus,
  Printer,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { LayoutControls, Product, ProductReview, UNIT_LABELS } from '../types';
import { DEFAULT_LAYOUT_CONTROLS } from '../data/catalogDefaults';
import { formatBHD, formatTimestamp, formatUnitPrice } from '../utils/formatters';
import {
  isStoneProduct,
  resolveStandardizedProductDetails,
} from '../utils/productMerchandising';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';
import { createProductReview, fetchProductReviews } from '../services/firestoreService';
import { MaterialImage } from './MaterialImage';

interface ProductDetailViewProps {
  product: Product;
  allProducts: Product[];
  storeName?: string;
  logoUrl?: string;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, quantity: number, areaNote?: string) => void;
  onRequestSample?: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onBack: () => void;
  user: User | null;
  onRequireAuth: (reason: string) => void;
  layoutControls?: LayoutControls;
}

export function ProductDetailView({
  product,
  allProducts,
  storeName = 'Bahrain Build & Stone Hub',
  logoUrl,
  isWishlisted,
  onToggleWishlist,
  onAddToCart,
  onRequestSample,
  onSelectProduct,
  onBack,
  user,
  onRequireAuth,
  layoutControls = DEFAULT_LAYOUT_CONTROLS,
}: ProductDetailViewProps) {
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [panPos, setPanPos] = useState({ x: 50, y: 50 });
  const [specSheetOpen, setSpecSheetOpen] = useState(false);

  // Smart Area Calculator state
  const [lengthM, setLengthM] = useState('4.5');
  const [widthM, setWidthM] = useState('3.2');
  const [includeWastage, setIncludeWastage] = useState(true);
  const [directQty, setDirectQty] = useState(product.unitType === 'sqm' ? 10 : 1);

  // Reviews state
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const std = resolveStandardizedProductDetails(product);
  const stoneMaterial = isStoneProduct(product.category);

  useEffect(() => {
    setActiveImageIdx(0);
    setZoomed(false);
    setDirectQty(product.unitType === 'sqm' ? 10 : 1);
    let mounted = true;
    setLoadingReviews(true);
    fetchProductReviews(product.id)
      .then((res) => {
        if (mounted) setReviews(res);
      })
      .catch(() => {
        // handled cleanly
      })
      .finally(() => {
        if (mounted) setLoadingReviews(false);
      });
    return () => {
      mounted = false;
    };
  }, [product.id, product.unitType]);

  const parsedL = Math.max(0, parseFloat(lengthM) || 0);
  const parsedW = Math.max(0, parseFloat(widthM) || 0);
  const netArea = parsedL * parsedW;
  const wastageArea = includeWastage ? netArea * 0.1 : 0;
  const requiredSqm = Math.round((netArea + wastageArea) * 100) / 100;
  const requiredSqft = requiredSqm * 10.76391;
  const calculatedTotalBHD = requiredSqm * product.priceBHD;

  const relatedProducts = allProducts
    .filter(
      (p) =>
        p.id !== product.id &&
        (product.relatedProductIds?.includes(p.id) ||
          p.category === 'Adhesives, Grouts & Waterproofing' ||
          p.category === 'Plumbing, Electrical & Hardware Tools')
    )
    .slice(0, 3);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!zoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setPanPos({ x, y });
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth('Sign in to post a verified material review.');
      return;
    }
    if (!comment.trim() || comment.trim().length < 3) return;
    setSubmittingReview(true);
    setReviewError('');
    try {
      const created = await createProductReview({
        productId: product.id,
        userId: user.uid,
        authorName: user.displayName || user.email?.split('@')[0] || 'Contractor',
        rating,
        comment: comment.trim(),
      });
      setReviews((prev) => [created, ...prev]);
      setComment('');
      setRating(5);
    } catch (err) {
      setReviewError(
        err instanceof Error
          ? 'Could not publish review. Ensure catalog item exists in Firestore.'
          : 'Unable to submit review.'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-8 space-y-12">
      {/* Breadcrumb Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Catalog</span>
        </button>

        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
          <span>{std.identity.category}</span>
          <span aria-hidden="true">/</span>
          <span>{std.identity.subCategory}</span>
          {std.identity.sku?.trim() && (
            <>
              <span aria-hidden="true">/</span>
              <span className="font-mono text-[#0F172A]">{std.identity.sku}</span>
            </>
          )}
        </div>
      </div>

      {/* Main Layout: Left Gallery + Specs/Usage/Trust | Right Purchase + Pricing/Delivery/Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-6">
          {/* Zoomable Gallery */}
          <div className="space-y-4">
            <div
              onClick={() => setZoomed((z) => !z)}
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setZoomed(false)}
              className={`relative aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 ${
                zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
              }`}
            >
              <div
                className="w-full h-full transition-transform duration-200 ease-out"
                style={
                  zoomed
                    ? {
                        transform: 'scale(2)',
                        transformOrigin: `${panPos.x}% ${panPos.y}%`,
                      }
                    : undefined
                }
              >
                <MaterialImage
                  src={product.images[activeImageIdx] || product.images[0]}
                  alt={`${product.name} architectural surface`}
                  className="w-full h-full object-cover"
                  widthHint={1200}
                />
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomed((z) => !z);
                }}
                className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A]/85 text-white text-xs font-medium backdrop-blur-sm"
              >
                {zoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                <span>{zoomed ? 'Reset Zoom' : 'Inspect Veins & Grain'}</span>
              </button>
            </div>

            {product.images.length > 1 && (
              <div className="flex items-center gap-3 overflow-x-auto pb-1">
                {product.images.map((img, idx) => (
                  <button
                    key={`${img}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveImageIdx(idx);
                      setZoomed(false);
                    }}
                    className={`w-24 aspect-[4/3] rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                      activeImageIdx === idx
                        ? 'border-[#1D4ED8] shadow-sm'
                        : 'border-slate-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <MaterialImage
                      src={img}
                      alt={`${product.name} view ${idx + 1}`}
                      className="w-full h-full object-cover"
                      widthHint={320}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Section 3: Technical & Material Specifications */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#1D4ED8]" />
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  Technical &amp; Material Specifications
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSpecSheetOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Print / Save Spec Sheet</span>
              </button>
            </div>
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="px-5 py-3 grid grid-cols-2 gap-4">
                <dt className="text-[#475569]">Dimensions</dt>
                <dd className="font-mono text-[#0F172A] text-right tabular-nums">
                  {std.specs.dimensions || '—'}
                </dd>
              </div>
              <div className="px-5 py-3 grid grid-cols-2 gap-4">
                <dt className="text-[#475569]">Thickness / Gauge</dt>
                <dd className="font-mono text-[#0F172A] text-right tabular-nums">
                  {std.specs.thickness || '—'}
                </dd>
              </div>
              <div className="px-5 py-3 grid grid-cols-2 gap-4">
                <dt className="text-[#475569]">Unit / Slab Weight</dt>
                <dd className="font-mono text-[#0F172A] text-right tabular-nums">
                  {std.specs.weight || '—'}
                </dd>
              </div>
              <div className="px-5 py-3 grid grid-cols-2 gap-4">
                <dt className="text-[#475569]">Stone Type / Origin</dt>
                <dd className="text-[#0F172A] text-right font-medium">
                  {std.specs.origin || '—'}
                </dd>
              </div>
              <div className="px-5 py-3 grid grid-cols-2 gap-4">
                <dt className="text-[#475569]">Surface Finish</dt>
                <dd className="text-[#0F172A] text-right font-medium">
                  {std.specs.finish || '—'}
                </dd>
              </div>
              <div className="px-5 py-3 grid grid-cols-2 gap-4">
                <dt className="text-[#475569]">Grade / Standards</dt>
                <dd className="text-[#0F172A] text-right font-medium">
                  {std.specs.gradeOrStandards || '—'}
                </dd>
              </div>
              <div className="px-5 py-3 grid grid-cols-2 gap-4">
                <dt className="text-[#475569]">Coverage per Unit</dt>
                <dd className="font-mono text-[#0F172A] text-right tabular-nums">
                  {std.specs.coveragePerUnit || '—'}
                </dd>
              </div>
              <div className="px-5 py-3 grid grid-cols-2 gap-4">
                <dt className="text-[#475569]">Water Absorption / Rating</dt>
                <dd className="font-mono text-[#0F172A] text-right tabular-nums">
                  {std.specs.waterAbsorption || '—'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Section 4: Compatibility & Usage Guide */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Wrench className="w-4 h-4 text-[#1D4ED8]" />
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Compatibility &amp; Site Usage Guide
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs leading-relaxed">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                <p className="font-semibold text-[#0F172A]">Recommended Applications</p>
                <p className="text-[#475569]">{std.usage.recommendedApplications}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                <p className="font-semibold text-[#0F172A]">Indoor / Outdoor Suitability</p>
                <p className="text-[#475569]">{std.usage.indoorOutdoorSuitability}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                <p className="font-semibold text-[#0F172A]">Compatible Materials &amp; Tools</p>
                <p className="text-[#475569]">{std.usage.compatibleMaterialsOrTools}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                <p className="font-semibold text-[#0F172A]">Storage &amp; Shelf Life</p>
                <p className="text-[#475569]">{std.usage.storageAndShelfLife}</p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-xs leading-relaxed space-y-1">
              <p className="font-semibold text-[#1E3A8A]">
                Mixing, Curing &amp; Installation Guidelines
              </p>
              <p className="text-slate-700">{std.usage.mixingCuringOrInstallationNotes}</p>
            </div>
          </div>

          {/* Section 6: Trust, Compliance & Policies */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Trust, Compliance &amp; Inspection Policies
              </h2>
            </div>

            <div
              className={`p-4 rounded-xl border text-xs leading-relaxed flex items-start gap-3 ${
                stoneMaterial
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <AlertCircle
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  stoneMaterial ? 'text-amber-700' : 'text-[#1D4ED8]'
                }`}
              />
              <div>
                <p className="font-semibold">
                  {stoneMaterial
                    ? 'Natural Color & Vein Variation Disclaimer'
                    : 'Batch Consistency & Shade Matching'}
                </p>
                <p className="mt-0.5">{std.trust.naturalVariationDisclaimer}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs leading-relaxed">
              <div className="space-y-1">
                <p className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Warranty &amp; Guarantee</span>
                </p>
                <p className="text-[#475569]">{std.trust.warrantyOrGuarantee}</p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-[#0F172A]">Certificates &amp; SDS</p>
                <p className="text-[#475569]">{std.trust.certificatesOrSds}</p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 text-xs leading-relaxed space-y-1">
              <p className="font-semibold text-[#0F172A]">Inspection &amp; Return Policy</p>
              <p className="text-[#475569]">{std.trust.inspectionAndReturnPolicy}</p>
            </div>
          </div>
        </div>

        {/* Right Column: Section 1 Identity, Section 2 Pricing/Bulk, Section 5 Packaging/Unloading, Section 7 Calculator & Tools */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          {/* Core Identity + Pricing & Purchase Box */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                <span className="font-medium text-[#1D4ED8]">{std.identity.brandOrSupplier}</span>
                {std.identity.sku?.trim() && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">SKU {std.identity.sku}</span>
                  </>
                )}
              </div>

              <h1
                className="font-display text-2xl lg:text-3xl font-bold text-[#0F172A] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                {product.name}
              </h1>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-600">{std.identity.subCategory}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-semibold ${
                    product.stockStatus === 'In Stock in Bahrain'
                      ? 'text-emerald-700'
                      : product.stockStatus === 'Low Stock'
                      ? 'text-amber-700'
                      : 'text-[#1D4ED8]'
                  }`}
                >
                  {product.stockStatus}
                  {product.stockQuantity > 0
                    ? ` (${product.stockQuantity.toLocaleString()} ${std.identity.saleUnit} available)`
                    : ''}
                </span>
              </div>

              {/* Section 2: Pricing & Bulk Rules */}
              {layoutControls.showPrices && (
                <div className="pt-2 space-y-2">
                  {product.priceBHD > 0 ? (
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-mono text-2xl font-bold text-[#1D4ED8] tabular-nums">
                        {formatUnitPrice(product.priceBHD, product.unitType)}
                      </p>
                      <span className="font-mono text-xs text-slate-500">
                        Sale Unit: {std.identity.saleUnit}
                      </span>
                    </div>
                  ) : (
                    <p className="font-display text-lg font-semibold text-[#1D4ED8]">
                      Price on Request
                    </p>
                  )}

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                    <p className="text-[#0F172A] font-medium">
                      {std.pricing.slabVsSqftPricing}
                    </p>
                    <p className="text-[#475569]">{std.identity.unitConversionNote}</p>
                    <p className="text-[#1E3A8A] font-medium pt-1 border-t border-slate-200/80">
                      Bulk Tiers: {std.pricing.bulkTierPricing}
                    </p>
                    <p className="text-slate-500">{std.pricing.taxOrVatNote}</p>
                  </div>
                </div>
              )}
            </div>

            {product.description?.trim() && (
              <p className="text-sm text-[#475569] leading-relaxed">
                {product.description}
              </p>
            )}

            {/* Standard Quantity Selector */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              {layoutControls.showCartAndCheckout && product.priceBHD > 0 && (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <label className="font-semibold text-[#0F172A]">
                      Order Quantity ({std.identity.saleUnit})
                    </label>
                    <span className="text-slate-500">MOQ: {std.packaging.minimumOrderQuantity}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-center border border-slate-300 rounded-xl bg-white">
                      <button
                        type="button"
                        onClick={() => setDirectQty((q) => Math.max(1, Number((q - 1).toFixed(2))))}
                        aria-label="Decrease quantity"
                        className="w-10 h-10 flex items-center justify-center text-slate-600 hover:text-[#0F172A]"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        type="number"
                        min="0.5"
                        step={product.unitType === 'sqm' ? '0.5' : '1'}
                        value={directQty}
                        onChange={(e) => setDirectQty(Math.max(0.5, parseFloat(e.target.value) || 1))}
                        className="w-20 text-center font-mono text-sm font-semibold text-[#0F172A] focus:outline-none tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setDirectQty((q) => Number((q + 1).toFixed(2)))}
                        aria-label="Increase quantity"
                        className="w-10 h-10 flex items-center justify-center text-slate-600 hover:text-[#0F172A]"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    {layoutControls.showPrices && (
                      <div className="flex-1 text-right">
                        <p className="text-xs text-slate-500">Line Subtotal (excl. VAT)</p>
                        <p className="font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                          {formatBHD(directQty * product.priceBHD)}
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="flex items-center gap-3 pt-1">
                {layoutControls.showCartAndCheckout && product.priceBHD > 0 && (
                  <button
                    type="button"
                    onClick={() => onAddToCart(product, directQty)}
                    className="flex-1 py-3 px-5 rounded-xl text-sm font-semibold text-white cta-gradient inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Add to Cart</span>
                  </button>
                )}

                {layoutControls.showWishlist && (
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label="Toggle wishlist"
                    className={`h-11 px-4 rounded-xl border inline-flex items-center justify-center transition-colors ${
                      isWishlisted
                        ? 'border-rose-300 bg-rose-50 text-rose-600'
                        : 'border-slate-300 text-slate-600 hover:border-slate-400'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                  </button>
                )}
              </div>

              {/* Sample & Spec Sheet Quick Conversion Tools */}
              <div className={`grid ${layoutControls.showBulkQuote ? 'grid-cols-2' : 'grid-cols-1'} gap-2.5 pt-1`}>
                <button
                  type="button"
                  onClick={() => setSpecSheetOpen(true)}
                  className="py-2 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] inline-flex items-center justify-center gap-1.5"
                >
                  <FileDown className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Spec Sheet</span>
                </button>
                {layoutControls.showBulkQuote && (
                  <button
                    type="button"
                    onClick={() => onRequestSample?.(product)}
                    className="py-2 px-3 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-xs font-semibold text-[#1D4ED8] inline-flex items-center justify-center gap-1.5"
                  >
                    <PackageCheck className="w-3.5 h-3.5" />
                    <span>Sample / Bulk Quote</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">{std.conversion.sampleOrderOption}</p>
            </div>
          </div>

          {/* Section 5: Packaging, Delivery & Unloading Rules */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3.5">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Truck className="w-4 h-4 text-[#1D4ED8]" />
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Packaging, Delivery &amp; Unloading Rules
              </h2>
            </div>

            <dl className="space-y-2.5 text-xs leading-relaxed">
              <div>
                <dt className="font-semibold text-[#0F172A]">Pack / Slab Bundle Count</dt>
                <dd className="text-[#475569] mt-0.5">{std.packaging.packOrSlabCount}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[#0F172A]">Fragility &amp; Crating Protection</dt>
                <dd className="text-[#475569] mt-0.5">{std.packaging.fragilityAndCratingNotes}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[#0F172A]">Bahrain Delivery Lead Time</dt>
                <dd className="text-[#475569] mt-0.5">{std.packaging.deliveryLeadTime}</dd>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <dt className="font-semibold text-[#0F172A]">Unloading &amp; Breakage Responsibility</dt>
                <dd className="text-[#475569] mt-0.5">{std.packaging.unloadingResponsibility}</dd>
              </div>
            </dl>
          </div>

          {/* Section 7: Smart Area & Wastage Calculator */}
          {layoutControls.showAreaCalculator && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[#1D4ED8]" />
                  <h2 className="font-display text-base font-semibold text-[#0F172A]">
                    Area &amp; Wastage Calculator
                  </h2>
                </div>
                <span className="text-xs font-mono text-[#0284C7]">+10% Wastage Buffer</span>
              </div>

              <p className="text-xs text-[#475569]">
                {std.conversion.areaAndWastageCalculatorHint}
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Length (meters)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={lengthM}
                    onChange={(e) => setLengthM(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Width (meters)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={widthM}
                    onChange={(e) => setWidthM(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm tabular-nums focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeWastage}
                  onChange={(e) => setIncludeWastage(e.target.checked)}
                  className="rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                />
                <span>Include recommended 10% cutting &amp; vein-matching wastage buffer</span>
              </label>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#475569]">
                  <span>Net Surface Area</span>
                  <span className="font-mono tabular-nums">{netArea.toFixed(2)} sq.m</span>
                </div>
                {includeWastage && (
                  <div className="flex justify-between text-[#475569]">
                    <span>10% Cut &amp; Wastage Allowance</span>
                    <span className="font-mono tabular-nums">+{wastageArea.toFixed(2)} sq.m</span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 flex justify-between font-semibold text-[#0F172A]">
                  <span>Required {product.unitType === 'sqm' ? 'Order Area' : 'Coverage Estimate'}</span>
                  <span className="font-mono tabular-nums text-[#1D4ED8]">
                    {requiredSqm.toFixed(2)} sq.m ({requiredSqft.toFixed(1)} sq.ft)
                  </span>
                </div>
                {layoutControls.showPrices && product.unitType === 'sqm' && (
                  <div className="flex justify-between font-semibold text-[#0F172A]">
                    <span>Calculated Material Price</span>
                    <span className="font-mono tabular-nums">{formatBHD(calculatedTotalBHD)}</span>
                  </div>
                )}
              </div>

              {layoutControls.showCartAndCheckout && product.unitType === 'sqm' && (
                <button
                  type="button"
                  disabled={requiredSqm <= 0}
                  onClick={() =>
                    onAddToCart(
                      product,
                      Math.max(0.5, requiredSqm),
                      `${parsedL}m × ${parsedW}m${includeWastage ? ' + 10% wastage' : ''}`
                    )
                  }
                  className="w-full py-2.5 px-4 rounded-xl border border-[#1D4ED8] text-[#1D4ED8] hover:bg-blue-50 text-sm font-semibold transition-colors disabled:opacity-50"
                >
                  Add Calculated {requiredSqm.toFixed(2)} sq.m to Cart
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Cross-Sell Installation Adhesives, Blades & Accessories */}
      {relatedProducts.length > 0 && (
        <section className="pt-8 border-t border-slate-200 space-y-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#0F172A]">
              Compatible Adhesives, Sealers &amp; Installation Accessories
            </h2>
            <p className="text-sm text-[#475569] mt-1">
              Recommended consumables and cutting tools paired with {product.name} for Bahrain site conditions.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedProducts.map((rel) => (
              <div
                key={rel.id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-4"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(rel)}
                  className="w-20 h-20 rounded-lg overflow-hidden bg-slate-100 shrink-0"
                >
                  <MaterialImage
                    src={rel.images[0]}
                    alt={rel.name}
                    className="w-full h-full object-cover"
                    widthHint={240}
                  />
                </button>
                <div className="flex-1 min-w-0 space-y-1">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(rel)}
                    className="text-left block w-full"
                  >
                    <p className="font-display text-sm font-semibold text-[#0F172A] truncate hover:text-[#1D4ED8]">
                      {rel.name}
                    </p>
                  </button>
                  {layoutControls.showPrices && (
                    <p className="font-mono text-xs text-[#475569] tabular-nums">
                      {formatUnitPrice(rel.priceBHD, rel.unitType)}
                    </p>
                  )}
                  {layoutControls.showCartAndCheckout && (
                    <button
                      type="button"
                      onClick={() => onAddToCart(rel, 1)}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                    >
                      + Add 1 {UNIT_LABELS[rel.unitType]}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Product Reviews Section */}
      {layoutControls.showProductReviews && (
        <section className="pt-8 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
            Contractor &amp; Buyer Reviews
          </h2>

          {loadingReviews ? (
            <p className="text-sm text-slate-500">Loading reviews...</p>
          ) : reviews.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-[#475569]">
              No reviews submitted for this material yet. Share your site installation feedback.
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <div key={rev.reviewId} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[#0F172A]">{rev.authorName}</span>
                    <span className="text-xs text-slate-400">{formatTimestamp(rev.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-1 text-amber-500">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-current' : 'text-slate-300'}`}
                      />
                    ))}
                  </div>
                  <p className="text-sm text-[#475569]">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <form
            onSubmit={handleReviewSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
          >
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Leave a Material Review
            </h3>
            {reviewError && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg p-2.5">
                {reviewError}
              </p>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Rating</label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`Rate ${star} stars`}
                    className="p-1"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= rating ? 'text-amber-500 fill-current' : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Comment</label>
              <textarea
                rows={3}
                required
                minLength={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Comment on stone finish, slab calibration, or delivery..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2.5 rounded-xl text-sm font-semibold text-white cta-gradient disabled:opacity-60"
            >
              {submittingReview ? 'Submitting...' : user ? 'Publish Review' : 'Sign In to Review'}
            </button>
          </form>
        </div>
      </section>
      )}

      {/* Printable Architectural Technical Spec Sheet Modal */}
      {specSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/65 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-8 space-y-5 printable-document shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                {logoUrl && (
                  <img
                    src={optimizeCloudinaryUrl(logoUrl, 240)}
                    alt={storeName}
                    referrerPolicy="no-referrer"
                    className="h-10 w-auto max-w-[120px] rounded-lg object-contain shrink-0"
                  />
                )}
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    {storeName} — Technical Material Data Sheet
                  </h2>
                  <p className="text-xs font-mono text-slate-500">
                    {std.identity.sku?.trim() ? `SKU: ${std.identity.sku} · ` : ''}
                    {std.identity.category}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white cta-gradient"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSpecSheetOpen(false)}
                  className="p-2 rounded-lg border border-slate-200 text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-base font-bold text-[#0F172A]">{product.name}</h3>
              {product.description?.trim() && (
                <p className="text-xs text-[#475569]">{product.description}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div><span className="text-slate-500">Supplier:</span> <strong>{std.identity.brandOrSupplier}</strong></div>
              <div>
                <span className="text-slate-500">Unit Price:</span>{' '}
                <strong className="font-mono">
                  {product.priceBHD > 0
                    ? formatUnitPrice(product.priceBHD, product.unitType)
                    : 'Price on Request'}
                </strong>
              </div>
              <div><span className="text-slate-500">Dimensions:</span> <strong className="font-mono">{std.specs.dimensions || '—'}</strong></div>
              <div><span className="text-slate-500">Thickness:</span> <strong className="font-mono">{std.specs.thickness || '—'}</strong></div>
              <div><span className="text-slate-500">Weight:</span> <strong className="font-mono">{std.specs.weight || '—'}</strong></div>
              <div><span className="text-slate-500">Origin:</span> <strong>{std.specs.origin || '—'}</strong></div>
              <div><span className="text-slate-500">Finish:</span> <strong>{std.specs.finish || '—'}</strong></div>
              <div><span className="text-slate-500">Standard:</span> <strong>{std.specs.gradeOrStandards || '—'}</strong></div>
              <div className="col-span-2"><span className="text-slate-500">Unit Pricing &amp; Conversion:</span> <strong>{std.pricing.slabVsSqftPricing}</strong></div>
            </div>

            <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
              <p><strong>Applications &amp; Suitability:</strong> {std.usage.recommendedApplications} ({std.usage.indoorOutdoorSuitability})</p>
              <p><strong>Installation &amp; Curing:</strong> {std.usage.mixingCuringOrInstallationNotes}</p>
              <p><strong>Packaging &amp; Unloading Rules:</strong> {std.packaging.packOrSlabCount} — {std.packaging.unloadingResponsibility}</p>
              <p><strong>Natural Variation &amp; Returns:</strong> {std.trust.naturalVariationDisclaimer} {std.trust.inspectionAndReturnPolicy}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
