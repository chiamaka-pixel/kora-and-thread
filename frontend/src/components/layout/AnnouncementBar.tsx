import { useEffect, useState } from "react";
import { cn } from "../../lib/utils";
import { ANNOUNCEMENT_TEXT } from "../../lib/config";

export function AnnouncementBar() {
  const [isVisible, setIsVisible] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const dismissed = localStorage.getItem("announcement-dismissed");
    if (dismissed === "true") {
      setIsVisible(false);
    }
  }, []);

  if (!mounted || !isVisible) return null;

  const handleDismiss = () => {
    localStorage.setItem("announcement-dismissed", "true");
    setIsVisible(false);
  };

  return (
    <div
      className={cn(
        "bg-text text-white py-2 px-4 transition-all duration-300 ease-out overflow-hidden",
        isVisible ? "animate-slide-down" : "animate-slide-up h-0 py-0 opacity-0"
      )}
      role="status"
      aria-live="polite"
    >
      <div className="container-main flex items-center justify-between gap-4">
        <p className="text-sm font-medium text-balance">
          {ANNOUNCEMENT_TEXT}
        </p>
        <button
          onClick={handleDismiss}
          className="flex-shrink-0 p-1 rounded hover:bg-white/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          aria-label="Dismiss announcement"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}