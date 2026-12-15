import type { IdType } from "@/app/lib/insurance-ops-types";

export const ID_TYPE_OPTIONS: { value: IdType; label: string }[] = [
  { value: "National ID", label: "National ID" },
  { value: "Passport", label: "Passport" },
  { value: "Driver License", label: "Driver license" },
  { value: "Other", label: "Other" },
];

export const IDENTIFICATION_SCAN_ACCEPT = "image/*,.pdf";
export const IDENTIFICATION_SCAN_MAX_MB = 8;

const GENERIC_NAME_TOKENS = new Set([
  "scan",
  "scanned",
  "front",
  "back",
  "photo",
  "image",
  "img",
  "copy",
  "camera",
  "cam",
  "screenshot",
  "document",
  "id",
  "identification",
  "national",
  "passport",
  "license",
  "licence",
  "driver",
  "other",
  "nid",
  "fan",
  "fin",
  "fayda",
  "dl",
  "lic",
]);

export interface IdentificationScanMeta {
  fileName: string;
  fileType: string;
  sizeBytes: number;
  purpose: string;
  storageRef: string;
  /** Uploaded with the customer in a company API session; never stored in the browser. */
  file?: Blob;
}

export interface ExtractedIdentification {
  identificationType: IdType;
  identificationNumber?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  dateOfBirth?: string;
  gender?: string;
  source: "filename" | "barcode" | "mrz" | "text";
}

export type IdentificationFormFields = {
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  identificationType: IdType;
  identificationNumber: string;
};

export type FilledIdentificationField = keyof IdentificationFormFields;

const FIELD_LABELS: Record<FilledIdentificationField, string> = {
  firstName: "First name",
  middleName: "Middle name",
  lastName: "Last name",
  dateOfBirth: "Date of birth",
  gender: "Gender",
  identificationType: "Identification type",
  identificationNumber: "Identification number",
};

export function identificationScanPurpose(idType: IdType): string {
  return `${idType} (front scan)`;
}

export function identificationFieldLabel(field: FilledIdentificationField): string {
  return FIELD_LABELS[field];
}

function forMatching(text: string): string {
  return text.replace(/[_]+/g, " ");
}

export function inferIdTypeFromText(text: string): IdType | undefined {
  const value = forMatching(text).toLowerCase();
  if (/pass\s?port|\bmrz\b|\bp<[a-z]{3}/i.test(value)) return "Passport";
  if (/\bdriver\b|\blicen[cs]e\b|\bdl\b/i.test(value)) return "Driver License";
  if (/\bnational\b|\bnid\b|\bfan\b|\bfayda\b|\bfin\b/.test(value)) {
    return "National ID";
  }
  return undefined;
}

function normalizeGender(value: string): string | undefined {
  const token = value.trim().toUpperCase();
  if (["M", "MALE", "MAN"].includes(token)) return "Male";
  if (["F", "FEMALE", "WOMAN"].includes(token)) return "Female";
  return undefined;
}

