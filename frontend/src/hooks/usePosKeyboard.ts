"use client";

/**
 * Global keyboard handler for /pos supporting physical USB/Bluetooth HID barcode
 * bursts plus counter hotkeys (F8 scan box, / search box, F2 checkout, Esc close).
 */
import { useEffect, type RefObject } from "react";

export function usePosKeyboard(params: {
  barcodeRef?: RefObject<HTMLInputElement | null>;
  searchRef?: RefObject<HTMLInputElement | null>;
  modalOpen: boolean;
  onBarcodeScan: (code: string) => void;
  onEscape?: () => void;
}) {
  const { barcodeRef, searchRef, modalOpen, onBarcodeScan, onEscape } = params;

  useEffect(() => {
    let buffer = "";
    let lastTick = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && onEscape) {
        onEscape();
        return;
      }
      if (e.key === "F8" && barcodeRef?.current) {
        e.preventDefault();
        barcodeRef.current.focus();
        return;
      }
      if (e.key === "F2" && !modalOpen) {
        const btn = document.getElementById("pos-primary-checkout-btn");
        if (btn) {
          e.preventDefault();
          btn.click();
        }
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || modalOpen) {
        return;
      }
      if (e.key === "/" && searchRef?.current) {
        e.preventDefault();
        searchRef.current.focus();
        return;
      }
      const now = Date.now();
      if (now - lastTick > 90) buffer = "";
      lastTick = now;

      if (e.key === "Enter" && buffer.length >= 4) {
        e.preventDefault();
        const code = buffer;
        buffer = "";
        onBarcodeScan(code);
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        buffer += e.key;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [barcodeRef, searchRef, modalOpen, onBarcodeScan, onEscape]);
}
