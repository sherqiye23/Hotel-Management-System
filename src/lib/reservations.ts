import "server-only";
import { Types } from "mongoose";
import type Stripe from "stripe";
import Reservation from "@/src/models/reservationModel";
import Room from "@/src/models/roomModel";
import User from "@/src/models/userModel";
import type { IReservation, IReservationforMail, RefundStatus, ReservationAvailability, ReservationPaymentStatus, RoomBookingSlot } from "@/src/types/modelTypes";
import { sendMailforRes } from "@/src/utils/reservationSendMail";

const day = 86_400_000;
const holdDuration = 15 * 60_000;
const historyRetention = 7 * day;
const hotelDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Baku", dateStyle: "short" });
export const bookingPaymentSource = "east_hotel_reservation";

export class ReservationError extends Error {
    constructor(message: string, readonly status: number) {
        super(message);
    }
}

export function earliestCheckIn(now = new Date()) {
    const today = Date.parse(hotelDate.format(now) + "T00:00:00Z");
    return new Date(today + day).toISOString().slice(0, 10);
}

function reservationDate(value: string) {
    const date = new Date(value + "T08:00:00Z");
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        throw new ReservationError("Select valid check-in and check-out dates.", 400);
    }
    return date;
}

function activeSlot(now: Date) {
    return { $or: [{ state: "confirmed" }, { state: "held", expiresAt: { $gt: now } }] };
}

function legacyAvailability(roomId: Types.ObjectId | string, now: Date) {
    return {
        roomId,
        managedHold: { $ne: true },
        $or: [
            { status: "confirmed" },
            { status: "pending", isSoftDeleted: { $ne: true }, endingStatusTime: { $gt: now } },
        ],
    };
}

export async function listUnavailableDates(roomId: Types.ObjectId, slots: RoomBookingSlot[] = []): Promise<ReservationAvailability[]> {
    const now = new Date();
    const tomorrow = reservationDate(earliestCheckIn(now));
    const legacy = await Reservation.find({
        ...legacyAvailability(roomId, now),
        endReservedTime: { $gt: tomorrow },
    }).select("startReservedTime endReservedTime -_id").lean<Pick<IReservation, "startReservedTime" | "endReservedTime">[]>();
    const active = slots.filter((slot) =>
        slot.endReservedTime > tomorrow &&
        (slot.state === "confirmed" || (slot.state === "held" && slot.expiresAt > now))
    );

    return [...active, ...legacy].flatMap(({ startReservedTime, endReservedTime }) => {
        if (!startReservedTime || !endReservedTime) return [];
        return [{
            startReservedTime: startReservedTime.toISOString().slice(0, 10),
            endReservedTime: endReservedTime.toISOString().slice(0, 10),
        }];
    });
}

