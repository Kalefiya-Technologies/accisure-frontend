import { beforeEach, expect, test, vi } from "vitest";

const nest = vi.hoisted(() => ({ nestFetch: vi.fn() }));

vi.mock("@/app/lib/nest-fetch", () => nest);

import {
  COMPANY_STAFF_ROLES,
  inviteCompanyUser,
  listCompanyUsers,
  roleLabel,
} from "./company-users-api";

beforeEach(() => vi.clearAllMocks());

test("lists the company's users", async () => {
  nest.nestFetch.mockResolvedValue([]);

  await expect(listCompanyUsers()).resolves.toEqual([]);
  expect(nest.nestFetch).toHaveBeenCalledWith("/api/v1/company/users");
});

test("invites with trimmed contact details and the chosen roles only", async () => {
  nest.nestFetch.mockResolvedValue({ userId: "user-1" });

  await expect(
    inviteCompanyUser({
      email: "  officer@example.com ",
      phone: " ",
      roles: ["INSURANCE_OFFICER", "UNDERWRITER"],
    })
  ).resolves.toEqual({ userId: "user-1" });

  const [path, init] = nest.nestFetch.mock.calls[0];
  expect(path).toBe("/api/v1/company/users/invite");
  expect(init.method).toBe("POST");
  expect(JSON.parse(init.body)).toEqual({
    email: "officer@example.com",
    roles: ["INSURANCE_OFFICER", "UNDERWRITER"],
  });
});

test("labels the invitable roles and keeps legacy staff readable", () => {
  expect(COMPANY_STAFF_ROLES.map((role) => role.code)).not.toContain("VEHICLE_OWNER");
  expect(COMPANY_STAFF_ROLES.map((role) => role.code)).not.toContain("COMPANY_STAFF");
  expect(roleLabel("UNDERWRITER")).toBe("Underwriter");
  expect(roleLabel("COMPANY_STAFF")).toBe("Company staff");
});
