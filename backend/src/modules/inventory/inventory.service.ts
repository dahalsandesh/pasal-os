/**
 * Store-scoped inventory service: product CRUD, role-based cost hiding,
 * expiry filters for Pharmacy, and RFC-4180 CSV bulk import.
 */
import type { MemberRole, Prisma, StoreSector } from "@prisma/client";
import { toDecimal } from "../../lib/decimal.js";
import { conflict } from "../../lib/errors.js";
import { decodeGs1OriginCountry } from "../../lib/gs1.js";
import { prisma } from "../../lib/prisma.js";

export type InventoryFilter =
  | "all"
  | "low_stock"
  | "expiring_soon"
  | "expired"
  | "menu_only"
  | "missing_barcode";

export interface ProductCreateInput {
  barcode?: string | null;
  sku?: string;
  name: string;
  category?: string;
  costPrice: number | string;
  sellingPrice: number | string;
  wholesalePrice?: number | string | null;
  mrp?: number | string | null;
  baseUnit?: string;
  packSize?: number;
  variant?: string;
  lowStockThreshold?: number | string;
  totalStock?: number | string;
  isMenuItem?: boolean;
  rackLocation?: string;
  genericComposition?: string;
  manufacturer?: string;
  imageUrl?: string;
  initialBatchNumber?: string;
  initialExpiryDate?: string;
}

export function serializeProduct(
  product: Prisma.ProductGetPayload<{ include?: { batches: true } }>,
  role: MemberRole,
) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const batches = "batches" in product && Array.isArray(product.batches) ? product.batches : [];
  const nearestActive = batches
    .filter((b) => Number(b.quantityRemaining) > 0 && b.expiryDate.toISOString().slice(0, 10) >= todayIso)
    .sort((a, b) => a.expiryDate.getTime() - b.expiryDate.getTime())[0];
  const hasExpired = batches.some(
    (b) => Number(b.quantityRemaining) > 0 && b.expiryDate.toISOString().slice(0, 10) < todayIso,
  );

  return {
    id: product.id,
    sku: product.sku,
    barcode: product.barcode,
    name: product.name,
    category: product.category,
    ...(role !== "CASHIER" ? { costPrice: product.costPrice.toFixed(2) } : {}),
    sellingPrice: product.sellingPrice.toFixed(2),
    wholesalePrice: product.wholesalePrice ? product.wholesalePrice.toFixed(2) : null,
    mrp: product.mrp ? product.mrp.toFixed(2) : null,
    baseUnit: product.baseUnit,
    packSize: product.packSize,
    variant: product.variant,
    lowStockThreshold: product.lowStockThreshold.toFixed(2),
    totalStock: product.totalStock.toFixed(2),
    isMenuItem: product.isMenuItem,
    rackLocation: product.rackLocation,
    genericComposition: product.genericComposition,
    manufacturer: product.manufacturer,
    imageUrl: product.imageUrl,
    nearestExpiryDate: nearestActive ? nearestActive.expiryDate.toISOString().slice(0, 10) : null,
    hasExpiredStock: hasExpired,
  };
}

