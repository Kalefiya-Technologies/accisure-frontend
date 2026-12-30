import { DashboardChartCard } from "@/app/components/ui";
import type { DashboardChartConfig } from "@/app/lib/dashboard-types";

export function OperationsCharts({
  charts,
}: {
  charts: DashboardChartConfig[];
}) {
  if (charts.length === 0) return null;

  return (
    <section className="space-y-3" aria-label="Operational charts">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-navy/65">
        Operations
      </h2>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {charts.map((chart) => (
          <DashboardChartCard key={chart.id} chart={chart} />
        ))}
      </div>
    </section>
  );
}
