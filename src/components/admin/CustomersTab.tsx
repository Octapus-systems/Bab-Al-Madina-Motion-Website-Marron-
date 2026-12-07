import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { formatAED, money, type Customer, type Order } from "../../lib/supabase";
import { Empty, fmtDateTime, inputCls, Panel } from "./ui";

export function CustomersTab({
  customers,
  orders,
  onShowOrders,
}: {
  customers: Customer[];
  orders: Order[];
  onShowOrders: (phone: string) => void;
}) {
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const agg = new Map<string, { count: number; spent: number }>();
    for (const o of orders) {
      if (!o.customer_id || o.status === "cancelled") continue;
      const a = agg.get(o.customer_id) ?? { count: 0, spent: 0 };
      a.count++;
      a.spent += money(o.total);
      agg.set(o.customer_id, a);
    }
    const needle = q.trim().toLowerCase();
    return customers
      .map((c) => ({ c, ...(agg.get(c.id) ?? { count: 0, spent: 0 }) }))
      .filter(({ c }) => !needle || `${c.first_name} ${c.last_name} ${c.phone} ${c.emirate ?? ""}`.toLowerCase().includes(needle))
      .sort((a, b) => (b.c.last_order_at ?? "").localeCompare(a.c.last_order_at ?? ""));
  }, [customers, orders, q]);

  return (
    <>
      <div className="flex items-center justify-between gap-3 mb-5">
        <p className="text-sm text-[#777]">{customers.length} customers</p>
        <div className="relative w-72 max-w-full">
          <Search className="w-4 h-4 text-[#aaa] absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, phone or emirate" className={`${inputCls} pl-9`} />
        </div>
      </div>
      <Panel>
        {rows.length === 0 ? (
          <Empty>No customers yet.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[680px]">
              <thead>
                <tr className="text-left text-xs text-[#999] border-b border-[#f2ece2]">
                  <th className="font-medium px-5 py-3">Customer</th>
                  <th className="font-medium px-3 py-3">Emirate</th>
                  <th className="font-medium px-3 py-3 text-right">Orders</th>
                  <th className="font-medium px-3 py-3 text-right">Spent</th>
                  <th className="font-medium px-3 py-3">Last order</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2ece2]">
                {rows.map(({ c, count, spent }) => (
                  <tr key={c.id} className="hover:bg-[#fcfaf6]">
                    <td className="px-5 py-3">
                      <p className="text-[#1a1a1a]">{c.first_name} {c.last_name}</p>
                      <p className="text-xs text-[#999]">{c.phone}{c.email ? ` · ${c.email}` : ""}</p>
                    </td>
                    <td className="px-3 py-3 text-[#555]">{c.emirate ?? "—"}</td>
                    <td className="px-3 py-3 text-right">{count}</td>
                    <td className="px-3 py-3 text-right">{formatAED(spent)}</td>
                    <td className="px-3 py-3 text-[#777]">{c.last_order_at ? fmtDateTime(c.last_order_at) : "—"}</td>
                    <td className="px-5 py-3 text-right">
                      <button onClick={() => onShowOrders(c.phone)} className="text-xs text-[#8b1a1a] hover:underline">View orders</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
