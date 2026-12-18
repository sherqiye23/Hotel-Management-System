import { redirect } from "next/navigation";
import ConfirmReservationClient from "@/src/components/Payment components/ConfirmReservationClient";

export default async function SuccessPage({ searchParams }: {
    searchParams: Promise<{ reservationId?: string | string[] }>;
}) {
    const { reservationId } = await searchParams;
    if (typeof reservationId !== "string" || !/^[a-f\d]{24}$/i.test(reservationId)) redirect("/rooms");
    return <ConfirmReservationClient reservationId={reservationId} />;
}
