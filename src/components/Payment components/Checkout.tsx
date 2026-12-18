'use client';

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import styles from "./Checkout.module.css";

const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = key ? loadStripe(key) : null;
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

type CheckoutProps = {
    clientSecret: string;
    depositPaid: number;
    reservationId: string;
    expiresAt: string;
};

function PaymentForm({ depositPaid, reservationId, expiresAt }: Omit<CheckoutProps, "clientSecret">) {
    const stripe = useStripe();
    const elements = useElements();
    const router = useRouter();
    const [message, setMessage] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [expired, setExpired] = useState(() => Date.parse(expiresAt) <= Date.now());
    const returnPath = "/success?reservationId=" + encodeURIComponent(reservationId);

    useEffect(() => {
        const timer = window.setTimeout(() => setExpired(true), Math.max(0, Date.parse(expiresAt) - Date.now()));
        return () => window.clearTimeout(timer);
    }, [expiresAt]);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!stripe || !elements || submitting || expired || Date.parse(expiresAt) <= Date.now()) return;

        setMessage("");
        setSubmitting(true);
        try {
            const result = await stripe.confirmPayment({
                elements,
                confirmParams: { return_url: new URL(returnPath, window.location.origin).href },
                redirect: "if_required",
            });
            if (result.error) {
                setMessage(result.error.message || "The payment was unsuccessful. Please try again.");
                setSubmitting(false);
                return;
            }
            router.replace(returnPath);
        } catch {
            setMessage("The payment could not be checked. Check your reservation status before retrying.");
            setSubmitting(false);
        }
    }

    return (
        <form onSubmit={submit} className="w-full space-y-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
            <p className="text-sm text-gray-600">These dates are held for 15 minutes while you pay the deposit.</p>
            <PaymentElement options={{ layout: "accordion" }} />
            {expired && !submitting && <p role="alert" className="text-sm text-red-700">This hold has expired. Return to the room to select dates again.</p>}
            {message && <p role="alert" className="text-sm text-red-700">{message}</p>}
            {(message || expired) && <Link href={returnPath} className="block text-sm font-medium text-sky-800 underline">Check reservation status</Link>}
            <button type="submit" className={styles.button} disabled={submitting || expired || !stripe || !elements}>
                {submitting ? "Processing payment…" : "Pay " + currency.format(depositPaid)}
            </button>
        </form>
    );
}

export default function CheckoutForm({ clientSecret, ...payment }: CheckoutProps) {
    if (!stripePromise) return <p role="alert">Card payments are currently unavailable.</p>;

    return (
        <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: "stripe" } }}>
            <PaymentForm {...payment} />
        </Elements>
    );
}
