import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Check,
  CheckCircle2,
  CreditCard,
  Loader2,
  LocateFixed,
  MapPin,
  Minus,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingBasket,
  Trash2,
  Truck,
  User,
} from "lucide-react";
import { useCart } from "../lib/cart-context";
import { formatAED, PAYMENT_LABEL, type PaymentMethod } from "../lib/supabase";
import { EggIcon } from "./EggIcon";
import type { DeliveryPin } from "./DeliveryMap";

const DeliveryMap = lazy(() => import("./DeliveryMap"));

type Step = 1 | 2 | 3;

type Details = {
  firstName: string;
  lastName: string;
  phone: string;
  preferredTime: string;
  zoneId: string;
  address: string;
  notes: string;
};

type PlacedOrder = { orderNumber: string; total: number; deliveryDate: string; firstName: string };

const EMPTY_DETAILS: Details = { firstName: "", lastName: "", phone: "", preferredTime: "", zoneId: "", address: "", notes: "" };
// Remembered on this device only, so a returning customer doesn't retype their address.
const DETAILS_KEY = "bab-checkout-details";

const STEPS: { n: Step; label: string }[] = [
  { n: 1, label: "Basket" },
  { n: 2, label: "Delivery" },
  { n: 3, label: "Review" },
];

function formatDeliveryDay(iso: string) {
  return new Date(`${iso}T12:00:00+04:00`).toLocaleDateString("en-AE", {
    timeZone: "Asia/Dubai", weekday: "long", day: "numeric", month: "long",
  });
}

const digits = (s: string) => s.replace(/\D/g, "");

function validate(d: Details) {
  const e: Partial<Record<keyof Details, string>> = {};
  if (!d.firstName.trim()) e.firstName = "Enter your first name";
  if (!d.lastName.trim()) e.lastName = "Enter your last name";
  if (digits(d.phone).length < 9) e.phone = "Enter a valid UAE mobile number";
  if (!d.zoneId) e.zoneId = "Choose your delivery area";
  if (d.address.trim().length < 8) e.address = "Add building, street and area so we can find you";
  return e;
}

