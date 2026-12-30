"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { AlertBanner, Button, PageLoader, StatusBadge } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  downloadRecoveryDemandPdf,
  getIncomingRecoveryDemand,
  type IncomingRecoveryDemand,
} from "@/app/lib/recovery-api";

export default function IncomingRecoveryDemandPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [demand, setDemand] = useState<IncomingRecoveryDemand | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void getIncomingRecoveryDemand(id)
      .then((row) => setDemand(row))
      .catch((caught) => setError(nestErrorMessage(caught)))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <RoleGuard requiredPermission="recovery:view">
      <AppShell
        breadcrumbs={[
          { label: "recovery", href: "/operations/recovery" },
          { label: "Incoming demand" },
        ]}
      >
        <div className={`${panel} max-w-2xl space-y-4 p-5`}>
          {loading ? <PageLoader label="Loading incoming demand..." /> : null}
          {error ? <AlertBanner type="error" message={error} /> : null}
          {demand ? (
            <>
              <h1 className="text-xl font-semibold text-midnight">
                Incoming recovery demand
              </h1>
              <p className="text-sm text-navy/70">
                From {demand.senderCompanyName}
              </p>
              <p className="text-sm">Claim {demand.claimReference}</p>
              <p className="text-sm">
                {demand.currency} {demand.amountToRecover}
              </p>
              <StatusBadge status={demand.status} />
              {demand.notes ? (
                <p className="text-sm text-navy/80">{demand.notes}</p>
              ) : null}
              <Button
                size="sm"
                onClick={() => {
                  void downloadRecoveryDemandPdf(demand.id, "incoming")
                    .then((blob) => {
                      const url = URL.createObjectURL(blob);
                      window.open(url, "_blank", "noopener,noreferrer");
                    })
                    .catch((caught) => setError(nestErrorMessage(caught)));
                }}
              >
                Download demand PDF
              </Button>
            </>
          ) : null}
          <Button
            variant="outline"
            onClick={() => router.push("/operations/recovery")}
          >
            Back
          </Button>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
