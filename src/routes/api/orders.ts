import { createFileRoute } from "@tanstack/react-router";
import { forwardStorefront } from "../../lib/storefront.server";

export const Route = createFileRoute("/api/orders")({
  server: { handlers: { GET: ({ request }) => forwardStorefront("orders", request), POST: ({ request }) => forwardStorefront("orders", request) } },
});
