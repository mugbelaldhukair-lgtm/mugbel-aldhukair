import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Crop,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  ImagePlus,
  LayoutGrid,
  LayoutTemplate,
  Lock,
  MapPin,
  Package,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShoppingBag,
  Sliders,
  Sparkles,
  Trash2,
  Truck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  BulkQuote,
  LayoutControls,
  Order,
  OrderStatus,
  PRODUCT_CATEGORIES,
  PaymentControls,
  PaymentStatus,
  Product,
  ProductCategory,
  ProductMerchandising,
  QuoteStatus,
  StockStatus,
  StorefrontConfig,
  UNIT_LABELS,
  UnitType,
} from '../types';
import {
  DEFAULT_LAYOUT_CONTROLS,
  DEFAULT_PAYMENT_CONTROLS,
  HERO_SHOWROOM_IMAGE,
  resolveLayoutControls,
  resolvePaymentControls,
} from '../data/catalogDefaults';
import { auth } from '../firebase';
import {
  deleteCloudinaryImages,
  getDefaultCloudinaryConfig,
  isCloudinaryUrl,
  optimizeCloudinaryUrl,
  uploadToCloudinary,
} from '../utils/cloudinary';
import { formatBHD, formatTimestamp, slugify } from '../utils/formatters';
import {
  buildStandardCategoryDefaults,
  STANDARD_PRODUCT_TEMPLATE_SECTIONS,
} from '../utils/productMerchandising';
import {
  deleteProductAdmin,
  fetchQuoteAttachment,
  saveAdminProductCustomId,
  saveProductAdmin,
  saveStorefrontConfig,
  seedDefaultCatalogToFirestore,
  standardizeExistingProductsAdmin,
  updateOrderStatusAdmin,
  updateQuoteAdmin,
} from '../services/firestoreService';
import { AdminBarcode } from './AdminBarcode';
import { BoqFilePreviewModal, triggerBoqDownload } from './BoqFilePreviewModal';
import { CloudinaryUploader } from './CloudinaryUploader';
import { LogoCropModal } from './LogoCropModal';
import { MaterialImage } from './MaterialImage';

type AdminTab = 'overview' | 'products' | 'orders' | 'quotes' | 'controls' | 'settings';

interface AdminDashboardProps {
  isAdmin: boolean;
  products: Product[];
  catalogFromFirestore: boolean;
  storefrontConfig: StorefrontConfig;
  orders: Order[];
  quotes: BulkQuote[];
  adminProductIds: Record<string, string>;
  onUpdateAdminProductId: (productId: string, customId: string) => void;
  loadingAdminData: boolean;
  soundEnabled: boolean;
  requestedTab?: AdminTab | null;
  onClearRequestedTab?: () => void;
  onToggleSound: () => void;
  onTestSound: () => void;
  onRefreshCatalog: () => Promise<void>;
  onUpdateStorefrontConfig: (config: StorefrontConfig) => void;
  onRequireAuth: (reason: string) => void;
  onBackToStore: () => void;
}

const EMPTY_PRODUCT: Product = {
  id: '',
  sku: '',
  name: '',
  slug: '',
  category: 'Natural Marble & Slabs',
  subCategory: '',
  description: '',
  priceBHD: 0,
  unitType: 'sqm',
  stockQuantity: 0,
  stockStatus: 'In Stock in Bahrain',
  specifications: {
    thickness: '',
    finish: '',
    origin: '',
    dimensions: '',
    waterAbsorption: '',
    weight: '',
    gradeOrStandards: '',
    coveragePerUnit: '',
  },
  images: [],
  relatedProductIds: [],
  isFeatured: false,
};

