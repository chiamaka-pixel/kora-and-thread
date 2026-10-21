import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { authApi } from "@api/auth";
import { setTokens, getAccessToken, getRefreshToken } from "@api/client";
import type { User } from "@app-types/api";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { email: string; password: string; first_name: string; last_name: string }) => Promise<{ autoLoggedIn: boolean }>;
  logout: () => void;
  updateProfile: (data: Partial<User>) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  const refreshUser = async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const response = await authApi.getMe();
      setUser(response.data);
    } catch {
      setUser(null);
      const refresh = getRefreshToken();
      if (refresh) {
        try {
          const refreshResponse = await authApi.refreshToken(refresh);
          setTokens(refreshResponse.data.access, refresh);
          const response = await authApi.getMe();
          setUser(response.data);
        } catch {
          setTokens(null, null);
        }
      } else {
        setTokens(null, null);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string) => {
    const response = await authApi.login({ email, password });
    const { access, refresh } = response.data;
    setTokens(access, refresh);
    await refreshUser();
  };

  const register = async (data: { email: string; password: string; first_name: string; last_name: string }) => {
    const response = await authApi.register(data);
    // The register endpoint returns user data with no access/refresh tokens;
    // if a deployment ever starts returning tokens, use them directly.
    const returnedTokens = response.data as Partial<{ access: string; refresh: string }>;
    if (returnedTokens?.access) {
      setTokens(returnedTokens.access, returnedTokens.refresh ?? null);
      await refreshUser();
      return { autoLoggedIn: true };
    }

    // Otherwise log in with the same credentials in the same in-flight flow;
    // never persist the password beyond this call.
    try {
      const loginResponse = await authApi.login({ email: data.email, password: data.password });
      const { access, refresh } = loginResponse.data;
      setTokens(access, refresh);
      await refreshUser();
      return { autoLoggedIn: true };
    } catch {
      // Do not leave a half-authenticated state behind.
      setTokens(null, null);
      setUser(null);
      return { autoLoggedIn: false };
    }
  };

  const logout = () => {
    setTokens(null, null);
    setUser(null);
    navigate("/");
  };

  const updateProfile = async (data: Partial<User>) => {
    const response = await authApi.updateMe(data);
    setUser(response.data);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        updateProfile,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}