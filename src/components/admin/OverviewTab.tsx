import { useMemo } from "react";
import { formatAED, formatOrderNo, money, type Order } from "../../lib/supabase";
import { dubaiDayStart, Empty, fmtDateTime, Panel, Stat, StatusBadge } from "./ui";

const OPEN = new Set(["new", "confirmed", "packed", "out_for_delivery"]);

export function OverviewTab({ orders, onOpenOrder }: { orders: Order[]; onOpenOrder: (o: Order) => void }) {
  const stats = useMemo(() => {
    const live = orders.filter((o) => o.status !== "cancelled");
    const since = (d: Date) => live.filter((o) => new Date(o.created_at) >= d);
    const today = since(dubaiDayStart(0));
    const week = since(dubaiDayStart(6));
    const month = since(dubaiDayStart(29));
    const sum = (list: Order[]) => list.reduce((s, o) => s + money(o.total), 0);

    const byProduct = new Map<string, { qty: number; revenue: number }>();
    for (const o of month) {
      for (const it of o.order_items ?? []) {
        const cur = byProduct.get(it.product_name) ?? { qty: 0, revenue: 0 };
        cur.qty += it.quantity;
        cur.revenue += money(it.line_total);
        byProduct.set(it.product_name, cur);
      }
    }
    const top = [...byProduct.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 5);

    // Last 7 days of revenue, oldest first, for the bar strip.
    const days = Array.from({ length: 7 }, (_, i) => {
      const start = dubaiDayStart(6 - i);
      const end = dubaiDayStart(5 - i);
      const list = live.filter((o) => {
        const t = new Date(o.created_at);
        return t >= start && (i === 6 || t < end);
      });
      return {
        label: start.toLocaleDateString("en-AE", { timeZone: "Asia/Dubai", weekday: "short" }),
        revenue: sum(list),
        count: list.length,
      };
    });

    return {
      todayCount: today.length,
      todayRevenue: sum(today),
      weekCount: week.length,
      weekRevenue: sum(week),
      monthRevenue: sum(month),
      open: orders.filter((o) => OPEN.has(o.status)).length,
      avg: month.length ? sum(month) / month.length : 0,
      top,
      days,
    };
  }, [orders]);

  const maxDay = Math.max(1, ...stats.days.map((d) => d.revenue));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Orders today" value={String(stats.todayCount)} sub={formatAED(stats.todayRevenue)} />
        <Stat label="Last 7 days" value={formatAED(stats.weekRevenue)} sub={`${stats.weekCount} orders`} />
        <Stat label="Open orders" value={String(stats.open)} sub="New → out for delivery" />
        <Stat label="Avg. order (30 days)" value={formatAED(Math.round(stats.avg))} sub={`${formatAED(stats.monthRevenue)} in 30 days`} />
      </div>

      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
        <Panel title="Revenue, last 7 days">
          <div className="px-5 pt-6 pb-5 flex items-end gap-3 h-52">
            {stats.days.map((d) => (
              <div key={d.label} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                <span className="text-[10px] text-[#999]">{d.revenue ? Math.round(d.revenue) : ""}</span>
                <div className="w-full rounded-t-lg bg-[#8b1a1a]/85" style={{ height: `${Math.max(3, (d.revenue / maxDay) * 120)}px` }} title={`${d.count} orders`} />
                <span className="text-xs text-[#777]">{d.label}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Top products, 30 days">
          {stats.top.length === 0 ? (
            <Empty>No sales yet.</Empty>
          ) : (
            <ul className="divide-y divide-[#f2ece2]">
              {stats.top.map(([name, v]) => (
                <li key={name} className="flex items-center justify-between px-5 py-3 text-sm">
                  <span className="text-[#1a1a1a] truncate pr-3">{name}</span>
                  <span className="text-[#777] shrink-0">
                    {v.qty} sold · <span className="text-[#1a1a1a]">{formatAED(v.revenue)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Recent orders">
        {orders.length === 0 ? (
          <Empty>No orders yet. They'll appear here as soon as customers check out.</Empty>
        ) : (
          <ul className="divide-y divide-[#f2ece2]">
            {orders.slice(0, 8).map((o) => (
              <li key={o.id}>
                <button onClick={() => onOpenOrder(o)} className="w-full flex items-center gap-4 px-5 py-3 text-sm hover:bg-[#fcfaf6] text-left">
                  <span className="font-medium text-[#8b1a1a] w-20 shrink-0">{formatOrderNo(o.order_number)}</span>
                  <span className="flex-1 min-w-0 truncate text-[#1a1a1a]">{o.first_name} {o.last_name}</span>
                  <span className="hidden sm:block text-[#999] w-32 shrink-0">{fmtDateTime(o.created_at)}</span>
                  <span className="w-24 text-right shrink-0">{formatAED(o.total)}</span>
                  <span className="w-32 text-right shrink-0 hidden md:block"><StatusBadge status={o.status} /></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
