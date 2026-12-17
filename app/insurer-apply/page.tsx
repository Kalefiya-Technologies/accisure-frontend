import { Suspense } from "react";
import { LoadingSpinner } from "@/app/components/ui";
import { InsurerApplyClient } from "./InsurerApplyClient";

export default function InsurerApplyPage() {
  return (
    <Suspense fallback={<LoadingSpinner label="Loading application..." />}>
      <InsurerApplyClient />
    </Suspense>
  );
}
