import { Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import User from "@/src/models/userModel";
import type { Context } from "@/src/types/contextTypes";
import { handleError } from "@/src/utils/errorHandler";
import { verifyAdmin } from "@/src/utils/verifyAdmin";

export async function PATCH(request: NextRequest, context: Context) {
    try {
        const admin = await verifyAdmin();
        if (admin instanceof NextResponse) return admin;

        const { id } = await context.params;
        if (!Types.ObjectId.isValid(id)) {
            return NextResponse.json({ message: "Invalid user ID." }, { status: 400 });
        }

        const body = await request.json();
        if (typeof body?.active !== "boolean") {
            return NextResponse.json({ message: "Specify whether the account should be active." }, { status: 400 });
        }

        const active = body.active;
        if (active) {
            const result = await User.updateOne({ _id: id }, { $set: { deactivatedAt: null } });
            if (result.matchedCount) return NextResponse.json({ message: "Account reactivated." });
        } else {
            const result = await User.updateOne({ _id: id, isAdmin: { $ne: true }, deactivatedAt: null }, {
                $set: { deactivatedAt: new Date(), refreshToken: null },
                $inc: { sessionVersion: 1 },
                $unset: { passwordReset: 1 },
            });
            if (result.matchedCount) return NextResponse.json({ message: "Account deactivated." });

            const user = await User.findById(id).select("isAdmin +deactivatedAt").lean<{ isAdmin: boolean; deactivatedAt?: Date }>();
            if (user?.isAdmin) {
                return NextResponse.json({ message: "Remove administrator access before deactivating this account." }, { status: 409 });
            }
            if (user?.deactivatedAt) return NextResponse.json({ message: "Account deactivated." });
            if (user) return NextResponse.json({ message: "Account status changed. Try again." }, { status: 409 });
        }

        return NextResponse.json({ message: "User not found." }, { status: 404 });
    } catch (error) {
        if (error instanceof SyntaxError) return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
        return handleError(error);
    }
}
