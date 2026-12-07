import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    "Supabase is not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY. Orders and admin will not work.",
  );
}

// Placeholders stop a missing config from crashing every page that imports this
// module. Requests made with them fail and return an error to the caller.
export const supabase = createClient(
  supabaseUrl || "http://supabase-not-configured.invalid",
  supabaseAnonKey || "not-configured",
);

export type Product = {
  id: string;
  sku: string;
  name: string;
  name_ar: string | null;
  description: string | null;
  image_url: string | null;
  pieces_per_carton: number;
  unit_price_b2c: number;
  carton_price_b2c: number | null;
  is_active: boolean;
  sort_order: number | null;
};

export const ORDER_STATUSES = ["new", "confirmed", "packed", "out_for_delivery", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  new: "New",
  confirmed: "Confirmed",
  packed: "Packed",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export type PaymentMethod = "cash_on_delivery" | "card_on_delivery";

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cash_on_delivery: "Cash on delivery",
  card_on_delivery: "Card on delivery",
};

export const EMIRATES = [
  "Dubai",
  "Abu Dhabi",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
  "Ras Al Khaimah",
  "Fujairah",
] as const;

export type OrderItem = {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
};

export type Order = {
  id: string;
  order_number: number;
  customer_id: string | null;
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
  emirate: string | null;
  address: string;
  delivery_notes: string | null;
  delivery_date: string;
  payment_method: PaymentMethod;
  status: OrderStatus;
  subtotal: number;
  delivery_fee: number;
  total: number;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  order_items?: OrderItem[];
};

export type Customer = {
  id: string;
  phone: string;
  first_name: string;
  last_name: string;
  email: string | null;
  emirate: string | null;
  address: string | null;
  created_at: string;
  last_order_at: string | null;
};

/** Postgres numeric can arrive as a string; always do money maths on numbers. */
export const money = (v: number | string | null | undefined) => Number(v ?? 0);
export const formatAED = (v: number | string | null | undefined) =>
  `${money(v).toLocaleString("en-AE", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} AED`;
export const formatOrderNo = (n: number) => `BAB-${n}`;
