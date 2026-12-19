import type { FetchBaseQueryError } from "@reduxjs/toolkit/query";
import { toast } from "react-hot-toast";

export function handleFormError(error: unknown) {
    const data = (error as FetchBaseQueryError | undefined)?.data;
    if (typeof data === "object" && data !== null) {
        const message = "message" in data && typeof data.message === "string" ? data.message : "";
        const detail = "error" in data && typeof data.error === "string" ? data.error : "";
        toast.error(message || detail || "Something went wrong");
    } else if (error instanceof Error) {
        toast.error(error.message);
    } else {
        toast.error("Something went wrong");
    }
}
