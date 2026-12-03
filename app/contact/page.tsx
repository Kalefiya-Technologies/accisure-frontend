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

const TOPIC_OPTIONS = [
  { value: "Policy & Coverage Inquiry", label: "Policy & Coverage Inquiry" },
  { value: "Active Claim Assistance", label: "Active Claim Assistance" },
  { value: "Partner Garage Onboarding", label: "Partner Garage Onboarding" },
  { value: "Fleet & Commercial Plans", label: "Fleet & Commercial Plans" },
  { value: "Technical Account Support", label: "Technical Account Support" },
];

export default function ContactPage() {
  const { showToast } = useToast();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState("Policy & Coverage Inquiry");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function handleSubmit(e: React.FormEvent) {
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
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitted(true);
    showToast({
      type: "success",
      title: "Message sent to AcciSure Support",
      message: "A specialist will respond within 2 business hours.",
    });
    setFullName("");
    setEmail("");
    setPhone("");
    setMessage("");
  }

  return (
    <PublicLayout>
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            Contact AcciSure
          </p>
          <h1 className="mt-4 font-display text-4xl tracking-tight text-navy sm:text-5xl lg:text-6xl">
            Direct support from claims specialists.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-navy/75">
            Need help with an active claim, coverage options, or partner garage
            onboarding? Reach our support center 24/7 or send a direct inquiry
            below.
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
                  24/7 Claims &amp; Roadside Hotline
                </dt>
                <dd className="mt-2">
                  <p className="font-mono text-lg font-semibold text-navy">
                    +1 (800) 555-0194
                  </p>
                  <p className="mt-1 text-sm text-navy/65">
                    Immediate incident triage and emergency tow dispatch.
                  </p>
                </dd>
              </div>

              <div className="py-6">
                <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                  General &amp; Partner Inquiries
                </dt>
                <dd className="mt-2">
                  <p className="font-mono text-lg font-semibold text-navy">
                    claims@accisure.com
                  </p>
                  <p className="mt-1 text-sm text-navy/65">
                    Dedicated garage &amp; fleet onboarding desk.
                  </p>
                </dd>
              </div>

              <div className="py-6">
                <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                  Corporate Headquarters
                </dt>
                <dd className="mt-2">
                  <p className="text-base font-medium text-navy">
                    400 Harbor View Plaza, Suite 900
                  </p>
                  <p className="mt-1 text-sm text-navy/65">
                    Office hours: Mon – Fri, 8:00 AM – 7:00 PM
                  </p>
                </dd>
              </div>
            </dl>

            <p className="mt-6 border-l-2 border-accent pl-4 text-sm leading-relaxed text-navy/75">
              Every inquiry logged through this form receives a tracked
              reference ticket and a specialist response within two business
              hours.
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

            {submitted && (
              <div className="mt-5">
                <AlertBanner
                  type="success"
                  title="Inquiry received"
                  message="Thank you for contacting AcciSure. A specialist will reply to your email shortly."
                  onDismiss={() => setSubmitted(false)}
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
                placeholder="Tell us how we can assist with your policy, claim, or garage inquiry..."
                error={errors.message}
              />

              <div className="flex items-center justify-end pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  leftIcon={<Send className="h-4 w-4" />}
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
