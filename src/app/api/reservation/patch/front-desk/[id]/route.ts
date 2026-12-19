import { NextRequest, NextResponse } from "next/server";
import { ValidationError } from "yup";
import { frontDeskOperationSchema, reservationIdSchema } from "@/src/app/schemas/reservationSchema";
import { applyFrontDeskOperation } from "@/src/lib/frontDesk";
import { ReservationError } from "@/src/lib/reservations";
import type { Context } from "@/src/types/contextTypes";
import type { FrontDeskOperation } from "@/src/types/modelTypes";
import { handleError } from "@/src/utils/errorHandler";
import { verifyAdmin } from "@/src/utils/verifyAdmin";

export async function PATCH(request: NextRequest, context: Context) {
    try {
        const admin = await verifyAdmin();
        if (admin instanceof NextResponse) return admin;

        const { id } = await reservationIdSchema.validate(await context.params);
        const { action, method } = await frontDeskOperationSchema.validate(await request.json(), { strict: true });
        let operation: FrontDeskOperation;
        if (action === "record-payment") {
            if (!method) return NextResponse.json({ message: "Select cash or card terminal." }, { status: 400 });
            operation = { action, method };
        } else {
            operation = { action };
        }
        return NextResponse.json(await applyFrontDeskOperation(id, admin.id, operation), {
            headers: { "Cache-Control": "no-store" },
        });
    } catch (error) {
        if (error instanceof ReservationError) return NextResponse.json({ message: error.message }, { status: error.status });
        if (error instanceof ValidationError || error instanceof SyntaxError) {
            return NextResponse.json({ message: "Enter a valid reception action and payment method." }, { status: 400 });
        }
        return handleError(error);
    }
}
