/**
 * Pure client-side generators for dynamic NepalQR / EMVCo payment payloads
 * (with CRC16-CCITT) and Code-128B barcode module patterns for shelf/item labels.
 */

function tlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${tag}${len}${value}`;
}

function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i += 1) {
    crc ^= (input.charCodeAt(i) & 0xff) << 8;
    for (let j = 0; j < 8; j += 1) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function buildDynamicPaymentQrPayload(params: {
  storeName: string;
  merchantCode?: string;
  providerLabel?: string;
  amountNpr: number;
  reference: string;
}): string {
  const cleanMerchant = (params.merchantCode || "PASALOS-DEMO").trim().slice(0, 40);
  const cleanName = params.storeName.trim().slice(0, 25) || "PasalOS Store";
  const amount = Math.max(0.01, params.amountNpr).toFixed(2);
  const ref = params.reference.replace(/[^A-Za-z0-9\-_]/g, "").slice(0, 24) || "POS";
  const providerTag = tlv("00", (params.providerLabel || "NPQR").slice(0, 20)) + tlv("01", cleanMerchant);

  const body =
    tlv("00", "01") +
    tlv("01", "12") +
    tlv("26", providerTag) +
    tlv("52", "5999") +
    tlv("53", "524") +
    tlv("54", amount) +
    tlv("58", "NP") +
    tlv("59", cleanName) +
    tlv("60", "KATHMANDU") +
    tlv("62", tlv("05", ref)) +
    "6304";

  return `${body}${crc16Ccitt(body)}`;
}

// ISO/IEC 15417 Code-128 patterns (3 bars + 3 spaces per symbol, Stop symbol 106 adds final bar 2)
const CODE128_PATTERNS: readonly string[] = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];

export function encodeCode128B(rawText: string): number[] {
  const safe = (rawText.trim() || "PASALOS").replace(/[^\x20-\x7e]/g, "-").slice(0, 32);
  const startCode = 104; // Start Code B
  const symbols: number[] = [startCode];
  let checksum = startCode;

  for (let i = 0; i < safe.length; i += 1) {
    const code = safe.charCodeAt(i) - 32;
    symbols.push(code);
    checksum += code * (i + 1);
  }

  symbols.push(checksum % 103);
  symbols.push(106); // Stop pattern

  const widths: number[] = [];
  for (const sym of symbols) {
    const pattern = CODE128_PATTERNS[sym] ?? CODE128_PATTERNS[0];
    for (const ch of pattern) {
      widths.push(Number(ch));
    }
  }
  return widths;
}
