import { NextRequest, NextResponse } from "next/server";
import { ValidationError } from "yup";
import { reservationIdSchema } from "@/src/app/schemas/reservationSchema";
import { connect } from "@/src/dbConfig/dbConfig";
import { reservationPaymentStatus } from "@/src/lib/reservations";
import Reservation from "@/src/models/reservationModel";
import type { Context } from "@/src/types/contextTypes";
import type { IReservation, ReservationPaymentStatus } from "@/src/types/modelTypes";
import { handleError } from "@/src/utils/errorHandler";
import getAuthorizedUser from "@/src/utils/getAuthorizedUser";

export async function GET(request: NextRequest, context: Context) {
    try {
        const user = await getAuthorizedUser(request);
        if (user instanceof NextResponse) return user;

        const { id } = await reservationIdSchema.validate(await context.params);
        await connect();
        const reservation = await Reservation.findOne({ _id: id, userId: user.id, isSoftDeleted: { $ne: true } })
            .select("+refundStatus").populate("roomId", "slug isSoftDeleted")
            .lean<Omit<IReservation, "roomId"> & { roomId: { slug: string; isSoftDeleted?: boolean } | null }>();
        if (!reservation) return NextResponse.json({ message: "Reservation not found." }, { status: 404 });

        const status: ReservationPaymentStatus = {
            id,
            roomSlug: reservation.roomId?.isSoftDeleted ? undefined : reservation.roomId?.slug,
            status: reservationPaymentStatus(reservation),
            depositPaid: reservation.depositPaid,
            expiresAt: reservation.endingStatusTime?.toISOString() ?? null,
        };
        return NextResponse.json(status, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
        if (error instanceof ValidationError) return NextResponse.json({ message: "Invalid reservation ID." }, { status: 400 });
        return handleError(error);
    }
}
