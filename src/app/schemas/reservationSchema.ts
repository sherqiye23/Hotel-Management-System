import * as Yup from "yup";

const objectId = Yup.string().matches(/^[a-f\d]{24}$/i, "Invalid ID").required("ID is required");
const date = Yup.string().matches(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)").required();

export const reservationIdSchema = Yup.object({ id: objectId });
export const paymentReservationSchema = Yup.object({ reservationId: objectId });
export const adminCancellationSchema = Yup.object({
    reason: Yup.string().trim().min(3, "Enter a cancellation reason.").max(300, "Use 300 characters or fewer.").optional(),
});

export const newReservationSchema = Yup.object({
    roomId: objectId,
    startReservedTime: date,
    endReservedTime: date,
});
