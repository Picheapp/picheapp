'use client';

import { useState } from 'react';

type GoogleReview = {
  rating: number | null;
  text: string;
  publishTime: string | null;
  relativePublishTimeDescription: string | null;
  authorName: string;
  authorUri: string | null;
  authorPhotoUri: string | null;
};
type GooglePlaceReviews = {
  rating: number | null;
  ratingCount: number | null;
  reviews: GoogleReview[];
  mapsUri: string | null;
  reviewsUri: string | null;
};

export default function GoogleReviews({ listingId }: { listingId: string }) {
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<GooglePlaceReviews | null>(null);
  const [error, setError] = useState('');

  async function toggle() {
    if (expanded) {
      setExpanded(false);
      return;
    }
    setExpanded(true);
    if (data || loading) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/google/reviews?listing=' + encodeURIComponent(listingId), { cache: 'no-store' });
      const payload = (await response.json()) as GooglePlaceReviews & { error?: string };
      if (!response.ok) throw new Error(payload.error || 'No se pudieron cargar las reseñas.');
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar las reseñas.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="google-reviews" aria-label="Reseñas de Google">
      <div className="google-reviews-head">
        <div className="google-reviews-brand">
          <b>Reseñas de Google</b>
          {data && (
            <span>
              {data.rating !== null ? <><strong>{data.rating.toFixed(1)} ★</strong> · </> : null}
              {data.ratingCount !== null ? `${data.ratingCount.toLocaleString('es-PR')} calificaciones` : 'Opiniones de clientes'}
            </span>
          )}
        </div>
        {data?.reviewsUri || data?.mapsUri ? (
          <a className="google-maps-attribution" href={data.reviewsUri || data.mapsUri || undefined} target="_blank" rel="noopener noreferrer">
            Google Maps · Ver todas
          </a>
        ) : (
          <span className="google-maps-attribution" aria-label="Contenido de Google Maps">Google Maps</span>
        )}
      </div>
      <div className="google-review-actions">
        <button className="btn-s ghost google-review-toggle" type="button" onClick={toggle} aria-expanded={expanded}>
          {loading ? 'Cargando reseñas…' : expanded ? 'Ocultar reseñas' : 'Ver reseñas de Google'}
        </button>
      </div>
      {error && <p className="google-review-error" role="status">{error}</p>}
      {expanded && data && (
        data.reviews.length ? (
          <div className="google-review-list">
            {data.reviews.map((review, index) => (
              <article className="google-review" key={`${review.authorName}-${review.publishTime || index}`}>
                <div className="google-review-author">
                  {review.authorPhotoUri && <img src={review.authorPhotoUri} alt="" referrerPolicy="no-referrer" />}
                  <div>
                    {review.authorUri ? (
                      <a href={review.authorUri} target="_blank" rel="noopener noreferrer">{review.authorName}</a>
                    ) : (
                      <b>{review.authorName}</b>
                    )}
                    <small>{review.relativePublishTimeDescription || (review.publishTime ? new Date(review.publishTime).toLocaleDateString('es-PR') : 'Reseña de Google')}</small>
                  </div>
                </div>
                {review.rating !== null && <div className="google-review-stars" aria-label={`${review.rating} de 5 estrellas`}>{'★'.repeat(Math.max(0, Math.min(5, review.rating)))}</div>}
                {review.text && <p>{review.text}</p>}
              </article>
            ))}
          </div>
        ) : (
          <p className="sub" role="status">Google no muestra reseñas para este negocio todavía.</p>
        )
      )}
    </section>
  );
}