export function OrderSection() {
  const { cartLines, cartCount, subtotal, setQuantity, removeFromCart, clearCart, catalogue } = useCart();
  const attempt = useRef<{ payload: string; id: string } | null>(null);
  const [step, setStep] = useState<Step>(1);
  const [details, setDetails] = useState<Details>(EMPTY_DETAILS);
  const [pin, setPin] = useState<DeliveryPin | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [touched, setTouched] = useState(false);
  const [payment, setPayment] = useState<PaymentMethod>("cash_on_delivery");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [updatedDeliveryDate, setUpdatedDeliveryDate] = useState("");
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(DETAILS_KEY);
      if (saved) setDetails({ ...EMPTY_DETAILS, ...JSON.parse(saved), notes: "" });
    } catch {
      /* storage unavailable: start blank */
    }
  }, []);

  // An emptied basket can't be on the delivery/review steps.
  useEffect(() => {
    if (cartLines.length === 0 && step !== 1) setStep(1);
  }, [cartLines.length, step]);

  const errors = useMemo(() => validate(details), [details]);
  const detailsValid = Object.keys(errors).length === 0;
  const zone = catalogue?.zones.find((candidate) => candidate.id === details.zoneId);
  const deliveryDate = updatedDeliveryDate || catalogue?.delivery_date;
  const deliveryDay = deliveryDate ? formatDeliveryDay(deliveryDate) : "";
  const total = subtotal + (zone?.delivery_charge ?? 0);

  const set = (k: keyof Details) => (v: string) => setDetails((d) => ({ ...d, [k]: v }));

  const goTo = (s: Step) => {
    setStep(s);
    setMapOpen(false);
    setError("");
    document.getElementById("order-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const continueFromDelivery = () => {
    setTouched(true);
    if (detailsValid && zone) goTo(3);
  };

  const placeOrder = async () => {
    if (!zone || !catalogue?.ordering_open || !deliveryDate || submitting || !cartLines.length) return;
    setError("");
    setSubmitting(true);
    try {
      const order = {
        customer: {
          name: `${details.firstName.trim()} ${details.lastName.trim()}`,
          mobile: details.phone.trim(),
          address: details.address.trim(),
          zone_id: zone.id,
        },
        delivery_date: deliveryDate,
        delivery_pin: pin ?? undefined,
        preferred_time: details.preferredTime.trim(),
        notes: details.notes.trim(),
        payment_method: payment === "cash_on_delivery" ? "cash" : "card",
        items: cartLines.map(({ product, quantity }) => ({ product_id: product.id, qty: quantity })),
      };
      const payload = JSON.stringify(order);
      if (attempt.current?.payload !== payload) {
        attempt.current = { payload, id: crypto.randomUUID() };
      }
      const { shopperHeaders } = await import("../lib/shopper");
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...await shopperHeaders() },
        body: JSON.stringify({ ...order, external_id: attempt.current.id }),
      });
      const res = await response.json();
      if (response.status === 409 && typeof res.delivery_date === "string") {
        setUpdatedDeliveryDate(res.delivery_date);
        setError(`Your delivery date changed to ${formatDeliveryDay(res.delivery_date)}. Review the new date, then place your order.`);
        return;
      }
      if (!response.ok) throw new Error(res.error || "Could not place your order.");
      attempt.current = null;
      try {
        const { notes: _notes, ...keep } = details;
        localStorage.setItem(DETAILS_KEY, JSON.stringify(keep));
      } catch {
        /* ignore */
      }
      setPlaced({
        orderNumber: res.order_number,
        total: Number(res.total),
        deliveryDate: res.delivery_date,
        firstName: details.firstName.trim(),
      });
      clearCart();
      setPin(null);
      setStep(1);
      setDetails((d) => ({ ...d, notes: "" }));
      document.getElementById("order-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      const msg = err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "";
      setError(msg || "We couldn't place your order. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="order-section" className="relative bg-[#faf6f0] py-12 md:py-20 px-4 sm:px-6 md:px-12 border-t border-[#e8ddd0] overflow-hidden">
      <div className="absolute -top-32 right-0 w-96 h-96 bg-[#d4af37]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="max-w-6xl mx-auto relative">
        {placed ? (
          <OrderConfirmed placed={placed} onDone={() => setPlaced(null)} />
        ) : (
          <>
            <header className="mb-6 border-b border-[#dccfc3] pb-5 sm:flex sm:items-end sm:justify-between">
              <h2 className="font-serif text-4xl tracking-tight text-[#32191b] md:text-5xl">{step === 1 ? "Your basket" : step === 2 ? "Delivery details" : "Review your order"}</h2>
              {cartCount > 0 && deliveryDay && <p className="mt-2 flex items-center gap-2 text-sm text-[#665750]"><Truck size={16} /> Delivery on {deliveryDay}</p>}
            </header>

            {cartLines.length === 0 ? (
              <EmptyBasket />
            ) : (
              <>
                <Stepper step={step} onJump={goTo} />

                <div className="grid lg:grid-cols-[1fr_380px] gap-4 lg:gap-8 items-start mt-5">
                  <div className="min-w-0">
                    {step === 1 && (
                      <Card>
                        <CardTitle icon={<ShoppingBasket className="w-5 h-5" />}>
                          Selected products <span className="text-[#999] font-normal">· {cartCount} {cartCount === 1 ? "item" : "items"}</span>
                        </CardTitle>
                        <ul className="divide-y divide-[#f0e8dc]">
                          {cartLines.map(({ product, quantity }) => (
                            <li key={product.id} className="flex items-center gap-2 sm:gap-4 py-4 first:pt-0">
                              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#f5efe6] overflow-hidden shrink-0 flex items-center justify-center">
                                {product.image_url ? (
                                  <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
                                ) : (
                                  <EggIcon className="w-8 h-8 text-[#d4c3b3]" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-serif text-lg text-[#1a1a1a] leading-snug">{product.name}</p>
                                <p className="text-sm text-[#999]">{formatAED(product.price)} each</p>
                                <div className="flex items-center gap-3 mt-2 sm:hidden">
                                  <QtyStepper value={quantity} onChange={(q) => setQuantity(product.id, q)} />
                                </div>
                              </div>
                              <div className="hidden sm:block">
                                <QtyStepper value={quantity} onChange={(q) => setQuantity(product.id, q)} />
                              </div>
                              <div className="text-right shrink-0 sm:w-24">
                                <p className="font-semibold text-[#1a1a1a]">{formatAED(Number(product.price) * quantity)}</p>
                                <button
                                  type="button"
                                  onClick={() => removeFromCart(product.id)}
                                  className="mt-1 inline-flex items-center gap-1 text-xs text-[#aaa] hover:text-[#8b1a1a] transition"
                                  aria-label={`Remove ${product.name}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Remove
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                        <Field label="Delivery area" className="mt-5" error={touched ? errors.zoneId : undefined}>
                          {catalogue?.zones.length ? (
                            <select aria-label="Delivery area" value={zone?.id ?? ""} onChange={(e) => set("zoneId")(e.target.value)} className={inputCls(touched && !zone)}>
                              <option value="">Choose your delivery area</option>
                              {catalogue.zones.map((area) => (
                                <option key={area.id} value={area.id}>{area.areas ? `${area.name} (${area.areas})` : area.name}</option>
                              ))}
                            </select>
                          ) : <p className="text-sm text-[#555]">No delivery areas are currently available.</p>}
                        </Field>

                        <DeliveryLocationField pin={pin} onChange={setPin} open={mapOpen} onOpenChange={setMapOpen} />
                        {zone && <p className="mt-2 text-sm text-[#555]">Delivery {zone.delivery_charge ? formatAED(zone.delivery_charge) : "is free"} · Total {formatAED(total)}</p>}
                        {catalogue && !catalogue.ordering_open && <p role="status" className="mt-2 text-sm">The ordering window is closed.</p>}
                        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 mt-6 pt-6 border-t border-[#f0e8dc]">
                          <button
                            type="button"
                            onClick={() => document.querySelector("[data-products-section]")?.scrollIntoView({ behavior: "smooth" })}
                            className="text-sm text-[#8b1a1a] hover:underline"
                          >
                            + Add more products
                          </button>
                          <PrimaryButton disabled={!zone || !catalogue?.ordering_open || mapOpen} onClick={() => goTo(2)}>
                            Continue to delivery <ArrowRight className="w-4 h-4" />
                          </PrimaryButton>
                        </div>
                      </Card>
                    )}

                    {step === 2 && (
                      <Card>
                        <CardTitle icon={<Truck className="w-5 h-5" />}>Contact and address</CardTitle>
                        <div className="grid sm:grid-cols-2 gap-4">
                          <Field label="First name" error={touched ? errors.firstName : undefined}>
                            <input autoComplete="given-name" value={details.firstName} onChange={(e) => set("firstName")(e.target.value)} className={inputCls(touched && !!errors.firstName)} placeholder="Ahmed" />
                          </Field>
                          <Field label="Last name" error={touched ? errors.lastName : undefined}>
                            <input autoComplete="family-name" value={details.lastName} onChange={(e) => set("lastName")(e.target.value)} className={inputCls(touched && !!errors.lastName)} placeholder="Al Mansoori" />
                          </Field>
                          <Field label="Mobile number" hint="We'll call before delivery" error={touched ? errors.phone : undefined}>
                            <div className="relative">
                              <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#bbb] pointer-events-none" />
                              <input type="tel" inputMode="tel" autoComplete="tel" value={details.phone} onChange={(e) => set("phone")(e.target.value)} className={`${inputCls(touched && !!errors.phone)} pl-11`} placeholder="+971 50 123 4567" />
                            </div>
                          </Field>
                        </div>

                        <Field label="Delivery address" className="mt-5" error={touched ? errors.address : undefined}>
                          <textarea rows={3} maxLength={300} autoComplete="street-address" value={details.address} onChange={(e) => set("address")(e.target.value)} className={`${inputCls(touched && !!errors.address)} resize-none`} placeholder="Villa / apartment no., building, street, area" />
                        </Field>
                        <DeliveryLocationField pin={pin} onChange={setPin} open={mapOpen} onOpenChange={setMapOpen} />
                        <Field label="Preferred delivery time" hint="Optional" className="mt-5">
                          <input maxLength={300} value={details.preferredTime} onChange={(e) => set("preferredTime")(e.target.value)} className={inputCls(false)} placeholder="e.g. After 3 PM" />
                        </Field>
                        <Field label="Delivery notes" hint="Optional" className="mt-5">
                          <input value={details.notes} onChange={(e) => set("notes")(e.target.value)} className={inputCls(false)} placeholder="e.g. Leave with security, call on arrival" />
                        </Field>

                        <div className="flex items-center justify-between gap-3 mt-8 pt-6 border-t border-[#f0e8dc]">
                          <BackButton onClick={() => goTo(1)} />
                          <PrimaryButton onClick={continueFromDelivery} disabled={mapOpen}>
                            Review order <ArrowRight className="w-4 h-4" />
                          </PrimaryButton>
                        </div>
                      </Card>
                    )}

                    {step === 3 && (
                      <Card>
                        <CardTitle icon={<CheckCircle2 className="w-5 h-5" />}>Delivery and payment</CardTitle>

                        <div className="rounded-2xl border border-[#f0e8dc] bg-[#fcfaf6] p-5 mb-6">
                          <div className="flex items-start justify-between gap-4">
                            <div className="space-y-2 text-sm text-[#444] min-w-0">
                              <p className="flex items-center gap-2"><User className="w-4 h-4 text-[#8b1a1a] shrink-0" /> {details.firstName} {details.lastName}</p>
                              <p className="flex items-center gap-2"><Phone className="w-4 h-4 text-[#8b1a1a] shrink-0" /> {details.phone}</p>
                              <p className="flex items-start gap-2"><MapPin className="w-4 h-4 text-[#8b1a1a] shrink-0 mt-0.5" /> <span className="break-words">{details.address}, {zone?.name}</span></p>
                              {pin && <p className="pl-6 text-[#665750]">Delivery pin included</p>}
                              {details.preferredTime && <p className="pl-6">Preferred time: {details.preferredTime}</p>}
                              {details.notes && <p className="text-[#888] italic pl-6">“{details.notes}”</p>}
                            </div>
                            <button type="button" onClick={() => goTo(2)} className="shrink-0 inline-flex items-center gap-1 text-xs text-[#8b1a1a] hover:underline">
                              <Pencil className="w-3 h-3" /> Edit
                            </button>
                          </div>
                        </div>

                        <p className="text-sm font-medium text-[#1a1a1a] mb-3">Payment</p>
                        <div className="grid sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Payment method">
                          <PayOption
                            selected={payment === "cash_on_delivery"}
                            onSelect={() => setPayment("cash_on_delivery")}
                            icon={<Banknote className="w-5 h-5" />}
                            title={PAYMENT_LABEL.cash_on_delivery}
                            text="Pay the driver in cash when your eggs arrive."
                          />
                          <PayOption
                            selected={payment === "card_on_delivery"}
                            onSelect={() => setPayment("card_on_delivery")}
                            icon={<CreditCard className="w-5 h-5" />}
                            title={PAYMENT_LABEL.card_on_delivery}
                            text="Tap or swipe your card on the driver's machine."
                          />
                        </div>

                        <div className="mt-5 lg:hidden"><OrderSummary step={step} deliveryDay={deliveryDay} deliveryCharge={zone?.delivery_charge} /></div>
                        {error && (
                          <p role="alert" className="mt-6 text-sm text-[#8b1a1a] bg-[#8b1a1a]/5 border border-[#8b1a1a]/20 rounded-xl px-4 py-3">
                            {error}
                          </p>
                        )}

                        <div className="flex items-center justify-between gap-3 mt-8 pt-6 border-t border-[#f0e8dc]">
                          <BackButton onClick={() => goTo(2)} />
                          <PrimaryButton onClick={placeOrder} disabled={submitting || !catalogue?.ordering_open || !zone} large>
                            {submitting ? (
                              <>
                                <Loader2 className="w-5 h-5 animate-spin" /> Placing order…
                              </>
                            ) : (
                              <>Place order · {formatAED(total)}</>
                            )}
                          </PrimaryButton>
                        </div>
                        {catalogue && !catalogue.ordering_open && <p role="status" className="mt-4 text-sm">Ordering is temporarily unavailable.</p>}
                        <p className="text-xs text-[#999] mt-4 text-right">No payment is taken now. You pay on delivery.</p>
                      </Card>
                    )}
                  </div>

                  <div className="hidden lg:block"><OrderSummary step={step} deliveryDay={deliveryDay} deliveryCharge={zone?.delivery_charge} /></div>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}

// ── Pieces ─────────────────────────────────────────────────────────────────

function DeliveryLocationField({ pin, onChange, open, onOpenChange }: {
  pin: DeliveryPin | null;
  onChange: (pin: DeliveryPin | null) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const request = useRef(0);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => () => { request.current += 1; }, []);

  function useCurrentLocation() {
    if (!navigator.geolocation || !window.isSecureContext) {
      setMessage("Current location is unavailable. Choose a point on the map instead.");
      return;
    }
    const id = ++request.current;
    setLocating(true);
    setMessage("");
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (id !== request.current) return;
      onChange({ latitude: Number(coords.latitude.toFixed(6)), longitude: Number(coords.longitude.toFixed(6)) });
      setLocating(false);
    }, () => {
      if (id !== request.current) return;
      setMessage("We couldn't get your location. You can still choose a point on the map.");
      setLocating(false);
    }, { enableHighAccuracy: true, timeout: 10000 });
  }

  function openPicker() {
    request.current += 1;
    setLocating(false);
    setMessage("");
    onOpenChange(true);
  }

  return (
    <fieldset className="mt-4 min-w-0 rounded-xl border border-[#e8ddd0] px-4 pb-4">
      <legend className="px-1 text-sm font-medium text-[#333]">Delivery pin <span className="ml-1 font-normal text-[#665750]">Optional</span></legend>
      <p role="status" className="mt-1 text-sm text-[#665750]">{message || (pin ? "Pin saved for your driver." : "Mark the entrance so your driver can find you.")}</p>
      {open ? (
        <Suspense fallback={<p role="status" className="mt-3 text-sm">Loading map…</p>}>
          <DeliveryMap pin={pin} onSave={(point) => { onChange(point); onOpenChange(false); }} onCancel={() => onOpenChange(false)} />
        </Suspense>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={openPicker} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#e8ddd0] px-4 text-sm font-medium text-[#8b1a1a] hover:border-[#8b1a1a]">
            <MapPin size={16} aria-hidden="true" /> {pin ? "View or move pin" : "Choose on map"}
          </button>
          <button type="button" disabled={locating} onClick={useCurrentLocation} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#e8ddd0] px-4 text-sm font-medium text-[#8b1a1a] hover:border-[#8b1a1a] disabled:opacity-60">
            <LocateFixed size={16} aria-hidden="true" /> {locating ? "Finding location…" : "Use my location"}
          </button>
          {pin && <button type="button" onClick={() => { setMessage(""); onChange(null); }} disabled={locating} className="min-h-11 px-2 text-sm text-[#665750] hover:underline disabled:opacity-60">Remove pin</button>}
        </div>
      )}
    </fieldset>
  );
}

function OrderSummary({ step, deliveryDay, deliveryCharge }: { step: Step; deliveryDay: string; deliveryCharge?: number }) {
  const { cartLines, subtotal } = useCart();
  return (
    <aside className="lg:sticky lg:top-28 rounded-3xl bg-[#1a0507] text-white p-5 sm:p-7 relative overflow-hidden">
      <div className="absolute -top-24 -right-24 w-64 h-64 bg-[#d4af37]/15 rounded-full blur-3xl pointer-events-none" />
      <p className="text-[11px] tracking-[0.35em] uppercase text-[#d4af37] mb-5 relative">Order summary</p>
      <ul className="space-y-3 relative">
        {cartLines.map(({ product, quantity }) => (
          <li key={product.id} className="flex justify-between gap-3 text-sm">
            <span className="text-white/75 min-w-0 truncate">
              {product.name} <span className="text-white/40">× {quantity}</span>
            </span>
            <span className="shrink-0">{formatAED(Number(product.price) * quantity)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-5 pt-5 border-t border-white/10 space-y-2 text-sm relative">
        <div className="flex justify-between text-white/70"><span>Subtotal</span><span>{formatAED(subtotal)}</span></div>
        <div className="flex justify-between text-white/70"><span>Delivery fee</span><span className="text-[#d4af37]">{deliveryCharge === undefined ? "Select area" : deliveryCharge === 0 ? "Free" : formatAED(deliveryCharge)}</span></div>
      </div>
      <div className="mt-4 pt-4 border-t border-white/10 flex justify-between items-end relative">
        <span className="text-white/80">Total</span>
        <span className="font-serif text-3xl">{formatAED(subtotal + (deliveryCharge ?? 0))}</span>
      </div>

      {deliveryDay && <div className="mt-6 rounded-2xl bg-white/5 border border-white/10 p-4 flex items-start gap-3 relative">
        <Truck className="w-5 h-5 text-[#d4af37] shrink-0 mt-0.5" />
        <p className="text-sm text-white/80 leading-relaxed">
          Arrives <span className="text-white font-medium">{deliveryDay}</span>.
        </p>
      </div>}
      <p className="mt-4 flex items-center gap-2 text-xs text-white/45 relative">
        <ShieldCheck className="w-3.5 h-3.5" /> {step === 3 ? "Pay safely on delivery" : "No payment until delivery"}
      </p>
    </aside>
  );
}

function Stepper({ step, onJump }: { step: Step; onJump: (s: Step) => void }) {
  return (
    <ol className="flex items-center justify-center gap-2 sm:gap-4" aria-label="Checkout progress">
      {STEPS.map(({ n, label }, i) => {
        const done = n < step;
        const current = n === step;
        return (
          <li key={n} className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => onJump(n)}
              disabled={!done}
              aria-current={current ? "step" : undefined}
              className="flex items-center gap-2 group"
            >
              <span
                className={`w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-sm font-semibold transition ${
                  done ? "bg-[#8b1a1a] text-white" : current ? "bg-[#1a1a1a] text-white ring-4 ring-[#d4af37]/30" : "bg-white text-[#aaa] border border-[#e8ddd0]"
                }`}
              >
                {done ? <Check className="w-4 h-4" /> : n}
              </span>
              <span className={`text-sm ${current ? "text-[#1a1a1a] font-medium" : "text-[#999]"}`}>{label}</span>
            </button>
            {i < STEPS.length - 1 && <span className={`w-2 sm:w-16 h-px ${n < step ? "bg-[#8b1a1a]" : "bg-[#e8ddd0]"}`} />}
          </li>
        );
      })}
    </ol>
  );
}

function OrderConfirmed({ placed, onDone }: { placed: PlacedOrder; onDone: () => void }) {
  return (
    <div className="max-w-xl mx-auto text-center">
      <div className="w-20 h-20 rounded-full bg-[#8b1a1a] flex items-center justify-center mx-auto mb-6 shadow-[0_0_0_10px_rgba(212,175,55,0.15)]">
        <Check className="w-10 h-10 text-white" />
      </div>
      <p className="text-[11px] tracking-[0.4em] uppercase text-[#8b1a1a] mb-3">Order confirmed</p>
      <h2 className="font-serif text-4xl md:text-5xl text-[#1a1a1a] mb-4">Thank you, {placed.firstName}.</h2>
      <p className="text-[#666] mb-8">Your eggs will be packed fresh and delivered to your door.</p>
      <div className="rounded-3xl bg-white border border-[#e8ddd0] divide-y divide-[#f0e8dc] text-left mb-8">
        <Row label="Order number" value={placed.orderNumber} strong />
        <Row label="Delivery" value={formatDeliveryDay(placed.deliveryDate)} />
        <Row label="Total (pay on delivery)" value={formatAED(placed.total)} />
      </div>
      <p className="text-sm text-[#999] mb-8">We'll call you before delivery. Keep your order number handy.</p>
      <button onClick={onDone} className="bg-[#1a1a1a] hover:bg-[#8b1a1a] text-white px-8 py-3 rounded-full transition-colors">
        Place another order
      </button>
    </div>
  );
}

function EmptyBasket() {
  return (
    <div className="max-w-md mx-auto text-center py-14 px-8 bg-white rounded-3xl border border-[#e8ddd0]">
      <div className="w-16 h-16 rounded-full bg-[#faf6f0] flex items-center justify-center mx-auto mb-5">
        <ShoppingBasket className="w-7 h-7 text-[#c9b8a8]" />
      </div>
      <p className="font-serif text-xl text-[#1a1a1a] mb-2">Your basket is empty</p>
      <p className="text-sm text-[#888] mb-6">Add a tray of fresh eggs above to get started.</p>
      <button
        type="button"
        onClick={() => document.querySelector("[data-products-section]")?.scrollIntoView({ behavior: "smooth" })}
        className="bg-[#8b1a1a] hover:bg-[#a02222] text-white text-sm font-medium px-6 py-3 rounded-full transition-colors"
      >
        Browse products
      </button>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4 px-6 py-4 text-sm">
      <span className="text-[#888]">{label}</span>
      <span className={strong ? "font-semibold text-[#8b1a1a] tracking-wide" : "text-[#1a1a1a]"}>{value}</span>
    </div>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <div className="bg-white rounded-3xl border border-[#e8ddd0] p-6 sm:p-8 shadow-[0_10px_40px_-20px_rgba(139,26,26,0.15)]">{children}</div>;
}

function CardTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <h3 className="font-serif text-2xl text-[#1a1a1a] mb-6 flex items-center gap-3">
      <span className="w-10 h-10 rounded-full bg-[#8b1a1a]/8 text-[#8b1a1a] flex items-center justify-center bg-[#faf6f0]">{icon}</span>
      <span>{children}</span>
    </h3>
  );
}

function Field({ label, hint, error, className = "", children }: { label: string; hint?: string; error?: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="flex items-baseline justify-between mb-1.5">
        <span className="text-sm font-medium text-[#333]">{label}</span>
        {hint && <span className="text-xs text-[#aaa]">{hint}</span>}
      </span>
      {children}
      {error && <span className="block text-xs text-[#b42318] mt-1.5">{error}</span>}
    </label>
  );
}

const inputCls = (bad: boolean) =>
  `w-full rounded-xl border px-4 py-3 text-[15px] text-[#1a1a1a] bg-white placeholder-[#bbb] focus:outline-none focus:ring-4 transition ${
    bad ? "border-[#b42318] focus:ring-[#b42318]/10" : "border-[#e8ddd0] focus:border-[#8b1a1a]/50 focus:ring-[#8b1a1a]/10"
  }`;

function QtyStepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="inline-flex items-center rounded-full border border-[#e8ddd0] bg-[#faf6f0] p-1">
      <button type="button" onClick={() => onChange(value - 1)} aria-label="Decrease quantity" className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-white hover:bg-[#f0e8dc] flex items-center justify-center text-[#1a1a1a] transition">
        <Minus className="w-3.5 h-3.5" />
      </button>
      <span className="w-8 text-center text-sm font-semibold text-[#1a1a1a]" aria-live="polite">{value}</span>
      <button type="button" onClick={() => onChange(Math.min(100, value + 1))} aria-label="Increase quantity" className="w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-white hover:bg-[#f0e8dc] flex items-center justify-center text-[#1a1a1a] transition">
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function PayOption({ selected, onSelect, icon, title, text }: { selected: boolean; onSelect: () => void; icon: ReactNode; title: string; text: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`text-left rounded-2xl border p-4 transition flex gap-3 ${
        selected ? "border-[#8b1a1a] bg-[#8b1a1a]/5 ring-4 ring-[#8b1a1a]/10" : "border-[#e8ddd0] bg-white hover:border-[#8b1a1a]/40"
      }`}
    >
      <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${selected ? "bg-[#8b1a1a] text-white" : "bg-[#faf6f0] text-[#8b1a1a]"}`}>{icon}</span>
      <span>
        <span className="block font-medium text-[#1a1a1a]">{title}</span>
        <span className="block text-xs text-[#888] mt-0.5">{text}</span>
      </span>
    </button>
  );
}

function PrimaryButton({ children, onClick, disabled, large }: { children: ReactNode; onClick: () => void; disabled?: boolean; large?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#8b1a1a] hover:bg-[#6e1515] text-white font-medium shadow-[0_10px_25px_-10px_rgba(139,26,26,0.6)] transition active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed ${
        large ? "px-7 py-4 text-base" : "px-6 py-3 text-sm"
      }`}
    >
      {children}
    </button>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1.5 text-sm text-[#777] hover:text-[#1a1a1a] transition">
      <ArrowLeft className="w-4 h-4" /> Back
    </button>
  );
}
