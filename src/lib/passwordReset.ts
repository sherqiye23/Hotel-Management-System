import "server-only";
import { createHmac, randomBytes, randomInt, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { mongo } from "mongoose";
import { connect } from "@/src/dbConfig/dbConfig";
import PasswordResetRateLimit from "@/src/models/passwordResetRateLimitModel";
import User from "@/src/models/userModel";
import type { IUser } from "@/src/types/modelTypes";

const otpLifetimeSeconds = 5 * 60;
const resendDelaySeconds = 60;
const maximumSendsPerHour = 5;
const maximumAttemptsPerCode = 5;
export const resetGrantLifetimeSeconds = 10 * 60;
export const resetGrantCookie = "passwordResetGrant";
export const resetGrantCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/api/user/post/reset-password",
};

function digest(purpose: string, ...values: string[]) {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("Password reset is not configured.");
    return createHmac("sha256", secret).update(JSON.stringify(["password-reset", purpose, ...values])).digest("hex");
}

async function checkSendLimit(email: string, now: Date) {
    const key = digest("address", email);
    const requestId = randomUUID();
    const windowExpired = { $lte: [{ $ifNull: ["$windowEndsAt", new Date(0)] }, now] };
    const allowed = { $or: [
        windowExpired,
        { $and: [{ $lt: ["$sent", maximumSendsPerHour] }, { $lte: ["$nextSendAt", now] }] },
    ] };
    // All counters and the admission decision come from the same atomic update.
    const update = [{ $set: {
        windowEndsAt: { $cond: [windowExpired, new Date(now.getTime() + 3600_000), "$windowEndsAt"] },
        nextSendAt: { $cond: [allowed, new Date(now.getTime() + resendDelaySeconds * 1000), "$nextSendAt"] },
        sent: { $cond: [allowed, { $cond: [windowExpired, 1, { $add: ["$sent", 1] }] }, "$sent"] },
        lastAccepted: { $cond: [allowed, requestId, "$lastAccepted"] },
    } }];
    const filter = { _id: key };
    const limit = await PasswordResetRateLimit.findOneAndUpdate(filter, update, { upsert: true, new: true })
        .lean()
        .catch((error: unknown) => {
            if (error instanceof mongo.MongoServerError && error.code === 11000) {
                return PasswordResetRateLimit.findOneAndUpdate(filter, update, { new: true }).lean();
            }
            throw error;
        });
    if (!limit) return { allowed: false, retryAfterSeconds: resendDelaySeconds };

    const retryAt = limit.sent >= maximumSendsPerHour ? limit.windowEndsAt : limit.nextSendAt;
    return {
        allowed: limit.lastAccepted === requestId,
        retryAfterSeconds: Math.max(1, Math.ceil((retryAt.getTime() - now.getTime()) / 1000)),
    };
}

export async function issuePasswordResetCode(email: string) {
    await connect();
    const now = new Date();
    const limit = await checkSendLimit(email, now);
    if (!limit.allowed) return { ...limit, otpLifetimeSeconds, delivery: null };

    const nonce = randomBytes(16).toString("hex");
    const code = randomInt(1_000_000).toString().padStart(6, "0");
    const account = await User.findOneAndUpdate({ email, deactivatedAt: null }, { $set: {
        "passwordReset.otp": {
            nonce,
            hash: digest("otp", email, nonce, code),
            expiresAt: new Date(now.getTime() + otpLifetimeSeconds * 1000),
            attemptsRemaining: maximumAttemptsPerCode,
        },
    } }).select("email").lean<Pick<IUser, "email">>();

    return { ...limit, otpLifetimeSeconds, delivery: account ? { email: account.email, code } : null };
}

export async function verifyPasswordResetCode(email: string, code: string) {
    await connect();
    const account = await User.findOne({ email, deactivatedAt: null }).select("+passwordReset").lean<Pick<IUser, "_id" | "passwordReset">>();
    const otp = account?.passwordReset?.otp;
    const now = new Date();
    if (!account || !otp || otp.expiresAt <= now || otp.attemptsRemaining < 1) return null;

    const grant = randomBytes(32).toString("hex");
    const activeOtp = {
        _id: account._id,
        deactivatedAt: null,
        "passwordReset.otp.nonce": otp.nonce,
        "passwordReset.otp.expiresAt": { $gt: now },
        "passwordReset.otp.attemptsRemaining": { $gt: 0 },
    };
    const claim = await User.updateOne({ ...activeOtp, "passwordReset.otp.hash": digest("otp", email, otp.nonce, code) }, {
        $set: { "passwordReset.grant": {
            hash: digest("grant", grant),
            expiresAt: new Date(now.getTime() + resetGrantLifetimeSeconds * 1000),
        } },
        $unset: { "passwordReset.otp": 1 },
    });
    if (claim.modifiedCount) return grant;

    await User.updateOne(activeOtp, { $inc: { "passwordReset.otp.attemptsRemaining": -1 } });
    return null;
}

export async function consumePasswordResetGrant(grant: string | undefined, password: string) {
    if (!grant || !/^[a-f\d]{64}$/.test(grant)) return null;
    await connect();
    const hash = digest("grant", grant);
    const currentGrant = () => ({
        deactivatedAt: null,
        "passwordReset.grant.hash": hash,
        "passwordReset.grant.expiresAt": { $gt: new Date() },
    });
    if (!await User.exists(currentGrant())) return null;

    const hashedPassword = await bcrypt.hash(password, 10);
    // Consume the grant in the same write that changes credentials.
    return User.findOneAndUpdate(currentGrant(), {
        $set: { password: hashedPassword, refreshToken: null },
        $inc: { sessionVersion: 1 },
        $unset: { passwordReset: 1 },
    }).select("email").lean<Pick<IUser, "email">>();
}
