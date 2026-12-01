import { describe, expect, it } from "vitest";
import { adToBsParts } from "../lib/bs-date";
import { calculateCartTotals } from "../lib/print-slip";

describe("Nepali BS Date Conversion & Print Slip Totals", () => {
  it("converts known Nepal New Year & current AD dates cleanly to Bikram Sambat", () => {
    const ny2081 = adToBsParts("2024-04-13T12:00:00Z");
    expect(ny2081.bsYear).toBe(2081);
    expect(ny2081.bsMonth).toBe(1);
    expect(ny2081.bsDay).toBe(1);
    expect(ny2081.bsFormatted).toContain("2081-01-01 BS");

    const ny2082 = adToBsParts("2025-04-14T06:00:00Z");
    expect(ny2082.bsYear).toBe(2082);
    expect(ny2082.bsMonth).toBe(1);
    expect(ny2082.bsDay).toBe(1);

    const ny2083 = adToBsParts("2026-04-14T06:00:00Z");
    expect(ny2083.bsYear).toBe(2083);
    expect(ny2083.bsMonth).toBe(1);
    expect(ny2083.bsDay).toBe(1);
  });

  it("computes invoice subtotal, clamped discount, and net NPR totals in exact paisa", () => {
    const totals = calculateCartTotals(
      [
        { productId: "1", name: "Cetamol", sellingPrice: 25.5, quantity: 3, baseUnit: "strip" },
        { productId: "2", name: "ORS", sellingPrice: 15, quantity: 2, baseUnit: "pcs" },
      ],
      6.5,
    );
    expect(totals.subtotalDisplay).toBe("106.50");
    expect(totals.discountDisplay).toBe("6.50");
    expect(totals.totalDisplay).toBe("100.00");
  });
});
