import api from "./client";
import type { Order, PaginatedResponse, CheckoutRequest, CheckoutResponse } from "../types/api";

export const ordersApi = {
  checkout: (data: CheckoutRequest) =>
    api.post<CheckoutResponse>("/orders/checkout/", data),

  getOrders: () =>
    api.get<PaginatedResponse<Order>>("/orders/"),

  getOrder: (id: number) =>
    api.get<Order>(`/orders/${id}/`),

  verifyPayment: (id: number) =>
    api.post<CheckoutResponse>(`/orders/${id}/verify-payment/`),

  initializePayment: (id: number) =>
    api.post<CheckoutResponse>(`/orders/${id}/initialize-payment/`),
};
