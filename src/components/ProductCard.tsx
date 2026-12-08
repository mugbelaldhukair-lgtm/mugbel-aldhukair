import { ArrowRight, Heart, Plus } from 'lucide-react';
import { LayoutControls, Product } from '../types';
import { DEFAULT_LAYOUT_CONTROLS } from '../data/catalogDefaults';
import { formatUnitPrice } from '../utils/formatters';
import { MaterialImage } from './MaterialImage';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onViewProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  layoutControls?: LayoutControls;
}

export function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onViewProduct,
  onQuickAdd,
  layoutControls = DEFAULT_LAYOUT_CONTROLS,
}: ProductCardProps) {
  const stockColorClass =
    product.stockStatus === 'In Stock in Bahrain'
      ? 'text-emerald-700'
      : product.stockStatus === 'Low Stock'
      ? 'text-amber-700'
      : 'text-[#1D4ED8]';

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Product Image Area */}
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        <button
          type="button"
          onClick={() => onViewProduct(product)}
          className="w-full h-full block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1D4ED8]"
        >
          <MaterialImage
            src={product.images[0]}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            widthHint={640}
          />
        </button>

        {layoutControls.showWishlist && (
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            className={`absolute top-2 right-2 sm:top-2.5 sm:right-2.5 w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center border transition-colors ${
              isWishlisted
                ? 'bg-white border-rose-200 text-rose-600 shadow-sm'
                : 'bg-white/90 border-slate-200/80 text-slate-600 hover:text-rose-600'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>

      {/* Product Body (Zero-Pill Clean Metadata) */}
      <div className="p-2.5 sm:p-4 flex flex-col flex-1 justify-between gap-2 sm:gap-3">
        <div className="space-y-1 sm:space-y-1.5 min-w-0">
          <div className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs text-slate-500 min-w-0">
            <span className="truncate">{product.category}</span>
            {layoutControls.showProductCardStockBadge && (
              <>
                <span aria-hidden="true" className="shrink-0">·</span>
                <span className={`font-medium truncate ${stockColorClass}`}>
                  {product.stockStatus}
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onViewProduct(product)}
            className="text-left block w-full"
          >
            <h3 className="font-display text-[13px] sm:text-base font-semibold text-[#0F172A] leading-snug line-clamp-2 group-hover:text-[#1D4ED8] transition-colors">
              {product.name}
            </h3>
          </button>

          {(product.sku?.trim() || product.specifications?.finish?.trim()) && (
            <p className="text-[11px] sm:text-xs font-mono text-slate-400 truncate">
              {[
                product.sku?.trim() ? `SKU ${product.sku.trim()}` : '',
                product.specifications?.finish?.trim() || '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>

        <div className="pt-2 sm:pt-3 border-t border-slate-100 flex items-center justify-between gap-1.5 sm:gap-3 min-w-0">
          <div className="min-w-0">
            {layoutControls.showPrices ? (
              product.priceBHD > 0 ? (
                <p className="font-mono text-xs sm:text-sm font-semibold text-[#0F172A] tabular-nums truncate">
                  {formatUnitPrice(product.priceBHD, product.unitType)}
                </p>
              ) : (
                <p className="text-[11px] sm:text-xs font-medium text-[#1D4ED8] truncate">
                  Price on Request
                </p>
              )
            ) : (
              <p className="text-[11px] sm:text-xs font-medium text-[#1D4ED8] truncate">
                Request Quote
              </p>
            )}
          </div>

          {layoutControls.showCartAndCheckout && product.priceBHD > 0 ? (
            <button
              type="button"
              onClick={() => onQuickAdd(product)}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-semibold text-white cta-gradient transition-transform active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>Add</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onViewProduct(product)}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg text-[11px] sm:text-xs font-semibold border border-slate-200 text-[#0F172A] hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <span>Specs</span>
              <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#1D4ED8]" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
