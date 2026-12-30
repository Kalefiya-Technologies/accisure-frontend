import { describe, expect, it } from "vitest";
import { createInsuranceOpsTestSeed as createInsuranceOpsSeed } from "@/app/lib/insurance-ops-test-seed";
import {
  buildCustomerListRows,
  customerVerificationHref,
  filterCustomerListRows,
  sortCustomerListRows,
} from "./customer-list-core";

describe("customer list helpers", () => {
  it("derives vehicle, policy, and claim counts from store relations", () => {
    const state = createInsuranceOpsSeed();

    const rows = buildCustomerListRows(state);
    const maya = rows.find((row) => row.customer.id === "customer-demo-001");
    const jonah = rows.find((row) => row.customer.id === "customer-demo-002");

    expect(maya?.counts).toEqual({ vehicles: 1, policies: 1, claims: 0 });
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

  it("builds the dedicated customer verification route", () => {
    expect(customerVerificationHref("customer-demo-002")).toBe(
      "/customers/customer-demo-002/verification"
    );
  });

  it("sorts the complete filtered result before a page is sliced", () => {
    const rows = buildCustomerListRows(createInsuranceOpsSeed());
    const expandedRows = Array.from({ length: 10 }, (_, index) => ({
      ...rows[index % rows.length],
      customer: {
        ...rows[index % rows.length].customer,
        id: `customer-${String(10 - index).padStart(2, "0")}`,
      },
    }));

    const firstPage = sortCustomerListRows(
      expandedRows,
      (row) => row.customer.id,
      "asc"
    ).slice(0, 8);

    expect(firstPage.map((row) => row.customer.id)).toEqual([
      "customer-01",
      "customer-02",
      "customer-03",
      "customer-04",
      "customer-05",
      "customer-06",
      "customer-07",
      "customer-08",
    ]);
  });
});
