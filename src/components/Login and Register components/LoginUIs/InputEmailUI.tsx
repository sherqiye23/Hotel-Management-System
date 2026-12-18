'use client';

import { ErrorMessage, Field, Form, Formik } from "formik";
import { forgotPasswordSendOtpSchema } from "@/src/app/schemas/userSchemas";
import styles from "../LoginRegister.module.css";

interface Props {
    email: string;
    onSubmit: (email: string) => Promise<void>;
    onBack: () => void;
}

export default function InputEmailUI({ email, onSubmit, onBack }: Props) {
    return (
        <Formik
            initialValues={{ email }}
            validationSchema={forgotPasswordSendOtpSchema}
            onSubmit={async (values) => onSubmit(values.email)}
        >
            {({ isSubmitting }) => (
                <Form>
                    <div className={styles.ringContainer}>
                        <div className={styles.ring}>
                            <div className={styles.login}>
                                <h2>Reset your password</h2>
                                <div className={styles.inputBx}>
                                    <Field aria-label="Email" placeholder="Email" name="email" type="email" autoComplete="email" />
                                    <ErrorMessage component="div" className={styles.errorMessage} name="email" />
                                </div>
                                <div className={styles.inputBx}>
                                    <input type="submit" disabled={isSubmitting} value={isSubmitting ? "Sending…" : "Send code"} />
                                </div>
                                <button type="button" onClick={onBack} disabled={isSubmitting} className="text-sm text-sky-800 underline">Back to login</button>
                            </div>
                        </div>
                    </div>
                </Form>
            )}
        </Formik>
    );
}
