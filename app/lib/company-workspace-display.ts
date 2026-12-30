/** Placeholder names the Nest session used before company identity was on the token. */
const PLACEHOLDER_FIRST_NAMES = new Set(["Company", "Platform"]);

export function isPlaceholderPersonName(name?: string | null): boolean {
  const trimmed = name?.trim();
  return !trimmed || PLACEHOLDER_FIRST_NAMES.has(trimmed);
}

export function namesFromContactPerson(contactPersonName?: string | null): {
  firstName?: string;
  lastName?: string;
} {
  const parts = contactPersonName?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (parts.length === 0) return {};
  if (parts.length === 1) return { firstName: parts[0] };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

function sameName(left?: string | null, right?: string | null): boolean {
  return (left?.trim().toLowerCase() ?? "") === (right?.trim().toLowerCase() ?? "");
}

export function isContactPersonOverlay(
  account: { firstName: string; lastName: string },
  contactPersonName?: string | null
): boolean {
  const contact = namesFromContactPerson(contactPersonName);
  return (
    Boolean(contact.firstName) &&
    sameName(account.firstName, contact.firstName) &&
    sameName(account.lastName, contact.lastName ?? "")
  );
}

/** Company contact person is never the signed-in profile. Use token names, else a real stored name. */
export function sessionPersonName(
  account: { firstName: string; lastName: string },
  claims: {
    firstName?: string;
    lastName?: string;
    contactPersonName?: string;
  } | null
): { firstName: string; lastName: string } {
  const tokenFirst = claims?.firstName?.trim();
  const tokenLast = claims?.lastName?.trim() ?? "";
  if (tokenFirst && !isPlaceholderPersonName(tokenFirst)) {
    return { firstName: tokenFirst, lastName: tokenLast };
  }
  const storedFirst = account.firstName?.trim() ?? "";
  if (
    storedFirst &&
    !isPlaceholderPersonName(storedFirst) &&
    !isContactPersonOverlay(account, claims?.contactPersonName)
  ) {
    return { firstName: account.firstName, lastName: account.lastName };
  }
  return { firstName: "", lastName: "" };
}

export function signedInDisplayName(input: {
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
  email?: string | null;
  companyLegalName?: string | null;
}): string {
  const first = input.firstName?.trim();
  const middle = input.middleName?.trim();
  const last = input.lastName?.trim();
  if (first && !isPlaceholderPersonName(first)) {
    return [first, middle, last].filter(Boolean).join(" ");
  }
  const email = input.email?.trim();
  if (email) return email;
  const company = input.companyLegalName?.trim();
  if (company) return company;
  return "Guest";
}

export function companyWorkspaceTitle(companyLegalName?: string | null): string {
  const name = companyLegalName?.trim();
  return name || "Insurer workspace";
}

export function companyWelcomeTitle(input: {
  firstName?: string | null;
  lastName?: string | null;
  companyLegalName?: string | null;
}): string {
  const first = input.firstName?.trim();
  const last = input.lastName?.trim();
  if (first && !isPlaceholderPersonName(first)) {
    const person = last ? `${first} ${last}` : first;
    return `Welcome back, ${person}`;
  }
  const company = input.companyLegalName?.trim();
  if (company) return `Welcome back, ${company}`;
  return "Dashboard";
}

function isCompanyWorkspaceClaims(claims: {
  portal?: string;
  companyName?: string;
  insurerId?: string | null;
}): boolean {
  return (
    claims.portal === "COMPANY" ||
    Boolean(claims.companyName?.trim() || claims.insurerId)
  );
}

/** Overlay Nest company claims onto a stored session account (no re-login). */
export function applyCompanyAccessClaims<
  T extends {
    id: string;
    firstName: string;
    lastName: string;
    companyLegalName?: string;
  },
>(
  account: T,
  claims: {
    sub?: string;
    portal?: string;
    insurerId?: string | null;
    companyName?: string;
    contactPersonName?: string;
    firstName?: string;
    lastName?: string;
  } | null
): T {
  if (!claims?.sub || claims.sub !== account.id) return account;
  if (!isCompanyWorkspaceClaims(claims) && !claims.firstName?.trim()) {
    return account;
  }
  const companyLegalName =
    claims.companyName?.trim() || account.companyLegalName;
  const { firstName, lastName } = isCompanyWorkspaceClaims(claims)
    ? sessionPersonName(account, claims)
    : { firstName: account.firstName, lastName: account.lastName };
  if (
    firstName === account.firstName &&
    lastName === account.lastName &&
    companyLegalName === account.companyLegalName
  ) {
    return account;
  }
  return { ...account, firstName, lastName, companyLegalName };
}
