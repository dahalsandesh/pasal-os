/**
 * CSV bulk catalog parser supporting standard spreadsheets and LumaScan exports.
 */
import { toDecimal } from "../../lib/decimal.js";
import { prisma } from "../../lib/prisma.js";

export function parseCsvMatrix(raw: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!;
    if (inQuotes) {
      if (ch === '"' && raw[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && raw[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

export async function importProductsFromCsv(
  storeId: string,
  csvText: string,
  actorId?: string,
): Promise<number> {
  const cleanedCsv = csvText.replace(/^\uFEFF/, "");
  const rows = parseCsvMatrix(cleanedCsv);
  if (rows.length === 0) return 0;

  const normalize = (s: string) => s.toLowerCase().replace(/[\s_/-]+/g, "");
  const headers = rows[0]!.map(normalize);
  const hasHeader = headers.some((h) => ["barcode", "code", "sku", "name", "itemname"].includes(h));

  const idx = (names: string[], fallback: number): number => {
    if (!hasHeader) return fallback;
    return headers.findIndex((h) => names.includes(h));
  };

  const colBarcode = idx(["barcode", "code", "ean", "upc"], 0);
  const colSku = idx(["sku", "categoryorsku"], -1);
  const colName = idx(["name", "itemname", "product"], 1);
  const colCat = idx(["category"], 2);
  const colCost = idx(["costprice", "cost"], 3);
  const colSell = idx(["sellingprice", "price", "unitorprice"], 4);
  const colStock = idx(["stock", "totalstock", "quantity", "qty"], 5);
  const colUnit = idx(["unit", "baseunit"], 6);

  const dataRows = hasHeader ? rows.slice(1) : rows;
  let imported = 0;

  await prisma.$transaction(async (tx) => {
    for (let r = 0; r < dataRows.length; r++) {
      const cols = dataRows[r]!;
      const barcode = colBarcode >= 0 ? cols[colBarcode]?.trim() || null : null;
      const name = (colName >= 0 ? cols[colName]?.trim() : "") || "";
      if (!name) continue;

      const rawSku = colSku >= 0 ? cols[colSku]?.trim() : "";
      const sku = rawSku || (barcode ? `BC-${barcode.slice(-6)}` : `CSV-${Date.now().toString(36).slice(-4)}-${r}`);
      const category = colCat >= 0 ? cols[colCat]?.trim() ?? "" : "";
      const costPrice = toDecimal(Number.parseFloat(cols[colCost] ?? "0") || 0);
      const sellingPrice = toDecimal(Number.parseFloat(cols[colSell] ?? "0") || 0);
      const totalStock = toDecimal(Number.parseFloat(cols[colStock] ?? "0") || 0);
      const baseUnit = (colUnit >= 0 ? cols[colUnit]?.trim() : "") || "pcs";

      const upserted = await tx.product.upsert({
        where: { storeId_sku: { storeId, sku } },
        update: {
          name,
          category,
          costPrice,
          sellingPrice,
          baseUnit,
          ...(barcode ? { barcode } : {}),
        },
        create: {
          storeId,
          barcode,
          sku,
          name,
          category,
          costPrice,
          sellingPrice,
          totalStock,
          baseUnit,
        },
      });
      if (actorId && totalStock.gt(0)) {
        await tx.stockMovement.create({
          data: {
            storeId,
            productId: upserted.id,
            movementType: "STOCK_IN",
            quantityDelta: totalStock,
            reason: "CSV catalog import",
            actorId,
          },
        });
      }
      imported++;
    }
  });

  return imported;
}
