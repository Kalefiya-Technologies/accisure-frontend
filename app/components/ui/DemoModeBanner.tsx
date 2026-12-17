"use client";

/** Persistent demo-mode notice for simulated platform workflows. */
export function DemoModeBanner({
  className = "",
}: {
  className?: string;
}) {
  return (
    <div
      role="status"
      className={`rounded-md border border-amber-300/80 bg-amber-50 px-3 py-2 text-xs text-amber-950 ${className}`}
    >
      <span className="font-semibold tracking-wide uppercase">Demo mode</span>
      <span className="mx-2 text-amber-800/50">·</span>
      <span>
        Fictional test data only. Invitation links, approvals, and document
        previews are simulated — no real email or customer documents are sent or
        stored on a server.
      </span>
    </div>
  );
}
