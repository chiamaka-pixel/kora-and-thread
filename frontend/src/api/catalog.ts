import api from "./client";
import type {
  Category,
  ProductListItem,
  ProductDetail,
  PaginatedResponse,
  ProductFilterParams,
} from "../types/api";

export const catalogApi = {
  getCategories: () => api.get<Category[]>("/categories/"),

  getProducts: (params?: ProductFilterParams) =>
    api.get<PaginatedResponse<ProductListItem>>("/products/", { params }),

  getProduct: (slug: string) =>
    api.get<ProductDetail>(`/products/${slug}/`),

  getFeaturedProducts: () =>
    api.get<PaginatedResponse<ProductListItem>>("/products/", { params: { is_featured: true, page_size: 8 } }),

  getNewArrivals: () =>
    api.get<PaginatedResponse<ProductListItem>>("/products/", { params: { ordering: "-created_at", page_size: 8 } }),
};