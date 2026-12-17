import { describe, expect, it } from "vitest";
import { createInsuranceOpsSeed } from "./insurance-ops-seed";
import { EMPTY_WORKFLOW } from "./staff-workflow-core";
import {
  accidentHotspots,
  buildLiveOperationRecords,
  buildReportRows,
  reportToCsv,
} from "./operational-reports-core";

describe("operational reports", () => {
  it("does not invent canned report catalog rows", () => {
    const ops = createInsuranceOpsSeed();
    expect(
      buildLiveOperationRecords("reports", ops, EMPTY_WORKFLOW, [])
    ).toEqual([]);
    expect(
      buildLiveOperationRecords("analytics", ops, EMPTY_WORKFLOW, [])
    ).toEqual([]);
  });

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
