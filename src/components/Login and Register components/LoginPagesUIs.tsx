'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import InputEmailUI from "./LoginUIs/InputEmailUI";
import VerifyOtpUI, { type OTPInfo } from "./LoginUIs/VerifyOtpUI";
import ResetPasswordUI from "./LoginUIs/ResetPasswordUI";
import LoginPageUI from "./LoginUIs/LoginPageUI";
import { useForgotPasswordSendOtpMutation, useForgotPasswordVerifyOtpMutation } from "@/src/lib/features/user/userSlice";
import { handleFormError } from "@/src/utils/handleFormError";

export default function LoginPageUIs() {
    const [page, setPage] = useState("");
    const [email, setEmail] = useState("");
    const [timing, setTiming] = useState({ resendAt: 0, expiresAt: 0 });
    const [verifyCode] = useForgotPasswordVerifyOtpMutation();
    const [sendCode, { isLoading: sending }] = useForgotPasswordSendOtpMutation();

    async function requestCode(address: string) {
        try {
            const normalized = address.trim().toLowerCase();
            const result = await sendCode({ email: normalized }).unwrap();
            const now = Date.now();
            setTiming({ resendAt: now + result.retryAfterSeconds * 1000, expiresAt: now + result.otpLifetimeSeconds * 1000 });
            setEmail(normalized);
            setPage("verifyOtp");
            toast.success(result.message);
        } catch (error) {
            if (typeof error === "object" && error && "status" in error && error.status === 429 &&
                "data" in error && typeof error.data === "object" && error.data &&
                "retryAfterSeconds" in error.data && typeof error.data.retryAfterSeconds === "number") {
                const resendAt = Date.now() + error.data.retryAfterSeconds * 1000;
                setTiming((previous) => ({ ...previous, resendAt }));
            }
            handleFormError(error);
        }
    }

    async function submitCode({ otpCode }: OTPInfo) {
        try {
            const result = await verifyCode({ email, otpCode }).unwrap();
            toast.success(result.message);
            setPage("resetPassword");
        } catch (error) {
            handleFormError(error);
        }
    }

    function returnToLogin() {
        setEmail("");
        setPage("");
    }

    if (page === "inputEmail") {
        return <InputEmailUI email={email} onSubmit={requestCode} onBack={returnToLogin} />;
    }
    if (page === "verifyOtp") {
        return (
            <VerifyOtpUI
                email={email}
                resendAt={timing.resendAt}
                expiresAt={timing.expiresAt}
                sending={sending}
                onSubmit={submitCode}
                onResend={() => requestCode(email)}
                onChangeEmail={() => setPage("inputEmail")}
            />
        );
    }
    if (page === "resetPassword") {
        return <ResetPasswordUI onReset={returnToLogin} onExpired={() => { setTiming((previous) => ({ ...previous, expiresAt: 0 })); setPage("verifyOtp"); }} />;
    }
    return <LoginPageUI setPage={setPage} />;
}
