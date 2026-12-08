import { describe, expect, it } from "vitest";
import { createInsuranceOpsSeed } from "./insurance-ops-seed";
import { EMPTY_WORKFLOW } from "./staff-workflow-core";
import {
  accidentHotspots,
  buildReportRows,
  reportToCsv,
} from "./operational-reports-core";

describe("operational reports", () => {
  it("exports CSV from live accident rows and groups hotspots", () => {
    const ops = createInsuranceOpsSeed();
    const rows = buildReportRows("accidents", ops, EMPTY_WORKFLOW, {});
    expect(rows.length).toBe(ops.accidents.length);
    const csv = reportToCsv(rows);
    expect(csv.startsWith("ID,Name,Status,Date,Metric")).toBe(true);
    const hotspots = accidentHotspots(ops);
    expect(hotspots.reduce((sum, item) => sum + item.count, 0)).toBe(
      ops.accidents.length
    );
  });
});
