import { useEffect, useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  Heart,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { BulkQuote, LayoutControls, Order, PRODUCT_CATEGORIES, ProductCategory } from '../types';
import { DEFAULT_LAYOUT_CONTROLS } from '../data/catalogDefaults';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';
import { formatBHD, formatTimestamp } from '../utils/formatters';

export type AppView = 'storefront' | 'product' | 'account' | 'admin';

interface NavbarProps {
  storeName: string;
  logoUrl?: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedCategory: ProductCategory | 'All';
  onSelectCategory: (cat: ProductCategory | 'All') => void;
  cartCount: number;
  cartSubtotalBHD: number;
  wishlistCount: number;
  onOpenCart: () => void;
  onOpenQuote: () => void;
  onOpenAuth: () => void;
  onNavigate: (view: AppView) => void;
  currentView: AppView;
  user: User | null;
  isAdmin: boolean;
  pendingAdminCount?: number;
  pendingOrders?: Order[];
  pendingQuotes?: BulkQuote[];
  onOpenPendingAdminItem?: (tab: 'orders' | 'quotes') => void;
  layoutControls?: LayoutControls;
}

export function Navbar({
  storeName,
  logoUrl,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  cartCount,
  cartSubtotalBHD,
  wishlistCount,
  onOpenCart,
  onOpenQuote,
  onOpenAuth,
  onNavigate,
  currentView,
  user,
  isAdmin,
  pendingAdminCount = 0,
  pendingOrders = [],
  pendingQuotes = [],
  onOpenPendingAdminItem,
  layoutControls = DEFAULT_LAYOUT_CONTROLS,
}: NavbarProps) {
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoLoadError, setLogoLoadError] = useState(false);

  const livePendingTotal =
    pendingOrders.length + pendingQuotes.length > 0
      ? pendingOrders.length + pendingQuotes.length
      : pendingAdminCount;

  useEffect(() => {
    setLogoLoadError(false);
  }, [logoUrl]);

  const handleCategoryPick = (cat: ProductCategory | 'All') => {
    onSelectCategory(cat);
    setCategoryOpen(false);
    setMobileMenuOpen(false);
    if (currentView !== 'storefront') {
      onNavigate('storefront');
    }
    const el = document.getElementById('catalog-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-gradient-to-r from-[#0F172A]/95 via-[#172554]/95 to-[#1E3A8A]/95 backdrop-blur-md text-white border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-4 lg:px-8 h-14 lg:h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single-line Company Logo / Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('storefront')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-md py-1"
        >
          {logoUrl && !logoLoadError ? (
            <img
              src={optimizeCloudinaryUrl(logoUrl, 240)}
              alt={storeName}
              referrerPolicy="no-referrer"
              onError={() => setLogoLoadError(true)}
              className="h-8 w-auto max-w-[112px] min-w-[32px] rounded-lg object-contain shrink-0"
            />
          ) : (
            <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#2563EB] to-[#0EA5E9] flex items-center justify-center shrink-0 shadow-sm">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="w-4 h-4 text-white"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M3 20h18M5 20V8l7-4 7 4v12M9 20v-6h6v6" />
              </svg>
            </span>
          )}
          <span className="font-display text-base lg:text-lg font-semibold tracking-tight text-white">
            {storeName}
          </span>
        </button>

        {/* Zone 2: Navigation, Instant Search & Category Dropdown (Desktop) */}
        <div className="hidden lg:flex items-center gap-5 flex-1 min-w-0 justify-center">
          {layoutControls.showNavbarSearch && (
            <div className="relative flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (currentView !== 'storefront') onNavigate('storefront');
                }}
                placeholder="Search marble, SKU, cement..."
                aria-label="Search products by name or SKU"
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-white/10 border border-white/15 text-sm text-white placeholder:text-slate-300 focus:outline-none focus:bg-white/15 focus:border-sky-400 transition-colors"
              />
            </div>
          )}

          {layoutControls.showCategoryMenu && (
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setCategoryOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-100 hover:text-white py-1.5 whitespace-nowrap shrink-0"
              >
                <span>{selectedCategory === 'All' ? 'Categories' : selectedCategory}</span>
                <ChevronDown className="w-4 h-4 text-sky-300" />
              </button>

              {categoryOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setCategoryOpen(false)}
                  />
                  <div className="absolute left-0 mt-2 w-72 bg-white text-[#0F172A] rounded-xl shadow-xl border border-slate-200 py-1.5 z-20">
                    <button
                      type="button"
                      onClick={() => handleCategoryPick('All')}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        selectedCategory === 'All'
                          ? 'bg-blue-50 text-[#1D4ED8] font-semibold'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      All Material Divisions
                    </button>
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => handleCategoryPick(cat)}
                        className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                          selectedCategory === cat
                            ? 'bg-blue-50 text-[#1D4ED8] font-semibold'
                            : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {layoutControls.showBulkQuote && (
            <button
              type="button"
              onClick={onOpenQuote}
              className="text-sm font-medium text-slate-100 hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Bulk Quote
            </button>
          )}

          {user && (
            <button
              type="button"
              onClick={() => onNavigate('account')}
              className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                currentView === 'account'
                  ? 'text-sky-300 underline underline-offset-4'
                  : 'text-slate-100 hover:text-white hover:underline underline-offset-4'
              }`}
            >
              My Orders
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                currentView === 'admin'
                  ? 'text-sky-300 underline underline-offset-4'
                  : 'text-sky-200 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Admin</span>
              {pendingAdminCount > 0 && (
                <span
                  title={`${pendingAdminCount} unprocessed order(s) / BOQ(s)`}
                  className="inline-flex items-center gap-1 px-1.5 h-5 rounded-full bg-amber-400 text-[#0F172A] font-mono text-[11px] font-bold tabular-nums shadow-sm"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                  <span>{pendingAdminCount}</span>
                </span>
              )}
            </button>
          )}
        </div>

        {/* Zone 3: Admin Notifications, Wishlist, Cart Drawer Trigger & Profile / Login */}
        <div className="flex items-center gap-2 lg:gap-3 shrink-0">
          {isAdmin && (
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setCategoryOpen(false);
                  setNotifOpen((prev) => !prev);
                }}
                aria-label="Admin order and BOQ notifications"
                title={
                  livePendingTotal > 0
                    ? `${pendingOrders.length} pending order(s), ${pendingQuotes.length} pending BOQ(s)`
                    : 'All orders & BOQs processed'
                }
                className={`relative inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors ${
                  livePendingTotal > 0
                    ? 'bg-amber-400/20 border-amber-300/60 text-amber-200 hover:bg-amber-400/30'
                    : 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/20'
                }`}
              >
                {livePendingTotal > 0 ? (
                  <BellRing className="w-4 h-4 text-amber-300 animate-pulse" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
                {livePendingTotal > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white font-mono text-[10px] font-bold tabular-nums flex items-center justify-center border border-[#0F172A] shadow">
                    {livePendingTotal}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white text-[#0F172A] rounded-2xl shadow-2xl border border-slate-200 z-30 overflow-hidden">
                    <div className="px-4 py-3 bg-[#0F172A] text-white flex items-center justify-between gap-2">
                      <div>
                        <p className="font-display text-xs font-semibold flex items-center gap-1.5">
                          <BellRing className="w-3.5 h-3.5 text-amber-300" />
                          <span>Pending Admin Queue</span>
                        </p>
                        <p className="text-[11px] text-slate-300 mt-0.5 tabular-nums">
                          {pendingOrders.length} Order{pendingOrders.length === 1 ? '' : 's'} ·{' '}
                          {pendingQuotes.length} Contractor BOQ{pendingQuotes.length === 1 ? '' : 's'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        aria-label="Close notifications"
                        className="text-slate-300 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                      {livePendingTotal === 0 ? (
                        <div className="p-6 text-center space-y-1.5">
                          <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
                          <p className="text-xs font-semibold text-[#0F172A]">
                            All caught up
                          </p>
                          <p className="text-[11px] text-[#475569]">
                            No unprocessed product orders or contractor BOQ requests.
                          </p>
                        </div>
                      ) : (
                        <>
                          {pendingOrders.map((order) => (
                            <div
                              key={order.orderId}
                              className="p-3.5 hover:bg-amber-50/40 transition-colors flex items-start justify-between gap-3"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-semibold">
                                    <ShoppingBag className="w-2.5 h-2.5" />
                                    <span>Product Order</span>
                                  </span>
                                  <span className="font-mono text-[10px] text-slate-400">
                                    {formatTimestamp(order.createdAt)}
                                  </span>
                                </div>
                                <p className="text-xs font-semibold text-[#0F172A] truncate">
                                  {order.customerName} · {order.phoneBahrain}
                                </p>
                                <p className="text-[11px] text-[#0F172A] truncate">
                                  {order.items
                                    .map((it) => `${it.name} (${it.quantity})`)
                                    .join(', ')}
                                </p>
                                <p className="text-[11px] text-[#475569] truncate">
                                  {order.address.city}, Blk {order.address.block}, Rd {order.address.road}, Bldg{' '}
                                  {order.address.building}
                                  {order.address.flatOrVilla ? `, ${order.address.flatOrVilla}` : ''}
                                </p>
                                <p className="font-mono text-[11px] text-[#1D4ED8] tabular-nums">
                                  {order.orderId} · {formatBHD(order.totalBHD)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setNotifOpen(false);
                                  if (onOpenPendingAdminItem) {
                                    onOpenPendingAdminItem('orders');
                                  } else {
                                    onNavigate('admin');
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-semibold shrink-0"
                              >
                                Process
                              </button>
                            </div>
                          ))}

                          {pendingQuotes.map((quote) => (
                            <div
                              key={quote.quoteId}
                              className="p-3.5 hover:bg-blue-50/40 transition-colors flex items-start justify-between gap-3"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-100 text-[#1E3A8A] text-[10px] font-semibold">
                                    <FileSpreadsheet className="w-2.5 h-2.5" />
                                    <span>B2B Bulk Quote</span>
                                  </span>
                                  <span className="font-mono text-[10px] text-slate-400">
                                    {formatTimestamp(quote.createdAt)}
                                  </span>
                                </div>
                                <p className="text-xs font-semibold text-[#0F172A] truncate">
                                  {quote.companyName} · {quote.contactPerson}
                                </p>
                                <p className="font-mono text-[11px] text-[#1D4ED8] truncate">
                                  {quote.quoteId} · {quote.projectLocation}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setNotifOpen(false);
                                  if (onOpenPendingAdminItem) {
                                    onOpenPendingAdminItem('quotes');
                                  } else {
                                    onNavigate('admin');
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-[11px] font-semibold shrink-0"
                              >
                                Review BOQ
                              </button>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {layoutControls.showWishlist && (
            <button
              type="button"
              onClick={() => onNavigate('account')}
              aria-label="Saved Wishlist"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
            >
              <Heart className="w-4 h-4" />
              <span className="tabular-nums text-xs font-mono">{wishlistCount}</span>
            </button>
          )}

          {layoutControls.showCartAndCheckout && (
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4 text-sky-300" />
              <span className="tabular-nums">{cartCount}</span>
              {cartCount > 0 && layoutControls.showPrices && (
                <span className="hidden xl:inline text-xs font-mono text-sky-200 tabular-nums border-l border-white/20 pl-2">
                  {formatBHD(cartSubtotalBHD)}
                </span>
              )}
            </button>
          )}

          {user ? (
            <button
              type="button"
              onClick={() => onNavigate('account')}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white text-[#0F172A] hover:bg-slate-100 text-xs lg:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 max-w-[160px]"
            >
              <UserIcon className="w-3.5 h-3.5 shrink-0 text-[#1D4ED8]" />
              <span className="truncate">{user.displayName || user.email?.split('@')[0]}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white text-[#0F172A] hover:bg-slate-100 text-xs lg:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <UserIcon className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>Sign In</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2 rounded-lg text-white hover:bg-white/10"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu (only rendered when toggled, keeps sticky header <= 56px) */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#0F172A] border-t border-white/10 px-4 py-4 space-y-4">
          {layoutControls.showNavbarSearch && (
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (currentView !== 'storefront') onNavigate('storefront');
                }}
                placeholder="Search product name or SKU..."
                className="w-full h-10 pl-9 pr-3 rounded-lg bg-white/10 border border-white/15 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
              />
            </div>
          )}

          {layoutControls.showCategoryMenu && (
            <div>
              <label className="block text-xs text-slate-300 mb-1.5">Material Division</label>
              <select
                value={selectedCategory}
                onChange={(e) => handleCategoryPick(e.target.value as ProductCategory | 'All')}
                className="w-full h-10 px-3 rounded-lg bg-white/10 border border-white/15 text-sm text-white focus:outline-none"
              >
                <option value="All" className="text-slate-900">All Material Divisions</option>
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat} className="text-slate-900">
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            {layoutControls.showBulkQuote && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenQuote();
                }}
                className="px-3.5 py-2 rounded-lg bg-white/10 text-sm font-medium text-white"
              >
                Request Bulk Quote (B2B)
              </button>
            )}
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('account');
                }}
                className="px-3.5 py-2 rounded-lg bg-white text-[#0F172A] text-sm font-semibold"
              >
                My Account & Orders
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth();
                }}
                className="px-3.5 py-2 rounded-lg bg-white text-[#0F172A] text-sm font-semibold"
              >
                Sign In
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('admin');
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 text-sm font-semibold"
              >
                <span>Admin Console</span>
                {pendingAdminCount > 0 && (
                  <span className="inline-flex items-center gap-1 px-1.5 h-5 rounded-full bg-amber-400 text-[#0F172A] font-mono text-[11px] font-bold tabular-nums">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                    <span>{pendingAdminCount}</span>
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
