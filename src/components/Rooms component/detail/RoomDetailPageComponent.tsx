'use client';

import { useEffect, useState } from "react";
import RoomDetail from "./RoomDetail";
import PaymentPage from "../../Payment components/PaymentPage";
import type { RoomHold } from "@/src/lib/features/reservation/reservationSlice";

export default function RoomDetailPageComponent() {
    const [reservation, setReservation] = useState<RoomHold | null>(null);
    const [showPayment, setShowPayment] = useState(false);

    useEffect(() => {
        if (!reservation || showPayment) return;
        const timer = window.setTimeout(() => setReservation(null), Math.max(0, Date.parse(reservation.expiresAt) - Date.now()));
        return () => window.clearTimeout(timer);
    }, [reservation, showPayment]);

    return showPayment && reservation
        ? <PaymentPage key={reservation.reservationId} reservation={reservation} onBack={() => setShowPayment(false)} />
        : <RoomDetail
            onHold={(hold) => { setReservation(hold); setShowPayment(true); }}
            onResume={reservation ? () => setShowPayment(true) : undefined}
        />;
}
