import { setupConvexAuth } from "@convex-dev/auth/server";
import { setupGoogle } from "@convex-dev/auth/methods/google/server";
import { components, internal } from "./_generated/api";

// Convex Auth 2.0 mints access tokens for 60s by default, so nearly every visit started with an
// expired token: the server turned it down, the client dropped the connection, refreshed and
// signed in again before the board could load. An hour (the most allowed) means a visit within the
// hour reuses the saved token. A revoked session still signs out at once (SessionWatcher).
const auth = setupConvexAuth({ component: components.auth, accessTokenTtlSeconds: 60 * 60 });
export const { signOut, refreshSession, isAuthenticated } = auth;

/** Where the app may send people back to after Google. Comma-separated, set per deployment. */
const origins = (process.env.SITE_ORIGINS ?? "http://localhost:3000")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

export const { startSignInWithGoogle, completeSignInWithGoogle } = setupGoogle(auth, {
  component: components.authGoogle,
  allowedRedirectOrigins: origins,
}).attachUserCallbacks({
  createUser: internal.users.createUserGoogle,
  onSignIn: internal.users.syncGoogleProfile,
});
