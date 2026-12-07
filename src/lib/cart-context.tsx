import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
type Product = {
  id: string;
  name: string;
  description: string;
  image_url: string;
  eggs_per_tray: number | null;
  price: number;
};

type DeliveryZone = { id: string; name: string; areas: string; delivery_charge: number };
type Catalogue = {
  products: Product[];
  zones: DeliveryZone[];
  ordering_open: boolean;
  delivery_date: string;
};

type CartLine = { product: Product; quantity: number };

type CartContextValue = {
  products: Product[];
  productsLoading: boolean;
  catalogue: Catalogue | null;
  productsError: boolean;
  cart: Record<string, number>;
  cartLines: CartLine[];
  cartCount: number;
  subtotal: number;
  addToCart: (productId: string) => void;
  removeFromCart: (productId: string) => void;
  setQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [productsError, setProductsError] = useState(false);
  const products = useMemo(() => catalogue?.products ?? [], [catalogue]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [cart, setCart] = useState<Record<string, number>>({});

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/catalog", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load catalogue");
        const data: Catalogue = await response.json();
        if (!controller.signal.aborted) setCatalogue(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setProductsError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setProductsLoading(false);
      });
    return () => controller.abort();
  }, []);

  const addToCart = (productId: string) => {
    setCart((prev) => ({ ...prev, [productId]: (prev[productId] ?? 0) + 1 }));
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  };

  const setQuantity = (productId: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) {
        const next = { ...prev };
        delete next[productId];
        return next;
      }
      return { ...prev, [productId]: quantity };
    });
  };

  const clearCart = () => setCart({});

  const cartLines = useMemo<CartLine[]>(
    () =>
      Object.entries(cart)
        .map(([productId, quantity]) => {
          const product = products.find((p) => p.id === productId);
          return product ? { product, quantity } : null;
        })
        .filter((line): line is CartLine => line !== null),
    [cart, products],
  );

  const cartCount = cartLines.reduce((sum, l) => sum + l.quantity, 0);
  const subtotal = cartLines.reduce((sum, l) => sum + l.quantity * Number(l.product.price), 0);

  return (
    <CartContext.Provider
      value={{ products, productsLoading, productsError, catalogue, cart, cartLines, cartCount, subtotal, addToCart, removeFromCart, setQuantity, clearCart }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
