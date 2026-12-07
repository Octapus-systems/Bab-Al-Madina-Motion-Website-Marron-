export async function forwardStorefront(path: "catalog" | "orders", request: Request) {
  const origin = process.env.ADMIN_API_ORIGIN;
  const key = process.env.WEBSITE_API_KEY;
  if (!origin || !key) {
    return Response.json({ error: "The store is temporarily unavailable." }, { status: 503 });
  }

  try {
    const response = await fetch(new URL(`/api/public/${path}`, origin), {
      method: request.method,
      headers: { ...(path === "orders" && request.headers.has("authorization") ? { Authorization: request.headers.get("authorization")! } : {}), "x-api-key": key, "content-type": "application/json" },
      body: request.method === "POST" ? await request.text() : undefined,
      signal: AbortSignal.timeout(10000),
    });
    if (response.status >= 500) {
      return Response.json(
        { error: "The store is temporarily unavailable. Please try again." },
        { status: 503 },
      );
    }
    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": path === "catalog" && response.ok ? "public, max-age=0, s-maxage=20" : "no-store",
      },
    });
  } catch {
    return Response.json(
      { error: "The store is temporarily unavailable. Please try again." },
      { status: 503 },
    );
  }
}
