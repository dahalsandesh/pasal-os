/**
 * Sector-tailored Nepal starter catalog templates so newly onboarded shopkeepers can
 * begin billing in one click (mixing barcoded packaged goods and unbarcoded local items).
 */
import type { StoreSector } from "@prisma/client";
import { toDecimal } from "../../lib/decimal.js";
import { prisma } from "../../lib/prisma.js";

interface StarterSeedItem {
  sku: string;
  barcode: string | null;
  name: string;
  category: string;
  manufacturer: string;
  costPrice: number;
  sellingPrice: number;
  wholesalePrice?: number;
  baseUnit: string;
  packSize: number;
  variant?: string;
  totalStock: number;
  isMenuItem?: boolean;
  genericComposition?: string;
}

const GROCERY_STARTER: StarterSeedItem[] = [
  { sku: "KIR-001", barcode: "8901491101837", name: "Wai Wai Quick Noodles 75g", category: "Noodles", manufacturer: "CG Foods", costPrice: 17, sellingPrice: 25, baseUnit: "pcs", packSize: 1, totalStock: 60 },
  { sku: "KIR-002", barcode: null, name: "Jira Masino Rice (Loose Kg)", category: "Grains", manufacturer: "Local Mill", costPrice: 78, sellingPrice: 95, baseUnit: "kg", packSize: 1, totalStock: 50 },
  { sku: "KIR-003", barcode: null, name: "Morang Red Lentils / Musuro Dal", category: "Pulses", manufacturer: "Local Bulk", costPrice: 145, sellingPrice: 175, baseUnit: "kg", packSize: 1, totalStock: 30 },
  { sku: "KIR-004", barcode: null, name: "Khulla Sugar (Chini)", category: "Essentials", manufacturer: "Nepal Sugar", costPrice: 92, sellingPrice: 108, baseUnit: "kg", packSize: 1, totalStock: 40 },
  { sku: "KIR-005", barcode: "8901030865225", name: "DDC Standard Milk 500ml", category: "Dairy", manufacturer: "DDC", costPrice: 44, sellingPrice: 50, baseUnit: "pack", packSize: 1, totalStock: 24 },
  { sku: "KIR-006", barcode: "8901063142039", name: "Coca-Cola Pet Bottle 500ml", category: "Beverages", manufacturer: "Bottlers Nepal", costPrice: 52, sellingPrice: 65, baseUnit: "bottle", packSize: 1, totalStock: 36 },
  { sku: "KIR-007", barcode: null, name: "Mustard Oil Pure 1L Pouch", category: "Oils", manufacturer: "Dhara / Local", costPrice: 215, sellingPrice: 250, baseUnit: "ltr", packSize: 1, totalStock: 20 },
  { sku: "KIR-008", barcode: null, name: "Chiya Patti (Ilam Orthodox 100g)", category: "Tea", manufacturer: "Ilam Tea", costPrice: 95, sellingPrice: 130, baseUnit: "pack", packSize: 1, totalStock: 25 },
];

const PHARMACY_STARTER: StarterSeedItem[] = [
  { sku: "MED-001", barcode: "8904000011011", name: "Cetamol 500mg Strip (10 Tabs)", category: "Analgesic", manufacturer: "Nepal Pharmaceuticals", genericComposition: "Paracetamol 500mg", costPrice: 12, sellingPrice: 20, baseUnit: "strip", packSize: 10, totalStock: 50 },
  { sku: "MED-002", barcode: "8904000011028", name: "Nims 100mg Tablet Strip", category: "Pain Relief", manufacturer: "Asian Pharma", genericComposition: "Nimesulide 100mg", costPrice: 25, sellingPrice: 40, baseUnit: "strip", packSize: 10, totalStock: 35 },
  { sku: "MED-003", barcode: null, name: "Navajivan ORS Sachet", category: "Hydration", manufacturer: "Royal Drug", genericComposition: "Oral Rehydration Salts", costPrice: 10, sellingPrice: 15, baseUnit: "sachet", packSize: 1, totalStock: 80 },
  { sku: "MED-004", barcode: null, name: "Cotton Roll 100g Surgical", category: "Surgical", manufacturer: "MedCare", genericComposition: "Absorbent Cotton IP", costPrice: 38, sellingPrice: 55, baseUnit: "roll", packSize: 1, totalStock: 25 },
  { sku: "MED-005", barcode: "8901396112014", name: "Dettol Antiseptic Liquid 125ml", category: "Antiseptic", manufacturer: "Reckitt", genericComposition: "Chloroxylenol 4.8%", costPrice: 112, sellingPrice: 140, baseUnit: "bottle", packSize: 1, totalStock: 20 },
  { sku: "MED-006", barcode: null, name: "Elastic Crepe Bandage 4 inch", category: "Surgical", manufacturer: "CareWrap", genericComposition: "Cotton Elastic", costPrice: 65, sellingPrice: 95, baseUnit: "roll", packSize: 1, totalStock: 18 },
];

