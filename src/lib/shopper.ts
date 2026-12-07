import { createClient } from "@supabase/supabase-js";

let instance: ReturnType<typeof createClient> | undefined;
export function shopperAuth() {
  return instance ??= createClient(import.meta.env.VITE_CUSTOMER_AUTH_URL, import.meta.env.VITE_CUSTOMER_PUBLIC_KEY, {
    auth: { storageKey: "bab-customer-auth" },
  });
}

export async function shopperHeaders(): Promise<Record<string, string>> {
  const { data, error } = await shopperAuth().auth.getSession();
  if (error) throw error;
  return data.session ? { Authorization: "Bearer " + data.session.access_token } : {};
}