export async function createRoomHold(roomId: string, userId: string, checkIn: string, checkOut: string) {
    const now = new Date();
    const start = reservationDate(checkIn);
    const end = reservationDate(checkOut);
    if (checkIn < earliestCheckIn(now) || end <= start) {
        throw new ReservationError("Choose a future check-in date and at least one night.", 400);
    }

    const room = await Room.findOne({ _id: roomId, isSoftDeleted: { $ne: true } }).select("pricePerNight").lean<{ pricePerNight: number }>();
    if (!room) throw new ReservationError("Room not found.", 404);

    const legacyOverlap = await Reservation.exists({
        ...legacyAvailability(roomId, now),
        startReservedTime: { $lt: end },
        endReservedTime: { $gt: start },
    });
    if (legacyOverlap) throw new ReservationError("These dates are no longer available.", 409);

    const nights = (end.getTime() - start.getTime()) / day;
    const totalCents = Math.round(room.pricePerNight * 100) * nights;
    const depositCents = Math.round(totalCents / 5);
    if (!Number.isSafeInteger(totalCents) || depositCents < 50 || depositCents > 99_999_999) {
        throw new ReservationError("The deposit for these dates is outside the supported payment range.", 422);
    }

    const expiresAt = new Date(now.getTime() + holdDuration);
    const cutoff = new Date(now.getTime() - historyRetention);
    // Old slots can be removed after the payment redelivery window. Active slots are never pruned.
    await Room.updateOne({ _id: roomId }, {
        $pull: {
            bookingSlots: { $or: [
                { state: { $in: ["held", "released"] }, expiresAt: { $lt: cutoff } },
                { state: "confirmed", endReservedTime: { $lt: cutoff } },
            ] },
        },
    });

    const reservationId = new Types.ObjectId();
    const reservation = await Reservation.create({
        _id: reservationId,
        roomId,
        userId,
        startReservedTime: start,
        endReservedTime: end,
        status: "pending",
        endingStatusTime: expiresAt,
        managedHold: true,
        depositPaid: depositCents / 100,
        remainingAmount: (totalCents - depositCents) / 100,
    });

    // The overlap check and the hold write are one operation on the same room.
    const held = await Room.updateOne({
        _id: roomId,
        isSoftDeleted: { $ne: true },
        pricePerNight: room.pricePerNight,
        $nor: [{
            bookingSlots: { $elemMatch: {
                ...activeSlot(new Date()),
                startReservedTime: { $lt: end },
                endReservedTime: { $gt: start },
            } },
        }],
    }, {
        $push: { bookingSlots: { reservationId, startReservedTime: start, endReservedTime: end, expiresAt, state: "held" } },
    });

    if (!held.modifiedCount) {
        await Reservation.deleteOne({ _id: reservationId, paymentStartedAt: { $exists: false } });
        const retry = await Room.findOne({ _id: roomId, isSoftDeleted: { $ne: true } })
            .select("+bookingSlots").lean<{ bookingSlots?: RoomBookingSlot[] }>();
        const sameDates = retry?.bookingSlots?.find((slot) => slot.state === "held" && slot.expiresAt > new Date() &&
            slot.startReservedTime.getTime() === start.getTime() && slot.endReservedTime.getTime() === end.getTime());
        if (sameDates) {
            const existing = await Reservation.findOne({ _id: sameDates.reservationId, userId, status: "pending" })
                .select("depositPaid").lean<Pick<IReservation, "depositPaid">>();
            if (existing) return {
                reservationId: String(sameDates.reservationId),
                depositPaid: existing.depositPaid,
                expiresAt: sameDates.expiresAt.toISOString(),
            };
        }
        throw new ReservationError("Availability or pricing changed. Check the dates and try again.", 409);
    }

    return { reservationId: String(reservationId), depositPaid: reservation.depositPaid, expiresAt: expiresAt.toISOString() };
}

export async function releaseRoomHold(reservation: Pick<IReservation, "_id" | "roomId">) {
    await Room.updateOne({
        _id: reservation.roomId,
        bookingSlots: { $elemMatch: { reservationId: reservation._id, state: "held" } },
    }, { $set: { "bookingSlots.$.state": "released" } });
}