const CAFE_STARTER: StarterSeedItem[] = [
  { sku: "CAF-001", barcode: null, name: "Masala Milk Tea (Chiya)", category: "Hot Drinks", manufacturer: "Kitchen", costPrice: 12, sellingPrice: 40, baseUnit: "cup", packSize: 1, totalStock: 200, isMenuItem: true },
  { sku: "CAF-002", barcode: null, name: "Chicken Steam Momo (10 pcs)", category: "Momo", manufacturer: "Kitchen", costPrice: 75, sellingPrice: 160, baseUnit: "plate", packSize: 1, totalStock: 100, isMenuItem: true },
  { sku: "CAF-003", barcode: null, name: "Veg Chowmein", category: "Noodles", manufacturer: "Kitchen", costPrice: 55, sellingPrice: 130, baseUnit: "plate", packSize: 1, totalStock: 100, isMenuItem: true },
  { sku: "CAF-004", barcode: null, name: "Iced Americano / Black Coffee", category: "Coffee", manufacturer: "Bar", costPrice: 25, sellingPrice: 110, baseUnit: "cup", packSize: 1, totalStock: 150, isMenuItem: true },
  { sku: "CAF-005", barcode: "8901063142039", name: "Mineral Water / Soft Drink", category: "Beverages", manufacturer: "Bottlers Nepal", costPrice: 15, sellingPrice: 40, baseUnit: "bottle", packSize: 1, totalStock: 60, isMenuItem: true },
];

const LIQUOR_STARTER: StarterSeedItem[] = [
  { sku: "LIQ-001", barcode: null, name: "Gorkha Strong Beer 650ml", category: "Beer", manufacturer: "Gorkha Brewery", costPrice: 265, sellingPrice: 340, baseUnit: "bottle", packSize: 12, totalStock: 48 },
  { sku: "LIQ-002", barcode: null, name: "Khukri XXX Rum 750ml", category: "Spirits", manufacturer: "Nepal Distilleries", costPrice: 1550, sellingPrice: 1900, baseUnit: "bottle", packSize: 1, totalStock: 12 },
  { sku: "LIQ-003", barcode: null, name: "Ice Cube Pack / Soda Mixer 500ml", category: "Mixers", manufacturer: "Local", costPrice: 22, sellingPrice: 45, baseUnit: "pack", packSize: 1, totalStock: 40 },
];

const CLOTHING_STARTER: StarterSeedItem[] = [
  { sku: "CLO-001", barcode: null, name: "Cotton Round-Neck T-Shirt", category: "Tops", manufacturer: "KTM Garment", variant: "Size M-XL Set • Black/White", costPrice: 240, sellingPrice: 420, wholesalePrice: 295, baseUnit: "pcs", packSize: 6, totalStock: 60 },
  { sku: "CLO-002", barcode: null, name: "Stretch Denim Jeans Lot", category: "Denim", manufacturer: "Bishal Bazar Wholesale", variant: "Waist 28-34 Assorted", costPrice: 780, sellingPrice: 1350, wholesalePrice: 950, baseUnit: "pcs", packSize: 6, totalStock: 42 },
  { sku: "CLO-003", barcode: null, name: "Ladies Cotton Kurtha Surwal Set", category: "Ethnic", manufacturer: "New Road Textile", variant: "M/L/XL Floral", costPrice: 950, sellingPrice: 1650, wholesalePrice: 1180, baseUnit: "set", packSize: 4, totalStock: 32 },
  { sku: "CLO-004", barcode: null, name: "Fleece Winter Hoodie Heavy", category: "Outerwear", manufacturer: "Pokhara Knitwear", variant: "L/XL • Charcoal", costPrice: 680, sellingPrice: 1200, wholesalePrice: 840, baseUnit: "pcs", packSize: 12, totalStock: 48 },
  { sku: "CLO-005", barcode: null, name: "School Uniform White Shirt", category: "Uniforms", manufacturer: "Standard Apparel", variant: "Size 26-38", costPrice: 290, sellingPrice: 480, wholesalePrice: 350, baseUnit: "pcs", packSize: 10, totalStock: 80 },
];

