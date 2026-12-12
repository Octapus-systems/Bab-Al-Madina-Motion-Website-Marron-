import { useEffect, useRef, useState } from "react";
import { LocateFixed, MapPin } from "lucide-react";
import type { Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";

export type DeliveryPin = { latitude: number; longitude: number };

const DUBAI_CENTER: [number, number] = [25.275, 55.37];

export default function DeliveryMap({ pin, onSave, onCancel }: {
  pin: DeliveryPin | null;
  onSave: (pin: DeliveryPin) => void;
  onCancel: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap>(null);
  const initialPin = useRef(pin);
  const [ready, setReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let disposed = false;
    const initialize = async () => {
      const leaflet = await import("leaflet");
      if (disposed || !container.current) return;
      const saved = initialPin.current;
      const view = leaflet.map(container.current, { scrollWheelZoom: false });
      map.current = view;
      view.setView(saved ? [saved.latitude, saved.longitude] : DUBAI_CENTER, saved ? 17 : 12);
      leaflet.tileLayer(import.meta.env.VITE_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).on("tileerror", () => {
        setMessage("Some map tiles could not load. You can still use your current location or enter your address.");
      }).addTo(view);
      setReady(true);
    };
    void initialize().catch(() => {
      if (!disposed) setMessage("The map could not load. You can continue with your delivery address.");
    });
    return () => {
      disposed = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setMessage("Location is unavailable on this device. Move the map to your delivery address.");
      return;
    }
    const view = map.current;
    if (!view) return;
    setLocating(true);
    setMessage("");
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (map.current !== view) return;
      view.setView([coords.latitude, coords.longitude], 17);
      setLocating(false);
    }, () => {
      if (map.current !== view) return;
      setMessage("We couldn't get your location. Move the map to your delivery address.");
      setLocating(false);
    }, { enableHighAccuracy: true, timeout: 10000 });
  }

  function savePin() {
    const center = map.current?.getCenter().wrap();
    if (!center) return;
    onSave({ latitude: Number(center.lat.toFixed(6)), longitude: Number(center.lng.toFixed(6)) });
  }

  return (
    <div className="mt-3 space-y-3">
      <p className="text-sm text-[#665750]" id="delivery-map-help">Move the map until the pin sits over your building entrance.</p>
      <div className="relative isolate overflow-hidden rounded-xl border border-[#e8ddd0]">
        <div ref={container} role="region" aria-label="Delivery map" aria-describedby="delivery-map-help" className="h-64 bg-[#faf6f0]" />
        {ready && <MapPin aria-hidden="true" size={34} className="pointer-events-none absolute bottom-1/2 left-1/2 z-[450] -translate-x-1/2 fill-white text-[#8b1a1a] drop-shadow" />}
      </div>
      {message && <p role="status" className="text-sm text-[#665750]">{message}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={!ready || locating} onClick={useCurrentLocation} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#e8ddd0] px-4 text-sm disabled:opacity-50">
          <LocateFixed size={16} aria-hidden="true" /> {locating ? "Finding location…" : "Use my location"}
        </button>
        <button type="button" disabled={!ready || locating} onClick={savePin} className="min-h-11 rounded-full bg-[#8b1a1a] px-4 text-sm font-medium text-white disabled:opacity-50">Save pin</button>
        <button type="button" onClick={onCancel} className="min-h-11 px-3 text-sm text-[#665750]">Cancel</button>
      </div>
    </div>
  );
}
