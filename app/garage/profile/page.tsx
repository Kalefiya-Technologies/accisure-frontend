"use client";

import { FormEvent, useEffect, useState, useSyncExternalStore } from "react";
import { Button, PageHeader, StatusBadge, TextInput, useToast } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { linkedGarage } from "@/app/lib/garage-portal";
import {
  EMPTY_WORKFLOW,
  readWorkflow,
  saveGarage,
  saveGarageProfile,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "../_components/GarageGuard";

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

export default function GarageProfilePage() {
  const { currentUser } = useAuth();
  const { showToast } = useToast();
  const workflow = useWorkflow();
  const garage = linkedGarage(workflow, currentUser?.id);
  const [form, setForm] = useState({
    name: "",
    city: "",
    region: "",
    phone: "",
    serviceCategories: "",
  });

  useEffect(() => {
    if (!garage) return;
    setForm({
      name: garage.name,
      city: garage.city,
      region: garage.region,
      phone: garage.phone,
      serviceCategories: garage.serviceCategories,
    });
  }, [garage?.id, garage?.name, garage?.city, garage?.region, garage?.phone, garage?.serviceCategories]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!currentUser) return;

    if (garage) {
      const result = await saveGarageProfile(garage.id, form);
      if (!result.ok) {
        showToast({ type: "error", title: "Could not save profile", message: result.error });
        return;
      }
      showToast({ type: "success", title: "Garage profile updated", message: form.name });
      return;
    }

    const result = await saveGarage(currentUser.id, {
      ...form,
      managerAccountId: currentUser.id,
      status: "Pending",
    });
    if (!result.ok) {
      showToast({ type: "error", title: "Could not create profile", message: result.error });
      return;
    }
    showToast({
      type: "success",
      title: "Garage profile created",
      message: "Pending insurer certification before tender awards.",
    });
  }

  return (
    <GarageGuard breadcrumbs={[{ label: "Garage Profile" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Garage Profile"
          description="Maintain your workshop details for insurance-company tender invitations. Profile & Security for your login stays in the top-right menu."
        />

        <form onSubmit={onSubmit} className={`${panel} grid gap-3 p-5 sm:grid-cols-2`}>
          {garage ? (
            <div className="sm:col-span-2">
              <StatusBadge status={garage.status} showDot />
            </div>
          ) : null}
          <TextInput
            label="Garage name"
            value={form.name}
            onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
            required
          />
          <TextInput
            label="Phone"
            value={form.phone}
            onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
            required
          />
          <TextInput
            label="City"
            value={form.city}
            onChange={(event) => setForm((prev) => ({ ...prev, city: event.target.value }))}
            required
          />
          <TextInput
            label="Region"
            value={form.region}
            onChange={(event) => setForm((prev) => ({ ...prev, region: event.target.value }))}
          />
          <div className="sm:col-span-2">
            <TextInput
              label="Service categories"
              value={form.serviceCategories}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, serviceCategories: event.target.value }))
              }
              placeholder="Bodywork, mechanical, electrical"
            />
          </div>
          <div>
            <Button type="submit">{garage ? "Save profile" : "Create garage profile"}</Button>
          </div>
        </form>
      </div>
    </GarageGuard>
  );
}
