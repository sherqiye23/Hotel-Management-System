import Link from "next/link";
import { ArrowRight, BedDouble } from "lucide-react";

export default function DashboardPage() {
    return (
        <section>
            <h1 className="mb-6 text-3xl font-semibold text-gray-900">Admin dashboard</h1>
            <Link
                href="/admin/tables/rooms"
                className="flex max-w-lg items-center gap-4 rounded-xl border border-gray-200 bg-white p-5 hover:border-sky-400 hover:bg-sky-50"
            >
                <BedDouble className="size-6 shrink-0 text-sky-700" aria-hidden="true" />
                <span className="flex-1">
                    <span className="block font-semibold text-gray-900">Manage rooms</span>
                    <span className="block text-sm text-gray-600">Add rooms, update listings, and manage photos.</span>
                </span>
                <ArrowRight className="size-5 shrink-0 text-gray-500" aria-hidden="true" />
            </Link>
        </section>
    );
}
