import { NextRequest, NextResponse } from "next/server";
import { ValidationError } from "yup";
import { forgotPasswordSendOtpSchema, forgotPasswordVerifyOtpSchema } from "@/src/app/schemas/userSchemas";
import { resetGrantCookie, resetGrantCookieOptions, resetGrantLifetimeSeconds, verifyPasswordResetCode } from "@/src/lib/passwordReset";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { email, otpCode } = await forgotPasswordSendOtpSchema.concat(forgotPasswordVerifyOtpSchema).validate(body);
        const grant = await verifyPasswordResetCode(email, otpCode);
        if (!grant) {
            return NextResponse.json({ message: "This code is invalid or expired. Request a new code if needed." }, { status: 400 });
        }

        const response = NextResponse.json(
            { message: "Code verified.", success: true },
            { headers: { "Cache-Control": "no-store" } },
        );
        response.cookies.set(resetGrantCookie, grant, { ...resetGrantCookieOptions, maxAge: resetGrantLifetimeSeconds });
        return response;
    } catch (error) {
        if (error instanceof ValidationError || error instanceof SyntaxError) {
            return NextResponse.json({ message: "Enter a valid email and six-digit code." }, { status: 400 });
        }
        console.error("Password reset code verification failed.");
        return NextResponse.json({ message: "Could not verify the code. Try again later." }, { status: 500 });
    }
}
