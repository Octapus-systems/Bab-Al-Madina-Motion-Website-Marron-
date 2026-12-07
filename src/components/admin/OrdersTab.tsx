import { useEffect, useMemo, useState } from "react";
import { Loader2, MapPin, Phone, Search, X } from "lucide-react";
import {
  formatAED,
  formatOrderNo,
  ORDER_STATUSES,
  PAYMENT_LABEL,
  STATUS_LABEL,
  supabase,
  type Order,
  type OrderStatus,
} from "../../lib/supabase";
import { Empty, fmtDate, fmtDateTime, inputCls, Panel, StatusBadge, STATUS_STYLE } from "./ui";

export type Filter = OrderStatus | "all" | "open";

export function OrdersTab({
  orders,
  openOrder,
  setOpenOrder,
  onChanged,
  q,
  setQ,
  filter,
  setFilter,
}: {
  orders: Order[];
  openOrder: Order | null;
  setOpenOrder: (o: Order | null) => void;
  onChanged: () => void;
  q: string;
  setQ: (v: string) => void;
  filter: Filter;
  setFilter: (f: Filter) => void;
}) {

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length, open: 0 };
    for (const o of orders) {
      c[o.status] = (c[o.status] ?? 0) + 1;
      if (o.status !== "delivered" && o.status !== "cancelled") c.open++;
    }
    return c;
  }, [orders]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter === "open" && (o.status === "delivered" || o.status === "cancelled")) return false;
      if (filter !== "all" && filter !== "open" && o.status !== filter) return false;
      if (!needle) return true;
      return (
        formatOrderNo(o.order_number).toLowerCase().includes(needle) ||
        `${o.first_name} ${o.last_name}`.toLowerCase().includes(needle) ||
        o.phone.replace(/\s/g, "").includes(needle.replace(/\s/g, ""))
      );
    });
  }, [orders, filter, q]);

  const chips: { key: Filter; label: string }[] = [
    { key: "open", label: "Open" },
    ...ORDER_STATUSES.map((s) => ({ key: s as Filter, label: STATUS_LABEL[s] })),
    { key: "all", label: "All" },
  ];

  return (
    <>
      <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-5">
        <div className="flex flex-wrap gap-2 flex-1">
          {chips.map((c) => (
            <button
              key={c.key}
              onClick={() => setFilter(c.key)}
              className={`px-3.5 py-1.5 rounded-full text-sm border transition ${
                filter === c.key ? "bg-[#1a1a1a] border-[#1a1a1a] text-white" : "bg-white border-[#e8ddd0] text-[#555] hover:border-[#1a1a1a]/30"
              }`}
            >
              {c.label} <span className={filter === c.key ? "text-white/60" : "text-[#aaa]"}>{counts[c.key] ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="relative lg:w-72">
          <Search className="w-4 h-4 text-[#aaa] absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order no., name or phone" className={`${inputCls} pl-9`} />
        </div>
      </div>

      <Panel>
        {shown.length === 0 ? (
          <Empty>No orders match.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="text-left text-xs text-[#999] border-b border-[#f2ece2]">
                  <th className="font-medium px-5 py-3">Order</th>
                  <th className="font-medium px-3 py-3">Customer</th>
                  <th className="font-medium px-3 py-3">Emirate</th>
                  <th className="font-medium px-3 py-3">Placed</th>
                  <th className="font-medium px-3 py-3">Deliver</th>
                  <th className="font-medium px-3 py-3 text-right">Total</th>
                  <th className="font-medium px-5 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2ece2]">
                {shown.map((o) => (
                  <tr key={o.id} onClick={() => setOpenOrder(o)} className="hover:bg-[#fcfaf6] cursor-pointer">
                    <td className="px-5 py-3 font-medium text-[#8b1a1a]">{formatOrderNo(o.order_number)}</td>
                    <td className="px-3 py-3">
                      <p className="text-[#1a1a1a]">{o.first_name} {o.last_name}</p>
                      <p className="text-xs text-[#999]">{o.phone}</p>
                    </td>
                    <td className="px-3 py-3 text-[#555]">{o.emirate ?? "—"}</td>
                    <td className="px-3 py-3 text-[#777]">{fmtDateTime(o.created_at)}</td>
                    <td className="px-3 py-3 text-[#777]">{fmtDate(o.delivery_date)}</td>
                    <td className="px-3 py-3 text-right text-[#1a1a1a]">{formatAED(o.total)}</td>
                    <td className="px-5 py-3 text-right"><StatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {openOrder && <OrderDrawer order={openOrder} onClose={() => setOpenOrder(null)} onChanged={onChanged} />}
    </>
  );
}

function OrderDrawer({ order, onClose, onChanged }: { order: Order; onClose: () => void; onChanged: () => void }) {
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [note, setNote] = useState(order.admin_note ?? "");
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setStatus(order.status);
    setNote(order.admin_note ?? "");
  }, [order]);

  const update = async (patch: Partial<Pick<Order, "status" | "admin_note">>, label: string) => {
    setSaving(label);
    setError("");
    const { error: e } = await supabase.from("orders").update(patch).eq("id", order.id);
    setSaving(null);
    if (e) setError(e.message);
    else onChanged();
  };

  const setNewStatus = (s: OrderStatus) => {
    if (s === "cancelled" && !confirm(`Cancel order ${formatOrderNo(order.order_number)}?`)) return;
    setStatus(s);
    update({ status: s }, s);
  };

  const telHref = `tel:${order.phone.replace(/[^\d+]/g, "")}`;
  const waHref = `https://wa.me/${order.phone.replace(/\D/g, "").replace(/^0/, "971")}`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <aside className="relative w-full max-w-lg h-full bg-[#faf6f0] shadow-2xl overflow-y-auto">
        <header className="sticky top-0 bg-white border-b border-[#ece4d8] px-6 py-4 flex items-center justify-between z-10">
          <div>
            <p className="text-xs text-[#999]">{fmtDateTime(order.created_at)}</p>
            <h2 className="font-serif text-2xl text-[#1a1a1a]">{formatOrderNo(order.order_number)}</h2>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full hover:bg-[#f2ece2] flex items-center justify-center" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="p-6 space-y-5">
          <Panel title="Status">
            <div className="p-4 flex flex-wrap gap-2">
              {ORDER_STATUSES.map((s) => (
                <button
                  key={s}
                  onClick={() => setNewStatus(s)}
                  disabled={!!saving}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium ring-1 transition disabled:opacity-60 ${
                    status === s ? STATUS_STYLE[s] + " ring-2" : "bg-white text-[#777] ring-[#e8ddd0] hover:ring-[#1a1a1a]/30"
                  }`}
                >
                  {saving === s ? <Loader2 className="w-3 h-3 animate-spin inline" /> : STATUS_LABEL[s]}
                </button>
              ))}
            </div>
          </Panel>

          <Panel title="Customer">
            <div className="p-5 space-y-3 text-sm">
              <p className="font-medium text-[#1a1a1a]">{order.first_name} {order.last_name}</p>
              <div className="flex flex-wrap gap-2">
                <a href={telHref} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1a1a1a] text-white text-xs"><Phone className="w-3.5 h-3.5" /> {order.phone}</a>
                <a href={waHref} target="_blank" rel="noreferrer" className="inline-flex items-center px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs">WhatsApp</a>
              </div>
              {order.email && <p className="text-[#555]">{order.email}</p>}
              <p className="flex items-start gap-2 text-[#555]"><MapPin className="w-4 h-4 mt-0.5 text-[#8b1a1a] shrink-0" /> <span>{order.address}{order.emirate ? `, ${order.emirate}` : ""}</span></p>
              {order.delivery_notes && <p className="text-[#777] bg-[#faf6f0] rounded-xl px-3 py-2 italic">“{order.delivery_notes}”</p>}
              <p className="text-[#777]">Deliver on <span className="text-[#1a1a1a]">{fmtDate(order.delivery_date)}</span> · {PAYMENT_LABEL[order.payment_method]}</p>
            </div>
          </Panel>

          <Panel title="Items">
            <ul className="divide-y divide-[#f2ece2]">
              {(order.order_items ?? []).map((it) => (
                <li key={it.id} className="flex justify-between px-5 py-3 text-sm">
                  <span className="text-[#1a1a1a]">{it.product_name} <span className="text-[#999]">× {it.quantity}</span></span>
                  <span>{formatAED(it.line_total)}</span>
                </li>
              ))}
            </ul>
            <div className="px-5 py-4 border-t border-[#f2ece2] flex justify-between font-medium">
              <span>Total to collect</span>
              <span className="text-[#8b1a1a]">{formatAED(order.total)}</span>
            </div>
          </Panel>

          <Panel title="Internal note">
            <div className="p-4">
              <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={`${inputCls} resize-none`} placeholder="Only admins see this" />
              <div className="flex justify-end mt-3">
                <button
                  onClick={() => update({ admin_note: note.trim() || null }, "note")}
                  disabled={saving === "note" || note === (order.admin_note ?? "")}
                  className="px-4 py-2 rounded-full bg-[#8b1a1a] text-white text-sm disabled:opacity-40"
                >
                  {saving === "note" ? "Saving…" : "Save note"}
                </button>
              </div>
            </div>
          </Panel>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      </aside>
    </div>
  );
}
