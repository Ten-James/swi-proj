import { NextResponse } from "next/server";
import { readAgentFields } from "@/lib/agent-fields";
import { createAgent, listAllAgents } from "@/lib/agent-service";
import { withApiErrors } from "@/lib/api-error-response";
import { getCurrentUser } from "@/lib/auth";
import { readJsonObject } from "@/lib/request-body";

async function adminOrError() {
  const admin = await getCurrentUser();
  if (!admin) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (admin.role !== "ADMIN") return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  return null;
}

/** UC5 / OP-07 (v0.4): administrative Agent catalogue including inactive Agents. */
export const GET = withApiErrors("GET /api/admin/agents", async () => {
  const denied = await adminOrError();
  if (denied) return denied;
  return NextResponse.json(await listAllAgents());
});

/** UC5 / OP-07 (v0.4): the Admin adds an active Agent. */
export const POST = withApiErrors("POST /api/admin/agents", async (request: Request) => {
  const denied = await adminOrError();
  if (denied) return denied;

  const body = await readJsonObject(request);
  if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

  const fields = readAgentFields(body, true);
  if (!fields.ok) return NextResponse.json({ error: fields.error }, { status: 400 });
  if (fields.isActive !== undefined) {
    return NextResponse.json({ error: "A new Agent is always active" }, { status: 400 });
  }

  const agent = await createAgent({
    name: fields.name as string,
    description: fields.description,
    requiresApproval: fields.requiresApproval,
  });
  return NextResponse.json(agent, { status: 201 });
});
