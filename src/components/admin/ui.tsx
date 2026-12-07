import type { ReactNode } from "react";
import { STATUS_LABEL, type OrderStatus } from "../../lib/supabase";

export const STATUS_STYLE: Record<OrderStatus, string> = {
  new: "bg-[#d4af37]/15 text-[#8a6d12] ring-[#d4af37]/40",
  confirmed: "bg-sky-50 text-sky-700 ring-sky-200",
  packed: "bg-violet-50 text-violet-700 ring-violet-200",
  out_for_delivery: "bg-orange-50 text-orange-700 ring-orange-200",
  delivered: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  cancelled: "bg-neutral-100 text-neutral-500 ring-neutral-200",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ring-1 ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Panel({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`bg-white rounded-2xl border border-[#ece4d8] shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${className}`}>
      {title && (
        <header className="flex items-center justify-between px-5 py-4 border-b border-[#f2ece2]">
          <h2 className="text-sm font-semibold text-[#1a1a1a]">{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white rounded-2xl border border-[#ece4d8] p-5">
      <p className="text-xs text-[#888] mb-2">{label}</p>
      <p className="font-serif text-3xl text-[#1a1a1a] leading-none">{value}</p>
      {sub && <p className="text-xs text-[#999] mt-2">{sub}</p>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="text-center py-16 text-sm text-[#999]">{children}</div>;
}

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-AE", { timeZone: "Asia/Dubai", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export const fmtDate = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T12:00:00+04:00` : iso).toLocaleDateString("en-AE", {
    timeZone: "Asia/Dubai",
    weekday: "short",
    day: "numeric",
    month: "short",
  });

/** Start of "today" in Dubai, as a Date. */
export function dubaiDayStart(daysAgo = 0) {
  const now = new Date();
  const dubai = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Dubai" }));
  const offsetMs = dubai.getTime() - now.getTime();
  dubai.setHours(0, 0, 0, 0);
  dubai.setDate(dubai.getDate() - daysAgo);
  return new Date(dubai.getTime() - offsetMs);
}

export const inputCls =
  "w-full px-3 py-2.5 rounded-xl border border-[#e8ddd0] text-sm bg-white focus:outline-none focus:ring-4 focus:ring-[#8b1a1a]/10 focus:border-[#8b1a1a]/40";
