import { NextResponse } from "next/server";

export function POST() {
    return NextResponse.json({ message: "Stripe confirms reservation payments via webhook." }, { status: 410 });
}
