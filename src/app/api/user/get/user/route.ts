import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import User from "@/src/models/userModel";
import { MyJwtPayload } from "@/src/types/jwtType";
import { handleError } from "@/src/utils/errorHandler";
import { connect } from "@/src/dbConfig/dbConfig";
import type { IReservationContextType, UserInfoContextType } from "@/src/types/contextTypes";
import type { IReservation } from "@/src/types/modelTypes";

type ProfileRecord = Omit<UserInfoContextType, "password" | "reservedRooms"> & {
    reservedRooms?: (IReservationContextType & Pick<IReservation, "adminCancellation">)[];
};

export async function GET(request: NextRequest) {
    try {
        const accessToken = request.cookies.get("accessToken")?.value;
        if (!accessToken) {
            return NextResponse.json(
                { message: "Token not found" },
                { status: 401 },
            );
        }
        let payload: MyJwtPayload;
        try {
            payload = jwt.verify(
                accessToken,
                process.env.JWT_SECRET!,
            ) as MyJwtPayload;
        } catch {
            return NextResponse.json(
                { message: "Token is invalid" },
                { status: 401 },
            );
        }

        await connect();
        const user = await User.findById(payload.id)
            .select("-password")
            .select("-refreshToken")
            .select("-__v")
            .populate({
                path: "reservedRooms",
                match: { userId: payload.id },
                select: "+refundStatus +adminCancellation",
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

        const reservedRooms = (user.reservedRooms ?? []).map(({ adminCancellation, ...reservation }) => ({
            ...reservation,
            cancellationReason: reservation.status === "cancelled" ? adminCancellation?.reason : undefined,
        }));
        return NextResponse.json({ ...user, reservedRooms }, { headers: { "Cache-Control": "no-store" } });
    } catch (error: unknown) {
        return handleError(error);
    }
}
