import { randomUUID } from "node:crypto";
import { mongo, Types } from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import User from "@/src/models/userModel";
import type { Context } from "@/src/types/contextTypes";
import { handleError } from "@/src/utils/errorHandler";
import { verifyAdmin } from "@/src/utils/verifyAdmin";

async function changeRole(adminId: string, id: string, isAdmin: boolean) {
    // Serialize role changes across requests, including on the standalone demo database.
    const locks = User.db.collection<{ _id: string; token: string; expiresAt: Date }>("adminOperationLocks");
    const token = randomUUID();
    const now = new Date();
    try {
        await locks.findOneAndUpdate(
            { _id: "user-role", expiresAt: { $lte: now } },
            { $set: { token, expiresAt: new Date(now.getTime() + 120_000) } },
            { upsert: true, maxTimeMS: 5000 },
        );
    } catch (error) {
        if (error instanceof mongo.MongoServerError && error.code === 11000) {
            return NextResponse.json({ message: "Another role change is in progress. Try again." }, { status: 409 });
        }
        throw error;
    }

    try {
        // An administrator can lose their role between entering this route and acquiring the lock.
        if (!await User.exists({ _id: adminId, isAdmin: true, deactivatedAt: null }).maxTimeMS(5000)) {
            return NextResponse.json({ message: "Administrator access required." }, { status: 403 });
        }

        const user = await User.findOneAndUpdate({ _id: id, deactivatedAt: null }, { $set: { isAdmin } }, { new: true })
            .select("_id firstname lastname email isAdmin createdAt")
            .maxTimeMS(5000)
            .lean();
        if (!user) {
            const exists = await User.exists({ _id: id });
            return NextResponse.json({ message: exists ? "Reactivate the account before changing its role." : "User not found." }, { status: exists ? 409 : 404 });
        }

        return NextResponse.json(user, { headers: { "Cache-Control": "no-store" } });
    } finally {
        try {
            await locks.deleteOne({ _id: "user-role", token });
        } catch (error) {
            console.error("Could not release the admin role lock", error);
        }
    }
}

export async function PATCH(request: NextRequest, context: Context) {
    try {
        const admin = await verifyAdmin();
        if (admin instanceof NextResponse) return admin;

        const { id } = await context.params;
        if (!Types.ObjectId.isValid(id)) {
            return NextResponse.json({ message: "Invalid user ID." }, { status: 400 });
        }
        if (id.toLowerCase() === admin.id.toLowerCase()) {
            return NextResponse.json({ message: "You cannot change your own role." }, { status: 403 });
        }

        const body = await request.json();
        if (typeof body?.isAdmin !== "boolean") {
            return NextResponse.json({ message: "Specify the new administrator status." }, { status: 400 });
        }

        return await changeRole(admin.id, id, body.isAdmin);
    } catch (error) {
        if (error instanceof SyntaxError) {
            return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
        }
        return handleError(error);
    }
}
