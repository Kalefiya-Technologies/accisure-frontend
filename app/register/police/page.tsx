"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthPageShell } from "@/app/components/auth/AuthPageShell";
import {
  AlertBanner,
  Button,
  PasswordInput,
  TextInput,
  useToast,
} from "@/app/components/ui";
import {
  nestRegisterPoliceOrganization,
  publicErrorMessage,
} from "@/app/lib/public-api";

export default function PoliceOrganizationRegisterPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [stationCode, setStationCode] = useState("");
  const [jurisdiction, setJurisdiction] = useState("");
  const [region, setRegion] = useState("Addis Ababa");
  const [city, setCity] = useState("Addis Ababa");
  const [address, setAddress] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");

  const [adminFirstName, setAdminFirstName] = useState("");
  const [adminLastName, setAdminLastName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await nestRegisterPoliceOrganization({
        name: name.trim(),
        stationCode: stationCode.trim().toUpperCase(),
        jurisdiction: jurisdiction.trim() || undefined,
        region: region.trim() || undefined,
        city: city.trim() || undefined,
        address: address.trim() || undefined,
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim() || undefined,
        adminFirstName: adminFirstName.trim(),
        adminLastName: adminLastName.trim(),
        adminEmail: adminEmail.trim(),
        adminPhone: adminPhone.trim(),
        password,
      });

      showToast({
        type: "success",
        title: "Police station registered",
        message: `${result.organization.name} is ready. Sign in to open your Traffic Police dashboard.`,
      });

      const targetEmail = result.initialAdmin.email ?? adminEmail.trim();
      router.push(
        `/police/login?registered=1&email=${encodeURIComponent(targetEmail)}`
      );
    } catch (caught) {
      setError(
        publicErrorMessage(
          caught,
          "Unable to register the Traffic Police organization."
        )
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthPageShell
      maxWidth="lg"
      backHref="/police/login"
      backLabel="Back to Police Sign In"
    >
      <div className="space-y-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Traffic Police Registration
          </p>
          <h1 className="font-display text-2xl text-navy">
            Register Police Organization
          </h1>
          <p className="text-sm text-navy/65">
            Create your Traffic Police station and station administrator account, then sign in to access your dashboard.
          </p>
        </div>

        {error ? <AlertBanner type="error" message={error} /> : null}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-3 rounded-xl border border-border bg-page/60 p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-navy/70">
              Station Details
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput
                label="Station / Organization Name"
                required
                placeholder="Bole Traffic Police Division"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <TextInput
                label="Station Code"
                required
                placeholder="AA-BOLE-01"
                value={stationCode}
                onChange={(e) => setStationCode(e.target.value.toUpperCase())}
              />
              <TextInput
                label="Jurisdiction"
                placeholder="Bole Sub-City"
                value={jurisdiction}
                onChange={(e) => setJurisdiction(e.target.value)}
              />
              <TextInput
                label="Region"
                placeholder="Addis Ababa"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
              />
              <TextInput
                label="City"
                placeholder="Addis Ababa"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              <TextInput
                label="Station Address"
                placeholder="Bole Road, Woreda 03"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
              <TextInput
                label="Station Contact Email"
                type="email"
                required
                placeholder="station@police.gov.et"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
              <TextInput
                label="Station Contact Phone"
                placeholder="+251116000000"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-border bg-page/60 p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-navy/70">
              Station Administrator Account
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput
                label="First Name"
                required
                value={adminFirstName}
                onChange={(e) => setAdminFirstName(e.target.value)}
              />
              <TextInput
                label="Last Name"
                required
                value={adminLastName}
                onChange={(e) => setAdminLastName(e.target.value)}
              />
              <TextInput
                label="Administrator Email"
                type="email"
                required
                placeholder="officer@police.gov.et"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
              />
              <TextInput
                label="Administrator Phone (+251)"
                required
                placeholder="+251911223344"
                value={adminPhone}
                onChange={(e) => setAdminPhone(e.target.value)}
              />
              <PasswordInput
                label="Password"
                required
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <PasswordInput
                label="Confirm Password"
                required
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            loading={submitting}
          >
            Register Police Organization
          </Button>
        </form>

        <p className="text-center text-xs text-navy/60">
          Already registered?{" "}
          <Link
            href="/police/login"
            className="font-semibold text-primary hover:underline"
          >
            Sign in to Traffic Police Portal
          </Link>
        </p>
      </div>
    </AuthPageShell>
  );
}
