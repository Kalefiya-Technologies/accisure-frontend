import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Shield,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import ClaimsWorkspace from "@/app/components/ClaimsWorkspace";

const KPI_CARDS = [
  {
    label: "Auto-Approved Claims",
    value: "94.2%",
    delta: "+3.8% this month",
    icon: CheckCircle2,
    iconBg: "bg-success/12 text-success",
    badgeClass: "bg-success/12 text-success",
  },
  {
    label: "Pending Adjuster Review",
    value: "12",
    delta: "Avg. 3.6h SLA",
    icon: Clock,
    iconBg: "bg-warning/18 text-navy",
    badgeClass: "bg-warning/18 text-navy",
  },
  {
    label: "AI Triage Accuracy",
    value: "98.4%",
    delta: "Smart Evidence Scan",
    icon: Sparkles,
    iconBg: "bg-accent/15 text-accent",
    badgeClass: "bg-accent/15 text-navy",
  },
  {
    label: "Action Required Alerts",
    value: "3",
    delta: "Missing docs flagged",
    icon: AlertTriangle,
    iconBg: "bg-error/12 text-error",
    badgeClass: "bg-error/12 text-error",
  },
] as const;

const COVERAGE_PILLARS = [
  {
    title: "Instant Accident Intake",
    description:
      "Policyholders submit photos, police reports, and telemetry in under 3 minutes with guided verification.",
    tag: "Primary Workflow",
    tagClass: "bg-primary/12 text-primary",
    accentBorder: "border-t-primary",
  },
  {
    title: "AI Evidence & Risk Triage",
    description:
      "Automated damage scoring cross-checks repair estimates and medical invoices before an adjuster opens the file.",
    tag: "AI Powered",
    tagClass: "bg-accent/15 text-navy",
    accentBorder: "border-t-accent",
  },
  {
    title: "Real-Time Exception Alerts",
    description:
      "Pending SLA timers and incomplete claim packets surface immediately so payouts never stall silently.",
    tag: "SLA & Risk Guard",
    tagClass: "bg-warning/20 text-navy",
    accentBorder: "border-t-warning",
  },
] as const;

