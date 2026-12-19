import type { AdminReservation, FrontDeskOperation, FrontDeskSummary, RefundStatus, ReservationPaymentStatus } from "@/src/types/modelTypes";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

export type RoomHold = { reservationId: string; depositPaid: number; expiresAt: string };

const baseQuery = fetchBaseQuery({ baseUrl: "/api/" });
const sessionEndpoints = new Set([
    "postReservation", "createPaymentIntent", "getByIdReservation",
    "getAllReservation", "getAllSoftDeletedReservation", "softDeleteReservation", "cancelAndRefundReservation",
    "updateFrontDesk",
]);

export const reservationApi = createApi({
    reducerPath: "reservationApi",
    baseQuery: async (...params: Parameters<typeof baseQuery>) => {
        const [, api, options] = params;
        const result = await baseQuery(...params);
        if (result.error?.status !== 401 || !sessionEndpoints.has(api.endpoint)) return result;
        const refresh = await baseQuery({ url: "user/post/refresh-token", method: "POST" }, api, options);
        return refresh.error ? result : baseQuery(...params);
    },
    tagTypes: ["Reservation"],
    endpoints: (builder) => ({
        getAllReservation: builder.query<AdminReservation[], void>({
            query: () => "reservation/get/getall",
            providesTags: ["Reservation"],
            keepUnusedDataFor: 0,
        }),
        getAllSoftDeletedReservation: builder.query<AdminReservation[], void>({
            query: () => "reservation/get/getallsoftdeleted",
            providesTags: ["Reservation"],
            keepUnusedDataFor: 0,
        }),
        getByIdReservation: builder.query<ReservationPaymentStatus, string>({
            query: (id) => "reservation/get/getbyid/" + id,
            providesTags: ["Reservation"],
        }),
        postReservation: builder.mutation<RoomHold, { roomId: string; startReservedTime: string; endReservedTime: string }>({
            query: (body) => ({ url: "reservation/post", method: "POST", body }),
        }),
        createPaymentIntent: builder.mutation<{ clientSecret: string; depositPaid: number; expiresAt: string }, string>({
            query: (reservationId) => ({ url: "create-payment-intent", method: "POST", body: { reservationId } }),
        }),
        deleteReservation: builder.mutation<{ message: string }, string>({
            query: (id) => ({ url: "reservation/delete/" + id, method: "DELETE" }),
            invalidatesTags: ["Reservation"],
        }),
        softDeleteReservation: builder.mutation<{ message: string }, string>({
            query: (id) => ({ url: "reservation/softdelete/" + id, method: "DELETE" }),
            // A stale cancellation can conflict with a payment that has since started.
            invalidatesTags: (_result, error) => !error || error.status === 409 ? ["Reservation"] : [],
        }),
        cancelAndRefundReservation: builder.mutation<
            { message: string; refundStatus: RefundStatus },
            { id: string; reason?: string }
        >({
            query: ({ id, reason }) => ({
                url: "reservation/post/cancel-and-refund/" + id,
                method: "POST",
                body: { reason },
            }),
            invalidatesTags: (_result, error) => !error || error.status === 409 || error.status === 502 ? ["Reservation"] : [],
        }),
        updateFrontDesk: builder.mutation<{ message: string; frontDesk: FrontDeskSummary }, { id: string; operation: FrontDeskOperation }>({
            query: ({ id, operation }) => ({
                url: "reservation/patch/front-desk/" + id,
                method: "PATCH",
                body: operation,
            }),
            invalidatesTags: (_result, error) => !error || error.status === 409 ? ["Reservation"] : [],
        }),
    }),
});

export const {
    useGetAllReservationQuery, useGetAllSoftDeletedReservationQuery, useGetByIdReservationQuery,
    usePostReservationMutation, useCreatePaymentIntentMutation, useDeleteReservationMutation, useSoftDeleteReservationMutation,
    useCancelAndRefundReservationMutation, useUpdateFrontDeskMutation,
} = reservationApi;
