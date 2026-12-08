import { useState } from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { CartItem, StorefrontConfig, UNIT_LABELS } from '../types';
import { resolveLayoutControls, resolvePaymentControls } from '../data/catalogDefaults';
import { formatBHD } from '../utils/formatters';
import { MaterialImage } from './MaterialImage';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  storefrontConfig: StorefrontConfig;
  appliedPromo: string;
  onApplyPromo: (code: string) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  storefrontConfig,
  appliedPromo,
  onApplyPromo,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  const [promoInput, setPromoInput] = useState(appliedPromo);
  const [promoFeedback, setPromoFeedback] = useState('');

  if (!isOpen) return null;

  const pc = resolvePaymentControls(storefrontConfig);
  const lc = resolveLayoutControls(storefrontConfig);
  const vatRate = Math.max(0, pc.vatPercent) / 100;

  const subTotalBHD = items.reduce(
    (sum, item) => sum + item.product.priceBHD * item.quantity,
    0
  );

  const validPromo =
    pc.promoEnabled &&
    appliedPromo &&
    storefrontConfig.promoCode &&
    appliedPromo.toUpperCase() === storefrontConfig.promoCode.toUpperCase();

  const discountBHD = validPromo
    ? subTotalBHD * (storefrontConfig.promoDiscountPercent / 100)
    : 0;

  const taxableBHD = Math.max(0, subTotalBHD - discountBHD);
  const vatBHD = taxableBHD * vatRate;
  const totalWithVatBHD = taxableBHD + vatBHD;

  const handlePromoApply = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = promoInput.trim().toUpperCase();
    if (!trimmed) {
      onApplyPromo('');
      setPromoFeedback('');
      return;
    }
    if (
      storefrontConfig.promoCode &&
      trimmed === storefrontConfig.promoCode.toUpperCase() &&
      storefrontConfig.promoDiscountPercent > 0
    ) {
      onApplyPromo(trimmed);
      setPromoFeedback(`${storefrontConfig.promoDiscountPercent}% trade discount applied.`);
    } else {
      setPromoFeedback('Promo code not recognized.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/50 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />
      <aside className="relative w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-slate-200 z-10">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-[#0F172A] text-white">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-sky-300" />
            <h2 className="font-display text-base font-semibold">
              Material Cart ({items.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart drawer"
            className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="font-display text-base font-semibold text-[#0F172A]">
                Your material cart is empty
              </p>
              <p className="text-sm text-[#475569] max-w-xs">
                Browse marble slabs, granite countertops, porcelain tiles, or cement bags to start an order.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.product.id}
                className="flex gap-3.5 pb-4 border-b border-slate-100 last:border-b-0"
              >
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-200">
                  <MaterialImage
                    src={item.product.images[0]}
                    alt={item.product.name}
                    className="w-full h-full object-cover"
                    widthHint={200}
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-[#0F172A] leading-snug line-clamp-2">
                      {item.product.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.product.id)}
                      aria-label={`Remove ${item.product.name}`}
                      className="text-slate-400 hover:text-red-600 p-1 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {lc.showPrices && (
                    <p className="text-xs font-mono text-slate-500 tabular-nums">
                      {formatBHD(item.product.priceBHD)} / {UNIT_LABELS[item.product.unitType]}
                    </p>
                  )}

                  {item.areaNote && (
                    <p className="text-xs text-[#1D4ED8]">{item.areaNote}</p>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <div className="inline-flex items-center border border-slate-300 rounded-lg">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQuantity(
                            item.product.id,
                            Math.max(0.5, Number((item.quantity - (item.product.unitType === 'sqm' ? 0.5 : 1)).toFixed(2)))
                          )
                        }
                        aria-label="Decrease quantity"
                        className="w-7 h-7 flex items-center justify-center text-slate-600 hover:text-[#0F172A]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min="0.5"
                        step={item.product.unitType === 'sqm' ? '0.5' : '1'}
                        value={item.quantity}
                        onChange={(e) =>
                          onUpdateQuantity(
                            item.product.id,
                            Math.max(0.5, parseFloat(e.target.value) || 1)
                          )
                        }
                        className="w-14 text-center font-mono text-xs font-semibold tabular-nums focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQuantity(
                            item.product.id,
                            Number((item.quantity + (item.product.unitType === 'sqm' ? 0.5 : 1)).toFixed(2))
                          )
                        }
                        aria-label="Increase quantity"
                        className="w-7 h-7 flex items-center justify-center text-slate-600 hover:text-[#0F172A]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {lc.showPrices && (
                      <p className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
                        {formatBHD(item.product.priceBHD * item.quantity)}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Totals with dynamic VAT & promo controls */}
        {items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 p-5 space-y-4">
            {pc.promoEnabled && (
              <>
                <form onSubmit={handlePromoApply} className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder={`Promo code (e.g. ${storefrontConfig.promoCode})`}
                      className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-300 bg-white text-xs font-mono uppercase focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3.5 h-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-[#0F172A]"
                  >
                    Apply
                  </button>
                </form>
                {promoFeedback && (
                  <p className={`text-xs ${validPromo ? 'text-emerald-700' : 'text-red-600'}`}>
                    {promoFeedback}
                  </p>
                )}
              </>
            )}

            {lc.showPrices && (
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-[#475569]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatBHD(subTotalBHD)}</span>
                </div>
                {discountBHD > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Promo ({appliedPromo})</span>
                    <span className="font-mono tabular-nums">-{formatBHD(discountBHD)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#475569]">
                  <span>Bahrain VAT ({pc.vatPercent}%)</span>
                  <span className="font-mono tabular-nums">{formatBHD(vatBHD)}</span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between font-semibold text-[#0F172A] text-base">
                  <span>Estimated Total</span>
                  <span className="font-mono tabular-nums text-[#1D4ED8]">
                    {formatBHD(totalWithVatBHD)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Delivery fee ({formatBHD(pc.deliveryFeeBHD)} crane truck
                  {pc.freeDeliveryThresholdBHD > 0
                    ? ` or free for orders ≥ ${formatBHD(pc.freeDeliveryThresholdBHD)}`
                    : ''}
                  ) calculated at checkout.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full py-3 rounded-xl text-sm font-semibold text-white cta-gradient inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <span>Proceed to Bahrain Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
