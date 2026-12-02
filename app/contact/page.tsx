"use client";

import React, { useState } from "react";
import {
  Clock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
} from "lucide-react";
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
      <section className="border-b border-navy/10 bg-card">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <MessageSquare className="h-3.5 w-3.5" />
              Contact AcciSure
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl lg:text-5xl">
              Direct support from motor insurance &amp; claims specialists.
            </h1>
            <p className="text-base leading-relaxed text-navy/75">
              Need help with an active claim, coverage options, or partner
              garage onboarding? Reach our support center 24/7 or send a direct
              inquiry below.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Contact Information Cards */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-navy/10 bg-card p-6 shadow-2xs">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
                  <Phone className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-navy">
                    24/7 Claims &amp; Roadside Hotline
                  </h2>
                  <p className="mt-1 font-mono text-sm font-semibold text-primary">
                    +1 (800) 555-0194
                  </p>
                  <p className="mt-1 text-xs text-navy/65">
                    Immediate incident triage and emergency tow dispatch.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-navy/10 bg-card p-6 shadow-2xs">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
                  <Mail className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-navy">
                    General &amp; Partner Inquiries
                  </h2>
                  <p className="mt-1 font-mono text-sm font-semibold text-navy">
                    claims@accisure.com
                  </p>
                  <p className="mt-1 text-xs text-navy/65">
                    Dedicated garage &amp; fleet onboarding desk.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-navy/10 bg-card p-6 shadow-2xs">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success/12 text-success">
                  <MapPin className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-navy">
                    Corporate Headquarters
                  </h2>
                  <p className="mt-1 text-xs font-medium text-navy/85">
                    400 Harbor View Plaza, Suite 900
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-navy/65">
                    <Clock className="h-3.5 w-3.5 text-primary" />
                    Office Hours: Mon – Fri, 8:00 AM – 7:00 PM
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-navy p-6 text-card">
              <div className="flex items-center gap-2 text-xs font-semibold text-success">
                <ShieldCheck className="h-4 w-4" />
                Verified SLA Guarantee
              </div>
              <p className="mt-2 text-xs leading-relaxed text-card/75">
                Every inquiry logged through this form receives a tracked
                reference ticket and a specialist response within two business
                hours.
              </p>
            </div>
          </div>

          {/* Interactive Message Form */}
          <div className="rounded-3xl border border-navy/10 bg-card p-6 shadow-xs sm:p-8 lg:col-span-7">
            <h2 className="text-xl font-bold text-navy">Send us a message</h2>
            <p className="mt-1 text-xs text-navy/70">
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
