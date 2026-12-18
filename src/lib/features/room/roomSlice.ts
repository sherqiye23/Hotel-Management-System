import { IRoom } from "@/src/types/modelTypes";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

type SavedRating = {
    _id: string;
    userId: string;
    value: number;
    createdAt: string;
};

export const roomsApi = createApi({
    reducerPath: "roomsApi",
    baseQuery: fetchBaseQuery({
        baseUrl: "/api/room/",
        prepareHeaders: (headers) => {
            const token = localStorage.getItem("accessToken");
            if (token) {
                headers.set("Authorization", `Bearer ${token}`);
            }
            return headers;
        },
    }),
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
        }),
        getByIdRoom: builder.query<IRoom, void>({
            query: (id) => `get/getbyid/${id}`,
            providesTags: ['Room'],
        }),
        getBySlugRoom: builder.query<IRoom, string>({
            query: (slug) => `get/getbyslug/${slug}`,
            providesTags: ['Room'],
        }),
        // post requests
        postRoom: builder.mutation({
            query: (newRoom) => ({
                url: 'post',
                method: 'POST',
                body: newRoom,
                headers: { 'Content-Type': 'multipart/form-data' }
            }),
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
        patchRoom: builder.mutation({
            query: ({ id, patchBody }) => ({
                url: `patch/${id}`,
                method: 'PATCH',
                body: patchBody,
                headers: { 'Content-Type': 'multipart/form-data' }
            }),
        }),
        // delete requests
        deleteRoom: builder.mutation({
            query: (id) => ({
                url: `delete/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['Room'],
        }),
        softDeleteRoom: builder.mutation({
            query: (id) => ({
                url: `softdelete/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['Room'],
        }),
    }),
});

export const {
    useGetAllRoomsQuery, useGetAllSoftDeletedRoomsQuery, useGetByIdRoomQuery, useGetBySlugRoomQuery, usePostRoomMutation, useRateRoomMutation, useDeleteRoomMutation, useSoftDeleteRoomMutation
} = roomsApi;
