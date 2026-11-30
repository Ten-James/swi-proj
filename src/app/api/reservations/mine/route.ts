import { NextResponse } from "next/server";
import { withApiErrors } from "@/lib/api-error-response";
import { getCurrentUser } from "@/lib/auth";
import { listUserReservations } from "@/lib/reservation-service";

export const GET = withApiErrors("GET /api/reservations/mine", async () => {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  return NextResponse.json(await listUserReservations(user.id));
});
