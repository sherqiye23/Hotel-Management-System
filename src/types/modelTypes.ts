import mongoose, { Document } from "mongoose";

export interface IUser extends Document {
    firstname: string;
    lastname: string;
    email: string;
    password: string;
    isAdmin: boolean;
    reservedRooms: mongoose.Types.ObjectId[];
    ratings: mongoose.Types.ObjectId[];
    refreshToken: string;
    sessionVersion?: number;
    deactivatedAt?: Date | null;
    passwordReset?: PasswordResetState;
}

export interface PasswordResetState {
    otp?: { nonce: string; hash: string; expiresAt: Date; attemptsRemaining: number };
    grant?: { hash: string; expiresAt: Date };
}

export interface IUserProfile {
    _id: string;
    firstname: string;
    lastname: string;
    email: string;
    password: string;
    isAdmin: boolean;
    reservedRooms: IReservationProfile[];
    ratings: IRatingProfile[];
}

export interface IFeedback extends Document {
    fromMail: string;
    description: string;
    isRead: boolean;
    isSoftDeleted: boolean;
}

export interface IRoom extends Document {
    _id: mongoose.Types.ObjectId,
    name: string;
    slug: string;
    description: string;
    images: string[];
    pricePerNight: number;
    reservations: mongoose.Types.ObjectId[]
    ratings: mongoose.Types.ObjectId[];
    averageRating: number;
    ratingCount: number;
    isSoftDeleted: boolean;
    createdAt: Date
    bookingSlots?: RoomBookingSlot[];
}

export interface RoomBookingSlot {
    reservationId: mongoose.Types.ObjectId;
    startReservedTime: Date;
    endReservedTime: Date;
    expiresAt: Date;
    state: "held" | "confirmed" | "released";
}

export type RefundStatus = "pending" | "succeeded" | "failed";

export type FrontDeskPaymentMethod = "cash" | "card_terminal";
export type FrontDeskAction = "record-payment" | "check-in" | "check-out";
export type FrontDeskOperation =
    | { action: "record-payment"; method: FrontDeskPaymentMethod }
    | { action: "check-in" | "check-out" };

interface FrontDeskEvent {
    at: Date;
    adminId: mongoose.Types.ObjectId;
}

export interface FrontDeskRecord {
    balancePayment?: FrontDeskEvent & { amountCents: number; method: FrontDeskPaymentMethod };
    checkIn?: FrontDeskEvent;
    checkOut?: FrontDeskEvent;
}

export interface FrontDeskSummary {
    balanceDue: number;
    balancePayment: { amount: number; method: FrontDeskPaymentMethod; at: string } | null;
    checkedInAt: string | null;
    checkedOutAt: string | null;
}

export interface ReservationAvailability {
    startReservedTime: string;
    endReservedTime: string;
}

export interface ReservationPaymentStatus {
    id: string;
    roomSlug?: string;
    status: "pending" | "confirmed" | "expired" | "cancelled" | "refund_pending" | "refunded" | "refund_failed";
    depositPaid: number;
    expiresAt: string | null;
}

export interface AdminReservation {
    id: string;
    guest: { name: string; email: string } | null;
    room: { name: string } | null;
    checkIn: string | null;
    checkOut: string | null;
    status: ReservationPaymentStatus["status"];
    depositAmount: number;
    remainingAmount: number;
    paymentStarted: boolean;
    canCancel: boolean;
    frontDesk: FrontDeskSummary | null;
    frontDeskActions: FrontDeskAction[];
    refundAction: "cancel" | "retry" | null;
    cancellationReason?: string;
}

export interface IRating extends Document {
    roomId: mongoose.Types.ObjectId;
    userId: mongoose.Types.ObjectId;
    value: number;
}

export interface IRatingProfile extends Document {
    roomId: IRoom;
    userId: IUser;
    value: number;
    createdAt: Date;
}

export interface IReservation extends Document {
    _id: mongoose.Types.ObjectId;
    roomId: mongoose.Types.ObjectId;
    userId: mongoose.Types.ObjectId;
    startReservedTime: Date;
    endReservedTime: Date;
    status: "pending" | "confirmed" | "cancelled";
    isSoftDeleted: boolean;
    endingStatusTime: Date | null;
    depositPaid: number;
    remainingAmount: number;
    createdAt: Date;
    frontDesk?: FrontDeskRecord;
    managedHold?: boolean;
    paymentStartedAt?: Date;
    stripePaymentIntentId?: string;
    stripeRefundId?: string;
    refundStatus?: RefundStatus;
    adminCancellation?: {
        cancelledAt: Date;
        adminId: mongoose.Types.ObjectId;
        reason: string;
        depositCents: number;
    };
    confirmationEmailClaimedAt?: Date;
}

export interface IReservationProfile extends Document {
    _id: mongoose.Types.ObjectId;
    roomId: IRoom;
    userId: mongoose.Types.ObjectId;
    startReservedTime: Date;
    endReservedTime: Date;
    status: "pending" | "confirmed" | "cancelled";
    isSoftDeleted: boolean;
    endingStatusTime: Date | null;
    depositPaid: number;
    remainingAmount: number;
    createdAt: Date;
}

export interface IReservationforMail extends Document {
    _id: mongoose.Types.ObjectId;
    roomId: IRoom;
    userId: mongoose.Types.ObjectId;
    startReservedTime: Date;
    endReservedTime: Date;
    status: "pending" | "confirmed" | "cancelled";
    isSoftDeleted: boolean;
    endingStatusTime: Date | null;
}
