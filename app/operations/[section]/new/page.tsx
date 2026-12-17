"use client";

import { useParams } from "next/navigation";
import { WorkflowCreateForm } from "@/app/operations/_components/WorkflowCreateForm";

export default function WorkflowNewPage() {
  const { section } = useParams<{ section: string }>();
  return <WorkflowCreateForm section={section} />;
}
