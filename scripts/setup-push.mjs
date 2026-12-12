// Sets up push notifications on a Convex deployment: makes a VAPID key pair and stores it there as
// VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (see convex/push.ts). Keys already there are kept, since
// new ones would cut off every device that turned notifications on. The private key is never printed.
//
//   node scripts/setup-push.mjs          the dev deployment
//   node scripts/setup-push.mjs --prod   production
import { execFileSync } from "node:child_process";
import webpush from "web-push";

const extra = process.argv.slice(2);
const convex = (...args) => execFileSync("npx", ["convex", "env", ...args, ...extra], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

let have = "";
try {
  have = convex("get", "VAPID_PUBLIC_KEY");
} catch {
  // Not set yet.
}
if (have && !have.includes("not found")) {
  console.log("Push is already set up on this deployment; keeping its keys.");
  process.exit(0);
}

const { publicKey, privateKey } = webpush.generateVAPIDKeys();
convex("set", "VAPID_PRIVATE_KEY", privateKey);
convex("set", "VAPID_PUBLIC_KEY", publicKey);
console.log("Push is set up: VAPID keys stored on the deployment.");
