import api from "./client";
import type { User, RegisterRequest, LoginRequest, TokenResponse, TokenRefreshResponse } from "../types/api";

export const authApi = {
  register: (data: RegisterRequest) =>
    api.post<User>("/auth/register/", data),

  login: (data: LoginRequest) =>
    api.post<TokenResponse>("/auth/login/", data),

  refreshToken: (refresh: string) =>
    api.post<TokenRefreshResponse>("/auth/refresh/", { refresh }),

  getMe: () =>
    api.get<User>("/auth/me/"),

  updateMe: (data: Partial<User>) =>
    api.patch<User>("/auth/me/", data),

  requestPasswordReset: (email: string) =>
    api.post<{ detail: string }>("/auth/password-reset/", { email }),

  confirmPasswordReset: (data: { uid: string; token: string; password: string }) =>
    api.post<{ detail: string }>("/auth/password-reset-confirm/", data),
};