"use client";

import { useParams, useRouter } from "next/navigation";
import { AccidentDetailShell } from "@/app/accidents/_components/AccidentDetailShell";
import { AccidentForm } from "@/app/accidents/_components/AccidentForm";
import { EmptyState, PageLoader, useToast } from "@/app/components/ui";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";

export default function EditAccidentPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { currentUser, effectivePermissions } = useAuth();
  const { state, isHydrated, updateAccident } = useInsuranceOps();
  const { showToast } = useToast();
  const accident = state.accidents.find((entry) => entry.id === id);

  return (
    <RoleGuard requiredPermission="accident:edit">
      <AccidentDetailShell accidentId={id}>
        {!isHydrated ? (
          <PageLoader label="Loading accident..." />
        ) : !accident ? (
          <EmptyState
            title="Accident not found"
            description="This accident is missing or you are not authorized to edit it."
          />
        ) : (
          <AccidentForm
            state={state}
            initialAccident={accident}
            cancelHref={`/accidents/${id}`}
            submit={(payload) => {
              if (!currentUser) {
                return { ok: false, error: "No authenticated user." };
              }
              return updateAccident(
                {
                  accountId: currentUser.id,
                  name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
                  permissions: effectivePermissions,
                },
                id,
                payload
              );
            }}
            onSuccess={() => {
              showToast({
                type: "success",
                title: "Accident updated",
                message: "Incident details were saved.",
              });
              router.push(`/accidents/${id}`);
            }}
          />
        )}
      </AccidentDetailShell>
    </RoleGuard>
  );
}
