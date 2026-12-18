"use client";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Star, Users } from "lucide-react";
import { useGetBySlugRoomQuery, useRateRoomMutation } from "@/src/lib/features/room/roomSlice";
import Loader from "../../Loader";
import { cloudinaryUrl } from "@/src/lib/urls";
import { ReservationCalendar } from "./ReservationCalendar";
import toast from "react-hot-toast";
import { usePostReservationMutation, type RoomHold } from "@/src/lib/features/reservation/reservationSlice";
import { handleFormError } from "@/src/utils/handleFormError";
import { FetchBaseQueryError } from "@reduxjs/toolkit/query";
import { useMyContext } from "@/src/context/UserInfoContext";

type Props = {
  onHold: (hold: RoomHold) => void;
  onResume?: () => void;
};

export default function RoomDetail({ onHold, onResume }: Props) {
  const [open, setOpen] = useState<boolean>(false);
  const { userInfo, setUserInfo } = useMyContext();
  const { roomname } = useParams();
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const {
    data: room,
    isLoading,
    isError,
    refetch,
  } = useGetBySlugRoomQuery(`${roomname}`, { pollingInterval: open ? 15_000 : 0, refetchOnMountOrArgChange: true });

  const [postReservation, { isLoading: isHolding }] = usePostReservationMutation();
  const [rateRoom] = useRateRoomMutation()

  const [hoveredStar, setHoveredStar] = useState<number | null>(null);
  const currentRating = userInfo?.ratings.find(
    (rating) => rating.roomId?._id && String(rating.roomId._id) === room?.id
  );

  const onClickFunctionRating = async (value: number) => {
    if (!room || !userInfo) return;

    try {
      const response = await rateRoom({ id: room.id, ratingBody: { value } }).unwrap();
      const savedRating = "message" in response ? response.message : response.newRating;
      const rating = {
        ...savedRating,
        roomId: { _id: String(room.id), name: room.name, slug: room.slug, images: room.images },
      };

      setUserInfo((prev) => {
        if (!prev || prev._id !== userInfo._id) return prev;

        const ratings = prev.ratings.some((item) => item._id === rating._id)
          ? prev.ratings.map((item) => item._id === rating._id ? rating : item)
          : [rating, ...prev.ratings];
        return { ...prev, ratings };
      });
    } catch (error: unknown) {
      const status = (error as FetchBaseQueryError | undefined)?.status;
      if (status === 401 || status === 403) {
        router.push("/login");
        return;
      }
      handleFormError(error);
    }
  };

  // error page
  useEffect(() => {
    if (!isLoading && isError) {
      router.push("/404");
    }
  }, [isLoading, isError, router]);

  if (isLoading || !room) return <Loader />;

  // slider
  const nextSlide = () => {
    setCurrentIndex((prev) => (prev === room.images.length - 1 ? 0 : prev + 1));
  };
  const prevSlide = () => {
    setCurrentIndex((prev) => (prev === 0 ? room.images.length - 1 : prev - 1));
  };

  // stars
  const stars = Array.from({ length: 5 }, (_, i) => i + 1);

  const handleReservationConfirm = async (startReservedTime: string, endReservedTime: string) => {
    try {
      const hold = await postReservation({ roomId: room.id, startReservedTime, endReservedTime }).unwrap();
      toast.success("Dates held for 15 minutes.");
      onHold(hold);
    } catch (error) {
      const status = (error as FetchBaseQueryError | undefined)?.status;
      if (status === 401) {
        router.push("/login");
        return;
      }
      if (status === 409) void refetch();
      handleFormError(error);
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-5 gap-6 mt-4 lg:mt-10">
      <div className="lg:col-span-3 relative">
        <div className="relative w-full aspect-video rounded-2xl overflow-hidden shadow-lg">
          <Image
            src={cloudinaryUrl + room.images[currentIndex]}
            alt={room.name}
            fill
            className="object-cover"
          />
        </div>

        <button
          onClick={prevSlide}
          className="absolute top-2/5 sm:top-1/2 left-4 -translate-y-1/2 bg-black/40 text-white p-2 rounded-full hover:bg-black/60 transition cursor-pointer"
        >
          <ChevronLeft />
        </button>

        <button
          onClick={nextSlide}
          className="absolute top-2/5 sm:top-1/2 right-4 -translate-y-1/2 bg-black/40 text-white p-2 rounded-full hover:bg-black/60 transition cursor-pointer"
        >
          <ChevronRight />
        </button>

        <div className="flex gap-3 mt-4">
          {room.images.map((img, i) => (
            <div
              key={i}
              onClick={() => setCurrentIndex(i)}
              className={`relative w-24 h-16 rounded-lg overflow-hidden border cursor-pointer transition 
              ${currentIndex === i
                  ? "border-(--element-bg) scale-105"
                  : "border-gray-300"
                }`}
            >
              <Image
                src={cloudinaryUrl + img}
                alt={`thumb-${i}`}
                fill
                className="object-cover"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-2 bg-white rounded-2xl shadow-md p-6 h-fit border-gray-400">
        <h1 className="text-xl sm:text-2xl font-semibold mb-2">{room.name}</h1>

        <div className="flex items-center mb-4">
          {stars.map((star) => (
            <Star
              key={star}
              size={20}
              className={
                (hoveredStar !== null
                  ? star <= hoveredStar
                  : star <= (currentRating?.value ?? 0))
                  ? "text-yellow-400 fill-yellow-400 cursor-pointer"
                  : "text-gray-300 cursor-pointer"
              }
              onMouseOver={() => setHoveredStar(star)}
              onMouseLeave={() => setHoveredStar(null)}
              onClick={() => onClickFunctionRating(star)}
            />
          ))}
          <span className="ml-2 text-gray-600 font-medium flex justify-center items-center gap-2">
            <span>{room.averageRating.toFixed(1)}</span>
            <span className="flex gap-1 justify-center items-center">
              <Users className="w-[18px] h-[18px]" />
              <span>({room.ratingCount})</span>
            </span>
          </span>
        </div>

        <p className="text-gray-700 leading-relaxed mb-4 text-sm">
          {room.description}
        </p>

        <p className="text-lg sm:text-xl font-semibold text-(--element-bg)">
          ${room.pricePerNight}
        </p>

        <button
          className="cursor-pointer mt-6 w-full bg-(--element-bg) hover:bg-(--element-bg-hover) text-white py-2 rounded-lg transition"
          onClick={onResume ?? (() => { setOpen(true); void refetch(); })}
        >
          {onResume ? "Resume deposit payment" : "Reserve Now"}
        </button>

        {open && (
          <div className="fixed inset-0 z-110 flex items-center justify-center bg-black/50">
            <div role="dialog" aria-modal="true" aria-labelledby="reservation-calendar-title" className="relative max-h-[92vh] w-11/12 max-w-md overflow-auto rounded-lg bg-white p-5 shadow-lg">
              <button
                type="button"
                aria-label="Close calendar"
                disabled={isHolding}
                onClick={() => setOpen(false)}
                className="mb-1 ml-auto block px-2 text-xl font-bold text-gray-600 hover:text-gray-900"
              >
                ×
              </button>
              <ReservationCalendar
                onReservationConfirm={handleReservationConfirm}
                earliestCheckIn={room.earliestCheckIn}
                unavailable={room.reservations}
                isSubmitting={isHolding}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
