import { NextResponse } from "next/server";
import { readAgentFields } from "@/lib/agent-fields";
import { updateAgent } from "@/lib/agent-service";
import { withApiErrors } from "@/lib/api-error-response";
import { getCurrentUser } from "@/lib/auth";
import { readJsonObject } from "@/lib/request-body";

/** UC5 / OP-07 (v0.4): the Admin edits, activates or deactivates an Agent and sets requiresApproval. */
export const PATCH = withApiErrors(
  "PATCH /api/admin/agents/[id]",
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const admin = await getCurrentUser();
    if (!admin) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    if (admin.role !== "ADMIN") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

    const body = await readJsonObject(request);
    if (!body) return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });

    const fields = readAgentFields(body, false);
    if (!fields.ok) return NextResponse.json({ error: fields.error }, { status: 400 });
    const change = {
      name: fields.name,
      description: fields.description,
      isActive: fields.isActive,
      requiresApproval: fields.requiresApproval,
    };
    if (Object.values(change).every((value) => value === undefined)) {
      return NextResponse.json({ error: "No change requested" }, { status: 400 });
    }

    const { id } = await context.params;
    return NextResponse.json(await updateAgent(id, change));
  },
);
