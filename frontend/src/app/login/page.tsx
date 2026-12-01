"use client";

/**
 * Clean SaaS login view featuring PasalOS brand mark, email/password authentication,
 * Toast feedback, and quick-fill buttons for seeded Nepal multi-sector demo accounts.
 */
import { ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/ui/ToastProvider";
import { apiFetch, saveStoredSession } from "@/lib/api-client";
import type { AuthSession } from "@/lib/types";

const DEMO_ACCOUNTS = [
  { label: "Pharmacy", email: "pharmacy@pasalos.np" },
  { label: "Kirana Mart", email: "kirana@pasalos.np" },
  { label: "Cafe Tabs", email: "cafe@pasalos.np" },
  { label: "Superadmin", email: "superadmin@pasalos.np" },
];

export default function LoginPage() {
  const router = useRouter();
  const { notify } = useToast();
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
      notify("success", `Welcome back, ${session.user.name}`);
      router.replace(session.stores.length === 0 && session.user.isSuperadmin ? "/admin" : "/pos");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid email or password";
      setError(msg);
      notify("error", "Sign-in failed", msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
        <div className="mb-7 flex items-center gap-3.5">
          <img src="/logo.png" alt="PasalOS Logo" className="h-12 w-12 rounded-xl object-contain" />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Sign in to PasalOS</h1>
            <p className="text-xs text-slate-500">Inventory, Quick-Billing &amp; Khata Control</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@store.np"
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="login-pass" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Password
            </label>
            <input
              id="login-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            Continue to Workspace
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5">
          <p className="mb-2.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Quick Demo Presets (Password: Demo@1234)
          </p>
          <div className="grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((demo) => (
              <button
                key={demo.email}
                type="button"
                onClick={() => {
                  setEmail(demo.email);
                  setPassword("Demo@1234");
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-teal-500 hover:bg-teal-50/50 hover:text-teal-900"
              >
                {demo.label}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Setting up a new shop?{" "}
          <Link href="/register" className="font-semibold text-teal-700 hover:text-teal-800 hover:underline">
            Create Store Workspace
          </Link>
        </p>
      </div>
    </div>
  );
}
