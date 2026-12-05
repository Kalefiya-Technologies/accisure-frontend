"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  buildCustomerTabItems,
  isCustomerTabActive,
} from "@/app/customers/customer-detail-core";
import { focusRing } from "@/app/components/ui/styles";

export function CustomerTabs({ customerId }: { customerId: string }) {
  const pathname = usePathname();
  const tabs = buildCustomerTabItems(customerId);
  const overviewHref = tabs[0].href;

  return (
    <nav
      aria-label="Customer details"
      className="overflow-x-auto border-b border-border"
    >
      <ul className="flex min-w-max gap-1">
        {tabs.map((tab) => {
          const active = isCustomerTabActive(
            pathname,
            tab.href,
            overviewHref
          );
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
