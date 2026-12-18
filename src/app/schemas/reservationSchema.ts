import * as Yup from "yup";

const objectId = Yup.string().matches(/^[a-f\d]{24}$/i, "Invalid ID").required("ID is required");
const date = Yup.string().matches(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)").required();

export const reservationIdSchema = Yup.object({ id: objectId });
export const paymentReservationSchema = Yup.object({ reservationId: objectId });

export const newReservationSchema = Yup.object({
    roomId: objectId,
    startReservedTime: date,
    endReservedTime: date,
});
