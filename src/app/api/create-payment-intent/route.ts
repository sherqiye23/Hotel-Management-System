import { NextRequest, NextResponse } from "next/server";
import { ValidationError } from "yup";
import { paymentReservationSchema } from "@/src/app/schemas/reservationSchema";
import { connect } from "@/src/dbConfig/dbConfig";
import { ReservationError, startReservationPayment } from "@/src/lib/reservations";
import getAuthorizedUser from "@/src/utils/getAuthorizedUser";

export async function POST(request: NextRequest) {
    try {
        const user = await getAuthorizedUser(request);
        if (user instanceof NextResponse) return user;

        const { reservationId } = await paymentReservationSchema.validate(await request.json());
        await connect();
        const { stripe } = await import("@/src/lib/stripe");
        const payment = await startReservationPayment(stripe, reservationId, user.id);
        return NextResponse.json(payment, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
        if (error instanceof ReservationError) return NextResponse.json({ message: error.message }, { status: error.status });
        if (error instanceof ValidationError || error instanceof SyntaxError) {
            return NextResponse.json({ message: "Enter a valid reservation ID." }, { status: 400 });
        }
        console.error("Reservation payment could not be initialized", error);
        return NextResponse.json({ message: "Payment is temporarily unavailable. Please try again." }, { status: 502 });
    }
}
