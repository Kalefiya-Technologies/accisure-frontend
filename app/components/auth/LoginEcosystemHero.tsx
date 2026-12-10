"use client";

import React, { useState, type ComponentType } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Building2,
  ClipboardCheck,
  FileText,
  ShieldCheck,
  Users,
  Wrench,
  type LucideProps,
} from "lucide-react";
import { panel } from "@/app/components/ui/styles";

const CAPABILITIES = [
  {
    id: "policy",
    title: "Policy Administration",
    description: "Products, issuance, renewals and portfolio control.",
    icon: ShieldCheck,
  },
  {
    id: "claims",
    title: "Claims Management",
    description: "Intake, assessment, approval and settlement.",
    icon: ClipboardCheck,
  },
  {
    id: "repair",
    title: "Repair Coordination",
    description: "Surveyors, garages, tenders and repair progress.",
    icon: Wrench,
  },
] as const;

const WORKFLOW = [
  { label: "Product", icon: FileText },
  { label: "Policy", icon: ShieldCheck },
  { label: "Accident", icon: ClipboardCheck },
  { label: "Assess", icon: ClipboardCheck },
  { label: "Repair", icon: Wrench },
  { label: "Settle", icon: Building2 },
] as const;

const PARTICIPANTS = [
  { id: "insurers", label: "Insurers", icon: Building2 },
  { id: "surveyors", label: "Surveyors", icon: ClipboardCheck },
  { id: "garages", label: "Garages", icon: Wrench },
  { id: "customers", label: "Customers", icon: Users },
] as const;

export function LoginEcosystemHero() {
  const [activeParticipant, setActiveParticipant] =
    useState<(typeof PARTICIPANTS)[number]["id"]>("insurers");
  const [activeCapability, setActiveCapability] =
    useState<(typeof CAPABILITIES)[number]["id"]>("policy");
  const [activeWorkflow, setActiveWorkflow] = useState(0);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">
          AcciSure
        </p>
        <h2 className="font-display text-3xl leading-tight tracking-tight text-navy sm:text-[2.35rem]">
          Multi-Insurance Digital Platform
        </h2>
        <p className="max-w-xl text-sm leading-relaxed text-navy/75">
          AcciSure provides insurance companies with secure digital workspaces
          for policy administration, claims processing, repair coordination,
          branch management, employee management, and settlement tracking.
        </p>
      </div>

      <section
        aria-label="AcciSure ecosystem"
        className={`relative overflow-hidden p-5 sm:p-6 ${panel}`}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(86,200,232,0.18),transparent_55%),linear-gradient(165deg,rgba(250,251,253,0.98),rgba(232,238,244,0.5))]"
          aria-hidden="true"
        />
        <div className="relative space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
            Connected ecosystem
          </p>
          <EcosystemMap
            activeId={activeParticipant}
            onSelect={setActiveParticipant}
          />
        </div>
      </section>

      <section aria-label="Platform capabilities" className="grid gap-3 sm:grid-cols-3">
        {CAPABILITIES.map((item) => {
          const Icon = item.icon;
          const selected = item.id === activeCapability;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveCapability(item.id)}
              aria-pressed={selected}
              className={`px-4 py-4 text-left transition ${panel} ${
                selected ? "border-cyan/45 ring-1 ring-cyan/30" : "hover:border-navy/25"
              }`}
            >
              <span
                className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-md ${
                  selected ? "bg-navy text-gold" : "bg-mist text-navy"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="block text-sm font-semibold text-navy">{item.title}</span>
              <span className="mt-1 block text-xs leading-relaxed text-navy/65">
                {item.description}
              </span>
            </button>
          );
        })}
      </section>

      <section aria-label="Insurance workflow" className={`p-4 sm:p-5 ${panel}`}>
        <ol className="flex flex-wrap items-center justify-between gap-y-3">
          {WORKFLOW.map((step, index) => {
            const Icon = step.icon;
            const selected = index === activeWorkflow;
            return (
              <li key={step.label} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveWorkflow(index)}
                  aria-pressed={selected}
                  className="inline-flex flex-col items-center gap-1.5"
                >
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-md border transition ${
                      selected
                        ? "border-cyan/50 bg-navy text-gold"
                        : "border-navy/10 bg-page text-navy hover:bg-white"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-[10px] font-semibold text-navy">{step.label}</span>
                </button>
                {index < WORKFLOW.length - 1 ? (
                  <ArrowRight
                    className="mx-0.5 hidden h-3.5 w-3.5 text-navy/30 sm:block"
                    aria-hidden="true"
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

function EcosystemMap({
  activeId,
  onSelect,
}: {
  activeId: (typeof PARTICIPANTS)[number]["id"];
  onSelect: (id: (typeof PARTICIPANTS)[number]["id"]) => void;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-2 py-1">
      <NodeButton
        active={activeId === "insurers"}
        onClick={() => onSelect("insurers")}
        icon={Building2}
        label="Insurers"
      />
      <ArrowDown className="h-4 w-4 text-navy/35" aria-hidden="true" />

      <div className="flex w-full items-center justify-between gap-2">
        <NodeButton
          active={activeId === "surveyors"}
          onClick={() => onSelect("surveyors")}
          icon={ClipboardCheck}
          label="Surveyors"
        />
        <ArrowRight className="hidden h-4 w-4 shrink-0 text-navy/35 sm:block" aria-hidden="true" />
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-navy text-center shadow-sm ring-4 ring-cyan/20 sm:h-[4.5rem] sm:w-[4.5rem]">
          <div>
            <p className="text-[10px] font-bold text-gold sm:text-xs">AcciSure</p>
            <p className="text-[9px] text-white/80">Platform</p>
          </div>
        </div>
        <ArrowLeft className="hidden h-4 w-4 shrink-0 text-navy/35 sm:block" aria-hidden="true" />
        <NodeButton
          active={activeId === "customers"}
          onClick={() => onSelect("customers")}
          icon={Users}
          label="Customers"
        />
      </div>

      <ArrowDown className="h-4 w-4 rotate-0 text-navy/35" aria-hidden="true" />
      <NodeButton
        active={activeId === "garages"}
        onClick={() => onSelect("garages")}
        icon={Wrench}
        label="Garages"
      />
    </div>
  );
}

function NodeButton({
  active,
  onClick,
  icon: Icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: ComponentType<LucideProps>;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-w-[6.5rem] rounded-md border px-3 py-2.5 text-left shadow-sm transition ${
        active
          ? "border-cyan/50 bg-white ring-1 ring-cyan/30"
          : "border-navy/10 bg-white/90 hover:bg-white"
      }`}
    >
      <span className="flex items-center gap-2">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
            active ? "bg-navy text-gold" : "bg-mist text-navy"
          }`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="text-xs font-semibold text-navy">{label}</span>
      </span>
    </button>
  );
}
