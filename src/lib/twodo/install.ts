"use client";

import { useSyncExternalStore } from "react";

/** Chrome's and Edge's offer to install the app; it can be shown once. */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

declare global {
  interface Window {
    /** Kept by the boot script (boot.ts), which hears the offer before the page has started. */
    __installPrompt?: InstallPrompt | null;
  }
}

/**
 * How TwoDo can be installed in this browser: the browser's own one-tap install ("prompt"), steps
 * for an iPhone or iPad ("ios") or Safari on a Mac ("mac"), or not at all (already installed,
 * opened as the app, or a browser that can't install it).
 */
export type InstallWay = "prompt" | "ios" | "mac" | null;

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function wayNow(): InstallWay {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (window.matchMedia("(display-mode: standalone)").matches || nav.standalone) return null;
  if (window.__installPrompt) return "prompt";
  const ua = nav.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && nav.maxTouchPoints > 1)) return "ios";
  if (ua.includes("Macintosh") && /Safari\//.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua)) return "mac";
  return null;
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onOffer = (e: Event) => {
    e.preventDefault();
    window.__installPrompt = e as InstallPrompt;
    notify();
  };
  const onInstalled = () => {
    window.__installPrompt = null;
    notify();
  };
  window.addEventListener("beforeinstallprompt", onOffer);
  window.addEventListener("appinstalled", onInstalled);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("beforeinstallprompt", onOffer);
    window.removeEventListener("appinstalled", onInstalled);
  };
}

/** How this browser can install TwoDo, and a function that starts the one-tap install where there is one. */
export function useInstall() {
  const way = useSyncExternalStore(subscribe, wayNow, () => null);
  const install = async () => {
    const offer = window.__installPrompt;
    if (!offer) return false;
    await offer.prompt();
    const { outcome } = await offer.userChoice;
    // The offer can only be shown once; the browser makes a new one later if it's still installable.
    window.__installPrompt = null;
    notify();
    return outcome === "accepted";
  };
  return { way, install };
}
