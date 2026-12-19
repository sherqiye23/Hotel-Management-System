import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import Room from "@/src/models/roomModel";
import type { Context } from "@/src/types/contextTypes";
import { handleError } from "@/src/utils/errorHandler";
import { verifyAdmin } from "@/src/utils/verifyAdmin";

export async function PATCH(_request: NextRequest, context: Context) {
    try {
        const admin = await verifyAdmin();
        if (admin instanceof NextResponse) return admin;

        const { id } = await context.params;
        if (!Types.ObjectId.isValid(id)) {
            return NextResponse.json({ message: "Invalid room ID." }, { status: 400 });
        }
        const result = await Room.updateOne({ _id: id }, { $set: { isSoftDeleted: false } });
        if (!result.matchedCount) return NextResponse.json({ message: "Room not found." }, { status: 404 });

        return NextResponse.json({ message: "Room restored to the catalog." });
    } catch (error) {
        return handleError(error);
    }
}
