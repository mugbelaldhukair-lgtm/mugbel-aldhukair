import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { BellRing, Check, FileSpreadsheet, Lock, MapPin, Phone, ShoppingBag, SlidersHorizontal, X } from 'lucide-react';
import { auth } from './firebase';
import {
  BulkQuote,
  CartItem,
  Order,
  PRODUCT_CATEGORIES,
  Product,
  ProductCategory,
  StorefrontConfig,
  UNIT_LABELS,
  UserProfile,
} from './types';
import {
  DEFAULT_STOREFRONT_CONFIG,
  resolveLayoutControls,
  resolvePaymentControls,
  SEED_PRODUCTS,
} from './data/catalogDefaults';
import {
  checkIsAdminUser,
  ensureUserProfile,
  fetchAdminProductMetaMap,
  fetchProducts,
  fetchStorefrontConfig,
  subscribeAllOrdersAdmin,
  subscribeAllQuotesAdmin,
  updateUserProfileFields,
} from './services/firestoreService';
import { formatBHD } from './utils/formatters';
import {
  playNewOrderSound,
  playNewQuoteSound,
  unlockNotificationAudio,
} from './utils/notificationSound';
import { AppView, Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { ProductCard } from './components/ProductCard';
import { ProductDetailView } from './components/ProductDetailView';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { BulkQuoteModal } from './components/BulkQuoteModal';
import { AuthModal } from './components/AuthModal';
import { CustomerDashboard } from './components/CustomerDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { optimizeCloudinaryUrl } from './utils/cloudinary';

export default function App() {
  // Routing state (supports /admin URL directly)
  const [currentView, setCurrentView] = useState<AppView>(() =>
    window.location.pathname === '/admin' ? 'admin' : 'storefront'
  );
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  // Storefront & Catalog state
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [catalogFromFirestore, setCatalogFromFirestore] = useState(false);
  const [storefrontConfig, setStorefrontConfig] = useState<StorefrontConfig>(
    DEFAULT_STOREFRONT_CONFIG
  );
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  // Filter & Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'All'>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [showPromoStrip, setShowPromoStrip] = useState(true);

  // Cart & Wishlist state
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [appliedPromo, setAppliedPromo] = useState('');
  const [guestWishlist, setGuestWishlist] = useState<string[]>([]);

  // Modals & Drawers state
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | undefined>(undefined);
  const [toastMsg, setToastMsg] = useState('');

  // Real-time Admin orders, BOQ quotes, private Custom IDs & audio alert state
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminQuotes, setAdminQuotes] = useState<BulkQuote[]>([]);
  const [adminProductIds, setAdminProductIds] = useState<Record<string, string>>({});
  const [loadingAdminData, setLoadingAdminData] = useState(false);
  const [adminRequestedTab, setAdminRequestedTab] = useState<'overview' | 'products' | 'orders' | 'quotes' | 'controls' | 'settings' | null>(null);
  const userChangedSortRef = useRef(false);
  const [adminSoundEnabled, setAdminSoundEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('bbs_admin_sound') !== 'false';
    } catch {
      return true;
    }
  });
  const soundEnabledRef = useRef(adminSoundEnabled);
  soundEnabledRef.current = adminSoundEnabled;
  const [liveAdminAlert, setLiveAdminAlert] = useState<{
    kind: 'order' | 'quote';
    title: string;
    subtitle: string;
  } | null>(null);
  const [alertMinimized, setAlertMinimized] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(''), 2600);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  const loadCatalogAndConfig = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [catalogRes, configRes] = await Promise.all([
        fetchProducts(),
        fetchStorefrontConfig(),
      ]);
      setProducts(catalogRes.products);
      setCatalogFromFirestore(catalogRes.fromFirestore);
      setStorefrontConfig(configRes);
      if (!userChangedSortRef.current) {
        setSortBy(resolveLayoutControls(configRes).catalogSortDefault);
      }
    } catch {
      // Keep defaults gracefully if network/offline
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const refreshProfile = useCallback(async (activeUser?: User | null) => {
    const target = activeUser ?? auth.currentUser;
    if (!target) return;
    const profile = await ensureUserProfile(target);
    setUserProfile(profile);
  }, []);

  useEffect(() => {
    loadCatalogAndConfig();
  }, [loadCatalogAndConfig]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const [profile, adminFlag] = await Promise.all([
          ensureUserProfile(nextUser),
          checkIsAdminUser(nextUser),
        ]);
        setUserProfile(profile);
        setIsAdmin(adminFlag);
      } else {
        setUserProfile(null);
        setIsAdmin(false);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      if (window.location.pathname === '/admin') {
        setCurrentView('admin');
      } else {
        setCurrentView('storefront');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    const unlock = () => {
      void unlockNotificationAudio();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) {
      setAdminOrders([]);
      setAdminQuotes([]);
      setAdminProductIds({});
      setLiveAdminAlert(null);
      return;
    }

    fetchAdminProductMetaMap()
      .then((map) => setAdminProductIds(map))
      .catch(() => {});

    setLoadingAdminData(true);
    let ordersReady = false;
    let quotesReady = false;

    const unsubOrders = subscribeAllOrdersAdmin(
      (orders, newlyAdded) => {
        setAdminOrders(orders);
        ordersReady = true;
        if (quotesReady) setLoadingAdminData(false);

        const newPending = newlyAdded.filter((o) => o.orderStatus === 'Pending');
        if (newPending.length > 0) {
          const latest = newPending[0];
          if (soundEnabledRef.current) {
            playNewOrderSound();
          }
          setAlertMinimized(false);
          setLiveAdminAlert({
            kind: 'order',
            title: `New Product Order (${latest.orderId})`,
            subtitle: `${latest.customerName} · ${latest.items.map((it) => `${it.name} (${it.quantity})`).join(', ')} · ${latest.address.city}, Blk ${latest.address.block}, Rd ${latest.address.road}, Bldg ${latest.address.building} · ${formatBHD(latest.totalBHD)}`,
          });
        }
      },
      () => {
        ordersReady = true;
        if (quotesReady) setLoadingAdminData(false);
      }
    );

    const unsubQuotes = subscribeAllQuotesAdmin(
      (quotes, newlyAdded) => {
        setAdminQuotes(quotes);
        quotesReady = true;
        if (ordersReady) setLoadingAdminData(false);

        const newPending = newlyAdded.filter((q) => q.status === 'Pending Review');
        if (newPending.length > 0) {
          const latest = newPending[0];
          if (soundEnabledRef.current) {
            playNewQuoteSound();
          }
          setAlertMinimized(false);
          setLiveAdminAlert({
            kind: 'quote',
            title: `New B2B Contractor BOQ (${latest.quoteId})`,
            subtitle: `${latest.companyName} · ${latest.projectLocation}`,
          });
        }
      },
      () => {
        quotesReady = true;
        if (ordersReady) setLoadingAdminData(false);
      }
    );

    return () => {
      unsubOrders();
      unsubQuotes();
    };
  }, [isAdmin]);

  const pendingOrders = useMemo(
    () => adminOrders.filter((o) => o.orderStatus === 'Pending'),
    [adminOrders]
  );
  const pendingQuotes = useMemo(
    () => adminQuotes.filter((q) => q.status === 'Pending Review'),
    [adminQuotes]
  );
  const pendingOrdersCount = pendingOrders.length;
  const pendingQuotesCount = pendingQuotes.length;
  const totalPendingAdminCount = pendingOrdersCount + pendingQuotesCount;

  useEffect(() => {
    if (totalPendingAdminCount === 0) {
      setLiveAdminAlert(null);
      setAlertMinimized(false);
    }
  }, [totalPendingAdminCount]);

  useEffect(() => {
    if (storefrontConfig.storeName) {
      const prefix = isAdmin && totalPendingAdminCount > 0 ? `(${totalPendingAdminCount} Pending) ` : '';
      document.title = `${prefix}${storefrontConfig.storeName} — Architectural Marble, Granite & Building Materials`;
    }
  }, [storefrontConfig.storeName, isAdmin, totalPendingAdminCount]);

  const navigate = (view: AppView) => {
    setCurrentView(view);
    const targetPath = view === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const requireAuth = (reason: string) => {
    setAuthReason(reason);
    setAuthModalOpen(true);
  };

  const activeWishlistIds = userProfile ? userProfile.wishlistIds : guestWishlist;

  const handleToggleWishlist = async (productId: string) => {
    const exists = activeWishlistIds.includes(productId);
    const next = exists
      ? activeWishlistIds.filter((id) => id !== productId)
      : [...activeWishlistIds, productId];

    if (user && userProfile) {
      setUserProfile({ ...userProfile, wishlistIds: next });
      await updateUserProfileFields(user.uid, { wishlistIds: next });
    } else {
      setGuestWishlist(next);
    }
    showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist');
  };

  const handleAddToCart = (product: Product, quantity: number, areaNote?: string) => {
    setCartItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? {
                ...item,
                quantity: Number((item.quantity + quantity).toFixed(2)),
                areaNote: areaNote || item.areaNote,
              }
            : item
        );
      }
      return [...prev, { product, quantity, areaNote }];
    });
    showToast(`Added ${quantity} ${UNIT_LABELS[product.unitType]} of ${product.name}`);
  };

  const handleBuyNow = (product: Product, quantity = 1, areaNote?: string) => {
    setCartItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? {
                ...item,
                quantity: Number(Math.max(item.quantity, quantity).toFixed(2)),
                areaNote: areaNote || item.areaNote,
              }
            : item
        );
      }
      return [...prev, { product, quantity, areaNote }];
    });
    setCartOpen(false);
    setCheckoutOpen(true);
  };

  const handleUpdateCartQty = (productId: string, quantity: number) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, quantity } : item
      )
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const filteredProducts = useMemo(() => {
    const queryLower = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      const matchesCat =
        selectedCategory === 'All' || p.category === selectedCategory;
      const adminCustomId = isAdmin ? (adminProductIds[p.id] || '').toLowerCase() : '';
      const matchesSearch =
        !queryLower ||
        p.name.toLowerCase().includes(queryLower) ||
        p.sku.toLowerCase().includes(queryLower) ||
        p.category.toLowerCase().includes(queryLower) ||
        (p.subCategory || '').toLowerCase().includes(queryLower) ||
        (isAdmin && adminCustomId.includes(queryLower));
      return matchesCat && matchesSearch;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.priceBHD - b.priceBHD);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.priceBHD - a.priceBHD);
    }
    return [...list].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
  }, [products, selectedCategory, searchQuery, sortBy, isAdmin, adminProductIds]);

  const cartSubtotalBHD = cartItems.reduce(
    (sum, item) => sum + item.product.priceBHD * item.quantity,
    0
  );

  const layoutControls = resolveLayoutControls(storefrontConfig);
  const paymentControls = resolvePaymentControls(storefrontConfig);
  const gridColsClass =
    layoutControls.catalogGridColumns === '2'
      ? 'grid grid-cols-2 lg:grid-cols-2 gap-3 sm:gap-6 lg:gap-8'
      : layoutControls.catalogGridColumns === '4'
      ? 'grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 lg:gap-6'
      : 'grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6 lg:gap-8';

  const isMaintenanceLocked = layoutControls.maintenanceMode && !isAdmin;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Slim Dismissible Trade Promo Strip (non-sticky so mobile header <= 15%) */}
      {!isMaintenanceLocked &&
        showPromoStrip &&
        layoutControls.showPromoBanner &&
        storefrontConfig.promoBannerText &&
        currentView === 'storefront' && (
          <div className="bg-[#0F172A] text-slate-200 border-b border-white/10 text-xs py-1.5 px-4">
            <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
              <p className="truncate">
                {storefrontConfig.promoBannerText}
                {paymentControls.promoEnabled &&
                  storefrontConfig.promoCode &&
                  storefrontConfig.promoDiscountPercent > 0 && (
                    <span className="ml-2 font-mono text-sky-300">
                      · Use {storefrontConfig.promoCode} for {storefrontConfig.promoDiscountPercent}% off
                    </span>
                  )}
              </p>
              <button
                type="button"
                onClick={() => setShowPromoStrip(false)}
                aria-label="Dismiss promo banner"
                className="text-slate-400 hover:text-white shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

      {/* Sticky Glassmorphic Gradient-Blue Navbar */}
      <Navbar
        storeName={storefrontConfig.storeName}
        logoUrl={storefrontConfig.logoUrl}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        cartCount={cartItems.length}
        cartSubtotalBHD={cartSubtotalBHD}
        wishlistCount={activeWishlistIds.length}
        onOpenCart={() => setCartOpen(true)}
        onOpenQuote={() => setQuoteOpen(true)}
        onOpenAuth={() => {
          setAuthReason(undefined);
          setAuthModalOpen(true);
        }}
        onNavigate={(v) => {
          if (v === 'account' && !user) {
            requireAuth('Sign in with Google to access your Bahrain orders, saved addresses & quotes.');
            return;
          }
          navigate(v);
        }}
        currentView={currentView}
        user={user}
        isAdmin={isAdmin}
        pendingAdminCount={totalPendingAdminCount}
        pendingOrders={pendingOrders}
        pendingQuotes={pendingQuotes}
        onOpenPendingAdminItem={(tab) => {
          setAdminRequestedTab(tab);
          navigate('admin');
        }}
        layoutControls={layoutControls}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {isMaintenanceLocked && currentView !== 'admin' ? (
          <section className="max-w-xl mx-auto px-4 py-20 text-center">
            <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-5 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6 text-[#1D4ED8]" />
              </div>
              <div className="space-y-2">
                <h1 className="font-display text-2xl font-bold text-[#0F172A]">
                  {storefrontConfig.storeName}
                </h1>
                <p className="text-sm text-[#475569] leading-relaxed">
                  {layoutControls.maintenanceMessage}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {storefrontConfig.whatsappNumber && (
                  <a
                    href={`https://wa.me/${storefrontConfig.whatsappNumber.replace(/[^\d]/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Contact Commercial Desk
                  </a>
                )}
                {!user && (
                  <button
                    type="button"
                    onClick={() => requireAuth('Sign in to access your account or administrator console.')}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                  >
                    Sign In
                  </button>
                )}
              </div>
            </div>
          </section>
        ) : (
          <>
            {currentView === 'storefront' && (
              <>
                {layoutControls.showHeroSection && (
                  <HeroSection
                    config={storefrontConfig}
                    onShopMaterials={() => {
                      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    onRequestQuote={() => setQuoteOpen(true)}
                  />
                )}

                {/* Catalog Section */}
                {layoutControls.showCatalogSection && (
                  <section
                    id="catalog-section"
                    className="max-w-[1440px] mx-auto px-4 lg:px-8 py-12 space-y-8"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
                      <div>
                        <h2 className="font-display text-2xl lg:text-3xl font-bold text-[#0F172A]">
                          {selectedCategory === 'All' ? 'Building Materials & Architectural Stone' : selectedCategory}
                        </h2>
                        <p className="text-sm text-[#475569] mt-1">
                          Showing <span className="font-mono font-semibold tabular-nums text-[#0F172A]">{filteredProducts.length}</span> stocked materials in Bahrain{layoutControls.showPrices ? ' (prices in BHD)' : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <SlidersHorizontal className="w-4 h-4 text-slate-400" />
                        <select
                          value={sortBy}
                          onChange={(e) => {
                            userChangedSortRef.current = true;
                            setSortBy(e.target.value as 'featured' | 'price-asc' | 'price-desc');
                          }}
                          aria-label="Sort products"
                          className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
                        >
                          <option value="featured">Sort: Featured Stock</option>
                          {layoutControls.showPrices && (
                            <>
                              <option value="price-asc">Price: Low to High (BHD)</option>
                              <option value="price-desc">Price: High to Low (BHD)</option>
                            </>
                          )}
                        </select>
                      </div>
                    </div>

                    {/* Interactive Category Filter Buttons */}
                    {layoutControls.showCategoryMenu && (
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
                        <button
                          type="button"
                          onClick={() => setSelectedCategory('All')}
                          className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            selectedCategory === 'All'
                              ? 'bg-[#0F172A] text-white'
                              : 'bg-white border border-slate-200 text-slate-600 hover:text-[#0F172A]'
                          }`}
                        >
                          All Divisions
                        </button>
                        {PRODUCT_CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              selectedCategory === cat
                                ? 'bg-[#1D4ED8] text-white'
                                : 'bg-white border border-slate-200 text-slate-600 hover:text-[#0F172A]'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Product Grid */}
                    {loadingCatalog ? (
                      <div className={gridColsClass}>
                        {Array.from({ length: 6 }).map((_, i) => (
                          <div
                            key={i}
                            className="bg-white border border-slate-200 rounded-xl h-56 sm:h-80 animate-pulse"
                          />
                        ))}
                      </div>
                    ) : filteredProducts.length === 0 ? (
                      <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
                        <p className="font-display text-lg font-semibold text-[#0F172A]">
                          No materials matched your search
                        </p>
                        <p className="text-sm text-[#475569]">
                          Try clearing your search query or switching to All Divisions.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setSelectedCategory('All');
                          }}
                          className="px-4 py-2 rounded-xl text-xs font-semibold text-white cta-gradient"
                        >
                          Reset Filters
                        </button>
                      </div>
                    ) : (
                      <div className={gridColsClass}>
                        {filteredProducts.map((product) => (
                          <ProductCard
                            key={product.id}
                            product={product}
                            isWishlisted={activeWishlistIds.includes(product.id)}
                            onToggleWishlist={handleToggleWishlist}
                            onViewProduct={(prod) => {
                              setSelectedProduct(prod);
                              setCurrentView('product');
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            onQuickAdd={(prod) => handleAddToCart(prod, 1)}
                            layoutControls={layoutControls}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* B2B Contractor BOQ Callout Section */}
                {layoutControls.showB2BBanner && layoutControls.showBulkQuote && (
                  <section className="max-w-[1440px] mx-auto px-4 lg:px-8 pb-14">
                    <div className="rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#0284C7] text-white p-8 lg:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
                      <div className="space-y-2 max-w-2xl">
                        <p className="text-xs font-medium text-sky-200">
                          B2B Commercial Desk · Contractors, Architects &amp; Developers
                        </p>
                        <h2
                          className="font-display text-2xl lg:text-3xl font-bold"
                          style={{ textWrap: 'balance' }}
                        >
                          Tendering a Villa Compound or Commercial Tower in Bahrain?
                        </h2>
                        <p className="text-sm text-slate-200 leading-relaxed">
                          Submit your Bill of Quantities (BOQ) for container-lot marble pricing, crane truck scheduling, and dedicated Salmabad warehouse reservations.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setQuoteOpen(true)}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-[#0F172A] hover:bg-slate-100 font-semibold text-sm whitespace-nowrap shrink-0 shadow-sm"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-[#1D4ED8]" />
                        <span>Upload BOQ &amp; Request Quote</span>
                      </button>
                    </div>
                  </section>
                )}
              </>
            )}

            {currentView === 'product' && selectedProduct && (
              <ProductDetailView
                product={selectedProduct}
                allProducts={products}
                isWishlisted={activeWishlistIds.includes(selectedProduct.id)}
                onToggleWishlist={handleToggleWishlist}
                onAddToCart={handleAddToCart}
                onBuyNow={handleBuyNow}
                onSelectProduct={(prod) => {
                  setSelectedProduct(prod);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onBack={() => navigate('storefront')}
                user={user}
                onRequireAuth={requireAuth}
                layoutControls={layoutControls}
              />
            )}

            {currentView === 'account' && user && (
              <CustomerDashboard
                user={user}
                userProfile={userProfile}
                products={products}
                storefrontConfig={storefrontConfig}
                onRefreshProfile={() => refreshProfile(user)}
                onSelectProduct={(prod) => {
                  setSelectedProduct(prod);
                  setCurrentView('product');
                }}
                onAddToCart={handleAddToCart}
                onToggleWishlist={handleToggleWishlist}
                onBackToStore={() => navigate('storefront')}
              />
            )}
          </>
        )}

        {currentView === 'admin' && (
          <AdminDashboard
            isAdmin={isAdmin}
            products={products}
            catalogFromFirestore={catalogFromFirestore}
            storefrontConfig={storefrontConfig}
            orders={adminOrders}
            quotes={adminQuotes}
            adminProductIds={adminProductIds}
            onUpdateAdminProductId={(productId, customId) => {
              setAdminProductIds((prev) => {
                const next = { ...prev };
                if (customId) {
                  next[productId] = customId;
                } else {
                  delete next[productId];
                }
                return next;
              });
            }}
            loadingAdminData={loadingAdminData}
            soundEnabled={adminSoundEnabled}
            requestedTab={adminRequestedTab}
            onClearRequestedTab={() => setAdminRequestedTab(null)}
            onToggleSound={() => {
              const next = !adminSoundEnabled;
              setAdminSoundEnabled(next);
              try {
                window.localStorage.setItem('bbs_admin_sound', String(next));
              } catch {
                // ignore storage error
              }
              if (next) {
                void unlockNotificationAudio().then(() => {
                  playNewOrderSound();
                });
              }
            }}
            onTestSound={() => {
              void unlockNotificationAudio().then(() => {
                playNewOrderSound();
              });
            }}
            onRefreshCatalog={loadCatalogAndConfig}
            onUpdateStorefrontConfig={(nextConfig) => {
              setStorefrontConfig(nextConfig);
              if (!userChangedSortRef.current) {
                setSortBy(resolveLayoutControls(nextConfig).catalogSortDefault);
              }
            }}
            onRequireAuth={requireAuth}
            onBackToStore={() => navigate('storefront')}
          />
        )}
      </main>

      {/* Clean Architectural Footer */}
      {!isMaintenanceLocked && layoutControls.showFooter && (
        <footer className="bg-[#0F172A] text-slate-300 border-t border-white/10 no-print">
          <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                {storefrontConfig.logoUrl && (
                  <img
                    src={optimizeCloudinaryUrl(storefrontConfig.logoUrl, 240)}
                    alt={storefrontConfig.storeName}
                    referrerPolicy="no-referrer"
                    className="h-7 w-auto max-w-[100px] min-w-[28px] rounded-md object-contain shrink-0"
                  />
                )}
                <p className="font-display text-base font-semibold text-white">
                  {storefrontConfig.storeName}
                </p>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                Architectural marble slabs, granite countertops, rectified porcelain tiles, and structural materials serving the Kingdom of Bahrain.
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <p className="font-semibold text-white">Bahrain Warehouses &amp; Showrooms</p>
              <p className="flex items-center gap-2 text-slate-400">
                <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>Salmabad Industrial Area · Sitra Logistics Yard</span>
              </p>
              <p className="flex items-center gap-2 text-slate-400 font-mono">
                <Phone className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>{storefrontConfig.whatsappNumber || '+973 3900 1122'}</span>
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <p className="font-semibold text-white">Quick Links</p>
              <div className="flex flex-wrap gap-4">
                {layoutControls.showCatalogSection && (
                  <button
                    type="button"
                    onClick={() => navigate('storefront')}
                    className="hover:text-white"
                  >
                    Material Catalog
                  </button>
                )}
                {layoutControls.showBulkQuote && (
                  <button
                    type="button"
                    onClick={() => setQuoteOpen(true)}
                    className="hover:text-white"
                  >
                    B2B Bulk Quote
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    user
                      ? navigate('account')
                      : requireAuth('Sign in to view your Bahrain order history.')
                  }
                  className="hover:text-white"
                >
                  Order Tracking
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => navigate('admin')}
                    className="text-sky-300 hover:text-white"
                  >
                    Admin Console
                  </button>
                )}
              </div>
              <p className="text-slate-500 pt-2">
                © {new Date().getFullYear()} {storefrontConfig.storeName}. Kingdom of Bahrain.
              </p>
            </div>
          </div>
        </footer>
      )}

      {/* Slide-out Cart Drawer */}
      {layoutControls.showCartAndCheckout && (
        <CartDrawer
          isOpen={cartOpen}
          onClose={() => setCartOpen(false)}
          items={cartItems}
          storefrontConfig={storefrontConfig}
          appliedPromo={appliedPromo}
          onApplyPromo={setAppliedPromo}
          onUpdateQuantity={handleUpdateCartQty}
          onRemoveItem={handleRemoveCartItem}
          onProceedToCheckout={() => {
            setCartOpen(false);
            setCheckoutOpen(true);
          }}
        />
      )}

      {/* Bahrain Checkout Modal */}
      {layoutControls.showCartAndCheckout && (
        <CheckoutModal
          isOpen={checkoutOpen}
          onClose={() => setCheckoutOpen(false)}
          items={cartItems}
          appliedPromo={appliedPromo}
          storefrontConfig={storefrontConfig}
          user={user}
          userProfile={userProfile}
          onRequireAuth={requireAuth}
          onOrderCreated={() => {
            setCartItems([]);
            if (user) refreshProfile(user);
          }}
        />
      )}

      {/* B2B Contractor Bulk Quote Modal */}
      <BulkQuoteModal
        isOpen={quoteOpen}
        onClose={() => setQuoteOpen(false)}
        user={user}
        storefrontConfig={storefrontConfig}
        onRequireAuth={requireAuth}
        onQuoteSubmitted={() => showToast('Bulk quote request sent to Bahrain estimating desk')}
      />

      {/* Firebase Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        reasonMessage={authReason}
      />

      {/* Persistent Real-time Admin Notification for Unprocessed Orders & B2B Bulk Quotes */}
      {isAdmin && (liveAdminAlert || (totalPendingAdminCount > 0 && currentView !== 'admin')) && (
        alertMinimized && !liveAdminAlert ? (
          <button
            type="button"
            onClick={() => setAlertMinimized(false)}
            className="fixed top-20 right-4 z-50 inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#0F172A] text-white border border-amber-400/70 shadow-xl hover:bg-[#1E293B] text-xs font-semibold no-print"
          >
            <BellRing className="w-4 h-4 text-amber-300 animate-pulse" />
            <span className="tabular-nums">
              {totalPendingAdminCount} Unprocessed Notification{totalPendingAdminCount > 1 ? 's' : ''}
            </span>
          </button>
        ) : (
          <div className="fixed top-20 right-4 z-50 max-w-sm w-[calc(100%-2rem)] bg-[#0F172A] text-white p-4 rounded-2xl shadow-2xl border border-amber-400/60 flex items-start gap-3 no-print">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-400/50 flex items-center justify-center shrink-0">
              <BellRing className="w-4 h-4 text-amber-300 animate-bounce" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-display text-xs font-semibold text-amber-300">
                {liveAdminAlert
                  ? liveAdminAlert.title
                  : `Pending Admin Action (${totalPendingAdminCount})`}
              </p>
              <p className="text-xs text-slate-200 mt-0.5 truncate">
                {liveAdminAlert
                  ? liveAdminAlert.subtitle
                  : `${pendingOrdersCount} Product Order(s) · ${pendingQuotesCount} B2B Contractor BOQ(s)`}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2.5">
                {pendingOrdersCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAdminRequestedTab('orders');
                      navigate('admin');
                      setLiveAdminAlert(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-[11px] font-semibold"
                  >
                    <ShoppingBag className="w-3 h-3" />
                    <span>Orders ({pendingOrdersCount})</span>
                  </button>
                )}
                {pendingQuotesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAdminRequestedTab('quotes');
                      navigate('admin');
                      setLiveAdminAlert(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-semibold"
                  >
                    <FileSpreadsheet className="w-3 h-3" />
                    <span>BOQ Quotes ({pendingQuotesCount})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setLiveAdminAlert(null);
                    setAlertMinimized(true);
                  }}
                  className="px-2 py-1 rounded-lg text-[11px] text-slate-300 hover:text-white"
                >
                  Minimize
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setLiveAdminAlert(null);
                setAlertMinimized(true);
              }}
              aria-label="Minimize notification"
              className="text-slate-400 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )
      )}

      {/* Subtle Toast Feedback */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-lg border border-white/10 flex items-center gap-2 text-xs font-medium no-print">
          <Check className="w-4 h-4 text-sky-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
