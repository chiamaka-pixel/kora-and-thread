import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { cn } from "../../lib/utils";
import { Input } from "../ui/Input";
import { Button } from "../ui/Button";

const categories = [
  { label: "All", value: "" },
  { label: "Tops", value: "tops" },
  { label: "Dresses", value: "dresses" },
  { label: "Trousers & Skirts", value: "trousers-skirts" },
  { label: "Outerwear", value: "outerwear" },
  { label: "Accessories", value: "accessories" },
];

export function SearchOverlay({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(searchParams.get("search") || "");
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get("category") || "");

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("search", query.trim());
    if (selectedCategory) params.set("category", selectedCategory);
    navigate(`/shop?${params.toString()}`);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-bg/98 backdrop-blur-sm animate-slide-down"
      role="dialog"
      aria-modal="true"
      aria-label="Search products"
    >
      <div className="container-main px-4 py-6 lg:py-8 flex-1 flex flex-col">
        <form onSubmit={handleSubmit} className="w-full max-w-2xl mx-auto flex-1 flex flex-col">
          <div className="relative mb-6">
            <label htmlFor="search-overlay-input" className="sr-only">
              Search products
            </label>
            <Input
              ref={inputRef}
              id="search-overlay-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products, categories, styles..."
              className="py-4 text-lg pr-16"
              autoComplete="off"
              autoFocus
            />
            <Button
              type="submit"
              variant="ghost"
              size="md"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text hover:text-accent"
              aria-label="Search"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="absolute right-14 top-1/2 -translate-y-1/2 p-2 text-muted hover:text-text transition-colors"
              aria-label="Close search"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="flex flex-wrap gap-2 mb-6" role="group" aria-label="Quick category filters">
            {categories.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setSelectedCategory(cat.value)}
                className={cn(
                  "px-4 py-2 text-sm font-medium rounded-full border-2 transition-all duration-200 ease-out",
                  selectedCategory === cat.value
                    ? "border-accent bg-accent-light text-accent"
                    : "border-border text-text hover:border-accent hover:bg-accent-light"
                )}
                aria-pressed={selectedCategory === cat.value}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 mt-auto pt-6 border-t border-border">
            <Button type="submit" variant="primary" size="lg" fullWidth className="sm:flex-1">
              Search
            </Button>
            <Button type="button" variant="outline" size="lg" fullWidth className="sm:flex-1" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </form>
      </div>

      <button
        onClick={onClose}
        className="lg:hidden fixed bottom-0 left-0 right-0 py-4 bg-bg/95 backdrop-blur-sm border-t border-border"
        aria-label="Close search"
      >
        <span className="sr-only">Close search</span>
      </button>
    </div>
  );
}