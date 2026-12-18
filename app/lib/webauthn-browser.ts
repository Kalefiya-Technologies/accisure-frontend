/**
 * Zero-dependency WebAuthn browser serialization helpers compatible with
 * `@simplewebauthn/server` v14 JSON payloads.
 */

export type WebAuthnDescriptorJSON = {
  id: string;
  type: PublicKeyCredentialType;
  transports?: AuthenticatorTransport[];
};

export type PublicKeyCreationOptionsJSON = {
  rp: PublicKeyCredentialRpEntity;
  user: {
    id: string;
    name: string;
    displayName: string;
  };
  challenge: string;
  pubKeyCredParams: PublicKeyCredentialParameters[];
  timeout?: number;
  excludeCredentials?: WebAuthnDescriptorJSON[];
  authenticatorSelection?: AuthenticatorSelectionCriteria;
  attestation?: AttestationConveyancePreference;
  extensions?: AuthenticationExtensionsClientInputs;
};

export type PublicKeyRequestOptionsJSON = {
  challenge: string;
  timeout?: number;
  rpId?: string;
  allowCredentials?: WebAuthnDescriptorJSON[];
  userVerification?: UserVerificationRequirement;
  extensions?: AuthenticationExtensionsClientInputs;
};

export function isPasskeySupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential !== "undefined" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.credentials?.create) &&
    Boolean(navigator.credentials?.get)
  );
}

