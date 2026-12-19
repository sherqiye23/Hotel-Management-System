'use client';

import { useState } from 'react';
import { BedDouble, EyeOff, PencilLine, Plus, RotateCcw } from 'lucide-react';
import { toast } from 'react-hot-toast';
import {
    useGetAllRoomsQuery,
    useGetAllSoftDeletedRoomsQuery,
    usePatchRoomMutation,
    usePostRoomMutation,
    useRestoreRoomMutation,
    useSoftDeleteRoomMutation,
} from '@/src/lib/features/room/roomSlice';
import type { IRoom } from '@/src/types/modelTypes';
import { handleFormError } from '@/src/utils/handleFormError';
import AdminRoomForm, { RoomPhoto } from './AdminRoomForm';

const priceFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export default function AdminRooms() {
    const [showHidden, setShowHidden] = useState(false);
    const visible = useGetAllRoomsQuery(undefined, { skip: showHidden, refetchOnMountOrArgChange: true });
    const hidden = useGetAllSoftDeletedRoomsQuery(undefined, { skip: !showHidden, refetchOnMountOrArgChange: true });
    const { data, isLoading, isError, refetch } = showHidden ? hidden : visible;
    const [createRoom, { isLoading: isCreating }] = usePostRoomMutation();
    const [editRoom, { isLoading: isEditing }] = usePatchRoomMutation();
    const [hideRoom, { isLoading: isHiding }] = useSoftDeleteRoomMutation();
    const [restoreRoom, { isLoading: isRestoring }] = useRestoreRoomMutation();
    const [editor, setEditor] = useState<{ room?: IRoom } | null>(null);
    const [roomToHide, setRoomToHide] = useState<IRoom | null>(null);
    const isSaving = isCreating || isEditing;
    const actionPending = isSaving || isHiding || isRestoring;

    async function saveRoom(payload: FormData) {
        if (!editor) return;
        try {
            if (editor.room) {
                await editRoom({ id: String(editor.room._id), patchBody: payload }).unwrap();
                toast.success('Room updated.');
            } else {
                await createRoom(payload).unwrap();
                toast.success('Room added to the catalog.');
            }
            setEditor(null);
        } catch (error) {
            handleFormError(error);
        }
    }

    async function confirmHide() {
        if (!roomToHide) return;
        try {
            await hideRoom(String(roomToHide._id)).unwrap();
            toast.success('Room hidden from the catalog.');
            setRoomToHide(null);
        } catch (error) {
            handleFormError(error);
        }
    }

    async function restore(id: string) {
        try {
            const result = await restoreRoom(id).unwrap();
            toast.success(result.message);
        } catch (error) {
            handleFormError(error);
        }
    }

    return (
        <section aria-labelledby="admin-rooms-title" className="space-y-5">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <h1 id="admin-rooms-title" className="text-3xl font-semibold text-gray-900">Rooms</h1>
                {!showHidden && <button
                    type="button"
                    disabled={actionPending}
                    onClick={() => { setRoomToHide(null); setEditor({}); }}
                    className="flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
                >
                    <Plus className="size-4" aria-hidden="true" />
                    Add room
                </button>}
            </header>

            <div role="group" aria-label="Room lists" className="inline-flex rounded-lg border border-gray-200 bg-white p-1">
                {[false, true].map((hidden) => (
                    <button key={String(hidden)} type="button" aria-pressed={showHidden === hidden} disabled={actionPending}
                        onClick={() => { setShowHidden(hidden); setEditor(null); setRoomToHide(null); }}
                        className="rounded-md px-4 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 aria-pressed:bg-sky-50 aria-pressed:text-sky-800">
                        {hidden ? "Hidden rooms" : "Catalog"}
                    </button>
                ))}
            </div>

            {editor && (
                <AdminRoomForm
                    key={editor.room ? String(editor.room._id) : 'new'}
                    room={editor.room}
                    saving={isSaving}
                    onCancel={() => setEditor(null)}
                    onSave={saveRoom}
                />
            )}

            {isLoading ? (
                <p role="status" className="rounded-xl border border-gray-200 p-6 text-gray-600">Loading rooms…</p>
            ) : isError ? (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">
                    <p>Could not load rooms.</p>
                    <button type="button" onClick={() => refetch()} className="mt-2 font-medium underline">Try again</button>
                </div>
            ) : data?.length ? (
                <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
                    <table className="w-full text-left text-sm">
                        <caption className="sr-only">{showHidden ? "Hidden rooms" : "Rooms listed in the public catalog"}</caption>
                        <thead className="bg-gray-50 text-gray-600">
                            <tr>
                                <th scope="col" className="px-3 py-3 font-medium sm:px-5">Room</th>
                                <th scope="col" className="whitespace-nowrap px-3 py-3 font-medium">Price / night</th>
                                <th scope="col" className="hidden px-3 py-3 font-medium lg:table-cell">Rating</th>
                                <th scope="col" className="px-3 py-3 text-right font-medium sm:px-5">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {data.map((room) => {
                                const id = String(room._id);
                                const confirmingHide = roomToHide && String(roomToHide._id) === id;
                                return (
                                    <tr key={id}>
                                        <th scope="row" className="px-3 py-3 font-semibold text-gray-900 sm:px-5">
                                            <div className="flex items-center gap-3">
                                                <RoomPhoto path={room.images[0]} className="hidden size-12 sm:block" />
                                                <span>{room.name}</span>
                                            </div>
                                        </th>
                                        <td className="whitespace-nowrap px-3 py-3 text-gray-700">{priceFormatter.format(room.pricePerNight)}</td>
                                        <td className="hidden whitespace-nowrap px-3 py-3 text-gray-700 lg:table-cell">
                                            {room.ratingCount ? room.averageRating.toFixed(1) + ' / 5' : '—'}
                                        </td>
                                        <td className="px-3 py-3 text-right sm:px-5">
                                            {showHidden ? (
                                                <button type="button" onClick={() => void restore(id)} disabled={actionPending}
                                                    aria-label={"Restore " + room.name}
                                                    className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 font-medium text-sky-800 hover:bg-sky-50 disabled:opacity-50">
                                                    <RotateCcw className="size-4" aria-hidden="true" />
                                                    Restore
                                                </button>
                                            ) : confirmingHide ? (
                                                <div className="space-y-2">
                                                    <p className="text-xs text-gray-600">Hide from catalog? Existing bookings stay in place.</p>
                                                    <div className="flex flex-wrap justify-end gap-2">
                                                        <button type="button" onClick={confirmHide} disabled={isHiding} className="font-semibold text-red-700 hover:underline disabled:opacity-50">
                                                            {isHiding ? 'Hiding…' : 'Hide room'}
                                                        </button>
                                                        <button type="button" onClick={() => setRoomToHide(null)} disabled={isHiding} className="text-gray-700 hover:underline">
                                                            Cancel
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="flex flex-wrap justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={actionPending}
                                                        aria-label={'Edit ' + room.name}
                                                        onClick={() => { setRoomToHide(null); setEditor({ room }); }}
                                                        className="flex items-center gap-1.5 rounded-md px-2 py-1.5 font-medium text-sky-800 hover:bg-sky-50 disabled:opacity-50"
                                                    >
                                                        <PencilLine className="size-4" aria-hidden="true" />
                                                        <span className="hidden sm:inline">Edit</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={actionPending}
                                                        aria-label={'Hide ' + room.name}
                                                        onClick={() => { setEditor(null); setRoomToHide(room); }}
                                                        className="flex items-center gap-1.5 rounded-md px-2 py-1.5 font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                                                    >
                                                        <EyeOff className="size-4" aria-hidden="true" />
                                                        <span className="hidden sm:inline">Hide</span>
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
                    <BedDouble className="mx-auto mb-3 size-8 text-gray-400" aria-hidden="true" />
                    <p className="font-medium text-gray-900">{showHidden ? "There are no hidden rooms." : "There are no rooms in the catalog."}</p>
                    {!showHidden && <p className="mt-1 text-sm text-gray-600">Add a room to make it visible to guests.</p>}
                </div>
            )}
        </section>
    );
}
