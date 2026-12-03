import React, { Suspense } from "react";
import { OperationsSectionClient } from "./OperationsSectionClient";
import { PageLoader } from "@/app/components/ui";

export function generateStaticParams() {
  return [
    { section: "customers" },
    { section: "policies" },
    { section: "accidents" },
    { section: "assessments" },
    { section: "investigations" },
    { section: "garages" },
    { section: "finance" },
    { section: "reports" },
  ];
}

export default async function OperationsSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;

  return (
    <Suspense fallback={<PageLoader label="Loading operational module..." />}>
      <OperationsSectionClient section={section} />
    </Suspense>
  );
}
