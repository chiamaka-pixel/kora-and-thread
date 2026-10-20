import { type HTMLAttributes } from "react";
import { cn } from "../../lib/utils";
import { Button } from "./Button";
import { siteImages } from "../../lib/siteImages";

export interface EmptyStateProps extends HTMLAttributes<HTMLDivElement> {
  title: string;
  description?: string;
  image?: keyof typeof siteImages.emptyStates;
  action?: {
    label: string;
    onClick: () => void;
    variant?: "primary" | "secondary" | "outline";
  };
  centered?: boolean;
}

export function EmptyState({
  title,
  description,
  image = "cart",
  action,
  centered = true,
  className,
  children,
  ...props
}: EmptyStateProps) {
  const img = siteImages.emptyStates[image];

  return (
    <div
      className={cn(
        "py-16 lg:py-24",
        centered && "flex flex-col items-center text-center px-4",
        className
      )}
      {...props}
    >
      <img
        src={img.src}
        alt={img.alt}
        width={img.width}
        height={img.height}
        className="max-w-sm w-full h-auto object-cover rounded-xl shadow-soft mb-8 opacity-60"
        loading="lazy"
      />
      <h2 className="text-2xl lg:text-3xl font-serif font-medium text-text mb-3">
        {title}
      </h2>
      {description && (
        <p className="text-muted lg:text-base max-w-md mx-auto mb-8">
          {description}
        </p>
      )}
      {action && (
        <Button variant={action.variant || "primary"} onClick={action.onClick}>
          {action.label}
        </Button>
      )}
      {children}
    </div>
  );
}

export function CartEmptyState(onContinueShopping: () => void) {
  return (
    <EmptyState
      title="Your cart is empty"
      description="Looks like you haven't added anything yet. Start exploring our collection."
      image="cart"
      action={{ label: "Continue Shopping", onClick: onContinueShopping }}
    />
  );
}

export function WishlistEmptyState(onBrowseProducts: () => void) {
  return (
    <EmptyState
      title="Your wishlist is empty"
      description="Save items you love for later. They'll be waiting here when you're ready."
      image="wishlist"
      action={{ label: "Browse Products", onClick: onBrowseProducts }}
    />
  );
}

export function OrdersEmptyState(onStartShopping: () => void) {
  return (
    <EmptyState
      title="No orders yet"
      description="When you place an order, it will appear here with all the details."
      image="orders"
      action={{ label: "Start Shopping", onClick: onStartShopping }}
    />
  );
}

export function SearchEmptyState(query: string, onClearSearch: () => void) {
  return (
    <EmptyState
      title="No results found"
      description={`We couldn't find any products matching "${query}". Try adjusting your search or filters.`}
      image="search"
      action={{ label: "Clear Search", onClick: onClearSearch, variant: "outline" }}
    />
  );
}