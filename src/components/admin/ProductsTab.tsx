import { useState } from "react";
import { Eye, EyeOff, ImagePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { formatAED, supabase, type Product } from "../../lib/supabase";
import { EggIcon } from "../EggIcon";
import { Empty, inputCls } from "./ui";

export function ProductsTab({ products, onChanged }: { products: Product[]; onChanged: () => void }) {
  const [editing, setEditing] = useState<Product | "new" | null>(null);

  const toggleActive = async (p: Product) => {
    await supabase.from("products").update({ is_active: !p.is_active }).eq("id", p.id);
    onChanged();
  };

  const remove = async (p: Product) => {
    if (!confirm(`Delete "${p.name}"? Past orders keep their own copy of the name and price.`)) return;
    const { error } = await supabase.from("products").delete().eq("id", p.id);
    if (error) alert(error.message);
    onChanged();
  };

  return (
    <>
      <div className="flex items-center justify-between mb-5">
      <p className="mb-4 text-sm text-[#555]">The storefront uses the main Admin panel catalogue. Manage website products under Products &amp; stock in the main Admin panel.</p>
        <p className="text-sm text-[#777]">
          {products.length} products · {products.filter((p) => p.is_active).length} marked active in the legacy catalogue
        </p>
        <button onClick={() => setEditing("new")} className="inline-flex items-center gap-1.5 bg-[#8b1a1a] hover:bg-[#6e1515] text-white text-sm px-4 py-2.5 rounded-full">
          <Plus className="w-4 h-4" /> Add product
        </button>
      </div>

      {products.length === 0 ? (
        <Empty>No products yet. Add your first one.</Empty>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {products.map((p) => (
            <div key={p.id} className={`bg-white rounded-2xl border border-[#ece4d8] overflow-hidden ${p.is_active ? "" : "opacity-70"}`}>
              <div className="aspect-[4/3] bg-[#f5efe6] relative flex items-center justify-center">
                {p.image_url ? <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" /> : <EggIcon className="w-14 h-14 text-[#d4c3b3]" />}
                <span className={`absolute top-3 left-3 text-[11px] px-2.5 py-1 rounded-full ${p.is_active ? "bg-emerald-600 text-white" : "bg-black/60 text-white"}`}>
                  {p.is_active ? "Visible" : "Hidden"}
                </span>
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-[#1a1a1a] truncate">{p.name}</p>
                    {p.name_ar && <p className="text-sm text-[#777] truncate" dir="rtl">{p.name_ar}</p>}
                    <p className="text-xs text-[#aaa] mt-1">SKU {p.sku} · {p.pieces_per_carton} pcs</p>
                  </div>
                  <p className="font-semibold text-[#8b1a1a] shrink-0">{formatAED(p.unit_price_b2c)}</p>
                </div>
                <div className="flex gap-2 mt-4">
                  <button onClick={() => setEditing(p)} className="flex-1 inline-flex items-center justify-center gap-1.5 text-sm py-2 rounded-xl border border-[#e8ddd0] hover:bg-[#faf6f0]">
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button onClick={() => toggleActive(p)} title={p.is_active ? "Hide from website" : "Show on website"} className="w-10 inline-flex items-center justify-center rounded-xl border border-[#e8ddd0] hover:bg-[#faf6f0]">
                    {p.is_active ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                  <button onClick={() => remove(p)} title="Delete" className="w-10 inline-flex items-center justify-center rounded-xl border border-[#e8ddd0] hover:bg-red-50 text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <ProductEditor
          product={editing === "new" ? null : editing}
          nextSort={(products.at(-1)?.sort_order ?? 0) + 1}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            onChanged();
          }}
        />
      )}
    </>
  );
}

function ProductEditor({ product, nextSort, onClose, onSaved }: { product: Product | null; nextSort: number; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    name: product?.name ?? "",
    name_ar: product?.name_ar ?? "",
    description: product?.description ?? "",
    sku: product?.sku ?? "",
    price: product?.unit_price_b2c != null ? String(product.unit_price_b2c) : "",
    pieces: String(product?.pieces_per_carton ?? 30),
    sort: String(product?.sort_order ?? nextSort),
    active: product?.is_active ?? true,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [preview, setPreview] = useState(product?.image_url ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (k: keyof typeof f) => (v: string | boolean) => setF((s) => ({ ...s, [k]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      let image_url = product?.image_url ?? null;
      if (imageFile) {
        const ext = imageFile.name.split(".").pop() || "jpg";
        const path = `${crypto.randomUUID()}.${ext}`;
        const { error: up } = await supabase.storage.from("product-images").upload(path, imageFile, { upsert: false, contentType: imageFile.type });
        if (up) throw up;
        image_url = supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl;
      }
      const payload = {
        name: f.name.trim(),
        name_ar: f.name_ar.trim() || null,
        description: f.description.trim() || null,
        sku: f.sku.trim(),
        unit_price_b2c: Number(f.price),
        pieces_per_carton: Number(f.pieces) || 30,
        sort_order: Number(f.sort) || 0,
        is_active: f.active,
        image_url,
      };
      const { error: db } = product
        ? await supabase.from("products").update(payload).eq("id", product.id)
        : await supabase.from("products").insert(payload);
      if (db) throw db;
      onSaved();
    } catch (err) {
      setError(err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <form onSubmit={save} className="relative bg-white rounded-3xl w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-2xl">
        <header className="sticky top-0 bg-white px-6 py-4 border-b border-[#f2ece2] flex items-center justify-between">
          <h3 className="font-serif text-2xl text-[#1a1a1a]">{product ? "Edit product" : "New product"}</h3>
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-full hover:bg-[#f2ece2] flex items-center justify-center" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </header>
        <div className="p-6 space-y-4">
          <label className="block">
            <span className="block text-xs font-medium text-[#555] mb-1.5">Photo</span>
            <div className="relative aspect-[16/9] rounded-2xl bg-[#f5efe6] overflow-hidden flex items-center justify-center border border-dashed border-[#e0d4c4] cursor-pointer hover:border-[#8b1a1a]/40">
              {preview ? <img src={preview} alt="" className="w-full h-full object-cover" /> : <span className="flex flex-col items-center text-xs text-[#aaa]"><ImagePlus className="w-7 h-7 mb-1" /> Click to upload</span>}
              <input
                type="file"
                accept="image/*"
                className="absolute inset-0 opacity-0 cursor-pointer"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setImageFile(file);
                  setPreview(URL.createObjectURL(file));
                }}
              />
            </div>
          </label>
          <div className="grid sm:grid-cols-2 gap-4">
            <Labeled label="Name (English)"><input required value={f.name} onChange={(e) => set("name")(e.target.value)} className={inputCls} /></Labeled>
            <Labeled label="Name (Arabic)"><input dir="rtl" value={f.name_ar} onChange={(e) => set("name_ar")(e.target.value)} className={inputCls} /></Labeled>
          </div>
          <Labeled label="Short description"><textarea rows={2} value={f.description} onChange={(e) => set("description")(e.target.value)} className={`${inputCls} resize-none`} /></Labeled>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Labeled label="Price (AED)"><input required type="number" step="0.01" min="0" value={f.price} onChange={(e) => set("price")(e.target.value)} className={inputCls} /></Labeled>
            <Labeled label="Pieces"><input required type="number" min="1" value={f.pieces} onChange={(e) => set("pieces")(e.target.value)} className={inputCls} /></Labeled>
            <Labeled label="SKU"><input required value={f.sku} onChange={(e) => set("sku")(e.target.value)} className={inputCls} /></Labeled>
            <Labeled label="Sort order"><input type="number" value={f.sort} onChange={(e) => set("sort")(e.target.value)} className={inputCls} /></Labeled>
          </div>
          <label className="flex items-center gap-3 text-sm text-[#333] bg-[#faf6f0] rounded-xl px-4 py-3">
            <input type="checkbox" checked={f.active} onChange={(e) => set("active")(e.target.checked)} className="w-4 h-4 accent-[#8b1a1a]" />
            Visible on the website
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
        <footer className="sticky bottom-0 bg-white px-6 py-4 border-t border-[#f2ece2] flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-full text-sm text-[#555] hover:bg-[#f2ece2]">Cancel</button>
          <button type="submit" disabled={saving} className="px-6 py-2.5 rounded-full text-sm bg-[#8b1a1a] hover:bg-[#6e1515] text-white disabled:opacity-60">
            {saving ? "Saving…" : "Save product"}
          </button>
        </footer>
      </form>
    </div>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-[#555] mb-1.5">{label}</span>
      {children}
    </label>
  );
}
