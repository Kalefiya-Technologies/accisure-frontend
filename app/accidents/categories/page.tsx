"use client";

import { useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  PageHeader,
  TextInput,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import {
  saveAccidentCategory,
  saveAccidentCategoryActive,
  useAccidentCategories,
} from "../accident-category-store";

function CategoryContent() {
  const catalogue = useAccidentCategories();
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  return (
    <div className="space-y-5">
      <PageHeader
        title="Accident categories"
        description="These choices appear on new accident records. Existing records keep the category they were saved with."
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
          onClick={() => {
            const failure = saveAccidentCategory(name);
            setError(failure ?? "");
            if (!failure) setName("");
          }}
        >
          Add category
        </Button>
      </section>
      <section className={`${panel} divide-y divide-border`}>
        {catalogue.categories.map((category) => (
          <div
            key={category.name}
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
              onClick={() =>
                setError(saveAccidentCategoryActive(category.name, !category.active) ?? "")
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
    <RoleGuard requiredPermission="role:manage">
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
