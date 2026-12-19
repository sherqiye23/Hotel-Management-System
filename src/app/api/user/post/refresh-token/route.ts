import { NextRequest, NextResponse } from "next/server";
import { connect } from "@/src/dbConfig/dbConfig";
import User from "@/src/models/userModel";
import { accessLifetimeSeconds, clearSessionCookies, issueAccessToken, sessionCookieOptions } from "@/src/utils/getAuthorizedUser";

export async function POST(request: NextRequest) {
    try {
        const refreshToken = request.cookies.get("refreshToken")?.value;
        if (!refreshToken) return NextResponse.json({ message: "No refresh token." }, { status: 401 });

        await connect();
        const account = await User.findOne({ refreshToken, deactivatedAt: null }).select("+sessionVersion");
        if (!account) {
            const response = NextResponse.json({ message: "Invalid refresh token." }, { status: 403 });
            clearSessionCookies(response);
            return response;
        }

        const response = NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
        response.cookies.set("accessToken", issueAccessToken(account), {
            ...sessionCookieOptions,
            maxAge: accessLifetimeSeconds,
        });
        return response;
    } catch {
        return NextResponse.json({ message: "Could not refresh the session." }, { status: 500 });
    }
}
