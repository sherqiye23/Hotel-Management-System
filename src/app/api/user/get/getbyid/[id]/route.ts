import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import User from "@/src/models/userModel";
import type { Context } from "@/src/types/contextTypes";
import { handleError } from "@/src/utils/errorHandler";
import { verifyAdmin } from "@/src/utils/verifyAdmin";

export async function GET(_request: NextRequest, context: Context) {
    try {
        const admin = await verifyAdmin();
        if (admin instanceof NextResponse) return admin;

        const { id } = await context.params;
        if (!Types.ObjectId.isValid(id)) {
            return NextResponse.json({ message: "Invalid user ID." }, { status: 400 });
        }

        const user = await User.findById(id)
            .select("firstname lastname email isAdmin reservedRooms ratings createdAt +deactivatedAt")
            .populate({
                path: "reservedRooms",
                select: "roomId startReservedTime endReservedTime status createdAt",
                populate: { path: "roomId", select: "name slug" },
                options: { sort: { createdAt: -1 } },
            })
            .populate({
                path: "ratings",
                select: "roomId value createdAt",
                populate: { path: "roomId", select: "name slug" },
                options: { sort: { createdAt: -1 } },
            });

        if (!user) return NextResponse.json({ message: "User not found." }, { status: 404 });

        return NextResponse.json({
            id: user.id,
            firstname: user.firstname,
            lastname: user.lastname,
            email: user.email,
            isAdmin: user.isAdmin,
            deactivatedAt: user.deactivatedAt ?? null,
            reservedRooms: user.reservedRooms,
            ratings: user.ratings,
            createdAt: user.createdAt,
        }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
        return handleError(error);
    }
}
