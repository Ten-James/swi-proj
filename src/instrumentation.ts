import type { Instrumentation } from "next";
import { describeError, logEvent } from "@/lib/log";

/** C10: one start record per server instance, so a restart is visible in the log. */
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const databaseFile = (process.env.DATABASE_URL ?? "file:./dev.db").split(/[\\/:]/).at(-1);
  logEvent("info", {
    component: "server",
    operation: "startup",
    event: "app_start",
    pid: process.pid,
    nodeEnv: process.env.NODE_ENV,
    database: databaseFile,
  });
}

/** Failures outside the API guard (page rendering, server components). */
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  logEvent("error", {
    component: context.routeType,
    operation: context.routePath,
    event: "request_failed",
    method: request.method,
    path: request.path.split("?")[0],
    ...describeError(error),
  });
};
