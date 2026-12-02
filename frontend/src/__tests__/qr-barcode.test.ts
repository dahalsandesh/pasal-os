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
    expect(DICTIONARY.ne.udharo).toBe("उधारो");
  });
});
