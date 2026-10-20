export const CURRENCY = {
  code: "NGN",
  locale: "en-NG",
  symbol: "₦",
} as const;

export const ANNOUNCEMENT_TEXT = "Free delivery within Lagos on orders over ₦50,000";

export const SHIPPING_THRESHOLD = 50000;

export const PAGE_SIZE = 12;

export const VARIANT_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "OS"] as const;

export const SORT_OPTIONS = [
  { value: "name", label: "Name A–Z" },
  { value: "-name", label: "Name Z–A" },
  { value: "price", label: "Price: Low to High" },
  { value: "-price", label: "Price: High to Low" },
  { value: "-created_at", label: "Newest First" },
  { value: "created_at", label: "Oldest First" },
] as const;