export async function startReservationPayment(stripe: Stripe, reservationId: string, userId: string) {
    const now = new Date();
    const reservation = await Reservation.findOne({
        _id: reservationId, userId, isSoftDeleted: { $ne: true },
    }).select("+managedHold +stripePaymentIntentId").lean<IReservation>();
    if (!reservation) throw new ReservationError("Reservation not found.", 404);
    if (!reservation.managedHold || reservation.status !== "pending" ||
        !reservation.endingStatusTime || reservation.endingStatusTime <= now) {
        throw new ReservationError("This reservation is no longer available for payment.", 409);
    }

    const held = await Room.exists({
        _id: reservation.roomId,
        isSoftDeleted: { $ne: true },
        bookingSlots: { $elemMatch: { reservationId: reservation._id, state: "held", expiresAt: { $gt: now } } },
    });
    if (!held) throw new ReservationError("These dates are no longer held. Select your dates again.", 409);

    // Mark the start before creating a PaymentIntent so deletion cannot orphan an active payment.
    const started = await Reservation.findOneAndUpdate({
        _id: reservationId, userId, status: "pending", isSoftDeleted: { $ne: true },
        endingStatusTime: { $gt: new Date() },
    }, { $min: { paymentStartedAt: now } }, { new: true }).select("+stripePaymentIntentId").lean<IReservation>();
    if (!started) throw new ReservationError("This reservation is no longer available for payment.", 409);

    const id = String(started._id);
    const amount = Math.round(started.depositPaid * 100);
    const intent = started.stripePaymentIntentId
        ? await stripe.paymentIntents.retrieve(started.stripePaymentIntentId)
        : await stripe.paymentIntents.create({
            amount,
            currency: "usd",
            payment_method_types: ["card"],
            metadata: { reservationId: id, source: bookingPaymentSource },
        }, { idempotencyKey: "reservation-payment:" + id });

    if (intent.amount !== amount || intent.currency !== "usd" || intent.metadata.reservationId !== id ||
        intent.metadata.source !== bookingPaymentSource) {
        throw new Error("The PaymentIntent does not match the reservation.");
    }

    if (!started.stripePaymentIntentId) {
        const linked = await Reservation.updateOne({
            _id: reservationId,
            $or: [{ stripePaymentIntentId: { $exists: false } }, { stripePaymentIntentId: intent.id }],
        }, { $set: { stripePaymentIntentId: intent.id } });
        if (!linked.matchedCount) throw new Error("The reservation already has a different payment.");
    }

    if (!intent.client_secret || intent.status === "canceled" || intent.status === "succeeded" ||
        !started.endingStatusTime || started.endingStatusTime <= new Date()) {
        throw new ReservationError("This payment cannot be restarted. Check the reservation status.", 409);
    }
    return { clientSecret: intent.client_secret, depositPaid: started.depositPaid, expiresAt: started.endingStatusTime.toISOString() };
}

async function confirmRoomHold(reservation: IReservation, paidAt: Date) {
    const { _id, roomId, startReservedTime, endReservedTime, endingStatusTime } = reservation;
    const slot = { reservationId: _id, state: "held" };

    // A payment made before expiry may arrive after expiry. It can only claim dates still free.
    if (reservation.status === "pending" && !reservation.isSoftDeleted &&
        endingStatusTime && paidAt < endingStatusTime && startReservedTime > new Date()) {
        await Room.updateOne({
            _id: roomId,
            isSoftDeleted: { $ne: true },
            bookingSlots: { $elemMatch: slot },
            $nor: [{
                bookingSlots: { $elemMatch: {
                    ...activeSlot(new Date()),
                    reservationId: { $ne: _id },
                    startReservedTime: { $lt: endReservedTime },
                    endReservedTime: { $gt: startReservedTime },
                } },
            }],
        }, {
            $set: { "bookingSlots.$[slot].state": "confirmed" },
            $addToSet: { reservations: _id },
        }, { arrayFilters: [{ "slot.reservationId": _id, "slot.state": "held" }] });
    }

    // A terminal slot decision serializes concurrent webhook retries.
    await releaseRoomHold(reservation);
    return Boolean(await Room.exists({ _id: roomId, bookingSlots: { $elemMatch: { reservationId: _id, state: "confirmed" } } }));
}

async function finishConfirmation(reservation: IReservation) {
    await User.updateOne({ _id: reservation.userId }, { $addToSet: { reservedRooms: reservation._id } });
    const finalized = await Reservation.updateOne({ _id: reservation._id, status: { $in: ["pending", "confirmed"] } }, {
        $set: { status: "confirmed", endingStatusTime: null },
    });
    if (!finalized.matchedCount) return false;

    if (!process.env.GMAIL_USER || !process.env.GMAIL_PASS) return true;
    const claimed = await Reservation.findOneAndUpdate({
        _id: reservation._id, status: "confirmed", confirmationEmailClaimedAt: { $exists: false },
    }, { $set: { confirmationEmailClaimedAt: new Date() } }).populate("roomId", "name")
        .lean<IReservationforMail>();
    if (!claimed?.roomId) return true;

    try {
        const owner = await User.findById(reservation.userId).select("email").lean<{ email: string }>();
        if (owner?.email) await sendMailforRes(owner.email, claimed);
    } catch (error) {
        console.error("Reservation confirmation email failed", { reservationId: String(reservation._id), error });
    }
    return true;
}

function refundStatus(status: Stripe.Refund["status"]): RefundStatus {
    if (status === "succeeded") return "succeeded";
    if (status === "failed" || status === "canceled") return "failed";
    return "pending";
}

