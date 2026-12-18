'use client';

import { useState } from "react";
import { ErrorMessage, Field, Form, Formik } from "formik";
import { LuEye, LuEyeClosed } from "react-icons/lu";
import toast from "react-hot-toast";
import { resetPasswordSchema } from "@/src/app/schemas/userSchemas";
import { useMyContext } from "@/src/context/UserInfoContext";
import { useResetPasswordMutation } from "@/src/lib/features/user/userSlice";
import { handleFormError } from "@/src/utils/handleFormError";
import styles from "../LoginRegister.module.css";

interface Props {
    onReset: () => void;
    onExpired: () => void;
}

const fields = [
    { name: "newpassword", label: "New password" },
    { name: "confirmpassword", label: "Confirm password" },
] as const;

export default function ResetPasswordUI({ onReset, onExpired }: Props) {
    const [visible, setVisible] = useState({ newpassword: false, confirmpassword: false });
    const [resetPassword] = useResetPasswordMutation();
    const { setUserInfo } = useMyContext();

    return (
        <Formik
            initialValues={{ newpassword: "", confirmpassword: "" }}
            validationSchema={resetPasswordSchema}
            onSubmit={async (values) => {
                try {
                    const result = await resetPassword(values).unwrap();
                    setUserInfo(null);
                    toast.success(result.message);
                    onReset();
                } catch (error) {
                    handleFormError(error);
                    if (typeof error === "object" && error && "status" in error && error.status === 401) onExpired();
                }
            }}
        >
            {({ isSubmitting }) => (
                <Form>
                    <div className={styles.ringContainer}>
                        <div className={styles.ring}>
                            <div className={styles.login}>
                                <h2>Choose a new password</h2>
                                {fields.map(({ name, label }) => (
                                    <div key={name} className="w-full">
                                        <div className={styles.inputBx}>
                                            <Field
                                                name={name}
                                                type={visible[name] ? "text" : "password"}
                                                aria-label={label}
                                                placeholder={label}
                                                autoComplete="new-password"
                                            />
                                            <button
                                                type="button"
                                                aria-label={(visible[name] ? "Hide " : "Show ") + label.toLowerCase()}
                                                onClick={() => setVisible((previous) => ({ ...previous, [name]: !previous[name] }))}
                                                className="absolute top-1/2 right-3 -translate-y-1/2 text-gray-600"
                                            >
                                                {visible[name] ? <LuEye aria-hidden="true" /> : <LuEyeClosed aria-hidden="true" />}
                                            </button>
                                        </div>
                                        <ErrorMessage name={name} component="div" className={styles.errorMessage} />
                                    </div>
                                ))}
                                <div className={styles.inputBx}>
                                    <input type="submit" disabled={isSubmitting} value={isSubmitting ? "Saving…" : "Reset password"} />
                                </div>
                            </div>
                        </div>
                    </div>
                </Form>
            )}
        </Formik>
    );
}
