"use client";

/**
 * Root index redirecting signed-in operators to POS or Admin Console, and visitors to /login.
 */
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { getActiveStore, loadStoredSession } from "@/lib/api-client";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const session = loadStoredSession();
    if (!session) {
      router.replace("/login");
      return;
    }
    const activeStore = getActiveStore(session);
    router.replace(activeStore ? "/pos" : session.user.isSuperadmin ? "/admin" : "/login");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
      Opening PasalOS...
    </div>
  );
}
