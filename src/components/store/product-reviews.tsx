import Link from "next/link";
import { Star } from "lucide-react";
import type { ReviewSummary } from "@/modules/reviews/queries";
import type { Dictionary } from "@/i18n/dictionary";
import { getT } from "@/i18n/server";

function Stars({ rating, size = 14, t }: { rating: number; size?: number; t: Dictionary }) {
  return (
    <span className="review-stars" aria-label={t.reviews.outOf(rating)}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star key={value} width={size} height={size} aria-hidden="true" className={value <= Math.round(rating) ? "fill-current" : "opacity-25"} />
      ))}
    </span>
  );
}

// Müşteri yorumları (Void düzeni): solda özet ve dağılım, sağda son yorumlar. Yalnızca onaylanmış gerçek yorumlar gösterilir.
export async function ProductReviews({ summary, slug, signedIn }: { summary: ReviewSummary; slug: string; signedIn: boolean }) {
  const t = await getT();
  const dateFormat = new Intl.DateTimeFormat(t.locale, { day: "numeric", month: "long", year: "numeric" });
  const loginHref = `/hesabim/giris?next=${encodeURIComponent(`/urun/${slug}#yorumlar`)}`;
  return (
    <section id="yorumlar" className="site-container reviews" aria-labelledby="reviews-title">
      <div className="reviews-summary">
        <h2 id="reviews-title" className="reviews-title">{t.reviews.title}</h2>
        <div className="reviews-score">
          <span className="reviews-average">{summary.count ? summary.average.toFixed(1) : "—"}</span>
          <div>
            <Stars rating={summary.average} t={t} />
            <p className="reviews-count">{summary.count ? t.reviews.count(summary.count) : t.reviews.none}</p>
          </div>
        </div>
        <ul className="reviews-bars" aria-label={t.reviews.breakdown}>
          {([5, 4, 3, 2, 1] as const).map((rating) => {
            const count = summary.distribution[rating];
            const width = summary.count ? (count / summary.count) * 100 : 0;
            return (
              <li key={rating}>
                <span className="reviews-bar-label">{rating}</span>
                <Star width={11} height={11} aria-hidden="true" className="fill-current" />
                <span className="reviews-bar"><span style={{ width: `${width}%` }} /></span>
                <span className="reviews-bar-count">{count}</span>
              </li>
            );
          })}
        </ul>
        {signedIn ? (
          <p className="reviews-note">{t.reviews.signedNote}</p>
        ) : (
          <Link href={loginHref} className="reviews-cta">{t.reviews.write}</Link>
        )}
      </div>

      <div className="reviews-list">
        {summary.latest.length === 0 ? (
          <div className="reviews-empty">
            <p className="reviews-empty-title">{t.reviews.emptyTitle}</p>
            <p className="text-sm text-muted">{t.reviews.emptyText}</p>
          </div>
        ) : (
          <ul>
            {summary.latest.map((review) => (
              <li key={review.id} className="review-item">
                <div className="review-head">
                  <span className="review-avatar" aria-hidden="true">{(review.author ?? t.reviews.anonymous).split(" ").map((part) => part.charAt(0)).join("").slice(0, 2)}</span>
                  <div>
                    <p className="review-author">
                      {review.author ?? t.reviews.anonymous}
                      {review.verified ? <span className="review-verified">{t.reviews.verified}</span> : null}
                    </p>
                    <p className="review-date">{dateFormat.format(new Date(review.createdAt))}</p>
                  </div>
                  <Stars rating={review.rating} size={13} t={t} />
                </div>
                {review.title ? <p className="review-title">{review.title}</p> : null}
                <p className="review-body">{review.body}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
