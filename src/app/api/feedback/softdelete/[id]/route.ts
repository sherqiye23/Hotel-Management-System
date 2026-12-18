import { NextRequest, NextResponse } from "next/server";
import Feedback from "@/src/models/feedbackModel";
import { verifyAdmin } from "@/src/utils/verifyAdmin";
import { handleError } from "@/src/utils/errorHandler";
import { Types } from "mongoose";
import type { Context } from "@/src/types/contextTypes";

export async function DELETE(_request: NextRequest, context: Context) {
    try {
        const admin = await verifyAdmin();
        if (admin instanceof NextResponse) return admin;

        const { id } = await context.params;
        if (!Types.ObjectId.isValid(id)) {
            return NextResponse.json({ message: "Invalid feedback ID." }, { status: 400 });
        }

        const result = await Feedback.updateOne({ _id: id }, { $set: { isSoftDeleted: true } });
        if (!result.matchedCount) {
            return NextResponse.json({ message: "Feedback not found." }, { status: 404 });
        }

        return NextResponse.json({ message: "Feedback archived." });
    } catch (error) {
        return handleError(error);
    }
}
