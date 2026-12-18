import { NextResponse } from "next/server";
import Feedback from "@/src/models/feedbackModel";
import { verifyAdmin } from "@/src/utils/verifyAdmin";
import { handleError } from "@/src/utils/errorHandler";

export async function GET() {
    try {
        const admin = await verifyAdmin();
        if (admin instanceof NextResponse) return admin;

        const feedback = await Feedback.find({ isSoftDeleted: { $ne: true } })
            .select("_id fromMail description isRead isSoftDeleted createdAt")
            .sort({ createdAt: -1 })
            .lean();
        return NextResponse.json(feedback, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
        return handleError(error);
    }
}
