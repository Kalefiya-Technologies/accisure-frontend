"use client";

import { useMemo } from "react";
import { useAuth } from "@/app/context/AuthContext";
import {
  scopeOpsStateForInsurer,
  staffInsurerId,
} from "@/app/lib/insurer-scope";
import type { InsuranceOpsState } from "@/app/lib/insurance-ops-types";

export function useStaffInsurerScope(): string | undefined {
  const { currentUser } = useAuth();
  if (!currentUser) return undefined;
  return staffInsurerId({
    accountId: currentUser.id,
    insurerId: currentUser.insurerId,
    roles: currentUser.roles,
  });
}

export function useScopedOpsState(state: InsuranceOpsState): InsuranceOpsState {
  const insurerScope = useStaffInsurerScope();
  return useMemo(
    () => scopeOpsStateForInsurer(state, insurerScope),
    [state, insurerScope]
  );
}
