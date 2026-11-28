import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { uploadDirectory } from "@/modules/catalog/upload-path";
import { uploadFormats } from "@/modules/catalog/media";

export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const match = /^[a-f0-9-]{36}\.(webp|gif|mp4)$/.exec(file);
  if (!match) return new Response(null, { status: 404 });
  const location = path.join(uploadDirectory(), file);
  const info = await stat(location).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (!info?.isFile() || !info.size) return new Response(null, { status: 404 });

  const headers = new Headers({
    "Content-Type": uploadFormats[match[1] as keyof typeof uploadFormats],
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  });
  const rangeHeader = request.headers.get("range");
  const range = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader ?? "");
  let start = 0;
  let end = info.size - 1;
  if (rangeHeader) {
    if (!range || (!range[1] && !range[2])) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
    end = range[1] && range[2] ? Math.min(end, Number(range[2])) : end;
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    headers.set("Content-Range", `bytes ${start}-${end}/${info.size}`);
  }
  headers.set("Content-Length", String(end - start + 1));
  return new Response(Readable.toWeb(createReadStream(location, { start, end })) as ReadableStream<Uint8Array>, {
    status: range ? 206 : 200, headers,
  });
}
