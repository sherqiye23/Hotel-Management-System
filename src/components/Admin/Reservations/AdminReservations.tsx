'use client';

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { toast } from "react-hot-toast";
import {
    useCancelAndRefundReservationMutation,
    useGetAllReservationQuery,
    useGetAllSoftDeletedReservationQuery,
    useSoftDeleteReservationMutation,
    useUpdateFrontDeskMutation,
} from "@/src/lib/features/reservation/reservationSlice";
import type { AdminReservation, FrontDeskAction, FrontDeskOperation, FrontDeskPaymentMethod } from "@/src/types/modelTypes";
import { handleFormError } from "@/src/utils/handleFormError";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Baku" });
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Baku" });
const moneyFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const controlClass = "rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm";
const statuses: Record<AdminReservation["status"], { label: string; style: string }> = {
    pending: { label: "Pending", style: "bg-amber-50 text-amber-800" },
    confirmed: { label: "Confirmed", style: "bg-green-50 text-green-800" },
    expired: { label: "Expired", style: "bg-gray-100 text-gray-700" },
    cancelled: { label: "Cancelled", style: "bg-gray-100 text-gray-700" },
    refund_pending: { label: "Refund pending", style: "bg-amber-50 text-amber-800" },
    refunded: { label: "Refunded", style: "bg-sky-50 text-sky-800" },
    refund_failed: { label: "Refund failed", style: "bg-red-50 text-red-800" },
};

function formatDate(date: string | null) {
    return date ? dateFormat.format(new Date(date)) : "—";
}

const receptionLabels: Record<FrontDeskAction, string> = {
    "record-payment": "Record payment",
    "check-in": "Check in",
    "check-out": "Check out",
};

function FrontDeskControls({ reservation }: { reservation: AdminReservation }) {
    const [selected, setSelected] = useState<FrontDeskAction | null>(null);
    const [method, setMethod] = useState<FrontDeskPaymentMethod | "">("");
    const [update, { isLoading }] = useUpdateFrontDeskMutation();
    const action = selected && reservation.frontDeskActions.includes(selected) ? selected : null;

    function close() {
        setSelected(null);
        setMethod("");
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!action || isLoading) return;
        let operation: FrontDeskOperation;
        if (action === "record-payment") {
            if (!method) return;
            operation = { action, method };
        } else {
            operation = { action };
        }

        try {
            const { message } = await update({ id: reservation.id, operation }).unwrap();
            toast.success(message);
            close();
        } catch (error) {
            handleFormError(error);
        }
    }

    if (!action) {
        return (
            <div className="flex flex-wrap gap-2">
                {reservation.frontDeskActions.map((available) => (
                    <button key={available} type="button" onClick={() => setSelected(available)}
                        className="rounded-md px-2 py-1.5 text-sm font-medium text-sky-800 hover:bg-sky-50">
                        {receptionLabels[available]}
                    </button>
                ))}
            </div>
        );
    }

    return (
        <form onSubmit={submit} aria-label={receptionLabels[action]} className="w-full space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm">
            <p className="font-medium text-gray-900">
                {action === "record-payment"
                    ? "Record " + moneyFormat.format(reservation.frontDesk?.balanceDue ?? reservation.remainingAmount) + " received at reception."
                    : action === "check-in" ? "Check this guest in now?" : "Check this guest out now?"}
            </p>
            {action === "record-payment" && (
                <label className="grid max-w-xs gap-1.5 font-medium text-gray-700">
                    Payment method
                    <select
                        required
                        disabled={isLoading}
                        value={method}
                        onChange={(event) => setMethod(event.target.value === "cash" ? "cash" : event.target.value === "card_terminal" ? "card_terminal" : "")}
                        className={controlClass}
                    >
                        <option value="">Choose a payment method</option>
                        <option value="cash">Cash</option>
                        <option value="card_terminal">Card terminal</option>
                    </select>
                </label>
            )}
            <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={isLoading || (action === "record-payment" && !method)}
                    className="rounded-md bg-sky-700 px-3 py-2 font-semibold text-white hover:bg-sky-800 disabled:opacity-50">
                    {isLoading ? "Saving…" : receptionLabels[action]}
                </button>
                <button type="button" disabled={isLoading} onClick={close} className="px-2 text-gray-700 hover:underline">Back</button>
            </div>
        </form>
    );
}

