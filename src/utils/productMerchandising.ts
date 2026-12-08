import { Product, ProductCategory, ProductMerchandising, UNIT_LABELS } from '../types';
import { formatBHD } from './formatters';

export interface TemplateFieldGuide {
  key: string;
  label: string;
  instruction: string;
}

export interface StandardizedTemplateSection {
  id: string;
  title: string;
  fields: TemplateFieldGuide[];
}

export const STANDARD_PRODUCT_TEMPLATE_SECTIONS: StandardizedTemplateSection[] = [
  {
    id: 'identity',
    title: '1. Core Product Identity',
    fields: [
      { key: 'name', label: 'Product Title', instruction: 'Include grade/origin, stone or material name, finish, and key dimension/weight.' },
      { key: 'brandOrSupplier', label: 'Brand or Supplier', instruction: 'Quarry, manufacturer, or Bahrain authorized distributor name.' },
      { key: 'sku', label: 'SKU', instruction: 'Unique inventory code (e.g. BBS-MRB-101).' },
      { key: 'category', label: 'Category & Sub-Category', instruction: 'Primary construction/stone division and specific product line.' },
      { key: 'unitType', label: 'Sale Unit', instruction: 'Selling unit used in cart & checkout (sq.m, piece, bag, or ton).' },
      { key: 'unitConversionNote', label: 'Unit Conversion Note', instruction: 'Clarify sq.m ↔ sq.ft (1 sq.m = 10.764 sq.ft), slab dimensions, or bags per pallet.' },
    ],
  },
  {
    id: 'pricing',
    title: '2. Pricing & Bulk Rules',
    fields: [
      { key: 'priceBHD', label: 'Unit Price & Currency', instruction: 'Exact price in Bahraini Dinar (BHD, 3 decimal places).' },
      { key: 'slabVsSqftPricing', label: 'Slab / Piece vs. Sq.Ft / Sq.M Pricing', instruction: 'Explicitly clarify how per-sq.ft, per-sq.m, and full-slab/bag/piece prices compare.' },
      { key: 'bulkTierPricing', label: 'Bulk Tier Pricing', instruction: 'Specify volume discount brackets and container/BOQ contractor pricing thresholds.' },
      { key: 'taxOrVatNote', label: 'Tax / VAT Note', instruction: 'State 10% Bahrain VAT treatment (excluded on shelf price, itemized at checkout).' },
    ],
  },
  {
    id: 'specs',
    title: '3. Technical & Material Specifications',
    fields: [
      { key: 'dimensions', label: 'Dimensions', instruction: 'Nominal L × W (× H) in mm, cm, or pack size.' },
      { key: 'thickness', label: 'Thickness (mm / cm)', instruction: 'Exact calibrated thickness, bed depth, or bag weight.' },
      { key: 'weight', label: 'Weight', instruction: 'Weight per sq.m, per full slab, or per unit for crane/floor load planning.' },
      { key: 'origin', label: 'Stone Type or Origin', instruction: 'Quarry region or country of manufacture.' },
      { key: 'finish', label: 'Surface Finish', instruction: 'Polished, Honed Matte, Flamed R11, Fair-Face, or Industrial Grade.' },
      { key: 'gradeOrStandards', label: 'Grade / Standards', instruction: 'Selection grade (First Selection) and ASTM / BS EN / ISO standards.' },
      { key: 'coveragePerUnit', label: 'Coverage per Unit', instruction: 'Square meters covered per unit/bag at recommended bed thickness.' },
    ],
  },
  {
    id: 'usage',
    title: '4. Compatibility & Usage Guide',
    fields: [
      { key: 'recommendedApplications', label: 'Recommended Applications', instruction: 'Specify floors, walls, countertops, structural masonry, or wet areas.' },
      { key: 'indoorOutdoorSuitability', label: 'Indoor / Outdoor Suitability', instruction: 'Confirm UV, heat, freeze/moisture, and Bahrain coastal climate suitability.' },
      { key: 'compatibleMaterialsOrTools', label: 'Compatible Materials & Tools', instruction: 'Pair with C2TE S1 white marble adhesives, epoxy grouts, sealers, or diamond blades.' },
      { key: 'mixingCuringOrInstallationNotes', label: 'Mixing, Curing & Installation Notes', instruction: 'Include open time, trowel notch size, back-buttering, or substrate prep rules.' },
      { key: 'storageAndShelfLife', label: 'Storage & Shelf Life', instruction: 'Moisture protection, dry A-frame racking, or shelf life in sealed packaging.' },
    ],
  },
  {
    id: 'packaging',
    title: '5. Packaging, Delivery & Handling',
    fields: [
      { key: 'minimumOrderQuantity', label: 'Minimum Order Quantity (MOQ)', instruction: 'Smallest purchasable order quantity for retail or trade buyers.' },
      { key: 'packOrSlabCount', label: 'Pack / Slab Count', instruction: 'Slabs per wooden A-frame bundle, tiles per box, or bags per pallet.' },
      { key: 'fragilityAndCratingNotes', label: 'Fragility & Crating Notes', instruction: 'A-frame securing, edge protectors, strapping, or moisture wrapping.' },
      { key: 'deliveryLeadTime', label: 'Delivery Lead Time', instruction: 'Same-day / 24-48h dispatch window from Salmabad & Sitra hubs across Bahrain.' },
      { key: 'unloadingResponsibility', label: 'Unloading & Breakage Rules', instruction: 'Clarify crane truck drop-off vs. site forklift/labor responsibility and transit breakage protocol.' },
    ],
  },
  {
    id: 'trust',
    title: '6. Trust, Compliance & Policies',
    fields: [
      { key: 'naturalVariationDisclaimer', label: 'Natural Variation Disclaimer', instruction: 'Mandatory for marble/granite: note unique natural vein, crystal, and tone variation.' },
      { key: 'warrantyOrGuarantee', label: 'Warranty / Quality Guarantee', instruction: 'Factory calibration, structural standard guarantee, or batch defect coverage.' },
      { key: 'certificatesOrSds', label: 'Certificates / SDS', instruction: 'Material Safety Data Sheet (SDS), test certificates, or Bahrain Ministry approvals.' },
      { key: 'inspectionAndReturnPolicy', label: 'Inspection & Return Policy', instruction: 'Mandatory site check upon crane delivery before signing; uncut/unopened return terms.' },
    ],
  },
  {
    id: 'conversion',
    title: '7. Conversion & Buyer Tools',
    fields: [
      { key: 'areaAndWastageCalculatorHint', label: 'Area & Wastage Calculator Hint', instruction: 'Guidance on cutting allowance (+10% straight lay, +15% diagonal/bookmatch).' },
      { key: 'sampleOrderOption', label: 'Sample / Swatch Option', instruction: '150×150mm physical stone swatch or Salmabad showroom lot inspection.' },
      { key: 'specSheetUrl', label: 'Spec Sheet Download / Reference', instruction: 'Technical datasheet link or instant printable architectural spec sheet.' },
    ],
  },
];

