import path from "node:path";
export const uploadDirectory = () => process.env.MEDIA_UPLOAD_DIR || path.join(process.cwd(), "data", "uploads");
