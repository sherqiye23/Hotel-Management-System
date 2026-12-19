import { IRoom, ReservationAvailability } from "@/src/types/modelTypes";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

type SavedRating = {
    _id: string;
    userId: string;
    value: number;
    createdAt: string;
};

type RoomDetailResponse = Omit<IRoom, "reservations"> & {
    id: string;
    earliestCheckIn: string;
    reservations: ReservationAvailability[];
};

const roomsBaseQuery = fetchBaseQuery({
    baseUrl: "/api/room/",
    prepareHeaders: (headers) => {
        const token = typeof window === "undefined" ? null : localStorage.getItem("accessToken");
        if (token) {
            headers.set("Authorization", `Bearer ${token}`);
        }
        return headers;
    },
});
const userBaseQuery = fetchBaseQuery({ baseUrl: "/api/user/" });
const roomManagementEndpoints = new Set(["postRoom", "patchRoom", "softDeleteRoom", "restoreRoom", "getAllSoftDeletedRooms"]);

export const roomsApi = createApi({
    reducerPath: "roomsApi",
    baseQuery: async (...params: Parameters<typeof roomsBaseQuery>) => {
        const [, api, options] = params;
        const result = await roomsBaseQuery(...params);
        if (result.error?.status !== 401 || !roomManagementEndpoints.has(api.endpoint)) {
            return result;
        }

        const refresh = await userBaseQuery({ url: "post/refresh-token", method: "POST" }, api, options);
        if (refresh.error) {
            return { error: { status: 401, data: { message: "Your session has expired. Sign in again." } } };
        }
        return roomsBaseQuery(...params);
    },
    tagTypes: ['Room'],
    endpoints: (builder) => ({
        // get requests
        getAllRooms: builder.query<IRoom[], void>({
            query: () => "get/getall",
            providesTags: ['Room'],
        }),
        getAllSoftDeletedRooms: builder.query<IRoom[], void>({
            query: () => "get/getallsoftdeleted",
            providesTags: ['Room'],
            keepUnusedDataFor: 0,
        }),
        getByIdRoom: builder.query<Pick<IRoom, "name" | "description" | "images" | "pricePerNight" | "averageRating" | "ratingCount" | "isSoftDeleted" | "createdAt"> & {
            reservations: ReservationAvailability[];
            ratings: { _id: string; value: number; createdAt?: string }[];
        }, string>({
            query: (id) => `get/getbyid/${id}`,
            providesTags: ['Room'],
        }),
        getBySlugRoom: builder.query<RoomDetailResponse, string>({
            query: (slug) => `get/getbyslug/${slug}`,
            providesTags: ['Room'],
        }),
        // post requests
        postRoom: builder.mutation<{ message: string }, FormData>({
            query: (newRoom) => ({
                url: 'post',
                method: 'POST',
                body: newRoom,
            }),
            invalidatesTags: (_result, error) => error ? [] : ['Room'],
        }),
        // patch requests
        rateRoom: builder.mutation<{ message: SavedRating } | { newRating: SavedRating }, { id: string; ratingBody: { value: number } }>({
            query: ({ id, ratingBody }) => ({
                url: `patch/rate/${id}`,
                method: 'PATCH',
                body: ratingBody,
                headers: { 'Content-Type': 'application/json' }
            }),
            invalidatesTags: (_result, error) => error ? [] : ['Room'],
        }),
        patchRoom: builder.mutation<{ message: string }, { id: string; patchBody: FormData }>({
            query: ({ id, patchBody }) => ({
                url: `patch/${id}`,
                method: 'PATCH',
                body: patchBody,
            }),
            invalidatesTags: (_result, error) => error ? [] : ['Room'],
        }),
        // delete requests
        deleteRoom: builder.mutation({
            query: (id) => ({
                url: `delete/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['Room'],
        }),
        softDeleteRoom: builder.mutation<{ message: string }, string>({
            query: (id) => ({
                url: `softdelete/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: (_result, error) => error ? [] : ['Room'],
        }),
        restoreRoom: builder.mutation<{ message: string }, string>({
            query: (id) => ({ url: `patch/restore/${id}`, method: "PATCH" }),
            invalidatesTags: (_result, error) => error ? [] : ['Room'],
        }),
    }),
});

export const {
    useGetAllRoomsQuery, useGetAllSoftDeletedRoomsQuery, useGetByIdRoomQuery, useGetBySlugRoomQuery, usePostRoomMutation, usePatchRoomMutation, useRateRoomMutation, useDeleteRoomMutation, useSoftDeleteRoomMutation, useRestoreRoomMutation
} = roomsApi;