function toIsoDate(year: string, month: string, day: string): string | undefined {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return undefined;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function extractDates(text: string): string | undefined {
  const value = forMatching(text);
  const iso = value.match(
    /\b((?:19|20)\d{2})[-/.](0[1-9]|1[0-2])[-/.](0[1-9]|[12]\d|3[01])\b/
  );
  if (iso) return toIsoDate(iso[1], iso[2], iso[3]);
  const eu = value.match(
    /\b(0[1-9]|[12]\d|3[01])[-/.](0[1-9]|1[0-2])[-/.]((?:19|20)\d{2})\b/
  );
  if (eu) return toIsoDate(eu[3], eu[2], eu[1]);
  return undefined;
}

function extractPassportNumber(text: string): string | undefined {
  const match = forMatching(text)
    .toUpperCase()
    .match(/\b([A-Z]{1,2}\d{6,9})\b/);
  return match?.[1];
}

function extractNationalIdNumber(text: string): string | undefined {
  const value = forMatching(text).toUpperCase();
  const labeled = value.match(/\b(?:NID|FAN|FIN|ID)[- ]?([A-Z0-9]{6,20})\b/);
  if (labeled) return labeled[1];
  const digits = value.match(/\b(\d{10,16})\b/);
  return digits?.[1];
}

function extractDriverLicenseNumber(text: string): string | undefined {
  const labeled = forMatching(text)
    .toUpperCase()
    .match(/\b(?:DL|LIC)[- ]?([A-Z0-9]{5,20})\b/);
  if (labeled) return labeled[1];
  return extractPassportNumber(text) ?? extractNationalIdNumber(text);
}

function extractIdNumber(text: string, idType: IdType): string | undefined {
  if (idType === "Passport") {
    return extractPassportNumber(text) ?? extractNationalIdNumber(text);
  }
  if (idType === "Driver License") {
    return extractDriverLicenseNumber(text);
  }
  if (idType === "National ID") {
    return extractNationalIdNumber(text);
  }
  return (
    extractNationalIdNumber(text) ??
    extractPassportNumber(text) ??
    extractDriverLicenseNumber(text)
  );
}

function titleCaseName(token: string): string {
  return token
    .toLowerCase()
    .replace(/[^a-z'-]/g, "")
    .replace(/^\w/, (letter) => letter.toUpperCase());
}

function namesFromTokens(text: string): Pick<
  ExtractedIdentification,
  "firstName" | "middleName" | "lastName"
> {
  const tokens = forMatching(text.replace(/\.[a-z0-9]+$/i, ""))
    .split(/[^A-Za-z]+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 2)
    .filter((token) => !GENERIC_NAME_TOKENS.has(token.toLowerCase()))
    .filter((token) => !/^\d+$/.test(token))
    .map(titleCaseName)
    .filter(Boolean);

  if (tokens.length === 0) return {};
  if (tokens.length === 1) return { firstName: tokens[0] };
  if (tokens.length === 2) return { firstName: tokens[0], lastName: tokens[1] };
  return {
    firstName: tokens[0],
    middleName: tokens.slice(1, -1).join(" "),
    lastName: tokens[tokens.length - 1],
  };
}

function labeledValue(text: string, labels: string[]): string | undefined {
  const pattern = new RegExp(
    `(?:${labels.join("|")})\\s*[:#-]\\s*([^\\n,|;]+)`,
    "i"
  );
  const match = text.match(pattern);
  const value = match?.[1]?.trim();
  return value || undefined;
}

export function parsePassportMrz(
  text: string
): Partial<ExtractedIdentification> | null {
  const lines = text
    .toUpperCase()
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t]+/g, "").trim())
    .filter(Boolean);
  const line1 = lines.find((line) => line.startsWith("P<"));
  if (!line1) return null;

  const namesMatch = line1.match(/^P<[A-Z]{3}([A-Z]+)<<(.*)$/);
  const givenParts = (namesMatch?.[2] ?? "")
    .replace(/<+$/g, "")
    .split("<")
    .map((part) => titleCaseName(part))
    .filter(Boolean);
  const lastName = namesMatch?.[1]
    ? titleCaseName(namesMatch[1].split("<")[0] ?? "")
    : undefined;

  const line2 = lines.find(
    (line) => line !== line1 && /[A-Z0-9<]{20,}/.test(line)
  );
  const documentNumber = line2?.slice(0, 9).replace(/</g, "") || undefined;
  const dobRaw = line2?.slice(13, 19) ?? "";
  const sex = line2?.slice(20, 21);
  const yy = dobRaw.slice(0, 2);
  const mm = dobRaw.slice(2, 4);
  const dd = dobRaw.slice(4, 6);
  const century = Number(yy) > 30 ? "19" : "20";

  return {
    identificationType: "Passport",
    identificationNumber: documentNumber,
    firstName: givenParts[0],
    middleName: givenParts.slice(1).join(" ") || undefined,
    lastName: lastName || undefined,
    dateOfBirth: dobRaw.length === 6 ? toIsoDate(`${century}${yy}`, mm, dd) : undefined,
    gender: sex === "M" ? "Male" : sex === "F" ? "Female" : undefined,
    source: "mrz",
  };
}

