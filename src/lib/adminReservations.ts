import "server-only";
import Reservation from "@/src/models/reservationModel";
import { reservationPaymentStatus } from "@/src/lib/reservations";
import { adminRefundAction } from "@/src/lib/adminReservationRefunds";
import { frontDeskActions, summarizeFrontDesk } from "@/src/lib/frontDesk";
import type { AdminReservation, IReservation, IUser, IRoom } from "@/src/types/modelTypes";

type ReservationRecord = Omit<IReservation, "userId" | "roomId"> & {
    userId: Pick<IUser, "firstname" | "lastname" | "email"> | null;
    roomId: Pick<IRoom, "name"> | null;
};

export async function listAdminReservations(archived: boolean): Promise<AdminReservation[]> {
    const reservations = await Reservation.find({ isSoftDeleted: archived ? true : { $ne: true } })
        .select("+paymentStartedAt +stripePaymentIntentId +stripeRefundId +refundStatus +adminCancellation +frontDesk")
        .populate("userId", "firstname lastname email -_id")
        .populate("roomId", "name -_id")
        .sort({ createdAt: -1, _id: -1 })
        .lean<ReservationRecord[]>();

    return reservations.map((reservation) => {
        const status = reservationPaymentStatus(reservation);
        const paymentStarted = "paymentStartedAt" in reservation || "stripePaymentIntentId" in reservation;
        const { userId: guest, roomId: room } = reservation;

        return {
            id: String(reservation._id),
            guest: guest ? { name: [guest.firstname, guest.lastname].filter(Boolean).join(" "), email: guest.email } : null,
            room: room ? { name: room.name } : null,
            checkIn: reservation.startReservedTime?.toISOString() ?? null,
            checkOut: reservation.endReservedTime?.toISOString() ?? null,
            status,
            depositAmount: reservation.depositPaid ?? 0,
            remainingAmount: reservation.remainingAmount ?? 0,
            paymentStarted,
            canCancel: !archived && !paymentStarted && (status === "pending" || status === "expired"),
            frontDesk: status === "confirmed" ? summarizeFrontDesk(reservation) : null,
            frontDeskActions: archived ? [] : frontDeskActions(reservation),
            refundAction: adminRefundAction(reservation),
            cancellationReason: reservation.adminCancellation?.reason,
        };
    });
}
