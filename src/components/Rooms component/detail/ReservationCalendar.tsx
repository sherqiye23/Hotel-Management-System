import { useState } from "react";
import type { ReservationAvailability } from "@/src/types/modelTypes";

function dateKey(date: Date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

interface Props {
    earliestCheckIn: string;
    unavailable: ReservationAvailability[];
    onReservationConfirm: (start: string, end: string) => void;
    isSubmitting: boolean;
}

export function ReservationCalendar({ earliestCheckIn, unavailable, onReservationConfirm, isSubmitting }: Props) {
    const [start, setStart] = useState("");
    const [end, setEnd] = useState("");
    const [month, setMonth] = useState(() => {
        const [year, monthNumber] = earliestCheckIn.split("-").map(Number);
        return new Date(year, monthNumber - 1, 1);
    });

    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const days = Array.from({ length: 42 }, (_, index) =>
        new Date(first.getFullYear(), first.getMonth(), index - first.getDay() + 1)
    );
    const canStart = (date: string) => date >= earliestCheckIn && !unavailable.some(
        (range) => range.startReservedTime <= date && date < range.endReservedTime
    );
    const canStay = (checkIn: string, checkOut: string) =>
        checkIn >= earliestCheckIn && checkIn < checkOut && !unavailable.some(
            (range) => checkIn < range.endReservedTime && checkOut > range.startReservedTime
        );
    const selectionValid = Boolean(start && end && canStay(start, end));

    function choose(date: string) {
        if (start && !end && date > start) {
            if (canStay(start, date)) setEnd(date);
        } else if (canStart(date)) {
            setStart(date);
            setEnd("");
        }
    }

    function changeMonth(offset: number) {
        setMonth(new Date(month.getFullYear(), month.getMonth() + offset, 1));
    }

    return (
        <div className="mx-auto max-w-md rounded-xl bg-white sm:p-3">
            <div className="mb-4 flex items-center justify-between">
                <button
                    type="button"
                    aria-label="Previous month"
                    disabled={dateKey(first) <= earliestCheckIn.slice(0, 7) + "-01"}
                    className="rounded-lg px-3 py-2 hover:bg-gray-100 disabled:opacity-40"
                    onClick={() => changeMonth(-1)}
                >
                    ‹
                </button>
                <h2 id="reservation-calendar-title" className="text-lg font-semibold" aria-live="polite">
                    {month.toLocaleDateString("en", { month: "long", year: "numeric" })}
                </h2>
                <button type="button" aria-label="Next month" className="rounded-lg px-3 py-2 hover:bg-gray-100" onClick={() => changeMonth(1)}>›</button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-sm" aria-labelledby="reservation-calendar-title">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label) => (
                    <span key={label} className="py-1 font-medium text-gray-500">{label}</span>
                ))}
                {days.map((date) => {
                    const key = dateKey(date);
                    if (date.getMonth() !== month.getMonth()) return <span key={key} />;
                    const selectingEnd = Boolean(start && !end && key > start);
                    const canSelect = selectingEnd ? canStay(start, key) : canStart(key);
                    const selected = key === start || key === end;
                    const inRange = Boolean(start && end && start < key && key < end);
                    const dayStyle = selected ? "bg-sky-700 text-white" : inRange ? "bg-sky-100 text-sky-900" : "hover:bg-sky-100";
                    return (
                        <button
                            key={key}
                            type="button"
                            aria-label={key + (selectingEnd ? ", check-out" : ", check-in")}
                            aria-pressed={selected}
                            disabled={!canSelect || isSubmitting}
                            className={"rounded py-2 " + dayStyle + (canSelect || selected || inRange ? "" : " bg-gray-100 text-gray-400")}
                            onClick={() => choose(key)}
                        >
                            {date.getDate()}
                        </button>
                    );
                })}
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-3 rounded-lg bg-gray-50 p-3 text-sm" aria-live="polite">
                <div><dt className="text-gray-600">Check-in</dt><dd className="font-semibold">{start || "—"}</dd></div>
                <div><dt className="text-gray-600">Check-out</dt><dd className="font-semibold">{end || "—"}</dd></div>
            </dl>
            {start && end && !selectionValid && <p role="alert" className="mt-3 text-sm text-red-700">These dates are no longer available.</p>}
            <button
                type="button"
                disabled={!selectionValid || isSubmitting}
                onClick={() => onReservationConfirm(start, end)}
                className="mt-4 w-full rounded-lg bg-sky-700 px-4 py-3 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
            >
                {isSubmitting ? "Holding dates…" : "Continue to deposit"}
            </button>
        </div>
    );
}
