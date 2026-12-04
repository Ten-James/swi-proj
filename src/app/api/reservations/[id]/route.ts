import { NextResponse } from "next/server";
import { withApiErrors } from "@/lib/api-error-response";
import { getCurrentUser } from "@/lib/auth";
import { readJsonObject, readReservationFields } from "@/lib/request-body";
import { editReservation } from "@/lib/reservation-service";

/** UC4 / OP-06 (v0.4): the owner edits Agent, interval and note of a future CONFIRMED Reservation. */
export const PATCH = withApiErrors(
  "PATCH /api/reservations/[id]",
  async (request: Request, context: { params: Promise<{ id: string }> }) => {
    const actor = await getCurrentUser();
    if (!actor) {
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

    const { id } = await context.params;
    const reservation = await editReservation(
      id,
      { agentId: fields.agentId, startTime: fields.startTime, endTime: fields.endTime, note: fields.note },
      actor,
    );
    return NextResponse.json({ id: reservation.id, agentId: reservation.agentId, status: reservation.status });
  },
);
