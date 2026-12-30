/** Portal roles see accident location and basic details only for cases sent to them. */
export function isBasicPortalRole(roles?: string[]): boolean {
  const list = roles ?? [];
  const portal =
    list.includes("Traffic Police") ||
    list.includes("Traffic Police Admin") ||
    list.includes("Authority");
  const staff = list.some(
    (role) =>
      ![
        "Traffic Police",
        "Traffic Police Admin",
        "Authority",
        "Vehicle Owner",
        "Insurer Applicant",
      ].includes(role)
  );
  return portal && !staff;
}

export function accidentAllowedForPortal(input: {
  roles?: string[];
  accidentId: string;
  policeAccidentIds: string[];
  authorityAccidentIds: string[];
}): boolean {
  const roles = input.roles ?? [];
  const police =
    roles.includes("Traffic Police") || roles.includes("Traffic Police Admin");
  const authority = roles.includes("Authority");
  if (!police && !authority) return true;
  if (!isBasicPortalRole(roles)) return true;
  if (police && input.policeAccidentIds.includes(input.accidentId)) return true;
  if (authority && input.authorityAccidentIds.includes(input.accidentId)) return true;
  return false;
}
