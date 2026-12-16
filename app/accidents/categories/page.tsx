"use client";

import { useEffect, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  PageHeader,
  TextInput,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useCompanyApiSession } from "@/app/lib/use-company-api-session";
import {
  saveAccidentCategory,
  saveAccidentCategoryActive,
  syncAccidentCategoriesFromServer,
  useAccidentCategories,
} from "../accident-category-store";

function CategoryContent() {
  const catalogue = useAccidentCategories();
  const apiMode = useCompanyApiSession();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!apiMode) return;
    void syncAccidentCategoriesFromServer().then((failure) => setError(failure ?? ""));
  }, [apiMode]);

  async function save(change: () => Promise<string | undefined>) {
    setSaving(true);
    const failure = await change();
    setSaving(false);
    setError(failure ?? "");
    return !failure;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Accident categories"
        description="These choices appear on new accident reports for your company. Existing reports keep the category they were saved with."
      />
      {error ? <AlertBanner type="error" message={error} /> : null}
      <section className={`${panel} grid gap-3 p-4 md:grid-cols-[1fr_auto] md:items-end`}>
        <TextInput
          label="New category"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Button
          variant="primary"
          loading={saving}
          onClick={async () => {
            if (await save(() => saveAccidentCategory(name))) setName("");
          }}
        >
          Add category
        </Button>
      </section>
      <section className={`${panel} divide-y divide-border`}>
        {catalogue.categories.map((category) => (
          <div
            key={category.id ?? category.name}
            className="flex flex-wrap items-center justify-between gap-3 p-4"
          >
            <div>
              <p className="text-sm font-semibold text-midnight">{category.name}</p>
              <p className="text-xs text-navy/60">
                {category.active ? "Available on new reports" : "Hidden from new reports"}
              </p>
            </div>
            <Button
              variant="outline"
              disabled={saving}
              onClick={() =>
                void save(() =>
                  saveAccidentCategoryActive(category.name, !category.active)
                )
              }
            >
              {category.active ? "Hide" : "Show"}
            </Button>
          </div>
        ))}
      </section>
    </div>
  );
}

export default function AccidentCategoriesPage() {
  return (
    <RoleGuard requiredPermission="accident-category:manage">
      <AppShell
        breadcrumbs={[
          { label: "Accidents", href: "/accidents" },
          { label: "Categories" },
        ]}
      >
        <CategoryContent />
      </AppShell>
    </RoleGuard>
  );
}
