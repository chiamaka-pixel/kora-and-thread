import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { catalogApi } from "../api/catalog";
import { ProductCard } from "../components/product/ProductCard";
import { Button } from "../components/ui/Button";
import { Skeleton, ProductGridSkeleton } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { useQuery } from "@tanstack/react-query";
import { cn } from "../lib/utils";
import type { ProductFilterParams, Category } from "../types/api";
import { usePageTitle } from "../hooks/usePageTitle";

const SORT_OPTIONS = [
  { value: "name", label: "Name A–Z" },
  { value: "-name", label: "Name Z–A" },
  { value: "price", label: "Price: Low to High" },
  { value: "-price", label: "Price: High to Low" },
  { value: "-created_at", label: "Newest First" },
  { value: "created_at", label: "Oldest First" },
] as const;

const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL", "OS"] as const;

export function ShopPage() {
  usePageTitle("Shop");
  const [searchParams, setSearchParams] = useSearchParams();
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);

  const filters: ProductFilterParams = {
    search: searchParams.get("search") || undefined,
    category: searchParams.get("category") || undefined,
    size: searchParams.get("size") || undefined,
    color: searchParams.get("color") || undefined,
    min_price: searchParams.get("min_price") ? Number(searchParams.get("min_price")) : undefined,
    max_price: searchParams.get("max_price") ? Number(searchParams.get("max_price")) : undefined,
    is_featured: searchParams.get("is_featured") === "true" || undefined,
    ordering: searchParams.get("ordering") || undefined,
    page: searchParams.get("page") ? Number(searchParams.get("page")) : 1,
    page_size: 12,
  };

  const { data: productsResponse, isLoading, error, refetch } = useQuery({
    queryKey: ["products", filters],
    queryFn: () => catalogApi.getProducts(filters).then((r) => r.data),
    placeholderData: (previous) => previous,
  });

  useEffect(() => {
    catalogApi.getCategories().then((r) => setCategories(r.data));
  }, []);

  const updateFilters = useCallback(
    (newFilters: Partial<ProductFilterParams>, replace = false) => {
      const params = new URLSearchParams(searchParams);
      Object.entries(newFilters).forEach(([key, value]) => {
        if (value === undefined || value === "" || value === null) {
          params.delete(key);
        } else {
          params.set(key, String(value));
        }
      });
      if (newFilters.page !== undefined && newFilters.page > 1) {
        params.set("page", String(newFilters.page));
      } else {
        params.delete("page");
      }
      setSearchParams(params, { replace });
    },
    [searchParams, setSearchParams]
  );

  const handleSortChange = (value: string) => {
    updateFilters({ ordering: value, page: 1 });
  };

  const handleCategoryChange = (value: string) => {
    updateFilters({ category: value || undefined, page: 1 });
  };

  const handleSizeChange = (value: string) => {
    updateFilters({ size: value || undefined, page: 1 });
  };

  const handlePriceChange = (min: number, max: number) => {
    updateFilters({ min_price: min || undefined, max_price: max || undefined, page: 1 });
  };

  const handlePageChange = (page: number) => {
    updateFilters({ page });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const clearFilters = () => {
    updateFilters({}, true);
  };

  const hasActiveFilters =
    filters.category || filters.size || filters.color || filters.min_price || filters.max_price;

  const products = productsResponse?.results || [];
  const totalCount = productsResponse?.count || 0;
  const currentPage = filters.page || 1;
  const totalPages = Math.ceil(totalCount / (filters.page_size || 12));

  if (isLoading && !products.length) {
    return (
      <div className="container-main py-12 lg:py-16">
        <div className="flex flex-col lg:flex-row gap-8">
          <aside className="lg:w-64 flex-shrink-0 hidden lg:block">
            <Skeleton variant="rectangular" className="h-64" />
          </aside>
          <div className="flex-1">
            <Skeleton variant="text" width="30%" className="mb-8" />
            <ProductGridSkeleton count={4} />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container-main py-12 lg:py-16">
        <ErrorState
          title="Failed to load products"
          message="Something went wrong while fetching products. Please try again."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  return (
    <div className="container-main pt-4 pb-12 lg:pt-16 lg:pb-16">
      <div className="flex flex-col lg:flex-row gap-8">
        <aside
          className={cn(
            "lg:w-64 flex-shrink-0",
            "transition-transform duration-300 ease-out"
          )}
        >
          <div
            id="filter-panel"
            className={cn(
              "space-y-6",
              "lg:block",
              isFilterOpen ? "block" : "hidden"
            )}
          >
            <div>
              <h3 className="font-medium text-text mb-3">Categories</h3>
              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="category"
                    value=""
                    checked={!filters.category}
                    onChange={() => handleCategoryChange("")}
                    className="w-4 h-4 text-accent border-border focus:ring-accent"
                  />
                  <span className="text-sm text-text">All Categories</span>
                </label>
                {categories.map((cat) => (
                  <label key={cat.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="category"
                      value={cat.slug}
                      checked={filters.category === cat.slug}
                      onChange={() => handleCategoryChange(cat.slug)}
                      className="w-4 h-4 text-accent border-border focus:ring-accent"
                    />
                    <span className="text-sm text-text">{cat.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-medium text-text mb-3">Sizes</h3>
              <div className="flex flex-wrap gap-2">
                {SIZE_OPTIONS.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => handleSizeChange(filters.size === size ? "" : size)}
                    className={cn(
                      "px-3 py-1.5 text-sm font-medium rounded-full border-2 transition-all duration-200",
                      filters.size === size
                        ? "border-accent bg-accent-light text-accent"
                        : "border-border text-text hover:border-accent hover:bg-accent-light"
                    )}
                    aria-pressed={filters.size === size}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-medium text-text mb-3">Price Range</h3>
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm">
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    step="1000"
                    value={filters.min_price || ""}
                    onChange={(e) => handlePriceChange(Number(e.target.value) || 0, filters.max_price || 100000)}
                    placeholder="Min"
                    className="w-1/2 px-3 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-accent"
                    aria-label="Minimum price"
                  />
                  <span className="text-muted">-</span>
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    step="1000"
                    value={filters.max_price || ""}
                    onChange={(e) => handlePriceChange(filters.min_price || 0, Number(e.target.value) || 100000)}
                    placeholder="Max"
                    className="w-1/2 px-3 py-2 border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-accent"
                    aria-label="Maximum price"
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>₦0</span>
                  <span>₦100,000+</span>
                </div>
              </div>
            </div>

            {hasActiveFilters && (
              <Button variant="outline" fullWidth onClick={clearFilters}>
                Clear All Filters
              </Button>
            )}
          </div>
        </aside>

        <div className="flex-1 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <h1 className="font-serif font-medium text-3xl lg:text-4xl text-text">
                {filters.is_featured
                  ? "Featured Collection"
                  : filters.category
                  ? categories.find((c) => c.slug === filters.category)?.name
                  : "All Products"}
                {filters.search && (
                  <span className="text-text/70">: &ldquo;{filters.search}&rdquo;</span>
                )}
              </h1>
              <p className="text-muted mt-1">{totalCount} product{totalCount !== 1 ? "s" : ""} found</p>
            </div>

            <div className="flex items-center gap-3">
              <select
                value={filters.ordering || ""}
                onChange={(e) => handleSortChange(e.target.value)}
                className="min-w-0 flex-1 sm:flex-none sm:min-w-[200px] px-4 py-2.5 text-sm border border-border rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-accent"
                aria-label="Sort products"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <Button
                variant="outline"
                size="md"
                onClick={() => setIsFilterOpen(!isFilterOpen)}
                aria-expanded={isFilterOpen}
                aria-controls="filter-panel"
                className="lg:hidden flex-shrink-0"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 4h18M6 12h12M10 20h4" />
                </svg>
                Filters
              </Button>
            </div>
          </div>

          {products.length === 0 ? (
            <EmptyState
              title={filters.search ? `No results for "${filters.search}"` : "No products found"}
              description={filters.search
                ? "Try adjusting your search or filters."
                : "We couldn't find any products matching your criteria."}
              image="search"
              action={{ label: "Clear Filters", onClick: clearFilters, variant: "outline" }}
            />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
                {products.map((product, index) => (
                  <ProductCard key={product.id} product={product} priority={index < 4} />
                ))}
              </div>

              {totalPages > 1 && (
                <nav className="flex flex-col items-center gap-2" aria-label="Pagination">
                  <p className="text-sm text-muted">
                    Page {currentPage} of {totalPages} — showing all products
                  </p>
                  <div className="flex items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    aria-label="Previous page"
                    className="min-h-[44px] sm:min-h-[40px]"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </Button>
                  {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                    let pageNum: number;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }
                    return (
                      <Button
                        key={pageNum}
                        variant={currentPage === pageNum ? "primary" : "outline"}
                        size="sm"
                        onClick={() => handlePageChange(pageNum)}
                        aria-label={`Page ${pageNum}`}
                        aria-current={currentPage === pageNum ? "page" : undefined}
                        className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-0"
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    aria-label="Next page"
                    className="min-h-[44px] sm:min-h-[40px]"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </Button>
                  </div>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}