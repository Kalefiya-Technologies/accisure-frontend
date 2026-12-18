import { NextRequest } from "next/server";

/**
 * Legacy BFF stub. When Nest auth is on, the browser loads notifications via
 * JWT from GET /api/v1/notifications — do not proxy to /api/notifications
 * (that Nest path does not exist and previously hung the Refresh button).
 */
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

  return Response.json({ notifications: [] });
}
