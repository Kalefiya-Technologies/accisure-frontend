import { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as {
    userId?: string;
    permissions?: string[];
  };

  if (!body.userId || !Array.isArray(body.permissions)) {
    return Response.json(
      { error: "Authorized user session is required." },
      { status: 401 }
    );
  }

  const externalBackend = (process.env.BACKEND_API_URL ?? "").replace(/\/$/, "");
  if (externalBackend) {
    const upstream = await fetch(`${externalBackend}/api/notifications`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-User-Id": body.userId,
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: {
        "Content-Type":
          upstream.headers.get("Content-Type") ?? "application/json",
      },
    });
  }

  return Response.json({ notifications: [] });
}
