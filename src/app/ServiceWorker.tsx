"use client";

import { useEffect } from "react";

/** Registers TwoDo's service worker (public/sw.js), which shows a friendly page when offline. */
export function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}
