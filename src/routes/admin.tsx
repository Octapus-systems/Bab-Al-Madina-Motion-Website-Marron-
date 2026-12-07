import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { BarChart3, Loader2, LogOut, Package, RefreshCw, ShoppingBag, Users } from "lucide-react";
import { supabase, type Customer, type Order, type Product } from "../lib/supabase";
import { OverviewTab } from "../components/admin/OverviewTab";
import { OrdersTab, type Filter } from "../components/admin/OrdersTab";
import { ProductsTab } from "../components/admin/ProductsTab";
import { CustomersTab } from "../components/admin/CustomersTab";
import { inputCls } from "../components/admin/ui";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "Admin — Bab Al Baraka" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: AdminPage,
});

type Tab = "overview" | "orders" | "products" | "customers";

const TABS: { key: Tab; label: string; icon: typeof BarChart3 }[] = [
  { key: "overview", label: "Overview", icon: BarChart3 },
  { key: "orders", label: "Orders", icon: ShoppingBag },
  { key: "products", label: "Products", icon: Package },
  { key: "customers", label: "Customers", icon: Users },
];

function AdminPage() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  // Signing in isn't enough: the account must also be listed in the admins table.
  useEffect(() => {
    if (!session) {
      setIsAdmin(undefined);
      return;
    }
    supabase
      .from("admins")
      .select("user_id")
      .eq("user_id", session.user.id)
      .maybeSingle()
      .then(({ data }) => setIsAdmin(!!data));
  }, [session]);

  if (session === undefined || (session && isAdmin === undefined)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#faf6f0]">
        <Loader2 className="w-6 h-6 animate-spin text-[#8b1a1a]" />
      </div>
    );
  }
  if (!session) return <LoginForm />;
  if (!isAdmin) return <NotAuthorized email={session.user.email ?? ""} />;
  return <AdminConsole email={session.user.email ?? ""} />;
}