export function parseIdentificationText(
  text: string,
  fallbackType: IdType
): ExtractedIdentification {
  const mrz = parsePassportMrz(text);
  const inferredType =
    mrz?.identificationType ?? inferIdTypeFromText(text) ?? fallbackType;
  const labeledNumber =
    labeledValue(text, [
      "identification number",
      "id number",
      "id no",
      "document number",
      "passport no",
      "passport number",
      "national id",
      "fan",
      "fin",
    ]) ?? extractIdNumber(text, inferredType);

  const labeledFirst = labeledValue(text, ["first name", "given name"]);
  const labeledLast = labeledValue(text, ["last name", "surname", "family name"]);
  const labeledMiddle = labeledValue(text, ["middle name"]);
  const labeledFull = labeledValue(text, ["full name", "name"]);
  const names = labeledFirst || labeledLast
    ? {
        firstName: labeledFirst ? titleCaseName(labeledFirst) : undefined,
        middleName: labeledMiddle ? titleCaseName(labeledMiddle) : undefined,
        lastName: labeledLast ? titleCaseName(labeledLast) : undefined,
      }
    : labeledFull
      ? namesFromTokens(labeledFull)
      : namesFromTokens(text);

  const gender =
    normalizeGender(labeledValue(text, ["sex", "gender"]) ?? "") ??
    mrz?.gender;

  return {
    identificationType: inferredType,
    identificationNumber: (labeledNumber ?? mrz?.identificationNumber)
      ?.replace(/\s+/g, "")
      .toUpperCase(),
    firstName: names.firstName ?? mrz?.firstName,
    middleName: names.middleName ?? mrz?.middleName,
    lastName: names.lastName ?? mrz?.lastName,
    dateOfBirth:
      extractDates(
        labeledValue(text, ["date of birth", "dob", "birth date"]) ?? text
      ) ?? mrz?.dateOfBirth,
    gender,
    source: mrz ? "mrz" : "text",
  };
}

export function extractFromFileName(
  fileName: string,
  fallbackType: IdType
): ExtractedIdentification {
  const inferredType = inferIdTypeFromText(fileName) ?? fallbackType;
  return {
    identificationType: inferredType,
    identificationNumber: extractIdNumber(fileName, inferredType)?.toUpperCase(),
    ...namesFromTokens(fileName),
    dateOfBirth: extractDates(fileName),
    gender: normalizeGender(
      fileName.match(/(?:^|[_\-. ])(male|female|m|f)(?:[_\-. ]|$)/i)?.[1] ?? ""
    ),
    source: "filename",
  };
}

export function mergeExtractedIdentification<T extends IdentificationFormFields>(
  current: T,
  extracted: ExtractedIdentification
): { values: T; filled: FilledIdentificationField[] } {
  const next = { ...current };
  const filled: FilledIdentificationField[] = [];

  const assign = (
    field: FilledIdentificationField,
    value: string | undefined
  ) => {
    if (!value?.trim()) return;
    (next as Record<string, string>)[field] = value.trim();
    filled.push(field);
  };

  assign("identificationType", extracted.identificationType);
  assign("identificationNumber", extracted.identificationNumber);
  assign("firstName", extracted.firstName);
  assign("middleName", extracted.middleName);
  assign("lastName", extracted.lastName);
  assign("dateOfBirth", extracted.dateOfBirth);
  assign("gender", extracted.gender);

  return { values: next, filled };
}

export function combineExtractedIdentification(
  fileName: string,
  fallbackType: IdType,
  extraText = ""
): ExtractedIdentification {
  const fromName = extractFromFileName(fileName, fallbackType);
  if (!extraText.trim()) return fromName;
  const fromText = parseIdentificationText(extraText, fromName.identificationType);
  return {
    identificationType: fromText.identificationType || fromName.identificationType,
    identificationNumber:
      fromText.identificationNumber || fromName.identificationNumber,
    firstName: fromText.firstName || fromName.firstName,
    middleName: fromText.middleName || fromName.middleName,
    lastName: fromText.lastName || fromName.lastName,
    dateOfBirth: fromText.dateOfBirth || fromName.dateOfBirth,
    gender: fromText.gender || fromName.gender,
    source: fromText.source,
  };
}

export function buildIdentificationScanMeta(
  file: { name: string; type: string; size: number },
  idType: IdType
): IdentificationScanMeta {
  return {
    fileName: file.name,
    fileType: file.type || "application/octet-stream",
    sizeBytes: file.size,
    purpose: identificationScanPurpose(idType),
    storageRef: `local://identification/${encodeURIComponent(file.name)}`,
    file: file instanceof Blob ? file : undefined,
  };
}
