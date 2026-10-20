interface BackendErrorShape {
  response?: {
    data?: unknown;
  };
}

export function backendErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "response" in (err as BackendErrorShape)) {
    const data = (err as BackendErrorShape).response?.data;
    if (data && typeof data === "object" && "detail" in data) {
      const detail = (data as { detail?: unknown }).detail;
      if (typeof detail === "string" && detail.trim()) {
        return detail;
      }
    }
    if (typeof data === "string" && data.trim()) {
      return data;
    }
  }
  return err instanceof Error ? err.message : fallback;
}
