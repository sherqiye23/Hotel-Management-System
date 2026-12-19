import { NextResponse } from "next/server";
import { handleError } from "@/src/utils/errorHandler";
import { verifyAdmin } from "@/src/utils/verifyAdmin";

export async function DELETE() {
    try {
        const admin = await verifyAdmin();
        if (admin instanceof NextResponse) return admin;

        return NextResponse.json({ message: "Permanent room deletion is disabled. Hide the room instead." }, { status: 410 });
    } catch (error) {
        return handleError(error);
    }
}
