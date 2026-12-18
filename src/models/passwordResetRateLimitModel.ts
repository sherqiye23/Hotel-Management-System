import mongoose, { type Model } from "mongoose";

interface PasswordResetRateLimit {
    _id: string;
    windowEndsAt: Date;
    nextSendAt: Date;
    sent: number;
    lastAccepted: string;
}

const schema = new mongoose.Schema<PasswordResetRateLimit>({
    _id: { type: String, required: true },
    windowEndsAt: { type: Date, required: true, expires: 0 },
    nextSendAt: { type: Date, required: true },
    sent: { type: Number, required: true },
    lastAccepted: { type: String, required: true },
}, { versionKey: false });

export default (mongoose.models.PasswordResetRateLimit as Model<PasswordResetRateLimit> | undefined) ??
    mongoose.model<PasswordResetRateLimit>("PasswordResetRateLimit", schema);
