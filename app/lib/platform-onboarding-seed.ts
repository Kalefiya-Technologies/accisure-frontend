import type { PlatformOnboardingState } from "./platform-onboarding-types";

/** Empty baseline for tests that need a blank onboarding snapshot. */
export function createPlatformOnboardingSeed(): PlatformOnboardingState {
  return {
    version: 1,
    applications: [],
    documents: [],
    licenceVerifications: [],
    reviewHistory: [],
    invitations: [],
    invitationEvents: [],
  };
}
