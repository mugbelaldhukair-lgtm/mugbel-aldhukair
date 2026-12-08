import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  MessageCircle,
  QrCode,
  Truck,
  Upload,
  Warehouse,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  BAHRAIN_LOCATIONS,
  CartItem,
  DeliveryMethod,
  Order,
  PaymentMethod,
  StorefrontConfig,
  UNIT_LABELS,
  UserProfile,
} from '../types';
import { resolvePaymentControls } from '../data/catalogDefaults';
import { formatBHD } from '../utils/formatters';
import { createOrder, updateUserProfileFields } from '../services/firestoreService';
import { getDefaultCloudinaryConfig, uploadToCloudinary } from '../utils/cloudinary';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  appliedPromo: string;
  storefrontConfig: StorefrontConfig;
  user: User | null;
  userProfile: UserProfile | null;
  onRequireAuth: (reason: string) => void;
  onOrderCreated: (order: Order) => void;
}

export function CheckoutModal({
  isOpen,
  onClose,
  items,
  appliedPromo,
  storefrontConfig,
  user,
  userProfile,
  onRequireAuth,
  onOrderCreated,
}: CheckoutModalProps) {
  const [customerName, setCustomerName] = useState(
    userProfile?.name || user?.displayName || ''
  );
  const [phoneBahrain, setPhoneBahrain] = useState(userProfile?.phone || '+973 ');
  const [city, setCity] = useState<string>(BAHRAIN_LOCATIONS[0]);
  const [block, setBlock] = useState('');
  const [road, setRoad] = useState('');
  const [building, setBuilding] = useState('');
  const [flatOrVilla, setFlatOrVilla] = useState('');
  const [landmark, setLandmark] = useState('');
  const [saveAddress, setSaveAddress] = useState(true);

  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>(
    'Crane / Flatbed Truck Delivery'
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('BenefitPay');
  const [paymentReference, setPaymentReference] = useState('');
  const [cardLast4, setCardLast4] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  const pc = resolvePaymentControls(storefrontConfig);

  const enabledDeliveryMethods: DeliveryMethod[] = [
    ...(pc.enableTruckDelivery ? (['Crane / Flatbed Truck Delivery'] as const) : []),
    ...(pc.enableWarehousePickup ? (['Showroom / Warehouse Pickup'] as const) : []),
  ];

  const enabledPaymentMethods = [
    ...(pc.enableBenefitPay
      ? [{ id: 'BenefitPay' as PaymentMethod, label: 'BenefitPay (QR / Ref)', icon: QrCode }]
      : []),
    ...(pc.enableCard
      ? [{ id: 'Credit / Debit Card' as PaymentMethod, label: 'Credit / Debit Card', icon: CreditCard }]
      : []),
    ...(pc.enableCashOnDelivery
      ? [{ id: 'Cash on Delivery' as PaymentMethod, label: 'Cash on Delivery', icon: Truck }]
      : []),
    ...(pc.enableWhatsAppOrder
      ? [{ id: 'WhatsApp Order Confirmation' as PaymentMethod, label: 'WhatsApp Order', icon: MessageCircle }]
      : []),
  ];

  useEffect(() => {
    if (
      enabledDeliveryMethods.length > 0 &&
      !enabledDeliveryMethods.includes(deliveryMethod)
    ) {
      setDeliveryMethod(enabledDeliveryMethods[0]);
    }
  }, [pc.enableTruckDelivery, pc.enableWarehousePickup, deliveryMethod]);

  useEffect(() => {
    if (
      pc.paymentsEnabled &&
      enabledPaymentMethods.length > 0 &&
      !enabledPaymentMethods.some((m) => m.id === paymentMethod)
    ) {
      setPaymentMethod(enabledPaymentMethods[0].id);
    }
  }, [
    pc.paymentsEnabled,
    pc.enableBenefitPay,
    pc.enableCard,
    pc.enableCashOnDelivery,
    pc.enableWhatsAppOrder,
    paymentMethod,
  ]);

  if (!isOpen) return null;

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
  const vatBHD = taxableBHD * (Math.max(0, pc.vatPercent) / 100);
  const qualifiesFreeTruck =
    pc.freeDeliveryThresholdBHD > 0 && taxableBHD >= pc.freeDeliveryThresholdBHD;
  const deliveryFeeBHD =
    deliveryMethod === 'Showroom / Warehouse Pickup' || qualifiesFreeTruck
      ? 0
      : pc.deliveryFeeBHD;
  const totalBHD = taxableBHD + vatBHD + deliveryFeeBHD;

  const handleSelectSavedAddress = (idxStr: string) => {
    const idx = parseInt(idxStr, 10);
    if (Number.isNaN(idx) || !userProfile?.savedAddresses[idx]) return;
    const addr = userProfile.savedAddresses[idx];
    setCity(addr.city);
    setBlock(addr.block);
    setRoad(addr.road);
    setBuilding(addr.building);
    setFlatOrVilla(addr.flatOrVilla || '');
    setLandmark(addr.landmark || '');
  };

  const handleReceiptUpload = async (file: File) => {
    setUploadError('');
    const cloudConfig = getDefaultCloudinaryConfig(storefrontConfig);
    if (!cloudConfig.cloudName || !cloudConfig.uploadPreset) {
      setUploadError('Cloudinary preset not configured by Admin. Enter BenefitPay reference number manually.');
      return;
    }
    setUploadingReceipt(true);
    try {
      const res = await uploadToCloudinary(file, cloudConfig);
      setPaymentReference(res.optimizedUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Receipt upload failed.');
    } finally {
      setUploadingReceipt(false);
    }
  };

  const buildWhatsAppHref = (order?: Order) => {
    const num = (storefrontConfig.whatsappNumber || '+97339001122').replace(/[^\d]/g, '');
    const itemLines = items
      .map(
        (i) =>
          `- ${i.product.name} (${i.quantity} ${UNIT_LABELS[i.product.unitType]}) = ${formatBHD(
            i.product.priceBHD * i.quantity
          )}`
      )
      .join('\n');
    const orderIdText = order ? `Order Ref: ${order.orderId}\n` : '';
    const addressLine = [
      city,
      `Block ${block || '-'}`,
      `Road ${road || '-'}`,
      `Bldg ${building || '-'}`,
      flatOrVilla ? `Flat/Villa ${flatOrVilla}` : '',
      landmark ? `(${landmark})` : '',
    ]
      .filter(Boolean)
      .join(', ');
    const msg = encodeURIComponent(
      `Hello ${storefrontConfig.storeName},\n${orderIdText}Customer: ${customerName || 'Bahrain Buyer'}\nPhone: ${phoneBahrain}\nLocation: ${addressLine}\nDelivery: ${deliveryMethod}\n\nItems:\n${itemLines}\n\nSubtotal: ${formatBHD(subTotalBHD)}\n10% VAT: ${formatBHD(vatBHD)}\nDelivery: ${formatBHD(deliveryFeeBHD)}\nTotal: ${formatBHD(totalBHD)}`
    );
    return `https://wa.me/${num}?text=${msg}`;
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth('Sign in with your Google account to complete and track your Bahrain order.');
      return;
    }
    if (items.length === 0) return;

    setSubmitError('');
    const activePaymentMethod: PaymentMethod =
      pc.paymentsEnabled && enabledPaymentMethods.length > 0
        ? paymentMethod
        : 'WhatsApp Order Confirmation';

    if (
      pc.paymentsEnabled &&
      activePaymentMethod === 'BenefitPay' &&
      pc.requirePaymentReceipt &&
      !paymentReference.trim()
    ) {
      setSubmitError('Please enter your BenefitPay reference number or upload the transfer receipt.');
      return;
    }

    setSubmitting(true);
    try {
      const isPickup = deliveryMethod === 'Showroom / Warehouse Pickup';
      const order = await createOrder({
        userId: user.uid,
        customerName: customerName || user.displayName || 'Bahrain Customer',
        phoneBahrain,
        deliveryMethod,
        address: {
          city,
          block: block.trim() || (isPickup ? 'Pickup' : '-'),
          road: road.trim() || (isPickup ? 'Pickup' : '-'),
          building: building.trim() || (isPickup ? 'Warehouse' : '-'),
          ...(flatOrVilla.trim() ? { flatOrVilla: flatOrVilla.trim() } : {}),
          ...(landmark.trim() ? { landmark: landmark.trim() } : {}),
        },
        items: items.map((item) => ({
          productId: item.product.id,
          sku: item.product.sku,
          name: item.product.name,
          unitType: item.product.unitType,
          unitPriceBHD: item.product.priceBHD,
          quantity: item.quantity,
          lineTotalBHD: Number((item.product.priceBHD * item.quantity).toFixed(3)),
          image: item.product.images[0] || '',
          ...(item.areaNote ? { areaNote: item.areaNote } : {}),
        })),
        subTotalBHD,
        vatBHD,
        deliveryFeeBHD,
        discountBHD,
        promoCode: validPromo ? appliedPromo : '',
        totalBHD,
        paymentMethod: activePaymentMethod,
        paymentReference:
          !pc.paymentsEnabled || enabledPaymentMethods.length === 0
            ? 'Direct Order Confirmation (Payment Gateway Hidden)'
            : activePaymentMethod === 'Credit / Debit Card' && cardLast4
            ? `Card ending ${cardLast4}`
            : paymentReference,
        paymentStatus: activePaymentMethod === 'Cash on Delivery' ? 'Awaiting COD' : 'Pending Verification',
      });

      if (saveAddress && userProfile && block.trim() && road.trim()) {
        const alreadyExists = userProfile.savedAddresses.some(
          (a) =>
            a.city === city &&
            a.block === block &&
            a.road === road &&
            a.building === building &&
            (a.flatOrVilla || '') === flatOrVilla.trim()
        );
        if (!alreadyExists) {
          await updateUserProfileFields(user.uid, {
            phone: phoneBahrain,
            savedAddresses: [
              ...userProfile.savedAddresses.slice(0, 9),
              {
                id: `addr_${Date.now()}`,
                label: `${city} Site`,
                city,
                block: block.trim(),
                road: road.trim(),
                building: building.trim(),
                ...(flatOrVilla.trim() ? { flatOrVilla: flatOrVilla.trim() } : {}),
                ...(landmark.trim() ? { landmark: landmark.trim() } : {}),
              },
            ],
          });
        }
      }

      setCompletedOrder(order);
      onOrderCreated(order);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/65 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Top Bar */}
        <div className="sticky top-0 z-10 px-6 py-4 bg-gradient-to-r from-[#0F172A] to-[#1D4ED8] text-white flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold">
              {completedOrder ? 'Order Confirmed' : 'Kingdom of Bahrain Checkout'}
            </h2>
            <p className="text-xs text-sky-200">
              {completedOrder
                ? `Reference ${completedOrder.orderId}`
                : `${pc.vatPercent}% Bahrain VAT itemized · Crane truck or Salmabad pickup`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setCompletedOrder(null);
              onClose();
            }}
            aria-label="Close checkout"
            className="p-1.5 rounded-lg hover:bg-white/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {completedOrder ? (
          <div className="p-8 text-center space-y-6">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h3 className="font-display text-2xl font-bold text-[#0F172A]">
                Order Placed Successfully
              </h3>
              <p className="font-mono text-sm text-[#1D4ED8] font-semibold">
                {completedOrder.orderId}
              </p>
              <p className="text-sm text-[#475569] max-w-md mx-auto">
                Your order total of <strong className="font-mono">{formatBHD(completedOrder.totalBHD)}</strong> is recorded as{' '}
                <strong>{completedOrder.orderStatus}</strong> ({completedOrder.paymentMethod}).
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <a
                href={buildWhatsAppHref(completedOrder)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send WhatsApp Confirmation</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setCompletedOrder(null);
                  onClose();
                }}
                className="px-5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-[#0F172A] hover:bg-slate-50"
              >
                Continue Browsing
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-6">
              {!user && (
                <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-4">
                  <p className="text-xs text-[#1E3A8A]">
                    Sign in to attach this order to your Bahrain customer dashboard &amp; track crane dispatch.
                  </p>
                  <button
                    type="button"
                    onClick={() => onRequireAuth('Sign in to submit your Bahrain order.')}
                    className="px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    Sign In
                  </button>
                </div>
              )}

              {submitError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {submitError}
                </div>
              )}

              {/* Contact & Bahrain Address */}
              <div className="space-y-4">
                <h3 className="font-display text-base font-semibold text-[#0F172A]">
                  1. Contact &amp; Bahrain Site Address
                </h3>

                {userProfile && userProfile.savedAddresses.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Fill from Saved Address
                    </label>
                    <select
                      onChange={(e) => handleSelectSavedAddress(e.target.value)}
                      defaultValue=""
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                      <option value="">Select a saved Bahrain address...</option>
                      {userProfile.savedAddresses.map((addr, idx) => (
                        <option key={addr.id || idx} value={idx}>
                          {addr.label || addr.city} — Block {addr.block}, Road {addr.road}, Bldg {addr.building}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Full Name / Company *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Salman Al Doseri"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Bahrain Mobile (+973) *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phoneBahrain}
                      onChange={(e) => setPhoneBahrain(e.target.value)}
                      placeholder="+973 3900 1122"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Governorate / City *
                  </label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {BAHRAIN_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Block *
                    </label>
                    <input
                      type="text"
                      required={deliveryMethod === 'Crane / Flatbed Truck Delivery'}
                      value={block}
                      onChange={(e) => setBlock(e.target.value)}
                      placeholder="308"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Road *
                    </label>
                    <input
                      type="text"
                      required={deliveryMethod === 'Crane / Flatbed Truck Delivery'}
                      value={road}
                      onChange={(e) => setRoad(e.target.value)}
                      placeholder="1402"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Building / Plot *
                    </label>
                    <input
                      type="text"
                      required={deliveryMethod === 'Crane / Flatbed Truck Delivery'}
                      value={building}
                      onChange={(e) => setBuilding(e.target.value)}
                      placeholder="45"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Flat / Villa / Site Gate No.
                    </label>
                    <input
                      type="text"
                      value={flatOrVilla}
                      onChange={(e) => setFlatOrVilla(e.target.value)}
                      placeholder="e.g. Villa 12 / Flat 4B / Gate 2"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nearest Landmark / Site Access Note
                    </label>
                    <input
                      type="text"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="e.g. Behind Alosra, crane truck access on East gate"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>

                {user && (
                  <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveAddress}
                      onChange={(e) => setSaveAddress(e.target.checked)}
                      className="rounded border-slate-300 text-[#1D4ED8]"
                    />
                    <span>Save this Bahrain address to my profile</span>
                  </label>
                )}
              </div>

              {/* Delivery Options */}
              {enabledDeliveryMethods.length > 0 && (
                <div className="space-y-3 pt-4 border-t border-slate-200">
                  <h3 className="font-display text-base font-semibold text-[#0F172A]">
                    2. Delivery or Pickup Method
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {pc.enableTruckDelivery && (
                      <button
                        type="button"
                        onClick={() => setDeliveryMethod('Crane / Flatbed Truck Delivery')}
                        className={`p-3.5 rounded-xl border text-left transition-all ${
                          deliveryMethod === 'Crane / Flatbed Truck Delivery'
                            ? 'border-[#1D4ED8] bg-blue-50/60'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <Truck className="w-4 h-4 text-[#1D4ED8]" />
                          <span className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                            {qualifiesFreeTruck || pc.deliveryFeeBHD === 0
                              ? 'FREE'
                              : formatBHD(pc.deliveryFeeBHD)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#0F172A]">
                          Crane / Flatbed Truck
                        </p>
                        <p className="text-xs text-[#475569] mt-0.5">
                          Bahrain-wide pallet &amp; slab unloading
                        </p>
                      </button>
                    )}

                    {pc.enableWarehousePickup && (
                      <button
                        type="button"
                        onClick={() => setDeliveryMethod('Showroom / Warehouse Pickup')}
                        className={`p-3.5 rounded-xl border text-left transition-all ${
                          deliveryMethod === 'Showroom / Warehouse Pickup'
                            ? 'border-[#1D4ED8] bg-blue-50/60'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <Warehouse className="w-4 h-4 text-[#1D4ED8]" />
                          <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                            BHD 0.000
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[#0F172A]">
                          Warehouse Pickup
                        </p>
                        <p className="text-xs text-[#475569] mt-0.5">
                          Salmabad / Sitra Industrial Area
                        </p>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Payment Methods */}
              {pc.paymentsEnabled && enabledPaymentMethods.length > 0 ? (
                <div className="space-y-3 pt-4 border-t border-slate-200">
                  <h3 className="font-display text-base font-semibold text-[#0F172A]">
                    3. Payment Method
                  </h3>

                  <div className="grid grid-cols-2 gap-2.5">
                    {enabledPaymentMethods.map((method) => {
                      const Icon = method.icon;
                      return (
                        <button
                          key={method.id}
                          type="button"
                          onClick={() => setPaymentMethod(method.id)}
                          className={`p-3 rounded-xl border text-left flex items-center gap-2.5 text-xs font-semibold transition-all ${
                            paymentMethod === method.id
                              ? 'border-[#1D4ED8] bg-blue-50/60 text-[#1E3A8A]'
                              : 'border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0 text-[#1D4ED8]" />
                          <span>{method.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {paymentMethod === 'BenefitPay' && pc.enableBenefitPay && (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex items-start gap-3">
                        <div className="w-16 h-16 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                          <QrCode className="w-10 h-10 text-[#0F172A]" />
                        </div>
                        <div className="text-xs space-y-1">
                          <p className="font-semibold text-[#0F172A]">
                            BenefitPay Merchant Alias: {pc.benefitPayAlias || 'BUILDSTONEBH'}
                          </p>
                          {pc.benefitPayIban && (
                            <p className="font-mono text-[#475569]">
                              IBAN: {pc.benefitPayIban}
                            </p>
                          )}
                          <p className="text-[#475569]">
                            Transfer <strong className="font-mono">{formatBHD(totalBHD)}</strong> and enter your reference{pc.requirePaymentReceipt ? ' (required)' : ' or upload receipt below'}.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          required={pc.requirePaymentReceipt}
                          value={paymentReference}
                          onChange={(e) => setPaymentReference(e.target.value)}
                          placeholder={
                            pc.requirePaymentReceipt
                              ? 'BenefitPay Ref # or Receipt URL *'
                              : 'BenefitPay Ref # or Receipt URL'
                          }
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs focus:outline-none focus:border-[#1D4ED8]"
                        />
                        <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-[#0F172A] cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadingReceipt ? 'Uploading...' : 'Upload Receipt'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleReceiptUpload(f);
                            }}
                          />
                        </label>
                      </div>
                      {uploadError && <p className="text-xs text-amber-700">{uploadError}</p>}
                    </div>
                  )}

                  {paymentMethod === 'Credit / Debit Card' && pc.enableCard && (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      <p className="text-xs text-[#475569]">
                        {pc.cardGatewayNote || 'Tap Payments / Stripe gateway ready. Enter card verification digits to authorize order hold.'}
                      </p>
                      <div className="grid grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          maxLength={19}
                          placeholder="4532 •••• •••• 1234"
                          onChange={(e) => setCardLast4(e.target.value.slice(-4))}
                          className="col-span-2 px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                        />
                        <input
                          type="text"
                          maxLength={5}
                          placeholder="MM/YY"
                          className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#475569]">
                  <p className="font-semibold text-[#0F172A]">
                    Direct Order Confirmation
                  </p>
                  <p className="mt-1">
                    Online payment selection is currently turned off by the store administrator. Submit your order and our Bahrain desk will confirm payment and dispatch details directly.
                  </p>
                </div>
              )}
            </div>

            {/* Right: Order Summary */}
            <div className="lg:col-span-5">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4 sticky top-20">
                <h3 className="font-display text-base font-semibold text-[#0F172A]">
                  Order Summary ({items.length} items)
                </h3>

                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {items.map((item) => (
                    <div key={item.product.id} className="flex justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium text-[#0F172A] truncate">{item.product.name}</p>
                        <p className="text-slate-500 font-mono">
                          {item.quantity} {UNIT_LABELS[item.product.unitType]} × {formatBHD(item.product.priceBHD)}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-[#0F172A] tabular-nums shrink-0">
                        {formatBHD(item.product.priceBHD * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#475569]">
                    <span>Subtotal</span>
                    <span className="font-mono tabular-nums">{formatBHD(subTotalBHD)}</span>
                  </div>
                  {discountBHD > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discount ({appliedPromo})</span>
                      <span className="font-mono tabular-nums">-{formatBHD(discountBHD)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#475569]">
                    <span>Bahrain VAT ({pc.vatPercent}%)</span>
                    <span className="font-mono tabular-nums">{formatBHD(vatBHD)}</span>
                  </div>
                  <div className="flex justify-between text-[#475569]">
                    <span>Delivery Fee</span>
                    <span className="font-mono tabular-nums">{formatBHD(deliveryFeeBHD)}</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-[#0F172A] text-base">
                    <span>Grand Total</span>
                    <span className="font-mono tabular-nums text-[#1D4ED8]">
                      {formatBHD(totalBHD)}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || items.length === 0}
                  className="w-full py-3 rounded-xl text-sm font-semibold text-white cta-gradient disabled:opacity-60"
                >
                  {submitting ? 'Confirming Order...' : `Confirm Order · ${formatBHD(totalBHD)}`}
                </button>

                <a
                  href={buildWhatsAppHref()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 rounded-xl border border-emerald-600 text-emerald-700 hover:bg-emerald-50 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Direct WhatsApp Order Inquiry</span>
                </a>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
