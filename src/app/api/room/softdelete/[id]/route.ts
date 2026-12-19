import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import Reservation from "@/src/models/reservationModel";
import Room from "@/src/models/roomModel";
import type { Context } from "@/src/types/contextTypes";
import { handleError } from "@/src/utils/errorHandler";
import { verifyAdmin } from "@/src/utils/verifyAdmin";

export async function DELETE(_request: NextRequest, context: Context) {
    try {
        const admin = await verifyAdmin();
        if (admin instanceof NextResponse) return admin;

        const { id } = await context.params;
        if (!Types.ObjectId.isValid(id)) {
            return NextResponse.json({ message: "Invalid room ID." }, { status: 400 });
        }

        const now = new Date();
        const legacyHold = await Reservation.exists({
            roomId: id,
            managedHold: { $ne: true },
            status: "pending",
            isSoftDeleted: { $ne: true },
            endingStatusTime: { $gt: now },
        });
        if (!legacyHold) {
            // An active hold and a catalog hide both write to this room document.
            const result = await Room.updateOne({
                _id: id,
                isSoftDeleted: { $ne: true },
                bookingSlots: { $not: { $elemMatch: { state: "held", expiresAt: { $gt: now } } } },
            }, { $set: { isSoftDeleted: true } });
            if (result.matchedCount) return NextResponse.json({ message: "Room hidden from the catalog." });
        }

        const room = await Room.findById(id).select("isSoftDeleted").lean<{ isSoftDeleted?: boolean }>();
        if (!room) return NextResponse.json({ message: "Room not found." }, { status: 404 });
        if (room.isSoftDeleted) return NextResponse.json({ message: "Room hidden from the catalog." });

        return NextResponse.json({ message: "Wait for the room's active reservation hold to finish before hiding it." }, { status: 409 });
    } catch (error) {
        return handleError(error);
    }
}
