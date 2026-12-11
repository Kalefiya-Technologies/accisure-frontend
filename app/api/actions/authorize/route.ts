import { NextRequest } from "next/server";

const ACTION_PERMISSION_MAP: Record<string, string> = {
  // System Administrator
  "qa-create-user": "user:manage",
  "qa-manage-roles": "role:manage",
  "qa-manage-permissions": "role:manage",
  // Insurance Officer / Customer
  "qa-register-customer": "customer:view",
  "qa-view-claims": "claim:view",
  "qa-review-pending-claims": "claim:review",
  "qa-new-claim": "claim:create",
  // Surveyor
  "qa-start-assessment": "assessment:view",
  "qa-review-ai-results": "assessment:review",
  "qa-submit-assessment-report": "assessment:review",
  // Claims Fraud Investigator
  "qa-view-flagged-claims": "investigation:view",
  "qa-start-investigation": "investigation:manage",
  "qa-submit-investigation-report": "investigation:manage",
  // Garage Manager
  "qa-view-assignments": "repair:manage",
  "qa-submit-quotation": "quotation:manage",
  "qa-update-repair-progress": "repair:manage",
  // Payment Administrator
  "qa-view-settlements": "payment:view",
  "qa-process-payment": "payment:process",
  "qa-view-transactions": "payment:view",
};

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as {
    userId?: string;
    actionId?: string;
    permissions?: string[];
  };

  if (!body.userId || !body.actionId || !Array.isArray(body.permissions)) {
    return Response.json(
      { error: "Authorized user session and action ID are required." },
      { status: 401 }
    );
  }

  const externalBackend = (process.env.BACKEND_API_URL ?? "").replace(/\/$/, "");
  if (externalBackend) {
    const upstream = await fetch(`${externalBackend}/api/actions/authorize`, {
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

  const requiredPerm = ACTION_PERMISSION_MAP[body.actionId];
  if (!requiredPerm) {
    return Response.json(
      { authorized: false, error: "Unknown quick action." },
      { status: 404 }
    );
  }

  const permSet = new Set(body.permissions);
  if (!permSet.has(requiredPerm)) {
    return Response.json(
      {
        authorized: false,
        error: "You do not have permission to execute this operation.",
      },
      { status: 403 }
    );
  }

  return Response.json({
    authorized: true,
    actionId: body.actionId,
    requiredPermission: requiredPerm,
  });
}