function AdminConsole({ email }: { email: string }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [openOrder, setOpenOrder] = useState<Order | null>(null);
  const [orderQuery, setOrderQuery] = useState("");
  const [orderFilter, setOrderFilter] = useState<Filter>("open");

  const load = useCallback(async () => {
    setLoadError("");
    const [o, p, c] = await Promise.all([
      supabase.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }).limit(1000),
      supabase.from("products").select("*").order("sort_order", { ascending: true }),
      supabase.from("customers").select("*").order("last_order_at", { ascending: false, nullsFirst: false }).limit(2000),
    ]);
    const err = o.error ?? p.error ?? c.error;
    if (err) setLoadError(err.message);
    const freshOrders = (o.data as Order[]) ?? [];
    setOrders(freshOrders);
    setProducts((p.data as Product[]) ?? []);
    setCustomers((c.data as Customer[]) ?? []);
    setOpenOrder((cur) => (cur ? freshOrders.find((x) => x.id === cur.id) ?? null : null));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    // New orders show up live while the console is open.
    const channel = supabase
      .channel("admin-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => load())
      .subscribe();
    const poll = setInterval(load, 60_000);
    return () => {
      supabase.removeChannel(channel);
      clearInterval(poll);
    };
  }, [load]);

  const newCount = orders.filter((o) => o.status === "new").length;

  const openOrderFromOverview = (o: Order) => {
    setTab("orders");
    setOrderFilter("all");
    setOpenOrder(o);
  };

  return (
    <div className="min-h-screen bg-[#f7f3ec] lg:flex">
      <aside className="lg:w-64 lg:shrink-0 lg:h-screen lg:sticky lg:top-0 bg-[#1a0507] text-white flex lg:flex-col">
        <div className="hidden lg:flex items-center gap-3 px-6 py-6 border-b border-white/10">
          <img src="/Logo.png" alt="" className="w-10 h-10 object-contain" />
          <div>
            <p className="font-serif text-lg leading-tight">Bab Al Baraka</p>
            <p className="text-[11px] tracking-[0.25em] uppercase text-[#d4af37]">Admin</p>
          </div>
        </div>
        <nav className="flex lg:flex-col gap-1 p-2 lg:p-4 flex-1 overflow-x-auto">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm whitespace-nowrap transition ${
                tab === key ? "bg-white/10 text-white" : "text-white/60 hover:text-white hover:bg-white/5"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
              {key === "orders" && newCount > 0 && (
                <span className="ml-auto bg-[#d4af37] text-[#1a0507] text-[11px] font-semibold rounded-full px-2 py-0.5">{newCount}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="hidden lg:block p-4 border-t border-white/10">
          <p className="text-xs text-white/50 truncate mb-2">{email}</p>
          <button onClick={() => supabase.auth.signOut()} className="flex items-center gap-2 text-sm text-white/70 hover:text-white">
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <header className="px-5 sm:px-8 py-6 flex items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl text-[#1a1a1a]">{TABS.find((t) => t.key === tab)?.label}</h1>
            <p className="text-sm text-[#888]">
              {new Date().toLocaleDateString("en-AE", { timeZone: "Asia/Dubai", weekday: "long", day: "numeric", month: "long" })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => load()} className="w-10 h-10 rounded-full bg-white border border-[#ece4d8] flex items-center justify-center hover:bg-[#faf6f0]" title="Refresh">
              <RefreshCw className="w-4 h-4 text-[#555]" />
            </button>
            <button onClick={() => supabase.auth.signOut()} className="lg:hidden w-10 h-10 rounded-full bg-white border border-[#ece4d8] flex items-center justify-center" title="Sign out">
              <LogOut className="w-4 h-4 text-[#555]" />
            </button>
          </div>
        </header>

        <div className="px-5 sm:px-8 pb-16">
          {loadError && <p className="mb-4 text-sm text-red-600 bg-red-50 rounded-xl px-4 py-3">{loadError}</p>}
          {loading ? (
            <div className="flex justify-center py-24"><Loader2 className="w-6 h-6 animate-spin text-[#8b1a1a]" /></div>
          ) : tab === "overview" ? (
            <OverviewTab orders={orders} onOpenOrder={openOrderFromOverview} />
          ) : tab === "orders" ? (
            <OrdersTab
              orders={orders}
              openOrder={openOrder}
              setOpenOrder={setOpenOrder}
              onChanged={load}
              q={orderQuery}
              setQ={setOrderQuery}
              filter={orderFilter}
              setFilter={setOrderFilter}
            />
          ) : tab === "products" ? (
            <ProductsTab products={products} onChanged={load} />
          ) : (
            <CustomersTab
              customers={customers}
              orders={orders}
              onShowOrders={(phone) => {
                setOrderQuery(phone);
                setOrderFilter("all");
                setTab("orders");
              }}
            />
          )}
        </div>
      </main>
    </div>
  );
}

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) setError(error.message);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#1a0507] px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-white rounded-3xl p-8 shadow-2xl">
        <img src="/Logo.png" alt="Bab Al Baraka" className="w-20 h-20 object-contain mx-auto mb-4" />
        <h1 className="font-serif text-2xl text-[#1a1a1a] text-center">Admin console</h1>
        <p className="text-sm text-[#888] text-center mb-7">Orders, products and customers</p>

        <label className="block text-xs font-medium text-[#555] mb-1.5">Email</label>
        <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={`${inputCls} mb-4`} />
        <label className="block text-xs font-medium text-[#555] mb-1.5">Password</label>
        <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputCls} mb-5`} />

        {error && <p className="text-sm text-red-600 mb-4">{error}</p>}
        <button type="submit" disabled={loading} className="w-full bg-[#8b1a1a] hover:bg-[#6e1515] text-white rounded-full py-3 text-sm font-medium transition disabled:opacity-60">
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}

function NotAuthorized({ email }: { email: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#faf6f0] px-4">
      <div className="max-w-sm text-center bg-white rounded-3xl border border-[#ece4d8] p-8">
        <h1 className="font-serif text-2xl text-[#1a1a1a] mb-2">No admin access</h1>
        <p className="text-sm text-[#777] mb-6">{email} is signed in but isn't an admin. Ask the site owner to grant access.</p>
        <button onClick={() => supabase.auth.signOut()} className="px-6 py-2.5 rounded-full bg-[#1a1a1a] text-white text-sm">Sign out</button>
      </div>
    </div>
  );
}
