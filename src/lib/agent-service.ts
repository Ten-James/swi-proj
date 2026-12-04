import { Prisma } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api-error";
import { prisma } from "@/lib/prisma";

/**
 * UC5 / OP-07 (v0.4): the only writer of the Agent catalogue. Agents are never deleted, so
 * their historical Reservations are preserved; deactivation only stops new allocations (BR-05).
 * Capacity stays 1 (exclusive Agent, BR-02) and is not editable.
 */

export interface AgentDraft {
  name: string;
  description?: string | null;
  requiresApproval?: boolean;
}

export interface AgentChange {
  name?: string;
  description?: string | null;
  isActive?: boolean;
  requiresApproval?: boolean;
}

const DUPLICATE_NAME = "An Agent with this name already exists";

function isUniqueViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** Administrative catalogue, inactive Agents included (the public list shows active ones only). */
export function listAllAgents() {
  return prisma.agent.findMany({ orderBy: { name: "asc" } });
}

export async function createAgent(draft: AgentDraft) {
  try {
    return await prisma.agent.create({
      data: {
        name: draft.name,
        description: draft.description ?? null,
        requiresApproval: draft.requiresApproval ?? false,
        capacity: 1,
        isActive: true,
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new ApiError(409, DUPLICATE_NAME);
    throw error;
  }
}

/**
 * A change of `requiresApproval` applies to Reservations created afterwards; existing
 * PENDING_APPROVAL requests keep waiting for a decision (OP-05).
 */
export async function updateAgent(agentId: string, change: AgentChange) {
  try {
    return await prisma.agent.update({ where: { id: agentId }, data: change });
  } catch (error) {
    if (isUniqueViolation(error)) throw new ApiError(409, DUPLICATE_NAME);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      throw new ApiError(404, "Agent not found");
    }
    throw error;
  }
}
