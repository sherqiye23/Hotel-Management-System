import mongoose, { HydratedDocument } from "mongoose";
import { FrontDeskRecord, IReservation } from "../types/modelTypes";
import Room from "./roomModel";
import User from "./userModel";

const eventFields = {
    at: { type: Date, required: true },
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
};

const frontDeskSchema = new mongoose.Schema<FrontDeskRecord>({
    balancePayment: {
        type: new mongoose.Schema({
            ...eventFields,
            amountCents: { type: Number, required: true, min: 1 },
            method: { type: String, enum: ["cash", "card_terminal"], required: true },
        }, { _id: false }),
    },
    checkIn: { type: new mongoose.Schema(eventFields, { _id: false }) },
    checkOut: { type: new mongoose.Schema(eventFields, { _id: false }) },
}, { _id: false });

const reservationSchema = new mongoose.Schema<IReservation>(
    {
        roomId: { type: mongoose.Schema.Types.ObjectId, ref: "Room", required: true },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        startReservedTime: { type: Date, default: null },
        endReservedTime: { type: Date, default: null },
        status: { type: String, enum: ["pending", "confirmed", "cancelled"], default: "pending" },
        isSoftDeleted: { type: Boolean, default: false },
        endingStatusTime: { type: Date },
        depositPaid: { type: Number, default: 0 },
        remainingAmount: { type: Number, default: 0 },
        frontDesk: { type: frontDeskSchema, select: false },
        managedHold: { type: Boolean, select: false },
        paymentStartedAt: { type: Date, select: false },
        stripePaymentIntentId: { type: String, select: false, index: { unique: true, sparse: true } },
        stripeRefundId: { type: String, select: false },
        refundStatus: { type: String, enum: ["pending", "succeeded", "failed"], select: false },
        adminCancellation: {
            type: new mongoose.Schema({
                cancelledAt: { type: Date, required: true },
                adminId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
                reason: { type: String, required: true },
                depositCents: { type: Number, required: true, min: 1 },
            }, { _id: false }),
            select: false,
        },
        confirmationEmailClaimedAt: { type: Date, select: false },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

reservationSchema.index({ roomId: 1, status: 1, endReservedTime: 1 });

reservationSchema.post("findOneAndDelete", async function (reservation: HydratedDocument<IReservation> | null) {
    if (!reservation) return;
    await Promise.all([
        Room.updateOne({ _id: reservation.roomId }, {
            $pull: {
                reservations: reservation._id,
                bookingSlots: { reservationId: reservation._id, state: { $ne: "confirmed" } },
            },
        }),
        User.updateOne({ _id: reservation.userId }, { $pull: { reservedRooms: reservation._id } }),
    ]);
});

const Reservation = mongoose.models.Reservation || mongoose.model<IReservation>("Reservation", reservationSchema);
export default Reservation;
