import { NextRequest, NextResponse } from "next/server";
import { connect } from "@/src/dbConfig/dbConfig";
import User from "@/src/models/userModel";
import { clearSessionCookies } from "@/src/utils/getAuthorizedUser";

export async function POST(request: NextRequest) {
    const refreshToken = request.cookies.get("refreshToken")?.value;
    let sessionRevoked = true;
    if (refreshToken) {
        try {
            await connect();
            // Only revoke the refresh token presented by this browser.
            await User.updateOne({ refreshToken }, { $set: { refreshToken: null } });
        } catch {
            sessionRevoked = false;
            console.error("Could not revoke the refresh token on logout.");
        }
    }

    const response = NextResponse.json(
        sessionRevoked ? { message: "Logged out successfully.", status: true } : { message: "Could not revoke the session. Try again." },
        { status: sessionRevoked ? 200 : 503 },
    );
    if (sessionRevoked) clearSessionCookies(response);
    return response;
}
