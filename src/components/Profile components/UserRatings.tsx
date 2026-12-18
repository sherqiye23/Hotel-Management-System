import Image from 'next/image';
import Link from 'next/link';
import { FaStar } from 'react-icons/fa';
import { cloudinaryUrl } from '@/src/lib/urls';

interface UserRating {
    _id: string;
    value: number;
    createdAt?: string | Date;
    roomId: {
        name?: string;
        slug?: string;
        images?: string[];
        isSoftDeleted?: boolean;
    } | { _id: string } | null;
}

export default function UserRatings({ ratings }: { ratings: UserRating[] }) {
    if (ratings.length === 0) {
        return (
            <p className="p-6 text-center text-gray-500 bg-white rounded-lg shadow-inner">
                You haven&apos;t rated any rooms yet.
            </p>
        );
    }

    return (
        <ul className="grid gap-6 md:grid-cols-2">
            {ratings.map(({ _id, roomId, value, createdAt }) => {
                const room = roomId && 'name' in roomId ? roomId : null;
                const imageId = room?.images?.[0];
                const title = room?.name ?? 'Room unavailable';

                return (
                    <li key={_id} className="flex items-start gap-4 p-5 bg-white border border-gray-200 rounded-xl shadow-md">
                        {imageId && (
                            <Image
                                src={/^https?:\/\//i.test(imageId) ? imageId : cloudinaryUrl + imageId}
                                alt=""
                                width={64}
                                height={64}
                                className="size-16 rounded-lg object-cover"
                            />
                        )}
                        <div>
                            <h3 className="mb-1 text-lg font-semibold text-gray-900">
                                {room?.slug && !room.isSoftDeleted ? (
                                    <Link href={`/rooms/${room.slug}`} className="hover:text-blue-600 hover:underline">
                                        {title}
                                    </Link>
                                ) : title}
                            </h3>
                            <div className="mb-2 flex items-center gap-2">
                                <span className="flex" aria-hidden="true">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <FaStar key={star} className={star <= value ? 'text-yellow-500' : 'text-gray-300'} />
                                    ))}
                                </span>
                                <span className="text-sm text-gray-600">{value} / 5</span>
                            </div>
                            {createdAt && (
                                <p className="text-sm text-gray-500">Rated on {new Date(createdAt).toLocaleDateString()}</p>
                            )}
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}
