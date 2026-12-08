import { useEffect, useState } from 'react';
import {
  FileText,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { User, signOut } from 'firebase/auth';
import {
  BAHRAIN_LOCATIONS,
  BahrainAddress,
  BulkQuote,
  Order,
  Product,
  StorefrontConfig,
  UNIT_LABELS,
  UserProfile,
} from '../types';
import { auth } from '../firebase';
import {
  approveQuoteCustomer,
  cancelOrderCustomer,
  fetchUserQuotes,
  subscribeUserOrders,
  updateUserProfileFields,
} from '../services/firestoreService';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';
import { formatBHD, formatTimestamp } from '../utils/formatters';
import { AnimatedOrderTracker } from './AnimatedOrderTracker';
import { MaterialImage } from './MaterialImage';

interface CustomerDashboardProps {
  user: User;
  userProfile: UserProfile | null;
  products: Product[];
  storefrontConfig: StorefrontConfig;
  onRefreshProfile: () => Promise<void>;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onToggleWishlist: (productId: string) => void;
  onBackToStore: () => void;
}

export function CustomerDashboard({
  user,
  userProfile,
  products,
  storefrontConfig,
  onRefreshProfile,
  onSelectProduct,
  onAddToCart,
  onToggleWishlist,
  onBackToStore,
}: CustomerDashboardProps) {
  const [activeTab, setActiveTab] = useState<'orders' | 'quotes' | 'addresses' | 'wishlist'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [quotes, setQuotes] = useState<BulkQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [printableOrder, setPrintableOrder] = useState<Order | null>(null);
  const [printableQuote, setPrintableQuote] = useState<BulkQuote | null>(null);

  // Address form state
  const [addrLabel, setAddrLabel] = useState('');
  const [addrCity, setAddrCity] = useState<string>(BAHRAIN_LOCATIONS[0]);
  const [addrBlock, setAddrBlock] = useState('');
  const [addrRoad, setAddrRoad] = useState('');
  const [addrBuilding, setAddrBuilding] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);

  useEffect(() => {
    setLoading(true);
    let quotesLoaded = false;
    let ordersLoaded = false;

    const unsubOrders = subscribeUserOrders(
      user.uid,
      (userOrders) => {
        setOrders(userOrders);
        ordersLoaded = true;
        if (quotesLoaded) setLoading(false);
      },
      () => {
        ordersLoaded = true;
        if (quotesLoaded) setLoading(false);
      }
    );

    fetchUserQuotes(user.uid)
      .then((userQuotes) => setQuotes(userQuotes))
      .catch(() => {})
      .finally(() => {
        quotesLoaded = true;
        if (ordersLoaded) setLoading(false);
      });

    return () => unsubOrders();
  }, [user.uid]);

  const handleCancelOrder = async (orderId: string) => {
    await cancelOrderCustomer(orderId);
    setOrders((prev) =>
      prev.map((o) => (o.orderId === orderId ? { ...o, orderStatus: 'Cancelled' } : o))
    );
  };

  const handleApproveQuote = async (quoteId: string) => {
    await approveQuoteCustomer(quoteId);
    setQuotes((prev) =>
      prev.map((q) => (q.quoteId === quoteId ? { ...q, status: 'Approved' } : q))
    );
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;
    setSavingAddr(true);
    try {
      const next: BahrainAddress[] = [
        ...userProfile.savedAddresses,
        {
          id: `addr_${Date.now()}`,
          label: addrLabel.trim() || `${addrCity} Site`,
          city: addrCity,
          block: addrBlock.trim(),
          road: addrRoad.trim(),
          building: addrBuilding.trim(),
        },
      ];
      await updateUserProfileFields(user.uid, { savedAddresses: next });
      await onRefreshProfile();
      setAddrLabel('');
      setAddrBlock('');
      setAddrRoad('');
      setAddrBuilding('');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleRemoveAddress = async (idx: number) => {
    if (!userProfile) return;
    const next = userProfile.savedAddresses.filter((_, i) => i !== idx);
    await updateUserProfileFields(user.uid, { savedAddresses: next });
    await onRefreshProfile();
  };

  const wishlistedProducts = products.filter((p) =>
    userProfile?.wishlistIds?.includes(p.id)
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#475569]">
            Customer &amp; Contractor Portal · {user.email}
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] mt-1">
            {userProfile?.name || user.displayName || 'My Bahrain Account'}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToStore}
            className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-[#0F172A] hover:bg-slate-50"
          >
            Browse Catalog
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-sm font-medium"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl w-fit">
        {(
          [
            { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { id: 'quotes', label: `Bulk Quotes (${quotes.length})`, icon: FileText },
            {
              id: 'addresses',
              label: `Saved Addresses (${userProfile?.savedAddresses?.length || 0})`,
              icon: MapPin,
            },
            { id: 'wishlist', label: `Wishlist (${wishlistedProducts.length})`, icon: Heart },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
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
              <Icon className="w-4 h-4 text-[#1D4ED8]" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Orders Tab */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-slate-500">
              Loading your orders...
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <Package className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-display text-base font-semibold text-[#0F172A]">
                No orders placed yet
              </p>
              <p className="text-sm text-[#475569]">
                Your Bahrain deliveries, VAT invoices, and BenefitPay receipts will appear here.
              </p>
            </div>
          ) : (
            orders.map((order) => (
                <div
                  key={order.orderId}
                  className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                        <span className="font-mono font-semibold text-[#0F172A]">
                          {order.orderId}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTimestamp(order.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{order.paymentMethod} ({order.paymentStatus})</span>
                      </div>
                      <p className="text-sm text-[#475569]">
                        {order.deliveryMethod} · {order.address.city}, Block {order.address.block}, Road{' '}
                        {order.address.road}, Bldg {order.address.building}
                        {order.address.flatOrVilla ? `, ${order.address.flatOrVilla}` : ''}
                        {order.address.landmark ? ` (${order.address.landmark})` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Total (incl. 10% VAT)</p>
                        <p className="font-mono text-lg font-bold text-[#1D4ED8] tabular-nums">
                          {formatBHD(order.totalBHD)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPrintableOrder(order)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-[#0F172A]"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>PDF Invoice</span>
                      </button>
                      {order.orderStatus === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => handleCancelOrder(order.orderId)}
                          className="px-3 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Animated Live Delivery Truck Stepper */}
                  <AnimatedOrderTracker
                    orderStatus={order.orderStatus}
                    deliveryNotes={order.deliveryNotes}
                  />

                  {/* Line Items */}
                  <div className="divide-y divide-slate-100 text-sm">
                    {order.items.map((item, i) => (
                      <div key={i} className="py-2 flex items-center justify-between gap-4">
                        <span className="text-[#0F172A]">
                          {item.name}{' '}
                          <span className="font-mono text-xs text-slate-500">
                            ({item.quantity} {UNIT_LABELS[item.unitType]})
                          </span>
                        </span>
                        <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                          {formatBHD(item.lineTotalBHD)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
            ))
          )}
        </div>
      )}

      {/* Bulk Quotes Tab */}
      {activeTab === 'quotes' && (
        <div className="space-y-4">
          {quotes.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
              <FileText className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-display text-base font-semibold text-[#0F172A]">
                No bulk quote requests yet
              </p>
              <p className="text-sm text-[#475569]">
                Submit a contractor BOQ request from the top bar to receive commercial BHD pricing.
              </p>
            </div>
          ) : (
            quotes.map((q) => (
              <div
                key={q.quoteId}
                className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#0F172A]">{q.quoteId}</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.projectLocation}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#1D4ED8]">{q.status}</span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-[#0F172A] mt-1">
                      {q.companyName} — {q.contactPerson}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    {q.quotedPriceBHD !== undefined && (
                      <span className="font-mono text-base font-bold text-[#0F172A] tabular-nums mr-2">
                        Quoted: {formatBHD(q.quotedPriceBHD)}
                      </span>
                    )}
                    {q.status === 'Quoted' && (
                      <button
                        type="button"
                        onClick={() => handleApproveQuote(q.quoteId)}
                        className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white cta-gradient"
                      >
                        Approve Proposal
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPrintableQuote(q)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-[#0F172A]"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>PDF Quote</span>
                    </button>
                  </div>
                </div>

                <p className="text-sm text-[#475569]">{q.materialDetails}</p>
                {q.adminNotes && (
                  <p className="text-xs text-[#1E3A8A] bg-blue-50 border border-blue-200 rounded-lg p-3">
                    Commercial Desk Note: {q.adminNotes}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Saved Addresses Tab */}
      {activeTab === 'addresses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-3">
            {(userProfile?.savedAddresses || []).length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-sm text-[#475569]">
                No saved Bahrain delivery addresses yet. Add your project site or villa address on the right.
              </div>
            ) : (
              userProfile?.savedAddresses.map((addr, idx) => (
                <div
                  key={addr.id || idx}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-semibold text-sm text-[#0F172A]">
                      {addr.label || addr.city}
                    </p>
                    <p className="text-xs font-mono text-[#475569] mt-0.5">
                      {addr.city} · Block {addr.block}, Road {addr.road}, Bldg {addr.building}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveAddress(idx)}
                    aria-label="Delete saved address"
                    className="p-2 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleAddAddress}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-3 h-fit"
          >
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Add Bahrain Site Address
            </h3>
            <input
              type="text"
              value={addrLabel}
              onChange={(e) => setAddrLabel(e.target.value)}
              placeholder="Label (e.g. Saar Villa Site)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <select
              value={addrCity}
              onChange={(e) => setAddrCity(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              {BAHRAIN_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={addrBlock}
                onChange={(e) => setAddrBlock(e.target.value)}
                placeholder="Block"
                className="px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
              />
              <input
                type="text"
                required
                value={addrRoad}
                onChange={(e) => setAddrRoad(e.target.value)}
                placeholder="Road"
                className="px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
              />
              <input
                type="text"
                required
                value={addrBuilding}
                onChange={(e) => setAddrBuilding(e.target.value)}
                placeholder="Bldg"
                className="px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={savingAddr}
              className="w-full py-2.5 rounded-xl text-sm font-semibold text-white cta-gradient inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{savingAddr ? 'Saving...' : 'Save Address'}</span>
            </button>
          </form>
        </div>
      )}

      {/* Wishlist Tab */}
      {activeTab === 'wishlist' && (
        <div>
          {wishlistedProducts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-[#475569]">
              No saved materials in your wishlist yet. Click the heart icon on any slab or tile to save it here.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {wishlistedProducts.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-4"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(item)}
                    className="w-20 h-20 rounded-lg overflow-hidden bg-slate-100 shrink-0"
                  >
                    <MaterialImage
                      src={item.images[0]}
                      alt={item.name}
                      className="w-full h-full object-cover"
                      widthHint={200}
                    />
                  </button>
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="font-display text-sm font-semibold text-[#0F172A] truncate">
                      {item.name}
                    </p>
                    <p className="font-mono text-xs text-[#1D4ED8] tabular-nums">
                      {formatBHD(item.priceBHD)} / {UNIT_LABELS[item.unitType]}
                    </p>
                    <div className="flex items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => onAddToCart(item, 1)}
                        className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                      >
                        Add to Cart
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(item.id)}
                        className="text-xs text-slate-500 hover:text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Printable VAT Invoice Modal */}
      {printableOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/65">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-8 space-y-6 printable-document shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                {storefrontConfig.logoUrl && (
                  <img
                    src={optimizeCloudinaryUrl(storefrontConfig.logoUrl, 240)}
                    alt={storefrontConfig.storeName}
                    referrerPolicy="no-referrer"
                    className="h-10 w-auto max-w-[120px] rounded-lg object-contain shrink-0"
                  />
                )}
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0F172A]">
                    {storefrontConfig.storeName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tax Invoice · Kingdom of Bahrain (10% VAT Compliant)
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
                  onClick={() => setPrintableOrder(null)}
                  className="p-2 rounded-lg border border-slate-200 text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-slate-500">Billed To</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">{printableOrder.customerName}</p>
                <p className="font-mono text-slate-600">{printableOrder.phoneBahrain}</p>
                <p className="text-slate-600">
                  {printableOrder.address.city}, Block {printableOrder.address.block}, Road{' '}
                  {printableOrder.address.road}, Bldg {printableOrder.address.building}
                  {printableOrder.address.flatOrVilla ? `, ${printableOrder.address.flatOrVilla}` : ''}
                  {printableOrder.address.landmark ? ` (${printableOrder.address.landmark})` : ''}
                </p>
              </div>
              <div className="text-right">
                <p className="text-slate-500">Invoice / Order Reference</p>
                <p className="font-mono font-semibold text-[#0F172A] mt-0.5">
                  {printableOrder.orderId}
                </p>
                <p className="text-slate-600">Date: {formatTimestamp(printableOrder.createdAt)}</p>
                <p className="text-slate-600">Payment: {printableOrder.paymentMethod}</p>
              </div>
            </div>

            <table className="w-full text-xs border-t border-b border-slate-200">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-200">
                  <th className="py-2">Material / SKU</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Unit Price</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {printableOrder.items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5">
                      <p className="font-medium text-[#0F172A]">{item.name}</p>
                      <p className="font-mono text-[11px] text-slate-400">{item.sku}</p>
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums">
                      {item.quantity} {UNIT_LABELS[item.unitType]}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums">
                      {formatBHD(item.unitPriceBHD)}
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                      {formatBHD(item.lineTotalBHD)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end">
              <div className="w-64 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatBHD(printableOrder.subTotalBHD)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Bahrain VAT (10%)</span>
                  <span className="font-mono tabular-nums">{formatBHD(printableOrder.vatBHD)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Delivery</span>
                  <span className="font-mono tabular-nums">{formatBHD(printableOrder.deliveryFeeBHD)}</span>
                </div>
                <div className="pt-1.5 border-t border-slate-200 flex justify-between font-bold text-sm text-[#0F172A]">
                  <span>Total BHD</span>
                  <span className="font-mono tabular-nums">{formatBHD(printableOrder.totalBHD)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable B2B Quote Modal */}
      {printableQuote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/65">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-8 space-y-5 printable-document shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                {storefrontConfig.logoUrl && (
                  <img
                    src={optimizeCloudinaryUrl(storefrontConfig.logoUrl, 240)}
                    alt={storefrontConfig.storeName}
                    referrerPolicy="no-referrer"
                    className="h-10 w-auto max-w-[120px] rounded-lg object-contain shrink-0"
                  />
                )}
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0F172A]">
                    {storefrontConfig.storeName} — Commercial Quotation
                  </h2>
                  <p className="text-xs font-mono text-slate-500">{printableQuote.quoteId}</p>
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
                  onClick={() => setPrintableQuote(null)}
                  className="p-2 rounded-lg border border-slate-200 text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="text-xs space-y-1">
              <p><strong>Company:</strong> {printableQuote.companyName}</p>
              <p><strong>Attention:</strong> {printableQuote.contactPerson} ({printableQuote.phoneBahrain})</p>
              <p><strong>Project Location:</strong> {printableQuote.projectLocation}</p>
              <p><strong>Status:</strong> {printableQuote.status}</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
              <p className="font-semibold text-[#0F172A]">Material Scope &amp; BOQ</p>
              <p className="whitespace-pre-wrap text-slate-700">{printableQuote.materialDetails}</p>
              {printableQuote.boqSummary && (
                <p className="font-mono text-[11px] text-slate-600 pt-2 border-t border-slate-200 whitespace-pre-wrap">
                  {printableQuote.boqSummary}
                </p>
              )}
            </div>

            {printableQuote.quotedPriceBHD !== undefined && (
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between">
                <span className="text-sm font-semibold text-[#1E3A8A]">Commercial Quote Total (excl. VAT)</span>
                <span className="font-mono text-lg font-bold text-[#1D4ED8] tabular-nums">
                  {formatBHD(printableQuote.quotedPriceBHD)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
