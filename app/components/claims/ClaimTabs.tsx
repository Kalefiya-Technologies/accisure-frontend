"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { focusRing } from "@/app/components/ui/styles";
import {
  buildClaimTabItems,
  claimBaseHref,
  isClaimTabActive,
} from "@/app/claims/claim-detail-core";

export function ClaimTabs({
  claimId,
  permissions,
}: {
  claimId: string;
  permissions: string[];
}) {
  const pathname = usePathname();
  const tabs = buildClaimTabItems(claimId, permissions);
  const overviewHref = claimBaseHref(claimId);

  return (
    <nav
      aria-label="Claim details"
      className="overflow-x-auto border-b border-border"
    >
      <ul className="flex min-w-max gap-1">
        {tabs.map((tab) => {
          const active = isClaimTabActive(pathname, tab.href, overviewHref);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium ${focusRing} ${
                  active
                    ? "border-primary text-midnight"
                    : "border-transparent text-navy/70 hover:border-border hover:text-midnight"
                }`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
