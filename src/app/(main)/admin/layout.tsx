import AdminSidebar from "@/src/components/Admin/AdminSidebar";
import User from "@/src/models/userModel";
import { verifyAdmin } from "@/src/utils/verifyAdmin";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";

export default async function AdminLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    const admin = await verifyAdmin();
    if (admin instanceof NextResponse) {
        if (admin.status === 403) redirect("/");

        const refreshToken = (await cookies()).get("refreshToken")?.value;
        if (!refreshToken) redirect("/login");

        const account = await User.findOne({ refreshToken }).select("isAdmin").lean<{ isAdmin: boolean }>();
        if (!account) redirect("/login");
        if (!account.isAdmin) redirect("/");
    } else if (!await User.exists({ _id: admin.id, isAdmin: true })) {
        redirect("/");
    }

    return (
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 md:grid-cols-[12rem_minmax(0,1fr)]">
            <AdminSidebar />
            <div className="min-w-0">{children}</div>
        </div>
    );
}