const STATIONERY_STARTER: StarterSeedItem[] = [
  { sku: "STN-001", barcode: "8901180110011", name: "Blue Gel Ball Pen (Box of 12)", category: "Pens", manufacturer: "Cello / Flair", variant: "0.7mm Blue", costPrice: 8, sellingPrice: 15, wholesalePrice: 10, baseUnit: "pcs", packSize: 12, totalStock: 120 },
  { sku: "STN-002", barcode: null, name: "A4 Ruled Copy Register 200 Pages", category: "Notebooks", manufacturer: "Janak Stationery", variant: "Soft Cover A4", costPrice: 65, sellingPrice: 100, wholesalePrice: 78, baseUnit: "pcs", packSize: 10, totalStock: 90 },
  { sku: "STN-003", barcode: "8904002015010", name: "A4 Photostat Paper Ream (500 Sheets)", category: "Paper", manufacturer: "Double A / JK", variant: "75 GSM", costPrice: 540, sellingPrice: 680, wholesalePrice: 595, baseUnit: "ream", packSize: 5, totalStock: 35 },
  { sku: "STN-004", barcode: null, name: "Geometry Box Mathematical Set", category: "School", manufacturer: "Natraj / Classmate", variant: "Metal Case", costPrice: 110, sellingPrice: 175, wholesalePrice: 135, baseUnit: "box", packSize: 10, totalStock: 40 },
  { sku: "STN-005", barcode: null, name: "Whiteboard Marker Refillable", category: "Markers", manufacturer: "Camlin", variant: "Black / Red / Blue", costPrice: 28, sellingPrice: 50, wholesalePrice: 36, baseUnit: "pcs", packSize: 10, totalStock: 60 },
];

function getStarterItems(sector: StoreSector): StarterSeedItem[] {
  switch (sector) {
    case "PHARMACY":
      return PHARMACY_STARTER;
    case "CAFE":
      return CAFE_STARTER;
    case "LIQUOR":
      return LIQUOR_STARTER;
    case "CLOTHING":
      return CLOTHING_STARTER;
    case "STATIONERY":
      return STATIONERY_STARTER;
    case "GROCERY":
    case "GENERAL":
    default:
      return GROCERY_STARTER;
  }
}

export async function seedStarterCatalogForStore(params: {
  storeId: string;
  sector: StoreSector;
  userId: string;
}): Promise<{ created: number; skipped: number }> {
  const templates = getStarterItems(params.sector);
  const futureExpiry = new Date(Date.now() + 270 * 24 * 60 * 60 * 1000);
  let created = 0;
  let skipped = 0;

  await prisma.$transaction(async (tx) => {
    for (const item of templates) {
      const existingBySku = await tx.product.findUnique({
        where: { storeId_sku: { storeId: params.storeId, sku: item.sku } },
      });
      const existingByBarcode = item.barcode
        ? await tx.product.findUnique({
            where: { storeId_barcode: { storeId: params.storeId, barcode: item.barcode } },
          })
        : null;

      if (existingBySku || existingByBarcode) {
        skipped++;
        continue;
      }

      const product = await tx.product.create({
        data: {
          storeId: params.storeId,
          sku: item.sku,
          barcode: item.barcode,
          name: item.name,
          category: item.category,
          manufacturer: item.manufacturer,
          genericComposition: item.genericComposition ?? "",
          costPrice: toDecimal(item.costPrice),
          sellingPrice: toDecimal(item.sellingPrice),
          wholesalePrice: item.wholesalePrice != null ? toDecimal(item.wholesalePrice) : null,
          baseUnit: item.baseUnit,
          packSize: item.packSize,
          variant: item.variant ?? "",
          totalStock: toDecimal(item.totalStock),
          isMenuItem: Boolean(item.isMenuItem),
        },
      });

      if (params.sector === "PHARMACY") {
        await tx.productBatch.create({
          data: {
            storeId: params.storeId,
            productId: product.id,
            batchNumber: `STR-${item.sku}`,
            expiryDate: futureExpiry,
            quantityRemaining: toDecimal(item.totalStock),
            costPrice: toDecimal(item.costPrice),
          },
        });
      }

      await tx.stockMovement.create({
        data: {
          storeId: params.storeId,
          productId: product.id,
          movementType: "STOCK_IN",
          quantityDelta: toDecimal(item.totalStock),
          reason: "Starter catalog setup",
          actorId: params.userId,
        },
      });

      created++;
    }
  });

  return { created, skipped };
}
