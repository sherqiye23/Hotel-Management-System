'use client';

import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { toast } from "react-hot-toast";
import { useMyContext } from "@/src/context/UserInfoContext";
import { useGetAllUsersQuery, useUpdateRoleMutation, type AdminUser } from "@/src/lib/features/user/userSlice";
import { handleFormError } from "@/src/utils/handleFormError";

const formatDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Baku" });

export default function AdminUsers() {
    const { userInfo, isLoading: loadingSession } = useMyContext();
    const { data, error, isLoading, refetch } = useGetAllUsersQuery(undefined, { refetchOnMountOrArgChange: true });
    const [updateRole, { isLoading: saving }] = useUpdateRoleMutation();
    const [query, setQuery] = useState("");
    const [role, setRole] = useState("all");
    const [selected, setSelected] = useState<AdminUser | null>(null);
    const term = query.trim().toLowerCase();
    const visible = (data ?? []).filter((user) =>
        (role === "all" || Boolean(user.isAdmin) === (role === "admin")) &&
        (user.firstname + " " + user.lastname + " " + user.email).toLowerCase().includes(term)
    );
    const errorCode = error && "status" in error ? error.status : undefined;

    async function confirmRole() {
        if (!selected || saving) return;
        try {
            const updated = await updateRole({ id: selected._id, isAdmin: !selected.isAdmin }).unwrap();
            toast.success(updated.isAdmin ? "Administrator access granted." : "Administrator access removed.");
            setSelected(null);
        } catch (error) {
            handleFormError(error);
        }
    }

    return (
        <section className="space-y-5" aria-labelledby="admin-users-title">
            <h1 id="admin-users-title" className="text-3xl font-semibold text-gray-900">Users</h1>

            <div className="flex flex-wrap gap-3">
                <label className="relative min-w-56 flex-1 sm:max-w-sm">
                    <span className="sr-only">Search by name or email</span>
                    <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-gray-500" aria-hidden="true" />
                    <input
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search name or email"
                        className="w-full rounded-lg border border-gray-300 bg-white py-2 pr-3 pl-9 text-sm"
                    />
                </label>
                <label>
                    <span className="sr-only">Filter by role</span>
                    <select value={role} onChange={(event) => setRole(event.target.value)} className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm">
                        <option value="all">All roles</option>
                        <option value="admin">Administrators</option>
                        <option value="guest">Guests</option>
                    </select>
                </label>
            </div>

            {isLoading ? (
                <p role="status" className="rounded-xl border border-gray-200 bg-white p-5 text-sm text-gray-600">Loading users…</p>
            ) : error ? (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
                    <p>{errorCode === 403 ? "Administrator access is required." : "Could not load users."}</p>
                    {errorCode === 401 ? <Link href="/login" className="mt-2 inline-block font-semibold underline">Sign in</Link> :
                        errorCode !== 403 && <button type="button" onClick={() => void refetch()} className="mt-2 font-semibold underline">Try again</button>}
                </div>
            ) : !visible.length ? (
                <p role="status" className="rounded-xl border border-gray-200 bg-white p-5 text-sm text-gray-600">
                    {data?.length ? "No users match these filters." : "No users found."}
                </p>
            ) : (
                <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                    <table className="w-full text-left text-sm">
                        <caption className="sr-only">Users and account roles</caption>
                        <thead className="bg-gray-50 text-gray-600">
                            <tr>
                                <th scope="col" className="px-3 py-3 font-medium sm:px-5">User</th>
                                <th scope="col" className="px-3 py-3 font-medium">Role</th>
                                <th scope="col" className="hidden px-3 py-3 font-medium lg:table-cell">Joined</th>
                                <th scope="col" className="px-3 py-3 text-right font-medium sm:px-5">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {visible.map((user) => {
                                const ownAccount = userInfo?._id === user._id;
                                const confirming = selected?._id === user._id;
                                return (
                                    <tr key={user._id}>
                                        <th scope="row" className="px-3 py-3 font-medium text-gray-900 sm:px-5">
                                            <span className="block">{user.firstname} {user.lastname}</span>
                                            <span className="block break-all text-xs font-normal text-gray-600">{user.email}</span>
                                        </th>
                                        <td className="px-3 py-3">
                                            <span className={user.isAdmin ? "rounded-full bg-sky-50 px-2 py-1 text-xs font-medium text-sky-800" : "rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-700"}>
                                                {user.isAdmin ? "Admin" : "Guest"}
                                            </span>
                                        </td>
                                        <td className="hidden whitespace-nowrap px-3 py-3 text-gray-600 lg:table-cell">
                                            {user.createdAt ? formatDate.format(new Date(user.createdAt)) : "—"}
                                        </td>
                                        <td className="px-3 py-3 text-right sm:px-5">
                                            {ownAccount ? <span className="text-xs text-gray-500">Your account</span> : confirming ? (
                                                <div className="space-y-2">
                                                    <p className="text-xs text-gray-600">{selected.isAdmin ? "Remove admin access?" : "Grant admin access?"}</p>
                                                    <div className="flex flex-wrap justify-end gap-x-3 gap-y-1">
                                                        <button type="button" disabled={saving} onClick={() => void confirmRole()} className="font-semibold text-sky-800 hover:underline disabled:opacity-50">
                                                            {saving ? "Saving…" : "Confirm"}
                                                        </button>
                                                        <button type="button" disabled={saving} onClick={() => setSelected(null)} className="text-gray-700 hover:underline">Cancel</button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    disabled={saving || loadingSession}
                                                    onClick={() => setSelected(user)}
                                                    aria-label={(user.isAdmin ? "Remove admin access for " : "Grant admin access to ") + user.email}
                                                    className="rounded-md px-2 py-1.5 font-medium text-sky-800 hover:bg-sky-50 disabled:opacity-50"
                                                >
                                                    {user.isAdmin ? "Remove admin" : "Make admin"}
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}
