'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BedDouble, CalendarDays, LayoutDashboard, MessagesSquare, Users } from 'lucide-react';

const links = [
    { href: '/admin/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
    { href: '/admin/tables/rooms', label: 'Rooms', Icon: BedDouble },
    { href: '/admin/tables/reservations', label: 'Reservations', Icon: CalendarDays },
    { href: '/admin/tables/users', label: 'Users', Icon: Users },
    { href: '/admin/tables/feedback', label: 'Feedback', Icon: MessagesSquare },
];

export default function AdminSidebar() {
    const pathname = usePathname();

    return (
        <nav aria-label="Admin navigation" className="self-start rounded-xl border border-gray-200 bg-white p-3 md:sticky md:top-24">
            <ul className="flex flex-wrap gap-2 md:flex-col">
                {links.map(({ href, label, Icon }) => (
                    <li key={href}>
                        <Link
                            href={href}
                            aria-current={pathname === href ? 'page' : undefined}
                            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 aria-[current=page]:bg-sky-50 aria-[current=page]:text-sky-800"
                        >
                            <Icon className="size-4 shrink-0" aria-hidden="true" />
                            {label}
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
