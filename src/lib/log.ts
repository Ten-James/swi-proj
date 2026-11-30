/**
 * Minimal structured log (C10): one JSON line per event on stdout/stderr.
 *
 * Logged on purpose: technical failures and process start. Not logged: normal
 * success and domain rejections (4xx) — the HTTP response and the stored state
 * are their evidence. Never pass request bodies, cookies, tokens, passwords,
 * e-mails, names or Reservation notes; ids are fine.
 */
type Level = "info" | "error";

export interface LogFields {
  component: string;
  operation: string;
  event: string;
  [key: string]: string | number | boolean | undefined;
}

export function logEvent(level: Level, fields: LogFields) {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, ...fields });
  if (level === "error") console.error(line);
  else console.log(line);
}

const MAX_STACK_FRAMES = 8;

/**
 * Error type and origin for diagnosis without leaking data: Prisma validation
 * messages can echo query arguments, so only the error code, the failing Prisma
 * call, the driver error kind, the last message line (truncated) and the stack
 * frames (`at …` lines only — never the message part of `error.stack`) are kept.
 */
export function describeError(error: unknown) {
  if (!(error instanceof Error)) return { errorType: typeof error };
  const record = error as Error & {
    code?: unknown;
    meta?: { modelName?: unknown; driverAdapterError?: { cause?: { kind?: unknown } } };
  };
  const lines = error.message.split("\n").map((line) => line.trim()).filter(Boolean);
  const prismaCall = /Invalid `([^`]+)` invocation/.exec(error.message)?.[1];
  return {
    errorType: error.name,
    errorCode: typeof record.code === "string" ? record.code : undefined,
    prismaCall,
    model: typeof record.meta?.modelName === "string" ? record.meta.modelName : undefined,
    driverError:
      typeof record.meta?.driverAdapterError?.cause?.kind === "string"
        ? record.meta.driverAdapterError.cause.kind
        : undefined,
    // Validation and other Prisma client errors may quote argument values (e-mail, note):
    // their type, code and call are enough. Known request errors end with a fixed description.
    message:
      error.name.startsWith("PrismaClient") && error.name !== "PrismaClientKnownRequestError"
        ? undefined
        : (lines.at(-1) ?? "").slice(0, 200),
    stack: stackFrames(error),
  };
}

function stackFrames(error: Error) {
  const frames = (error.stack ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("at "))
    .slice(0, MAX_STACK_FRAMES);
  return frames.length > 0 ? frames.join(" | ") : undefined;
}
