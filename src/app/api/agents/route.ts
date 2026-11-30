import { NextResponse } from "next/server";
import { withApiErrors } from "@/lib/api-error-response";
import { prisma } from "@/lib/prisma";

export const GET = withApiErrors("GET /api/agents", async () => {
  const agents = await prisma.agent.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
  });

  return NextResponse.json(agents);
});
