'use client';

import { useEffect, useState } from "react";
import { ErrorMessage, Field, Form, Formik } from "formik";
import { forgotPasswordVerifyOtpSchema } from "@/src/app/schemas/userSchemas";
import styles from "../LoginRegister.module.css";

export interface OTPInfo {
    otpCode: string;
}

interface Props {
    email: string;
    resendAt: number;
    expiresAt: number;
    sending: boolean;
    onSubmit: (values: OTPInfo) => Promise<void>;
    onResend: () => Promise<void>;
    onChangeEmail: () => void;
}

function formatTimer(seconds: number) {
    return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

export default function VerifyOtpUI({ email, resendAt, expiresAt, sending, onSubmit, onResend, onChangeEmail }: Props) {
    const [now, setNow] = useState(Date.now);
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, []);

    const secondsUntil = (time: number) => Math.max(0, Math.ceil((time - now) / 1000));
    const activeFor = secondsUntil(expiresAt);
    const resendIn = secondsUntil(resendAt);

    return (
        <Formik initialValues={{ otpCode: "" }} validationSchema={forgotPasswordVerifyOtpSchema} onSubmit={onSubmit}>
            {({ isSubmitting, resetForm }) => (
                <Form>
                    <div className={styles.ringContainer}>
                        <div className={styles.ring}>
                            <div className={styles.login}>
                                <h2 className="text-center">Verify your email</h2>
                                <p className="text-center text-sm">Enter the six-digit code sent to <span className="break-all font-medium">{email}</span>.</p>
                                <p className="text-center text-sm text-gray-700">
                                    {activeFor ? "Code expires in " + formatTimer(activeFor) : "This code has expired. Request a new one."}
                                </p>
                                <div className={styles.inputBx}>
                                    <Field
                                        name="otpCode"
                                        type="text"
                                        inputMode="numeric"
                                        autoComplete="one-time-code"
                                        aria-label="Verification code"
                                        placeholder="Six-digit code"
                                        maxLength={6}
                                        disabled={!activeFor || sending}
                                    />
                                    <ErrorMessage component="div" className={styles.errorMessage} name="otpCode" />
                                </div>
                                <div className={styles.inputBx}>
                                    <input type="submit" disabled={!activeFor || sending || isSubmitting} value={isSubmitting ? "Verifying…" : "Verify code"} />
                                </div>
                                <div className="flex flex-wrap justify-center gap-3 text-sm">
                                    <button
                                        type="button"
                                        disabled={Boolean(resendIn) || sending || isSubmitting}
                                        onClick={async () => { resetForm(); await onResend(); }}
                                        className="text-sky-800 underline disabled:opacity-50"
                                    >
                                        {sending ? "Sending…" : resendIn ? "Resend in " + formatTimer(resendIn) : "Resend code"}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={sending || isSubmitting}
                                        onClick={onChangeEmail}
                                        className="text-sky-800 underline"
                                    >
                                        Change email
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </Form>
            )}
        </Formik>
    );
}
