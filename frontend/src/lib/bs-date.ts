/**
 * Offline Gregorian (AD) -> Nepali Bikram Sambat (BS) date formatter (2080-2090 BS)
 * using official variable month lengths (29-32 days) without heavy external packages.
 */
const BS_MONTH_NAMES = [
  "Baishakh",
  "Jestha",
  "Ashadh",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
] as const;

const BS_CALENDAR_DAYS: Record<number, readonly number[]> = {
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2082: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2083: [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30],
  2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2085: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2086: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2087: [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30],
  2088: [30, 31, 32, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2089: [30, 32, 31, 32, 31, 30, 30, 30, 29, 30, 30, 30],
  2090: [31, 31, 32, 31, 31, 31, 30, 30, 29, 30, 30, 30],
};

// Anchor: 2080-01-01 BS == 2023-04-14 AD (UTC midnight day-index arithmetic avoids DST shifts)
const ANCHOR_UTC_MS = Date.UTC(2023, 3, 14);
const MS_PER_DAY = 86_400_000;

export interface DualDateParts {
  bsYear: number;
  bsMonth: number;
  bsDay: number;
  bsMonthName: string;
  bsFormatted: string;
  adFormatted: string;
}

export function adToBsParts(inputDate: Date | string): DualDateParts {
  const date = typeof inputDate === "string" ? new Date(inputDate) : inputDate;
  // Convert to Nepal Time (+05:45) calendar date before UTC-day diff
  const nptMs = date.getTime() + (5 * 60 + 45) * 60_000;
  const nptDate = new Date(nptMs);
  const utcDayMs = Date.UTC(
    nptDate.getUTCFullYear(),
    nptDate.getUTCMonth(),
    nptDate.getUTCDate(),
  );

  const adFormatted = new Date(utcDayMs).toISOString().slice(0, 10);
  let remainingDays = Math.floor((utcDayMs - ANCHOR_UTC_MS) / MS_PER_DAY);

  if (remainingDays < 0) {
    return {
      bsYear: 0,
      bsMonth: 0,
      bsDay: 0,
      bsMonthName: "",
      bsFormatted: adFormatted,
      adFormatted,
    };
  }

  for (let year = 2080; year <= 2090; year++) {
    const months = BS_CALENDAR_DAYS[year]!;
    for (let m = 0; m < 12; m++) {
      const daysInMonth = months[m]!;
      if (remainingDays < daysInMonth) {
        const bsMonth = m + 1;
        const bsDay = remainingDays + 1;
        const bsMonthName = BS_MONTH_NAMES[m]!;
        const pad = (v: number) => String(v).padStart(2, "0");
        return {
          bsYear: year,
          bsMonth,
          bsDay,
          bsMonthName,
          bsFormatted: `${year}-${pad(bsMonth)}-${pad(bsDay)} BS (${bsMonthName} ${bsDay})`,
          adFormatted,
        };
      }
      remainingDays -= daysInMonth;
    }
  }

  return {
    bsYear: 0,
    bsMonth: 0,
    bsDay: 0,
    bsMonthName: "",
    bsFormatted: adFormatted,
    adFormatted,
  };
}
