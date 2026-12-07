import { createFileRoute } from "@tanstack/react-router";
import { forwardStorefront } from "../../lib/storefront.server";

export const Route = createFileRoute("/api/catalog")({
  server: { handlers: { GET: ({ request }) => forwardStorefront("catalog", request) } },
});
