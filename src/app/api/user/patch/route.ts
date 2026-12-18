import { updateUserSchema, userIdSchema } from "@/src/app/schemas/userSchemas";
import User from "@/src/models/userModel";
import { handleError } from "@/src/utils/errorHandler";
import getAuthorizedUser from "@/src/utils/getAuthorizedUser";
import { NextRequest, NextResponse } from "next/server";
import { ValidationError } from "yup";

export async function PATCH(request: NextRequest) {
    try {
        const user = await getAuthorizedUser(request);
        if (user instanceof NextResponse) return user;

        const reqBody = await request.json();
        const validatedDataId = await userIdSchema.validate(
            reqBody,
            { abortEarly: false }
        );
        if (validatedDataId.id !== user.id) {
            return NextResponse.json({ message: "Forbidden" }, { status: 403 });
        }

        const { firstname, lastname } = await updateUserSchema.validate(
            reqBody,
            { abortEarly: false }
        );

        const updatedUser = await User.findByIdAndUpdate(
            user.id,
            { firstname, lastname },
            { new: true, runValidators: true }
        ).select("firstname lastname -_id");

        if (!updatedUser) {
            return NextResponse.json({
                message: "User not found",
                success: false
            }, { status: 404 });
        }

        return NextResponse.json(updatedUser, { status: 200 });
    } catch (error: unknown) {
        if (error instanceof ValidationError) {
            return NextResponse.json({ message: error.errors.join(", ") }, { status: 400 });
        }
        return handleError(error)
    }
}
