import cloudinary from "../lib/cloudinary";
/**
 * * @param shortUrl shortened URL of the image to be deleted
 */
export async function deleteImageFromCloudinary(shortUrl: string): Promise<void> {
    if (!shortUrl) return;

    try {
        const uploadPath = shortUrl.replace(/^.*\/upload\//, "");
        const publicId = uploadPath
            .split(/[?#]/, 1)[0]
            .replace(/^v\d+\//, "")
            .replace(/\.[^./]+$/, "");

        await cloudinary.uploader.destroy(decodeURIComponent(publicId));
        
    } catch (err) {
        console.error("Cloudinary delete error:", err);
    }
}
