import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { connect } from "@/src/dbConfig/dbConfig";
import User from "@/src/models/userModel";
import type { MyJwtPayload } from "@/src/types/jwtType";
import type { IUser } from "@/src/types/modelTypes";

type AccessAccount = Pick<IUser, "_id" | "email" | "firstname" | "lastname" | "isAdmin" | "sessionVersion">;

export const sessionCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
};

export const accessLifetimeSeconds = 60;

export function issueAccessToken(account: AccessAccount) {
    return jwt.sign({
        id: String(account._id),
        email: account.email,
        firstname: account.firstname,
        lastname: account.lastname,
        isAdmin: account.isAdmin,
        sessionVersion: account.sessionVersion ?? 0,
    }, process.env.JWT_SECRET!, { algorithm: "HS256", expiresIn: accessLifetimeSeconds });
}

export function clearSessionCookies(response: NextResponse) {
    for (const name of ["accessToken", "refreshToken"]) {
        response.cookies.set(name, "", { ...sessionCookieOptions, maxAge: 0 });
    }
}

export async function authenticateAccessToken(token: string | undefined): Promise<MyJwtPayload | NextResponse> {
    if (!token) return NextResponse.json({ message: "Unauthorized." }, { status: 401 });

    let payload: MyJwtPayload;
    try {
        payload = jwt.verify(token, process.env.JWT_SECRET!, { algorithms: ["HS256"] }) as MyJwtPayload;
        if (typeof payload.id !== "string" || !Types.ObjectId.isValid(payload.id)) {
            return NextResponse.json({ message: "Invalid session." }, { status: 401 });
        }
    } catch {
        return NextResponse.json({ message: "Invalid session." }, { status: 401 });
    }

    await connect();
    const account = await User.findOne({ _id: payload.id, deactivatedAt: null }).select("email firstname lastname isAdmin +sessionVersion").lean<AccessAccount>();
    // Tokens issued before session versions were introduced belong to version zero.
    if (!account || (payload.sessionVersion ?? 0) !== (account.sessionVersion ?? 0)) {
        return NextResponse.json({ message: "Invalid session." }, { status: 401 });
    }
    return {
        ...payload,
        email: account.email,
        firstname: account.firstname,
        lastname: account.lastname,
        isAdmin: account.isAdmin === true,
        sessionVersion: account.sessionVersion ?? 0,
    };
}

export default function getAuthorizedUser(request: NextRequest) {
    return authenticateAccessToken(request.cookies.get("accessToken")?.value);
}
