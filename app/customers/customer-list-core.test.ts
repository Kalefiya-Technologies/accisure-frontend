import { describe, expect, it } from "vitest";
import { createInsuranceOpsSeed } from "@/app/lib/insurance-ops-seed";
import {
  buildCustomerListRows,
  filterCustomerListRows,
} from "./customer-list-core";

describe("customer list helpers", () => {
  it("derives vehicle, policy, and claim counts from store relations", () => {
    const state = createInsuranceOpsSeed();

    const rows = buildCustomerListRows(state);
    const maya = rows.find((row) => row.customer.id === "customer-demo-001");
    const jonah = rows.find((row) => row.customer.id === "customer-demo-002");

    expect(maya?.counts).toEqual({ vehicles: 1, policies: 1, claims: 1 });
    expect(jonah?.counts).toEqual({ vehicles: 1, policies: 0, claims: 0 });
  });

  it("searches identification numbers and applies all customer filters", () => {
    const rows = buildCustomerListRows(createInsuranceOpsSeed());

    expect(
      filterCustomerListRows(rows, {
        query: "nid-acc-1002",
        verificationStatus: "Pending review",
        accountStatus: "Active",
        region: "North",
        city: "Riverton",
      }).map((row) => row.customer.id)
    ).toEqual(["customer-demo-002"]);

    expect(
      filterCustomerListRows(rows, {
        query: "nid-acc-1002",
        verificationStatus: "Verified",
        accountStatus: "All",
        region: "All",
        city: "All",
      })
    ).toEqual([]);
  });
});
