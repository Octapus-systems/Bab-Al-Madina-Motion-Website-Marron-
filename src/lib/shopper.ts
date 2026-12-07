import { createClient } from "@supabase/supabase-js";

const authUrl = import.meta.env.VITE_CUSTOMER_AUTH_URL;
const publicKey = import.meta.env.VITE_CUSTOMER_PUBLIC_KEY;
export const shopperAuthConfigured = Boolean(authUrl && publicKey);

let instance: ReturnType<typeof createClient> | undefined;
export function shopperAuth() {
  return instance ??= createClient(authUrl, publicKey, {
    auth: { storageKey: "bab-customer-auth" },
  });
}

export async function shopperHeaders(): Promise<Record<string, string>> {
  if (!shopperAuthConfigured) return {};
  const { data, error } = await shopperAuth().auth.getSession();
  if (error) throw error;
  return data.session ? { Authorization: "Bearer " + data.session.access_token } : {};
}
