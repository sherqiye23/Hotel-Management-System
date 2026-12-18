'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { ImageIcon } from 'lucide-react';
import { cloudinaryUrl } from '@/src/lib/urls';
import type { IRoom } from '@/src/types/modelTypes';

const photoCount = 4;
const fieldClass = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none focus:ring-1 focus:ring-sky-600';

export function RoomPhoto({ path, className }: { path?: string; className: string }) {
    return (
        <div className={className + ' relative shrink-0 overflow-hidden rounded-lg bg-gray-100'}>
            {path ? (
                <Image
                    src={path.startsWith('https://res.cloudinary.com/') ? path : cloudinaryUrl + path}
                    alt=""
                    fill
                    sizes="96px"
                    className="object-cover"
                />
            ) : (
                <ImageIcon className="absolute inset-0 m-auto size-5 text-gray-400" aria-hidden="true" />
            )}
        </div>
    );
}

type Props = {
    room?: IRoom;
    saving: boolean;
    onCancel: () => void;
    onSave: (payload: FormData) => void;
};

export default function AdminRoomForm({ room, saving, onCancel, onSave }: Props) {
    const [selectedPhotos, setSelectedPhotos] = useState<File[]>([]);
    const [replacements, setReplacements] = useState<Partial<Record<number, File>>>({});
    const [error, setError] = useState('');
    const panel = useRef<HTMLElement>(null);
    const existingPhotos = room?.images.slice(0, photoCount) ?? [];
    const availableSlots = photoCount - existingPhotos.length;
    const title = room ? 'Edit room' : 'Add room';

    useEffect(() => {
        panel.current?.focus();
    }, []);

    function selectPhotos(input: HTMLInputElement, limit: number) {
        const photos = Array.from(input.files ?? []);
        if (photos.length > limit || photos.some((photo) => !photo.type.startsWith('image/'))) {
            input.value = '';
            setSelectedPhotos([]);
            setError('Select up to ' + limit + ' image files.');
            return;
        }
        setSelectedPhotos(photos);
        setError('');
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError('');

        const payload = new FormData(event.currentTarget);
        const name = String(payload.get('name')).trim();
        const description = String(payload.get('description')).trim();
        if (name.length < 3 || !description) {
            setError('Enter a room name with at least 3 characters and a description.');
            return;
        }
        if (!room && selectedPhotos.length !== photoCount) {
            setError('Select exactly 4 photos to create a room.');
            return;
        }
        payload.set('name', name);
        payload.set('description', description);

        const photos = existingPhotos.map((photo, index) => replacements[index] ?? photo);
        photos.push(...selectedPhotos);
        for (let index = 0; index < photoCount; index++) {
            payload.append('images', photos[index] ?? '');
        }
        onSave(payload);
    }

    return (
        <section ref={panel} tabIndex={-1} aria-labelledby="admin-room-form-title" className="scroll-mt-24 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:p-6">
            <h2 id="admin-room-form-title" className="mb-5 text-xl font-semibold text-gray-900">{title}</h2>
            <form onSubmit={submit}>
                <fieldset disabled={saving} className="space-y-5">
                    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
                        <label className="grid gap-1.5 text-sm font-medium text-gray-800">
                            Room name
                            <input name="name" className={fieldClass} defaultValue={room?.name} required minLength={3} maxLength={30} />
                        </label>
                        <label className="grid gap-1.5 text-sm font-medium text-gray-800">
                            Nightly price (USD)
                            <input name="pricePerNight" type="number" className={fieldClass} defaultValue={room?.pricePerNight} required min={0} step="0.01" />
                        </label>
                    </div>
                    <label className="grid gap-1.5 text-sm font-medium text-gray-800">
                        Description
                        <textarea name="description" defaultValue={room?.description} className={fieldClass} required maxLength={600} rows={4} />
                    </label>

                    {existingPhotos.length > 0 && (
                        <div className="grid gap-3 sm:grid-cols-2">
                            {existingPhotos.map((photo, index) => (
                                <label key={index} className="flex min-w-0 items-center gap-3 rounded-lg border border-gray-200 bg-white p-3">
                                    <RoomPhoto path={photo} className="size-16" />
                                    <span className="min-w-0 space-y-1">
                                        <span className="block text-sm font-medium text-gray-800">Replace photo {index + 1}</span>
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="block w-full text-xs text-gray-600"
                                            onChange={(event) => {
                                                const file = event.currentTarget.files?.[0];
                                                if (file && !file.type.startsWith('image/')) {
                                                    event.currentTarget.value = '';
                                                    setReplacements((previous) => ({ ...previous, [index]: undefined }));
                                                    setError('Select an image file to replace the photo.');
                                                    return;
                                                }
                                                setReplacements((previous) => ({ ...previous, [index]: file }));
                                                setError('');
                                            }}
                                        />
                                    </span>
                                </label>
                            ))}
                        </div>
                    )}

                    {availableSlots > 0 && (
                        <label className="grid gap-1.5 text-sm font-medium text-gray-800">
                            {room ? 'Add photos' : 'Room photos'}
                            <input
                                type="file"
                                accept="image/*"
                                multiple
                                required={!room}
                                className={fieldClass}
                                aria-describedby="admin-room-photo-hint"
                                onChange={(event) => selectPhotos(event.currentTarget, availableSlots)}
                            />
                            <span id="admin-room-photo-hint" className="text-xs font-normal text-gray-600">
                                {room ? 'Available photo slots: ' + availableSlots : 'Select exactly 4 images.'}
                            </span>
                        </label>
                    )}
                    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                    <div className="flex flex-wrap gap-3">
                        <button type="submit" className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:opacity-50">
                            {saving ? 'Saving…' : room ? 'Save changes' : 'Create room'}
                        </button>
                        <button type="button" onClick={onCancel} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium hover:bg-gray-100">
                            Cancel
                        </button>
                    </div>
                </fieldset>
            </form>
        </section>
    );
}
