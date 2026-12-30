export function normalizeInviteToken(raw: string): string {
  const trimmed = raw.trim();
  const fromQuery = trimmed.match(/[?&]token=([A-Za-z0-9_-]+)/i);
  if (fromQuery?.[1]) {
    return fromQuery[1];
  }
  return trimmed.replace(/\s+/g, "");
}

export function normalizeOtpCode(raw: string): string {
  return raw.replace(/\s+/g, "");
}
