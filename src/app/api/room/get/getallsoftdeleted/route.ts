import Room from "@/src/models/roomModel";
import { handleError } from "@/src/utils/errorHandler";
import { NextResponse } from "next/server";
import { verifyAdmin } from "@/src/utils/verifyAdmin";

export async function GET() {
    try {
        const admin = await verifyAdmin();
        if (admin instanceof NextResponse) return admin;

        const rooms = await Room.find({ isSoftDeleted: true }).sort({ createdAt: -1 });
        return NextResponse.json(rooms, { headers: { "Cache-Control": "no-store" } });
    } catch (error: unknown) {
        return handleError(error)
    }
}

