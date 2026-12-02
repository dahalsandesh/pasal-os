/**
 * Multi-source barcode resolution service:
 * 1) Store Inventory (exact barcode match scoped to tenant)
 * 2) Shared non-sensitive GlobalBarcodeCatalog
 * 3) Offline GS1 country prefix decoder
 * 4) Strict-timeout (<= 1.2s) Open Food Facts fallback for retail items
 */
import type { MemberRole, StoreSector } from "@prisma/client";
import { decodeGs1OriginCountry } from "../../lib/gs1.js";
import { lookupOpenFoodFacts } from "../../lib/open-food-facts.js";
import { prisma } from "../../lib/prisma.js";

export interface BarcodeLookupResult {
  barcode: string;
  foundInStore: boolean;
  source: "STORE_INVENTORY" | "GLOBAL_CATALOG" | "OPEN_FOOD_FACTS" | "UNKNOWN";
  gs1OriginCountry: string;
  product: {
    id: string;
    sku: string;
    barcode: string | null;
    name: string;
    category: string;
    sellingPrice: string;
    wholesalePrice: string | null;
    costPrice?: string;
    mrp: string | null;
    baseUnit: string;
    packSize: number;
    variant: string;
    totalStock: string;
    lowStockThreshold: string;
    genericComposition: string;
    manufacturer: string;
    imageUrl: string;
    rackLocation: string;
    nearestExpiryDate: string | null;
    hasExpiredStock: boolean;
  } | null;
  globalSuggestion: {
    name: string;
    brand: string;
    category: string;
    baseUnit: string;
    imageUrl: string;
  } | null;
}

export async function lookupStoreBarcode(params: {
  storeId: string;
  sector: StoreSector;
  role: MemberRole;
  barcode: string;
  allowExternal?: boolean;
}): Promise<BarcodeLookupResult> {
  const code = params.barcode.trim();
  const gs1OriginCountry = decodeGs1OriginCountry(code);

  const product = await prisma.product.findUnique({
    where: { storeId_barcode: { storeId: params.storeId, barcode: code } },
    include:
      params.sector === "PHARMACY"
        ? {
            batches: {
              where: { quantityRemaining: { gt: 0 } },
              orderBy: { expiryDate: "asc" },
            },
          }
        : undefined,
  });

  if (product) {
    const todayIso = new Date().toISOString().slice(0, 10);
    const batches = "batches" in product && Array.isArray(product.batches) ? product.batches : [];
    const activeBatch = batches.find((b) => b.expiryDate.toISOString().slice(0, 10) >= todayIso);
    const hasExpiredStock = batches.some((b) => b.expiryDate.toISOString().slice(0, 10) < todayIso);

    return {
      barcode: code,
      foundInStore: true,
      source: "STORE_INVENTORY",
      gs1OriginCountry,
      product: {
        id: product.id,
        sku: product.sku,
        barcode: product.barcode,
        name: product.name,
        category: product.category,
        sellingPrice: product.sellingPrice.toFixed(2),
        wholesalePrice: product.wholesalePrice ? product.wholesalePrice.toFixed(2) : null,
        ...(params.role !== "CASHIER" ? { costPrice: product.costPrice.toFixed(2) } : {}),
        mrp: product.mrp ? product.mrp.toFixed(2) : null,
        baseUnit: product.baseUnit,
        packSize: product.packSize,
        variant: product.variant,
        totalStock: product.totalStock.toFixed(2),
        lowStockThreshold: product.lowStockThreshold.toFixed(2),
        genericComposition: product.genericComposition,
        manufacturer: product.manufacturer,
        imageUrl: product.imageUrl,
        rackLocation: product.rackLocation,
        nearestExpiryDate: activeBatch ? activeBatch.expiryDate.toISOString().slice(0, 10) : null,
        hasExpiredStock,
      },
      globalSuggestion: null,
    };
  }

  const globalHit = await prisma.globalBarcodeCatalog.findUnique({ where: { barcode: code } });
  if (globalHit) {
    return {
      barcode: code,
      foundInStore: false,
      source: "GLOBAL_CATALOG",
      gs1OriginCountry: globalHit.originCountry || gs1OriginCountry,
      product: null,
      globalSuggestion: {
        name: globalHit.name,
        brand: globalHit.brand,
        category: globalHit.category,
        baseUnit: globalHit.baseUnit,
        imageUrl: globalHit.imageUrl,
      },
    };
  }

  if (params.allowExternal !== false) {
    const offHit = await lookupOpenFoodFacts(code);
    if (offHit) {
      await prisma.globalBarcodeCatalog
        .upsert({
          where: { barcode: code },
          update: {
            verifiedCount: { increment: 1 },
            ...(offHit.imageUrl ? { imageUrl: offHit.imageUrl } : {}),
          },
          create: {
            barcode: code,
            name: offHit.name,
            brand: offHit.brand,
            category: offHit.category,
            baseUnit: offHit.baseUnit,
            imageUrl: offHit.imageUrl,
            originCountry: gs1OriginCountry,
          },
        })
        .catch(() => {});

      return {
        barcode: code,
        foundInStore: false,
        source: "OPEN_FOOD_FACTS",
        gs1OriginCountry,
        product: null,
        globalSuggestion: {
          name: offHit.name,
          brand: offHit.brand,
          category: offHit.category,
          baseUnit: offHit.baseUnit,
          imageUrl: offHit.imageUrl,
        },
      };
    }
  }

  return {
    barcode: code,
    foundInStore: false,
    source: "UNKNOWN",
    gs1OriginCountry,
    product: null,
    globalSuggestion: null,
  };
}
