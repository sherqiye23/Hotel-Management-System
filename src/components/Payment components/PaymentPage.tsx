'use client';

import { useEffect } from "react";
import Link from "next/link";
import CheckoutForm from "./Checkout";
import styles from "./Checkout.module.css";
import { useCreatePaymentIntentMutation, type RoomHold } from "@/src/lib/features/reservation/reservationSlice";

export default function PaymentPage({ reservation, onBack }: { reservation: RoomHold; onBack: () => void }) {
    const [createPayment, { data, isLoading, error }] = useCreatePaymentIntentMutation();
    const { reservationId } = reservation;

    useEffect(() => {
        // Stripe requests for the same hold reuse the same PaymentIntent.
        void createPayment(reservationId);
    }, [createPayment, reservationId]);

    const errorData = error && "data" in error ? error.data : undefined;
    const detail = typeof errorData === "object" && errorData && "message" in errorData && typeof errorData.message === "string"
        ? errorData.message : "Could not open the payment form.";
    const status = error && "status" in error ? error.status : undefined;

    return (
        <section className="mx-auto max-w-xl px-4 py-8">
            <button type="button" onClick={onBack} className="mb-4 text-sm font-medium text-sky-800 underline">Back to room</button>
            <h1 className="text-2xl font-semibold">Pay your reservation deposit</h1>
            {error ? (
                <div className="mt-4 space-y-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
                    <p>{detail}</p>
                    {status === 401 ? (
                        <Link href="/login" className="font-semibold underline">Sign in</Link>
                    ) : status === 409 ? (
                        <Link href={"/success?reservationId=" + reservationId} className="font-semibold underline">Check reservation status</Link>
                    ) : (
                        <button type="button" onClick={() => void createPayment(reservationId)} className="font-semibold underline">Try again</button>
                    )}
                </div>
            ) : isLoading || !data ? (
                <p role="status" className="mt-4 text-sm text-gray-600">Preparing payment…</p>
            ) : (
                <div className={styles.checkout}>
                    <CheckoutForm reservationId={reservationId} {...data} />
                </div>
            )}
        </section>
    );
}
