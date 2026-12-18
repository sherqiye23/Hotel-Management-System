import { NextRequest, NextResponse } from "next/server";
import { ValidationError } from "yup";
import { adminCancellationSchema, reservationIdSchema } from "@/src/app/schemas/reservationSchema";
import { cancelPaidReservation } from "@/src/lib/adminReservationRefunds";
import { ReservationError } from "@/src/lib/reservations";
import type { Context } from "@/src/types/contextTypes";
import { verifyAdmin } from "@/src/utils/verifyAdmin";

export async function POST(request: NextRequest, context: Context) {
    try {
        const admin = await verifyAdmin();
        if (admin instanceof NextResponse) return admin;

        const { id } = await reservationIdSchema.validate(await context.params);
        const { reason } = await adminCancellationSchema.validate(await request.json());
        const { stripe } = await import("@/src/lib/stripe");
        const result = await cancelPaidReservation(stripe, id, admin.id, reason);
        return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
        if (error instanceof ReservationError) {
            return NextResponse.json({ message: error.message }, { status: error.status });
        }
        if (error instanceof ValidationError || error instanceof SyntaxError) {
            return NextResponse.json({ message: error.message }, { status: 400 });
        }
        console.error("Admin cancellation request failed", error);
        return NextResponse.json({ message: "Could not verify the Stripe payment. Check the reservation and try again." }, { status: 502 });
    }
}
