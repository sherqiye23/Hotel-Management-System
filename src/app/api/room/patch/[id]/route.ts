import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import Room from "@/src/models/roomModel";
import { handleError } from "@/src/utils/errorHandler";
import { patchRoomSchema, roomIdSchema } from "@/src/app/schemas/roomSchemas";
import { verifyAdmin } from "@/src/utils/verifyAdmin";
import { uploadImageToCloudinary } from "@/src/utils/uploadImageToCloudinary";
import { deleteImageFromCloudinary } from "@/src/utils/deleteImageFromCloudinary";
import { Context } from "@/src/types/contextTypes";
import { ValidationError } from "yup";

export async function PATCH(request: NextRequest, context: Context) {
    const uploadedImageUrls: string[] = [];
    let persisted = false;
    try {
        const adminCheck = await verifyAdmin();
        if (adminCheck instanceof NextResponse) return adminCheck;

        const reqBodyRoomId = await context.params;
        const validatedDataRoomId = await roomIdSchema.validate(reqBodyRoomId, { abortEarly: false });
        const { id: roomId } = validatedDataRoomId;

        // room check
        if (!mongoose.Types.ObjectId.isValid(roomId)) {
            return NextResponse.json(
                { message: "Invalid room ID", success: false },
                { status: 400 }
            );
        }

        const room = await Room.findById(roomId);
        if (!room) {
            return NextResponse.json(
                { message: "Room not found", success: false },
                { status: 404 }
            );
        }

        const formData = await request.formData();
        const data = {
            name: formData.get("name")?.toString() ?? room.name,
            description: formData.get("description")?.toString() ?? room.description,
            images: formData.getAll("images") as (File | string)[],
            pricePerNight: formData.get("pricePerNight") ? Number(formData.get("pricePerNight")) : room.pricePerNight,
        };
        const validatedData = await patchRoomSchema.validate(data, { abortEarly: false });
        const { name, description, images, pricePerNight } = validatedData;

        const oldImages: string[] = [...room.images];
        const finalImages = [...oldImages];
        const replacements = images
            .map((image, index) => ({ image, index }))
            .filter((entry): entry is { image: File; index: number } => entry.image instanceof File);

        let availableSlots = oldImages.length;
        for (const { index } of replacements) {
            if (index > availableSlots) {
                return NextResponse.json({ message: "Add photos in order without leaving empty slots." }, { status: 400 });
            }
            availableSlots = Math.max(availableSlots, index + 1);
        }

        for (const { image, index } of replacements) {
            const url = await uploadImageToCloudinary(image);
            uploadedImageUrls.push(url);
            finalImages[index] = url;
        }

        const updatesPhotos = replacements.length > 0;
        const updatedRoom = await Room.findOneAndUpdate(
            { _id: roomId, ...(updatesPhotos ? { images: oldImages } : {}) },
            { $set: { name, description, pricePerNight, ...(updatesPhotos ? { images: finalImages } : {}) } },
            { new: true, runValidators: true }
        );
        if (!updatedRoom) {
            await Promise.all(uploadedImageUrls.map(deleteImageFromCloudinary));
            return NextResponse.json({ message: "This room changed while you were editing. Refresh and try again." }, { status: 409 });
        }
        persisted = true;

        const replacedImages = [...new Set(oldImages.filter((image) => !finalImages.includes(image)))];
        await Promise.all(replacedImages.map(deleteImageFromCloudinary));

        return NextResponse.json(
            {
                message: "Room updated successfully",
                success: true,
                updatedRoom
            },
            { status: 200 }
        );
    } catch (error) {
        if (!persisted) {
            await Promise.all(uploadedImageUrls.map(deleteImageFromCloudinary));
        }
        if (error instanceof ValidationError) {
            return NextResponse.json({ message: error.errors.join(", ") }, { status: 400 });
        }
        return handleError(error);
    }
}
