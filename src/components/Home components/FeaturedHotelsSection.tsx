"use client";

import Link from "next/link";
import { useGetAllRoomsQuery } from "@/src/lib/features/room/roomSlice";
import RoomCard from "../Rooms component/RoomCard";

export default function FeaturedHotelsSection() {
    const { data, isLoading, isError } = useGetAllRoomsQuery();
    const rooms = data?.slice(0, 3) ?? [];

    return (
        <section aria-labelledby="featured-rooms" className="mx-auto max-w-7xl px-6 py-12 lg:px-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <h2 id="featured-rooms" className="text-2xl font-bold text-gray-800 sm:text-3xl">Featured Rooms</h2>
                <Link href="/rooms" className="font-semibold text-(--element-bg) underline underline-offset-4">
                    View all rooms
                </Link>
            </div>

            {rooms.length > 0 ? (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {rooms.map((room) => <RoomCard key={String(room._id)} room={room} />)}
                </div>
            ) : (
                <p role="status" className="text-gray-600">
                    {isLoading ? "Loading rooms…" : isError ? "Could not load rooms." : "No rooms are available."}
                </p>
            )}
        </section>
    );
}
