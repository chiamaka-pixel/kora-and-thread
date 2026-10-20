export interface Category {
  id: number;
  name: string;
  slug: string;
  image: string | null;
}

export interface ProductImage {
  id: number;
  image: string;
  alt_text: string;
  position: number;
}

export interface ProductVariant {
  id: number;
  size: string;
  color: string;
  sku: string;
  stock_quantity: number;
  in_stock: boolean;
}

export interface ProductListItem {
  id: number;
  name: string;
  slug: string;
  price: string;
  category: Category;
  primary_image: string | null;
  in_stock: boolean;
  is_featured: boolean;
}

export interface ProductDetail extends ProductListItem {
  description: string;
  images: ProductImage[];
  variants: ProductVariant[];
}

export interface NewsletterSubscribeRequest {
  email: string;
}

export interface NewsletterSubscribeResponse {
  message: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export type Paginated<T> = PaginatedResponse<T>;

export interface CartItem {
  id: number;
  variant: number;
  quantity: number;
  product_name: string;
  product_slug: string;
  size: string;
  color: string;
  unit_price: string;
  line_total: string;
  stock_quantity: number;
  image: string | null;
}

export interface Cart {
  id: number;
  items: CartItem[];
  total_items: number;
  subtotal: string;
}

export interface AddToCartRequest {
  variant: number;
  quantity?: number;
}

export interface UpdateCartItemRequest {
  quantity: number;
}

export interface OrderItem {
  id: number;
  variant: number;
  quantity: number;
  unit_price: string;
  line_total: string;
  product_name: string;
  size: string;
  color: string;
  sku: string;
  image: string | null;
}

export interface Order {
  id: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_reference?: string | null;
  paid_at?: string | null;
  shipping_name: string;
  shipping_email: string;
  shipping_phone: string;
  shipping_address: string;
  shipping_city: string;
  shipping_state: string;
  shipping_postal_code: string;
  shipping_country: string;
  subtotal: string;
  shipping_cost: string;
  total: string;
  items: OrderItem[];
  created_at: string;
}

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "shipped"
  | "delivered"
  | "cancelled";

export type PaymentStatus = "pending" | "paid" | "failed";

export interface PaystackCheckoutInfo {
  access_code: string;
  reference: string;
}

export interface PaymentVerification {
  status: "success" | "rejected";
  detail: string;
}

export interface CheckoutRequest {
  shipping_name: string;
  shipping_email: string;
  shipping_phone?: string;
  shipping_address: string;
  shipping_city: string;
  shipping_state: string;
  shipping_postal_code: string;
  shipping_country?: string;
}

export interface CheckoutResponse extends Order {
  paystack: PaystackCheckoutInfo | null;
  payment_error?: string;
  verification?: PaymentVerification;
}

export interface WishlistItem {
  id: number;
  product: number;
  product_name: string;
  product_slug: string;
  price: string;
  image: string | null;
  in_stock: boolean;
  added_at: string;
}

export interface Review {
  id: number;
  rating: number;
  title: string;
  comment: string;
  reviewer_name: string;
  created_at: string;
}

export interface ReviewCreateRequest {
  rating: number;
  title: string;
  comment?: string;
}

export interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  is_staff: boolean;
}

export interface RegisterRequest {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TokenResponse {
  access: string;
  refresh: string;
}

export interface TokenRefreshRequest {
  refresh: string;
}

export interface TokenRefreshResponse {
  access: string;
}

export interface ProductFilterParams {
  search?: string;
  category?: string;
  size?: string;
  color?: string;
  min_price?: number;
  max_price?: number;
  is_featured?: boolean;
  in_stock?: boolean;
  ordering?: string;
  page?: number;
  page_size?: number;
}