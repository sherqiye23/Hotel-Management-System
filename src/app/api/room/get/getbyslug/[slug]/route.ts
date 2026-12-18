import { roomSlugSchema } from "@/src/app/schemas/roomSchemas";
import Rating from "@/src/models/ratingModel";
import Room from "@/src/models/roomModel";
import { connect } from "@/src/dbConfig/dbConfig";
import { earliestCheckIn, listUnavailableDates } from "@/src/lib/reservations";
import { ContextSlug } from "@/src/types/contextTypes";
import type { IRoom } from "@/src/types/modelTypes";
import { handleError } from "@/src/utils/errorHandler";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
    _request: NextRequest,
    context: ContextSlug
) {
    try {
        const reqBody = await context.params;
        const validatedData = await roomSlugSchema.validate(reqBody, { abortEarly: false });
        const { slug } = validatedData;

        await connect();
        const room = await Room.findOne({ slug, isSoftDeleted: false }).select("+bookingSlots").lean<IRoom>();
        if (!room) {
            return NextResponse.json({ message: 'Room not found' }, { status: 404 });
        }

        const [reservations, ratings] = await Promise.all([
            listUnavailableDates(room._id, room.bookingSlots),
            Rating.find({ roomId: room._id }),
        ]);

        return NextResponse.json({
            id: room._id.toString(),
            name: room.name,
            slug: room.slug,
            description: room.description,
            images: room.images,
            pricePerNight: room.pricePerNight,
            earliestCheckIn: earliestCheckIn(),
            reservations,
            ratings,
            averageRating: room.averageRating,
            ratingCount: room.ratingCount,
            isSoftDeleted: room.isSoftDeleted,
            createdAt: room.createdAt,
        }, { status: 200 });

    } catch (error: unknown) {
        return handleError(error)
    }
}
