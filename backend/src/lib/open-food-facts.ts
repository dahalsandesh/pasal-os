/**
 * Non-blocking Open Food Facts lookup strictly capped by timeoutMs so flaky
 * counter internet never stalls barcode lookup or checkout.
 */
import { getEnv } from "../config/env.js";

export interface ExternalCatalogHit {
  barcode: string;
  name: string;
  brand: string;
  category: string;
  baseUnit: string;
  imageUrl: string;
}

export async function lookupOpenFoodFacts(barcode: string): Promise<ExternalCatalogHit | null> {
  if (!/^\d{8,14}$/.test(barcode)) {
    return null;
  }

  const timeoutMs = getEnv().OPEN_FOOD_FACTS_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json`, {
      signal: controller.signal,
      headers: { "User-Agent": "PasalOS/1.0 (+https://github.com/dahalsandesh/pasal-os)" },
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      status?: number;
      product?: {
        product_name?: string;
        brands?: string;
        categories?: string;
        image_front_small_url?: string;
        image_url?: string;
      };
    };
    if (data.status !== 1 || !data.product?.product_name) return null;

    return {
      barcode,
      name: data.product.product_name.trim(),
      brand: (data.product.brands ?? "").split(",")[0]?.trim() ?? "",
      category: (data.product.categories ?? "").split(",")[0]?.trim() ?? "",
      baseUnit: "pcs",
      imageUrl: (data.product.image_front_small_url ?? data.product.image_url ?? "").trim(),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
