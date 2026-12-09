import { useEffect } from "react";
import { useLocation } from "react-router-dom";

export function ScrollToTop() {
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      const { hash } = location;

      // If there's a hash link, scroll to that element
      if (hash) {
        const element = document.querySelector(hash);
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
      }

      // Scroll to top on location change (not just query string change)
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    };

    handleScroll();
  }, [location.pathname, location.hash]);

  return null;
}