import { after, NextRequest, NextResponse } from "next/server";
import { ValidationError } from "yup";
import { resetPasswordSchema } from "@/src/app/schemas/userSchemas";
import { consumePasswordResetGrant, resetGrantCookie, resetGrantCookieOptions } from "@/src/lib/passwordReset";
import { clearSessionCookies } from "@/src/utils/getAuthorizedUser";
import { sendPasswordChangedMail } from "@/src/utils/mail";

export async function POST(request: NextRequest) {
    try {
        const { newpassword } = await resetPasswordSchema.validate(await request.json());
        const grant = request.cookies.get(resetGrantCookie)?.value;
        const account = await consumePasswordResetGrant(grant, newpassword);
        if (!account) {
            const response = NextResponse.json({ message: "This reset session has expired. Request a new code." }, { status: 401 });
            response.cookies.set(resetGrantCookie, "", { ...resetGrantCookieOptions, maxAge: 0 });
            return response;
        }

        after(async () => {
            try {
                await sendPasswordChangedMail(account.email);
            } catch {
                console.error("Password changed notification could not be delivered.");
            }
        });

        const response = NextResponse.json(
            { message: "Password updated. Sign in with your new password.", success: true },
            { headers: { "Cache-Control": "no-store" } },
        );
        response.cookies.set(resetGrantCookie, "", { ...resetGrantCookieOptions, maxAge: 0 });
        clearSessionCookies(response);
        return response;
    } catch (error) {
        if (error instanceof ValidationError) return NextResponse.json({ message: error.message }, { status: 400 });
        if (error instanceof SyntaxError) return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
        console.error("Password reset could not finish.");
        return NextResponse.json({ message: "Could not update the password. Try again later." }, { status: 500 });
    }
}
