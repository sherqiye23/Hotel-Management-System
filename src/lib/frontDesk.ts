import "server-only";
import type { FilterQuery } from "mongoose";
import Reservation from "@/src/models/reservationModel";
import { ReservationError } from "@/src/lib/reservations";
import type { FrontDeskAction, FrontDeskOperation, FrontDeskSummary, IReservation } from "@/src/types/modelTypes";

type FrontDeskReservation = Pick<IReservation,
    "status" | "isSoftDeleted" | "startReservedTime" | "remainingAmount" | "frontDesk" |
    "adminCancellation" | "refundStatus" | "stripeRefundId"
>;

const eligible: FilterQuery<IReservation> = {
    status: "confirmed",
    isSoftDeleted: { $ne: true },
    adminCancellation: null,
    refundStatus: null,
    stripeRefundId: null,
};

const privateFields = "+frontDesk +adminCancellation +refundStatus +stripeRefundId";

const actionLabels: Record<FrontDeskAction, string> = {
    "record-payment": "Balance payment recorded.",
    "check-in": "Guest checked in.",
    "check-out": "Guest checked out.",
};

const actionPaths: Record<FrontDeskAction, string> = {
    "record-payment": "frontDesk.balancePayment",
    "check-in": "frontDesk.checkIn",
    "check-out": "frontDesk.checkOut",
};

export function summarizeFrontDesk({ frontDesk, remainingAmount }: Pick<IReservation, "frontDesk" | "remainingAmount">): FrontDeskSummary {
    const payment = frontDesk?.balancePayment;
    return {
        balanceDue: payment ? 0 : remainingAmount ?? 0,
        balancePayment: payment ? { amount: payment.amountCents / 100, method: payment.method, at: payment.at.toISOString() } : null,
        checkedInAt: frontDesk?.checkIn?.at.toISOString() ?? null,
        checkedOutAt: frontDesk?.checkOut?.at.toISOString() ?? null,
    };
}

function canManageStay(reservation: FrontDeskReservation) {
    return reservation.status === "confirmed" && !reservation.isSoftDeleted && !reservation.adminCancellation &&
        !reservation.refundStatus && !reservation.stripeRefundId;
}

export function frontDeskActions(reservation: FrontDeskReservation, now = new Date()): FrontDeskAction[] {
    const { frontDesk, remainingAmount, startReservedTime } = reservation;
    if (!canManageStay(reservation) || frontDesk?.checkOut) return [];

    const actions: FrontDeskAction[] = [];
    const balanceDue = remainingAmount ?? 0;
    if (!frontDesk?.balancePayment && balanceDue > 0) actions.push("record-payment");
    if (!frontDesk?.checkIn && startReservedTime && startReservedTime <= now) actions.push("check-in");
    if (frontDesk?.checkIn && (frontDesk.balancePayment || balanceDue === 0)) actions.push("check-out");
    return actions;
}

function alreadyRecorded(reservation: FrontDeskReservation, operation: FrontDeskOperation) {
    if (!canManageStay(reservation)) return false;
    if (operation.action !== "record-payment") {
        return Boolean(operation.action === "check-in" ? reservation.frontDesk?.checkIn : reservation.frontDesk?.checkOut);
    }
    const payment = reservation.frontDesk?.balancePayment;
    if (payment && payment.method !== operation.method) {
        throw new ReservationError("The balance was already recorded with a different payment method.", 409);
    }
    return Boolean(payment);
}

function result(reservation: FrontDeskReservation, action: FrontDeskAction) {
    return { message: actionLabels[action], frontDesk: summarizeFrontDesk(reservation) };
}

export async function applyFrontDeskOperation(id: string, adminId: string, operation: FrontDeskOperation) {
    const reservation = await Reservation.findOne({ _id: id, isSoftDeleted: { $ne: true } })
        .select(privateFields).lean<IReservation>();
    if (!reservation) throw new ReservationError("Reservation not found.", 404);
    if (!canManageStay(reservation)) {
        throw new ReservationError("Reception actions require a confirmed reservation.", 409);
    }
    if (alreadyRecorded(reservation, operation)) return result(reservation, operation.action);

    const now = new Date();
    if (!frontDeskActions(reservation, now).includes(operation.action)) {
        const unavailable: Record<FrontDeskAction, string> = {
            "record-payment": "There is no balance to record for this stay.",
            "check-in": "Check-in is available from the scheduled arrival time.",
            "check-out": "Check the guest in and record the full balance before check-out.",
        };
        throw new ReservationError(unavailable[operation.action], 409);
    }

    const field = actionPaths[operation.action];
    const filter: FilterQuery<IReservation> = { _id: id, ...eligible, [field]: null, "frontDesk.checkOut": null };
    const event = { at: now, adminId };
    let value: typeof event | (typeof event & { amountCents: number; method: "cash" | "card_terminal" }) = event;

    if (operation.action === "record-payment") {
        const amountCents = Math.round(reservation.remainingAmount * 100);
        if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
            throw new ReservationError("The recorded balance cannot be used for this payment.", 409);
        }
        filter.remainingAmount = reservation.remainingAmount;
        value = { ...event, amountCents, method: operation.method };
    } else if (operation.action === "check-in") {
        filter.startReservedTime = { $lte: now };
    } else {
        filter["frontDesk.checkIn"] = { $ne: null };
        if (reservation.frontDesk?.balancePayment) filter["frontDesk.balancePayment"] = { $ne: null };
        else filter.remainingAmount = reservation.remainingAmount ?? null;
    }

    const updated = await Reservation.findOneAndUpdate(filter, { $set: { [field]: value } }, { new: true, runValidators: true })
        .select(privateFields).lean<IReservation>();
    if (updated) return result(updated, operation.action);

    const latest = await Reservation.findById(id).select(privateFields).lean<IReservation>();
    if (latest && alreadyRecorded(latest, operation)) return result(latest, operation.action);
    throw new ReservationError("The reservation changed. Refresh it before trying again.", 409);
}
