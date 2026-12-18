import { NextRequest, NextResponse } from "next/server";
import { ValidationError } from "yup";
import { reservationIdSchema } from "@/src/app/schemas/reservationSchema";
import { connect } from "@/src/dbConfig/dbConfig";
import { releaseRoomHold } from "@/src/lib/reservations";
import Reservation from "@/src/models/reservationModel";
import type { Context } from "@/src/types/contextTypes";
import { handleError } from "@/src/utils/errorHandler";
import { verifyAdmin } from "@/src/utils/verifyAdmin";

export async function DELETE(_request: NextRequest, context: Context) {
    try {
        const admin = await verifyAdmin();
        if (admin instanceof NextResponse) return admin;

        const { id } = await reservationIdSchema.validate(await context.params);
        await connect();
        const cancelled = await Reservation.findOneAndUpdate({
            _id: id, status: { $ne: "confirmed" },
            paymentStartedAt: { $exists: false }, stripePaymentIntentId: { $exists: false },
        }, { $set: { status: "cancelled", isSoftDeleted: true, endingStatusTime: null } }, { new: true });

        if (!cancelled) {
            const exists = await Reservation.exists({ _id: id });
            return NextResponse.json({
                message: exists ? "Reservations with payment activity cannot be cancelled here." : "Reservation not found.",
            }, { status: exists ? 409 : 404 });
        }

        await releaseRoomHold(cancelled);
        return NextResponse.json({ message: "Reservation cancelled." });
    } catch (error) {
        if (error instanceof ValidationError) return NextResponse.json({ message: "Invalid reservation ID." }, { status: 400 });
        return handleError(error);
    }
}
