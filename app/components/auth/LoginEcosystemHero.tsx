"use client";

import React, { useState, type ComponentType } from "react";
import {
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
  { id: "policy", title: "Policies", icon: ShieldCheck },
  { id: "claims", title: "Claims", icon: ClipboardCheck },
  { id: "repair", title: "Repairs", icon: Wrench },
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
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">
          AcciSure
        </p>
        <h2 className="font-display text-3xl leading-tight tracking-tight text-navy sm:text-[2.35rem]">
          Multi-Insurance Digital Platform
        </h2>
      </div>

      <section
        aria-label="AcciSure ecosystem"
        className={`relative overflow-hidden p-5 sm:p-6 ${panel}`}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(86,200,232,0.18),transparent_55%),linear-gradient(165deg,rgba(250,251,253,0.98),rgba(232,238,244,0.5))]"
          aria-hidden="true"
        />
        <div className="relative">
          <EcosystemMap
            activeId={activeParticipant}
            onSelect={setActiveParticipant}
          />
        </div>
      </section>

      <section aria-label="Platform capabilities" className="grid grid-cols-3 gap-3">
        {CAPABILITIES.map((item) => {
          const Icon = item.icon;
          const selected = item.id === activeCapability;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveCapability(item.id)}
              aria-pressed={selected}
              className={`flex flex-col items-center gap-2 px-3 py-4 transition ${panel} ${
                selected ? "border-cyan/45 ring-1 ring-cyan/30" : "hover:border-navy/25"
              }`}
            >
              <span
                className={`flex h-11 w-11 items-center justify-center rounded-md ${
                  selected ? "bg-navy text-gold" : "bg-mist text-navy"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-navy">{item.title}</span>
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
    <div className="relative mx-auto max-w-lg px-1 py-3">
      <svg
        viewBox="0 0 360 220"
        className="h-auto w-full"
        role="img"
        aria-label="AcciSure platform network"
      >
        <defs>
          <linearGradient id="accisure-hub" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00385c" />
            <stop offset="100%" stopColor="#041322" />
          </linearGradient>
        </defs>
        <line x1="180" y1="108" x2="70" y2="48" stroke="#00385c" strokeOpacity="0.25" strokeWidth="1.5" />
        <line x1="180" y1="108" x2="290" y2="48" stroke="#00385c" strokeOpacity="0.25" strokeWidth="1.5" />
        <line x1="180" y1="108" x2="70" y2="176" stroke="#00385c" strokeOpacity="0.25" strokeWidth="1.5" />
        <line x1="180" y1="108" x2="290" y2="176" stroke="#00385c" strokeOpacity="0.25" strokeWidth="1.5" />
        <circle cx="180" cy="108" r="38" fill="url(#accisure-hub)" />
        <circle cx="180" cy="108" r="38" fill="none" stroke="#56c8e8" strokeOpacity="0.5" strokeWidth="2" />
        <text x="180" y="104" textAnchor="middle" fill="#e8b954" fontSize="12" fontWeight="700">
          AcciSure
        </text>
        <text x="180" y="120" textAnchor="middle" fill="#ffffff" fontSize="10" opacity="0.85">
          Platform
        </text>
      </svg>

      <NodeButton
        className="absolute left-0 top-1 w-[36%]"
        active={activeId === "insurers"}
        onClick={() => onSelect("insurers")}
        icon={Building2}
        label="Insurers"
      />
      <NodeButton
        className="absolute right-0 top-1 w-[36%]"
        active={activeId === "surveyors"}
        onClick={() => onSelect("surveyors")}
        icon={ClipboardCheck}
        label="Surveyors"
      />
      <NodeButton
        className="absolute bottom-1 left-0 w-[36%]"
        active={activeId === "garages"}
        onClick={() => onSelect("garages")}
        icon={Wrench}
        label="Garages"
      />
      <NodeButton
        className="absolute bottom-1 right-0 w-[36%]"
        active={activeId === "customers"}
        onClick={() => onSelect("customers")}
        icon={Users}
        label="Customers"
      />
    </div>
  );
}

function NodeButton({
  className,
  active,
  onClick,
  icon: Icon,
  label,
}: {
  className?: string;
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
      className={`${className} rounded-md border px-2 py-2.5 text-left shadow-sm transition ${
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