/**
 * Store product update service supporting barcode linking, SKU changes,
 * direct stock corrections with audit StockMovement entries, and catalog sync.
 */
import type { MemberRole } from "@prisma/client";
import { toDecimal } from "../../lib/decimal.js";
import { conflict, notFound } from "../../lib/errors.js";
import { decodeGs1OriginCountry } from "../../lib/gs1.js";
import { prisma } from "../../lib/prisma.js";
import { serializeProduct, type ProductCreateInput } from "./inventory.service.js";

export async function updateStoreProduct(params: {
  storeId: string;
  productId: string;
  userId?: string;
  role: MemberRole;
  data: Partial<ProductCreateInput>;
}) {
  const existing = await prisma.product.findFirst({
    where: { id: params.productId, storeId: params.storeId },
  });
  if (!existing) throw notFound("Product not found in active store");

  const nextBarcode =
    params.data.barcode !== undefined ? params.data.barcode?.trim() || null : undefined;
  const nextSku = params.data.sku !== undefined ? params.data.sku.trim() : undefined;

  if (nextBarcode && nextBarcode !== existing.barcode) {
    const dupBarcode = await prisma.product.findUnique({
      where: { storeId_barcode: { storeId: params.storeId, barcode: nextBarcode } },
    });
    if (dupBarcode && dupBarcode.id !== existing.id) {
      throw conflict("Another product in this store already uses that barcode");
    }
  }
  if (nextSku && nextSku !== existing.sku) {
    const dupSku = await prisma.product.findUnique({
      where: { storeId_sku: { storeId: params.storeId, sku: nextSku } },
    });
    if (dupSku && dupSku.id !== existing.id) {
      throw conflict("Another product in this store already uses that SKU");
    }
  }

  const nextStock =
    params.data.totalStock !== undefined ? toDecimal(params.data.totalStock) : undefined;
  const stockDelta = nextStock ? nextStock.minus(existing.totalStock) : null;

  const updated = await prisma.$transaction(async (tx) => {
    const product = await tx.product.update({
      where: { id: existing.id },
      data: {
        ...(nextBarcode !== undefined ? { barcode: nextBarcode } : {}),
        ...(nextSku !== undefined ? { sku: nextSku } : {}),
        ...(params.data.name !== undefined ? { name: params.data.name.trim() } : {}),
        ...(params.data.category !== undefined ? { category: params.data.category.trim() } : {}),
        ...(params.data.costPrice !== undefined ? { costPrice: toDecimal(params.data.costPrice) } : {}),
        ...(params.data.sellingPrice !== undefined
          ? { sellingPrice: toDecimal(params.data.sellingPrice) }
          : {}),
        ...(params.data.wholesalePrice !== undefined
          ? { wholesalePrice: params.data.wholesalePrice != null && params.data.wholesalePrice !== "" ? toDecimal(params.data.wholesalePrice) : null }
          : {}),
        ...(params.data.mrp !== undefined
          ? { mrp: params.data.mrp != null ? toDecimal(params.data.mrp) : null }
          : {}),
        ...(params.data.baseUnit !== undefined ? { baseUnit: params.data.baseUnit.trim() } : {}),
        ...(params.data.packSize !== undefined ? { packSize: params.data.packSize } : {}),
        ...(params.data.variant !== undefined ? { variant: params.data.variant.trim() } : {}),
        ...(params.data.lowStockThreshold !== undefined
          ? { lowStockThreshold: toDecimal(params.data.lowStockThreshold) }
          : {}),
        ...(nextStock !== undefined ? { totalStock: nextStock } : {}),
        ...(params.data.isMenuItem !== undefined ? { isMenuItem: params.data.isMenuItem } : {}),
        ...(params.data.rackLocation !== undefined
          ? { rackLocation: params.data.rackLocation.trim() }
          : {}),
        ...(params.data.genericComposition !== undefined
          ? { genericComposition: params.data.genericComposition.trim() }
          : {}),
        ...(params.data.manufacturer !== undefined
          ? { manufacturer: params.data.manufacturer.trim() }
          : {}),
        ...(params.data.imageUrl !== undefined ? { imageUrl: params.data.imageUrl.trim() } : {}),
      },
      include: { batches: true },
    });

    if (stockDelta && !stockDelta.isZero() && params.userId) {
      await tx.stockMovement.create({
        data: {
          storeId: params.storeId,
          productId: existing.id,
          movementType: stockDelta.gt(0) ? "STOCK_IN" : "ADJUSTMENT",
          quantityDelta: stockDelta,
          reason: "Direct stock correction via product edit",
          actorId: params.userId,
        },
      });
    }

    if (nextBarcode && nextBarcode !== existing.barcode) {
      await tx.globalBarcodeCatalog.upsert({
        where: { barcode: nextBarcode },
        update: { verifiedCount: { increment: 1 } },
        create: {
          barcode: nextBarcode,
          name: product.name,
          brand: product.manufacturer,
          category: product.category,
          baseUnit: product.baseUnit,
          imageUrl: product.imageUrl,
          originCountry: decodeGs1OriginCountry(nextBarcode),
        },
      });
    }

    return product;
  });

  return serializeProduct(updated, params.role);
}
