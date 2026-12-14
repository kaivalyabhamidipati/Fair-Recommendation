import { useState } from 'react';
import { Star, X } from 'lucide-react';
import type { ProductItem, RecommendedProductItem, UserProfile } from '../types.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface ProductDetailModalProps {
  product: ProductItem;
  recommendationInfo?: RecommendedProductItem;
  currentUser: UserProfile | null;
  onClose: () => void;
  onAddToBag: (product: ProductItem) => void;
  onSubmitReview: (productId: number, rating: number, comment: string) => Promise<void>;
  onSignIn: () => Promise<void>;
}

const TIER_TEXT: Record<string, string> = {
  popular: 'Popular Seller',
  small: 'Small Seller',
  new: 'New Seller',
};

export function ProductDetailModal({
  product,
  recommendationInfo,
  currentUser,
  onClose,
  onAddToBag,
  onSubmitReview,
  onSignIn,
}: ProductDetailModalProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackSuccess, setFeedbackSuccess] = useState('');

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) {
      setFeedbackError('Please write a brief review before submitting.');
      return;
    }
    setFeedbackError('');
    setFeedbackSuccess('');
    setSubmitting(true);
    try {
      await onSubmitReview(product.id, rating, comment.trim());
      setComment('');
      setFeedbackSuccess('Review saved and fed into collaborative filtering.');
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Failed to save review.');
    } finally {
      setSubmitting(false);
    }
  };

  const tierLabel = TIER_TEXT[product.seller.tier] ?? 'Independent Seller';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-[#E3E5E1] bg-white shadow-xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-md border border-[#E3E5E1] bg-white text-[#14171A] transition-colors hover:bg-[#F1F2F0] focus-visible:outline-2 focus-visible:outline-[#1E4D3B]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className="border-b border-[#E3E5E1] bg-[#EFEFEA] md:border-b-0 md:border-r">
            <ProductVisual
              imageUrl={product.imageUrl}
              visualStyle={product.visualStyle}
              title={product.title}
              category={product.category}
              className="aspect-[4/3] w-full md:h-full md:min-h-[360px]"
            />
          </div>

          <div className="flex flex-col justify-between p-6 md:p-8">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A626A]">
                <span>{product.category}</span>
                <span aria-hidden="true">·</span>
                <span>{product.seller.storeName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#14171A]">{tierLabel}</span>
              </div>

              <h2
                id="product-modal-title"
                className="font-display text-2xl font-semibold tracking-tight text-[#14171A]"
              >
                {product.title}
              </h2>

              <div className="flex items-baseline gap-4">
                <span className="font-mono text-xl font-semibold text-[#14171A]">
                  ${(product.priceCents / 100).toFixed(2)}
                </span>
                <span className="font-mono text-xs text-[#5A626A]">
                  {product.avgRating.toFixed(1)} / 5.0 ({product.reviewCount}{' '}
                  {product.reviewCount === 1 ? 'review' : 'reviews'})
                </span>
                <span className="font-mono text-xs text-[#5A626A]">
                  {product.stock} in stock
                </span>
              </div>

              <p className="text-sm leading-relaxed text-[#42484E]">{product.description}</p>

              {recommendationInfo && (
                <div className="rounded-md border border-[#E3E5E1] bg-[#F9F9F8] p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-[#14171A]">
                    <span>Why This Was Recommended</span>
                    <span className="font-mono text-[#1E4D3B]">
                      Rank #{recommendationInfo.fairRank}
                      {recommendationInfo.rankDelta > 0
                        ? ` (+${recommendationInfo.rankDelta} fair shift)`
                        : recommendationInfo.rankDelta < 0
                          ? ` (${recommendationInfo.rankDelta} shift)`
                          : ' (unchanged)'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#42484E]">
                    {recommendationInfo.explanation.relevanceReason}
                  </p>
                  <p className="text-xs leading-relaxed text-[#5A626A]">
                    {recommendationInfo.explanation.fairnessReason}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 flex items-center gap-3 pt-4 border-t border-[#E3E5E1]">
              <button
                type="button"
                onClick={() => onAddToBag(product)}
                className="flex-1 rounded-md bg-[#1E4D3B] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#173D2E] focus-visible:outline-2 focus-visible:outline-[#1E4D3B]"
              >
                Add to Bag
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-[#E3E5E1] bg-white px-4 py-2.5 text-sm font-medium text-[#14171A] transition-colors hover:bg-[#F1F2F0]"
              >
                Close
              </button>
            </div>
          </div>
        </div>

        {/* Customer Feedback & Ratings Section */}
        <div className="border-t border-[#E3E5E1] bg-[#F9F9F8] p-6 md:p-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-[#14171A]">
                Customer Feedback ({product.reviews.length})
              </h3>
              <div className="mt-4 space-y-3">
                {product.reviews.length === 0 ? (
                  <p className="text-xs text-[#5A626A]">
                    No reviews recorded yet. Submit the first rating to strengthen collaborative filtering signals.
                  </p>
                ) : (
                  product.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-md border border-[#E3E5E1] bg-white p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#14171A]">{rev.authorName}</span>
                        <span className="font-mono text-[#B45309]">
                          {'★'.repeat(rev.rating)}
                          {'☆'.repeat(5 - rev.rating)}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#42484E]">{rev.comment}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#14171A]">Leave a Rating & Review</h3>
              {currentUser ? (
                <form onSubmit={handleReviewSubmit} className="mt-4 space-y-3">
                  <div>
                    <span className="block text-xs text-[#5A626A] mb-1.5">Your Rating</span>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          aria-label={`Rate ${star} stars`}
                          className={`flex h-9 w-9 items-center justify-center rounded-md border transition-colors ${
                            star <= rating
                              ? 'border-[#B45309] bg-[#FEF3C7]/40 text-[#B45309]'
                              : 'border-[#E3E5E1] bg-white text-[#9CA3AF]'
                          }`}
                        >
                          <Star className="h-4 w-4 fill-current" />
                        </button>
                      ))}
                      <span className="ml-2 font-mono text-xs text-[#5A626A]">{rating}.0 / 5.0</span>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="review-comment" className="block text-xs text-[#5A626A] mb-1.5">
                      Written Review
                    </label>
                    <textarea
                      id="review-comment"
                      rows={3}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Share build quality, sizing, or craft details..."
                      className="w-full rounded-md border border-[#E3E5E1] bg-white px-3 py-2 text-sm text-[#14171A] focus:border-[#1E4D3B] focus:outline-none"
                    />
                  </div>

                  {feedbackError && <p className="text-xs text-[#DC2626]">{feedbackError}</p>}
                  {feedbackSuccess && <p className="text-xs text-[#1E4D3B]">{feedbackSuccess}</p>}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-md bg-[#14171A] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#2A2E33] disabled:opacity-50"
                  >
                    {submitting ? 'Saving Feedback...' : 'Submit Review'}
                  </button>
                </form>
              ) : (
                <div className="mt-4 rounded-md border border-[#E3E5E1] bg-white p-4 space-y-3">
                  <p className="text-xs leading-relaxed text-[#5A626A]">
                    Sign in to submit persistent ratings and reviews. Your feedback directly updates product quality scores and user-similarity vectors.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="rounded-md bg-[#1E4D3B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#173D2E]"
                  >
                    Sign in with Google
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
