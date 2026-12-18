import { listAdminReservations } from "@/src/lib/adminReservations";
import { handleError } from "@/src/utils/errorHandler";
import { verifyAdmin } from "@/src/utils/verifyAdmin";
import { NextResponse } from "next/server";

export async function GET() {
    try {
        const admin = await verifyAdmin();
        if (admin instanceof NextResponse) return admin;

        return NextResponse.json(await listAdminReservations(false), { headers: { "Cache-Control": "no-store" } });
    } catch (error: unknown) {
        return handleError(error);
    }
}
