"use client";

/**
 * User login page with direct email/password authentication and quick-fill demo store triggers.
 */
import { Loader2, LogIn, Store } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch, saveStoredSession } from "@/lib/api-client";
import type { AuthSession } from "@/lib/types";

const DEMO_ACCOUNTS = [
  { label: "Pharmacy (FEFO)", email: "pharmacy@pasalos.np" },
  { label: "Kirana / Grocery", email: "kirana@pasalos.np" },
  { label: "Cafe Tabs", email: "cafe@pasalos.np" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await apiFetch<AuthSession>(
        "/auth/login/",
        {
          method: "POST",
          body: JSON.stringify({ email: email.trim(), password }),
        },
        false,
      );
      saveStoredSession(session);
      router.replace("/pos");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-[#2b3444] bg-[#161b22] p-6 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <Store className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">PasalOS Login</h1>
            <p className="text-xs text-[#9aa5b5]">Inventory, Billing &amp; Khata Control Plane</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#9aa5b5]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@store.np"
              className="w-full rounded-xl border border-[#2b3444] bg-[#1d232d] px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#9aa5b5]">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-xl border border-[#2b3444] bg-[#1d232d] px-3.5 py-2.5 text-sm text-white outline-none focus:border-emerald-500"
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
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-black transition hover:bg-emerald-400 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
            Sign In to POS
          </button>
        </form>

        <div className="mt-5 border-t border-[#2b3444] pt-4">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[#9aa5b5]">
            Quick-Fill Demo Stores (Password: Demo@1234)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {DEMO_ACCOUNTS.map((demo) => (
              <button
                key={demo.email}
                type="button"
                onClick={() => {
                  setEmail(demo.email);
                  setPassword("Demo@1234");
                }}
                className="rounded-lg border border-[#2b3444] bg-[#1d232d] px-2 py-1.5 text-[11px] font-medium text-[#eef2f7] hover:border-emerald-500"
              >
                {demo.label}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-[#9aa5b5]">
          New shop?{" "}
          <Link href="/register" className="font-semibold text-emerald-400 hover:underline">
            Create Store Workspace
          </Link>
        </p>
      </div>
    </div>
  );
}
