import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { reviews, users } from "@/db/schema";

export type ReviewSummary = {
  count: number;
  average: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  latest: Array<{ id: string; author: string | null; rating: number; title: string | null; body: string; verified: boolean; createdAt: string }>;
};

const LATEST_LIMIT = 6;

// Ürün sayfası yorum bölümü: yalnızca onaylanmış yorumlar. Yazar adı "Ad S." biçiminde kısaltılır.
export async function getReviewSummary(productId: string): Promise<ReviewSummary> {
  const rows = await db
    .select({
      id: reviews.id,
      rating: reviews.rating,
      title: reviews.title,
      body: reviews.body,
      verified: reviews.verifiedPurchase,
      createdAt: reviews.createdAt,
      firstName: users.firstName,
      lastName: users.lastName,
    })
    .from(reviews)
    .leftJoin(users, eq(reviews.userId, users.id))
    .where(and(eq(reviews.productId, productId), eq(reviews.status, "approved")))
    .orderBy(desc(reviews.createdAt));

  const distribution: ReviewSummary["distribution"] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let total = 0;
  for (const row of rows) {
    const rating = Math.min(5, Math.max(1, Math.round(row.rating))) as 1 | 2 | 3 | 4 | 5;
    distribution[rating] += 1;
    total += rating;
  }

  return {
    count: rows.length,
    average: rows.length ? Math.round((total / rows.length) * 10) / 10 : 0,
    distribution,
    latest: rows.slice(0, LATEST_LIMIT).map((row) => ({
      id: row.id,
      author: [row.firstName, row.lastName ? `${row.lastName.charAt(0)}.` : null].filter(Boolean).join(" ") || null,
      rating: row.rating,
      title: row.title,
      body: row.body,
      verified: Boolean(row.verified),
      createdAt: row.createdAt,
    })),
  };
}
