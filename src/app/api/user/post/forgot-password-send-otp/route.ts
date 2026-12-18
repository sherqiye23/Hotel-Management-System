import { after, NextRequest, NextResponse } from "next/server";
import { ValidationError } from "yup";
import { forgotPasswordSendOtpSchema } from "@/src/app/schemas/userSchemas";
import { issuePasswordResetCode } from "@/src/lib/passwordReset";
import { sendMail } from "@/src/utils/mail";

export async function POST(request: NextRequest) {
    try {
        const { email } = await forgotPasswordSendOtpSchema.validate(await request.json());
        const { allowed, delivery, retryAfterSeconds, otpLifetimeSeconds } = await issuePasswordResetCode(email);
        if (!allowed) {
            return NextResponse.json({
                message: "Please wait before requesting another code.",
                retryAfterSeconds,
            }, { status: 429, headers: { "Retry-After": String(retryAfterSeconds), "Cache-Control": "no-store" } });
        }

        if (delivery) {
            after(async () => {
                try {
                    await sendMail(delivery.email, delivery.code);
                } catch {
                    console.error("Password reset code email could not be delivered.");
                }
            });
        }
        return NextResponse.json({
            message: "If an account matches that address, a verification code will be sent.",
            retryAfterSeconds,
            otpLifetimeSeconds,
        }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
        if (error instanceof ValidationError || error instanceof SyntaxError) {
            return NextResponse.json({ message: "Enter a valid email address." }, { status: 400 });
        }
        console.error("Password reset request failed.");
        return NextResponse.json({ message: "Could not request a code. Try again later." }, { status: 500 });
    }
}
