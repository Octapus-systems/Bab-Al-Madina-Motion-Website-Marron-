import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger, DialogDescription } from "./ui/dialog";
import { shopperAuth, shopperAuthConfigured, shopperHeaders } from "../lib/shopper";

type Purchase = { order_number: string; delivery_date: string; total: number; status: string };

export function CustomerAccount() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [register, setRegister] = useState(false);
  const [identity, setIdentity] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState<Purchase[] | null>(null);
  useEffect(() => {
    if (!shopperAuthConfigured) return;
    const { data } = shopperAuth().auth.onAuthStateChange((_, session) => setIdentity(session?.user.id || ""));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!open || !identity) return;
    let current = true;
    setOrders(null); setMessage("");
    (async () => {
      const response = await fetch("/api/orders", { headers: await shopperHeaders(), cache: "no-store" });
      if (!response.ok) throw new Error("Could not load orders. Close and reopen to retry.");
      const rows = await response.json();
      if (current) setOrders(rows);
    })().catch(e => { if (current) setMessage(e.message); });
    return () => { current = false; };
  }, [open, identity]);
  if (!shopperAuthConfigured) return null;
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger className="rounded-full px-2 py-2 text-xs text-white">My orders</DialogTrigger>
    <DialogContent className="max-h-[85vh] overflow-y-auto bg-white text-stone-900">
      <DialogTitle>{identity ? "My orders" : register ? "Create a customer account" : "Customer sign in"}</DialogTitle>
      <DialogDescription>Sign in before checkout to track your deliveries. Guest checkout is always available.</DialogDescription>
      {identity ? <>
        {orders === null ? !message && <p>Loading orders…</p> : orders.length ? orders.map(o =>
          <article className="rounded-xl border p-3" key={o.order_number}><strong>{o.order_number}</strong>
            <p className="capitalize">{o.status.replaceAll("_", " ")}</p><p>Delivery {o.delivery_date} · AED {Number(o.total).toFixed(2)}</p></article>
        ) : <p>Your orders will appear here after you check out while signed in.</p>}
        <button onClick={async () => { const { error } = await shopperAuth().auth.signOut(); setMessage(error?.message || ""); }}>Sign out</button>
      </> : <form className="grid gap-3" onSubmit={async e => {
        e.preventDefault(); setBusy(true); setMessage("");
        try {
          const auth = shopperAuth().auth;
          const result = register ? await auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } }) : await auth.signInWithPassword({ email, password });
          if (result.error) throw result.error;
          setPassword("");
          if (register && !result.data.session) setMessage("Check your email to confirm your account, then sign in here.");
        } catch (err) { setMessage(err instanceof Error ? err.message : "Please try again."); }
        finally { setBusy(false); }
      }}>
        <label>Email<input className="block w-full rounded border p-2" required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>Password<input className="block w-full rounded border p-2" required minLength={register ? 8 : 1} type="password" autoComplete={register ? "new-password" : "current-password"} value={password} onChange={e => setPassword(e.target.value)} /></label>
        <button disabled={busy} className="rounded-full bg-[#8b1a1a] p-2 text-white">{busy ? "Please wait…" : register ? "Create account" : "Sign in"}</button>
        <button type="button" onClick={() => { setRegister(!register); setMessage(""); }}>{register ? "Already registered? Sign in" : "Create an account"}</button>
      </form>}
      {message && <p role="status">{message}</p>}
    </DialogContent>
  </Dialog>;
}
