"use client";

/** Whether this browser can get push notifications at all, and if not, why. */
export type PushSupport = "yes" | "ios-install" | "no";

export function pushSupport(): PushSupport {
  const nav = navigator as Navigator & { standalone?: boolean };
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) return "yes";
  // iPhone and iPad only get pushes in TwoDo once it is added to the Home Screen.
  const ios = /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.userAgent.includes("Macintosh") && nav.maxTouchPoints > 1);
  const installed = window.matchMedia("(display-mode: standalone)").matches || nav.standalone;
  return ios && !installed ? "ios-install" : "no";
}

/** The VAPID public key as the bytes `pushManager.subscribe` wants. */
function keyBytes(base64url: string) {
  const b64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** This device's current push subscription, if it has one. */
export async function currentSubscription() {
  if (pushSupport() !== "yes") return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/**
 * Asks for permission and subscribes this device. Returns what the server stores, or the reason it
 * couldn't: "denied" when notifications are blocked for TwoDo.
 */
export async function subscribeDevice(publicKey: string) {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "denied" as const;
  const reg = (await navigator.serviceWorker.getRegistration("/")) ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }));
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) throw new Error("subscription has no keys");
  return { endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth };
}
