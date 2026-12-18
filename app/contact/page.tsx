"use client";

import React, { useState } from "react";
import { Send } from "lucide-react";
import { PublicLayout } from "@/app/components/layout/PublicLayout";
import {
  AlertBanner,
  Button,
  SelectDropdown,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { nestSubmitContact, publicErrorMessage } from "@/app/lib/public-api";

const TOPIC_OPTIONS = [
  { value: "Register an insurance company", label: "Register an insurance company" },
  { value: "Company workspace", label: "Company workspace" },
  { value: "Platform support", label: "Platform support" },
];

export default function ContactPage() {
  const { showToast } = useToast();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState("Register an insurance company");
  const [message, setMessage] = useState("");
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!fullName.trim()) nextErrors.fullName = "Full name is required.";
    if (!email.trim()) {
      nextErrors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!message.trim() || message.trim().length < 10) {
      nextErrors.message = "Please enter a message of at least 10 characters.";
    }

    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    try {
      const saved = await nestSubmitContact({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        topic,
        message: message.trim(),
      });
      setSubmittedRef(saved.referenceNumber);
      showToast({
        type: "success",
        title: "Message sent to AcciSure Support",
        message: `Reference ${saved.referenceNumber}. A specialist will respond to your email.`,
      });
      setFullName("");
      setEmail("");
      setPhone("");
      setMessage("");
    } catch (cause) {
      setFormError(publicErrorMessage(cause, "Unable to send the message."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PublicLayout>
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            Contact AcciSure
          </p>
          <h1 className="mt-4 font-display text-4xl tracking-tight text-navy sm:text-5xl lg:text-6xl">
            Contact the AcciSure platform.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-navy/75">
            Ask about registering an insurance company or about your company's
            workspace. Claim decisions stay with the insurance company.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          {/* Contact information */}
          <div className="lg:col-span-5">
            <dl className="divide-y divide-navy/10 border-y border-navy/10">
              <div className="py-6">
                <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                  Platform email
                </dt>
                <dd className="mt-2">
                  <a
                    href="mailto:platform@accisure.com"
                    className="font-mono text-lg font-semibold text-navy transition hover:underline"
                  >
                    platform@accisure.com
                  </a>
                  <p className="mt-1 text-sm text-navy/65">
                    Company registration, workspace access, and platform
                    questions. Claim decisions stay with the insurance company.
                  </p>
                </dd>
              </div>

              <div className="py-6">
                <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                  Contact form
                </dt>
                <dd className="mt-2">
                  <p className="text-base font-medium text-navy">
                    Use the form on this page
                  </p>
                  <p className="mt-1 text-sm text-navy/65">
                    Send an onboarding or support message to the platform team.
                  </p>
                </dd>
              </div>
            </dl>

            <p className="mt-6 border-l-2 border-accent pl-4 text-sm leading-relaxed text-navy/75">
              Messages go to the AcciSure platform team. Responses are handled
              as capacity allows for registered and prospective insurance
              companies.
            </p>
          </div>

          {/* Message form */}
          <div className="rounded-lg border border-navy/10 bg-card p-6 shadow-xs sm:p-8 lg:col-span-7">
            <h2 className="font-display text-3xl tracking-tight text-navy">
              Send us a message
            </h2>
            <p className="mt-2 text-sm text-navy/70">
              Complete the fields below and our support team will route your
              request to the right department.
            </p>

            {formError && (
              <div className="mt-5">
                <AlertBanner
                  type="error"
                  title="Unable to send"
                  message={formError}
                  onDismiss={() => setFormError(null)}
                />
              </div>
            )}

            {submittedRef && (
              <div className="mt-5">
                <AlertBanner
                  type="success"
                  title={`Inquiry received (${submittedRef})`}
                  message="Thank you for contacting AcciSure. Keep this reference number. A specialist will reply to your email shortly."
                  onDismiss={() => setSubmittedRef(null)}
                />
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <TextInput
                  label="Full Name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jordan Patel"
                  error={errors.fullName}
                />
                <TextInput
                  label="Email Address"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jordan@example.com"
                  error={errors.email}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <TextInput
                  label="Phone Number"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 234-5678"
                  helperText="Optional — helpful for urgent claim callbacks"
                />
                <SelectDropdown
                  label="Inquiry Topic"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  options={TOPIC_OPTIONS}
                />
              </div>

              <TextArea
                label="Message"
                required
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tell us about your insurance company or your workspace..."
                error={errors.message}
              />

              <div className="flex items-center justify-end pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  leftIcon={<Send className="h-4 w-4" />}
                  loading={busy}
                >
                  Send Message
                </Button>
              </div>
            </form>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