function PaidReservationActions({ reservation }: { reservation: AdminReservation }) {
    const [confirming, setConfirming] = useState(false);
    const [reason, setReason] = useState("");
    const [refund, { isLoading }] = useCancelAndRefundReservationMutation();
    const retry = reservation.refundAction === "retry";

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (isLoading || (!retry && reason.trim().length < 3)) return;

        try {
            const result = await refund({ id: reservation.id, reason: retry ? undefined : reason.trim() }).unwrap();
            if (result.refundStatus === "failed") toast.error(result.message);
            else toast.success(result.message);
            setConfirming(false);
            setReason("");
        } catch (error) {
            handleFormError(error);
        }
    }

    if (!confirming && !retry) {
        return (
            <button type="button" onClick={() => setConfirming(true)} className="rounded-md px-2 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50">
                Cancel and refund
            </button>
        );
    }

    return (
        <form onSubmit={submit} aria-label={retry ? "Retry deposit refund" : "Cancel and refund paid reservation"} className="w-full space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm">
            <p className="font-medium text-gray-900">
                {retry ? "Retry the " : "Cancel this reservation and return the "}
                {moneyFormat.format(reservation.depositAmount)} deposit{retry ? " refund." : " to the original payment method."}
            </p>
            {!retry && (
                <label className="grid gap-1.5 font-medium text-gray-700">
                    Cancellation reason
                    <span className="text-xs font-normal text-gray-600">The guest will see this reason in their profile.</span>
                    <textarea
                        required
                        minLength={3}
                        maxLength={300}
                        rows={2}
                        value={reason}
                        disabled={isLoading}
                        onChange={(event) => setReason(event.target.value)}
                        className={controlClass}
                    />
                </label>
            )}
            <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={isLoading || (!retry && reason.trim().length < 3)} className="rounded-md bg-red-700 px-3 py-2 font-semibold text-white hover:bg-red-800 disabled:opacity-50">
                    {isLoading ? "Submitting…" : retry ? "Retry refund" : "Confirm cancellation and refund"}
                </button>
                {!retry && (
                    <button type="button" disabled={isLoading} onClick={() => { setConfirming(false); setReason(""); }} className="px-2 text-gray-700 hover:underline">
                        Keep reservation
                    </button>
                )}
            </div>
        </form>
    );
}

