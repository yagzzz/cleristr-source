import { desc } from "drizzle-orm";
import { db } from "@/db/client";
import { mediaAssets } from "@/db/schema";
import { getAdminViewer } from "../viewer";
import { MediaLibrary } from "./media-library";

export default async function MediaPage() {
  await getAdminViewer("products.update");
  const assets = await db.select().from(mediaAssets).orderBy(desc(mediaAssets.createdAt), desc(mediaAssets.id));
  return <main className="site-container py-8">
    <h1 className="mb-2 text-3xl font-black">Medya kütüphanesi</h1>
    <p className="mb-6 text-sm text-muted">Dosyaları önizleyin, ürünlerde yeniden kullanın ve medya bilgilerini düzenleyin.</p>
    <MediaLibrary assets={assets} />
  </main>;
}
