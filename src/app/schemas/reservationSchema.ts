import * as Yup from "yup";
import type { FrontDeskAction, FrontDeskPaymentMethod } from "@/src/types/modelTypes";

const objectId = Yup.string().matches(/^[a-f\d]{24}$/i, "Invalid ID").required("ID is required");
const date = Yup.string().matches(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)").required();

export const reservationIdSchema = Yup.object({ id: objectId });
export const paymentReservationSchema = Yup.object({ reservationId: objectId });
export const adminCancellationSchema = Yup.object({
    reason: Yup.string().trim().min(3, "Enter a cancellation reason.").max(300, "Use 300 characters or fewer.").optional(),
});

export const frontDeskOperationSchema = Yup.object({
    action: Yup.mixed<FrontDeskAction>().oneOf(["record-payment", "check-in", "check-out"]).required(),
    method: Yup.mixed<FrontDeskPaymentMethod>().when("action", {
        is: "record-payment",
        then: (schema) => schema.oneOf(["cash", "card_terminal"]).required("Select cash or card terminal."),
        otherwise: (schema) => schema.strip(),
    }),
});

export const newReservationSchema = Yup.object({
    roomId: objectId,
    startReservedTime: date,
    endReservedTime: date,
});
