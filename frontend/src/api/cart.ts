import api from "./client";
import type { Cart, AddToCartRequest, UpdateCartItemRequest } from "../types/api";

export const cartApi = {
  getCart: () => api.get<Cart>("/cart/"),

  addItem: (data: AddToCartRequest) =>
    api.post<Cart>("/cart/items/", data),

  updateItem: (itemId: number, data: UpdateCartItemRequest) =>
    api.patch<Cart>(`/cart/items/${itemId}/`, data),

  removeItem: (itemId: number) =>
    api.delete<Cart>(`/cart/items/${itemId}/`),
};