import { type HTMLAttributes, forwardRef } from "react";
import { cn } from "../../lib/utils";

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "text" | "circular" | "rectangular" | "card";
  width?: string | number;
  height?: string | number;
}

export const Skeleton = forwardRef<HTMLDivElement, SkeletonProps>(
  ({ className, variant = "text", width, height, ...props }, ref) => {
    const variants = {
      text: "h-4 w-full rounded",
      circular: "rounded-full",
      rectangular: "rounded-lg",
      card: "rounded-xl",
    };

    return (
      <div
        ref={ref}
        className={cn(
          "animate-pulse bg-muted-light",
          variants[variant],
          className
        )}
        style={{
          width: width ? (typeof width === "number" ? `${width}px` : width) : undefined,
          height: height ? (typeof height === "number" ? `${height}px` : height) : undefined,
        }}
        {...props}
      />
    );
  }
);

Skeleton.displayName = "Skeleton";

export function ProductCardSkeleton() {
  return (
    <div className="group bg-white rounded-xl border border-border overflow-hidden transition-all duration-300">
      <div className="aspect-portrait relative overflow-hidden">
        <Skeleton variant="rectangular" className="w-full h-full" />
      </div>
      <div className="p-4 space-y-3">
        <Skeleton variant="text" width="60%" />
        <Skeleton variant="text" width="40%" />
        <Skeleton variant="text" width="80%" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function NavbarSkeleton() {
  return (
    <header className="sticky top-0 z-50 bg-bg/95 backdrop-blur-sm border-b border-border">
      <div className="container-main">
        <div className="flex items-center justify-between h-16 lg:h-14">
          <Skeleton variant="rectangular" width={120} height={32} />
          <div className="hidden lg:flex items-center gap-8">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} variant="text" width={80} height={16} />
            ))}
          </div>
          <div className="flex items-center gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} variant="circular" width={44} height={44} />
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="container-main py-12 lg:py-16">
      <div className="grid lg:grid-cols-2 gap-12 lg:gap-16">
        <div className="space-y-4">
          <Skeleton variant="rectangular" className="aspect-portrait w-full" />
          <div className="flex gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} variant="rectangular" className="aspect-square w-20 h-20 flex-shrink-0" />
            ))}
          </div>
        </div>
        <div className="space-y-6">
          <div className="space-y-2">
            <Skeleton variant="text" width="40%" />
            <Skeleton variant="text" width="60%" />
          </div>
          <Skeleton variant="text" width="100%" />
          <Skeleton variant="text" width="80%" />
          <div className="flex items-center gap-4">
            <Skeleton variant="rectangular" width={120} height={44} />
            <Skeleton variant="rectangular" width={120} height={44} />
          </div>
          <Skeleton variant="rectangular" width="100%" height={52} />
        </div>
      </div>
      <div className="mt-16 space-y-6">
        <Skeleton variant="text" width="30%" />
        <div className="grid md:grid-cols-2 gap-6">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="space-y-3 p-6 border border-border rounded-xl">
              <Skeleton variant="text" width="80%" />
              <Skeleton variant="text" width="100%" />
              <Skeleton variant="text" width="60%" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}