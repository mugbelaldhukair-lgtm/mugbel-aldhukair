import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { BOOTSTRAP_ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../firebase';
import {
  BahrainAddress,
  BoqAttachment,
  BulkQuote,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  ProductMerchandising,
  ProductReview,
  QuoteStatus,
  StorefrontConfig,
  UserProfile,
} from '../types';
import {
  DEFAULT_STOREFRONT_CONFIG,
  resolveLayoutControls,
  resolvePaymentControls,
  SEED_PRODUCTS,
} from '../data/catalogDefaults';
import { sanitizeId, slugify } from '../utils/formatters';
import { buildStandardCategoryDefaults } from '../utils/productMerchandising';

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user) return false;
  if ((user.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() && user.emailVerified) {
    return true;
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const isBootstrapAdmin =
      (user.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() && user.emailVerified;
    const newProfile: UserProfile = {
      uid: user.uid,
      name: (user.displayName || user.email?.split('@')[0] || 'Bahrain Customer').slice(0, 120),
      email: (user.email || '').slice(0, 160),
      phone: '',
      role: isBootstrapAdmin ? 'admin' : 'customer',
      savedAddresses: [],
      wishlistIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, newProfile);
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  fields: Partial<Pick<UserProfile, 'name' | 'phone' | 'savedAddresses' | 'wishlistIds'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (fields.name !== undefined) payload.name = fields.name.trim().slice(0, 120);
    if (fields.phone !== undefined) payload.phone = fields.phone.trim().slice(0, 30);
    if (fields.savedAddresses !== undefined) {
      payload.savedAddresses = fields.savedAddresses.slice(0, 10).map((addr: BahrainAddress) => ({
        id: addr.id || sanitizeId(`addr_${Date.now()}`),
        label: (addr.label || 'Site Address').slice(0, 50),
        city: addr.city.slice(0, 80),
        block: addr.block.slice(0, 30),
        road: addr.road.slice(0, 40),
        building: addr.building.slice(0, 40),
      }));
    }
    if (fields.wishlistIds !== undefined) {
      payload.wishlistIds = fields.wishlistIds.slice(0, 50).map((id) => sanitizeId(id));
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchStorefrontConfig(): Promise<StorefrontConfig> {
  const path = 'storefrontConfig/main';
  try {
    const snap = await getDoc(doc(db, 'storefrontConfig', 'main'));
    if (snap.exists()) {
      const raw = snap.data() as StorefrontConfig;
      return {
        ...DEFAULT_STOREFRONT_CONFIG,
        ...raw,
        layoutControls: resolveLayoutControls(raw),
        paymentControls: resolvePaymentControls(raw),
      };
    }
    return DEFAULT_STOREFRONT_CONFIG;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStorefrontConfig(config: StorefrontConfig): Promise<void> {
  const path = 'storefrontConfig/main';
  try {
    const lc = resolveLayoutControls(config);
    const pc = resolvePaymentControls(config);
    const payload = {
      storeName: config.storeName.trim().slice(0, 80),
      logoUrl: (config.logoUrl || '').trim().slice(0, 500),
      heroHeadline: config.heroHeadline.trim().slice(0, 140),
      heroSubheadline: config.heroSubheadline.trim().slice(0, 320),
      heroImageUrl: (config.heroImageUrl || '').trim().slice(0, 500),
      promoBannerText: (config.promoBannerText || '').trim().slice(0, 140),
      promoCode: config.promoCode.trim().toUpperCase().slice(0, 40),
      promoDiscountPercent: Math.min(50, Math.max(0, Number(config.promoDiscountPercent) || 0)),
      whatsappNumber: (config.whatsappNumber || '+97339001122').trim().slice(0, 30),
      cloudinaryCloudName: (config.cloudinaryCloudName || '').trim().slice(0, 100),
      cloudinaryUploadPreset: (config.cloudinaryUploadPreset || '').trim().slice(0, 100),
      layoutControls: {
        maintenanceMode: false,
        maintenanceMessage: (lc.maintenanceMessage || '').trim().slice(0, 300),
        showPromoBanner: Boolean(lc.showPromoBanner),
        showNavbarSearch: Boolean(lc.showNavbarSearch),
        showCategoryMenu: Boolean(lc.showCategoryMenu),
        showWishlist: Boolean(lc.showWishlist),
        showBulkQuote: Boolean(lc.showBulkQuote),
        showHeroSection: Boolean(lc.showHeroSection),
        showHeroCapabilitiesStrip: Boolean(lc.showHeroCapabilitiesStrip),
        showCatalogSection: Boolean(lc.showCatalogSection),
        showPrices: Boolean(lc.showPrices),
        showCartAndCheckout: Boolean(lc.showCartAndCheckout),
        showB2BBanner: Boolean(lc.showB2BBanner),
        showFooter: Boolean(lc.showFooter),
        showProductCardStockBadge: Boolean(lc.showProductCardStockBadge),
        showAreaCalculator: Boolean(lc.showAreaCalculator),
        showProductReviews: Boolean(lc.showProductReviews),
        catalogGridColumns: lc.catalogGridColumns,
        catalogSortDefault: lc.catalogSortDefault,
      },
      paymentControls: {
        paymentsEnabled: Boolean(pc.paymentsEnabled),
        enableBenefitPay: Boolean(pc.enableBenefitPay),
        enableCard: Boolean(pc.enableCard),
        enableCashOnDelivery: Boolean(pc.enableCashOnDelivery),
        enableWhatsAppOrder: Boolean(pc.enableWhatsAppOrder),
        enableTruckDelivery: Boolean(pc.enableTruckDelivery),
        enableWarehousePickup: Boolean(pc.enableWarehousePickup),
        benefitPayAlias: (pc.benefitPayAlias || '').trim().slice(0, 80),
        benefitPayIban: (pc.benefitPayIban || '').trim().slice(0, 80),
        cardGatewayNote: (pc.cardGatewayNote || '').trim().slice(0, 240),
        requirePaymentReceipt: Boolean(pc.requirePaymentReceipt),
        vatPercent: Math.min(30, Math.max(0, Number(pc.vatPercent) || 0)),
        deliveryFeeBHD: Math.min(500, Math.max(0, Number(pc.deliveryFeeBHD) || 0)),
        freeDeliveryThresholdBHD: Math.min(
          50000,
          Math.max(0, Number(pc.freeDeliveryThresholdBHD) || 0)
        ),
        promoEnabled: Boolean(pc.promoEnabled),
      },
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'storefrontConfig', 'main'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchProducts(): Promise<{ products: Product[]; fromFirestore: boolean }> {
  const path = 'products';
  try {
    const q = query(collection(db, 'products'), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { products: SEED_PRODUCTS, fromFirestore: false };
    }
    const products = snap.docs.map((d) => d.data() as Product);
    return { products, fromFirestore: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function sanitizeMerchandising(
  product: Pick<Product, 'category' | 'priceBHD' | 'unitType' | 'specifications' | 'name' | 'merchandising'>
): ProductMerchandising {
  const defaults = buildStandardCategoryDefaults(product);
  const src = product.merchandising || {};
  const clip = (val: string | undefined, fallback: string, max = 500) =>
    (val !== undefined && val.trim() ? val.trim() : fallback).slice(0, max);

  return {
    brandOrSupplier: clip(src.brandOrSupplier, defaults.brandOrSupplier, 160),
    unitConversionNote: clip(src.unitConversionNote, defaults.unitConversionNote, 260),
    slabVsSqftPricing: clip(src.slabVsSqftPricing, defaults.slabVsSqftPricing, 320),
    bulkTierPricing: clip(src.bulkTierPricing, defaults.bulkTierPricing, 320),
    taxOrVatNote: clip(src.taxOrVatNote, defaults.taxOrVatNote, 240),
    recommendedApplications: clip(src.recommendedApplications, defaults.recommendedApplications, 400),
    indoorOutdoorSuitability: clip(src.indoorOutdoorSuitability, defaults.indoorOutdoorSuitability, 300),
    compatibleMaterialsOrTools: clip(src.compatibleMaterialsOrTools, defaults.compatibleMaterialsOrTools, 400),
    mixingCuringOrInstallationNotes: clip(
      src.mixingCuringOrInstallationNotes,
      defaults.mixingCuringOrInstallationNotes,
      500
    ),
    storageAndShelfLife: clip(src.storageAndShelfLife, defaults.storageAndShelfLife, 300),
    minimumOrderQuantity: clip(src.minimumOrderQuantity, defaults.minimumOrderQuantity, 200),
    packOrSlabCount: clip(src.packOrSlabCount, defaults.packOrSlabCount, 240),
    fragilityAndCratingNotes: clip(src.fragilityAndCratingNotes, defaults.fragilityAndCratingNotes, 360),
    deliveryLeadTime: clip(src.deliveryLeadTime, defaults.deliveryLeadTime, 260),
    unloadingResponsibility: clip(src.unloadingResponsibility, defaults.unloadingResponsibility, 450),
    naturalVariationDisclaimer: clip(src.naturalVariationDisclaimer, defaults.naturalVariationDisclaimer, 500),
    warrantyOrGuarantee: clip(src.warrantyOrGuarantee, defaults.warrantyOrGuarantee, 300),
    certificatesOrSds: clip(src.certificatesOrSds, defaults.certificatesOrSds, 300),
    inspectionAndReturnPolicy: clip(src.inspectionAndReturnPolicy, defaults.inspectionAndReturnPolicy, 450),
    areaAndWastageCalculatorHint: clip(src.areaAndWastageCalculatorHint, defaults.areaAndWastageCalculatorHint, 300),
    sampleOrderOption: clip(src.sampleOrderOption, defaults.sampleOrderOption, 300),
    specSheetUrl: (src.specSheetUrl || '').trim().slice(0, 400),
  };
}

export async function seedDefaultCatalogToFirestore(): Promise<void> {
  const path = 'products (seed batch)';
  try {
    const batch = writeBatch(db);
    for (const item of SEED_PRODUCTS.slice(0, 10)) {
      const ref = doc(db, 'products', item.id);
      batch.set(ref, {
        ...item,
        merchandising: sanitizeMerchandising(item),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'storefrontConfig', 'main'), {
      ...DEFAULT_STOREFRONT_CONFIG,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function standardizeExistingProductsAdmin(existingProducts: Product[]): Promise<number> {
  const path = 'products (standardize batch)';
  try {
    const batch = writeBatch(db);
    let count = 0;

    // Reset & standardize seeded SKUs (preserving existing images if already in Firestore)
    const existingById = new Map(existingProducts.map((p) => [p.id, p]));
    for (const seedItem of SEED_PRODUCTS.slice(0, 10)) {
      const existing = existingById.get(seedItem.id);
      const ref = doc(db, 'products', seedItem.id);
      if (existing) {
        batch.update(ref, {
          subCategory: seedItem.subCategory || existing.subCategory || '',
          specifications: seedItem.specifications,
          merchandising: sanitizeMerchandising(seedItem),
          relatedProductIds: seedItem.relatedProductIds || existing.relatedProductIds || [],
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          ...seedItem,
          merchandising: sanitizeMerchandising(seedItem),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      count++;
    }

    // Standardize any extra custom products created by Admin
    const seedIds = new Set(SEED_PRODUCTS.map((s) => s.id));
    for (const prod of existingProducts) {
      if (seedIds.has(prod.id)) continue;
      const defaults = buildStandardCategoryDefaults(prod);
      batch.update(doc(db, 'products', prod.id), {
        specifications: {
          thickness: (prod.specifications.thickness || 'N/A').slice(0, 80),
          finish: (prod.specifications.finish || 'Standard').slice(0, 80),
          origin: (prod.specifications.origin || 'Bahrain').slice(0, 80),
          dimensions: (prod.specifications.dimensions || 'Standard').slice(0, 80),
          waterAbsorption: (prod.specifications.waterAbsorption || 'N/A').slice(0, 80),
          weight: (prod.specifications.weight || defaults.weight).slice(0, 120),
          gradeOrStandards: (prod.specifications.gradeOrStandards || defaults.gradeOrStandards).slice(0, 140),
          coveragePerUnit: (prod.specifications.coveragePerUnit || defaults.coveragePerUnit).slice(0, 140),
        },
        merchandising: sanitizeMerchandising(prod),
        updatedAt: serverTimestamp(),
      });
      count++;
    }

    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveProductAdmin(product: Product, isNew: boolean): Promise<Product> {
  const cleanId = sanitizeId(product.id || `prod_${Date.now()}`);
  const path = `products/${cleanId}`;
  const trimmedName = (product.name || '').trim().slice(0, 140);
  if (!trimmedName) {
    throw new Error('Product name is required.');
  }
  try {
    const specs = product.specifications || {
      thickness: '',
      finish: '',
      origin: '',
      dimensions: '',
      waterAbsorption: '',
    };
    const cleanPayload = {
      id: cleanId,
      sku: (product.sku || '').trim().slice(0, 40),
      name: trimmedName,
      slug: slugify(product.slug || trimmedName).slice(0, 160),
      category: product.category,
      subCategory: (product.subCategory || '').trim().slice(0, 80),
      description: (product.description || '').trim().slice(0, 2000),
      priceBHD: Math.max(0, Number(product.priceBHD) || 0),
      unitType: product.unitType,
      stockQuantity: Math.max(0, Math.floor(Number(product.stockQuantity) || 0)),
      stockStatus: product.stockStatus,
      specifications: {
        thickness: (specs.thickness || '').trim().slice(0, 80),
        finish: (specs.finish || '').trim().slice(0, 80),
        origin: (specs.origin || '').trim().slice(0, 80),
        dimensions: (specs.dimensions || '').trim().slice(0, 80),
        waterAbsorption: (specs.waterAbsorption || '').trim().slice(0, 80),
        weight: (specs.weight || '').trim().slice(0, 120),
        gradeOrStandards: (specs.gradeOrStandards || '').trim().slice(0, 140),
        coveragePerUnit: (specs.coveragePerUnit || '').trim().slice(0, 140),
      },
      merchandising: sanitizeMerchandising(product),
      images: (product.images || []).slice(0, 10),
      relatedProductIds: (product.relatedProductIds || []).slice(0, 6),
      isFeatured: Boolean(product.isFeatured),
      updatedAt: serverTimestamp(),
    };

    if (isNew) {
      await setDoc(doc(db, 'products', cleanId), {
        ...cleanPayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'products', cleanId), cleanPayload);
    }

    return {
      ...cleanPayload,
      createdAt: product.createdAt,
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteProductAdmin(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
    await deleteDoc(doc(db, 'adminProductMeta', productId)).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdminProductMetaMap(): Promise<Record<string, string>> {
  const path = 'adminProductMeta';
  try {
    const q = query(collection(db, 'adminProductMeta'), limit(200));
    const snap = await getDocs(q);
    const map: Record<string, string> = {};
    snap.docs.forEach((d) => {
      const data = d.data() as { productId?: string; adminCustomId?: string };
      if (data.productId && data.adminCustomId) {
        map[data.productId] = data.adminCustomId;
      }
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAdminProductCustomId(
  productId: string,
  adminCustomId: string
): Promise<string> {
  const cleanId = sanitizeId(productId);
  const path = `adminProductMeta/${cleanId}`;
  const trimmed = adminCustomId.trim().slice(0, 10000);
  try {
    if (!trimmed) {
      await deleteDoc(doc(db, 'adminProductMeta', cleanId)).catch(() => {});
      return '';
    }
    await setDoc(doc(db, 'adminProductMeta', cleanId), {
      productId: cleanId,
      adminCustomId: trimmed,
      updatedAt: serverTimestamp(),
    });
    return trimmed;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createOrder(
  orderInput: Omit<Order, 'orderId' | 'orderStatus' | 'createdAt' | 'updatedAt'>
): Promise<Order> {
  const orderId = sanitizeId(`ORD_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`);
  const path = `orders/${orderId}`;
  try {
    const paymentStatus: PaymentStatus =
      orderInput.paymentMethod === 'Cash on Delivery' ? 'Awaiting COD' : 'Pending Verification';

    const orderDoc = {
      orderId,
      userId: orderInput.userId,
      customerName: orderInput.customerName.trim().slice(0, 120),
      phoneBahrain: orderInput.phoneBahrain.trim().slice(0, 30),
      deliveryMethod: orderInput.deliveryMethod,
      address: {
        city: orderInput.address.city.trim().slice(0, 80),
        block: orderInput.address.block.trim().slice(0, 30),
        road: orderInput.address.road.trim().slice(0, 40),
        building: orderInput.address.building.trim().slice(0, 40),
        ...(orderInput.address.flatOrVilla?.trim()
          ? { flatOrVilla: orderInput.address.flatOrVilla.trim().slice(0, 60) }
          : {}),
        ...(orderInput.address.landmark?.trim()
          ? { landmark: orderInput.address.landmark.trim().slice(0, 200) }
          : {}),
      },
      items: orderInput.items.slice(0, 50),
      subTotalBHD: Number(orderInput.subTotalBHD.toFixed(3)),
      vatBHD: Number(orderInput.vatBHD.toFixed(3)),
      deliveryFeeBHD: Number(orderInput.deliveryFeeBHD.toFixed(3)),
      discountBHD: Number((orderInput.discountBHD || 0).toFixed(3)),
      promoCode: (orderInput.promoCode || '').slice(0, 40),
      totalBHD: Number(orderInput.totalBHD.toFixed(3)),
      paymentMethod: orderInput.paymentMethod,
      paymentReference: (orderInput.paymentReference || '').trim().slice(0, 300),
      paymentStatus,
      orderStatus: 'Pending' as OrderStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'orders', orderId), orderDoc);
    return { ...orderDoc, createdAt: new Date(), updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserOrders(uid: string): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, 'orders'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Order)
      .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeUserOrders(
  uid: string,
  onUpdate: (orders: Order[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'orders'), where('userId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const orders = snap.docs
        .map((d) => d.data() as Order)
        .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
      onUpdate(orders);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function fetchAllOrdersAdmin(): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, 'orders'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function toTimestampMs(val: unknown): number {
  if (!val) return Date.now();
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function subscribeAllOrdersAdmin(
  onUpdate: (orders: Order[], newlyAdded: Order[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'orders'), limit(100));
  let isInitial = true;

  return onSnapshot(
    q,
    (snap) => {
      const orders = snap.docs
        .map((d) => d.data() as Order)
        .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));

      const newlyAdded = isInitial
        ? []
        : snap
            .docChanges()
            .filter((change) => change.type === 'added')
            .map((change) => change.doc.data() as Order);

      isInitial = false;
      onUpdate(orders, newlyAdded);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function updateOrderStatusAdmin(
  orderId: string,
  payload: { orderStatus: OrderStatus; paymentStatus: PaymentStatus; deliveryNotes?: string }
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus: payload.orderStatus,
      paymentStatus: payload.paymentStatus,
      deliveryNotes: (payload.deliveryNotes || '').trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelOrderCustomer(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createBulkQuote(
  quoteInput: Omit<BulkQuote, 'quoteId' | 'status' | 'quotedPriceBHD' | 'adminNotes' | 'createdAt' | 'updatedAt'> & {
    boqFileData?: string;
  }
): Promise<BulkQuote> {
  const quoteId = sanitizeId(`QT_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`);
  const path = `quotes/${quoteId}`;
  const hasAttachment = Boolean(quoteInput.boqFileData && quoteInput.boqFileData.length <= 920000);
  try {
    const quoteDoc: Record<string, unknown> = {
      quoteId,
      userId: quoteInput.userId,
      companyName: quoteInput.companyName.trim().slice(0, 140),
      contactPerson: quoteInput.contactPerson.trim().slice(0, 120),
      phoneBahrain: quoteInput.phoneBahrain.trim().slice(0, 30),
      projectLocation: quoteInput.projectLocation.trim().slice(0, 160),
      materialDetails: quoteInput.materialDetails.trim().slice(0, 3000),
      boqSummary: (quoteInput.boqSummary || '').trim().slice(0, 1500),
      status: 'Pending Review' as QuoteStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (quoteInput.boqFileName?.trim()) {
      quoteDoc.boqFileName = quoteInput.boqFileName.trim().slice(0, 200);
      quoteDoc.boqFileType = (quoteInput.boqFileType || 'application/octet-stream').trim().slice(0, 150);
      quoteDoc.boqFileSize = Math.max(0, Math.min(10485760, Math.round(Number(quoteInput.boqFileSize) || 0)));
      quoteDoc.hasBoqAttachment = hasAttachment;
    }
    if (quoteInput.boqFileUrl?.trim()) {
      quoteDoc.boqFileUrl = quoteInput.boqFileUrl.trim().slice(0, 500);
    }

    await setDoc(doc(db, 'quotes', quoteId), quoteDoc);

    if (hasAttachment && quoteInput.boqFileData && quoteInput.boqFileName) {
      const attDoc = {
        quoteId,
        fileName: quoteInput.boqFileName.trim().slice(0, 200),
        fileType: (quoteInput.boqFileType || 'application/octet-stream').trim().slice(0, 150),
        fileSize: Math.max(0, Math.min(10485760, Math.round(Number(quoteInput.boqFileSize) || 0))),
        dataUrl: quoteInput.boqFileData,
        createdAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'quotes', quoteId, 'attachments', 'boq'), attDoc);
    }

    return {
      quoteId,
      userId: quoteInput.userId,
      companyName: String(quoteDoc.companyName),
      contactPerson: String(quoteDoc.contactPerson),
      phoneBahrain: String(quoteDoc.phoneBahrain),
      projectLocation: String(quoteDoc.projectLocation),
      materialDetails: String(quoteDoc.materialDetails),
      boqSummary: String(quoteDoc.boqSummary),
      boqFileName: quoteInput.boqFileName,
      boqFileType: quoteInput.boqFileType,
      boqFileSize: quoteInput.boqFileSize,
      boqFileUrl: quoteInput.boqFileUrl,
      hasBoqAttachment: hasAttachment,
      status: 'Pending Review',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchQuoteAttachment(quoteId: string): Promise<BoqAttachment | null> {
  const path = `quotes/${quoteId}/attachments/boq`;
  try {
    const snap = await getDoc(doc(db, 'quotes', quoteId, 'attachments', 'boq'));
    if (!snap.exists()) return null;
    return snap.data() as BoqAttachment;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchUserQuotes(uid: string): Promise<BulkQuote[]> {
  const path = 'quotes';
  try {
    const q = query(collection(db, 'quotes'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BulkQuote);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllQuotesAdmin(): Promise<BulkQuote[]> {
  const path = 'quotes';
  try {
    const q = query(collection(db, 'quotes'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BulkQuote);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeAllQuotesAdmin(
  onUpdate: (quotes: BulkQuote[], newlyAdded: BulkQuote[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'quotes'), limit(100));
  let isInitial = true;

  return onSnapshot(
    q,
    (snap) => {
      const quotes = snap.docs
        .map((d) => d.data() as BulkQuote)
        .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));

      const newlyAdded = isInitial
        ? []
        : snap
            .docChanges()
            .filter((change) => change.type === 'added')
            .map((change) => change.doc.data() as BulkQuote);

      isInitial = false;
      onUpdate(quotes, newlyAdded);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function updateQuoteAdmin(
  quoteId: string,
  payload: { status: QuoteStatus; quotedPriceBHD: number; adminNotes: string }
): Promise<void> {
  const path = `quotes/${quoteId}`;
  try {
    await updateDoc(doc(db, 'quotes', quoteId), {
      status: payload.status,
      quotedPriceBHD: Math.max(0, Number(payload.quotedPriceBHD) || 0),
      adminNotes: payload.adminNotes.trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function approveQuoteCustomer(quoteId: string): Promise<void> {
  const path = `quotes/${quoteId}`;
  try {
    await updateDoc(doc(db, 'quotes', quoteId), {
      status: 'Approved',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchProductReviews(productId: string): Promise<ProductReview[]> {
  const path = 'reviews';
  try {
    const q = query(collection(db, 'reviews'), where('productId', '==', productId), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ProductReview);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createProductReview(
  reviewInput: Omit<ProductReview, 'reviewId' | 'createdAt'>
): Promise<ProductReview> {
  const reviewId = sanitizeId(`REV_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `reviews/${reviewId}`;
  try {
    const reviewDoc = {
      reviewId,
      productId: reviewInput.productId,
      userId: reviewInput.userId,
      authorName: reviewInput.authorName.trim().slice(0, 100),
      rating: Math.min(5, Math.max(1, Math.round(reviewInput.rating))),
      comment: reviewInput.comment.trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'reviews', reviewId), reviewDoc);
    return { ...reviewDoc, createdAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
