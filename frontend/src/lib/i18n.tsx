"use client";

/**
 * Zero-cost, deterministic English / Nepali dictionary context locked in source
 * control so financial and inventory terms never drift under machine translation.
 */
import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type AppLocale = "en" | "ne";

export const DICTIONARY = {
  en: {
    nav_pos: "POS Billing",
    nav_inv: "Inventory",
    nav_khata: "Party Ledger",
    nav_fin: "Finance & Shift",
    nav_admin: "Superadmin",
    sign_out: "Sign Out",
    grand_total: "Grand Total",
    discount: "Discount (NPR)",
    customer: "Customer (Optional)",
    cash: "CASH",
    udharo: "Credit (A/R)",
    complete_sale: "Complete Sale & Print Receipt",
    add_product: "Add Product",
    stock_in: "Stock-In",
    stock_ledger: "Stock Ledger",
    cust_udharo: "Customers (Receivable)",
    sup_sahuji: "Suppliers (Payable)",
    today_sales: "Today's Sales",
    net_profit: "Net Profit Today",
    record_kharcha: "Record Operating Expense",
    cash_register: "Cash Register & Shift Close",
    estimate_slip: "Estimate Slip",
    tax_invoice: "Tax Invoice",
  },
  ne: {
    nav_pos: "बिक्री (POS)",
    nav_inv: "स्टक / सामान",
    nav_khata: "लेजर खाता",
    nav_fin: "दैनिक हिसाब",
    nav_admin: "सुपरएडमिन",
    sign_out: "बाहिरिनुहोस्",
    grand_total: "कुल जम्मा",
    discount: "छुट (रु.)",
    customer: "ग्राहक (ऐच्छिक)",
    cash: "नगद",
    udharo: "उधारो",
    complete_sale: "बिक्री पूरा र बिल प्रिन्ट",
    add_product: "सामान थप्नुहोस्",
    stock_in: "स्टक-इन",
    stock_ledger: "स्टक लग",
    cust_udharo: "ग्राहक बाँकी (लिनुपर्ने)",
    sup_sahuji: "आपूर्तिकर्ता (तिर्नुपर्ने)",
    today_sales: "आजको बिक्री",
    net_profit: "आजको खुद नाफा",
    record_kharcha: "दैनिक खर्च लेख्नुहोस्",
    cash_register: "नगद गल्ला / शिफ्ट बन्द",
    estimate_slip: "अनुमानित बिल",
    tax_invoice: "कर बीजक (VAT)",
  },
} as const;

export type I18nKey = keyof typeof DICTIONARY.en;

interface LocaleContextValue {
  locale: AppLocale;
  setLocale: (next: AppLocale) => void;
  t: (key: I18nKey) => string;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);
const STORAGE_KEY = "pasalos_locale";

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>("en");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "en" || saved === "ne") setLocaleState(saved);
    } catch {
      // Ignore storage failures
    }
  }, []);

  const setLocale = useCallback((next: AppLocale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
  }, []);

  const t = useCallback((key: I18nKey) => DICTIONARY[locale][key], [locale]);

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    return {
      locale: "en",
      setLocale: () => undefined,
      t: (key) => DICTIONARY.en[key],
    };
  }
  return ctx;
}
