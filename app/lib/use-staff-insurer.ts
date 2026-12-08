"use client";

import { useAuth } from "@/app/context/AuthContext";
import { staffInsurerId } from "@/app/lib/insurer-scope";

export function useStaffInsurerScope(): string | undefined {
  const { currentUser } = useAuth();
  if (!currentUser) return undefined;
  return staffInsurerId({
    accountId: currentUser.id,
    insurerId: currentUser.insurerId,
    roles: currentUser.roles,
  });
}
