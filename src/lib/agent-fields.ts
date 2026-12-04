import { type JsonObject, optionalBoolean, optionalString } from "@/lib/request-body";

export const MAX_AGENT_NAME_LENGTH = 100;
export const MAX_AGENT_DESCRIPTION_LENGTH = 500;

export type AgentFields =
  | { ok: true; name?: string; description?: string | null; isActive?: boolean; requiresApproval?: boolean }
  | { ok: false; error: string };

/**
 * Transport validation of Agent administration (UC5): a name of 2–100 characters, a description
 * of at most 500 characters (empty clears it) and boolean flags. `requireName` is used by create.
 */
export function readAgentFields(body: JsonObject, requireName: boolean): AgentFields {
  const rawName = body.name;
  const rawDescription = body.description;
  if (rawName !== undefined && typeof rawName !== "string") return { ok: false, error: "name must be a string" };
  if (rawDescription !== undefined && rawDescription !== null && typeof rawDescription !== "string") {
    return { ok: false, error: "description must be a string" };
  }
  for (const flag of ["isActive", "requiresApproval"]) {
    if (body[flag] !== undefined && typeof body[flag] !== "boolean") {
      return { ok: false, error: `${flag} must be true or false` };
    }
  }

  const name = optionalString(body, "name")?.trim();
  if (requireName && name === undefined) return { ok: false, error: "name is required" };
  if (name !== undefined && (name.length < 2 || name.length > MAX_AGENT_NAME_LENGTH)) {
    return { ok: false, error: `name must contain between 2 and ${MAX_AGENT_NAME_LENGTH} characters` };
  }
  const description =
    rawDescription === undefined ? undefined : (optionalString(body, "description")?.trim() || null);
  if (description && description.length > MAX_AGENT_DESCRIPTION_LENGTH) {
    return { ok: false, error: `description must have at most ${MAX_AGENT_DESCRIPTION_LENGTH} characters` };
  }
  return {
    ok: true,
    name,
    description,
    isActive: optionalBoolean(body, "isActive"),
    requiresApproval: optionalBoolean(body, "requiresApproval"),
  };
}
