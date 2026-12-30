export const OTHER_COMPANY_POSITION = "Other";

export const COMPANY_POSITIONS = [
  "Chief Executive Officer",
  "Managing Director",
  "General Manager",
  "Chief Operating Officer",
  "Chief Financial Officer",
  "Company Secretary",
  "Legal Counsel",
  "Compliance Manager",
  "Operations Director",
  "Head of Motor Insurance",
  "Underwriting Manager",
  "Claims Manager",
  OTHER_COMPANY_POSITION,
] as const;

export type CompanyPosition = (typeof COMPANY_POSITIONS)[number];

export function companyPositionOptions(): Array<{ value: string; label: string }> {
  return COMPANY_POSITIONS.map((position) => ({
    value: position,
    label: position,
  }));
}

export function isOtherCompanyPosition(selected: string): boolean {
  return selected.trim() === OTHER_COMPANY_POSITION;
}

export function resolveCompanyPosition(
  selected: string,
  otherPosition = ""
): string {
  if (isOtherCompanyPosition(selected)) return otherPosition.trim();
  return selected.trim();
}

export function companyPositionError(
  selected: string,
  otherPosition = ""
): string | undefined {
  if (!selected.trim()) {
    return "Select the representative's company position.";
  }
  if (isOtherCompanyPosition(selected) && !otherPosition.trim()) {
    return "Enter the representative's company position.";
  }
  return undefined;
}
