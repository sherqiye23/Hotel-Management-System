import { LoginRequest, LoginResponse, messageResponse, RegisterRequest } from "@/src/types/rtkSlicesTypes";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

export type AdminUser = {
    _id: string;
    firstname: string;
    lastname: string;
    email: string;
    isAdmin: boolean;
    createdAt?: string;
    deactivatedAt?: string | null;
};

type AdminUserDetails = Omit<AdminUser, "_id"> & {
    id: string;
    reservedRooms: unknown[];
    ratings: unknown[];
};

type OtpScheduleResponse = {
    message: string;
    retryAfterSeconds: number;
    otpLifetimeSeconds: number;
};

const usersBaseQuery = fetchBaseQuery({
    baseUrl: "/api/user/",
    prepareHeaders: (headers) => {
        const token = typeof window === "undefined" ? null : localStorage.getItem("accessToken");
        if (token) headers.set("Authorization", `Bearer ${token}`);
        return headers;
    },
});
const adminEndpoints = new Set(["getAllUsers", "getByIdUser", "updateRole", "updateUserStatus"]);

export const usersApi = createApi({
    reducerPath: "usersApi",
    baseQuery: async (...params: Parameters<typeof usersBaseQuery>) => {
        const [, api, options] = params;
        const result = await usersBaseQuery(...params);
        if (result.error?.status !== 401 || !adminEndpoints.has(api.endpoint)) return result;
        const refresh = await usersBaseQuery({ url: "post/refresh-token", method: "POST" }, api, options);
        return refresh.error ? result : usersBaseQuery(...params);
    },
    tagTypes: ['User'],
    endpoints: (builder) => ({
        // get requests
        getAllUsers: builder.query<AdminUser[], void>({
            query: () => "get/getall",
            providesTags: ['User'],
            keepUnusedDataFor: 0,
        }),
        getByIdUser: builder.query<AdminUserDetails, string>({
            query: (id) => `get/getbyid/${id}`,
            providesTags: ['User'],
            keepUnusedDataFor: 0,
        }),
        // post requests
        loginUser: builder.mutation<LoginResponse, LoginRequest>({
            query: (newUser) => ({
                url: 'post/login',
                method: 'POST',
                body: newUser,
                headers: { 'Content-Type': 'application/json' }
            }),
        }),
        registerUser: builder.mutation<messageResponse, RegisterRequest>({
            query: (newUser) => ({
                url: 'post/register',
                method: 'POST',
                body: newUser,
                headers: { 'Content-Type': 'application/json' }
            }),
        }),
        logoutUser: builder.mutation({
            query: () => ({
                url: 'post/logout',
                method: 'POST',
            }),
        }),
        forgotPasswordSendOtp: builder.mutation<OtpScheduleResponse, { email: string }>({
            query: (body) => ({
                url: 'post/forgot-password-send-otp',
                method: 'POST',
                body,
                headers: { 'Content-Type': 'application/json' }
            }),
        }),
        forgotPasswordVerifyOtp: builder.mutation<messageResponse, { email: string; otpCode: string }>({
            query: (verifyBody) => ({
                url: 'post/forgot-password-verify-otp',
                method: 'POST',
                body: verifyBody,
                headers: { 'Content-Type': 'application/json' }
            }),
        }),
        resetPassword: builder.mutation<messageResponse, { newpassword: string; confirmpassword: string }>({
            query: (resetBody) => ({
                url: 'post/reset-password',
                method: 'POST',
                body: resetBody,
                headers: { 'Content-Type': 'application/json' }
            }),
        }),
        // patch requests
        updateUser: builder.mutation({
            query: (updateUser) => ({
                url: 'patch',
                method: 'PATCH',
                body: updateUser,
            }),
            invalidatesTags: ['User'],
        }),
        updateRole: builder.mutation<AdminUser, { id: string; isAdmin: boolean }>({
            query: ({ id, isAdmin }) => ({
                url: `patch/role/${id}`,
                method: 'PATCH',
                body: { isAdmin },
            }),
            invalidatesTags: (_result, error) => error ? [] : ['User'],
        }),
        updateUserStatus: builder.mutation<messageResponse, { id: string; active: boolean }>({
            query: ({ id, active }) => ({ url: `patch/status/${id}`, method: "PATCH", body: { active } }),
            invalidatesTags: (_result, error) => !error || error.status === 409 ? ["User"] : [],
        }),
        // delete requests
        deleteUser: builder.mutation({
            query: (id) => ({
                url: `delete/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['User'],
        }),
    }),
});

export const {
    useGetAllUsersQuery, useGetByIdUserQuery, useLoginUserMutation, useRegisterUserMutation, useLogoutUserMutation, useForgotPasswordSendOtpMutation, useForgotPasswordVerifyOtpMutation, useResetPasswordMutation, useUpdateRoleMutation, useUpdateUserStatusMutation, useUpdateUserMutation, useDeleteUserMutation
} = usersApi;