export function AdminDashboard({
  isAdmin,
  products,
  catalogFromFirestore,
  storefrontConfig,
  orders,
  quotes,
  adminProductIds,
  onUpdateAdminProductId,
  loadingAdminData,
  soundEnabled,
  requestedTab,
  onClearRequestedTab,
  onToggleSound,
  onTestSound,
  onRefreshCatalog,
  onUpdateStorefrontConfig,
  onRequireAuth,
  onBackToStore,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [seeding, setSeeding] = useState(false);
  const [standardizing, setStandardizing] = useState(false);

  useEffect(() => {
    if (requestedTab) {
      setActiveTab(requestedTab);
      onClearRequestedTab?.();
    }
  }, [requestedTab, onClearRequestedTab]);

  // Products CRUD state
  const [prodSearch, setProdSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingAdminCustomId, setEditingAdminCustomId] = useState('');
  const [originalProductImages, setOriginalProductImages] = useState<string[]>([]);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [showOptionalSpecs, setShowOptionalSpecs] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [prodError, setProdError] = useState('');
  const [prodFeedback, setProdFeedback] = useState('');

  // Storefront settings & controls state
  const [configDraft, setConfigDraft] = useState<StorefrontConfig>(storefrontConfig);
  const [savingConfig, setSavingConfig] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState('');
  const [logoCropSource, setLogoCropSource] = useState<{
    file: File | null;
    url?: string;
  } | null>(null);
  const [configSavedMsg, setConfigSavedMsg] = useState('');
  const [confirmingOrderId, setConfirmingOrderId] = useState<string | null>(null);

  useEffect(() => {
    setConfigDraft(storefrontConfig);
  }, [storefrontConfig]);

  const draftLayout = resolveLayoutControls(configDraft);
  const draftPayments = resolvePaymentControls(configDraft);

  const patchLayoutControls = (patch: Partial<LayoutControls>) => {
    setConfigDraft((prev) => ({
      ...prev,
      layoutControls: {
        ...resolveLayoutControls(prev),
        ...patch,
      },
    }));
  };

  const patchPaymentControls = (patch: Partial<PaymentControls>) => {
    setConfigDraft((prev) => ({
      ...prev,
      paymentControls: {
        ...resolvePaymentControls(prev),
        ...patch,
      },
    }));
  };

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-4">
          <AlertTriangle className="w-10 h-10 text-amber-600 mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#0F172A]">
            Admin Access Restricted
          </h1>
          <p className="text-sm text-[#475569]">
            The /admin console is protected by Firebase Role-Based Access Control. Sign in with an authorized administrator account to manage inventory, orders, and Cloudinary media.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onRequireAuth('Sign in with your administrator Google account.')}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-white cta-gradient"
            >
              Sign In as Admin
            </button>
            <button
              type="button"
              onClick={onBackToStore}
              className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-[#0F172A]"
            >
              Return to Store
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalSalesBHD = orders
    .filter((o) => o.orderStatus !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalBHD, 0);
  const lowStockProducts = products.filter(
    (p) => p.stockStatus === 'Low Stock' || p.stockQuantity <= 30
  );
  const pendingOrders = orders.filter((o) => o.orderStatus === 'Pending');
  const pendingQuotes = quotes.filter((q) => q.status === 'Pending Review');

  const handleSeedCatalog = async () => {
    setSeeding(true);
    try {
      await seedDefaultCatalogToFirestore();
      await onRefreshCatalog();
      setProdFeedback('Published standardized 10-SKU catalog structure to Firestore.');
    } finally {
      setSeeding(false);
    }
  };

  const handleStandardizeCatalog = async () => {
    setStandardizing(true);
    setProdFeedback('');
    try {
      const updatedCount = await standardizeExistingProductsAdmin(products);
      await onRefreshCatalog();
      setProdFeedback(
        `Reset & standardized ${updatedCount} Firestore product(s) to the 7-section construction & stone template.`
      );
    } catch (err) {
      setProdFeedback(err instanceof Error ? err.message : 'Unable to standardize catalog.');
    } finally {
      setStandardizing(false);
    }
  };

  const cleanupUnsharedCloudinaryImages = async (
    candidateUrls: string[],
    excludeProductId: string
  ): Promise<{ deletedCount: number; configured: boolean; warning?: string }> => {
    const unshared = candidateUrls.filter(
      (url) =>
        isCloudinaryUrl(url) &&
        !products.some((other) => other.id !== excludeProductId && other.images.includes(url))
    );
    if (unshared.length === 0) {
      return { deletedCount: 0, configured: true };
    }
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) {
      return { deletedCount: 0, configured: true };
    }
    const res = await deleteCloudinaryImages(unshared, idToken);
    if (!res.configured) {
      return {
        deletedCount: 0,
        configured: false,
        warning:
          'Deleted from Firestore. Add CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in server Secrets to auto-delete remote Cloudinary images.',
      };
    }
    if (res.failed.length > 0) {
      return {
        deletedCount: res.deleted.length,
        configured: true,
        warning: `Deleted from Firestore, but ${res.failed.length} Cloudinary image(s) failed: ${res.failed[0].reason}`,
      };
    }
    return { deletedCount: res.deleted.length, configured: true };
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    if (!editingProduct.name.trim()) {
      setProdError('Product Name is required.');
      return;
    }
    setProdError('');
    setProdFeedback('');
    setSavingProduct(true);
    try {
      const prepared: Product = {
        ...editingProduct,
        id: editingProduct.id || `prod_${Date.now()}`,
        name: editingProduct.name.trim(),
        slug: slugify(editingProduct.slug || editingProduct.name),
      };
      await saveProductAdmin(prepared, isNewProduct);
      const savedCustomId = await saveAdminProductCustomId(prepared.id, editingAdminCustomId);
      onUpdateAdminProductId(prepared.id, savedCustomId);

      if (!isNewProduct) {
        const removedUrls = originalProductImages.filter((u) => !prepared.images.includes(u));
        if (removedUrls.length > 0) {
          const cleanup = await cleanupUnsharedCloudinaryImages(removedUrls, prepared.id);
          if (cleanup.warning) {
            setProdFeedback(cleanup.warning);
          } else if (cleanup.deletedCount > 0) {
            setProdFeedback(`Material saved and ${cleanup.deletedCount} removed Cloudinary image(s) deleted.`);
          }
        }
      }

      await onRefreshCatalog();
      setEditingProduct(null);
      setEditingAdminCustomId('');
      setOriginalProductImages([]);
    } catch (err) {
      setProdError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    setProdFeedback('');
    setProdError('');
    setDeletingProductId(product.id);
    try {
      await deleteProductAdmin(product.id);
      onUpdateAdminProductId(product.id, '');
      const cleanup = await cleanupUnsharedCloudinaryImages(product.images, product.id);
      await onRefreshCatalog();
      if (cleanup.warning) {
        setProdFeedback(cleanup.warning);
      } else if (cleanup.deletedCount > 0) {
        setProdFeedback(`Deleted "${product.name}" and ${cleanup.deletedCount} Cloudinary image(s).`);
      } else {
        setProdFeedback(`Deleted "${product.name}" from Firestore.`);
      }
    } catch (err) {
      setProdFeedback(err instanceof Error ? err.message : 'Failed to delete material.');
    } finally {
      setDeletingProductId(null);
    }
  };

  const handleOrderUpdate = async (
    orderId: string,
    orderStatus: OrderStatus,
    paymentStatus: PaymentStatus,
    deliveryNotes: string
  ) => {
    await updateOrderStatusAdmin(orderId, { orderStatus, paymentStatus, deliveryNotes });
  };

  const handleQuoteUpdate = async (
    quoteId: string,
    status: QuoteStatus,
    quotedPriceBHD: number,
    adminNotes: string
  ) => {
    await updateQuoteAdmin(quoteId, { status, quotedPriceBHD, adminNotes });
  };

  const handleLogoUpload = async (file: File) => {
    setLogoUploadError('');
    const cloudConfig = getDefaultCloudinaryConfig(configDraft);
    if (!cloudConfig.cloudName || !cloudConfig.uploadPreset) {
      setLogoUploadError(
        'Enter your Cloudinary Cloud Name and Unsigned Upload Preset below first, or paste a direct logo image URL.'
      );
      setLogoCropSource(null);
      return;
    }
    setUploadingLogo(true);
    try {
      const res = await uploadToCloudinary(file, cloudConfig);
      setConfigDraft((prev) => ({ ...prev, logoUrl: res.optimizedUrl }));
      setLogoCropSource(null);
    } catch (err) {
      setLogoUploadError(err instanceof Error ? err.message : 'Logo upload failed.');
      setLogoCropSource(null);
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setConfigSavedMsg('');
    try {
      const previousLogoUrl = (storefrontConfig.logoUrl || '').trim();
      const nextLogoUrl = (configDraft.logoUrl || '').trim();

      await saveStorefrontConfig(configDraft);

      if (previousLogoUrl && previousLogoUrl !== nextLogoUrl) {
        await cleanupUnsharedCloudinaryImages([previousLogoUrl], '__storefront_logo__').catch(() => {});
      }

      onUpdateStorefrontConfig({
        ...configDraft,
        layoutControls: resolveLayoutControls(configDraft),
        paymentControls: resolvePaymentControls(configDraft),
      });
      setConfigSavedMsg('Storefront layout, payment controls, logo & settings saved live to Firestore.');
    } finally {
      setSavingConfig(false);
    }
  };

  const filteredProducts = products.filter((p) => {
    const q = prodSearch.trim().toLowerCase();
    if (!q) return true;
    const customId = (adminProductIds[p.id] || '').toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      customId.includes(q)
    );
  });

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-8 space-y-6">
      {/* Admin Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#1D4ED8] font-semibold">
            Operations &amp; Inventory Console
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] mt-0.5">
            {storefrontConfig.storeName} Admin
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 gap-1">
            <button
              type="button"
              onClick={onToggleSound}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                soundEnabled
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
              title="Toggle incoming order and BOQ notification chime"
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-[#1D4ED8]" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>
            <button
              type="button"
              onClick={onTestSound}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#1D4ED8] hover:bg-blue-50"
            >
              Test Chime
            </button>
          </div>

          {!catalogFromFirestore && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedCatalog}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100 text-xs font-semibold"
            >
              <Database className="w-4 h-4" />
              <span>{seeding ? 'Publishing...' : 'Publish Default 10 SKUs to Firestore'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIsNewProduct(true);
              setShowOptionalSpecs(false);
              setOriginalProductImages([]);
              setEditingAdminCustomId('');
              setEditingProduct({
                ...EMPTY_PRODUCT,
                specifications: { ...EMPTY_PRODUCT.specifications },
                id: `prod_${Date.now()}`,
              });
              setActiveTab('products');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cta-gradient"
          >
            <Plus className="w-4 h-4" />
            <span>Add Material</span>
          </button>
        </div>
      </div>

      {/* Persistent Unprocessed Orders & BOQs Indicator Banner */}
      {(pendingOrders.length > 0 || pendingQuotes.length > 0) && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400/25 border border-amber-400 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 text-amber-700 animate-pulse" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-[#0F172A]">
                Action Required: Unprocessed Customer Requests
              </p>
              <p className="text-xs text-amber-900 mt-0.5">
                {pendingOrders.length > 0 && (
                  <span className="font-semibold">
                    {pendingOrders.length} Pending Order{pendingOrders.length > 1 ? 's' : ''}
                  </span>
                )}
                {pendingOrders.length > 0 && pendingQuotes.length > 0 && ' · '}
                {pendingQuotes.length > 0 && (
                  <span className="font-semibold">
                    {pendingQuotes.length} Pending BOQ Request{pendingQuotes.length > 1 ? 's' : ''}
                  </span>
                )}{' '}
                — indicators stay active until processed.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {pendingOrders.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm"
              >
                Process Orders ({pendingOrders.length})
              </button>
            )}
            {pendingQuotes.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('quotes')}
                className="px-3.5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-xs font-semibold shadow-sm"
              >
                Review BOQs ({pendingQuotes.length})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tab Bar */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        {(
          [
            { id: 'overview', label: 'Analytics Overview', badge: 0 },
            { id: 'products', label: `Products (${products.length})`, badge: 0 },
            { id: 'orders', label: `Orders (${orders.length})`, badge: pendingOrders.length },
            { id: 'quotes', label: `Bulk Quotes (${quotes.length})`, badge: pendingQuotes.length },
            { id: 'controls', label: 'Layout & Payments', badge: 0 },
            { id: 'settings', label: 'Branding, Logo & Cloudinary', badge: 0 },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-slate-600 hover:text-[#0F172A]'
            }`}
          >
            <span>{tab.label}</span>
            {tab.badge > 0 && (
              <span className="inline-flex items-center gap-1 px-1.5 h-5 rounded-full bg-amber-400 text-[#0F172A] font-mono text-[11px] font-bold tabular-nums">
                <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                <span>{tab.badge}</span>
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
              <p className="text-xs text-[#475569]">Total Sales (BHD)</p>
              <p className="font-mono text-2xl font-bold text-[#0F172A] tabular-nums">
                {formatBHD(totalSalesBHD)}
              </p>
              <p className="text-xs text-slate-400">Active non-cancelled orders</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
              <p className="text-xs text-[#475569]">Total Orders</p>
              <p className="font-mono text-2xl font-bold text-[#1D4ED8] tabular-nums">
                {orders.length}
              </p>
              <p className="text-xs text-slate-400">
                {orders.filter((o) => o.orderStatus === 'Pending').length} awaiting confirmation
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
              <p className="text-xs text-[#475569]">Low Stock Alerts</p>
              <p className="font-mono text-2xl font-bold text-amber-600 tabular-nums">
                {lowStockProducts.length}
              </p>
              <p className="text-xs text-slate-400">SKUs at or below threshold</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
              <p className="text-xs text-[#475569]">Pending B2B Quotes</p>
              <p className="font-mono text-2xl font-bold text-[#0284C7] tabular-nums">
                {pendingQuotes.length}
              </p>
              <p className="text-xs text-slate-400">Contractor BOQs awaiting price</p>
            </div>
          </div>

          {(pendingOrders.length > 0 || pendingQuotes.length > 0) && (
            <div className="bg-white border-2 border-amber-300 rounded-2xl p-5 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-300 flex items-center justify-center shrink-0">
                    <BellRing className="w-4 h-4 text-amber-700 animate-pulse" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0F172A]">
                      Live Pending Notifications — Requires Processing
                    </h2>
                    <p className="text-xs text-[#475569]">
                      Product orders and B2B contractor BOQ requests remain highlighted here until processed.
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-mono text-xs font-bold tabular-nums">
                  {pendingOrders.length + pendingQuotes.length} Active
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Pending Product Orders Column */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                      <ShoppingBag className="w-3.5 h-3.5 text-amber-600" />
                      <span>Pending Product Orders ({pendingOrders.length})</span>
                    </p>
                    {pendingOrders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                      >
                        Open Orders Tab
                      </button>
                    )}
                  </div>

                  {pendingOrders.length === 0 ? (
                    <p className="text-xs text-slate-500 flex items-center gap-1.5 py-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>All product orders processed.</span>
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {pendingOrders.map((order) => {
                        const itemSummary = order.items
                          .map((it) => `${it.name} (${it.quantity} ${UNIT_LABELS[it.unitType]})`)
                          .join(', ');
                        const addrSummary = [
                          order.address.city,
                          `Block ${order.address.block}`,
                          `Road ${order.address.road}`,
                          `Bldg ${order.address.building}`,
                          order.address.flatOrVilla ? order.address.flatOrVilla : '',
                        ]
                          .filter(Boolean)
                          .join(', ');

                        return (
                          <div
                            key={order.orderId}
                            className="bg-white border border-amber-200 rounded-xl p-3 flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-xs font-semibold text-[#0F172A] truncate">
                                {order.customerName} · {order.phoneBahrain}
                              </p>
                              <p className="text-[11px] text-[#0F172A] truncate" title={itemSummary}>
                                <span className="font-semibold text-amber-800">
                                  {order.items.length} item{order.items.length === 1 ? '' : 's'}:
                                </span>{' '}
                                {itemSummary}
                              </p>
                              <p className="text-[11px] text-[#475569] truncate" title={addrSummary}>
                                <span className="font-semibold">Address:</span> {addrSummary}
                                {order.address.landmark ? ` (${order.address.landmark})` : ''}
                              </p>
                              <p className="font-mono text-[11px] text-[#1D4ED8] tabular-nums truncate">
                                {order.orderId} · {formatBHD(order.totalBHD)} · {formatTimestamp(order.createdAt)}
                              </p>
                            </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={confirmingOrderId === order.orderId}
                              onClick={async () => {
                                setConfirmingOrderId(order.orderId);
                                try {
                                  await handleOrderUpdate(
                                    order.orderId,
                                    'Confirmed',
                                    order.paymentStatus,
                                    order.deliveryNotes || ''
                                  );
                                } finally {
                                  setConfirmingOrderId(null);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold disabled:opacity-60 whitespace-nowrap"
                            >
                              {confirmingOrderId === order.orderId ? '...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveTab('orders')}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-[#0F172A]"
                            >
                              Details
                            </button>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Pending B2B Contractor Bulk Quotes Column */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      <span>B2B Contractor Bulk Quotes ({pendingQuotes.length})</span>
                    </p>
                    {pendingQuotes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('quotes')}
                        className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                      >
                        Open Quotes Tab
                      </button>
                    )}
                  </div>

                  {pendingQuotes.length === 0 ? (
                    <p className="text-xs text-slate-500 flex items-center gap-1.5 py-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>All B2B contractor BOQ quotes processed.</span>
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {pendingQuotes.map((quote) => (
                        <div
                          key={quote.quoteId}
                          className="bg-white border border-blue-200 rounded-xl p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#0F172A] truncate">
                              {quote.companyName} · {quote.contactPerson}
                            </p>
                            <p className="font-mono text-[11px] text-[#1D4ED8] truncate">
                              {quote.quoteId} · {quote.projectLocation} · {formatTimestamp(quote.createdAt)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveTab('quotes')}
                            className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white text-[11px] font-semibold shrink-0 whitespace-nowrap"
                          >
                            Review &amp; Quote
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Low Stock Materials in Bahrain
              </h2>
              {lowStockProducts.length === 0 ? (
                <p className="text-sm text-[#475569]">All catalog SKUs are sufficiently stocked.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-sm">
                  {lowStockProducts.map((p) => (
                    <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                      <span className="font-medium text-[#0F172A] truncate">{p.name}</span>
                      <span className="font-mono text-xs text-amber-700 font-semibold tabular-nums shrink-0">
                        {p.stockQuantity} {UNIT_LABELS[p.unitType]} left
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Recent Orders
              </h2>
              {loadingAdminData ? (
                <p className="text-sm text-slate-500">Loading orders...</p>
              ) : orders.length === 0 ? (
                <p className="text-sm text-[#475569]">No orders placed yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-sm">
                  {orders.slice(0, 5).map((o) => (
                    <div key={o.orderId} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-[#0F172A] truncate">
                          {o.customerName} · {o.address.city}, Blk {o.address.block}, Rd {o.address.road}, Bldg {o.address.building}
                        </p>
                        <p className="text-xs text-[#475569] truncate">
                          {o.items.map((it) => `${it.name} (${it.quantity} ${UNIT_LABELS[it.unitType]})`).join(', ')}
                        </p>
                        <p className="font-mono text-[11px] text-slate-400">{o.orderId}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono font-semibold text-[#0F172A] tabular-nums">
                          {formatBHD(o.totalBHD)}
                        </p>
                        <p className="text-xs text-[#1D4ED8]">{o.orderStatus}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Products CRUD Tab */}
      {activeTab === 'products' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                placeholder="Filter by name, SKU, or Admin Custom ID..."
                className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {catalogFromFirestore && (
                <button
                  type="button"
                  disabled={standardizing}
                  onClick={handleStandardizeCatalog}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-xs font-semibold text-[#1D4ED8] disabled:opacity-60"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {standardizing ? 'Standardizing...' : 'Reset & Standardize Product Structures'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setIsNewProduct(true);
                  setShowOptionalSpecs(false);
                  setOriginalProductImages([]);
                  setEditingAdminCustomId('');
                  setEditingProduct({
                    ...EMPTY_PRODUCT,
                    specifications: { ...EMPTY_PRODUCT.specifications },
                    id: `prod_${Date.now()}`,
                  });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-white cta-gradient"
              >
                <Plus className="w-4 h-4" />
                <span>New Material SKU</span>
              </button>
            </div>
          </div>

          {prodFeedback && (
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-[#1E3A8A] flex items-center justify-between gap-2">
              <span>{prodFeedback}</span>
              <button
                type="button"
                onClick={() => setProdFeedback('')}
                className="text-slate-500 hover:text-slate-800"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <th className="py-3 px-4">Material</th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Admin Custom ID</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Price (BHD)</th>
                  <th className="py-3 px-4 text-right">Stock</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((p) => {
                  const privateId = adminProductIds[p.id] || '';
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                            <MaterialImage
                              src={p.images[0]}
                              alt={p.name}
                              className="w-full h-full object-cover"
                              widthHint={120}
                            />
                          </div>
                          <span className="font-medium text-[#0F172A] max-w-xs truncate">
                            {p.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-500">
                        {p.sku || '—'}
                      </td>
                      <td className="py-3 px-4">
                        {privateId ? (
                          <span
                            title={privateId}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 text-amber-300 font-mono text-[11px] max-w-[190px]"
                          >
                            <Lock className="w-3 h-3 shrink-0" />
                            <span className="truncate">{privateId}</span>
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{p.category}</td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#0F172A] tabular-nums">
                        {p.priceBHD > 0
                          ? `${formatBHD(p.priceBHD)} / ${UNIT_LABELS[p.unitType]}`
                          : 'Price on Request'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        <span
                          className={
                            p.stockStatus === 'Low Stock' ? 'text-amber-700 font-semibold' : 'text-slate-700'
                          }
                        >
                          {p.stockQuantity} ({p.stockStatus})
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewProduct(false);
                              setShowOptionalSpecs(true);
                              setOriginalProductImages([...p.images]);
                              setEditingAdminCustomId(adminProductIds[p.id] || '');
                              setEditingProduct({ ...p });
                            }}
                            aria-label={`Edit ${p.name}`}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingProductId === p.id}
                            onClick={() => handleDeleteProduct(p)}
                            aria-label={`Delete ${p.name}`}
                            className="p-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-600 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Orders Management Tab */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <ShoppingBag className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-display text-base font-semibold text-[#0F172A]">
                No customer orders found
              </p>
            </div>
          ) : (
            [...pendingOrders, ...orders.filter((o) => o.orderStatus !== 'Pending')].map((order) => (
              <AdminOrderRow
                key={order.orderId}
                order={order}
                adminProductIds={adminProductIds}
                onSave={handleOrderUpdate}
              />
            ))
          )}
        </div>
      )}

      {/* Bulk Quotes Management Tab */}
      {activeTab === 'quotes' && (
        <div className="space-y-4">
          {quotes.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <FileSpreadsheet className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-display text-base font-semibold text-[#0F172A]">
                No contractor BOQ requests yet
              </p>
            </div>
          ) : (
            [...pendingQuotes, ...quotes.filter((q) => q.status !== 'Pending Review')].map((quote) => (
              <AdminQuoteRow
                key={quote.quoteId}
                quote={quote}
                onSave={handleQuoteUpdate}
              />
            ))
          )}
        </div>
      )}

      {/* Layout & Payment System Controls Tab */}
      {activeTab === 'controls' && (
        <form onSubmit={handleSaveConfig} className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <Sliders className="w-5 h-5 text-[#1D4ED8]" />
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                    App Layout, Visibility &amp; Payment System Controls
                  </h2>
                  <p className="text-xs text-[#475569]">
                    Hide or show any storefront layout section, pricing, cart, payment method, delivery option, or lock the storefront for maintenance.
                  </p>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingConfig}
                className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white cta-gradient disabled:opacity-60 shrink-0"
              >
                {savingConfig ? 'Saving Controls...' : 'Save & Apply Controls'}
              </button>
            </div>

            {configSavedMsg && (
              <p className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                {configSavedMsg}
              </p>
            )}

            {/* Quick Mode Presets */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <p className="text-xs font-semibold text-[#0F172A]">Quick Mode Presets</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    patchLayoutControls({ ...DEFAULT_LAYOUT_CONTROLS });
                    patchPaymentControls({ ...DEFAULT_PAYMENT_CONTROLS });
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-[#0F172A]"
                >
                  Full E-Commerce Mode
                </button>
                <button
                  type="button"
                  onClick={() => {
                    patchLayoutControls({
                      maintenanceMode: false,
                      showPrices: false,
                      showCartAndCheckout: false,
                      showBulkQuote: true,
                      showCatalogSection: true,
                    });
                    patchPaymentControls({ paymentsEnabled: false });
                  }}
                  className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-xs font-semibold text-[#1D4ED8]"
                >
                  B2B Catalog &amp; Quote Only (Hide Prices &amp; Cart)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    patchLayoutControls({ showCartAndCheckout: true, showPrices: true });
                    patchPaymentControls({ paymentsEnabled: false });
                  }}
                  className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-900"
                >
                  Hide All Payment Options
                </button>
                <button
                  type="button"
                  onClick={() => patchLayoutControls({ maintenanceMode: !draftLayout.maintenanceMode })}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                    draftLayout.maintenanceMode
                      ? 'border-red-500 bg-red-600 text-white'
                      : 'border-red-200 bg-red-50 hover:bg-red-100 text-red-700'
                  }`}
                >
                  {draftLayout.maintenanceMode ? 'Maintenance Lock Active' : 'Enable Maintenance Lock'}
                </button>
              </div>
            </div>

            {/* Maintenance Mode Lock Box */}
            <div
              className={`p-4 rounded-xl border space-y-3 ${
                draftLayout.maintenanceMode
                  ? 'bg-red-50/70 border-red-300'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
                    <Lock className="w-4 h-4 text-red-600" />
                    <span>Storefront Maintenance / Private Lock</span>
                  </p>
                  <p className="text-xs text-[#475569] mt-0.5">
                    When enabled, visitors see your maintenance notice while Admin retains full access.
                  </p>
                </div>
                <VisibilitySwitch
                  enabled={!draftLayout.maintenanceMode}
                  onToggle={() =>
                    patchLayoutControls({ maintenanceMode: !draftLayout.maintenanceMode })
                  }
                  onLabel="Store Live"
                  offLabel="Locked (Hidden)"
                />
              </div>
              {draftLayout.maintenanceMode && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Visitor Maintenance Message
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={draftLayout.maintenanceMessage}
                    onChange={(e) => patchLayoutControls({ maintenanceMessage: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-red-200 bg-white text-xs"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Column 1: Layout Sections & Navigation Visibility */}
              <div className="rounded-xl border border-slate-200 p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  <LayoutGrid className="w-4 h-4 text-[#1D4ED8]" />
                  <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                    Storefront Layout &amp; Sections (Show / Hide)
                  </h3>
                </div>

                <div className="divide-y divide-slate-100">
                  {(
                    [
                      { key: 'showPromoBanner', label: 'Top Announcement / Promo Strip', desc: 'Slim announcement bar above the header' },
                      { key: 'showNavbarSearch', label: 'Header Search Bar', desc: 'Search input in desktop & mobile navigation' },
                      { key: 'showCategoryMenu', label: 'Category Menu & Filter Tabs', desc: 'Categories dropdown and catalog division buttons' },
                      { key: 'showHeroSection', label: 'Hero Banner Section', desc: 'Homepage main headline, buttons & showroom photo' },
                      { key: 'showHeroCapabilitiesStrip', label: 'Hero 4-Column Supply Strip', desc: 'Crane fleet, pickup, calculator & BenefitPay highlights' },
                      { key: 'showCatalogSection', label: 'Product Catalog Grid', desc: 'Building materials & architectural stone listing' },
                      { key: 'showPrices', label: 'Product Prices (BHD)', desc: 'Hide prices to run a quote-request showcase' },
                      { key: 'showCartAndCheckout', label: 'Cart Drawer & Checkout', desc: 'Add-to-cart buttons, cart drawer, and checkout modal' },
                      { key: 'showWishlist', label: 'Wishlist / Saved Materials', desc: 'Heart icons on cards, header, and product detail' },
                      { key: 'showBulkQuote', label: 'B2B Bulk Quote / BOQ Actions', desc: 'Bulk Quote button in header, hero, and sample trigger' },
                      { key: 'showProductCardStockBadge', label: 'Stock Availability Labels', desc: 'In Stock / Low Stock indicator on catalog cards' },
                      { key: 'showAreaCalculator', label: 'Area +10% Wastage Calculator', desc: 'Interactive sq.m calculator on product detail page' },
                      { key: 'showProductReviews', label: 'Customer & Contractor Reviews', desc: 'Ratings and review form on product detail page' },
                      { key: 'showB2BBanner', label: 'Bottom B2B Tender Callout Banner', desc: 'Contractor BOQ gradient banner below catalog' },
                      { key: 'showFooter', label: 'Website Footer', desc: 'Showroom addresses, quick links, and copyright bar' },
                    ] as const
                  ).map((item) => (
                    <div key={item.key} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F172A]">{item.label}</p>
                        <p className="text-[11px] text-slate-500">{item.desc}</p>
                      </div>
                      <VisibilitySwitch
                        enabled={Boolean(draftLayout[item.key])}
                        onToggle={() =>
                          patchLayoutControls({ [item.key]: !draftLayout[item.key] })
                        }
                      />
                    </div>
                  ))}
                </div>

                {/* Grid Columns & Default Sort */}
                <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Desktop Product Grid Columns
                    </label>
                    <select
                      value={draftLayout.catalogGridColumns}
                      onChange={(e) =>
                        patchLayoutControls({
                          catalogGridColumns: e.target.value as LayoutControls['catalogGridColumns'],
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                    >
                      <option value="2">2 Columns (Wide Showcase)</option>
                      <option value="3">3 Columns (Standard)</option>
                      <option value="4">4 Columns (Compact Density)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Default Catalog Sort Order
                    </label>
                    <select
                      value={draftLayout.catalogSortDefault}
                      onChange={(e) =>
                        patchLayoutControls({
                          catalogSortDefault: e.target.value as LayoutControls['catalogSortDefault'],
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                    >
                      <option value="featured">Featured Stock First</option>
                      <option value="price-asc">Price: Low to High</option>
                      <option value="price-desc">Price: High to Low</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Column 2: Payment System, Gateways, Delivery & Tax Controls */}
              <div className="space-y-5">
                <div className="rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-[#1D4ED8]" />
                      <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                        Payment System Master Control
                      </h3>
                    </div>
                    <VisibilitySwitch
                      enabled={draftPayments.paymentsEnabled}
                      onToggle={() =>
                        patchPaymentControls({ paymentsEnabled: !draftPayments.paymentsEnabled })
                      }
                      onLabel="Active"
                      offLabel="Hidden"
                    />
                  </div>

                  {!draftPayments.paymentsEnabled && (
                    <p className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                      Payment method selection is hidden at checkout. Customers can still submit orders as Direct Confirmation / Invoice Review unless Cart &amp; Checkout is also hidden.
                    </p>
                  )}

                  <div className="divide-y divide-slate-100">
                    {(
                      [
                        { key: 'enableBenefitPay', label: 'BenefitPay (QR / Ref Transfer)', desc: 'Show Bahrain BenefitPay merchant transfer option' },
                        { key: 'enableCard', label: 'Credit / Debit Card', desc: 'Show card verification / Tap gateway option' },
                        { key: 'enableCashOnDelivery', label: 'Cash on Delivery (COD)', desc: 'Allow paying cash on crane truck arrival' },
                        { key: 'enableWhatsAppOrder', label: 'WhatsApp Order Confirmation', desc: 'Allow direct WhatsApp invoice confirmation' },
                        { key: 'requirePaymentReceipt', label: 'Require BenefitPay Ref / Receipt', desc: 'Make reference number or receipt mandatory for BenefitPay' },
                        { key: 'promoEnabled', label: 'Promo Code Field in Cart', desc: 'Allow buyers to enter promo codes in cart drawer' },
                      ] as const
                    ).map((item) => (
                      <div key={item.key} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0F172A]">{item.label}</p>
                          <p className="text-[11px] text-slate-500">{item.desc}</p>
                        </div>
                        <VisibilitySwitch
                          enabled={Boolean(draftPayments[item.key])}
                          onToggle={() =>
                            patchPaymentControls({ [item.key]: !draftPayments[item.key] })
                          }
                          onLabel="Enabled"
                          offLabel="Hidden"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Merchant Payment Credentials */}
                  <div className="pt-3 border-t border-slate-200 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          BenefitPay Merchant Alias
                        </label>
                        <input
                          type="text"
                          maxLength={80}
                          value={draftPayments.benefitPayAlias}
                          onChange={(e) =>
                            patchPaymentControls({ benefitPayAlias: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          BenefitPay IBAN
                        </label>
                        <input
                          type="text"
                          maxLength={80}
                          value={draftPayments.benefitPayIban}
                          onChange={(e) =>
                            patchPaymentControls({ benefitPayIban: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Card Checkout Note
                      </label>
                      <input
                        type="text"
                        maxLength={240}
                        value={draftPayments.cardGatewayNote}
                        onChange={(e) =>
                          patchPaymentControls({ cardGatewayNote: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Delivery Methods, VAT & Fee Controls */}
                <div className="rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                    <Truck className="w-4 h-4 text-[#1D4ED8]" />
                    <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                      Delivery Options, VAT &amp; Fee Rules
                    </h3>
                  </div>

                  <div className="divide-y divide-slate-100">
                    <div className="py-2 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#0F172A]">Crane / Flatbed Truck Delivery</p>
                        <p className="text-[11px] text-slate-500">Show truck delivery method at checkout</p>
                      </div>
                      <VisibilitySwitch
                        enabled={draftPayments.enableTruckDelivery}
                        onToggle={() =>
                          patchPaymentControls({
                            enableTruckDelivery: !draftPayments.enableTruckDelivery,
                          })
                        }
                        onLabel="Enabled"
                        offLabel="Hidden"
                      />
                    </div>
                    <div className="py-2 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#0F172A]">Warehouse Pickup (Salmabad / Sitra)</p>
                        <p className="text-[11px] text-slate-500">Allow self-collection at BHD 0.000 fee</p>
                      </div>
                      <VisibilitySwitch
                        enabled={draftPayments.enableWarehousePickup}
                        onToggle={() =>
                          patchPaymentControls({
                            enableWarehousePickup: !draftPayments.enableWarehousePickup,
                          })
                        }
                        onLabel="Enabled"
                        offLabel="Hidden"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        VAT Rate (%)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="30"
                        step="0.5"
                        value={draftPayments.vatPercent}
                        onChange={(e) =>
                          patchPaymentControls({
                            vatPercent: Math.min(30, Math.max(0, Number(e.target.value) || 0)),
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Delivery Fee (BHD)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="500"
                        step="0.5"
                        value={draftPayments.deliveryFeeBHD}
                        onChange={(e) =>
                          patchPaymentControls({
                            deliveryFeeBHD: Math.min(500, Math.max(0, Number(e.target.value) || 0)),
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Free Delivery ≥ (BHD)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="50000"
                        step="10"
                        value={draftPayments.freeDeliveryThresholdBHD}
                        onChange={(e) =>
                          patchPaymentControls({
                            freeDeliveryThresholdBHD: Math.min(
                              50000,
                              Math.max(0, Number(e.target.value) || 0)
                            ),
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="submit"
                disabled={savingConfig}
                className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white cta-gradient disabled:opacity-60"
              >
                {savingConfig ? 'Saving Controls...' : 'Save Layout & Payment Controls'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Banner, Branding, Promo & Cloudinary Settings Tab */}
      {activeTab === 'settings' && (
        <form
          onSubmit={handleSaveConfig}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6 max-w-3xl"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
            <LayoutTemplate className="w-5 h-5 text-[#1D4ED8]" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                Storefront Branding, Banners &amp; Cloudinary CDN
              </h2>
              <p className="text-xs text-[#475569]">
                Customize your homepage gradient banner, trade discount code, and Cloudinary upload preset.
              </p>
            </div>
          </div>

          {configSavedMsg && (
            <p className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
              {configSavedMsg}
            </p>
          )}

          {/* Admin-Only Website Logo & Brand Name */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                Website Logo &amp; Brand Name
              </h3>
              <p className="text-xs text-[#475569] mt-0.5">
                Visible and editable only to administrators. Updates the navbar, footer, and PDF invoices.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="h-14 min-w-[56px] max-w-[140px] px-1.5 rounded-xl overflow-hidden bg-gradient-to-br from-[#0F172A] to-[#1D4ED8] flex items-center justify-center shrink-0 border border-slate-200">
                {configDraft.logoUrl ? (
                  <img
                    src={optimizeCloudinaryUrl(configDraft.logoUrl, 240)}
                    alt={configDraft.storeName || 'Website logo'}
                    referrerPolicy="no-referrer"
                    className="h-11 w-auto max-w-[128px] rounded-lg object-contain"
                  />
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    className="w-6 h-6 text-white"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M3 20h18M5 20V8l7-4 7 4v12M9 20v-6h6v6" />
                  </svg>
                )}
              </div>

              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-[#0F172A] cursor-pointer">
                    <ImagePlus className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    <span>{uploadingLogo ? 'Optimizing ≤ 90 KB...' : 'Upload & Crop Logo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingLogo}
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) {
                          setLogoUploadError('');
                          setLogoCropSource({ file: f });
                        }
                      }}
                    />
                  </label>

                  {configDraft.logoUrl && (
                    <button
                      type="button"
                      disabled={uploadingLogo}
                      onClick={() => {
                        setLogoUploadError('');
                        setLogoCropSource({
                          file: null,
                          url: optimizeCloudinaryUrl(configDraft.logoUrl || '', 720),
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-xs font-semibold text-[#1D4ED8] disabled:opacity-50"
                    >
                      <Crop className="w-3.5 h-3.5" />
                      <span>Crop / Adjust</span>
                    </button>
                  )}

                  {configDraft.logoUrl && (
                    <button
                      type="button"
                      onClick={() => setConfigDraft({ ...configDraft, logoUrl: '' })}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Default Icon</span>
                    </button>
                  )}
                </div>

                <input
                  type="url"
                  value={configDraft.logoUrl || ''}
                  onChange={(e) => setConfigDraft({ ...configDraft, logoUrl: e.target.value })}
                  placeholder="Or paste custom logo URL (https://res.cloudinary.com/...)"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:border-[#1D4ED8]"
                />
                {logoUploadError && (
                  <p className="text-xs text-amber-800">{logoUploadError}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Website / Storefront Name *
                </label>
                <input
                  type="text"
                  required
                  value={configDraft.storeName}
                  onChange={(e) => setConfigDraft({ ...configDraft, storeName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  WhatsApp Orders Number (+973)
                </label>
                <input
                  type="text"
                  value={configDraft.whatsappNumber || ''}
                  onChange={(e) => setConfigDraft({ ...configDraft, whatsappNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Top Promo Announcement Strip Text
            </label>
            <input
              type="text"
              maxLength={140}
              value={configDraft.promoBannerText || ''}
              onChange={(e) => setConfigDraft({ ...configDraft, promoBannerText: e.target.value })}
              placeholder="Trade Contractor Pricing · Same-Day Dispatch from Salmabad & Sitra"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Hero Banner Headline
            </label>
            <input
              type="text"
              required
              value={configDraft.heroHeadline}
              onChange={(e) => setConfigDraft({ ...configDraft, heroHeadline: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Hero Subheadline
            </label>
            <textarea
              rows={2}
              required
              value={configDraft.heroSubheadline}
              onChange={(e) => setConfigDraft({ ...configDraft, heroSubheadline: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Hero Showroom Image URL
            </label>
            <input
              type="text"
              maxLength={500}
              value={configDraft.heroImageUrl || ''}
              onChange={(e) => setConfigDraft({ ...configDraft, heroImageUrl: e.target.value })}
              placeholder={HERO_SHOWROOM_IMAGE}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Active Promo Code
              </label>
              <input
                type="text"
                value={configDraft.promoCode}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, promoCode: e.target.value.toUpperCase() })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Discount Percentage (%)
              </label>
              <input
                type="number"
                min="0"
                max="50"
                value={configDraft.promoDiscountPercent}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    promoDiscountPercent: Number(e.target.value) || 0,
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h3 className="font-display text-sm font-semibold text-[#0F172A]">
              Cloudinary Media Upload Configuration
            </h3>
            <p className="text-xs text-[#475569]">
              Create an unsigned upload preset in your Cloudinary Dashboard (Settings → Upload → Upload presets) to upload slab textures directly to CDN with automatic <span className="font-mono">f_auto, q_auto</span> optimization. To also auto-delete Cloudinary images when a product is deleted, add <span className="font-mono">CLOUDINARY_API_KEY</span> and <span className="font-mono">CLOUDINARY_API_SECRET</span> in your server Secrets panel.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Cloudinary Cloud Name
                </label>
                <input
                  type="text"
                  value={configDraft.cloudinaryCloudName || ''}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, cloudinaryCloudName: e.target.value })
                  }
                  placeholder="e.g. bahrain-stone-hub"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Unsigned Upload Preset
                </label>
                <input
                  type="text"
                  value={configDraft.cloudinaryUploadPreset || ''}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, cloudinaryUploadPreset: e.target.value })
                  }
                  placeholder="e.g. slabs_unsigned"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingConfig}
            className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white cta-gradient disabled:opacity-60"
          >
            {savingConfig ? 'Saving Settings...' : 'Save Storefront & Cloudinary Settings'}
          </button>
        </form>
      )}

      {/* Product Add/Edit Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 z-10 px-6 py-4 bg-[#0F172A] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-sky-300" />
                <h2 className="font-display text-base font-semibold">
                  {isNewProduct ? 'Add Building Material SKU' : `Edit ${editingProduct.name}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 rounded-lg hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-6">
              {prodError && (
                <p className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {prodError}
                </p>
              )}

              {/* Quick Post Notice & Optional Template Helper */}
              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#1E3A8A]">
                  <p className="font-semibold">
                    Quick Post: Only Product Name is required
                  </p>
                  <p className="text-slate-600 mt-0.5">
                    SKU, price, stock, description, specs, and images are all optional — leave blank or auto-fill anytime.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const defaults = buildStandardCategoryDefaults(editingProduct);
                    setShowOptionalSpecs(true);
                    setEditingProduct({
                      ...editingProduct,
                      specifications: {
                        ...editingProduct.specifications,
                        weight: defaults.weight,
                        gradeOrStandards: defaults.gradeOrStandards,
                        coveragePerUnit: defaults.coveragePerUnit,
                      },
                      merchandising: { ...defaults },
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-blue-300 hover:bg-blue-50 text-xs font-semibold text-[#1D4ED8] shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Auto-Fill Category Template</span>
                </button>
              </div>

              {/* Section 1: Core Product Identity */}
              <div className="space-y-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="border-b border-slate-200 pb-2">
                  <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                    {STANDARD_PRODUCT_TEMPLATE_SECTIONS[0].title}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Enter Product Name (required). SKU, division, summary, and other identity fields are optional.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Product Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Enter product name (required)"
                      value={editingProduct.name}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, name: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      SKU <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Optional SKU"
                      value={editingProduct.sku}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, sku: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-sm"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-900 text-white space-y-2 border border-slate-700">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Admin-Only Private Custom ID (Optional · Hidden from Customers)</span>
                    </label>
                    <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                      {editingAdminCustomId.length} chars · Any length
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    value={editingAdminCustomId}
                    onChange={(e) => setEditingAdminCustomId(e.target.value)}
                    placeholder="Enter letters, numbers, or any custom internal ID length (optional)..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-800 text-white placeholder:text-slate-400 font-mono text-xs focus:outline-none focus:border-amber-400"
                  />
                  <p className="text-[11px] text-slate-300">
                    Stored in an admin-only collection. Customers and public visitors can never see this ID or search by it. When customers order this product, an internal barcode is automatically generated from this code for Admin only.
                  </p>
                  {editingAdminCustomId.trim() && (
                    <AdminBarcode
                      code={editingAdminCustomId}
                      productName={editingProduct.name || 'Material'}
                      compact
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Category <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <select
                      value={editingProduct.category}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          category: e.target.value as ProductCategory,
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      {PRODUCT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Sub-Category <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={editingProduct.subCategory || ''}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, subCategory: e.target.value })
                      }
                      placeholder="e.g. Marble Slabs / Epoxy Adhesives"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Brand or Supplier <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={editingProduct.merchandising?.brandOrSupplier || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          merchandising: {
                            ...editingProduct.merchandising,
                            brandOrSupplier: e.target.value,
                          },
                        })
                      }
                      placeholder="Quarry or Bahrain Supplier"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Unit Conversion Note <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={editingProduct.merchandising?.unitConversionNote || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        merchandising: {
                          ...editingProduct.merchandising,
                          unitConversionNote: e.target.value,
                        },
                      })
                    }
                    placeholder="e.g. 1 sq.m = 10.764 sq.ft · 1 full slab (2800×1600mm) = 4.48 sq.m"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Product Description / Summary <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Optional description or buyer summary..."
                    value={editingProduct.description}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, description: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
              </div>

              {/* Section 2: Pricing & Bulk Rules */}
              <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="border-b border-slate-200 pb-2">
                  <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                    {STANDARD_PRODUCT_TEMPLATE_SECTIONS[1].title}{' '}
                    <span className="text-xs font-normal text-slate-400">(All Optional)</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Leave Price blank or 0 to display &ldquo;Price on Request&rdquo; on the storefront.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Price (BHD) <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.001"
                      placeholder="0.000 (Optional)"
                      value={editingProduct.priceBHD === 0 ? '' : editingProduct.priceBHD}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          priceBHD:
                            e.target.value === ''
                              ? 0
                              : Math.max(0, parseFloat(e.target.value) || 0),
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Sale Unit <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <select
                      value={editingProduct.unitType}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          unitType: e.target.value as UnitType,
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      <option value="sqm">sq.m (sqm)</option>
                      <option value="piece">piece</option>
                      <option value="bag">bag</option>
                      <option value="ton">ton</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Stock Status <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <select
                      value={editingProduct.stockStatus}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          stockStatus: e.target.value as StockStatus,
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    >
                      <option value="In Stock in Bahrain">In Stock in Bahrain</option>
                      <option value="Low Stock">Low Stock</option>
                      <option value="Pre-order">Pre-order</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Stock Qty <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="0 (Optional)"
                      value={editingProduct.stockQuantity === 0 ? '' : editingProduct.stockQuantity}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          stockQuantity:
                            e.target.value === ''
                              ? 0
                              : Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Slab / Piece vs. Sq.Ft / Sq.M Pricing Note
                    </label>
                    <input
                      type="text"
                      value={editingProduct.merchandising?.slabVsSqftPricing || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          merchandising: {
                            ...editingProduct.merchandising,
                            slabVsSqftPricing: e.target.value,
                          },
                        })
                      }
                      placeholder="Auto-calculated if left blank"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Bulk Tier Pricing
                    </label>
                    <input
                      type="text"
                      value={editingProduct.merchandising?.bulkTierPricing || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          merchandising: {
                            ...editingProduct.merchandising,
                            bulkTierPricing: e.target.value,
                          },
                        })
                      }
                      placeholder="e.g. 15+ sq.m 5% off · 50+ sq.m 10% trade rate"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Optional Toggle for Sections 3-7 */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowOptionalSpecs((prev) => !prev)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 transition-colors"
                >
                  <div>
                    <p className="font-display text-sm font-semibold text-[#0F172A]">
                      Optional Technical Specs &amp; Merchandising Details (Sections 3–7)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Dimensions, finish, origin, installation guide, delivery &amp; compliance notes — completely optional.
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#1D4ED8] shrink-0">
                    {showOptionalSpecs ? 'Hide Optional Fields' : 'Expand Optional Fields'}
                  </span>
                </button>
              </div>

              {showOptionalSpecs && (
                <>
              {/* Section 3: Technical & Material Specifications */}
              <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="border-b border-slate-200 pb-2">
                  <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                    {STANDARD_PRODUCT_TEMPLATE_SECTIONS[2].title}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Dimensions, thickness, weight, stone quarry/origin, finish, ASTM/EN standards &amp; coverage.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Dimensions
                    </label>
                    <input
                      type="text"
                      value={editingProduct.specifications.dimensions}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          specifications: {
                            ...editingProduct.specifications,
                            dimensions: e.target.value,
                          },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Thickness (mm/cm)
                    </label>
                    <input
                      type="text"
                      value={editingProduct.specifications.thickness}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          specifications: {
                            ...editingProduct.specifications,
                            thickness: e.target.value,
                          },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Weight
                    </label>
                    <input
                      type="text"
                      value={editingProduct.specifications.weight || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          specifications: {
                            ...editingProduct.specifications,
                            weight: e.target.value,
                          },
                        })
                      }
                      placeholder="e.g. 54 kg / sq.m"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Origin / Type
                    </label>
                    <input
                      type="text"
                      value={editingProduct.specifications.origin}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          specifications: {
                            ...editingProduct.specifications,
                            origin: e.target.value,
                          },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Surface Finish
                    </label>
                    <input
                      type="text"
                      value={editingProduct.specifications.finish}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          specifications: {
                            ...editingProduct.specifications,
                            finish: e.target.value,
                          },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Grade / Standards
                    </label>
                    <input
                      type="text"
                      value={editingProduct.specifications.gradeOrStandards || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          specifications: {
                            ...editingProduct.specifications,
                            gradeOrStandards: e.target.value,
                          },
                        })
                      }
                      placeholder="ASTM / BS EN / Grade A"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Coverage / Unit
                    </label>
                    <input
                      type="text"
                      value={editingProduct.specifications.coveragePerUnit || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          specifications: {
                            ...editingProduct.specifications,
                            coveragePerUnit: e.target.value,
                          },
                        })
                      }
                      placeholder="e.g. 4.5 sq.m / bag"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Water Absorption
                    </label>
                    <input
                      type="text"
                      value={editingProduct.specifications.waterAbsorption}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          specifications: {
                            ...editingProduct.specifications,
                            waterAbsorption: e.target.value,
                          },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4, 5, 6 & 7 Compact Merchandising Fields */}
              <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="border-b border-slate-200 pb-2">
                  <h3 className="font-display text-sm font-semibold text-[#0F172A]">
                    Sections 4–7 · Usage, Handling, Compliance &amp; Buyer Tools
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Leave any field blank to inherit standard Bahrain construction/stone policy defaults automatically.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      ['recommendedApplications', '4. Recommended Applications'],
                      ['indoorOutdoorSuitability', '4. Indoor / Outdoor Suitability'],
                      ['compatibleMaterialsOrTools', '4. Compatible Materials & Tools'],
                      ['mixingCuringOrInstallationNotes', '4. Mixing / Curing / Installation'],
                      ['storageAndShelfLife', '4. Storage & Shelf Life'],
                      ['minimumOrderQuantity', '5. Minimum Order Quantity (MOQ)'],
                      ['packOrSlabCount', '5. Pack / Slab Bundle Count'],
                      ['fragilityAndCratingNotes', '5. Fragility & Crating Notes'],
                      ['deliveryLeadTime', '5. Delivery Lead Time'],
                      ['unloadingResponsibility', '5. Unloading & Breakage Rules'],
                      ['naturalVariationDisclaimer', '6. Natural Vein / Color Disclaimer'],
                      ['warrantyOrGuarantee', '6. Warranty / Quality Guarantee'],
                      ['certificatesOrSds', '6. Certificates / SDS'],
                      ['inspectionAndReturnPolicy', '6. Inspection & Return Policy'],
                      ['areaAndWastageCalculatorHint', '7. Area & Wastage Calculator Hint'],
                      ['sampleOrderOption', '7. Sample / Swatch Option'],
                    ] as [keyof ProductMerchandising, string][]
                  ).map(([fieldKey, label]) => (
                    <div key={fieldKey}>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {label}
                      </label>
                      <input
                        type="text"
                        value={editingProduct.merchandising?.[fieldKey] || ''}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            merchandising: {
                              ...editingProduct.merchandising,
                              [fieldKey]: e.target.value,
                            },
                          })
                        }
                        placeholder="Uses category standard if blank"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                      />
                    </div>
                  ))}
                </div>

                <div className="pt-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingProduct.isFeatured}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, isFeatured: e.target.checked })
                      }
                      className="rounded border-slate-300 text-[#1D4ED8]"
                    />
                    <span>Featured on Home</span>
                  </label>
                </div>
              </div>
                </>
              )}

              {/* Cloudinary Image Uploader (Optional) */}
              <div className="space-y-1">
                <p className="text-[11px] text-slate-500">
                  Images are optional — if left empty, a clean material placeholder card is displayed automatically.
                </p>
                <CloudinaryUploader
                  images={editingProduct.images}
                  onChange={(images) => setEditingProduct({ ...editingProduct, images })}
                  storefrontConfig={storefrontConfig}
                  onGoToSettings={() => {
                    setEditingProduct(null);
                    setActiveTab('settings');
                  }}
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white cta-gradient disabled:opacity-60"
                >
                  {savingProduct ? 'Saving to Firestore...' : 'Save Material'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {logoCropSource && (
        <LogoCropModal
          sourceFile={logoCropSource.file}
          sourceUrl={logoCropSource.url}
          onCancel={() => {
            if (!uploadingLogo) {
              setLogoCropSource(null);
            }
          }}
          onConfirm={handleLogoUpload}
        />
      )}
    </div>
  );
}

