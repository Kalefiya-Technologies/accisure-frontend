import * as crm from "@/app/lib/crm-api";
import * as accidents from "@/app/lib/accidents-api";
import * as claims from "@/app/lib/claims-api";
import type * as core from "@/app/lib/insurance-ops-core";
import type { OpsActionResult } from "@/app/lib/insurance-ops-types";
import { isNestApiError, nestErrorMessage } from "@/app/lib/nest-fetch";

export const CRM_ACTION_NAMES = [
  "createCustomer",
  "updateCustomer",
  "setCustomerAccountStatus",
  "submitCustomerForReview",
  "decideCustomerVerification",
  "linkPortalAccount",
  "unlinkPortalAccount",
  "addCustomerDocument",
  "deleteCustomer",
  "createVehicle",
  "updateVehicle",
  "setVehicleStatus",
  "setVehicleVerificationStatus",
  "transferVehicle",
  "createPolicy",
  "updatePolicy",
  "submitPolicyForReview",
  "activatePolicy",
  "renewPolicy",
  "cancelPolicy",
  "createPremium",
  "recordPremiumPayment",
  "waivePremium",
  "cancelPremium",
  "createAccident",
  "updateAccident",
  "setAccidentStatus",
  "addAccidentAttachment",
  "createClaim",
  "addClaimAttachment",
  "recordClaimEvaluation",
  "recordClaimReview",
  "assignClaimOfficer",
  "recordClaimDecision",
  "appealRejectedClaim",
] as const;

export type CrmActionName = (typeof CRM_ACTION_NAMES)[number];

const CRM_ACTIONS = new Set<string>(CRM_ACTION_NAMES);

export function isCrmAction(name: string): name is CrmActionName {
  return CRM_ACTIONS.has(name);
}

type AfterActor<Args extends readonly unknown[]> = Args extends readonly [
  unknown,
  unknown,
  ...infer Rest,
]
  ? Rest
  : never;

/** The server reads the actor from the access token, so adapters drop it. */
type CrmApiActions = {
  [Name in CrmActionName]: (
    ...args: AfterActor<Parameters<(typeof core)[Name]>>
  ) => Promise<OpsActionResult>;
};

type Saved = { id: string; ids?: string[] };

async function run(call: () => Promise<Saved>): Promise<OpsActionResult> {
  try {
    return { ok: true, ...(await call()) };
  } catch (error) {
    if (isNestApiError(error) && error.code === "CRM_DUPLICATE_CUSTOMER") {
      const listed = error.details?.duplicates;
      return {
        ok: false,
        error: error.message,
        duplicates: Array.isArray(listed)
          ? (listed as crm.NestCustomer[]).map(crm.mapCustomer)
          : [],
      };
    }
    return { ok: false, error: nestErrorMessage(error) };
  }
}

function done(id: string, call: () => Promise<unknown>) {
  return run(async () => {
    await call();
    return { id };
  });
}

