"use client";

import { useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { PageHeader, PageLoader, useToast } from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { useNotifications } from "@/app/context/NotificationContext";
import { AccidentForm } from "@/app/accidents/_components/AccidentForm";

export default function NewAccidentPage() {
  const router = useRouter();
  const { currentUser, effectivePermissions } = useAuth();
  const { state, isHydrated, createAccident } = useInsuranceOps();
  const { showToast } = useToast();
  const { emitSystemNotification } = useNotifications();

  return (
    <RoleGuard requiredPermission="accident:create">
      <AppShell
        breadcrumbs={[
          { label: "Accidents", href: "/accidents" },
          { label: "Register" },
        ]}
      >
        <div className="space-y-5">
          <PageHeader
            title="Register accident"
            description="Create an accident record on behalf of a registered customer. This is not a claim."
          />
          {!isHydrated ? (
            <PageLoader label="Loading accident form..." />
          ) : (
            <AccidentForm
              state={state}
              cancelHref="/accidents"
              submit={(payload) => {
                if (!currentUser) {
                  return { ok: false, error: "No authenticated user." };
                }
                return createAccident(
                  {
                    accountId: currentUser.id,
                    name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
                    permissions: effectivePermissions,
                  },
                  payload
                );
              }}
              onSuccess={(accidentId) => {
                emitSystemNotification({
                  title: "Accident registered",
                  message: "A new accident record is ready for review.",
                  type: "Update",
                  relatedModule: "accidents",
                  relatedRecord: accidentId,
                  href: `/accidents/${accidentId}`,
                  requiredPermission: "accident:view",
                });
                showToast({
                  type: "success",
                  title: "Accident registered",
                  message: "The accident was created as Submitted.",
                });
                router.push(`/accidents/${accidentId}`);
              }}
            />
          )}
        </div>
      </AppShell>
    </RoleGuard>
  );
}