export default function AdminReservations() {
    const [folder, setFolder] = useState<"current" | "archive">("current");
    const [query, setQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [sort, setSort] = useState("recent");
    const [confirmingId, setConfirmingId] = useState<string | null>(null);
    const archived = folder === "archive";
    const current = useGetAllReservationQuery(undefined, { skip: archived, refetchOnMountOrArgChange: true, pollingInterval: 30_000 });
    const archive = useGetAllSoftDeletedReservationQuery(undefined, { skip: !archived, refetchOnMountOrArgChange: true });
    const { data, error, isLoading, refetch } = archived ? archive : current;
    const [cancelReservation, { isLoading: cancelling }] = useSoftDeleteReservationMutation();

    const term = query.trim().toLowerCase();
    const visible = (data ?? []).filter((reservation) => {
        const searchable = [reservation.id, reservation.guest?.name, reservation.guest?.email, reservation.room?.name];
        return (statusFilter === "all" || reservation.status === statusFilter) &&
            searchable.some((value) => value?.toLowerCase().includes(term));
    });
    if (sort !== "recent") {
        visible.sort((a, b) => {
            if (!a.checkIn) return b.checkIn ? 1 : 0;
            if (!b.checkIn) return -1;
            const order = a.checkIn.localeCompare(b.checkIn);
            return sort === "check-in-ascending" ? order : -order;
        });
    }

    const errorCode = error && "status" in error ? error.status : undefined;

    async function confirmCancel(reservation: AdminReservation) {
        if (!reservation.canCancel || cancelling) return;
        try {
            const { message } = await cancelReservation(reservation.id).unwrap();
            toast.success(message);
            setConfirmingId(null);
        } catch (error) {
            handleFormError(error);
        }
    }

    return (
        <section aria-labelledby="admin-reservations-title" className="space-y-5">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <h1 id="admin-reservations-title" className="text-3xl font-semibold text-gray-900">Reservations</h1>
                <div role="group" aria-label="Reservation lists" className="inline-flex rounded-lg border border-gray-200 bg-white p-1">
                    {(["current", "archive"] as const).map((tab) => (
                        <button
                            key={tab}
                            type="button"
                            aria-pressed={folder === tab}
                            onClick={() => { setFolder(tab); setStatusFilter("all"); setConfirmingId(null); }}
                            className="rounded-md px-4 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 aria-pressed:bg-sky-50 aria-pressed:text-sky-800"
                        >
                            {tab === "current" ? "Reservations" : "Archive"}
                        </button>
                    ))}
                </div>
            </header>

            <div className="flex flex-wrap gap-3">
                <label className="relative min-w-56 flex-1 sm:max-w-sm">
                    <span className="sr-only">Search reservations</span>
                    <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-gray-500" aria-hidden="true" />
                    <input
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search guest, room, or reservation ID"
                        className="w-full rounded-lg border border-gray-300 bg-white py-2 pr-3 pl-9 text-sm"
                    />
                </label>
                <label>
                    <span className="sr-only">Filter by reservation status</span>
                    <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={controlClass}>
                        <option value="all">All statuses</option>
                        {Object.entries(statuses).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </label>
                <label>
                    <span className="sr-only">Sort reservations</span>
                    <select value={sort} onChange={(event) => setSort(event.target.value)} className={controlClass}>
                        <option value="recent">Newest created</option>
                        <option value="check-in-ascending">Check-in: earliest first</option>
                        <option value="check-in-descending">Check-in: latest first</option>
                    </select>
                </label>
            </div>

            {isLoading ? (
                <p role="status" className="rounded-xl border border-gray-200 bg-white p-5 text-sm text-gray-600">Loading reservations…</p>
            ) : error ? (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
                    <p>{errorCode === 403 ? "Administrator access is required." : "Could not load reservations."}</p>
                    {errorCode === 401 ? <Link href="/login" className="mt-2 inline-block font-semibold underline">Sign in</Link> :
                        errorCode !== 403 && <button type="button" onClick={() => void refetch()} className="mt-2 font-semibold underline">Try again</button>}
                </div>
            ) : !visible.length ? (
                <p role="status" className="rounded-xl border border-gray-200 bg-white p-5 text-sm text-gray-600">
                    {data?.length ? "No reservations match these filters." : archived ? "The archive is empty." : "No reservations yet."}
                </p>
            ) : (
                <ul className="space-y-3">
                    {visible.map((reservation) => {
                        const { label, style } = statuses[reservation.status];
                        const name = reservation.guest?.name || "Guest unavailable";
                        const stay = reservation.frontDesk;
                        return (
                            <li key={reservation.id} className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <h2 className="wrap-break-word font-semibold text-gray-900">{name}</h2>
                                        {reservation.guest?.email && <p className="break-all text-sm text-gray-600">{reservation.guest.email}</p>}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <span className={"rounded-full px-2.5 py-1 text-xs font-medium " + style}>{label}</span>
                                        {stay?.checkedInAt && (
                                            <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800">
                                                {stay.checkedOutAt ? "Checked out" : "Checked in"}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <dl className="mt-4 grid grid-cols-2 gap-4 border-y border-gray-100 py-3 text-sm lg:grid-cols-4">
                                    <div><dt className="text-gray-600">Room</dt><dd className="font-medium text-gray-900">{reservation.room?.name ?? "Room unavailable"}</dd></div>
                                    <div><dt className="text-gray-600">Check-in</dt><dd className="font-medium text-gray-900">{formatDate(reservation.checkIn)}</dd></div>
                                    <div><dt className="text-gray-600">Check-out</dt><dd className="font-medium text-gray-900">{formatDate(reservation.checkOut)}</dd></div>
                                    <div>
                                        <dt className="text-gray-600">{reservation.status === "confirmed" ? "Deposit paid" : "Deposit"}</dt>
                                        <dd className="font-medium text-gray-900">{moneyFormat.format(reservation.depositAmount)}</dd>
                                        {stay && <dd className="text-xs text-gray-600">{moneyFormat.format(stay.balanceDue)} remaining</dd>}
                                        {(reservation.status === "pending" || reservation.status === "expired") && (
                                            <dd className="text-xs text-gray-600">{reservation.paymentStarted ? "Payment started" : "Payment not started"}</dd>
                                        )}
                                    </div>
                                </dl>
                                {stay && (stay.balancePayment || stay.checkedInAt || stay.checkedOutAt) && (
                                    <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-xs text-gray-700">
                                        {stay.balancePayment && (
                                            <div>
                                                <dt className="font-medium">Balance received</dt>
                                                <dd>
                                                    {moneyFormat.format(stay.balancePayment.amount)} · {stay.balancePayment.method === "cash" ? "Cash" : "Card terminal"} · {dateTimeFormat.format(new Date(stay.balancePayment.at))}
                                                </dd>
                                            </div>
                                        )}
                                        {stay.checkedInAt && <div><dt className="font-medium">Actual check-in</dt><dd>{dateTimeFormat.format(new Date(stay.checkedInAt))}</dd></div>}
                                        {stay.checkedOutAt && <div><dt className="font-medium">Actual check-out</dt><dd>{dateTimeFormat.format(new Date(stay.checkedOutAt))}</dd></div>}
                                    </dl>
                                )}

                                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                                    <p className="min-w-0 break-all text-xs text-gray-500">ID {reservation.id}</p>
                                    {!archived && reservation.canCancel && (
                                        confirmingId === reservation.id ? (
                                            <div className="flex flex-wrap items-center gap-3 text-sm">
                                                <p className="text-gray-600">Cancel and release these dates?</p>
                                                <button type="button" disabled={cancelling} onClick={() => void confirmCancel(reservation)} className="font-semibold text-red-700 hover:underline disabled:opacity-50">
                                                    {cancelling ? "Cancelling…" : "Confirm cancellation"}
                                                </button>
                                                <button type="button" disabled={cancelling} onClick={() => setConfirmingId(null)} className="text-gray-700 hover:underline">Keep reservation</button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                disabled={cancelling}
                                                onClick={() => setConfirmingId(reservation.id)}
                                                className="rounded-md px-2 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                                            >
                                                Cancel reservation
                                            </button>
                                        )
                                    )}
                                    {!archived && reservation.refundAction && (
                                        <PaidReservationActions key={reservation.refundAction} reservation={reservation} />
                                    )}
                                    {!archived && reservation.frontDeskActions.length > 0 && <FrontDeskControls reservation={reservation} />}
                                </div>
                                {reservation.cancellationReason && (
                                    <p className="mt-2 wrap-break-word text-sm text-gray-600">
                                        <span className="font-medium">Cancellation reason </span>{reservation.cancellationReason}
                                    </p>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
