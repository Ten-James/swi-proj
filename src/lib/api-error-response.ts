import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { ApiError } from "@/lib/api-error";
import { describeError, logEvent } from "@/lib/log";
import { ReservationRuleViolation, type ReservationRuleCode } from "@/lib/reservation-policy";

const ruleViolationStatus: Record<ReservationRuleCode, number> = {
  NOT_OWNER: 403,
  QUOTA_EXCEEDED: 403,
  INVALID_STATE: 409,
  AFTER_START: 409,
  START_IN_PAST: 400,
  AGENT_INACTIVE: 409,
  AGENT_UNAVAILABLE: 409,
};

interface RequestContext {
  operation: string;
  method?: string;
  path?: string;
  durationMs?: number;
}

/**
 * Domain rejections are expected outcomes: the response (status + `code`) is
 * their record, so they are not logged. Anything else is a technical failure
 * and gets one structured error line.
 */
export function apiErrorResponse(error: unknown, context: RequestContext = { operation: "unknown" }) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ReservationRuleViolation) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: ruleViolationStatus[error.code] },
    );
  }
  logEvent("error", {
    component: "api",
    event: "request_failed",
    ...context,
    ...describeError(error),
    response: 500,
    outcome:
      context.method === undefined || ["GET", "HEAD", "OPTIONS"].includes(context.method)
        ? "request aborted; read-only operation, nothing to verify"
        : "request aborted; client cannot know whether a write committed - verify state before retry",
  });
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

/**
 * Guards the whole Route Handler, including the session lookup, so that a
 * database outage anywhere in the request is logged with its operation and
 * answered with the JSON 500 instead of an empty framework error page.
 */
export function withApiErrors<Context = unknown>(
  operation: string,
  handler: (request: Request, context: Context) => Promise<Response>,
) {
  return async (request: Request, context: Context): Promise<Response> => {
    const started = Date.now();
    try {
      return await handler(request, context);
    } catch (error) {
      // redirect()/notFound() and request-time bailouts (cookies() during prerender) belong to Next.js.
      unstable_rethrow(error);
      return apiErrorResponse(error, {
        operation,
        method: request.method,
        path: new URL(request.url).pathname,
        durationMs: Date.now() - started,
      });
    }
  };
}
