import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { authenticateAccessToken } from "@/src/utils/getAuthorizedUser";

export async function verifyAdmin() {
    const account = await authenticateAccessToken((await cookies()).get("accessToken")?.value);
    if (account instanceof NextResponse) return account;
    if (!account.isAdmin) {
        return NextResponse.json({ message: "Administrator access required." }, { status: 403 });
    }
    return account;
}
