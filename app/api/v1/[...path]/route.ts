const HOP_BY_HOP_HEADERS = [
  "connection",
  "content-encoding",
  "content-length",
  "host",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
];

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function proxyToBackend(request: Request, context: RouteContext) {
  const backend =
    (process.env.BACKEND_API_URL ?? "").replace(/\/$/, "") ||
    (process.env.VERCEL ? "https://accisure-backend.onrender.com" : "");
  if (!backend) {
    return Response.json(
      { code: "BACKEND_UNAVAILABLE", message: "Backend service is not configured." },
      { status: 503 },
    );
  }

  try {
    const { path } = await context.params;
    const incomingUrl = new URL(request.url);
    const encodedPath = path.map(encodeURIComponent).join("/");
    const targetUrl = `${backend}/api/v1/${encodedPath}${incomingUrl.search}`;
    const headers = new Headers(request.headers);
    for (const header of HOP_BY_HOP_HEADERS) headers.delete(header);

    const hasBody = request.method !== "GET" && request.method !== "HEAD";
    const upstream = await fetch(targetUrl, {
      method: request.method,
      headers,
      ...(hasBody ? { body: await request.arrayBuffer() } : {}),
      cache: "no-store",
      signal: request.signal,
    });

    if (upstream.headers.get("x-render-routing") === "no-server") {
      return Response.json(
        { code: "BACKEND_UNAVAILABLE", message: "Backend service is not running." },
        { status: 503 },
      );
    }

    const responseHeaders = new Headers(upstream.headers);
    for (const header of HOP_BY_HOP_HEADERS) responseHeaders.delete(header);
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch {
    return Response.json(
      { code: "BACKEND_UNAVAILABLE", message: "Backend service is unavailable." },
      { status: 503 },
    );
  }
}

export const GET = proxyToBackend;
export const HEAD = proxyToBackend;
export const POST = proxyToBackend;
export const PUT = proxyToBackend;
export const PATCH = proxyToBackend;
export const DELETE = proxyToBackend;
export const OPTIONS = proxyToBackend;