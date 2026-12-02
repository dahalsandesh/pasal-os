"use client";

/**
 * Clean SaaS shop onboarding wizard configuring shopkeeper credentials and tailoring
 * active UI modules automatically by selected StoreSector.
 */
import { ArrowRight, Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch, saveStoredSession } from "@/lib/api-client";
import type { AuthSession, StoreSector } from "@/lib/types";

const SECTORS: Array<{ value: StoreSector; title: string; subtitle: string }> = [
  { value: "PHARMACY", title: "Pharmacy & Medical", subtitle: "FEFO batch deduction & expiry alerts" },
  { value: "GROCERY", title: "Kirana & Mini-Mart", subtitle: "Fast barcode scans & unit pricing" },
  { value: "CLOTHING", title: "Clothing & Wholesale", subtitle: "Size/color lots, pack sets & wholesale tiers" },
  { value: "STATIONERY", title: "Stationery & Books", subtitle: "Box/dozen retail & school supply wholesale" },
  { value: "LIQUOR", title: "Beverages & Liquor", subtitle: "Bottle/case stock & supplier khata" },
  { value: "CAFE", title: "Cafe & Restaurant", subtitle: "Open table tabs & kitchen quick-grid" },
  { value: "GENERAL", title: "General Retail", subtitle: "Flexible retail inventory & ledger" },
];

export default function RegisterPage() {
  const router = useRouter();
  const { notify } = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [storeName, setStoreName] = useState("");
  const [storeAddress, setStoreAddress] = useState("");
  const [sector, setSector] = useState<StoreSector>("GROCERY");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await apiFetch<AuthSession>(
        "/auth/register/",
        {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            password,
            phone: phone.trim() || undefined,
            storeName: storeName.trim(),
            storeAddress: storeAddress.trim() || undefined,
            sector,
          }),
        },
        false,
      );
      saveStoredSession(session);
      notify("success", "Workspace created", `${storeName.trim()} is ready for billing.`);
      router.replace("/pos");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Registration failed";
      setError(msg);
      notify("error", "Registration failed", msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3.5">
          <img src="/logo.png" alt="PasalOS" className="h-11 w-11 rounded-xl object-contain" />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Create Shop Workspace</h1>
            <p className="text-xs text-slate-500">Select your business type to tailor POS &amp; stock screens</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700">Business Sector</label>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {SECTORS.map((item) => {
                const active = sector === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setSector(item.value)}
                    className={`relative rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-teal-600 bg-teal-50/60 ring-1 ring-teal-600"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                      {item.title}
                      {active && <Check className="h-3.5 w-3.5 text-teal-700" />}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">{item.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Shop Name</label>
              <input
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="e.g. Pokhara Kirana & Mart"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">City / Address</label>
              <input
                value={storeAddress}
                onChange={(e) => setStoreAddress(e.target.value)}
                placeholder="e.g. Lakeside, Pokhara"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Owner Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Mobile Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98XXXXXXXX"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@shop.np"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Password</label>
              <input
                required
                minLength={6}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            Create Workspace &amp; Launch POS
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          Already have a workspace?{" "}
          <Link href="/login" className="font-semibold text-teal-700 hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
