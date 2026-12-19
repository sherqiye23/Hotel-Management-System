import { useEffect, useId } from "react";
import Link from "next/link";
import { useMyContext } from "@/src/context/UserInfoContext";
import type { IReservationContextType, UserInfoContextType } from "@/src/types/contextTypes";
import type { RefundStatus } from "@/src/types/modelTypes";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Baku" });
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const reservationLabels = {
    confirmed: { text: "Confirmed", style: "bg-green-100 text-green-800" },
    pending: { text: "Pending", style: "bg-amber-100 text-amber-800" },
    cancelled: { text: "Cancelled", style: "bg-gray-100 text-gray-700" },
};
const refundLabels: Record<RefundStatus, { text: string; style: string }> = {
    pending: { text: "Refund pending", style: "bg-amber-100 text-amber-800" },
    succeeded: { text: "Deposit refunded", style: "bg-sky-100 text-sky-800" },
    failed: { text: "Refund needs attention", style: "bg-red-100 text-red-800" },
};

export default function UserReservations({ reservations }: { reservations: IReservationContextType[] }) {
    const heading = useId();
    const { userInfo, setUserInfo } = useMyContext();
    const userId = userInfo?._id;

    useEffect(() => {
        if (!userId) return;
        const controller = new AbortController();
        const { signal } = controller;

        async function refreshReservations() {
            let response = await fetch("/api/user/get/user", { signal });
            if (response.status === 401) {
                const refresh = await fetch("/api/user/post/refresh-token", { method: "POST", signal });
                if (refresh.ok) response = await fetch("/api/user/get/user", { signal });
            }
            if (!response.ok) return;
            const account: UserInfoContextType = await response.json();
            setUserInfo((previous) => previous?._id === account._id
                ? { ...previous, reservedRooms: account.reservedRooms }
                : previous);
        }

        void refreshReservations().catch(() => {});
        return () => controller.abort();
    }, [userId, setUserInfo]);

    if (reservations.length === 0) {
        return <p className="rounded-lg bg-white p-6 text-center text-gray-500 shadow-inner">You currently have no reservations.</p>;
    }

    return (
        <section aria-labelledby={heading}>
            <h2 id={heading} className="sr-only">My reservations</h2>
            <ul className="grid gap-4">
                {reservations.map((reservation) => {
                    const id = String(reservation._id);
                    const status = reservationLabels[reservation.status];
                    const refund = reservation.refundStatus && refundLabels[reservation.refundStatus];
                    const roomName = reservation.roomId?.name || "Room unavailable";
                    return (
                        <li key={id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-lg font-semibold text-gray-900">
                                    {reservation.roomId?.slug && !reservation.roomId.isSoftDeleted ? (
                                        <Link href={"/rooms/" + encodeURIComponent(reservation.roomId.slug)} className="hover:underline">{roomName}</Link>
                                    ) : roomName}
                                </h3>
                                <div className="flex flex-wrap gap-2">
                                    <span className={"rounded-full px-2.5 py-1 text-xs font-semibold " + status.style}>{status.text}</span>
                                    {refund && <span className={"rounded-full px-2.5 py-1 text-xs font-semibold " + refund.style}>{refund.text}</span>}
                                </div>
                            </div>
                            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                                <div><dt className="text-gray-600">Check-in</dt><dd>{dateFormat.format(new Date(reservation.startReservedTime))}</dd></div>
                                <div><dt className="text-gray-600">Check-out</dt><dd>{dateFormat.format(new Date(reservation.endReservedTime))}</dd></div>
                                <div><dt className="text-gray-600">Deposit</dt><dd>{currency.format(reservation.depositPaid)}</dd></div>
                                {reservation.status === "confirmed" && (
                                    <div><dt className="text-gray-600">Balance due</dt><dd>{currency.format(reservation.frontDesk?.balanceDue ?? reservation.remainingAmount)}</dd></div>
                                )}
                                {reservation.frontDesk?.balancePayment && (
                                    <div><dt className="text-gray-600">Balance paid</dt><dd>
                                        {currency.format(reservation.frontDesk.balancePayment.amount)} · {reservation.frontDesk.balancePayment.method === "cash" ? "Cash" : "Card terminal"}
                                    </dd></div>
                                )}
                                {reservation.frontDesk?.checkedInAt && (
                                    <div><dt className="text-gray-600">Actual check-in</dt><dd>{dateFormat.format(new Date(reservation.frontDesk.checkedInAt))}</dd></div>
                                )}
                                {reservation.frontDesk?.checkedOutAt && (
                                    <div><dt className="text-gray-600">Actual check-out</dt><dd>{dateFormat.format(new Date(reservation.frontDesk.checkedOutAt))}</dd></div>
                                )}
                            </dl>
                            {reservation.status === "cancelled" && reservation.cancellationReason && (
                                <dl className="mt-4 rounded-lg bg-gray-50 p-3 text-sm">
                                    <dt className="font-medium text-gray-900">Cancellation reason</dt>
                                    <dd className="mt-1 whitespace-pre-wrap wrap-break-word text-gray-700">{reservation.cancellationReason}</dd>
                                </dl>
                            )}
                            {refund && (
                                <Link href={"/success?reservationId=" + id} className="mt-4 inline-block text-sm font-medium text-sky-800 underline">View refund status</Link>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
