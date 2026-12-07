import {
  decodeJwtPayload,
  verifyFirebaseToken,
  type AuthenticatedUser,
  type FirebaseAuthErrorCode,
  type FirebaseAuthFailure,
  type FirebaseAuthResult,
  type FirebaseAuthSuccess,
} from "./_firebaseAuth";

export { decodeJwtPayload, verifyFirebaseToken };
export type {
  AuthenticatedUser,
  FirebaseAuthErrorCode,
  FirebaseAuthFailure,
  FirebaseAuthResult,
  FirebaseAuthSuccess,
};

export type AuthedRouteHandler = (
  body: Record<string, unknown>,
  auth: AuthenticatedUser
) => Promise<Response> | Response;

export type EdgeRequestHandler = (req: Request) => Promise<Response>;

// CORS headers for Capacitor (Mobile) and Localhost (Dev)
export const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Expose-Headers":
    "Retry-After, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset",
};

/**
 * Creates a standard JSON Response object with the appropriate CORS headers.
 */
export function createJsonResponse(
  body: unknown,
  status: number,
  extraHeaders: Record<string, string> = {}
): Response {
  const safeExtra =
    extraHeaders &&
    typeof extraHeaders === "object" &&
    !Array.isArray(extraHeaders)
      ? extraHeaders
      : {};
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      ...safeExtra,
      "Content-Type": "application/json",
    },
  });
}

/**
 * Higher-order wrapper that handles CORS, Method checking,
 * Token Verification, JSON body validation, and Error Handling.
 */
export function withAuth(handler: AuthedRouteHandler): EdgeRequestHandler {
  return async function (req: Request): Promise<Response> {
    if (req.method === "OPTIONS") {
      return new Response(null, { status: 200, headers: corsHeaders });
    }

    // Enforce POST
    if (req.method !== "POST") {
      return createJsonResponse({ error: "Method not allowed" }, 405);
    }

    try {
      // Verify Authorization
      const authHeader = req.headers.get("Authorization");
      const match = authHeader?.match(/^Bearer\s+(.+)$/i);
      const idToken = match ? match[1].trim() : "";

      if (!idToken) {
        return createJsonResponse(
          { error: "Missing authorization header" },
          401
        );
      }

      const authResult = await verifyFirebaseToken(idToken);
      if (authResult.valid === false) {
        return createJsonResponse(
          { error: authResult.error },
          authResult.status
        );
      }

      // Parse JSON body safely
      let body: unknown;
      try {
        body = await req.json();
      } catch {
        return createJsonResponse({ error: "Invalid JSON body" }, 400);
      }

      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return createJsonResponse({ error: "Invalid JSON body" }, 400);
      }

      return await handler(body as Record<string, unknown>, {
        uid: authResult.uid,
        email: authResult.email,
        signInProvider: authResult.signInProvider,
      });
    } catch (error: unknown) {
      console.error("Server Error:", error);
      const errorMessage =
        error instanceof Error && error.message
          ? error.message
          : "Internal server error";
      return createJsonResponse({ error: errorMessage }, 500);
    }
  };
}
