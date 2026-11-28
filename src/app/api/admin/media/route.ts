import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { z } from "zod";
import { db } from "@/db/client";
import { mediaAssets } from "@/db/schema";
import { getAdminViewer } from "@/app/admin/viewer";
import { recordChange } from "@/app/admin/mutations";
import { maxMediaBytes, uploadFormats } from "@/modules/catalog/media";
import { uploadDirectory } from "@/modules/catalog/upload-path";

const detailsSchema = z.object({
  name: z.string().trim().min(1).max(200),
  title: z.string().trim().max(200),
  altText: z.string().trim().max(240),
});

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || URL.parse(origin)?.host !== host || request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ error: "Geçersiz istek kaynağı." }, { status: 403 });
  }
  const { user } = await getAdminViewer("products.update");
  const length = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(length) || length < 1 || length > maxMediaBytes) {
    return Response.json({ error: "Dosya boyutu en fazla 25 MB olabilir." }, { status: 413 });
  }

  const details = detailsSchema.safeParse(Object.fromEntries(["name", "title", "altText"].map((key) => [
    key, URL.parse(request.url)?.searchParams.get(key) ?? "",
  ])));
  if (!details.success) return Response.json({ error: "Dosya bilgileri geçersiz." }, { status: 400 });

  let data = Buffer.from(await request.arrayBuffer());
  let extension: keyof typeof uploadFormats;
  let width: number | undefined;
  let height: number | undefined;

  if (data.length > 16 && data.toString("ascii", 4, 8) === "ftyp" &&
      /^(isom|iso[2-9]|mp4[12]|avc1|M4V )$/.test(data.toString("ascii", 8, 12))) {
    extension = "mp4";
  } else {
    try {
      const pipeline = sharp(data, { animated: true, limitInputPixels: 24_000_000 });
      const metadata = await pipeline.metadata();
      if (metadata.format === "gif") {
        extension = "gif";
        ({ data, info: { width, pageHeight: height } } = await pipeline.resize({
          width: 1600, height: 1600, fit: "inside", withoutEnlargement: true,
        }).gif().toBuffer({ resolveWithObject: true }));
        height ??= metadata.pageHeight ?? metadata.height;
      } else {
        if (!["jpeg", "png", "webp"].includes(metadata.format ?? "") || (metadata.pages ?? 1) > 1) throw new Error("unsupported");
        extension = "webp";
        ({ data, info: { width, height } } = await pipeline.rotate().resize({
          width: 2000, height: 2000, fit: "inside", withoutEnlargement: true,
        }).webp({ quality: 85 }).toBuffer({ resolveWithObject: true }));
      }
    } catch {
      return Response.json({ error: "Okunabilir JPEG, PNG, WebP, GIF veya MP4 yükleyin." }, { status: 415 });
    }
  }

  if (data.length > maxMediaBytes) return Response.json({ error: "İşlenen dosya 25 MB sınırını aşıyor." }, { status: 413 });
  const id = randomUUID();
  const filename = `${id}.${extension}`;
  const directory = uploadDirectory();
  const destination = path.join(directory, filename);
  const now = new Date().toISOString();
  const { name, title, altText } = details.data;
  const asset = {
    id, storageKey: `catalog/${filename}`, url: `/media/catalog/${filename}`,
    type: extension === "mp4" ? "video" as const : "image" as const, mimeType: uploadFormats[extension],
    originalName: name, title: title || null, altText: altText || null, width: width ?? null, height: height ?? null,
    sizeBytes: data.length, createdAt: now, updatedAt: now,
  };
  await mkdir(directory, { recursive: true, mode: 0o750 });
  await writeFile(destination, data, { flag: "wx", mode: 0o640 });
  try {
    await db.transaction(async (tx) => {
      await tx.insert(mediaAssets).values(asset);
      await recordChange(tx, { actorId: user.id, action: "media.ready", entityType: "media", entityId: id, summary: title || name, now });
    });
  } catch (error) {
    await unlink(destination);
    throw error;
  }
  return Response.json(asset, { status: 201 });
}
