export const uploadFormats = {
  webp: "image/webp",
  gif: "image/gif",
  mp4: "video/mp4",
} as const;

export const maxMediaBytes = 25 * 1024 * 1024;

export type LibraryAsset = {
  id: string;
  url: string;
  title: string | null;
  originalName: string;
  altText: string | null;
  type: "image" | "video" | "document";
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
};
