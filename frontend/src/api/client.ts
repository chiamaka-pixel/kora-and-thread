import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

const API_URL = import.meta.env.VITE_API_URL;

export const api = axios.create({
  baseURL: API_URL,
  // Generous: the free backend can take up to ~60s to wake up.
  timeout: 90000,
  headers: {
    "Content-Type": "application/json",
  },
});

let accessToken: string | null = null;
let refreshToken: string | null = null;

export function setTokens(access: string | null, refresh: string | null) {
  accessToken = access;
  refreshToken = refresh;
  if (access) {
    localStorage.setItem("access_token", access);
  } else {
    localStorage.removeItem("access_token");
  }
  if (refresh) {
    localStorage.setItem("refresh_token", refresh);
  } else {
    localStorage.removeItem("refresh_token");
  }
}

export function getAccessToken(): string | null {
  if (!accessToken) {
    accessToken = localStorage.getItem("access_token");
  }
  return accessToken;
}

export function getRefreshToken(): string | null {
  if (!refreshToken) {
    refreshToken = localStorage.getItem("refresh_token");
  }
  return refreshToken;
}

// ---- Cold-start tracking -------------------------------------------------
// The backend can sleep; if the very first request is taking seconds to get a
// response we notify listeners so the UI can show a gentle "waking up" banner.
type WakeListener = (visible: boolean) => void;

let wakeVisible = false;
let wakePending = 0;
let wakeTimer: ReturnType<typeof setTimeout> | null = null;
const wakeListeners = new Set<WakeListener>();

export function subscribeToWake(listener: WakeListener): () => void {
  wakeListeners.add(listener);
  return () => {
    wakeListeners.delete(listener);
  };
}

function setWakeVisible(visible: boolean) {
  if (wakeVisible === visible) return;
  wakeVisible = visible;
  wakeListeners.forEach((listener) => listener(visible));
}

function trackRequestStart() {
  wakePending++;
  if (wakePending === 1 && !wakeVisible && wakeTimer === null) {
    wakeTimer = setTimeout(() => {
      wakeTimer = null;
      if (wakePending > 0) {
        setWakeVisible(true);
      }
    }, 5000);
  }
}

function trackResponseEnd() {
  wakePending = Math.max(0, wakePending - 1);
  if (wakeVisible && wakePending === 0) {
    setWakeVisible(false);
  }
  if (wakeTimer !== null && wakePending === 0) {
    clearTimeout(wakeTimer);
    wakeTimer = null;
  }
}

// ---- Session redirect ----------------------------------------------------
function redirectToLogin() {
  if (typeof window === "undefined") return;
  const next = window.location.pathname + window.location.search;
  const params = new URLSearchParams({ reason: "session" });
  if (next && next !== "/") {
    params.set("next", next);
  }
  window.location.href = `/login?${params.toString()}`;
}

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: Error) => void;
}> = [];

function processQueue(error: Error | null, token: string | null = null) {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token!);
    }
  });
  failedQueue = [];
}

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    trackRequestStart();
    const token = getAccessToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => {
    trackResponseEnd();
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        trackResponseEnd();
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;
      trackResponseEnd();

      const refresh = getRefreshToken();
      if (!refresh) {
        setTokens(null, null);
        isRefreshing = false;
        processQueue(new Error("Session expired"), null);
        redirectToLogin();
        return Promise.reject(error);
      }

      try {
        const response = await axios.post(`${API_URL}/auth/refresh/`, { refresh });
        const { access } = response.data;
        setTokens(access, refresh);
        processQueue(null, access);
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${access}`;
        }
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError as Error, null);
        setTokens(null, null);
        redirectToLogin();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    trackResponseEnd();
    return Promise.reject(error);
  }
);

export default api;