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
      className="overflow-x-auto border-b border-slate-300"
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
                    ? "border-slate-900 text-slate-950"
                    : "border-transparent text-slate-600 hover:border-slate-400 hover:text-slate-900"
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
