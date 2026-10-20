import { Link } from "react-router-dom";
import { formatPrice } from "../../lib/format";
import { Badge } from "../ui/Badge";
import type { ProductListItem } from "../../types/api";

interface ProductCardProps {
  product: ProductListItem;
  priority?: boolean;
}

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const primaryImage = product.primary_image;

  return (
    <article className="group bg-white rounded-xl border border-border overflow-hidden transition-all duration-300 hover:shadow-medium">
      <Link
        to={`/shop/${product.slug}`}
        className="block relative aspect-portrait overflow-hidden"
        aria-label={`View ${product.name}`}
      >
        <img
          src={primaryImage || "/images/placeholder.jpg"}
          alt={product.name}
          width={400}
          height={533}
          className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
        />
        {!product.in_stock && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <Badge variant="danger" size="md" className="text-base px-4 py-2">
              Out of Stock
            </Badge>
          </div>
        )}
        {product.is_featured && (
          <Badge variant="accent" className="absolute top-3 left-3">
            Featured
          </Badge>
        )}
      </Link>

      <div className="p-4 space-y-2">
        <Link to={`/shop/${product.slug}`} className="block">
          <h3 className="font-serif font-medium text-lg text-text group-hover:text-accent transition-colors line-clamp-1">
            {product.name}
          </h3>
        </Link>
        <div className="flex items-center gap-2">
          <span className="font-medium text-text">{formatPrice(product.price)}</span>
          {product.category && (
            <span className="text-xs text-muted uppercase tracking-wide">{product.category.name}</span>
          )}
        </div>
      </div>
    </article>
  );
}