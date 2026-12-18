'use client';

import { useState } from "react";
import Link from "next/link";
import { Archive, Mail, MailOpen, RotateCcw } from "lucide-react";
import { toast } from "react-hot-toast";
import {
    useGetAllFeedbacksQuery,
    useGetAllSoftDeletedFeedbacksQuery,
    useRestoreByIdFeedbackMutation,
    useSoftDeleteFeedbackMutation,
    useUpdateReadFeedbackMutation,
} from "@/src/lib/features/feedback/feedbackSlice";
import { handleFormError } from "@/src/utils/handleFormError";

const formatDate = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Baku" });
const actionClass = "inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 font-medium text-sky-800 hover:bg-sky-50 disabled:opacity-50";

export default function AdminFeedback() {
    const [view, setView] = useState<"inbox" | "archive">("inbox");
    const [readFilter, setReadFilter] = useState("all");
    const archived = view === "archive";
    const inbox = useGetAllFeedbacksQuery(undefined, { skip: archived, refetchOnMountOrArgChange: true });
    const archive = useGetAllSoftDeletedFeedbacksQuery(undefined, { skip: !archived, refetchOnMountOrArgChange: true });
    const { data, error, isLoading, refetch } = archived ? archive : inbox;
    const [updateRead, readState] = useUpdateReadFeedbackMutation();
    const [archiveFeedback, archiveState] = useSoftDeleteFeedbackMutation();
    const [restoreFeedback, restoreState] = useRestoreByIdFeedbackMutation();
    const saving = readState.isLoading || archiveState.isLoading || restoreState.isLoading;
    const visible = (data ?? []).filter((item) => readFilter === "all" || Boolean(item.isRead) === (readFilter === "read"));
    const errorCode = error && "status" in error ? error.status : undefined;

    async function setReadStatus(id: string, isRead: boolean) {
        try {
            const response = await updateRead({ id, isRead }).unwrap();
            toast.success(response.message);
        } catch (error) {
            handleFormError(error);
        }
    }

    async function changeArchiveStatus(id: string) {
        try {
            const response = archived ? await restoreFeedback(id).unwrap() : await archiveFeedback(id).unwrap();
            toast.success(response.message);
        } catch (error) {
            handleFormError(error);
        }
    }

    return (
        <section className="space-y-5" aria-labelledby="admin-feedback-title">
            <h1 id="admin-feedback-title" className="text-3xl font-semibold text-gray-900">Feedback</h1>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div role="group" aria-label="Feedback folders" className="inline-flex rounded-lg border border-gray-200 bg-white p-1">
                    {(["inbox", "archive"] as const).map((folder) => (
                        <button
                            type="button"
                            key={folder}
                            aria-pressed={view === folder}
                            onClick={() => { setView(folder); setReadFilter("all"); }}
                            className="rounded-md px-4 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 aria-pressed:bg-sky-50 aria-pressed:text-sky-800"
                        >
                            {folder === "inbox" ? "Inbox" : "Archive"}
                        </button>
                    ))}
                </div>
                <label>
                    <span className="sr-only">Filter by read status</span>
                    <select
                        value={readFilter}
                        onChange={(event) => setReadFilter(event.target.value)}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                    >
                        <option value="all">All messages</option>
                        <option value="unread">Unread</option>
                        <option value="read">Read</option>
                    </select>
                </label>
            </div>

            {isLoading ? (
                <p role="status" className="rounded-xl border border-gray-200 bg-white p-5 text-sm text-gray-600">Loading feedback…</p>
            ) : error ? (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
                    <p>{errorCode === 403 ? "Administrator access is required." : "Could not load feedback."}</p>
                    {errorCode === 401 ? <Link href="/login" className="mt-2 inline-block font-semibold underline">Sign in</Link> :
                        errorCode !== 403 && <button type="button" onClick={() => void refetch()} className="mt-2 font-semibold underline">Try again</button>}
                </div>
            ) : !visible.length ? (
                <p role="status" className="rounded-xl border border-gray-200 bg-white p-5 text-sm text-gray-600">
                    {data?.length ? "No messages match this filter." : archived ? "The archive is empty." : "No feedback yet."}
                </p>
            ) : (
                <ul className="space-y-3">
                    {visible.map((item) => (
                        <li key={item._id} className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
                            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                <h2 className="break-all text-sm font-semibold text-gray-900">{item.fromMail}</h2>
                                <span className={item.isRead ? "rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700" : "rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800"}>
                                    {item.isRead ? "Read" : "Unread"}
                                </span>
                                {item.createdAt && (
                                    <time dateTime={item.createdAt} className="text-xs text-gray-600">{formatDate.format(new Date(item.createdAt))}</time>
                                )}
                            </div>
                            <p className="whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-gray-800">{item.description}</p>
                            <div className="flex flex-wrap gap-2 text-sm">
                                {!archived && (
                                    <button type="button" disabled={saving} onClick={() => void setReadStatus(item._id, !item.isRead)} className={actionClass}>
                                        {item.isRead ? <Mail className="size-4" aria-hidden="true" /> : <MailOpen className="size-4" aria-hidden="true" />}
                                        {item.isRead ? "Mark unread" : "Mark read"}
                                    </button>
                                )}
                                <button type="button" disabled={saving} onClick={() => void changeArchiveStatus(item._id)} className={actionClass}>
                                    {archived ? <RotateCcw className="size-4" aria-hidden="true" /> : <Archive className="size-4" aria-hidden="true" />}
                                    {archived ? "Restore" : "Archive"}
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
