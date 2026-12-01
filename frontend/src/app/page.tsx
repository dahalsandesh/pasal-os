"use client";

/**
 * Root index redirecting signed-in cashiers to /pos and anonymous visitors to /login.
 */
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { loadStoredSession } from "@/lib/api-client";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const session = loadStoredSession();
    router.replace(session ? "/pos" : "/login");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-[#9aa5b5]">
      Opening PasalOS...
    </div>
  );
}
