import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  canAccessProtectedApp: vi.fn(),
  auth: {
    currentUser: null as Record<string, unknown> | null,
    isHydrated: true,
    hasPermission: vi.fn(),
  },
}));

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  const useEffect = (effect: () => void) => effect();
  return {
    ...actual,
    default: { ...actual, useEffect },
    useEffect,
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("@/app/context/AuthContext", () => ({
  useAuth: () => mocks.auth,
}));

vi.mock("@/app/lib/auth-core", () => ({
  canAccessProtectedApp: mocks.canAccessProtectedApp,
}));

vi.mock("@/app/components/ui", () => ({
  PageLoader: () => null,
}));

import { RoleGuard } from "./RoleGuard";

const activeUser = {
  id: "USR-1001",
  status: "Active",
  emailVerified: true,
};

describe("RoleGuard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.currentUser = activeUser;
    mocks.auth.isHydrated = true;
    mocks.auth.hasPermission.mockReturnValue(true);
    mocks.canAccessProtectedApp.mockReturnValue({ ok: true });
  });

  it("waits for hydration before checking access", () => {
    mocks.auth.isHydrated = false;

    RoleGuard({ children: "portal" });

    expect(mocks.canAccessProtectedApp).not.toHaveBeenCalled();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("redirects an unauthenticated visitor to login", () => {
    mocks.auth.currentUser = null;

    RoleGuard({ children: "portal" });

    expect(mocks.replace).toHaveBeenCalledWith("/login");
    expect(mocks.canAccessProtectedApp).not.toHaveBeenCalled();
  });

  it("delegates account access decisions to auth-core", () => {
    RoleGuard({ children: "portal" });

    expect(mocks.canAccessProtectedApp).toHaveBeenCalledWith(activeUser);
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("uses the auth-core redirect before checking permissions", () => {
    mocks.canAccessProtectedApp.mockReturnValue({
      ok: false,
      redirectTo: "/verify-otp",
    });
    mocks.auth.hasPermission.mockReturnValue(false);

    RoleGuard({ requiredPermission: "dashboard:view", children: "portal" });

    expect(mocks.replace).toHaveBeenCalledTimes(1);
    expect(mocks.replace).toHaveBeenCalledWith("/verify-otp");
    expect(mocks.auth.hasPermission).not.toHaveBeenCalled();
  });

  it("routes suspended users to login with suspended state", () => {
    mocks.auth.currentUser = { ...activeUser, status: "Suspended" };
    mocks.canAccessProtectedApp.mockReturnValue({
      ok: false,
      redirectTo: "/login",
    });

    RoleGuard({ requiredPermission: "dashboard:view", children: "portal" });

    expect(mocks.replace).toHaveBeenCalledWith("/login?state=suspended");
  });

  it("redirects a user missing the required permission to forbidden", () => {
    mocks.auth.hasPermission.mockReturnValue(false);

    RoleGuard({ requiredPermission: "dashboard:view", children: "portal" });

    expect(mocks.replace).toHaveBeenCalledWith("/403");
  });
});
