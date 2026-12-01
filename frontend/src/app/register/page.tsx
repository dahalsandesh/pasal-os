"use client";

/**
 * Store onboarding wizard creating the owner user account and sector-tuned shop profile.
 */
import { ArrowRight, Loader2, Store } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch, saveStoredSession } from "@/lib/api-client";
import type { AuthSession, StoreSector } from "@/lib/types";

const SECTORS: Array<{ value: StoreSector; title: string; subtitle: string }> = [
  { value: "PHARMACY", title: "Pharmacy / Medical", subtitle: "FEFO batches & expiry alerts" },
  { value: "GROCERY", title: "Kirana / Mini-Mart", subtitle: "Fast barcode & loose item units" },
  { value: "LIQUOR", title: "Liquor & Beverages", subtitle: "Bottle / case units & age-control" },
  { value: "CAFE", title: "Cafe / Khaja House", subtitle: "Table tabs & kitchen quick-tap menu" },
  { value: "GENERAL", title: "General Store", subtitle: "Flexible retail inventory & khata" },
];

export default function RegisterPage() {
  const router = useRouter();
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
      router.replace("/pos");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-xl rounded-2xl border border-[#2b3444] bg-[#161b22] p-6 shadow-2xl">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <Store className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Launch Your Shop on PasalOS</h1>
            <p className="text-xs text-[#9aa5b5]">Choose your sector to tailor UI &amp; workflows</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
            {SECTORS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setSector(item.value)}
                className={`rounded-xl border p-3 text-left transition ${
                  sector === item.value
                    ? "border-emerald-500 bg-emerald-500/10"
                    : "border-[#2b3444] bg-[#1d232d] hover:border-slate-500"
                }`}
              >
                <div className="text-xs font-bold text-white">{item.title}</div>
                <div className="text-[11px] text-[#9aa5b5]">{item.subtitle}</div>
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="Store Name (e.g. Pokhara Kirana)"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
            />
            <input
              value={storeAddress}
              onChange={(e) => setStoreAddress(e.target.value)}
              placeholder="Address (City / Chowk)"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
            />
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Owner Full Name"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
            />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone (98XXXXXXXX)"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
            />
            <input
              required
              minLength={6}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 chars)"
              className="rounded-xl border border-[#2b3444] bg-[#1d232d] px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-black hover:bg-emerald-400 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            Create Workspace &amp; Open POS
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-[#9aa5b5]">
          Already registered?{" "}
          <Link href="/login" className="font-semibold text-emerald-400 hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
