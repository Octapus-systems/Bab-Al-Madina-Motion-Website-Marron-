const hostedStorefront = "https://bab-al-madina-storefront.vercel.app";

export async function forwardStorefront(path: "catalog" | "orders", request: Request) {
  const origin = process.env.ADMIN_API_ORIGIN;
  const key = process.env.WEBSITE_API_KEY;
  const host = new URL(request.url).hostname;
  const useHostedStorefront = (!origin || !key) && (host === "babalbaraka.ae" || host === "www.babalbaraka.ae");
  if ((!origin || !key) && !useHostedStorefront) {
    return Response.json({ error: "The store is temporarily unavailable." }, { status: 503 });
  }

  try {
    const target = useHostedStorefront ? `${hostedStorefront}/api/${path}` : new URL(`/api/public/${path}`, origin);
    const headers = new Headers({ "content-type": "application/json" });
    const authorization = request.headers.get("authorization");
    if (path === "orders" && authorization) headers.set("Authorization", authorization);
    if (!useHostedStorefront && key) headers.set("x-api-key", key);
    const response = await fetch(target, {
      method: request.method,
      headers,
      body: request.method === "POST" ? await request.text() : undefined,
      redirect: "error",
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
