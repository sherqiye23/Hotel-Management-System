import Link from "next/link";
import { ArrowRight, BedDouble, CalendarDays, MessagesSquare, Users } from "lucide-react";

const destinations = [
    { href: "/admin/tables/rooms", label: "Manage rooms", description: "Manage room listings and photos.", Icon: BedDouble },
    { href: "/admin/tables/reservations", label: "Manage reservations", description: "Review stays and deposit status.", Icon: CalendarDays },
    { href: "/admin/tables/users", label: "Manage users", description: "Find users and manage roles.", Icon: Users },
    { href: "/admin/tables/feedback", label: "Manage feedback", description: "Read, archive, and restore messages.", Icon: MessagesSquare },
];

export default function DashboardPage() {
    return (
        <section>
            <h1 className="mb-6 text-3xl font-semibold text-gray-900">Admin dashboard</h1>
            <div className="grid gap-3 lg:grid-cols-2">
                {destinations.map(({ href, label, description, Icon }) => (
                    <Link
                        key={href}
                        href={href}
                        className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-5 hover:border-sky-400 hover:bg-sky-50"
                    >
                        <Icon className="size-6 shrink-0 text-sky-700" aria-hidden="true" />
                        <span className="flex-1">
                            <span className="block font-semibold text-gray-900">{label}</span>
                            <span className="block text-sm text-gray-600">{description}</span>
                        </span>
                        <ArrowRight className="size-5 shrink-0 text-gray-500" aria-hidden="true" />
                    </Link>
                ))}
            </div>
        </section>
    );
}
