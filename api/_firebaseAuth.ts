export interface AuthenticatedUser {
  uid: string;
  email: string | null;
  signInProvider: string;
}

export interface FirebaseAuthSuccess extends AuthenticatedUser {
  valid: true;
}

export type FirebaseAuthErrorCode =
  | "INVALID_TOKEN"
  | "ANONYMOUS_NOT_ALLOWED"
  | "USER_DISABLED";

export interface FirebaseAuthFailure {
  valid: false;
  status: 401 | 403;
  code: FirebaseAuthErrorCode;
  error: string;
}

export type FirebaseAuthResult = FirebaseAuthSuccess | FirebaseAuthFailure;

interface FirebaseLookupUser {
  localId?: unknown;
  email?: unknown;
  disabled?: unknown;
  providerUserInfo?: unknown;
}

const BASE64URL_SEGMENT_PATTERN = /^[A-Za-z0-9_-]+$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const INVALID_TOKEN_RESULT: FirebaseAuthFailure = {
  valid: false,
  status: 401,
  code: "INVALID_TOKEN",
  error: "Unauthorized: Invalid token",
};

const ANONYMOUS_NOT_ALLOWED_RESULT: FirebaseAuthFailure = {
  valid: false,
  status: 403,
  code: "ANONYMOUS_NOT_ALLOWED",
  error: "Forbidden: Anonymous accounts are not allowed",
};

const USER_DISABLED_RESULT: FirebaseAuthFailure = {
  valid: false,
  status: 403,
  code: "USER_DISABLED",
  error: "Forbidden: Account is disabled",
};

/**
 * Decodes the payload segment of a JWT using Web Standard APIs only (Edge-safe).
 * Does not verify cryptographic signatures; Firebase accounts:lookup performs signature verification.
 */
export function decodeJwtPayload(token: unknown): Record<string, unknown> | null {
  if (typeof token !== "string" || token.length === 0 || /\s/.test(token)) {
    return null;
  }

  const segments = token.split(".");
  if (segments.length !== 3) {
    return null;
  }

  for (const segment of segments) {
    if (!BASE64URL_SEGMENT_PATTERN.test(segment)) {
      return null;
    }
  }

  const payloadSegment = segments[1];
  if (payloadSegment.length % 4 === 1) {
    return null;
  }

  const base64 = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
  const padLength = (4 - (base64.length % 4)) % 4;
  const padded = base64 + "=".repeat(padLength);

  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Verifies a Firebase ID token using the Firebase Auth REST API and enforces
 * non-anonymous, active account policy.
 */
export async function verifyFirebaseToken(
  token: unknown
): Promise<FirebaseAuthResult> {
  const apiKey = process.env.VITE_FIREBASE_API_KEY;
  if (!apiKey) {
    throw new Error("Server configuration error: Missing Firebase API key");
  }

  const payload = decodeJwtPayload(token);
  if (!payload) {
    return { ...INVALID_TOKEN_RESULT };
  }

  const rawProvider = isRecord(payload.firebase)
    ? payload.firebase.sign_in_provider
    : undefined;

  if (
    typeof rawProvider === "string" &&
    rawProvider.trim().toLowerCase() === "anonymous"
  ) {
    return { ...ANONYMOUS_NOT_ALLOWED_RESULT };
  }

  if (typeof rawProvider !== "string" || rawProvider.trim().length === 0) {
    return { ...INVALID_TOKEN_RESULT };
  }

  const signInProvider = rawProvider.trim();

  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
    }
  );

  if (response.status >= 500) {
    throw new Error("Auth verification service unavailable");
  }
  if (!response.ok) {
    return { ...INVALID_TOKEN_RESULT };
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    return { ...INVALID_TOKEN_RESULT };
  }

  const users = isRecord(data) ? data.users : undefined;
  if (!Array.isArray(users) || users.length === 0 || !isRecord(users[0])) {
    return { ...INVALID_TOKEN_RESULT };
  }

  const user = users[0] as FirebaseLookupUser;
  if (typeof user.localId !== "string" || user.localId.length === 0) {
    return { ...INVALID_TOKEN_RESULT };
  }

  const tokenUid =
    typeof payload.sub === "string" && payload.sub.length > 0
      ? payload.sub
      : typeof payload.user_id === "string" && payload.user_id.length > 0
        ? payload.user_id
        : null;

  if (tokenUid && tokenUid !== user.localId) {
    return { ...INVALID_TOKEN_RESULT };
  }
  if (user.disabled === true) {
    return { ...USER_DISABLED_RESULT };
  }

  const hasLinkedProvider =
    Array.isArray(user.providerUserInfo) &&
    user.providerUserInfo.some(
      (provider: unknown) =>
        isRecord(provider) &&
        typeof provider.providerId === "string" &&
        provider.providerId.trim().length > 0 &&
        provider.providerId.trim().toLowerCase() !== "anonymous"
    );
  const hasEmail =
    typeof user.email === "string" && user.email.trim().length > 0;

  if (!hasLinkedProvider && !hasEmail) {
    return { ...ANONYMOUS_NOT_ALLOWED_RESULT };
  }

  return {
    valid: true,
    uid: user.localId,
    email: typeof user.email === "string" ? user.email : null,
    signInProvider,
  };
}