export async function recordReservationRefund(refund: Stripe.Refund) {
    const reservationId = refund.metadata?.reservationId;
    const paymentIntentId = typeof refund.payment_intent === "string" ? refund.payment_intent : refund.payment_intent?.id;
    if (refund.metadata?.source !== bookingPaymentSource || !reservationId || !Types.ObjectId.isValid(reservationId) || !paymentIntentId) return;

    const status = refundStatus(refund.status);
    await Reservation.updateOne({
        _id: reservationId,
        stripePaymentIntentId: paymentIntentId,
        status: "cancelled",
        $and: [
            { $or: [
                { adminCancellation: { $exists: false } },
                ...(refund.currency === "usd" ? [{ "adminCancellation.depositCents": refund.amount }] : []),
            ] },
            { $or: [{ stripeRefundId: { $exists: false } }, { stripeRefundId: refund.id }] },
            { refundStatus: status === "pending" ? { $nin: ["succeeded", "failed"] } : { $ne: "succeeded" } },
        ],
    }, { $set: { stripeRefundId: refund.id, refundStatus: status } });
}

async function refundUnavailableReservation(stripe: Stripe, reservation: IReservation, intent: Stripe.PaymentIntent) {
    const pending = await Reservation.findOneAndUpdate({
        _id: reservation._id, status: { $ne: "confirmed" }, stripeRefundId: { $exists: false },
        adminCancellation: { $exists: false },
    }, { $set: { status: "cancelled", refundStatus: "pending" } }, { new: true }).lean<IReservation>();
    if (!pending) return;
    await recordReservationRefund(await refundPayment(stripe, intent, String(reservation._id)));
}

async function refundPayment(stripe: Stripe, intent: Stripe.PaymentIntent, reservationId: string) {
    // Recover an earlier successful API call if the process stopped before saving its refund ID.
    const { data: refunds } = await stripe.refunds.list({ payment_intent: intent.id, limit: 100 });
    const existing = refunds.find((refund) => refund.metadata?.source === bookingPaymentSource &&
        refund.metadata.reservationId === reservationId);
    return existing ?? stripe.refunds.create({
        payment_intent: intent.id,
        metadata: { source: bookingPaymentSource, reservationId },
    }, { idempotencyKey: "reservation-refund:" + intent.id });
}

export async function settleReservationPayment(stripe: Stripe, intent: Stripe.PaymentIntent, paidAt: Date) {
    const reservationId = intent.metadata.reservationId;
    if (intent.metadata.source !== bookingPaymentSource || !reservationId || !Types.ObjectId.isValid(reservationId)) return;

    const reservation = await Reservation.findOne({ _id: reservationId, stripePaymentIntentId: intent.id })
        .select("+adminCancellation").lean<IReservation>();
    if (intent.status !== "succeeded") return;
    if (!reservation) {
        // The room or account may have been deleted after the deposit was initiated.
        await refundPayment(stripe, intent, reservationId);
        return;
    }
    if (reservation.adminCancellation) return;

    const amount = Math.round(reservation.depositPaid * 100);
    if (reservation.status === "confirmed" || (intent.currency === "usd" && intent.amount === amount &&
        intent.amount_received === amount && await confirmRoomHold(reservation, paidAt))) {
        if (!await finishConfirmation(reservation) &&
            !await Reservation.exists({ _id: reservationId, adminCancellation: { $exists: true } })) {
            await refundPayment(stripe, intent, reservationId);
        }
    } else {
        await releaseRoomHold(reservation);
        await refundUnavailableReservation(stripe, reservation, intent);
    }
}

export function reservationPaymentStatus(reservation: Pick<IReservation, "refundStatus" | "status" | "endingStatusTime">): ReservationPaymentStatus["status"] {
    if (reservation.refundStatus === "succeeded") return "refunded";
    if (reservation.refundStatus === "pending") return "refund_pending";
    if (reservation.refundStatus === "failed") return "refund_failed";
    if (reservation.status === "pending" && reservation.endingStatusTime && reservation.endingStatusTime <= new Date()) {
        return "expired";
    }
    return reservation.status;
}