export function base64UrlToArrayBuffer(value: string): ArrayBuffer {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padLength = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + "=".repeat(padLength);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function arrayBufferToBase64Url(
  input: ArrayBuffer | ArrayBufferView
): string {
  const bytes =
    input instanceof ArrayBuffer
      ? new Uint8Array(input)
      : new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function mapDescriptors(
  items?: WebAuthnDescriptorJSON[]
): PublicKeyCredentialDescriptor[] | undefined {
  if (!items) return undefined;
  return items.map((item) => ({
    id: base64UrlToArrayBuffer(item.id),
    type: item.type ?? "public-key",
    ...(item.transports ? { transports: item.transports } : {}),
  }));
}

export function toPublicKeyCreationOptions(
  options: PublicKeyCreationOptionsJSON
): PublicKeyCredentialCreationOptions {
  return {
    rp: options.rp,
    user: {
      id: base64UrlToArrayBuffer(options.user.id),
      name: options.user.name,
      displayName: options.user.displayName,
    },
    challenge: base64UrlToArrayBuffer(options.challenge),
    pubKeyCredParams: options.pubKeyCredParams,
    ...(options.timeout !== undefined ? { timeout: options.timeout } : {}),
    ...(options.excludeCredentials
      ? { excludeCredentials: mapDescriptors(options.excludeCredentials) }
      : {}),
    ...(options.authenticatorSelection
      ? { authenticatorSelection: options.authenticatorSelection }
      : {}),
    ...(options.attestation ? { attestation: options.attestation } : {}),
    ...(options.extensions ? { extensions: options.extensions } : {}),
  };
}

export function toPublicKeyRequestOptions(
  options: PublicKeyRequestOptionsJSON
): PublicKeyCredentialRequestOptions {
  return {
    challenge: base64UrlToArrayBuffer(options.challenge),
    ...(options.timeout !== undefined ? { timeout: options.timeout } : {}),
    ...(options.rpId ? { rpId: options.rpId } : {}),
    ...(options.allowCredentials
      ? { allowCredentials: mapDescriptors(options.allowCredentials) }
      : {}),
    ...(options.userVerification
      ? { userVerification: options.userVerification }
      : {}),
    ...(options.extensions ? { extensions: options.extensions } : {}),
  };
}

export function serializeRegistrationCredential(
  credential: PublicKeyCredential
): Record<string, unknown> {
  const response = credential.response as AuthenticatorAttestationResponse;
  const transports =
    typeof response.getTransports === "function"
      ? response.getTransports()
      : undefined;
  const authData =
    typeof response.getAuthenticatorData === "function"
      ? response.getAuthenticatorData()
      : null;
  const publicKey =
    typeof response.getPublicKey === "function" ? response.getPublicKey() : null;
  const publicKeyAlgorithm =
    typeof response.getPublicKeyAlgorithm === "function"
      ? response.getPublicKeyAlgorithm()
      : undefined;

  return {
    id: credential.id,
    rawId: arrayBufferToBase64Url(credential.rawId),
    type: credential.type,
    ...(credential.authenticatorAttachment
      ? { authenticatorAttachment: credential.authenticatorAttachment }
      : {}),
    clientExtensionResults:
      typeof credential.getClientExtensionResults === "function"
        ? credential.getClientExtensionResults()
        : {},
    response: {
      clientDataJSON: arrayBufferToBase64Url(response.clientDataJSON),
      attestationObject: arrayBufferToBase64Url(response.attestationObject),
      ...(transports ? { transports } : {}),
      ...(authData
        ? { authenticatorData: arrayBufferToBase64Url(authData) }
        : {}),
      ...(publicKeyAlgorithm !== undefined ? { publicKeyAlgorithm } : {}),
      ...(publicKey ? { publicKey: arrayBufferToBase64Url(publicKey) } : {}),
    },
  };
}

export function serializeAuthenticationCredential(
  credential: PublicKeyCredential
): Record<string, unknown> {
  const response = credential.response as AuthenticatorAssertionResponse;
  return {
    id: credential.id,
    rawId: arrayBufferToBase64Url(credential.rawId),
    type: credential.type,
    ...(credential.authenticatorAttachment
      ? { authenticatorAttachment: credential.authenticatorAttachment }
      : {}),
    clientExtensionResults:
      typeof credential.getClientExtensionResults === "function"
        ? credential.getClientExtensionResults()
        : {},
    response: {
      clientDataJSON: arrayBufferToBase64Url(response.clientDataJSON),
      authenticatorData: arrayBufferToBase64Url(response.authenticatorData),
      signature: arrayBufferToBase64Url(response.signature),
      ...(response.userHandle
        ? { userHandle: arrayBufferToBase64Url(response.userHandle) }
        : {}),
    },
  };
}

export async function startPasskeyRegistration(
  options: PublicKeyCreationOptionsJSON
): Promise<Record<string, unknown>> {
  if (!isPasskeySupported()) {
    throw new Error("Passkeys are not supported in this browser.");
  }
  const created = await navigator.credentials.create({
    publicKey: toPublicKeyCreationOptions(options),
  });
  if (!created || created.type !== "public-key") {
    throw new Error("No passkey credential was created.");
  }
  return serializeRegistrationCredential(created as PublicKeyCredential);
}

export async function startPasskeyAuthentication(
  options: PublicKeyRequestOptionsJSON
): Promise<Record<string, unknown>> {
  if (!isPasskeySupported()) {
    throw new Error("Passkeys are not supported in this browser.");
  }
  const assertion = await navigator.credentials.get({
    publicKey: toPublicKeyRequestOptions(options),
  });
  if (!assertion || assertion.type !== "public-key") {
    throw new Error("No passkey assertion was returned.");
  }
  return serializeAuthenticationCredential(assertion as PublicKeyCredential);
}

export function formatPasskeyError(error: unknown, fallback: string): string {
  if (error instanceof DOMException || (error && typeof error === "object" && "name" in error)) {
    const name = String((error as { name?: unknown }).name ?? "");
    if (name === "NotAllowedError") {
      return "Passkey prompt was cancelled or timed out.";
    }
    if (name === "SecurityError") {
      return "Passkeys require a trusted HTTPS origin matching localhost.";
    }
    if (name === "InvalidStateError") {
      return "This passkey is already registered on this device.";
    }
    if (name === "NotSupportedError") {
      return "Passkeys are not supported on this browser or device.";
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
