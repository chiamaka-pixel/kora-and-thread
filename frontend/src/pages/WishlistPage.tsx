import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { engagementApi } from "../api/engagement";
import { formatPrice } from "../lib/format";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { EmptyState } from "../components/ui/EmptyState";
import { Skeleton } from "../components/ui/Skeleton";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { usePageTitle } from "../hooks/usePageTitle";
import { ErrorState } from "../components/ui/ErrorState";

export function WishlistPage() {
  usePageTitle("My Wishlist");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: wishlist, isLoading, error } = useQuery({
    queryKey: ["wishlist"],
    queryFn: () => engagementApi.getWishlist().then((r) => r.data),
  });

  const items = wishlist || [];
  const removeMutation = useMutation({
    mutationFn: (productId: number) => engagementApi.removeFromWishlist(productId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["wishlist"] }),
  });

  if (isLoading) {
    return (
      <div className="container-main py-12 lg:py-16">
        <h1 className="font-serif font-medium text-3xl lg:text-4xl text-text mb-8">My Wishlist</h1>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} variant="card" className="p-4" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container-main py-12 lg:py-16">
        <ErrorState
          title="Failed to load wishlist"
          message="Something went wrong while fetching your wishlist. Please try again."
          onRetry={() => window.location.reload()}
          retryLabel="Try Again"
        />
      </div>
    );
  }

  return (
    <div className="container-main py-12 lg:py-16">
      <h1 className="font-serif font-medium text-3xl lg:text-4xl text-text mb-8">My Wishlist</h1>

      {items.length === 0 ? (
        <EmptyState
          title="Your wishlist is empty"
          description="Save items you love for later. They'll be waiting here when you're ready."
          image="wishlist"
          action={{ label: "Browse Products", onClick: () => window.location.href = "/shop" }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <article key={item.id} className="bg-white border border-border rounded-xl overflow-hidden hover:shadow-medium transition-shadow">
              <Link
                to={`/shop/${item.product_slug}`}
                className="block relative aspect-portrait overflow-hidden"
                aria-label={`View ${item.product_name}`}
              >
                <img
                  src={item.image || "/images/placeholder.jpg"}
                  alt={item.product_name}
                  width={400}
                  height={533}
                  className="w-full h-full object-cover object-center transition-transform duration-500 hover:scale-105"
                  loading="lazy"
                />
                {!item.in_stock && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <Badge variant="danger" size="md" className="text-base px-4 py-2">
                      Out of Stock
                    </Badge>
                  </div>
                )}
              </Link>

              <div className="p-4 space-y-3">
                <Link to={`/shop/${item.product_slug}`} className="block">
                  <h3 className="font-serif font-medium text-lg text-text line-clamp-1">{item.product_name}</h3>
                </Link>
                <div className="flex items-center justify-between">
                  <span className="font-medium text-text">{formatPrice(item.price)}</span>
                </div>
                <div className="flex gap-2">
                  <Button variant="primary" size="sm" fullWidth className="flex-1" onClick={() => navigate(`/shop/${item.product_slug}`)}>
                    View Product
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-10"
                    aria-label={`Remove ${item.product_name} from wishlist`}
                    disabled={removeMutation.isPending}
                    onClick={() => removeMutation.mutate(item.product)}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}