function AdminOrderRow({
  order,
  adminProductIds,
  onSave,
}: {
  order: Order;
  adminProductIds: Record<string, string>;
  onSave: (
    orderId: string,
    orderStatus: OrderStatus,
    paymentStatus: PaymentStatus,
    deliveryNotes: string
  ) => Promise<void>;
}) {
  const [orderStatus, setOrderStatus] = useState<OrderStatus>(order.orderStatus);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>(order.paymentStatus);
  const [deliveryNotes, setDeliveryNotes] = useState(order.deliveryNotes || '');
  const [saving, setSaving] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);

  useEffect(() => {
    setOrderStatus(order.orderStatus);
    setPaymentStatus(order.paymentStatus);
    setDeliveryNotes(order.deliveryNotes || '');
  }, [order.orderStatus, order.paymentStatus, order.deliveryNotes]);

  const isPending = order.orderStatus === 'Pending';

  const fullFormattedAddress = [
    order.address.city,
    `Block ${order.address.block}`,
    `Road ${order.address.road}`,
    `Building/Plot ${order.address.building}`,
    order.address.flatOrVilla ? `Flat/Villa ${order.address.flatOrVilla}` : '',
    order.address.landmark ? `Landmark: ${order.address.landmark}` : '',
  ]
    .filter(Boolean)
    .join(', ');

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(
        `${order.customerName} (${order.phoneBahrain})\n${fullFormattedAddress}`
      );
      setCopiedAddr(true);
      setTimeout(() => setCopiedAddr(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className={`rounded-xl p-5 space-y-4 border transition-colors ${
        isPending
          ? 'bg-amber-50/40 border-amber-300 border-l-4 border-l-amber-500 shadow-sm'
          : 'bg-white border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            {isPending ? (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                <span>New · Needs Processing</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{order.orderStatus}</span>
              </span>
            )}
            <span className="font-mono font-semibold text-[#0F172A]">{order.orderId}</span>
            <span aria-hidden="true">·</span>
            <span>{formatTimestamp(order.createdAt)}</span>
            <span aria-hidden="true">·</span>
            <span>{order.paymentMethod}</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#1D4ED8]">{order.paymentStatus}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-0.5">
            <p className="font-semibold text-sm text-[#0F172A]">
              {order.customerName}
            </p>
            <a
              href={`tel:${order.phoneBahrain.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-1 font-mono text-xs text-[#1D4ED8] hover:underline"
            >
              <Phone className="w-3 h-3" />
              <span>{order.phoneBahrain}</span>
            </a>
          </div>
          {order.paymentReference && (
            <p className="text-xs font-mono text-[#1D4ED8]">
              Payment Ref / Receipt: {order.paymentReference}
            </p>
          )}
        </div>

        <p className="font-mono text-lg font-bold text-[#0F172A] tabular-nums">
          {formatBHD(order.totalBHD)}
        </p>
      </div>

      {/* Exact Delivery Address & Ordered Items Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Exact Delivery Address */}
        <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>Exact Delivery Address</span>
            </p>
            <button
              type="button"
              onClick={handleCopyAddress}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-[11px] font-medium text-slate-700"
            >
              {copiedAddr ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A]">
            <Truck className="w-3.5 h-3.5 shrink-0" />
            <span>{order.deliveryMethod}</span>
          </p>

          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
            <div className="col-span-2">
              <dt className="text-[11px] text-slate-500">Governorate / Area</dt>
              <dd className="font-semibold text-[#0F172A]">{order.address.city}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500">Block</dt>
              <dd className="font-mono font-semibold text-[#0F172A]">{order.address.block}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500">Road</dt>
              <dd className="font-mono font-semibold text-[#0F172A]">{order.address.road}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-500">Building / Plot</dt>
              <dd className="font-mono font-semibold text-[#0F172A]">{order.address.building}</dd>
            </div>
            {order.address.flatOrVilla && (
              <div>
                <dt className="text-[11px] text-slate-500">Flat / Villa / Gate</dt>
                <dd className="font-semibold text-[#0F172A]">{order.address.flatOrVilla}</dd>
              </div>
            )}
            {order.address.landmark && (
              <div className="col-span-2 pt-1 border-t border-slate-100">
                <dt className="text-[11px] text-slate-500">Landmark / Site Instructions</dt>
                <dd className="text-[#0F172A]">{order.address.landmark}</dd>
              </div>
            )}
          </dl>
        </div>

        {/* What Was Ordered (Itemized Products) */}
        <div className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>
                  Ordered Materials ({order.items.length} item{order.items.length === 1 ? '' : 's'})
                </span>
              </p>
              {(() => {
                const barcodeCount = order.items.filter(
                  (it) => Boolean(adminProductIds[it.productId]?.trim())
                ).length;
                return barcodeCount > 0 ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 border border-amber-200 text-[10px] font-semibold text-amber-900">
                    <Lock className="w-2.5 h-2.5" />
                    <span>
                      {barcodeCount} Private Barcode{barcodeCount === 1 ? '' : 's'}
                    </span>
                  </span>
                ) : null;
              })()}
            </div>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              Subtotal {formatBHD(order.subTotalBHD)} + VAT {formatBHD(order.vatBHD)}
            </span>
          </div>

          <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto pr-1">
            {order.items.map((item, idx) => {
              const privateAdminId = adminProductIds[item.productId]?.trim() || '';
              return (
                <div
                  key={`${item.productId}_${idx}`}
                  className="py-2.5 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                        <MaterialImage
                          src={item.image}
                          alt={item.name}
                          className="w-full h-full object-cover"
                          widthHint={120}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0F172A] truncate">{item.name}</p>
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {item.sku ? `SKU: ${item.sku} · ` : ''}
                          {item.quantity} {UNIT_LABELS[item.unitType]} ×{' '}
                          {formatBHD(item.unitPriceBHD)}
                        </p>
                        {item.areaNote && (
                          <p className="text-[11px] text-[#1D4ED8] font-medium truncate">
                            Calc: {item.areaNote}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-[#0F172A] tabular-nums shrink-0">
                      {formatBHD(item.lineTotalBHD)}
                    </span>
                  </div>

                  {privateAdminId ? (
                    <AdminBarcode
                      code={privateAdminId}
                      productName={item.name}
                      orderId={order.orderId}
                    />
                  ) : (
                    <p className="inline-flex items-center gap-1 text-[11px] text-slate-400 italic">
                      <Lock className="w-3 h-3" />
                      <span>No Admin Private Custom ID set on this product (edit product to generate barcode).</span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
            <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
              <span>Sub: {formatBHD(order.subTotalBHD)}</span>
              {order.discountBHD ? (
                <span className="text-emerald-700">
                  Disc{order.promoCode ? ` (${order.promoCode})` : ''}: -{formatBHD(order.discountBHD)}
                </span>
              ) : null}
              <span>10% VAT: {formatBHD(order.vatBHD)}</span>
              <span>Delivery: {formatBHD(order.deliveryFeeBHD)}</span>
            </div>
            <span className="font-mono font-bold text-xs text-[#0F172A] tabular-nums">
              Total: {formatBHD(order.totalBHD)}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-200/70">
        <select
          value={orderStatus}
          onChange={(e) => setOrderStatus(e.target.value as OrderStatus)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
        >
          <option value="Pending">Pending</option>
          <option value="Confirmed">Confirmed</option>
          <option value="Dispatched via Truck">Dispatched via Truck</option>
          <option value="Delivered">Delivered</option>
          <option value="Cancelled">Cancelled</option>
        </select>

        <select
          value={paymentStatus}
          onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
        >
          <option value="Pending Verification">Pending Verification</option>
          <option value="Awaiting COD">Awaiting COD</option>
          <option value="Paid">Paid</option>
          <option value="Refunded">Refunded</option>
        </select>

        <input
          type="text"
          value={deliveryNotes}
          onChange={(e) => setDeliveryNotes(e.target.value)}
          placeholder="Crane truck dispatch note..."
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white sm:col-span-2"
        />

        <div className="flex items-center gap-2">
          {isPending && (
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await onSave(order.orderId, 'Confirmed', paymentStatus, deliveryNotes);
                } finally {
                  setSaving(false);
                }
              }}
              className="flex-1 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? '...' : 'Confirm Order'}
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave(order.orderId, orderStatus, paymentStatus, deliveryNotes);
              } finally {
                setSaving(false);
              }
            }}
            className="flex-1 px-3 py-2 rounded-lg text-xs font-semibold text-white cta-gradient disabled:opacity-60 whitespace-nowrap"
          >
            {saving ? 'Updating...' : 'Update'}
          </button>
        </div>
      </div>
    </div>
  );
}

function AdminQuoteRow({
  quote,
  onSave,
}: {
  quote: BulkQuote;
  onSave: (
    quoteId: string,
    status: QuoteStatus,
    quotedPriceBHD: number,
    adminNotes: string
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState<QuoteStatus>(quote.status);
  const [quotedPriceBHD, setQuotedPriceBHD] = useState(
    quote.quotedPriceBHD !== undefined ? String(quote.quotedPriceBHD) : ''
  );
  const [adminNotes, setAdminNotes] = useState(quote.adminNotes || '');
  const [saving, setSaving] = useState(false);
  const [loadingFileAction, setLoadingFileAction] = useState<'view' | 'download' | null>(null);
  const [fileError, setFileError] = useState('');
  const [cachedDataUrl, setCachedDataUrl] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    setStatus(quote.status);
    setQuotedPriceBHD(quote.quotedPriceBHD !== undefined ? String(quote.quotedPriceBHD) : '');
    setAdminNotes(quote.adminNotes || '');
  }, [quote.status, quote.quotedPriceBHD, quote.adminNotes]);

  const isPending = quote.status === 'Pending Review';
  const hasDownloadableFile = Boolean(quote.hasBoqAttachment || quote.boqFileUrl);
  const displayFileName = quote.boqFileName || 'BOQ_Attachment';
  const displayFileSizeKB = quote.boqFileSize
    ? `${Math.max(1, Math.round(quote.boqFileSize / 1024))} KB`
    : '';

  const loadAttachmentPayload = async () => {
    if (quote.boqFileUrl) {
      return {
        fileName: displayFileName,
        fileType: quote.boqFileType || '',
        fileSize: quote.boqFileSize,
        fileUrl: quote.boqFileUrl,
      };
    }
    if (cachedDataUrl) {
      return {
        fileName: displayFileName,
        fileType: quote.boqFileType || '',
        fileSize: quote.boqFileSize,
        dataUrl: cachedDataUrl,
      };
    }
    const att = await fetchQuoteAttachment(quote.quoteId);
    if (!att || !att.dataUrl) {
      throw new Error('Attached file could not be found in storage.');
    }
    setCachedDataUrl(att.dataUrl);
    return {
      fileName: att.fileName || displayFileName,
      fileType: att.fileType || quote.boqFileType || '',
      fileSize: att.fileSize ?? quote.boqFileSize,
      dataUrl: att.dataUrl,
    };
  };

  const handleViewBoqFile = async () => {
    setFileError('');
    setLoadingFileAction('view');
    try {
      await loadAttachmentPayload();
      setPreviewOpen(true);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Unable to open BOQ file.');
    } finally {
      setLoadingFileAction(null);
    }
  };

  const handleDownloadBoqFile = async () => {
    setFileError('');
    setLoadingFileAction('download');
    try {
      const payload = await loadAttachmentPayload();
      await triggerBoqDownload(payload);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Unable to download BOQ file.');
    } finally {
      setLoadingFileAction(null);
    }
  };

  return (
    <div
      className={`rounded-xl p-5 space-y-3 border transition-colors ${
        isPending
          ? 'bg-amber-50/40 border-amber-300 border-l-4 border-l-amber-500 shadow-sm'
          : 'bg-white border-slate-200'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {isPending && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-xs font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                <span>New BOQ · Needs Review</span>
              </span>
            )}
            <p className="font-mono text-xs text-[#1D4ED8] font-semibold">
              {quote.quoteId} · {quote.projectLocation}
            </p>
          </div>
          <h3 className="font-display text-base font-semibold text-[#0F172A] mt-1">
            {quote.companyName} — {quote.contactPerson} ({quote.phoneBahrain})
          </h3>
        </div>
        <span
          className={`text-xs font-semibold ${
            isPending ? 'text-amber-800' : 'text-emerald-700'
          }`}
        >
          {quote.status}
        </span>
      </div>

      <p className="text-sm text-[#475569]">{quote.materialDetails}</p>

      {/* Downloadable & Previewable BOQ Attachment Card */}
      {hasDownloadableFile && (
        <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-white border border-blue-200 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4 text-[#1D4ED8]" />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-xs font-semibold text-[#0F172A] truncate">
                {displayFileName}
              </p>
              <p className="text-[11px] text-[#475569]">
                User-uploaded BOQ file{displayFileSizeKB ? ` · ${displayFileSizeKB}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loadingFileAction !== null}
              onClick={handleViewBoqFile}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-blue-300 hover:bg-blue-100 text-xs font-semibold text-[#1D4ED8] disabled:opacity-60"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{loadingFileAction === 'view' ? 'Opening...' : 'View File'}</span>
            </button>
            <button
              type="button"
              disabled={loadingFileAction !== null}
              onClick={handleDownloadBoqFile}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white cta-gradient disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{loadingFileAction === 'download' ? 'Downloading...' : 'Download'}</span>
            </button>
          </div>
        </div>
      )}

      {fileError && (
        <p className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {fileError}
        </p>
      )}

      {quote.boqSummary && (
        <div className="space-y-1.5">
          <pre className="p-3 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700 whitespace-pre-wrap">
            {quote.boqSummary}
          </pre>
          {!hasDownloadableFile && quote.boqSummary.startsWith('Uploaded BOQ file:') && (
            <p className="text-[11px] text-amber-800">
              Submitted before file attachment storage was enabled — ask the customer to re-upload if you need the original spreadsheet file. Any new BOQ submissions include full View &amp; Download buttons.
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200/70">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as QuoteStatus)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
        >
          <option value="Pending Review">Pending Review</option>
          <option value="Quoted">Quoted</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
        </select>

        <input
          type="number"
          min="0"
          step="0.001"
          value={quotedPriceBHD}
          onChange={(e) => setQuotedPriceBHD(e.target.value)}
          placeholder="Quoted BHD (excl. VAT)"
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs tabular-nums"
        />

        <input
          type="text"
          value={adminNotes}
          onChange={(e) => setAdminNotes(e.target.value)}
          placeholder="Lead time / crane delivery notes..."
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
        />

        <button
          type="button"
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            try {
              const nextStatus: QuoteStatus =
                status === 'Pending Review' && Number(quotedPriceBHD) > 0 ? 'Quoted' : status;
              await onSave(quote.quoteId, nextStatus, parseFloat(quotedPriceBHD) || 0, adminNotes);
            } finally {
              setSaving(false);
            }
          }}
          className="px-4 py-2 rounded-lg text-xs font-semibold text-white cta-gradient disabled:opacity-60"
        >
          {saving ? 'Saving...' : isPending ? 'Quote & Process' : 'Update Quote'}
        </button>
      </div>

      {previewOpen && (
        <BoqFilePreviewModal
          fileName={displayFileName}
          fileType={quote.boqFileType}
          fileSize={quote.boqFileSize}
          dataUrl={cachedDataUrl || undefined}
          fileUrl={quote.boqFileUrl}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}

function VisibilitySwitch({
  enabled,
  onToggle,
  onLabel = 'Visible',
  offLabel = 'Hidden',
}: {
  enabled: boolean;
  onToggle: () => void;
  onLabel?: string;
  offLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={enabled}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors shrink-0 ${
        enabled
          ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
          : 'bg-slate-100 border-slate-300 text-slate-600 hover:bg-slate-200'
      }`}
    >
      {enabled ? (
        <Eye className="w-3.5 h-3.5 text-emerald-700" />
      ) : (
        <EyeOff className="w-3.5 h-3.5 text-slate-500" />
      )}
      <span>{enabled ? onLabel : offLabel}</span>
    </button>
  );
}
