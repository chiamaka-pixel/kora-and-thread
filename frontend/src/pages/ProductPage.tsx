import { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import { catalogApi } from "../api/catalog";
import { engagementApi } from "../api/engagement";
import { formatPrice } from "../lib/format";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { Skeleton, ProductDetailSkeleton } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { backendErrorMessage } from "../lib/httpError";
import { ProductCard } from "../components/product/ProductCard";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { cn } from "../lib/utils";
import { usePageTitle } from "../hooks/usePageTitle";

interface PendingAuthState {
  next?: string;
  message?: string;
  pendingVariant?: { size: string; color: string; quantity: number };
}

export function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const { addItem: addItemToCartServer } = useCart();

  const [selectedImages, setSelectedImages] = useState<{ main: number; hover: number }>({ main: 0, hover: 1 });
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");
  const [quantity, setQuantity] = useState(1);
  const [addedToCart, setAddedToCart] = useState(false);
  const [wishlisted, setWishlisted] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: "", comment: "" });
  const [reviewError, setReviewError] = useState<string | null>(null);

  const { data: product, isLoading, error, refetch } = useQuery({
    queryKey: ["product", slug],
    queryFn: () => catalogApi.getProduct(slug!).then((r) => r.data),
    enabled: !!slug,
  });

  const { data: reviews, isLoading: reviewsLoading } = useQuery({
    queryKey: ["reviews", slug],
    queryFn: () => engagementApi.getReviews(slug!).then((r) => r.data),
    enabled: !!slug,
  });

  const { data: relatedResponse } = useQuery({
    queryKey: ["related", slug, product?.category?.slug],
    queryFn: () =>
      catalogApi
        .getProducts({ category: product!.category.slug, page_size: 8 })
        .then((r) => r.data),
    enabled: !!product?.category?.slug,
  });
  const relatedProducts = (relatedResponse?.results || []).filter((p) => p.slug !== slug).slice(0, 4);

  usePageTitle(product?.name);

  // Restore the chosen variant when the guest comes back from the login page.
  const pendingAuthState = (location.state ?? null) as PendingAuthState | null;
  const pendingVariant = pendingAuthState?.pendingVariant;
  useEffect(() => {
    if (!pendingVariant || !product) return;
    if (pendingVariant.color) {
      const colorVariant = variants.find(
        (v) => v.color === pendingVariant.color && v.size === pendingVariant.size
      );
      if (colorVariant) {
        setSelectedColor(pendingVariant.color);
        setSelectedSize(pendingVariant.size);
      }
    }
    if (pendingVariant.quantity > 1) {
      setQuantity(pendingVariant.quantity);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingVariant, product?.id]);

  const [addingToCart, setAddingToCart] = useState(false);

  const navigateToLogin = (message: string, withVariant: boolean) => {
    const state: PendingAuthState = {
      next: slug ? `/shop/${slug}` : "/shop",
      message,
    };
    if (withVariant) {
      state.pendingVariant = {
        size: selectedSize,
        color: selectedColor,
        quantity,
      };
    }
    navigate("/login", { state });
  };

  const wishlistMutation = useMutation({
    mutationFn: (productId: number) => engagementApi.addToWishlist(productId),
    onSuccess: () => setWishlisted(true),
    onError: (err: unknown) =>
      alert(backendErrorMessage(err, "Failed to add to wishlist. Please try again.")),
  });

  const reviewMutation = useMutation({
    mutationFn: (data: { rating: number; title: string; comment?: string }) =>
      engagementApi.createReview(slug!, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reviews", slug] });
      setReviewForm({ rating: 5, title: "", comment: "" });
      setReviewError(null);
    },
    onError: (err: unknown) => {
      const message = backendErrorMessage(
        err,
        "We couldn't submit your review. Please try again."
      );
      setReviewError(message);
    },
  });

  const variants = product?.variants || [];
  const colors = [...new Set(variants.map((v) => v.color))];
  const sizesForColor = selectedColor
    ? variants.filter((v) => v.color === selectedColor)
    : variants;
  const availableSizes = [...new Set(sizesForColor.map((v) => v.size))];

  const selectedVariant = variants.find(
    (v) => v.size === selectedSize && v.color === selectedColor
  );

  const maxStock = selectedVariant?.stock_quantity || 0;
  const inStock = selectedVariant?.in_stock || false;

  useEffect(() => {
    if (colors.length > 0 && !selectedColor) {
      setSelectedColor(colors[0]);
    }
  }, [colors, selectedColor]);

  useEffect(() => {
    if (availableSizes.length > 0) {
      if (!selectedSize || !availableSizes.includes(selectedSize)) {
        const firstInStock = availableSizes.find((s) =>
          sizesForColor.some((v) => v.size === s && v.in_stock)
        );
        setSelectedSize(firstInStock || availableSizes[0]);
      }
    } else {
      setSelectedSize("");
    }
  }, [availableSizes, selectedColor, sizesForColor]);

  const handleAddToCart = async () => {
    if (!selectedVariant) return;
    if (!inStock) return;
    if (!isAuthenticated || !selectedVariant) {
      navigateToLogin("Please log in or create an account to add items to your cart.", true);
      return;
    }
    setAddingToCart(true);
    try {
      // CartContext updates the shared cart state (and the navbar badge) directly.
      await addItemToCartServer(selectedVariant.id, quantity);
      setAddedToCart(true);
      setTimeout(() => setAddedToCart(false), 3000);
      queryClient.invalidateQueries({ queryKey: ["cart"] });
    } catch (err: unknown) {
      alert(backendErrorMessage(err, "We couldn't add that to your cart. Please try again."));
    } finally {
      setAddingToCart(false);
    }
  };

  const handleWishlist = () => {
    if (!product || !isAuthenticated) {
      navigateToLogin(
        "Please log in or create an account to save this to your wishlist.",
        false
      );
      return;
    }
    wishlistMutation.mutate(product.id);
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigateToLogin("Please log in or create an account to leave a review.", false);
      return;
    }
    if (!reviewForm.title.trim()) {
      setReviewError("Title is required");
      return;
    }
    reviewMutation.mutate(reviewForm);
  };

  if (isLoading) {
    return (
      <div className="container-main py-12 lg:py-16">
        <Skeleton variant="rectangular" className="aspect-portrait w-full max-w-md mx-auto mb-8" />
        <ProductDetailSkeleton />
      </div>
    );
  }

  if (error || !product) {
    const responseStatus = (error as { response?: { status?: number } } | null)?.response?.status;
    const isTimeout = (error as { code?: unknown } | null)?.code === "ECONNABORTED";
    const isMissing = responseStatus === 404;
    return (
      <div className="container-main py-12 lg:py-16">
        <ErrorState
          title={isMissing ? "Product not found" : isTimeout ? "The server took too long" : "Something went wrong"}
          message={
            isMissing
              ? "The product you're looking for doesn't exist or has been removed."
              : backendErrorMessage(error, "We had trouble loading this product.")
          }
          onRetry={isMissing ? () => navigate("/shop") : () => refetch()}
          retryLabel={isMissing ? "Back to Shop" : "Try Again"}
        />
      </div>
    );
  }

  const mainImage = product.images[selectedImages.main];

  return (
    <div className="bg-bg">
      <nav className="container-main py-4" aria-label="Breadcrumb">
        <ol className="flex items-center gap-2 text-sm text-muted">
          <li><Link to="/" className="hover:text-text transition-colors">Home</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link to="/shop" className="hover:text-text transition-colors">Shop</Link></li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-text font-medium truncate max-w-xs">{product.name}</li>
        </ol>
      </nav>

      <div className="container-main py-8 lg:py-12">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16">
          <div className="space-y-4">
            <div className="relative aspect-portrait overflow-hidden rounded-xl bg-muted-light">
              <img
                src={mainImage?.image || "/images/placeholder.jpg"}
                alt={mainImage?.alt_text || product.name}
                width={800}
                height={1066}
                className="w-full h-full object-cover object-center"
                loading="eager"
                fetchPriority="high"
              />
            </div>
            {product.images.length > 1 && (
              <div className="flex gap-4 overflow-x-auto pb-2 -mx-2 px-2">
                {product.images.map((img, idx) => (
                  <button
                    key={img.id}
                    onClick={() => setSelectedImages({ main: idx, hover: (idx + 1) % product.images.length })}
                    className={cn(
                      "flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 transition-all duration-200",
                      selectedImages.main === idx
                        ? "border-accent"
                        : "border-transparent hover:border-accent-light"
                    )}
                    aria-label={`View image ${idx + 1}`}
                    aria-current={selectedImages.main === idx ? "true" : "false"}
                  >
                    <img
                      src={img.image}
                      alt={img.alt_text || `${product.name} - view ${idx + 1}`}
                      width={80}
                      height={80}
                      className="w-full h-full object-cover object-center"
                      loading="lazy"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                {product.category && (
                  <Link
                    to={`/shop?category=${product.category.slug}`}
                    className="text-sm text-accent hover:text-accent-hover font-medium mb-2 inline-block"
                  >
                    {product.category.name}
                  </Link>
                )}
                <h1 className="font-serif font-medium text-3xl lg:text-4xl text-text">{product.name}</h1>
              </div>
              <button
                onClick={handleWishlist}
                className={cn(
                  "p-2.5 sm:p-2 rounded-lg transition-colors flex-shrink-0",
                  wishlisted ? "bg-accent-light text-accent" : "bg-muted-light text-text hover:bg-border"
                )}
                aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
                aria-pressed={wishlisted}
              >
                <svg className="w-6 h-6" fill={wishlisted ? "currentColor" : "none"} stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
              </button>
            </div>

            <div className="flex items-baseline gap-4 flex-wrap">
              <span className="text-3xl font-medium text-text">{formatPrice(product.price)}</span>
              {!inStock && (
                <Badge variant="danger" size="md">Out of Stock</Badge>
              )}
            </div>

            <div className="text-muted leading-relaxed">{product.description}</div>

            <div className="space-y-4 pt-4 border-t border-border">
              <div>
                <label htmlFor="color-select" className="block text-sm font-medium text-text mb-2">
                  Color
                </label>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Select color">
{colors.map((color) => {
                      const isColorDisabled = !sizesForColor.some((v) => v.color === color && v.in_stock);
                      return (
                        <button
                          key={color}
                          type="button"
                          onClick={() => {
                            setSelectedColor(color);
                            setSelectedSize("");
                          }}
                          className={cn(
                            "px-4 py-2 text-sm font-medium rounded-full border-2 transition-all duration-200",
                            selectedColor === color
                              ? "border-accent bg-accent-light text-accent"
                              : isColorDisabled
                              ? "border-border text-text"
                              : "border-border text-text hover:border-accent hover:bg-accent-light"
                          )}
                          aria-pressed={selectedColor === color}
                          disabled={isColorDisabled}
                          title={isColorDisabled ? "Unavailable in this color" : undefined}
                        >
                          {color}
                        </button>
                      );
                    })}
                </div>
              </div>

              <div>
                <label htmlFor="size-select" className="block text-sm font-medium text-text mb-2">
                  Size
                </label>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Select size">
                  {availableSizes.map((size) => {
                    const variant = variants.find((v) => v.size === size && v.color === selectedColor);
                    const variantInStock = variant?.in_stock || false;
                    const variantStock = variant?.stock_quantity || 0;
                    const isLowStock = variantInStock && variantStock <= 5 && variantStock > 0;
                    const isDisabled = !variantInStock;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={cn(
                          "w-12 h-12 flex items-center justify-center text-sm font-medium rounded-lg border-2",
                          isDisabled
                            ? "transition-none border-border/50 text-muted/50 cursor-not-allowed bg-muted-light"
                            : selectedSize === size
                            ? "border-accent bg-accent-light text-accent"
                            : "border-border text-text hover:border-accent hover:bg-accent-light"
                        )}
                        aria-pressed={selectedSize === size}
                        disabled={isDisabled}
                        title={isLowStock ? `Only ${variantStock} left` : isDisabled ? "Out of stock" : undefined}
                      >
                        {size}
                        {isLowStock && <span className="ml-1 text-xs">({variantStock})</span>}
                      </button>
                    );
                  })}
                </div>
                {availableSizes.length === 0 && (
                  <p className="text-sm text-muted mt-2">No sizes available for this color</p>
                )}
              </div>

              <div>
                <label htmlFor="quantity" className="block text-sm font-medium text-text mb-2">
                  Quantity
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="w-11 h-11 sm:w-10 sm:h-10 flex items-center justify-center border border-border rounded-lg hover:bg-muted-light disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    aria-label="Decrease quantity"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
                    </svg>
                  </button>
                  <input
                    id="quantity"
                    type="number"
                    min="1"
                    max={maxStock || 1}
                    value={quantity}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(maxStock || 1, Number(e.target.value) || 1));
                      setQuantity(val);
                    }}
                    className="w-16 h-10 text-center text-base border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-accent"
                    aria-label="Quantity"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(maxStock || 99, q + 1))}
                    disabled={quantity >= (maxStock || 99)}
                    className="w-11 h-11 sm:w-10 sm:h-10 flex items-center justify-center border border-border rounded-lg hover:bg-muted-light disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    aria-label="Increase quantity"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16M4 12h16" />
                    </svg>
                  </button>
                  {maxStock > 0 && maxStock <= 10 && (
                    <span className="text-sm text-accent font-medium">Only {maxStock} left</span>
                  )}
                </div>
              </div>

              <Button
                size="xl"
                fullWidth
                onClick={handleAddToCart}
                disabled={!inStock || !selectedVariant || addingToCart}
                loading={addingToCart}
                className="pt-4"
              >
                {addedToCart ? "Added to Cart!" : inStock ? "Add to Cart" : "Out of Stock"}
              </Button>
            </div>
          </div>
        </div>

        <div className="mt-16 border-t border-border pt-12">
          <div className="grid md:grid-cols-2 gap-8">
            <div>
              <h2 className="font-serif font-medium text-2xl text-text mb-6">Reviews</h2>
              {reviewsLoading ? (
                <div className="space-y-4">
                  {Array.from({ length: 2 }).map((_, i) => (
                    <Skeleton key={i} variant="card" className="p-6" />
                  ))}
                </div>
              ) : reviews?.results.length === 0 ? (
                <EmptyState
                  title="No reviews yet"
                  description="Be the first to share your experience with this product."
                  centered={false}
                />
              ) : (
                <div className="space-y-6">
                  {reviews?.results.map((review) => (
                    <article key={review.id} className="p-6 border border-border rounded-xl">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-full bg-accent-light text-accent flex items-center justify-center font-medium">
                          {review.reviewer_name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium text-text">{review.reviewer_name}</p>
                          <div className="flex items-center gap-1 text-sm text-muted">
                            {Array.from({ length: 5 }, (_, i) => (
                              <svg
                                key={i}
                                className={cn("w-4 h-4", i < review.rating ? "text-yellow-400 fill-current" : "text-muted")}
                                fill="currentColor"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                              >
                                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                              </svg>
                            ))}
                          </div>
                        </div>
                        <time className="text-sm text-muted ml-auto">{new Date(review.created_at).toLocaleDateString()}</time>
                      </div>
                      <h3 className="font-medium text-text mb-2">{review.title}</h3>
                      {review.comment && <p className="text-muted">{review.comment}</p>}
                    </article>
                  ))}
                </div>
              )}

              {isAuthenticated && (
                <form onSubmit={handleReviewSubmit} className="mt-8 space-y-4">
                  <h3 className="font-serif font-medium text-xl text-text">Write a Review</h3>
                  <div>
                    <label className="block text-sm font-medium text-text mb-2">Rating</label>
                    <div className="flex gap-1" role="radiogroup" aria-label="Select rating">
                      {Array.from({ length: 5 }, (_, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setReviewForm((prev) => ({ ...prev, rating: i + 1 }))}
                          className={cn(
                            "w-11 h-11 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg border-2 transition-all",
                            reviewForm.rating >= i + 1
                              ? "border-yellow-400 bg-yellow-400 text-white"
                              : "border-border text-muted hover:border-yellow-400"
                          )}
                          aria-label={`${i + 1} star${i + 1 !== 1 ? "s" : ""}`}
                          aria-pressed={reviewForm.rating >= i + 1}
                        >
                          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                          </svg>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="review-title" className="block text-sm font-medium text-text mb-2">
                      Title
                    </label>
                    <input
                      id="review-title"
                      type="text"
                      value={reviewForm.title}
                      onChange={(e) => setReviewForm((prev) => ({ ...prev, title: e.target.value }))}
                      placeholder="Summarize your experience"
                      className="w-full px-4 py-3 text-base border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-accent"
                      aria-invalid={reviewError ? "true" : "false"}
                    />
                    {reviewError && (
                      <p className="mt-1.5 text-sm text-red-600" role="alert">{reviewError}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="review-comment" className="block text-sm font-medium text-text mb-2">
                      Comment (optional)
                    </label>
                    <textarea
                      id="review-comment"
                      value={reviewForm.comment}
                      onChange={(e) => setReviewForm((prev) => ({ ...prev, comment: e.target.value }))}
                      rows={4}
                      className="w-full px-4 py-3 text-base border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-accent resize-none"
                      placeholder="Share your detailed thoughts..."
                    />
                  </div>
                  <Button type="submit" variant="primary" fullWidth loading={reviewMutation.isPending}>
                    Submit Review
                  </Button>
                </form>
              )}
            </div>

            <div>
              <h2 className="font-serif font-medium text-2xl text-text mb-6">You May Also Like</h2>
              {relatedProducts.length === 0 ? (
                <p className="text-muted text-sm py-4">No related products in this category yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {relatedProducts.map((related) => (
                    <ProductCard key={related.id} product={related} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}