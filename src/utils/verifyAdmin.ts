import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { connect } from "@/src/dbConfig/dbConfig";
import User from "@/src/models/userModel";
import type { MyJwtPayload } from "@/src/types/jwtType";

export async function verifyAdmin() {
    const token = (await cookies()).get("accessToken")?.value;
    const secret = process.env.JWT_SECRET;
    if (!token || !secret) {
        return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
    }

    let account: MyJwtPayload;
    try {
        account = jwt.verify(token, secret) as MyJwtPayload;
        if (typeof account.id !== "string" || !Types.ObjectId.isValid(account.id)) {
            return NextResponse.json({ message: "Invalid session." }, { status: 401 });
        }
    } catch {
        return NextResponse.json({ message: "Invalid session." }, { status: 401 });
    }

    await connect();
    if (!await User.exists({ _id: account.id, isAdmin: true })) {
        return NextResponse.json({ message: "Administrator access required." }, { status: 403 });
    }

    return { ...account, isAdmin: true };
}