const SQFT_PER_SQM = 10.76391;

export function parseAreaSqmFromDimensions(dimensions: string): number | null {
  const match = dimensions.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i);
  if (!match) return null;
  const a = parseFloat(match[1]);
  const b = parseFloat(match[2]);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return null;
  // Heuristic: dimensions >= 50 are in mm (e.g., 2800 x 1600 mm or 600 x 600 mm)
  const aM = a >= 50 ? a / 1000 : a / 100;
  const bM = b >= 50 ? b / 1000 : b / 100;
  const area = aM * bM;
  return area > 0.01 && area < 25 ? Number(area.toFixed(2)) : null;
}

export function buildStandardCategoryDefaults(
  product: Pick<Product, 'category' | 'priceBHD' | 'unitType' | 'specifications' | 'name'>
): Required<ProductMerchandising> & {
  weight: string;
  gradeOrStandards: string;
  coveragePerUnit: string;
} {
  const isMarble = product.category === 'Natural Marble & Slabs';
  const isGranite = product.category === 'Granite Countertops & Tiles';
  const isNaturalStone = isMarble || isGranite;
  const isPorcelain = product.category === 'Porcelain & Ceramic Tiles';
  const isAdhesive = product.category === 'Adhesives, Grouts & Waterproofing';
  const isMasonry = product.category === 'Cement, Blocks & Aggregates';
  const isSanitary = product.category === 'Sanitaryware & Bathroom Accessories';

  const perSqFt = product.unitType === 'sqm' ? product.priceBHD / SQFT_PER_SQM : null;
  const slabSqm = parseAreaSqmFromDimensions(product.specifications.dimensions || '');
  const estimatedSlabPrice =
    product.unitType === 'sqm' && slabSqm ? product.priceBHD * slabSqm : null;

  const unitLabel = UNIT_LABELS[product.unitType];

  const defaultSlabVsSqft =
    product.priceBHD <= 0
      ? 'Price available on request — submit a BOQ / Bulk Quote or contact our Salmabad sales desk for current project rates.'
      : product.unitType === 'sqm'
      ? `Sold at ${formatBHD(product.priceBHD)} / sq.m (approx. ${formatBHD(perSqFt || 0)} / sq.ft).${
          slabSqm && estimatedSlabPrice
            ? ` Typical full piece/slab (${slabSqm} sq.m / ${(slabSqm * SQFT_PER_SQM).toFixed(1)} sq.ft) = approx. ${formatBHD(estimatedSlabPrice)}.`
            : ' Multi-unit area pricing scales linearly by exact sq.m ordered.'
        }`
      : `Sold per ${unitLabel} at ${formatBHD(product.priceBHD)} / ${unitLabel} (fixed pack/unit pricing — not priced per sq.ft). Ask for pallet/bulk BOQ rates on 20+ units.`;

  const defaultUnitConversion =
    product.unitType === 'sqm'
      ? `1 sq.m = 10.764 sq.ft${slabSqm ? ` · 1 nominal slab/tile (${product.specifications.dimensions}) ≈ ${slabSqm} sq.m (${(slabSqm * SQFT_PER_SQM).toFixed(1)} sq.ft)` : ''}`
      : `1 ${unitLabel} (${product.specifications.dimensions || 'standard pack'}) · Sold in whole ${unitLabel} increments`;

  let weight = product.specifications.weight || 'Varies by lot';
  let gradeOrStandards = product.specifications.gradeOrStandards || 'Commercial Grade A';
  let coveragePerUnit = product.specifications.coveragePerUnit || `1 ${unitLabel}`;

  if (isMarble) {
    weight = product.specifications.weight || '54 kg / sq.m (approx. 240 kg per 20mm full slab)';
    gradeOrStandards = product.specifications.gradeOrStandards || 'First Selection Commercial Grade A · ASTM C503 / EN 12058';
    coveragePerUnit = product.specifications.coveragePerUnit || '1.00 sq.m (10.76 sq.ft) nominal coverage per unit ordered';
  } else if (isGranite) {
    weight = product.specifications.weight || '68–80 kg / sq.m (depending on 25–30mm slab thickness)';
    gradeOrStandards = product.specifications.gradeOrStandards || 'First Selection Structural Granite · ASTM C615 / EN 1469';
    coveragePerUnit = product.specifications.coveragePerUnit || '1.00 sq.m (10.76 sq.ft) nominal coverage per unit ordered';
  } else if (isPorcelain) {
    weight = product.specifications.weight || '23.5 kg / sq.m (approx. 34 kg per 2-tile carton)';
    gradeOrStandards = product.specifications.gradeOrStandards || 'Rectified Full-Body Porcelain · ISO 13006 Group BIa';
    coveragePerUnit = product.specifications.coveragePerUnit || '1.00 sq.m (10.76 sq.ft) · 1 carton = 1.44 sq.m';
  } else if (isMasonry) {
    weight = product.specifications.weight || '25 kg per bag / 19.5 kg per 200mm hollow block';
    gradeOrStandards = product.specifications.gradeOrStandards || 'BS EN 197-1 / Bahrain Ministry of Works Compliant';
    coveragePerUnit = product.specifications.coveragePerUnit || '12.5 blocks per sq.m walling / 1 bag ≈ 0.35 sq.m screed at 50mm';
  } else if (isAdhesive) {
    weight = product.specifications.weight || '5 kg – 20 kg moisture-sealed pack';
    gradeOrStandards = product.specifications.gradeOrStandards || 'EN 12004 C2TE S1 / EN 13888 RG Epoxy Standard';
    coveragePerUnit = product.specifications.coveragePerUnit || '4.0 – 5.5 sq.m per 20 kg bag (using 8–10mm notched trowel)';
  } else if (isSanitary) {
    weight = product.specifications.weight || '14.5 kg boxed weight with brass/ceramic fittings';
    gradeOrStandards = product.specifications.gradeOrStandards || 'WRAS / EN 14688 Sanitary Grade';
    coveragePerUnit = product.specifications.coveragePerUnit || '1 complete fixture set per bathroom point';
  } else {
    weight = product.specifications.weight || '0.45 – 2.2 kg commercial kit weight';
    gradeOrStandards = product.specifications.gradeOrStandards || 'EN 13236 Continuous-Rim Professional Standard';
    coveragePerUnit = product.specifications.coveragePerUnit || 'Up to 180 linear meters cut life on porcelain/marble (wet cut)';
  }

  return {
    weight,
    gradeOrStandards,
    coveragePerUnit,
    brandOrSupplier: isNaturalStone
      ? 'Bahrain Build & Stone Hub — Quarry Direct Reserve'
      : 'Bahrain Build & Stone Hub — Salmabad Supply',
    unitConversionNote: defaultUnitConversion,
    slabVsSqftPricing: defaultSlabVsSqft,
    bulkTierPricing: isNaturalStone
      ? '15–49 sq.m: 5% trade discount · 50+ sq.m: 10% project rate · Full bundle / container: Custom BOQ pricing'
      : '20–99 units: 5% contractor discount · 100+ units / full pallets: 10–15% bulk BOQ pricing',
    taxOrVatNote: 'Prices exclude 10% Kingdom of Bahrain VAT (automatically itemized at checkout and on VAT PDF invoices).',
    recommendedApplications: isMarble
      ? 'Villa lobbies, reception feature walls, waterfall kitchen islands, master bathrooms, and stair treads.'
      : isGranite
      ? 'Heavy-duty kitchen countertops, outdoor BBQ islands, commercial lobbies, exterior steps, and driveways.'
      : isPorcelain
      ? 'High-traffic living rooms, commercial retail corridors, hotel suites, and facade cladding.'
      : isMasonry
      ? 'Reinforced concrete foundations, structural columns, load-bearing blockwork walls, and heavy floor screeds.'
      : isAdhesive
      ? 'Large-format porcelain, natural white marble, swimming pools, wet rooms, and heavy vertical wall stone.'
      : isSanitary
      ? 'Residential master bathrooms, boutique hospitality washrooms, and architectural powder rooms.'
      : 'Wet/dry mitre cutting, edge chamfering, tile leveling, and precision stone installation on site.',
    indoorOutdoorSuitability: isMarble
      ? 'Primarily indoor flooring, walls, and vanity tops (polished finish); sheltered shaded outdoor walls with breathable penetrating sealer.'
      : isGranite
      ? 'Indoor & Full Outdoor Rated — UV-stable, heat-resistant, and salt-humidity durable for Bahrain exteriors (use Flamed/Honed for wet exterior zones).'
      : isPorcelain
      ? 'Indoor & Outdoor Rated — frost-proof, UV-colorfast, and resistant to Bahrain coastal humidity.'
      : isMasonry
      ? 'Structural Interior & Exterior Rated — engineered for high ambient curing temperatures across Bahrain.'
      : isAdhesive
      ? 'Indoor, Outdoor & Submerged Wet-Area Rated (bathrooms, balconies, and pool surrounds).'
      : isSanitary
      ? 'Indoor Bathroom & Washroom Rated — corrosion-resistant PVD / mineral composite construction.'
      : 'Rated for indoor workshop fabrication and outdoor construction site use.',
    compatibleMaterialsOrTools: isNaturalStone
      ? 'Use white non-staining C2TE S1 polymer adhesive, stain-proof two-part epoxy grout, penetrating stone sealer, 1.4mm continuous-rim diamond blades, and 2mm leveling spacers.'
      : isPorcelain
      ? 'Pair with C2TE S1 flexible adhesive, epoxy or polymer-modified grout, laser-welded porcelain diamond blades, and 1.5–2mm leveling clips.'
      : isAdhesive
      ? 'Compatible with natural marble, granite, rectified porcelain, cement screeds, and waterproof membranes. Apply with stainless notched trowel.'
      : isMasonry
      ? 'Compatible with washed Bahrain marine/quarry sand, 10–20mm aggregates, deformed steel rebar, and curing compounds.'
      : 'Compatible with standard 115mm/230mm angle grinders, wet stone bridge saws, and stainless anchor fixings.',
    mixingCuringOrInstallationNotes: isNaturalStone
      ? 'Always back-butter slabs (>600mm) for 100% mortar coverage using white adhesive only to prevent moisture shadowing. Seal surface after 48h grout cure.'
      : isAdhesive
      ? 'Mix cleanly with potable water (or Part A + Part B epoxy resin thoroughly for 3 mins). Open time: 20–30 mins; allow 24h foot traffic and 72h wet-area cure.'
      : isMasonry
      ? 'Maintain low water-cement ratio in hot weather; mist-cure concrete and blockwork mortar joints for at least 7 days under shade.'
      : isPorcelain
      ? 'Ensure flat screed tolerance (<3mm over 2m), use double-buttering for 1200×600mm formats, and maintain minimum 1.5–2mm movement joints.'
      : 'Check substrate level and plumbing rough-in pressure (3–5 bar) before final torque fastening and neutral-cure silicone sealing.',
    storageAndShelfLife: isNaturalStone
      ? 'Store slabs vertically on padded timber A-frames in shaded, dry zones; keep factory plastic interleaving sheets intact until cutting.'
      : isAdhesive
      ? 'Store off the floor on dry pallets away from direct sun (<35°C). Unopened shelf life: 12 months (cementitious) / 24 months (epoxy).'
      : isMasonry
      ? 'Keep bagged cement covered in waterproof sheeting elevated on pallets; use within 90 days of dispatch for peak 42.5N strength.'
      : 'Store boxed units flat in covered shade away from standing water and chemical solvents.',
    minimumOrderQuantity:
      product.unitType === 'sqm'
        ? isNaturalStone
          ? '1 full slab or minimum 2 sq.m lot'
          : 'Minimum 1.44 sq.m (1 carton) or 1 sq.m nominal'
        : isMasonry
        ? '1 unit (Bulk crane delivery recommended for 20+ bags / 1+ pallet)'
        : '1 unit (Retail & Trade orders welcome)',
    packOrSlabCount: isNaturalStone
      ? 'Supplied as sequential bookmatched bundles (typically 6–8 slabs per bundle, ~25–35 sq.m)'
      : isPorcelain
      ? '2 tiles per carton (1.44 sq.m/carton) · 36 cartons per wooden pallet'
      : isMasonry
      ? '60 bags per shrink-wrapped pallet (Cement) / 90 blocks per strapped pallet'
      : 'Individual factory-sealed container / kit box',
    fragilityAndCratingNotes: isNaturalStone
      ? 'High-weight fragile architectural slabs: transported upright on padded steel/timber A-frames with corner guards and ratchet strapping.'
      : isSanitary
      ? 'Double-walled foam-crated sanitary packaging with protective inner mixer sleeves.'
      : 'Heavy palletized / moisture-wrapped industrial packaging; keep upright and dry during transit.',
    deliveryLeadTime: 'Same-day / Next-day dispatch (24–48 hrs across Manama, Riffa, Muharraq, Seef, Amwaj & Saar) from Salmabad & Sitra yards.',
    unloadingResponsibility: isNaturalStone || isMasonry
      ? 'Flatbed / Hiab crane truck delivers to accessible curbside or hard-standing site perimeter. Buyer must provide clear crane swing access (min. 4m width); site forklift or 4-person stone crew required for interior/upper-floor moving. Open-crate transit breakage must be noted on driver delivery sheet before unloading completes.'
      : 'Standard truck curbside delivery across Bahrain or immediate Salmabad showroom pickup. Inspect outer cartons upon handover and report transit damage on the delivery note prior to signing.',
    naturalVariationDisclaimer: isNaturalStone
      ? 'IMPORTANT NATURAL STONE NOTICE: Marble and granite are 100% quarried natural stones. Shade intensity, crystal density, subtle micro-fissures, and veining flow vary organically between blocks and slabs. Photographs are representative; high-res lot photos or physical Salmabad slab inspection are available prior to dispatch.'
      : 'Manufactured architectural product with strict batch-to-batch color calibration; always verify dye/caliber batch codes match before installing across a continuous floor.',
    warrantyOrGuarantee: isNaturalStone
      ? 'Guaranteed true thickness calibration, verified quarry origin, and resin-reinforced back-meshing integrity at dispatch.'
      : 'Backed by manufacturer compliance warranty against manufacturing defects when installed per EN/ASTM guidelines.',
    certificatesOrSds: isAdhesive || isMasonry
      ? 'Technical Data Sheet (TDS), Material Safety Data Sheet (SDS), and BS EN / EN 12004 compliance test report available on request.'
      : 'Quarry Certificate of Origin, Slip/Absorption Lab Test Report, and VAT Commercial Invoice provided.',
    inspectionAndReturnPolicy:
      'Inspect slabs, shade batches, and quantities upon delivery before signing the driver POD or cutting/installing. Uncut, unopened boxed tiles and sealed bags in original condition may be returned within 7 days to our Salmabad warehouse (10% restocking applies; custom-cut slabs and mixed adhesives are final sale).',
    areaAndWastageCalculatorHint: isNaturalStone
      ? 'Enter project Length × Width in meters below. Always keep +10% wastage enabled (+15% if bookmatching veins or laying diagonally).'
      : 'Enter room Length × Width in meters below to estimate total sq.m coverage including a 10% site cutting buffer.',
    sampleOrderOption: isNaturalStone || isPorcelain
      ? 'Request a 150×150mm physical stone swatch or book a Salmabad Slab Yard viewing before full lot reservation.'
      : 'Single-unit trial purchase or Salmabad counter pickup available prior to bulk BOQ commitment.',
    specSheetUrl: '',
  };
}

