import { NextResponse } from "next/server";
import { withApiErrors } from "@/lib/api-error-response";
import { getCurrentUser } from "@/lib/auth";
import { readJsonObject, readReservationFields } from "@/lib/request-body";
import { createReservation, listPublicReservations } from "@/lib/reservation-service";

export const GET = withApiErrors("GET /api/reservations", async () => {
  return NextResponse.json(await listPublicReservations());
});

export const POST = withApiErrors("POST /api/reservations", async (request: Request) => {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const body = await readJsonObject(request);
  if (!body) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const fields = readReservationFields(body);
  if (!fields.ok) {
    return NextResponse.json({ error: fields.error }, { status: 400 });
  }

  const reservation = await createReservation({
    userId: currentUser.id,
    agentId: fields.agentId,
    startTime: fields.startTime,
    endTime: fields.endTime,
    note: fields.note,
  });
  return NextResponse.json(
    { id: reservation.id, agentId: reservation.agentId, status: reservation.status },
    { status: 201 },
  );
});