export async function listStoreProducts(params: {
  storeId: string;
  sector: StoreSector;
  role: MemberRole;
  filter: InventoryFilter;
  query?: string;
}) {
  const products = await prisma.product.findMany({
    where: {
      storeId: params.storeId,
      ...(params.filter === "menu_only" ? { isMenuItem: true } : {}),
      ...(params.query?.trim()
        ? {
            OR: [
              { name: { contains: params.query.trim(), mode: "insensitive" } },
              { sku: { contains: params.query.trim(), mode: "insensitive" } },
              { barcode: { contains: params.query.trim(), mode: "insensitive" } },
              { genericComposition: { contains: params.query.trim(), mode: "insensitive" } },
              { variant: { contains: params.query.trim(), mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: { batches: true },
    orderBy: { name: "asc" },
  });

  const now = new Date();
  const soonCutoff = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
  const todayIso = now.toISOString().slice(0, 10);
  const soonIso = soonCutoff.toISOString().slice(0, 10);

  const filtered = products.filter((p) => {
    if (params.filter === "low_stock") {
      return p.totalStock.lte(p.lowStockThreshold);
    }
    if (params.filter === "missing_barcode") {
      return !p.barcode || p.barcode.trim() === "";
    }
    const batches = "batches" in p && Array.isArray(p.batches) ? p.batches : [];
    if (params.filter === "expiring_soon") {
      return batches.some((b) => {
        const d = b.expiryDate.toISOString().slice(0, 10);
        return Number(b.quantityRemaining) > 0 && d >= todayIso && d <= soonIso;
      });
    }
    if (params.filter === "expired") {
      return batches.some((b) => {
        const d = b.expiryDate.toISOString().slice(0, 10);
        return Number(b.quantityRemaining) > 0 && d < todayIso;
      });
    }
    return true;
  });

  return filtered.map((p) => serializeProduct(p, params.role));
}

export async function createStoreProduct(params: {
  storeId: string;
  userId: string;
  role: MemberRole;
  input: ProductCreateInput;
}) {
  const barcode = params.input.barcode?.trim() || null;
  const rawSku = params.input.sku?.trim();
  const sku =
    rawSku ||
    (barcode ? `BC-${barcode.slice(-6)}` : `ITM-${Date.now().toString(36).toUpperCase().slice(-6)}`);

  if (barcode) {
    const dupBarcode = await prisma.product.findUnique({
      where: { storeId_barcode: { storeId: params.storeId, barcode } },
    });
    if (dupBarcode) throw conflict("A product with this barcode already exists in store");
  }
  const dupSku = await prisma.product.findUnique({
    where: { storeId_sku: { storeId: params.storeId, sku } },
  });
  if (dupSku) throw conflict("A product with this SKU already exists in store");

  const created = await prisma.$transaction(async (tx) => {
    const stock = toDecimal(params.input.totalStock ?? 0);
    const cost = toDecimal(params.input.costPrice);

    const product = await tx.product.create({
      data: {
        storeId: params.storeId,
        barcode,
        sku,
        name: params.input.name.trim(),
        category: params.input.category?.trim() ?? "",
        costPrice: cost,
        sellingPrice: toDecimal(params.input.sellingPrice),
        wholesalePrice: params.input.wholesalePrice != null && params.input.wholesalePrice !== "" ? toDecimal(params.input.wholesalePrice) : null,
        mrp: params.input.mrp != null ? toDecimal(params.input.mrp) : null,
        baseUnit: params.input.baseUnit?.trim() || "pcs",
        packSize: params.input.packSize ?? 1,
        variant: params.input.variant?.trim() ?? "",
        lowStockThreshold: toDecimal(params.input.lowStockThreshold ?? 5),
        totalStock: stock,
        isMenuItem: params.input.isMenuItem ?? false,
        rackLocation: params.input.rackLocation?.trim() ?? "",
        genericComposition: params.input.genericComposition?.trim() ?? "",
        manufacturer: params.input.manufacturer?.trim() ?? "",
        imageUrl: params.input.imageUrl?.trim() ?? "",
      },
    });

    if (params.input.initialExpiryDate && stock.gt(0)) {
      const autoBatch =
        params.input.initialBatchNumber?.trim() ||
        `LOT-${Date.now().toString(36).toUpperCase().slice(-5)}`;
      const batch = await tx.productBatch.create({
        data: {
          storeId: params.storeId,
          productId: product.id,
          batchNumber: autoBatch,
          expiryDate: new Date(params.input.initialExpiryDate),
          quantityRemaining: stock,
          costPrice: cost,
        },
      });
      await tx.stockMovement.create({
        data: {
          storeId: params.storeId,
          productId: product.id,
          batchId: batch.id,
          movementType: "STOCK_IN",
          quantityDelta: stock,
          reason: "Initial batch creation",
          actorId: params.userId,
        },
      });
    } else if (stock.gt(0)) {
      await tx.stockMovement.create({
        data: {
          storeId: params.storeId,
          productId: product.id,
          movementType: "STOCK_IN",
          quantityDelta: stock,
          reason: "Initial opening stock",
          actorId: params.userId,
        },
      });
    }

    if (barcode) {
      await tx.globalBarcodeCatalog.upsert({
        where: { barcode },
        update: { verifiedCount: { increment: 1 } },
        create: {
          barcode,
          name: product.name,
          brand: params.input.manufacturer?.trim() ?? "",
          category: product.category,
          baseUnit: product.baseUnit,
          imageUrl: product.imageUrl,
          originCountry: decodeGs1OriginCountry(barcode),
        },
      });
    }

    return tx.product.findUniqueOrThrow({
      where: { id: product.id },
      include: { batches: true },
    });
  });

  return serializeProduct(created, params.role);
}
