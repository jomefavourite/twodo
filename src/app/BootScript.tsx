"use client";

import { BOOT_SCRIPT } from "@/lib/twodo/boot";

/**
 * The boot script (see boot.ts), run by the browser as it reads the page. On the client React only
 * matches it up, so it's marked inert there; otherwise React warns about rendering a script.
 */
export function BootScript() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }}
    />
  );
}
