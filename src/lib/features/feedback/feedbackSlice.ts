import { FeedbackPostRequestType, FeedbackPostResponseType } from "@/src/types/rtkSlicesTypes";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

type AdminFeedback = {
    _id: string;
    fromMail: string;
    description: string;
    isRead: boolean;
    isSoftDeleted: boolean;
    createdAt?: string;
};

const feedbackBaseQuery = fetchBaseQuery({
    baseUrl: "/api/",
    prepareHeaders: (headers) => {
        const token = typeof window === "undefined" ? null : localStorage.getItem("accessToken");
        if (token) headers.set("Authorization", `Bearer ${token}`);
        return headers;
    },
});

export const feedbacksApi = createApi({
    reducerPath: "feedbacksApi",
    baseQuery: async (...params: Parameters<typeof feedbackBaseQuery>) => {
        const [, api, options] = params;
        const result = await feedbackBaseQuery(...params);
        if (result.error?.status !== 401 || api.endpoint === "postFeedback") return result;
        const refresh = await feedbackBaseQuery({ url: "user/post/refresh-token", method: "POST" }, api, options);
        return refresh.error ? result : feedbackBaseQuery(...params);
    },
    tagTypes: ['Feedback'],
    endpoints: (builder) => ({
        // get requests
        getAllFeedbacks: builder.query<AdminFeedback[], void>({
            query: () => "feedback/get/getall",
            providesTags: ['Feedback'],
            keepUnusedDataFor: 0,
        }),
        getAllSoftDeletedFeedbacks: builder.query<AdminFeedback[], void>({
            query: () => "feedback/get/getallsoftdeleted",
            providesTags: ['Feedback'],
            keepUnusedDataFor: 0,
        }),
        getByIdFeedback: builder.query<AdminFeedback, string>({
            query: (id) => `feedback/get/getbyid/${id}`,
            providesTags: ['Feedback'],
            keepUnusedDataFor: 0,
        }),
        // post requests
        postFeedback: builder.mutation<FeedbackPostResponseType, FeedbackPostRequestType>({
            query: (newFeedback) => ({
                url: 'feedback/post',
                method: 'POST',
                body: newFeedback,
                headers: { 'Content-Type': 'application/json' }
            }),
        }),
        // patch requests
        updateFeedback: builder.mutation({
            query: (updateFeedback) => ({
                url: 'feedback/patch',
                method: 'PATCH',
                body: updateFeedback,
            }),
            invalidatesTags: ['Feedback'],
        }),
        updateReadFeedback: builder.mutation<{ message: string }, { id: string; isRead: boolean }>({
            query: ({ id, isRead }) => ({
                url: `feedback/patch/read/${id}`,
                method: 'PATCH',
                body: { isRead },
            }),
            invalidatesTags: (_result, error) => error ? [] : ['Feedback'],
        }),
        restoreAllFeedback: builder.mutation({
            query: () => ({
                url: 'feedback/patch/restoreall',
                method: 'PATCH'
            }),
            invalidatesTags: (_result, error) => error ? [] : ['Feedback'],
        }),
        restoreByIdFeedback: builder.mutation<{ message: string }, string>({
            query: (id) => ({
                url: `feedback/patch/restorebyid/${id}`,
                method: 'PATCH'
            }),
            invalidatesTags: (_result, error) => error ? [] : ['Feedback'],
        }),
        // delete requests
        deleteFeedback: builder.mutation({
            query: (id) => ({
                url: `feedback/delete/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['Feedback'],
        }),
        softDeleteFeedback: builder.mutation<{ message: string }, string>({
            query: (id) => ({
                url: `feedback/softdelete/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: (_result, error) => error ? [] : ['Feedback'],
        }),
    }),
});

export const {
    useGetAllFeedbacksQuery, useGetAllSoftDeletedFeedbacksQuery, useGetByIdFeedbackQuery, usePostFeedbackMutation, useUpdateFeedbackMutation, useUpdateReadFeedbackMutation, useRestoreAllFeedbackMutation, useRestoreByIdFeedbackMutation, useDeleteFeedbackMutation, useSoftDeleteFeedbackMutation
} = feedbacksApi;