const OFFICIAL_PALETTE = [
  { name: "Primary blue", hex: "#347FDF", usage: "CTAs, links, active states", swatch: "bg-primary" },
  { name: "Dark navy", hex: "#142344", usage: "Headings, navigation, footer", swatch: "bg-navy" },
  { name: "Page background", hex: "#F4F7FB", usage: "Main canvas background", swatch: "bg-page border border-navy/15" },
  { name: "Card background", hex: "#FFFFFF", usage: "Cards, panels, tables", swatch: "bg-card border border-navy/15" },
  { name: "Success green", hex: "#22B58A", usage: "Verified & approved states", swatch: "bg-success" },
  { name: "Warning amber", hex: "#F2B94B", usage: "Pending review & SLA timers", swatch: "bg-warning" },
  { name: "Purple accent", hex: "#A77BEA", usage: "AI triage & smart insights", swatch: "bg-accent" },
  { name: "Error red", hex: "#E76B78", usage: "Flagged issues & errors", swatch: "bg-error" },
] as const;

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-page text-navy">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-navy/10 bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <a href="#" className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-card shadow-xs">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-xl font-bold tracking-tight text-navy">
              Acci<span className="text-primary">Sure</span>
            </span>
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-navy/75 md:flex">
            <a href="#overview" className="transition hover:text-primary">
              Overview
            </a>
            <a href="#claims" className="transition hover:text-primary">
              Claims Queue
            </a>
            <a href="#coverage" className="transition hover:text-primary">
              Coverage Pillars
            </a>
            <a href="#palette" className="transition hover:text-primary">
              Brand System
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-success/30 bg-success/12 px-3 py-1 text-xs font-semibold text-success sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-success" />
              Claims Engine Online
            </span>
            <a
              href="#claims"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-card shadow-xs transition hover:bg-primary/90"
            >
              Open Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero Section */}
        <section
          id="overview"
          className="grid gap-6 lg:grid-cols-12 lg:items-center"
        >
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent/35 bg-card px-3.5 py-1.5 text-xs font-semibold text-navy shadow-2xs">
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              <span>AI-Assisted Accident Assurance &amp; Claims Triage</span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl lg:text-5xl">
              Faster accident recovery with{" "}
              <span className="text-primary">transparent assurance</span>.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-navy/75">
              AcciSure unifies instant incident reporting, automated AI damage
              verification, and real-time payout tracking inside one calm,
              audit-ready portal.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#claims"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-card shadow-sm transition hover:bg-primary/90"
              >
                Inspect Live Claims
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#coverage"
                className="inline-flex items-center gap-2 rounded-xl border border-navy/15 bg-card px-5 py-3 text-sm font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
              >
                <Shield className="h-4 w-4 text-primary" />
                Explore Coverage
              </a>
            </div>
          </div>

          {/* Dark Navy Assurance Summary Card */}
          <div className="rounded-3xl bg-navy p-6 text-card shadow-md lg:col-span-5">
            <div className="flex items-center justify-between border-b border-card/12 pb-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-card/65">
                  Protection Health Index
                </p>
                <p className="mt-1 text-2xl font-bold text-card">
                  99.4% SLA Adherence
                </p>
              </div>
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/25 text-card">
                <Activity className="h-5 w-5 text-primary" />
              </span>
            </div>

            <div className="mt-5 space-y-3.5">
              <div className="flex items-center justify-between rounded-xl bg-card/8 px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-success" />
                  <span className="text-sm font-medium text-card">
                    Verified Instant Payouts
                  </span>
                </div>
                <span className="font-mono text-sm font-semibold text-success">
                  148 today
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-card/8 px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                  <span className="text-sm font-medium text-card">
                    AI Evidence Pre-Checks
                  </span>
                </div>
                <span className="font-mono text-sm font-semibold text-accent">
                  3.4 min avg
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-card/8 px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-warning" />
                  <span className="text-sm font-medium text-card">
                    Manual Adjuster Queue
                  </span>
                </div>
                <span className="font-mono text-sm font-semibold text-warning">
                  12 pending
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-card/8 px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-error" />
                  <span className="text-sm font-medium text-card">
                    Flagged Document Alerts
                  </span>
                </div>
                <span className="font-mono text-sm font-semibold text-error">
                  3 alerts
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* KPI Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {KPI_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-2xl border border-navy/10 bg-card p-5 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${card.iconBg}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${card.badgeClass}`}
                  >
                    {card.delta}
                  </span>
                </div>
                <p className="mt-4 text-2xl font-bold tracking-tight text-navy">
                  {card.value}
                </p>
                <p className="mt-0.5 text-xs font-medium text-navy/65">
                  {card.label}
                </p>
              </div>
            );
          })}
        </section>

        {/* Interactive Claims Workspace */}
        <ClaimsWorkspace />

        {/* Coverage Pillars */}
        <section id="coverage" className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-navy">
              Built for Every Stage of an Accident Claim
            </h2>
            <p className="text-sm text-navy/70">
              Clear status signaling across intake, AI assessment, and payout
              settlement.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {COVERAGE_PILLARS.map((pillar) => (
              <article
                key={pillar.title}
                className={`rounded-2xl border border-navy/10 border-t-4 ${pillar.accentBorder} bg-card p-5 shadow-2xs`}
              >
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${pillar.tagClass}`}
                >
                  {pillar.tag}
                </span>
                <h3 className="mt-3 text-base font-semibold text-navy">
                  {pillar.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-navy/70">
                  {pillar.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Official AcciSure Palette Reference */}
        <section
          id="palette"
          className="rounded-2xl border border-navy/10 bg-card p-6 shadow-2xs"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-navy">
                AcciSure Official Color System
              </h2>
              <p className="text-xs text-navy/65">
                Every surface, status badge, and interactive control on this
                site uses the official 8-color specification.
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-primary">
              8 / 8 Active Tokens
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {OFFICIAL_PALETTE.map((token) => (
              <div
                key={token.hex}
                className="flex items-center gap-3 rounded-xl bg-page p-3"
              >
                <span
                  className={`h-10 w-10 shrink-0 rounded-lg ${token.swatch}`}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-navy">
                    {token.name}
                  </p>
                  <p className="font-mono text-xs font-medium text-primary">
                    {token.hex}
                  </p>
                  <p className="truncate text-[11px] text-navy/65">
                    {token.usage}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="mt-8 bg-navy text-card">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 text-xs sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span className="font-semibold">AcciSure Assurance Platform</span>
            <span className="text-card/55">&middot; All systems verified</span>
          </div>
          <div className="flex items-center gap-4 text-card/75">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-success" />
              24/7 Claims Support
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-accent" />
              AI Triage v2
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
