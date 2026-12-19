import "server-only";
import type Stripe from "stripe";
import Reservation from "@/src/models/reservationModel";
import Room from "@/src/models/roomModel";
import type { AdminReservation, IReservation, RefundStatus } from "@/src/types/modelTypes";
import { bookingPaymentSource, recordReservationRefund, ReservationError } from "@/src/lib/reservations";

const refundFields = "+stripePaymentIntentId +stripeRefundId +refundStatus +adminCancellation +frontDesk";
type RefundEligibility = Pick<IReservation,
    "isSoftDeleted" | "status" | "stripePaymentIntentId" | "stripeRefundId" | "refundStatus" |
    "adminCancellation" | "depositPaid" | "startReservedTime" | "frontDesk"
>;

export function adminRefundAction(reservation: RefundEligibility): AdminReservation["refundAction"] {
    if (reservation.isSoftDeleted || !reservation.stripePaymentIntentId) return null;
    if (reservation.status === "cancelled" && reservation.adminCancellation &&
        reservation.refundStatus === "pending" && !reservation.stripeRefundId) return "retry";
    if (reservation.status === "confirmed" && !reservation.refundStatus && !reservation.stripeRefundId &&
        !reservation.frontDesk?.balancePayment && !reservation.frontDesk?.checkIn && !reservation.frontDesk?.checkOut &&
        reservation.depositPaid > 0 && reservation.startReservedTime > new Date()) return "cancel";
    return null;
}

async function findExistingRefund(stripe: Stripe, intent: Stripe.PaymentIntent, reservationId: string) {
    let existing: Stripe.Refund | undefined;
    for await (const refund of stripe.refunds.list({ payment_intent: intent.id, limit: 100 })) {
        if (refund.metadata?.source === bookingPaymentSource && refund.metadata.reservationId === reservationId &&
            refund.currency === intent.currency && refund.amount === intent.amount_received) {
            if (!existing || existing.status === "failed" || existing.status === "canceled") existing = refund;
        } else if (refund.status !== "failed" && refund.status !== "canceled") {
            throw new ReservationError("This payment already has a separate Stripe refund. Review it in Stripe.", 409);
        }
    }
    return existing;
}

async function releaseCancelledDates(reservation: IReservation) {
    // Keep the reservation in the guest's history while releasing the room's dates.
    await Room.updateOne({ _id: reservation.roomId }, {
        $pull: {
            bookingSlots: { reservationId: reservation._id },
            reservations: reservation._id,
        },
    });
}

function result(refundStatus: RefundStatus) {
    const messages: Record<RefundStatus, string> = {
        pending: "Reservation cancelled. The deposit refund is pending.",
        succeeded: "Reservation cancelled and deposit refunded.",
        failed: "Reservation cancelled. Stripe reported that the refund failed.",
    };
    return { refundStatus, message: messages[refundStatus] };
}

export async function cancelPaidReservation(stripe: Stripe, id: string, adminId: string, reason?: string) {
    const reservation = await Reservation.findOne({ _id: id, isSoftDeleted: { $ne: true } })
        .select(refundFields).lean<IReservation>();
    if (!reservation) throw new ReservationError("Reservation not found.", 404);

    if (reservation.adminCancellation && reservation.stripeRefundId) {
        await releaseCancelledDates(reservation);
        return result(reservation.refundStatus ?? "pending");
    }

    const action = adminRefundAction(reservation);
    if (!action || !reservation.stripePaymentIntentId) {
        if (reservation.frontDesk?.balancePayment || reservation.frontDesk?.checkIn || reservation.frontDesk?.checkOut) {
            throw new ReservationError("Reception activity has already been recorded for this reservation.", 409);
        }
        throw new ReservationError("Only upcoming reservations with a confirmed Stripe deposit can be cancelled here.", 409);
    }
    if (action === "cancel" && !reason) {
        throw new ReservationError("Enter a cancellation reason.", 400);
    }

    const reservationId = String(reservation._id);
    const intent = await stripe.paymentIntents.retrieve(reservation.stripePaymentIntentId);
    const amount = Math.round(reservation.depositPaid * 100);
    if (intent.status !== "succeeded" || intent.currency !== "usd" || intent.amount_received !== amount ||
        amount <= 0 || intent.metadata.source !== bookingPaymentSource || intent.metadata.reservationId !== reservationId) {
        throw new ReservationError("The Stripe payment could not be matched to the full deposit.", 409);
    }

    const existing = await findExistingRefund(stripe, intent, reservationId);
    if (action === "cancel" && (existing?.status === "failed" || existing?.status === "canceled")) {
        throw new ReservationError("Stripe already has a failed refund for this deposit. Review it in Stripe.", 409);
    }

    const cancelled = action === "retry" ? reservation : await Reservation.findOneAndUpdate({
        _id: reservation._id,
        status: "confirmed",
        isSoftDeleted: { $ne: true },
        startReservedTime: { $gt: new Date() },
        stripePaymentIntentId: intent.id,
        adminCancellation: { $exists: false },
        stripeRefundId: { $exists: false },
        refundStatus: { $exists: false },
        "frontDesk.balancePayment": null,
        "frontDesk.checkIn": null,
        "frontDesk.checkOut": null,
    }, {
        $set: {
            status: "cancelled",
            endingStatusTime: null,
            refundStatus: "pending",
            adminCancellation: { cancelledAt: new Date(), adminId, reason, depositCents: amount },
        },
    }, { new: true }).select(refundFields).lean<IReservation>();

    if (!cancelled) {
        const latest = await Reservation.findById(reservation._id).select(refundFields).lean<IReservation>();
        if (latest?.adminCancellation && latest.stripeRefundId) return result(latest.refundStatus ?? "pending");
        if (latest?.adminCancellation) {
            throw new ReservationError("A cancellation has already been recorded. Check its refund status before retrying.", 409);
        }
        throw new ReservationError("The reservation changed while you were reviewing it.", 409);
    }

    try {
        await releaseCancelledDates(cancelled);
        const refund = existing ?? await stripe.refunds.create({
            payment_intent: intent.id,
            amount,
            metadata: { source: bookingPaymentSource, reservationId },
        }, { idempotencyKey: "reservation-refund:" + intent.id });
        await recordReservationRefund(refund);
        const updated = await Reservation.findById(reservation._id).select("+refundStatus").lean<Pick<IReservation, "refundStatus">>();
        return result(updated?.refundStatus ?? "pending");
    } catch (error) {
        console.error("Admin reservation refund could not finish", { reservationId, error });
        throw new ReservationError("Reservation cancelled. Check Stripe or retry the refund to finish processing.", 502);
    }
}
