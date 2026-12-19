import { NextRequest, NextResponse } from "next/server";
import User from "@/src/models/userModel";
import { summarizeFrontDesk } from "@/src/lib/frontDesk";
import { handleError } from "@/src/utils/errorHandler";
import getAuthorizedUser from "@/src/utils/getAuthorizedUser";
import type { IReservationContextType, UserInfoContextType } from "@/src/types/contextTypes";
import type { IReservation } from "@/src/types/modelTypes";

type ProfileRecord = Omit<UserInfoContextType, "password" | "reservedRooms"> & {
    reservedRooms?: (Omit<IReservationContextType, "frontDesk"> & Pick<IReservation, "adminCancellation" | "frontDesk">)[];
};

export async function GET(request: NextRequest) {
    try {
        const payload = await getAuthorizedUser(request);
        if (payload instanceof NextResponse) return payload;
        const user = await User.findById(payload.id)
            .select("-password")
            .select("-refreshToken")
            .select("-__v")
            .populate({
                path: "reservedRooms",
                match: { userId: payload.id },
                select: "+refundStatus +adminCancellation +frontDesk",
                populate: {
                    path: "roomId",
                    model: "Room"
                },
                options: {
                    sort: { 'createdAt': -1 }
                }
            })
            .populate({
                path: "ratings",
                populate: {
                    path: "roomId",
                    model: "Room"
                },
                options: {
                    sort: { 'createdAt': -1 }
                }
            })
            .lean<ProfileRecord>();


        if (!user) return NextResponse.json({ message: 'User not found' }, { status: 404 });

        const reservedRooms = (user.reservedRooms ?? []).map(({ adminCancellation, frontDesk, ...reservation }) => ({
            ...reservation,
            cancellationReason: reservation.status === "cancelled" ? adminCancellation?.reason : undefined,
            frontDesk: reservation.status === "confirmed" ? summarizeFrontDesk({ frontDesk, remainingAmount: reservation.remainingAmount }) : undefined,
        }));
        return NextResponse.json({ ...user, reservedRooms }, { headers: { "Cache-Control": "no-store" } });
    } catch (error: unknown) {
        return handleError(error);
    }
}
