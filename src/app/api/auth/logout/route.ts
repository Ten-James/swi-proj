import { NextResponse } from "next/server";
import { withApiErrors } from "@/lib/api-error-response";
import { deleteCurrentSession } from "@/lib/auth";

export const POST = withApiErrors("POST /api/auth/logout", async () => {
  await deleteCurrentSession();
  return NextResponse.json({ success: true });
});
