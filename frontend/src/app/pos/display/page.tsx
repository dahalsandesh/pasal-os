"use client";

/**
 * Customer-facing live counter monitor synced via WebSocket + BroadcastChannel
 * updating live scanned items, totals, Dynamic Payment QR, and Thank-You slips with zero refresh.
 */
import { CheckCircle2, Radio, ShoppingBag } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { QrCodeGraphic } from "@/components/ui/CodeGraphics";
import { getActiveStore, getWsBaseUrl, loadStoredSession, refreshStoredAccessToken } from "@/lib/api-client";
import { buildDynamicPaymentQrPayload } from "@/lib/qr-barcode";
import type { LiveCartSnapshot, SseScanEvent, StoreSummary } from "@/lib/types";

function DisplayContent() {
  const params = useSearchParams();
  const sessionId = params.get("sessionId") || "";
  const [store, setStore] = useState<StoreSummary | null>(null);
  const [snapshot, setSnapshot] = useState<LiveCartSnapshot | null>(null);
  const [wsLive, setWsLive] = useState(false);

  useEffect(() => {
    const auth = loadStoredSession();
    const active = getActiveStore(auth);
    setStore(active);

    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel("pasalos_customer_display");
      ch.onmessage = (e) => {
        if (e.data) setSnapshot(e.data as LiveCartSnapshot);
      };
      if (!sessionId || !active) return () => ch.close();

      let disposed = false;
      let ws: WebSocket | null = null;
      let pingTimer: ReturnType<typeof setInterval> | null = null;

      void (async () => {
        const refreshed = (await refreshStoredAccessToken()) ?? loadStoredSession();
        if (!refreshed || disposed) return;
        const url = `${getWsBaseUrl()}/sessions/${sessionId}/ws/?token=${encodeURIComponent(
          refreshed.accessToken,
        )}&storeId=${encodeURIComponent(active.storeId)}`;
        ws = new WebSocket(url);
        ws.onopen = () => {
          setWsLive(true);
          pingTimer = setInterval(() => {
            if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "ping" }));
          }, 15_000);
        };
        ws.onmessage = (evt) => {
          try {
            const msg = JSON.parse(String(evt.data)) as SseScanEvent;
            if (msg.type === "connected" && msg.cartState) setSnapshot(msg.cartState);
            if (msg.type === "cart_sync" && msg.cart) setSnapshot(msg.cart);
          } catch {
            // Ignore keepalive frames
          }
        };
        ws.onclose = () => setWsLive(false);
      })();

      return () => {
        disposed = true;
        if (pingTimer) clearInterval(pingTimer);
        ws?.close();
        ch.close();
      };
    }
  }, [sessionId]);

  const items = snapshot?.items ?? [];
  const total = snapshot?.total ?? 0;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 p-6 text-slate-900">
      <header className="mb-6 flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-xs">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="PasalOS" className="h-10 w-10 rounded-xl object-contain" />
          <div>
            <h1 className="text-xl font-bold">{store?.storeName || "PasalOS Counter"}</h1>
            <p className="text-xs text-slate-500">Customer Live Counter Screen</p>
          </div>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${wsLive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
          <Radio className="h-3.5 w-3.5" />
          {wsLive ? "Live Synced" : "Counter Local Sync"}
        </span>
      </header>

      <div className="grid flex-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
            <ShoppingBag className="h-5 w-5 text-teal-700" />
            Your Items ({items.length})
          </h2>
          {items.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center text-center text-slate-400">
              {snapshot?.lastInvoiceNumber ? (
                <div className="space-y-2 text-emerald-700">
                  <CheckCircle2 className="mx-auto h-12 w-12" />
                  <div className="text-lg font-bold">Thank you! Bill #{snapshot.lastInvoiceNumber} Complete</div>
                  <p className="text-xs text-slate-500">Ready for next customer...</p>
                </div>
              ) : (
                <p className="text-sm">Waiting for cashier to scan items...</p>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {items.map((item) => (
                <div key={item.productId} className="flex items-center justify-between py-3 text-base">
                  <div>
                    <div className="font-semibold text-slate-900">{item.name}</div>
                    <div className="text-xs text-slate-500">
                      {item.quantity} {item.baseUnit} x NPR {item.sellingPrice.toFixed(2)}
                    </div>
                  </div>
                  <div className="font-mono font-bold text-slate-900">
                    NPR {(item.quantity * item.sellingPrice).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col items-center justify-center rounded-2xl border border-teal-200 bg-white p-8 text-center shadow-xs lg:col-span-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Payable</div>
          <div className="mt-2 font-mono text-4xl font-extrabold text-teal-800">
            NPR {total.toFixed(2)}
          </div>
          {total > 0 && store && (
            <div className="mt-6 flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <QrCodeGraphic
                value={buildDynamicPaymentQrPayload({
                  storeName: store.bankAccountName || store.storeName,
                  merchantCode: store.qrMerchantCode,
                  providerLabel: store.qrProviderLabel,
                  bankAccountNumber: store.bankAccountNumber,
                  autoFillRemarks: store.qrAutoFillRemarks ?? true,
                  amountNpr: total,
                  reference: `COUNTER-${sessionId.slice(-5)}`,
                })}
                size={190}
                label="Scan to Pay via Fonepay / NepalQR"
              />
              <p className="mt-3 text-xs font-semibold text-slate-700">
                Scan with {store.qrProviderLabel || "Fonepay / Banking App"}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PosDisplayPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Connecting counter display...</div>}>
      <DisplayContent />
    </Suspense>
  );
}
