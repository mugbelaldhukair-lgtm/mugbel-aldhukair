export const PRODUCT_CATEGORIES = [
  'Natural Marble & Slabs',
  'Granite Countertops & Tiles',
  'Porcelain & Ceramic Tiles',
  'Cement, Blocks & Aggregates',
  'Sanitaryware & Bathroom Accessories',
  'Plumbing, Electrical & Hardware Tools',
  'Adhesives, Grouts & Waterproofing',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export type UnitType = 'sqm' | 'piece' | 'bag' | 'ton';
export type StockStatus = 'In Stock in Bahrain' | 'Low Stock' | 'Pre-order';

export interface ProductSpecifications {
  thickness: string;
  finish: string;
  origin: string;
  dimensions: string;
  waterAbsorption: string;
  weight?: string;
  gradeOrStandards?: string;
  coveragePerUnit?: string;
}

export interface ProductMerchandising {
  brandOrSupplier?: string;
  unitConversionNote?: string;
  slabVsSqftPricing?: string;
  bulkTierPricing?: string;
  taxOrVatNote?: string;
  recommendedApplications?: string;
  indoorOutdoorSuitability?: string;
  compatibleMaterialsOrTools?: string;
  mixingCuringOrInstallationNotes?: string;
  storageAndShelfLife?: string;
  minimumOrderQuantity?: string;
  packOrSlabCount?: string;
  fragilityAndCratingNotes?: string;
  deliveryLeadTime?: string;
  unloadingResponsibility?: string;
  naturalVariationDisclaimer?: string;
  warrantyOrGuarantee?: string;
  certificatesOrSds?: string;
  inspectionAndReturnPolicy?: string;
  areaAndWastageCalculatorHint?: string;
  sampleOrderOption?: string;
  specSheetUrl?: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug: string;
  category: ProductCategory;
  subCategory?: string;
  description: string;
  priceBHD: number;
  unitType: UnitType;
  stockQuantity: number;
  stockStatus: StockStatus;
  specifications: ProductSpecifications;
  merchandising?: ProductMerchandising;
  images: string[];
  relatedProductIds?: string[];
  isFeatured: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BahrainAddress {
  id?: string;
  label?: string;
  city: string;
  block: string;
  road: string;
  building: string;
  flatOrVilla?: string;
  landmark?: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: 'customer' | 'admin';
  savedAddresses: BahrainAddress[];
  wishlistIds: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  product: Product;
  quantity: number;
  areaNote?: string;
}

export type DeliveryMethod = 'Crane / Flatbed Truck Delivery' | 'Showroom / Warehouse Pickup';
export type PaymentMethod = 'BenefitPay' | 'Credit / Debit Card' | 'Cash on Delivery' | 'WhatsApp Order Confirmation';
export type PaymentStatus = 'Pending Verification' | 'Awaiting COD' | 'Paid' | 'Refunded';
export type OrderStatus = 'Pending' | 'Confirmed' | 'Dispatched via Truck' | 'Delivered' | 'Cancelled';

export interface OrderItemRecord {
  productId: string;
  sku: string;
  name: string;
  unitType: UnitType;
  unitPriceBHD: number;
  quantity: number;
  lineTotalBHD: number;
  image: string;
  areaNote?: string;
}

export interface Order {
  orderId: string;
  userId: string;
  customerName: string;
  phoneBahrain: string;
  deliveryMethod: DeliveryMethod;
  address: {
    city: string;
    block: string;
    road: string;
    building: string;
    flatOrVilla?: string;
    landmark?: string;
  };
  items: OrderItemRecord[];
  subTotalBHD: number;
  vatBHD: number;
  deliveryFeeBHD: number;
  discountBHD?: number;
  promoCode?: string;
  totalBHD: number;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  deliveryNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type QuoteStatus = 'Pending Review' | 'Quoted' | 'Approved' | 'Rejected';

export interface BulkQuote {
  quoteId: string;
  userId: string;
  companyName: string;
  contactPerson: string;
  phoneBahrain: string;
  projectLocation: string;
  materialDetails: string;
  boqSummary?: string;
  boqFileName?: string;
  boqFileType?: string;
  boqFileSize?: number;
  boqFileUrl?: string;
  hasBoqAttachment?: boolean;
  quotedPriceBHD?: number;
  adminNotes?: string;
  status: QuoteStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BoqAttachment {
  quoteId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  dataUrl: string;
  createdAt?: unknown;
}

export interface ProductReview {
  reviewId: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
}

export interface LayoutControls {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  showPromoBanner: boolean;
  showNavbarSearch: boolean;
  showCategoryMenu: boolean;
  showWishlist: boolean;
  showBulkQuote: boolean;
  showHeroSection: boolean;
  showHeroCapabilitiesStrip: boolean;
  showCatalogSection: boolean;
  showPrices: boolean;
  showCartAndCheckout: boolean;
  showB2BBanner: boolean;
  showFooter: boolean;
  showProductCardStockBadge: boolean;
  showAreaCalculator: boolean;
  showProductReviews: boolean;
  catalogGridColumns: '2' | '3' | '4';
  catalogSortDefault: 'featured' | 'price-asc' | 'price-desc';
}

export interface PaymentControls {
  paymentsEnabled: boolean;
  enableBenefitPay: boolean;
  enableCard: boolean;
  enableCashOnDelivery: boolean;
  enableWhatsAppOrder: boolean;
  enableTruckDelivery: boolean;
  enableWarehousePickup: boolean;
  benefitPayAlias: string;
  benefitPayIban: string;
  cardGatewayNote: string;
  requirePaymentReceipt: boolean;
  vatPercent: number;
  deliveryFeeBHD: number;
  freeDeliveryThresholdBHD: number;
  promoEnabled: boolean;
}

export interface StorefrontConfig {
  storeName: string;
  logoUrl?: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroImageUrl?: string;
  promoBannerText?: string;
  promoCode: string;
  promoDiscountPercent: number;
  whatsappNumber?: string;
  cloudinaryCloudName?: string;
  cloudinaryUploadPreset?: string;
  layoutControls?: Partial<LayoutControls>;
  paymentControls?: Partial<PaymentControls>;
  updatedAt?: unknown;
}

export const BAHRAIN_LOCATIONS = [
  'Manama (Capital)',
  'Seef District',
  'Juffair',
  'Sanabis',
  'Salmabad Industrial Area',
  'Sitra Industrial Area',
  'Isa Town',
  'Tubli',
  'Riffa (East & West)',
  'Hamad Town',
  'Saar',
  'Budaiya',
  'Muharraq',
  'Amwaj Islands',
  'Hidd Industrial Area',
  'Diyar Al Muharraq',
  'Zallaq',
] as const;

export const UNIT_LABELS: Record<UnitType, string> = {
  sqm: 'sq.m',
  piece: 'piece',
  bag: 'bag',
  ton: 'ton',
};