export const crmApiActions: CrmApiActions = {
  createCustomer: (input, review) =>
    run(async () => ({ id: (await crm.createCustomer(input, review)).id })),
  updateCustomer: (customerId, updates, review) =>
    run(async () => ({
      id: (await crm.updateCustomer(customerId, updates, review)).id,
    })),
  setCustomerAccountStatus: (customerId, status) =>
    done(customerId, () => crm.setCustomerAccountStatus(customerId, status)),
  submitCustomerForReview: (customerId) =>
    done(customerId, () => crm.submitCustomerForReview(customerId)),
  decideCustomerVerification: (customerId, decision, note) =>
    done(customerId, () =>
      crm.decideCustomerVerification(customerId, decision, note)
    ),
  linkPortalAccount: (customerId, account) =>
    done(customerId, () => crm.linkPortalAccount(customerId, account.email)),
  unlinkPortalAccount: (customerId) =>
    done(customerId, () => crm.unlinkPortalAccount(customerId)),
  addCustomerDocument: async (customerId, input) => {
    const { file } = input;
    if (!file) {
      return { ok: false, error: "Choose the file again so it can be uploaded." };
    }
    return run(async () => {
      const document = await crm.uploadCustomerDocument(customerId, {
        file,
        fileName: input.fileName,
        purpose: input.purpose,
        vehicleId: input.vehicleId,
        policyId: input.policyId,
      });
      return { id: document.id };
    });
  },
  deleteCustomer: (customerId) =>
    done(customerId, () => crm.deleteCustomer(customerId)),
  createVehicle: (input) =>
    run(async () => ({ id: (await crm.createVehicle(input)).id })),
  updateVehicle: (vehicleId, updates) =>
    done(vehicleId, () => crm.updateVehicle(vehicleId, updates)),
  setVehicleStatus: (vehicleId, status) =>
    done(vehicleId, () => crm.setVehicleStatus(vehicleId, status)),
  setVehicleVerificationStatus: (vehicleId, status) =>
    done(vehicleId, () => crm.setVehicleVerificationStatus(vehicleId, status)),
  transferVehicle: (vehicleId, input) =>
    run(async () => {
      const moved = await crm.transferVehicle(vehicleId, input);
      return {
        id: moved.vehicle.id,
        ids: [moved.sourceVehicleId, moved.vehicle.id],
      };
    }),
  createPolicy: (input) =>
    run(async () => ({ id: (await crm.createPolicy(input)).id })),
  updatePolicy: (policyId, updates) =>
    done(policyId, () => crm.updatePolicy(policyId, updates)),
  submitPolicyForReview: (policyId) =>
    done(policyId, () => crm.submitPolicy(policyId)),
  activatePolicy: (policyId, schedule) =>
    run(async () => {
      const activated = await crm.activatePolicy(policyId, schedule);
      return { id: activated.policy.id, ids: activated.premiumIds };
    }),
  renewPolicy: (policyId) =>
    run(async () => ({ id: (await crm.renewPolicy(policyId)).id })),
  cancelPolicy: (policyId) => done(policyId, () => crm.cancelPolicy(policyId)),
  createPremium: (input) =>
    run(async () => ({ id: (await crm.createPremium(input)).id })),
  recordPremiumPayment: (premiumId, input) =>
    done(premiumId, () => crm.recordPremiumPayment(premiumId, input)),
  waivePremium: (premiumId) => done(premiumId, () => crm.waivePremium(premiumId)),
  cancelPremium: (premiumId) =>
    done(premiumId, () => crm.cancelPremium(premiumId)),
  createAccident: (input) =>
    run(async () => ({ id: (await accidents.createAccident(input)).id })),
  updateAccident: (accidentId, updates) =>
    done(accidentId, () => accidents.updateAccident(accidentId, updates)),
  setAccidentStatus: (accidentId, status, note) =>
    done(accidentId, () => accidents.setAccidentStatus(accidentId, status, note)),
  addAccidentAttachment: async (accidentId, input) => {
    const { file, category } = input;
    if (!file) {
      return { ok: false, error: "Choose the file again so it can be uploaded." };
    }
    if (!accidents.isAccidentAttachmentCategory(category)) {
      return { ok: false, error: "Choose a document category." };
    }
    return run(async () => {
      const attachment = await accidents.uploadAccidentAttachment(accidentId, {
        file,
        fileName: input.fileName,
        category,
      });
      return { id: attachment.id };
    });
  },
  createClaim: (input) =>
    run(async () => ({ id: (await claims.createClaim(input)).id })),
  addClaimAttachment: async (claimId, input) => {
    const { file, category } = input;
    if (!file) {
      return { ok: false, error: "Choose the file again so it can be uploaded." };
    }
    if (!claims.isClaimAttachmentCategory(category)) {
      return { ok: false, error: "Choose a document category." };
    }
    return run(async () => {
      const attachment = await claims.uploadClaimAttachment(claimId, {
        file,
        fileName: input.fileName,
        category,
      });
      return { id: attachment.id };
    });
  },
  recordClaimEvaluation: (claimId, action, note, expectedUpdatedAt) =>
    done(claimId, () =>
      claims.recordClaimEvaluation(claimId, action, note, expectedUpdatedAt ?? "")
    ),
  recordClaimReview: (claimId, action, note, expectedUpdatedAt) =>
    done(claimId, () =>
      claims.recordClaimReview(claimId, action, note, expectedUpdatedAt ?? "")
    ),
  assignClaimOfficer: (claimId, nextOfficerAccountId, note, expectedUpdatedAt) =>
    done(claimId, () =>
      claims.assignClaimOfficer(
        claimId,
        nextOfficerAccountId ?? null,
        note,
        expectedUpdatedAt ?? ""
      )
    ),
  recordClaimDecision: (claimId, input) =>
    done(claimId, () =>
      claims.recordClaimDecision(claimId, {
        action: input.action,
        note: input.note,
        expectedUpdatedAt: input.expectedUpdatedAt ?? "",
        approvedAmount: input.approvedAmount,
        reasonCode: input.reasonCode,
      })
    ),
  appealRejectedClaim: (claimId, note, expectedUpdatedAt) =>
    done(claimId, () =>
      claims.appealRejectedClaim(claimId, note, expectedUpdatedAt ?? "")
    ),
};
