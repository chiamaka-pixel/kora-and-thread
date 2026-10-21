interface BackendErrorShape {
  response?: {
    status?: number;
    data?: unknown;
  };
}

const STATUS_MESSAGES: Record<number, string> = {
  401: "Please log in to continue. Your session may have expired.",
  403: "You don't have permission to do that.",
  404: "That item can't be found — it may be out of stock or no longer available.",
  429: "Too many attempts right now. Please wait a minute and try again.",
};

const TIMEOUT_MESSAGE =
  "The server is taking longer than usual. Please try again in a moment.";

export function backendErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const code = "code" in err ? (err as { code?: unknown }).code : undefined;
    if (code === "ECONNABORTED") {
      return TIMEOUT_MESSAGE;
    }
  }
  if (err && typeof err === "object" && "response" in (err as BackendErrorShape)) {
    const response = (err as BackendErrorShape).response;
    const data = response?.data;
    if (data && typeof data === "object" && "detail" in data) {
      const detail = (data as { detail?: unknown }).detail;
      if (typeof detail === "string" && detail.trim()) {
        return detail;
      }
    }
    if (typeof data === "string" && data.trim()) {
      return data;
    }
    if (typeof response?.status === "number") {
      if (STATUS_MESSAGES[response.status]) {
        return STATUS_MESSAGES[response.status];
      }
      if (response.status >= 500) {
        return "Something went wrong on our end. Please try again shortly.";
      }
    }
  }
  return fallback;
}
