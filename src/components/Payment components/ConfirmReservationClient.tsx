'use client';

import { useEffect } from "react";
import Link from "next/link";
import { useMyContext } from "@/src/context/UserInfoContext";
import { reservationApi, useGetByIdReservationQuery } from "@/src/lib/features/reservation/reservationSlice";
import type { ReservationPaymentStatus } from "@/src/types/modelTypes";

const descriptions: Record<ReservationPaymentStatus["status"], { title: string; body: string }> = {
    pending: { title: "Waiting for payment confirmation", body: "You can leave this page. Your reservation will be updated when Stripe confirms the payment." },
    confirmed: { title: "Reservation confirmed", body: "Your deposit has been received and your reservation is in your profile." },
    expired: { title: "Reservation hold expired", body: "These dates are available to other guests. If a late payment is received for an unavailable booking, the deposit will be refunded." },
    cancelled: { title: "Reservation cancelled", body: "Return to the room to select new dates." },
    refund_pending: { title: "Refund pending", body: "Your reservation is cancelled. Check this page for updates on the deposit refund." },
    refunded: { title: "Deposit refunded", body: "Your reservation is cancelled. Stripe has processed the refund to your original payment method." },
    refund_failed: { title: "Refund needs attention", body: "Stripe could not complete the refund. Contact the hotel with your reservation ID." },
};
const terminal = new Set(["confirmed", "cancelled", "refunded", "refund_failed"]);
const profileUpdates = new Set(["confirmed", "cancelled", "refund_pending", "refunded", "refund_failed"]);

export default function ConfirmReservationClient({ reservationId }: { reservationId: string }) {
    const { setUserInfo } = useMyContext();
    const cached = reservationApi.endpoints.getByIdReservation.useQueryState(reservationId);
    const cachedError = cached.error && "status" in cached.error ? cached.error.status : undefined;
    const polling = !terminal.has(cached.data?.status ?? "") && cachedError !== 401 && cachedError !== 404;
    const { data, error, isLoading, refetch } = useGetByIdReservationQuery(reservationId, {
        pollingInterval: polling ? 4000 : 0,
        refetchOnMountOrArgChange: true,
    });

    useEffect(() => {
        if (!data || !profileUpdates.has(data.status)) return;
        const controller = new AbortController();
        fetch("/api/user/get/user", { signal: controller.signal })
            .then(async (response) => {
                if (!response.ok) return;
                const account = await response.json();
                setUserInfo((previous) => previous?._id === account._id ? account : previous);
            })
            .catch(() => {});
        return () => controller.abort();
    }, [data, setUserInfo]);

    const code = error && "status" in error ? error.status : undefined;
    const status = data && descriptions[data.status];
    const canRetry = data && (data.status === "expired" || data.status === "cancelled" || data.status === "refunded");
    const backToRoom = data?.roomSlug ? "/rooms/" + encodeURIComponent(data.roomSlug) : "/rooms";

    return (
        <section className="mx-auto mt-10 max-w-lg space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <div aria-live="polite">
                {isLoading ? (
                    <p role="status">Checking reservation status…</p>
                ) : error ? (
                    <>
                        <h1 className="text-xl font-semibold">{code === 401 ? "Sign in to view this reservation" : "Reservation status unavailable"}</h1>
                        {code === 404 && <p className="mt-2 text-sm text-gray-600">The reservation could not be found.</p>}
                    </>
                ) : status ? (
                    <>
                        <h1 className="text-xl font-semibold">{status.title}</h1>
                        <p className="mt-2 text-sm text-gray-600">{status.body}</p>
                    </>
                ) : null}
            </div>

            {data && <p className="break-all text-sm text-gray-600">Reservation {data.id}</p>}

            <div className="flex flex-wrap items-center gap-4 text-sm font-semibold text-sky-800">
                {code === 401 ? <Link href="/login">Sign in</Link> : code !== 404 && (
                    <button type="button" onClick={() => void refetch()} className="underline">Refresh status</button>
                )}
                {data && profileUpdates.has(data.status) && <Link href="/profile">View my reservations</Link>}
                {canRetry ? <Link href={backToRoom}>Select dates again</Link> : <Link href="/rooms">Browse rooms</Link>}
            </div>
        </section>
    );
}
