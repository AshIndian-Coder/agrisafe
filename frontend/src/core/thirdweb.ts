/**
 * Thirdweb client configuration (OPTIONAL).
 *
 * The primary email OTP flow is handled by the AgriSafe backend itself:
 *   POST /auth/otp/send          -> sends a login OTP
 *   POST /auth/otp/verify        -> verifies a login OTP
 *   POST /auth/otp/send-signup   -> sends a signup OTP
 *   POST /auth/otp/verify-signup -> verifies a signup OTP
 *
 * So this module is NOT required for the app to run or to sign in.
 *
 * The client is created lazily on purpose: `createThirdwebClient` throws when
 * the client ID is missing, and creating it at import time would take down the
 * entire React tree before anything renders.
 *
 * SETUP (only if you want to use a Thirdweb InApp Wallet instead of backend OTP):
 * 1. Go to https://thirdweb.com/dashboard
 * 2. Create a project and get your API key (Client ID)
 * 3. Create an "InApp Wallet" under Smart Wallet
 * 4. Enable "Email" as an auth strategy
 * 5. Set VITE_THIRDWEB_CLIENT_ID in your .env file
 */
import { createThirdwebClient } from 'thirdweb';

// Get your Thirdweb Client ID from https://thirdweb.com/dashboard
export const THIRDWEB_CLIENT_ID = import.meta.env.VITE_THIRDWEB_CLIENT_ID || '';

export const isThirdwebConfigured =
  THIRDWEB_CLIENT_ID !== '' && THIRDWEB_CLIENT_ID !== 'your-thirdweb-client-id';

let client: ReturnType<typeof createThirdwebClient> | null = null;

/**
 * Returns the Thirdweb client, creating it on first use.
 * Throws a readable error if no client ID is configured.
 */
export function getThirdwebClient(): ReturnType<typeof createThirdwebClient> {
  if (!isThirdwebConfigured) {
    throw new Error(
      'Thirdweb client ID is not configured. Add VITE_THIRDWEB_CLIENT_ID to your .env file.',
    );
  }
  if (!client) {
    client = createThirdwebClient({ clientId: THIRDWEB_CLIENT_ID });
  }
  return client;
}
