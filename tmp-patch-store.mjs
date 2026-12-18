import fs from "fs";
const p = "D:/AcciSure/accisure-frontend/app/lib/staff-workflow-store.ts";
let t = fs.readFileSync(p, "utf8");
function swap(a, b) {
  if (!t.includes(a)) {
    console.error("MISS:\n" + a.slice(0, 120));
    process.exit(1);
  }
  t = t.replace(a, b);
}
swap(
  'import * as crmApi from "./crm-api";',
  'import * as assessmentsApi from "./assessments-api";\nimport * as crmApi from "./crm-api";'
);
swap(
  "  type StaffWorkflowState,\n} from \"./staff-workflow-core\";",
  "  type AiAssessment,\n  type EvidenceReview,\n  type StaffWorkflowState,\n} from \"./staff-workflow-core\";"
);
swap(
  "let remoteRecoveries: RecoveryCase[] | null = null;\nlet remoteLoad = 0;",
  "let remoteRecoveries: RecoveryCase[] | null = null;\nlet remoteAssessments: AiAssessment[] | null = null;\nlet remoteEvidence: EvidenceReview[] | null = null;\nlet remoteLoad = 0;\nlet remoteAssessmentLoad = 0;"
);
swap(
  "    remoteRecoveries = null;\n    remoteLoad += 1;\n    remoteRecoveryLoad += 1;",
  "    remoteRecoveries = null;\n    remoteAssessments = null;\n    remoteEvidence = null;\n    remoteLoad += 1;\n    remoteRecoveryLoad += 1;\n    remoteAssessmentLoad += 1;"
);
fs.writeFileSync(p, t);
console.log("patched");
