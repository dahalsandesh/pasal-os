/**
 * Lightweight offline GS1 country-prefix decoder for EAN-13 / UPC-A barcodes.
 * Provides zero-latency origin hints when shop internet is down.
 */
const PREFIX_MAP: Array<[number, number, string]> = [
  [0, 19, "USA / Canada"],
  [30, 39, "USA (Drugs/Health)"],
  [300, 379, "France"],
  [400, 440, "Germany"],
  [450, 459, "Japan"],
  [460, 469, "Russia"],
  [471, 471, "Taiwan"],
  [480, 480, "Philippines"],
  [490, 499, "Japan"],
  [500, 509, "United Kingdom"],
  [520, 521, "Greece"],
  [600, 601, "South Africa"],
  [628, 628, "Saudi Arabia"],
  [629, 629, "UAE"],
  [690, 699, "China"],
  [760, 769, "Switzerland"],
  [800, 839, "Italy"],
  [840, 849, "Spain"],
  [880, 880, "South Korea"],
  [885, 885, "Thailand"],
  [888, 888, "Singapore"],
  [890, 890, "India"],
  [893, 893, "Vietnam"],
  [896, 896, "Pakistan"],
  [899, 899, "Indonesia"],
  [930, 939, "Australia"],
  [955, 955, "Malaysia"],
  [978, 979, "Bookland (ISBN)"],
];

export function decodeGs1OriginCountry(barcode: string): string {
  const digits = barcode.replace(/\D/g, "");
  if (digits.length < 8) return "";

  const normalized = digits.length === 12 ? `0${digits}` : digits;
  if (normalized.length < 3) return "";

  const three = Number.parseInt(normalized.slice(0, 3), 10);
  const two = Number.parseInt(normalized.slice(0, 2), 10);

  for (const [start, end, country] of PREFIX_MAP) {
    if (start >= 100 && three >= start && three <= end) return country;
    if (start < 100 && two >= start && two <= end) return country;
  }
  return "";
}