export function resolveStandardizedProductDetails(product: Product) {
  const defaults = buildStandardCategoryDefaults(product);
  const m = product.merchandising || {};
  const specs = product.specifications;

  return {
    identity: {
      productTitle: product.name,
      brandOrSupplier: m.brandOrSupplier || defaults.brandOrSupplier,
      sku: product.sku,
      category: product.category,
      subCategory: product.subCategory || 'Architectural Grade',
      saleUnit: UNIT_LABELS[product.unitType],
      unitConversionNote: m.unitConversionNote || defaults.unitConversionNote,
    },
    pricing: {
      unitPriceBHD: product.priceBHD,
      currency: 'BHD',
      slabVsSqftPricing: m.slabVsSqftPricing || defaults.slabVsSqftPricing,
      bulkTierPricing: m.bulkTierPricing || defaults.bulkTierPricing,
      taxOrVatNote: m.taxOrVatNote || defaults.taxOrVatNote,
    },
    specs: {
      dimensions: specs.dimensions,
      thickness: specs.thickness,
      weight: specs.weight || defaults.weight,
      origin: specs.origin,
      finish: specs.finish,
      gradeOrStandards: specs.gradeOrStandards || defaults.gradeOrStandards,
      coveragePerUnit: specs.coveragePerUnit || defaults.coveragePerUnit,
      waterAbsorption: specs.waterAbsorption,
    },
    usage: {
      recommendedApplications: m.recommendedApplications || defaults.recommendedApplications,
      indoorOutdoorSuitability: m.indoorOutdoorSuitability || defaults.indoorOutdoorSuitability,
      compatibleMaterialsOrTools: m.compatibleMaterialsOrTools || defaults.compatibleMaterialsOrTools,
      mixingCuringOrInstallationNotes:
        m.mixingCuringOrInstallationNotes || defaults.mixingCuringOrInstallationNotes,
      storageAndShelfLife: m.storageAndShelfLife || defaults.storageAndShelfLife,
    },
    packaging: {
      minimumOrderQuantity: m.minimumOrderQuantity || defaults.minimumOrderQuantity,
      packOrSlabCount: m.packOrSlabCount || defaults.packOrSlabCount,
      fragilityAndCratingNotes: m.fragilityAndCratingNotes || defaults.fragilityAndCratingNotes,
      deliveryLeadTime: m.deliveryLeadTime || defaults.deliveryLeadTime,
      unloadingResponsibility: m.unloadingResponsibility || defaults.unloadingResponsibility,
    },
    trust: {
      naturalVariationDisclaimer:
        m.naturalVariationDisclaimer || defaults.naturalVariationDisclaimer,
      warrantyOrGuarantee: m.warrantyOrGuarantee || defaults.warrantyOrGuarantee,
      certificatesOrSds: m.certificatesOrSds || defaults.certificatesOrSds,
      inspectionAndReturnPolicy:
        m.inspectionAndReturnPolicy || defaults.inspectionAndReturnPolicy,
    },
    conversion: {
      areaAndWastageCalculatorHint:
        m.areaAndWastageCalculatorHint || defaults.areaAndWastageCalculatorHint,
      sampleOrderOption: m.sampleOrderOption || defaults.sampleOrderOption,
      specSheetUrl: m.specSheetUrl || defaults.specSheetUrl,
    },
  };
}

export function isStoneProduct(category: ProductCategory): boolean {
  return category === 'Natural Marble & Slabs' || category === 'Granite Countertops & Tiles';
}
