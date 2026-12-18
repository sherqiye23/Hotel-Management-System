import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { connect } from "@/src/dbConfig/dbConfig";
import { bookingPaymentSource, recordReservationRefund, settleReservationPayment } from "@/src/lib/reservations";

export async function POST(request: NextRequest) {
    const signature = request.headers.get("stripe-signature");
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) return NextResponse.json({ message: "Webhook is unavailable." }, { status: 503 });
    if (!signature) return NextResponse.json({ message: "Missing webhook signature." }, { status: 400 });

    const { stripe } = await import("@/src/lib/stripe");
    let event: Stripe.Event;
    try {
        event = stripe.webhooks.constructEvent(await request.text(), signature, secret);
    } catch {
        return NextResponse.json({ message: "Invalid webhook signature." }, { status: 400 });
    }

    try {
        switch (event.type) {
            case "payment_intent.succeeded":
                if (event.data.object.metadata.source !== bookingPaymentSource) break;
                await connect();
                await settleReservationPayment(stripe, event.data.object, new Date(event.created * 1000));
                break;
            case "refund.created":
            case "refund.updated":
            case "refund.failed":
                if (event.data.object.metadata?.source !== bookingPaymentSource) break;
                await connect();
                await recordReservationRefund(event.data.object);
                break;
        }
        return NextResponse.json({ received: true });
    } catch (error) {
        console.error("Reservation webhook processing failed", { eventId: event.id, error });
        return NextResponse.json({ message: "Webhook processing failed." }, { status: 500 });
    }
}
