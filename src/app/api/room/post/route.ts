import { postRoomSchema } from "@/src/app/schemas/roomSchemas";
import Room from "@/src/models/roomModel";
import { handleError } from "@/src/utils/errorHandler";
import { deleteImageFromCloudinary } from "@/src/utils/deleteImageFromCloudinary";
import { uploadImageToCloudinary } from "@/src/utils/uploadImageToCloudinary";
import { verifyAdmin } from "@/src/utils/verifyAdmin";
import { NextRequest, NextResponse } from "next/server";
import { ValidationError } from "yup";

export async function POST(request: NextRequest) {
    const uploadedImageUrls: string[] = [];
    let persisted = false;
    try {
        const adminCheck = await verifyAdmin();
        if (adminCheck instanceof NextResponse) return adminCheck;

        const formData = await request.formData();
        const data = {
            name: formData.get("name")?.toString(),
            description: formData.get("description")?.toString(),
            images: (formData.getAll("images") as (File | string)[]).filter(item => item instanceof File) as File[],
            pricePerNight: formData.get("pricePerNight") ? Number(formData.get("pricePerNight")) : undefined,
        };

        const validatedData = await postRoomSchema.validate(data, { abortEarly: false });
        const { name, description, images, pricePerNight } = validatedData;

        const room = await Room.findOne({ name }).lean();
        if (room) {
            return NextResponse.json(
                { message: 'Room already exists', success: false },
                { status: 400 },
            )
        }
        const slug = name.toLowerCase().replace(/\s+/g, "-")

        for (const image of images) {
            uploadedImageUrls.push(await uploadImageToCloudinary(image));
        }

        const newRoom = new Room({
            name,
            slug,
            description,
            images: uploadedImageUrls,
            pricePerNight
        });

        const savedRoom = await newRoom.save();
        persisted = true;

        return NextResponse.json({
            message: 'Room successfully created!',
            success: true,
            savedRoom
        }, { status: 201 })

    } catch (error: unknown) {
        if (!persisted) {
            await Promise.all(uploadedImageUrls.map(deleteImageFromCloudinary));
        }
        if (error instanceof ValidationError) {
            return NextResponse.json({ message: error.errors.join(", ") }, { status: 400 });
        }
        return handleError(error);
    }
}
