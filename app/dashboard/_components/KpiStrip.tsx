import type { StaffDashboardKpiCard } from "@/app/lib/dashboard-ops-core";

const TONE_DOT: Record<StaffDashboardKpiCard["tone"], string> = {
  neutral: "bg-navy/50",
  info: "bg-accent",
  warning: "bg-warning",
  success: "bg-success",
  error: "bg-error",
};

export interface KpiStripProps {
  cards: StaffDashboardKpiCard[];
}

export function KpiStrip({ cards }: KpiStripProps) {
  if (cards.length === 0) return null;

  return (
    <section className="space-y-3" aria-label="Operational snapshot">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-navy/65">
        Snapshot
      </h2>
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {cards.map((card) => (
          <article
            key={card.id}
            className="min-w-0 rounded-lg border border-border bg-card p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-semibold leading-snug text-navy/75">
                {card.label}
              </p>
              <span
                className={`mt-1 inline-flex size-2.5 shrink-0 rounded-full ${TONE_DOT[card.tone]}`}
                aria-hidden="true"
              />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-midnight sm:text-3xl">
              {card.value.toLocaleString()}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
