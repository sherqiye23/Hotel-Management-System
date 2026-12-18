"use client";
import { useState } from "react";
import { useGetAllRoomsQuery } from "@/src/lib/features/room/roomSlice";
import RoomCard from "./RoomCard";
import Loader from "../Loader";

export default function Rooms() {
  const { data, isLoading, isError, refetch } = useGetAllRoomsQuery();
  const [sortBy, setSortBy] = useState("");
  const [filter, setFilter] = useState("");

  const visibleRooms = (data ?? []).filter((room) => {
    if (filter === "budget") return room.pricePerNight < 100;
    if (filter === "top-rated") return room.averageRating > 4.5;
    return true;
  });

  if (sortBy === "price-ascending") {
    visibleRooms.sort((a, b) => a.pricePerNight - b.pricePerNight);
  } else if (sortBy === "price-descending") {
    visibleRooms.sort((a, b) => b.pricePerNight - a.pricePerNight);
  } else if (sortBy === "rating") {
    visibleRooms.sort((a, b) => b.averageRating - a.averageRating);
  }

  return (
    isLoading ? <Loader /> : (
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10">
        <div className="bg-linear-to-r from-blue-50 to-blue-100 rounded-3xl p-5 sm:p-10 mb-10 text-center shadow-sm">
          <h1 className="text-2xl sm:text-4xl font-bold text-gray-800 mb-3">
            Discover Our Rooms
          </h1>
          <p className="max-w-2xl mx-auto text-gray-600">
            Choose from a variety of comfortable rooms designed to make your stay
            relaxing and memorable. Whether you’re visiting for business or
            leisure, we have the perfect space for you.
          </p>
        </div>

        <div className="flex flex-wrap justify-between items-center mb-8">
          <h2 className="text-xl font-semibold text-gray-800">All Rooms</h2>
          <div className="flex flex-wrap gap-3">
            <select aria-label="Sort rooms" value={sortBy} onChange={(event) => setSortBy(event.target.value)} className="border rounded-lg px-3 py-2 text-sm">
              <option value="">Sort by</option>
              <option value="price-ascending">Price: Low to High</option>
              <option value="price-descending">Price: High to Low</option>
              <option value="rating">Rating: High to Low</option>
            </select>
            <select aria-label="Filter rooms" value={filter} onChange={(event) => setFilter(event.target.value)} className="border rounded-lg px-3 py-2 text-sm">
              <option value="">All rooms</option>
              <option value="budget">Price under $100</option>
              <option value="top-rated">Rating above 4.5</option>
            </select>
          </div>
        </div>

        {isError && !data ? (
          <div className="rounded-xl border border-gray-200 p-6 text-center" role="alert">
            <p>Could not load rooms.</p>
            <button type="button" onClick={() => refetch()} className="mt-2 font-medium text-sky-700 underline">Try again</button>
          </div>
        ) : visibleRooms.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleRooms.map((room) => <RoomCard key={String(room._id)} room={room} />)}
          </div>
        ) : (
          <p role="status" className="rounded-xl border border-gray-200 p-6 text-center text-gray-600">
            {data?.length ? "No rooms match this filter." : "No rooms are available."}
          </p>
        )}
      </div>
    )
  );
}
