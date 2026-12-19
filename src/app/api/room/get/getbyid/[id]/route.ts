import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connect } from "@/src/dbConfig/dbConfig";
import { listUnavailableDates } from "@/src/lib/reservations";
import Room from "@/src/models/roomModel";
import type { Context } from "@/src/types/contextTypes";
import type { IRoom } from "@/src/types/modelTypes";
import { handleError } from "@/src/utils/errorHandler";

export async function GET(_request: NextRequest, context: Context) {
    try {
        const { id } = await context.params;
        if (!Types.ObjectId.isValid(id)) {
            return NextResponse.json({ message: "Invalid room ID." }, { status: 400 });
        }

        await connect();
        const room = await Room.findOne({ _id: id, isSoftDeleted: false })
            .select("name description images pricePerNight ratings averageRating ratingCount isSoftDeleted createdAt +bookingSlots")
            .populate("ratings", "value createdAt")
            .lean<IRoom>();
        if (!room) return NextResponse.json({ message: "Room not found." }, { status: 404 });

        return NextResponse.json({
            name: room.name,
            description: room.description,
            images: room.images,
            pricePerNight: room.pricePerNight,
            reservations: await listUnavailableDates(room._id, room.bookingSlots),
            ratings: room.ratings,
            averageRating: room.averageRating,
            ratingCount: room.ratingCount,
            isSoftDeleted: room.isSoftDeleted,
            createdAt: room.createdAt,
        });
    } catch (error) {
        return handleError(error);
    }
}
