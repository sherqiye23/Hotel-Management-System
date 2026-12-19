import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { ValidationError } from "yup";
import { loginSchema } from "@/src/app/schemas/userSchemas";
import { connect } from "@/src/dbConfig/dbConfig";
import User from "@/src/models/userModel";
import { handleError } from "@/src/utils/errorHandler";
import { accessLifetimeSeconds, issueAccessToken, sessionCookieOptions } from "@/src/utils/getAuthorizedUser";

const refreshLifetimeSeconds = 3 * 24 * 60 * 60;
const dummyPasswordHash = "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

export async function POST(request: NextRequest) {
    try {
        const { email, password, rememberMe } = await loginSchema.validate(await request.json());
        await connect();
        const account = await User.findOne({ email, deactivatedAt: null }).select("+sessionVersion");
        const matches = await bcrypt.compare(password, account?.password ?? dummyPasswordHash);
        if (!account?.password || !matches) {
            return NextResponse.json({ message: "Email or password is incorrect." }, { status: 401 });
        }

        let refreshToken: string | undefined;
        if (rememberMe) {
            refreshToken = randomBytes(32).toString("hex");
            const saved = await User.updateOne({ _id: account._id, password: account.password, deactivatedAt: null }, { $set: { refreshToken } });
            if (!saved.matchedCount) {
                return NextResponse.json({ message: "Credentials changed. Sign in again." }, { status: 401 });
            }
        }

        const accessToken = issueAccessToken(account);
        const response = NextResponse.json({ accessToken, success: true }, { headers: { "Cache-Control": "no-store" } });
        response.cookies.set("accessToken", accessToken, { ...sessionCookieOptions, maxAge: accessLifetimeSeconds });
        if (refreshToken) {
            response.cookies.set("refreshToken", refreshToken, { ...sessionCookieOptions, maxAge: refreshLifetimeSeconds });
        } else {
            response.cookies.set("refreshToken", "", { ...sessionCookieOptions, maxAge: 0 });
        }
        return response;
    } catch (error) {
        if (error instanceof ValidationError || error instanceof SyntaxError) {
            return NextResponse.json({ message: "Enter a valid email and password." }, { status: 400 });
        }
        return handleError(error);
    }
}
