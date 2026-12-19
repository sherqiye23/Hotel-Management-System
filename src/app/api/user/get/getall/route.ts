import { NextResponse } from "next/server";
import User from "@/src/models/userModel";
import { handleError } from "@/src/utils/errorHandler";
import { verifyAdmin } from "@/src/utils/verifyAdmin";

export async function GET() {
    try {
        const admin = await verifyAdmin();
        if (admin instanceof NextResponse) return admin;

        const users = await User.find({})
            .select("_id firstname lastname email isAdmin createdAt +deactivatedAt")
            .sort({ createdAt: -1 })
            .lean();
        return NextResponse.json(users, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
        return handleError(error);
    }
}
