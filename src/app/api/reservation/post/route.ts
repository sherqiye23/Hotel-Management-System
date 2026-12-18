import { NextRequest, NextResponse } from "next/server";
import { ValidationError } from "yup";
import { newReservationSchema } from "@/src/app/schemas/reservationSchema";
import { createRoomHold, ReservationError } from "@/src/lib/reservations";
import getAuthorizedUser from "@/src/utils/getAuthorizedUser";
import { handleError } from "@/src/utils/errorHandler";
import { connect } from "@/src/dbConfig/dbConfig";

export async function POST(request: NextRequest) {
    try {
        const user = await getAuthorizedUser(request);
        if (user instanceof NextResponse) return user;

        const { roomId, startReservedTime, endReservedTime } = await newReservationSchema.validate(await request.json());
        await connect();
        const hold = await createRoomHold(roomId, user.id, startReservedTime, endReservedTime);
        return NextResponse.json(hold, { status: 201 });
    } catch (error) {
        if (error instanceof ReservationError) return NextResponse.json({ message: error.message }, { status: error.status });
        if (error instanceof ValidationError || error instanceof SyntaxError) {
            return NextResponse.json({ message: "Enter a valid room and reservation date range." }, { status: 400 });
        }
        return handleError(error);
    }
}
