import api from "./client";
import type {
  WishlistItem,
  Review,
  ReviewCreateRequest,
  NewsletterSubscribeResponse,
  PaginatedResponse,
} from "../types/api";

export const engagementApi = {
  subscribeToNewsletter: (email: string) =>
    api.post<NewsletterSubscribeResponse>("/newsletter/subscribe/", { email }),

  getWishlist: () => api.get<WishlistItem[]>("/wishlist/"),

  addToWishlist: (productId: number) =>
    api.post<WishlistItem[]>("/wishlist/", { product: productId }),

  removeFromWishlist: (productId: number) =>
    api.delete<WishlistItem[]>(`/wishlist/${productId}/`),

  getReviews: (productSlug: string) =>
    api.get<PaginatedResponse<Review>>(`/products/${productSlug}/reviews/`),

  createReview: (productSlug: string, data: ReviewCreateRequest) =>
    api.post<Review>(`/products/${productSlug}/reviews/`, data),
};