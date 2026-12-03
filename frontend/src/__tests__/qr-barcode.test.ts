import { describe, expect, it } from "vitest";
import { DICTIONARY } from "../lib/i18n";
import { buildDynamicPaymentQrPayload, encodeCode128B } from "../lib/qr-barcode";

describe("Dynamic Payment QR & Code-128 Barcode Generators", () => {
  it("formats a valid EMVCo/NepalQR payload containing NPR 524, dynamic amount, and 4-char CRC", () => {
    const payload = buildDynamicPaymentQrPayload({
      storeName: "Himalayan Care Pharmacy",
      merchantCode: "NPQR:PASALOS-PHARMA-KTM",
      providerLabel: "Fonepay",
      amountNpr: 245.5,
      reference: "BILL-1042",
    });

    expect(payload).toContain("5303524");
    expect(payload).toContain("5406245.50");
    expect(payload).toContain("NPQR:PASALOS-PHARMA-KTM");
    expect(payload).toMatch(/6304[0-9A-F]{4}$/);
  });

  it("encodes Code-128B bar patterns with Start, Checksum, and Stop widths cleanly", () => {
    const bars = encodeCode128B("8901491101837");
    expect(bars.length).toBeGreaterThan(80);
    expect(bars.every((w) => w >= 1 && w <= 4)).toBe(true);
  });

  it("maintains matching English and Nepali dictionary keys for zero-drift UI localization", () => {
    const enKeys = Object.keys(DICTIONARY.en).sort();
    const neKeys = Object.keys(DICTIONARY.ne).sort();
    expect(neKeys).toEqual(enKeys);
    expect(DICTIONARY.en.nav_khata).toBe("Party Ledger");
    expect(DICTIONARY.en.cust_udharo).toBe("Customers (Receivable)");
    expect(DICTIONARY.en.sup_sahuji).toBe("Suppliers (Payable)");
    expect(DICTIONARY.ne.udharo).toBe("उधारो");
  });

  it("re-encodes scanned static EMVCo Fonepay QR templates dynamically while honoring blank remarks toggle", () => {
    const staticSample =
      "00020101021126300014com.fonepay.np0108123456785204599953035245802NP5912NEW ROAD TEA6009KATHMANDU6304ABCD";
    const dynamicWithBlankRemarks = buildDynamicPaymentQrPayload({
      storeName: "New Road Tea",
      merchantCode: staticSample,
      autoFillRemarks: false,
      amountNpr: 1500,
      reference: "BILL-55",
    });

    expect(dynamicWithBlankRemarks).toContain("010212");
    expect(dynamicWithBlankRemarks).toContain("26300014com.fonepay.np010812345678");
    expect(dynamicWithBlankRemarks).toContain("54071500.00");
    expect(dynamicWithBlankRemarks).not.toContain("BILL-55");
    expect(dynamicWithBlankRemarks).toMatch(/6304[0-9A-F]{4}$/);
  });
});
