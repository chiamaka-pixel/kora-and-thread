import { useEffect } from "react";

export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title
      ? `${title} | Kora & Thread`
      : "Kora & Thread | Curated Fashion";
  }, [title]);
}
